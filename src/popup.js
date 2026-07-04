import browser from "./browser.js";
import { getSettings, saveSettings } from "./utils.js";

const fields = {
  autoClassify: document.getElementById("autoClassify"),
  classifyMode: document.getElementById("classifyMode"),
  tagDesc: document.getElementById("tagDesc"),
  domainOptionsField: document.getElementById("domainOptionsField"),
  miscFolderField: document.getElementById("miscFolderField"),
  barLayoutMode: document.getElementById("barLayoutMode"),
  flatTopCount: document.getElementById("flatTopCount"),
  flatTopCountField: document.getElementById("flatTopCountField"),
  minBookmarksForFolder: document.getElementById("minBookmarksForFolder"),
  miscFolderName: document.getElementById("miscFolderName"),
  classifyRoot: document.getElementById("classifyRoot"),
  autoSortBar: document.getElementById("autoSortBar"),
  sortIntervalMinutes: document.getElementById("sortIntervalMinutes"),
  sortBy: document.getElementById("sortBy"),
  trackDwellTime: document.getElementById("trackDwellTime"),
};

const savedHint = document.getElementById("savedHint");
const actionHint = document.getElementById("actionHint");
const saveBtn = document.getElementById("saveBtn");
const reorganizeBtn = document.getElementById("reorganizeBtn");
const sortNowBtn = document.getElementById("sortNowBtn");

function setActionHint(text, isError = false) {
  actionHint.textContent = text;
  actionHint.classList.toggle("error", isError);
}

function setButtonsDisabled(disabled) {
  reorganizeBtn.disabled = disabled;
  sortNowBtn.disabled = disabled;
}

function updateFieldVisibility() {
  const isFlatTop = fields.barLayoutMode.value === "flatTop";
  const isTagMode = fields.classifyMode.value === "tag";

  fields.flatTopCountField.style.display = isFlatTop ? "" : "none";
  fields.tagDesc.style.display = isTagMode ? "" : "none";
  fields.domainOptionsField.style.display = isTagMode ? "none" : "";
  fields.miscFolderField.style.display = isTagMode ? "none" : "";
}

async function load() {
  const settings = await getSettings();
  fields.autoClassify.checked = settings.autoClassify;
  fields.classifyMode.value = settings.classifyMode ?? "tag";
  fields.barLayoutMode.value = settings.barLayoutMode ?? "flatTop";
  fields.flatTopCount.value = settings.flatTopCount ?? 12;
  fields.minBookmarksForFolder.value = settings.minBookmarksForFolder ?? 2;
  fields.miscFolderName.value = settings.miscFolderName ?? "其他";
  fields.classifyRoot.value = settings.classifyRoot;
  fields.autoSortBar.checked = settings.autoSortBar ?? true;
  fields.sortIntervalMinutes.value = settings.sortIntervalMinutes ?? 60;
  fields.sortBy.value = settings.sortBy;
  fields.trackDwellTime.checked = settings.trackDwellTime;
  updateFieldVisibility();
}

fields.barLayoutMode.addEventListener("change", updateFieldVisibility);
fields.classifyMode.addEventListener("change", updateFieldVisibility);

saveBtn.addEventListener("click", async () => {
  await saveSettings({
    autoClassify: fields.autoClassify.checked,
    classifyMode: fields.classifyMode.value,
    barLayoutMode: fields.barLayoutMode.value,
    flatTopCount: Math.min(24, Math.max(4, Number(fields.flatTopCount.value) || 12)),
    minBookmarksForFolder: Math.min(
      10,
      Math.max(1, Number(fields.minBookmarksForFolder.value) || 2)
    ),
    miscFolderName: fields.miscFolderName.value.trim() || "其他",
    classifyRoot: fields.classifyRoot.value,
    autoSortBar: fields.autoSortBar.checked,
    sortIntervalMinutes: Math.min(
      1440,
      Math.max(15, Number(fields.sortIntervalMinutes.value) || 60)
    ),
    sortBy: fields.sortBy.value,
    trackDwellTime: fields.trackDwellTime.checked,
  });

  await browser.runtime.sendMessage({ type: "REFRESH_ALARM" });

  savedHint.textContent = "已保存";
  setTimeout(() => {
    savedHint.textContent = "";
  }, 2000);
});

reorganizeBtn.addEventListener("click", async () => {
  setButtonsDisabled(true);
  setActionHint("正在分析标签并整理收藏…");

  try {
    const result = await browser.runtime.sendMessage({ type: "REORGANIZE_ALL" });
    if (!result?.ok) {
      setActionHint(result?.error ?? "整理失败", true);
      return;
    }

    const promoted =
      result.promoted != null ? `，顶层 ${result.promoted} 个` : "";
    setActionHint(
      `完成：共 ${result.total} 条，调整 ${result.moved ?? result.sorted} 项${promoted}。请刷新新标签页查看。`
    );
  } catch (err) {
    setActionHint(String(err), true);
  } finally {
    setButtonsDisabled(false);
  }
});

sortNowBtn.addEventListener("click", async () => {
  setButtonsDisabled(true);
  setActionHint("正在排序…");

  try {
    const result = await browser.runtime.sendMessage({ type: "SORT_NOW" });
    if (!result?.ok) {
      setActionHint(result?.error ?? "排序失败", true);
      return;
    }

    const promoted =
      result.promoted != null ? `（顶层 ${result.promoted} 个）` : "";
    setActionHint(`已重排 ${result.sorted ?? 0} 项${promoted}。请刷新新标签页查看。`);
  } catch (err) {
    setActionHint(String(err), true);
  } finally {
    setButtonsDisabled(false);
  }
});

load();
