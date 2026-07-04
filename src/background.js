import browser from "./browser.js";
import { classifyBookmarkById } from "./bookmarks-classify.js";
import {
  reorderBookmarksBar,
  reorderBookmarksBarNow,
  reorganizeAllBookmarks,
  scheduleReorder,
  setupSortAlarm,
} from "./bookmarks-sort.js";
import { DEFAULT_SETTINGS, SEVEN_DAYS_MS, getSettings, isOrganizableUrl, normalizeDomain } from "./utils.js";

const processingIds = new Set();

browser.runtime.onInstalled.addListener(async () => {
  const { settings } = await browser.storage.sync.get("settings");
  if (!settings) {
    await browser.storage.sync.set({ settings: DEFAULT_SETTINGS });
  }
  await pruneDwellRecords();
  await setupSortAlarm();
  await reorderBookmarksBar();
});

browser.runtime.onStartup.addListener(async () => {
  await reorderBookmarksBar();
});

browser.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "sortBookmarksBar") {
    await reorderBookmarksBar();
  }
});

browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "REORGANIZE_ALL") {
    reorganizeAllBookmarks()
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === "SORT_NOW") {
    reorderBookmarksBarNow()
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === "REFRESH_ALARM") {
    setupSortAlarm()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
});

browser.bookmarks.onCreated.addListener(async (id, bookmark) => {
  if (processingIds.has(id) || !bookmark.url) return;

  if (!isOrganizableUrl(bookmark.url)) return;

  const settings = await getSettings();
  if (!settings.autoClassify) {
    scheduleReorder();
    return;
  }

  if (settings.classifyMode !== "tag" && !normalizeDomain(bookmark.url)) return;

  processingIds.add(id);
  try {
    if (settings.barLayoutMode === "flatTop") {
      scheduleReorder(1500, { forceLayout: true });
    } else {
      await classifyBookmarkById(id, settings);
      scheduleReorder();
    }
  } finally {
    processingIds.delete(id);
  }
});

// ── 停留时间追踪 ──

let activeTabId = null;
let activeUrl = null;
let activeSince = null;

browser.tabs.onActivated.addListener(async ({ tabId }) => {
  await flushDwell();
  const tab = await browser.tabs.get(tabId);
  activeTabId = tabId;
  activeUrl = tab.url ?? null;
  activeSince = Date.now();
});

browser.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (tabId !== activeTabId) return;
  if (changeInfo.url) {
    await flushDwell();
    activeUrl = changeInfo.url;
    activeSince = Date.now();
  }
});

browser.tabs.onRemoved.addListener(async (tabId) => {
  if (tabId === activeTabId) {
    await flushDwell();
    activeTabId = null;
    activeUrl = null;
    activeSince = null;
  }
});

browser.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === browser.windows.WINDOW_ID_NONE) {
    await flushDwell();
  } else {
    const [tab] = await browser.tabs.query({ active: true, windowId });
    if (tab) {
      await flushDwell();
      activeTabId = tab.id;
      activeUrl = tab.url ?? null;
      activeSince = Date.now();
    }
  }
});

async function flushDwell() {
  if (!activeUrl || !activeSince) return;

  const settings = await getSettings();
  if (!settings.trackDwellTime) return;

  const domain = normalizeDomain(activeUrl);
  if (!domain) return;

  const duration = Date.now() - activeSince;
  if (duration < 3000) return;

  const { dwellRecords = {} } = await browser.storage.local.get("dwellRecords");
  const key = activeUrl;
  const record = dwellRecords[key] ?? { totalMs: 0, sessions: [] };

  record.sessions.push({ at: activeSince, ms: duration });

  const cutoff = Date.now() - SEVEN_DAYS_MS;
  record.sessions = record.sessions.filter((s) => s.at >= cutoff);
  record.totalMs = record.sessions.reduce((sum, s) => sum + s.ms, 0);

  dwellRecords[key] = record;
  await browser.storage.local.set({ dwellRecords });
  activeSince = Date.now();
}

async function pruneDwellRecords() {
  const { dwellRecords = {} } = await browser.storage.local.get("dwellRecords");
  const cutoff = Date.now() - SEVEN_DAYS_MS;
  let changed = false;

  for (const [url, record] of Object.entries(dwellRecords)) {
    const sessions = (record.sessions ?? []).filter((s) => s.at >= cutoff);
    if (sessions.length === 0) {
      delete dwellRecords[url];
      changed = true;
    } else if (sessions.length !== record.sessions.length) {
      dwellRecords[url] = {
        sessions,
        totalMs: sessions.reduce((sum, s) => sum + s.ms, 0),
      };
      changed = true;
    }
  }

  if (changed) await browser.storage.local.set({ dwellRecords });
}

setInterval(pruneDwellRecords, 60 * 60 * 1000);
