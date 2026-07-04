import browser from "./browser.js";

export const DEFAULT_SETTINGS = {
  autoClassify: true,
  classifyMode: "tag",
  classifyRoot: "bookmarksBar",
  barLayoutMode: "flatTop",
  flatTopCount: 12,
  minBookmarksForFolder: 2,
  miscFolderName: "其他",
  autoSortBar: true,
  sortIntervalMinutes: 60,
  sortBy: "combined",
  dwellWeight: 0.4,
  visitWeight: 0.6,
  trackDwellTime: true,
};

export const MISC_FOLDER_DEFAULT = "其他";

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function isOrganizableUrl(urlString) {
  try {
    const url = new URL(urlString);
    return url.protocol === "http:" || url.protocol === "https:" || url.protocol === "file:";
  } catch {
    return false;
  }
}

export function normalizeDomain(urlString) {
  try {
    const url = new URL(urlString);
    if (!url.protocol.startsWith("http")) return null;
    return url.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}

export function domainToFolderName(domain) {
  const known = {
    "github.com": "GitHub",
    "feishu.cn": "飞书",
    "larksuite.com": "飞书",
    "microsoft.com": "Microsoft",
    "office.com": "Microsoft 365",
    "live.com": "Microsoft",
    "google.com": "Google",
    "notion.so": "Notion",
    "figma.com": "Figma",
    "coze.cn": "Coze",
    "coze.com": "Coze",
    "tencent.com": "腾讯",
    "localhost": "本地开发",
  };

  for (const [key, label] of Object.entries(known)) {
    if (domain === key || domain.endsWith("." + key)) return label;
  }

  const parts = domain.split(".");
  if (parts.length >= 2) {
    const candidate = parts[parts.length - 2];
    if (/^\d+$/.test(candidate) || candidate.length <= 2) {
      return domain;
    }
    return candidate;
  }
  return domain;
}

export async function getSettings() {
  const { settings } = await browser.storage.sync.get("settings");
  return { ...DEFAULT_SETTINGS, ...settings };
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await browser.storage.sync.set({ settings: next });
  return next;
}

export function urlsMatch(a, b) {
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    ua.hash = "";
    ub.hash = "";
    return ua.href === ub.href;
  } catch {
    return a === b;
  }
}
