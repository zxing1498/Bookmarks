import browser from "./browser.js";
import { SEVEN_DAYS_MS, getSettings, urlsMatch } from "./utils.js";

export async function getVisitCount7d(url) {
  const cutoff = Date.now() - SEVEN_DAYS_MS;
  try {
    const visits = await browser.history.getVisits({ url });
    return (visits ?? []).filter((v) => v.visitTime >= cutoff).length;
  } catch {
    return 0;
  }
}

export async function getDwellMs7d(url) {
  const { dwellRecords = {} } = await browser.storage.local.get("dwellRecords");

  for (const [storedUrl, record] of Object.entries(dwellRecords)) {
    if (urlsMatch(storedUrl, url)) {
      return record.totalMs ?? 0;
    }
  }
  return 0;
}

export async function scoreBookmarks(bookmarks) {
  const settings = await getSettings();
  const cutoff = Date.now() - SEVEN_DAYS_MS;

  let historyItems = [];
  try {
    historyItems = await browser.history.search({
      text: "",
      startTime: cutoff,
      maxResults: 5000,
    });
  } catch {
    historyItems = [];
  }

  const visitMap = new Map();
  for (const item of historyItems ?? []) {
    visitMap.set(item.url, item);
  }

  const scored = await Promise.all(
    bookmarks.map(async (bookmark) => {
      let visits = await getVisitCount7d(bookmark.url);

      if (visits === 0) {
        for (const [histUrl] of visitMap.entries()) {
          if (urlsMatch(histUrl, bookmark.url)) {
            visits = await getVisitCount7d(histUrl);
            if (visits > 0) break;
          }
        }
      }

      const dwellMs = await getDwellMs7d(bookmark.url);
      const dwellMinutes = dwellMs / 60000;

      let score;
      switch (settings.sortBy) {
        case "visits":
          score = visits;
          break;
        case "dwell":
          score = dwellMinutes;
          break;
        default:
          score =
            visits * settings.visitWeight + dwellMinutes * settings.dwellWeight * 10;
      }

      return {
        ...bookmark,
        visits7d: visits,
        dwellMs,
        score,
      };
    })
  );

  scored.sort((a, b) => b.score - a.score || b.visits7d - a.visits7d);
  return scored;
}
