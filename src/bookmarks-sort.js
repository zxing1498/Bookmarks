import browser from "./browser.js";
import {
  buildClassificationContext,
  cleanupEmptyFolders,
  collectAllBookmarksForOrganize,
  collectUrlBookmarks,
  resolveClassifyParent,
  resolveFolderForBookmark,
} from "./bookmarks-classify.js";
import { scoreBookmarks } from "./stats.js";
import { tagFolderOrder } from "./tags.js";
import { getSettings, isOrganizableUrl, normalizeDomain } from "./utils.js";

const BOOKMARKS_BAR_ID = "1";
let isBusy = false;

export function getIsBusy() {
  return isBusy;
}

function clampFlatTopCount(value) {
  return Math.min(24, Math.max(4, Number(value) || 12));
}

function dedupeBookmarksByUrl(bookmarks) {
  const map = new Map();

  for (const bm of bookmarks) {
    const existing = map.get(bm.url);
    if (!existing) {
      map.set(bm.url, bm);
      continue;
    }
    if (existing.parentId !== BOOKMARKS_BAR_ID && bm.parentId === BOOKMARKS_BAR_ID) {
      map.set(bm.url, bm);
    }
  }

  return [...map.values()];
}

export async function reorderBookmarksBar() {
  if (isBusy) return { sorted: 0 };

  isBusy = true;
  try {
    return await reorderBookmarksBarCore();
  } finally {
    isBusy = false;
  }
}

export async function reorderBookmarksBarNow() {
  if (isBusy) return { sorted: 0 };

  isBusy = true;
  try {
    return await reorderBookmarksBarCore({ force: true });
  } finally {
    isBusy = false;
  }
}

async function reorderBookmarksBarCore(options = {}) {
  const settings = await getSettings();
  if (!settings.autoSortBar && !options.force) return { sorted: 0 };

  if (settings.barLayoutMode === "flatTop") {
    return applyFlatTopLayout(options);
  }

  return reorderAllInFoldersLayout(options);
}

async function applyFlatTopLayout(options = {}) {
  const settings = await getSettings();
  const flatTopCount = clampFlatTopCount(settings.flatTopCount);
  const folderParentId =
    settings.classifyRoot === "bookmarksBar"
      ? BOOKMARKS_BAR_ID
      : await resolveClassifyParent(settings);

  const all = await collectAllBookmarksForOrganize();
  const deduped = dedupeBookmarksByUrl(all);
  const context = await buildClassificationContext(deduped, settings);
  context.parentId = folderParentId;

  const scored = await scoreBookmarks(deduped);
  const top = scored.slice(0, flatTopCount);
  const topIds = new Set(top.map((bm) => bm.id));

  let moved = 0;

  for (const bm of all) {
    if (topIds.has(bm.id)) continue;
    if (!isOrganizableUrl(bm.url)) continue;

    if (settings.classifyMode === "domain" && !normalizeDomain(bm.url)) continue;

    const folderId = await resolveFolderForBookmark(bm, context, settings);
    if (!folderId) continue;

    const current = (await browser.bookmarks.get(bm.id))[0];
    if (current?.parentId !== folderId) {
      await browser.bookmarks.move(bm.id, { parentId: folderId });
      moved++;
    }
  }

  for (const bm of top) {
    const current = (await browser.bookmarks.get(bm.id))[0];
    if (current?.parentId !== BOOKMARKS_BAR_ID) {
      await browser.bookmarks.move(bm.id, { parentId: BOOKMARKS_BAR_ID });
      moved++;
    }
  }

  for (let index = 0; index < top.length; index++) {
    const current = (await browser.bookmarks.get(top[index].id))[0];
    if (current?.index !== index) {
      await browser.bookmarks.move(top[index].id, { index });
      moved++;
    }
  }

  if (folderParentId === BOOKMARKS_BAR_ID) {
    moved += await reorderBarFoldersAfterFlat(top.length, settings);
  } else {
    const folderChildren = await browser.bookmarks.getChildren(folderParentId);
    for (const folder of folderChildren) {
      if (folder.url) continue;
      const subtree = await browser.bookmarks.getSubTree(folder.id);
      const inner = [];
      if (subtree[0]) collectUrlBookmarks(subtree[0], inner);
      if (inner.length) {
        const innerScored = await scoreBookmarks(inner);
        moved += await reorderFolderChildren(folder.id, innerScored);
      }
    }
  }

  await cleanupEmptyFolders(folderParentId);
  if (folderParentId !== BOOKMARKS_BAR_ID) {
    await cleanupEmptyFolders(BOOKMARKS_BAR_ID);
  }

  return { sorted: moved, promoted: top.length, demoted: all.length - top.length };
}

async function reorderBarFoldersAfterFlat(flatCount, settings) {
  const children = await browser.bookmarks.getChildren(BOOKMARKS_BAR_ID);
  const folders = children.filter((child) => !child.url);
  if (folders.length === 0) return 0;

  const ranked = await Promise.all(
    folders.map(async (folder) => {
      const subtree = await browser.bookmarks.getSubTree(folder.id);
      const inner = [];
      if (subtree[0]) collectUrlBookmarks(subtree[0], inner);
      const innerScored = inner.length ? await scoreBookmarks(inner) : [];
      const maxScore = innerScored.length
        ? Math.max(...innerScored.map((item) => item.score))
        : 0;
      return { folder, maxScore, innerScored };
    })
  );

  ranked.sort((a, b) => {
    if (settings.classifyMode === "tag") {
      const tagDiff = tagFolderOrder(a.folder.title) - tagFolderOrder(b.folder.title);
      if (tagDiff !== 0) return tagDiff;
    }
    return b.maxScore - a.maxScore || a.folder.title.localeCompare(b.folder.title, "zh-CN");
  });

  let moved = 0;
  for (let index = 0; index < ranked.length; index++) {
    const targetIndex = flatCount + index;
    const item = ranked[index];
    const current = (await browser.bookmarks.get(item.folder.id))[0];
    if (current?.index !== targetIndex) {
      await browser.bookmarks.move(item.folder.id, { index: targetIndex });
      moved++;
    }
    if (item.innerScored.length) {
      moved += await reorderFolderChildren(item.folder.id, item.innerScored);
    }
  }

  return moved;
}

async function reorderAllInFoldersLayout(options = {}) {
  const settings = await getSettings();
  const children = await browser.bookmarks.getChildren(BOOKMARKS_BAR_ID);
  if (children.length === 0) return { sorted: 0 };

  const ranked = await Promise.all(
    children.map(async (child) => {
      if (child.url) {
        const scored = await scoreBookmarks([
          { id: child.id, title: child.title, url: child.url },
        ]);
        return { node: child, score: scored[0]?.score ?? 0, isFolder: false };
      }

      const subtree = await browser.bookmarks.getSubTree(child.id);
      const inner = [];
      if (subtree[0]) collectUrlBookmarks(subtree[0], inner);
      if (inner.length === 0) {
        return { node: child, score: 0, isFolder: true, innerScored: [] };
      }

      const innerScored = await scoreBookmarks(inner);
      const maxScore = Math.max(...innerScored.map((item) => item.score), 0);
      return { node: child, score: maxScore, isFolder: true, innerScored };
    })
  );

  ranked.sort((a, b) => {
    if (settings.classifyMode === "tag" && a.isFolder && b.isFolder) {
      const tagDiff = tagFolderOrder(a.node.title) - tagFolderOrder(b.node.title);
      if (tagDiff !== 0) return tagDiff;
    }
    return b.score - a.score || a.node.title.localeCompare(b.node.title, "zh-CN");
  });

  let sorted = 0;
  for (let index = 0; index < ranked.length; index++) {
    const item = ranked[index];
    const current = (await browser.bookmarks.get(item.node.id))[0];
    if (current?.index !== index) {
      await browser.bookmarks.move(item.node.id, { index });
      sorted++;
    }

    if (item.isFolder && item.innerScored?.length) {
      sorted += await reorderFolderChildren(item.node.id, item.innerScored);
    }
  }

  return { sorted };
}

async function reorderFolderChildren(folderId, scoredBookmarks) {
  const ordered = [...scoredBookmarks].sort(
    (a, b) => b.score - a.score || a.title.localeCompare(b.title, "zh-CN")
  );

  let sorted = 0;
  for (let index = 0; index < ordered.length; index++) {
    const bookmark = ordered[index];
    const current = (await browser.bookmarks.get(bookmark.id))[0];
    if (!current || current.parentId !== folderId) continue;
    if (current.index !== index) {
      await browser.bookmarks.move(bookmark.id, { parentId: folderId, index });
      sorted++;
    }
  }
  return sorted;
}

export async function reorganizeAllBookmarks() {
  if (isBusy) {
    return { ok: false, error: "正在处理中，请稍后再试" };
  }

  isBusy = true;
  try {
    const settings = await getSettings();

    if (settings.barLayoutMode === "flatTop") {
      const result = await applyFlatTopLayout({ force: true });
      const all = await collectAllBookmarksForOrganize();
      return {
        ok: true,
        moved: result.sorted,
        skipped: 0,
        total: all.length,
        sorted: result.sorted,
        promoted: result.promoted,
        demoted: result.demoted,
      };
    }

    const parentId = await resolveClassifyParent(settings);
    const all = await collectAllBookmarksForOrganize();
    const deduped = dedupeBookmarksByUrl(all);
    const context = await buildClassificationContext(deduped, settings);
    context.parentId = parentId;

    let moved = 0;
    let skipped = 0;

    for (const bookmark of all) {
      if (!isOrganizableUrl(bookmark.url)) {
        skipped++;
        continue;
      }

      if (settings.classifyMode === "domain" && !normalizeDomain(bookmark.url)) {
        skipped++;
        continue;
      }

      const folderId = await resolveFolderForBookmark(bookmark, context, settings);
      if (!folderId) {
        skipped++;
        continue;
      }

      if (bookmark.parentId === folderId) {
        skipped++;
        continue;
      }

      await browser.bookmarks.move(bookmark.id, { parentId: folderId });
      moved++;
    }

    await cleanupEmptyFolders(parentId);
    const sortResult = await reorderAllInFoldersLayout({ force: true });

    return {
      ok: true,
      moved,
      skipped,
      total: all.length,
      sorted: sortResult.sorted,
    };
  } finally {
    isBusy = false;
  }
}

export function scheduleReorder(delayMs = 5000, options = {}) {
  clearTimeout(scheduleReorder._timer);
  scheduleReorder._timer = setTimeout(async () => {
    const settings = await getSettings();
    if (!settings.autoSortBar && !options.forceLayout) return;

    if (options.forceLayout) {
      reorderBookmarksBarNow().catch(console.error);
    } else {
      reorderBookmarksBar().catch(console.error);
    }
  }, delayMs);
}

export async function setupSortAlarm() {
  const settings = await getSettings();
  await browser.alarms.clear("sortBookmarksBar");

  if (!settings.autoSortBar) return;

  const period = Math.max(15, settings.sortIntervalMinutes || 60);
  browser.alarms.create("sortBookmarksBar", { periodInMinutes: period });
}
