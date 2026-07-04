import browser from "./browser.js";
import {
  domainToFolderName,
  isOrganizableUrl,
  MISC_FOLDER_DEFAULT,
  normalizeDomain,
} from "./utils.js";
import {
  getManualTags,
  inferTag,
  persistBookmarkTags,
} from "./tags.js";

export async function resolveClassifyParent(settings) {
  if (settings.classifyRoot === "bookmarksBar") {
    const tree = await browser.bookmarks.getTree();
    return tree[0].children.find((n) => n.id === "1")?.id ?? "1";
  }

  const tree = await browser.bookmarks.getTree();
  const other = tree[0].children.find((n) => n.id === "2");
  const rootTitle = "智能分类";
  const existing = other?.children?.find((n) => !n.url && n.title === rootTitle);
  if (existing) return existing.id;

  const folder = await browser.bookmarks.create({
    parentId: other?.id ?? "2",
    title: rootTitle,
  });
  return folder.id;
}

export async function findOrCreateFolder(parentId, folderName, matchKey) {
  const children = await browser.bookmarks.getChildren(parentId);
  const matched = children.find(
    (n) => !n.url && (n.title === folderName || n.title === matchKey)
  );
  if (matched) return matched.id;

  const folder = await browser.bookmarks.create({
    parentId,
    title: folderName,
  });
  return folder.id;
}

export function countByDomain(bookmarks) {
  const counts = new Map();
  for (const bm of bookmarks) {
    const domain = normalizeDomain(bm.url);
    if (domain) {
      counts.set(domain, (counts.get(domain) ?? 0) + 1);
    }
  }
  return counts;
}

export function getFolderPlanForDomain(domain, domainCounts, settings) {
  const minCount = Math.max(1, settings.minBookmarksForFolder ?? 2);
  const count = domainCounts.get(domain) ?? 1;

  if (count >= minCount) {
    return {
      folderName: domainToFolderName(domain),
      matchKey: domain,
    };
  }

  const miscName = settings.miscFolderName?.trim() || MISC_FOLDER_DEFAULT;
  return {
    folderName: miscName,
    matchKey: miscName,
  };
}

export async function resolveTargetFolderId(parentId, domain, domainCounts, settings) {
  const { folderName, matchKey } = getFolderPlanForDomain(domain, domainCounts, settings);
  return findOrCreateFolder(parentId, folderName, matchKey);
}

export async function buildClassificationContext(allBookmarks, settings) {
  const manualTags = await getManualTags();
  const tagMap = {};
  const domainCounts = countByDomain(allBookmarks);

  for (const bm of allBookmarks) {
    tagMap[bm.url] =
      settings.classifyMode === "tag" ? inferTag(bm, manualTags) : null;
  }

  if (settings.classifyMode === "tag") {
    await persistBookmarkTags(tagMap);
  }

  return { manualTags, tagMap, domainCounts };
}

export async function resolveFolderForBookmark(bookmark, context, settings) {
  const parentId = context.parentId;

  if (settings.classifyMode === "tag") {
    const tag = context.tagMap[bookmark.url] ?? inferTag(bookmark, context.manualTags);
    return findOrCreateFolder(parentId, tag, tag);
  }

  const domain = normalizeDomain(bookmark.url);
  if (!domain) return null;

  return resolveTargetFolderId(parentId, domain, context.domainCounts, settings);
}

export async function classifyBookmarkById(bookmarkId, settings) {
  const [bookmark] = await browser.bookmarks.get(bookmarkId);
  if (!bookmark?.url || !isOrganizableUrl(bookmark.url)) return false;

  if (settings.classifyMode !== "tag" && !normalizeDomain(bookmark.url)) return false;

  const parentId = await resolveClassifyParent(settings);
  const all = await collectAllBookmarksForOrganize();
  const context = await buildClassificationContext(all, settings);
  context.parentId = parentId;

  const folderId = await resolveFolderForBookmark(bookmark, context, settings);
  if (!folderId || bookmark.parentId === folderId) return false;

  await browser.bookmarks.move(bookmarkId, { parentId: folderId });
  return true;
}

export function collectUrlBookmarks(node, out) {
  if (node.url && isOrganizableUrl(node.url)) {
    out.push({
      id: node.id,
      title: node.title,
      url: node.url,
      parentId: node.parentId,
    });
  }
  if (node.children) {
    node.children.forEach((child) => collectUrlBookmarks(child, out));
  }
}

export async function collectAllBookmarksForOrganize() {
  const tree = await browser.bookmarks.getTree();
  const all = [];

  for (const rootChild of tree[0].children ?? []) {
    if (rootChild.id === "3") continue;
    collectUrlBookmarks(rootChild, all);
  }

  return all;
}

export async function cleanupEmptyFolders(parentId) {
  const children = await browser.bookmarks.getChildren(parentId);

  for (const child of children) {
    if (child.url) continue;
    await cleanupEmptyFolders(child.id);
    const remaining = await browser.bookmarks.getChildren(child.id);
    if (remaining.length === 0) {
      await browser.bookmarks.removeTree(child.id);
    }
  }
}

export function isKnownTagFolder(title) {
  return ["工作", "开发", "学习", "工具", "生活", "其他"].includes(title);
}
