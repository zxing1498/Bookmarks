# Agent 操作指南 — 智能收藏夹扩展

本文档供 AI Agent 自主完成扩展加载，无需用户手动逐步操作。

---

## 仓库结构（克隆后验证）

克隆本仓库后，**根目录**应直接包含 `manifest.json`（不要在子文件夹里再找一层）：

```
Bookmarks/                  ← 仓库根目录 = 扩展根目录
├── manifest.json           ← 必须存在
├── AGENTS.md               ← 本文件
├── README.md
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── src/
    ├── background.js
    ├── browser.js
    ├── bookmarks-classify.js
    ├── bookmarks-sort.js
    ├── tags.js
    ├── stats.js
    ├── utils.js
    ├── popup.html
    ├── popup.js
    └── popup.css
```

若缺少 `manifest.json` 或 `icons/`，先执行：

```bash
git clone https://github.com/zxing1498/Bookmarks.git
cd Bookmarks
```

---

## Agent 任务：加载扩展到浏览器

### 1. 确认扩展路径

记为 `{EXTENSION_ROOT}` = 克隆后的仓库根目录（含 `manifest.json` 的目录）。

Windows 示例：`D:\Bookmarks`  
macOS/Linux 示例：`~/Bookmarks`

### 2. 识别用户浏览器并执行

#### Microsoft Edge

1. 打开 `edge://extensions/`
2. 开启左下角 **开发人员模式**
3. 点击 **加载扩展** / **Load unpacked**
4. 选择 `{EXTENSION_ROOT}` 文件夹
5. 确认列表出现 **智能收藏夹**，版本 **1.5.0+**，开关为开启

#### Google Chrome

1. 打开 `chrome://extensions/`
2. 开启右上角 **开发者模式**
3. 点击 **加载已解压的扩展程序** / **Load unpacked**
4. 选择 `{EXTENSION_ROOT}` 文件夹
5. 确认列表出现 **智能收藏夹**

#### Mozilla Firefox（128+）

1. 打开 `about:debugging#/runtime/this-firefox`
2. 点击 **临时载入附加组件…**
3. 选择 `{EXTENSION_ROOT}/manifest.json` 文件（不是文件夹）
4. 确认出现 **智能收藏夹**

> Firefox 临时载入在浏览器关闭后失效，需重新载入。

### 3. 安装后必做配置（告知用户或代为说明）

1. **固定扩展图标**到工具栏
2. 点击扩展图标 → **一键整理现有收藏**
3. 配置新标签页快捷链接来源为 **书签栏**：
   - Edge：设置 → 新建标签页布局 → 快捷链接 → **收藏夹栏**
   - Chrome：设置 → 外观 → 快捷方式 → **书签栏中的书签**
   - Firefox：新标签页设置 → 显示书签相关内容
4. **刷新新标签页**查看排序效果

---

## 验证清单（Agent 自检）

| 检查项 | 预期结果 |
|--------|----------|
| `manifest.json` 存在 | 是 |
| 扩展已加载 | 浏览器扩展列表中有「智能收藏夹」 |
| 无 manifest 报错 | 无红色错误提示 |
| 弹出设置页 | 点击图标可打开设置面板 |
| 一键整理 | 点击后不报 TypeError |

---

## 常见问题处理

### 加载失败：找不到 manifest

- 确保选择的是**仓库根目录**，不是上一级或 `src/` 子目录。

### 加载失败：图标缺失

- 确认 `icons/icon16.png`、`icon48.png`、`icon128.png` 存在。
- 若缺失，在仓库根目录执行（需 Python 3）：

```bash
python scripts/generate_icons.py
```

### 已安装旧版本

- 在扩展管理页点击 **重新加载** / Reload，不要重复「加载扩展」。

### 用户无法打开 edge:// 或 chrome://

- 请用户手动在地址栏输入上述地址；Agent 无法直接操控浏览器 UI 时，输出完整步骤供用户执行。

---

## 技术说明（供 Agent 调试）

- **Manifest V3**，Service Worker：`src/background.js`（ES Module）
- **跨浏览器**：`src/browser.js` 封装 `browser` / `chrome` API
- **权限**：bookmarks, history, storage, tabs, alarms
- **不替换新标签页**，仅重排书签栏顺序
- **默认分类**：智能标签（工作 / 开发 / 学习 / 工具 / 生活 / 其他）

---

## 一键命令参考

```bash
# 克隆
git clone https://github.com/zxing1498/Bookmarks.git
cd Bookmarks

# 验证结构
test -f manifest.json && test -f src/background.js && echo "结构 OK"
```

Windows PowerShell：

```powershell
git clone https://github.com/zxing1498/Bookmarks.git
cd Bookmarks
Test-Path manifest.json
Test-Path src\background.js
```
