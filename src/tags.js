import browser from "./browser.js";
import { normalizeDomain } from "./utils.js";

export const TAG_LABELS = ["工作", "开发", "学习", "工具", "生活", "其他"];

export const TAG_RULES = [
  {
    tag: "工作",
    domains: [
      "feishu.cn",
      "larksuite.com",
      "dingtalk.com",
      "winit.com.cn",
      "winit.com",
      "italent.cn",
      "italent.com",
      "tencent.com",
      "work.weixin.qq.com",
      "microsoft.com",
      "office.com",
      "sharepoint.com",
      "sap.com",
      "salesforce.com",
    ],
    urlKeywords: ["oa.", "/oa/", "hr.", "/hr/", "crm.", "erp.", "work.", "admin.", "console."],
    titleKeywords: [
      "万邑通",
      "云文档",
      "订单",
      "打卡",
      "工作台",
      "OA",
      "HR",
      "飞书",
      "钉钉",
      "企业",
      "内网",
      "办公",
      "考勤",
      "审批",
      "报表",
      "BI",
      "数据看板",
    ],
  },
  {
    tag: "开发",
    domains: [
      "github.com",
      "gitlab.com",
      "gitee.com",
      "stackoverflow.com",
      "stackexchange.com",
      "npmjs.com",
      "pypi.org",
      "docker.com",
      "vercel.com",
      "netlify.com",
      "localhost",
      "127.0.0.1",
      "jimmysong.io",
      "dev.to",
      "medium.com",
    ],
    urlKeywords: [
      "github.",
      "gitlab.",
      "/api/",
      "/docs/",
      "developer.",
      "dev.",
      "localhost",
      "127.0.0.1",
      "swagger",
      "openapi",
      "postman",
    ],
    titleKeywords: [
      "GitHub",
      "GitLab",
      "API",
      "SDK",
      "MCP",
      "Skill",
      "代码",
      "仓库",
      "Repo",
      "Pull Request",
      "Commit",
      "Docker",
      "Kubernetes",
      "LiteLLM",
      "Hermes",
      "LLM",
      "开发",
      "编程",
      "技术",
      "Release",
    ],
  },
  {
    tag: "学习",
    domains: [
      "coursera.org",
      "udemy.com",
      "edx.org",
      "khanacademy.org",
      "bilibili.com",
      "youtube.com",
      "zhihu.com",
    ],
    urlKeywords: [
      "course",
      "tutorial",
      "learn",
      "training",
      "lesson",
      "edu",
      "/wiki/",
      "blog",
    ],
    titleKeywords: [
      "教程",
      "课程",
      "学习",
      "指南",
      "Guide",
      "入门",
      "进阶",
      "Training",
      "Lesson",
      "文档教程",
      "白皮书",
      "知识库",
      "Wiki",
      "交互式课程",
      "专家系统",
      "Agent 专家",
    ],
  },
  {
    tag: "工具",
    domains: [
      "figma.com",
      "notion.so",
      "coze.cn",
      "coze.com",
      "lobehub.com",
      "lobehub.ai",
      "google.com",
      "translate.google",
      "deepl.com",
      "excalidraw.com",
      "miro.com",
      "canva.com",
      "airtable.com",
      "skills.sh",
    ],
    urlKeywords: ["docs.google", "sheets", "drive.google", "figma.", "notion.", "translate"],
    titleKeywords: [
      "Figma",
      "Notion",
      "Coze",
      "Lobe",
      "白板",
      "词典",
      "翻译",
      "Excel",
      "Dashboard",
      "工具",
      "在线",
      "编辑器",
      "Converter",
      "Generator",
    ],
  },
  {
    tag: "生活",
    domains: [
      "taobao.com",
      "jd.com",
      "amazon.com",
      "weibo.com",
      "twitter.com",
      "x.com",
      "instagram.com",
      "facebook.com",
    ],
    urlKeywords: ["shop", "mall", "news", "video"],
    titleKeywords: ["购物", "新闻", "娱乐", "美食", "旅游", "健康", "体育"],
  },
];

export async function getManualTags() {
  const { manualBookmarkTags = {} } = await browser.storage.local.get("manualBookmarkTags");
  return manualBookmarkTags;
}

export async function getPersistedTags() {
  const { bookmarkTags = {} } = await browser.storage.local.get("bookmarkTags");
  return bookmarkTags;
}

export async function persistBookmarkTag(url, tag) {
  const { bookmarkTags = {} } = await browser.storage.local.get("bookmarkTags");
  bookmarkTags[url] = tag;
  await browser.storage.local.set({ bookmarkTags });
}

export async function persistBookmarkTags(tagMap) {
  const { bookmarkTags = {} } = await browser.storage.local.get("bookmarkTags");
  await browser.storage.local.set({ bookmarkTags: { ...bookmarkTags, ...tagMap } });
}

export function inferTagFromTitlePriority(title) {
  if (/交互式课程|在线课程|培训课程|视频课程|系列课程/.test(title)) return "学习";
  if (/专家系统.*课程|课程.*专家系统/.test(title)) return "学习";
  if (/教程|入门指南|学习路径|实战课/.test(title)) return "学习";
  return null;
}

export function inferTag(bookmark, manualTags = {}) {
  const url = bookmark.url ?? "";
  if (manualTags[url]) return manualTags[url];

  const title = bookmark.title ?? "";
  const titleOverride = inferTagFromTitlePriority(title);
  if (titleOverride) return titleOverride;

  const domain = normalizeDomain(url) ?? "";
  const urlLower = url.toLowerCase();

  let bestTag = "其他";
  let bestScore = 0;

  for (const rule of TAG_RULES) {
    let score = 0;

    for (const pattern of rule.domains ?? []) {
      if (domain === pattern || domain.endsWith("." + pattern)) {
        score += 12;
      }
    }

    for (const keyword of rule.titleKeywords ?? []) {
      if (title.includes(keyword)) score += 6;
    }

    for (const keyword of rule.urlKeywords ?? []) {
      if (urlLower.includes(keyword.toLowerCase())) score += 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTag = rule.tag;
    }
  }

  return bestTag;
}

export function inferTagsForBookmarks(bookmarks, manualTags = {}) {
  const tagMap = {};
  for (const bm of bookmarks) {
    tagMap[bm.url] = inferTag(bm, manualTags);
  }
  return tagMap;
}

export function countByTag(bookmarks, tagMap) {
  const counts = new Map();
  for (const bm of bookmarks) {
    const tag = tagMap[bm.url] ?? "其他";
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return counts;
}

export function tagFolderOrder(tag) {
  const index = TAG_LABELS.indexOf(tag);
  return index >= 0 ? index : TAG_LABELS.length;
}
