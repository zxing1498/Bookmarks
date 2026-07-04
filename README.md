# 智能收藏夹 — 浏览器扩展

> 仓库地址：[github.com/zxing1498/Bookmarks](https://github.com/zxing1498/Bookmarks)

支持 **Microsoft Edge、Google Chrome、Firefox** 及其他 Chromium 系浏览器（Brave、Opera 等）。

**AI Agent 加载扩展**：请阅读 [AGENTS.md](./AGENTS.md)

## 快速开始

```bash
git clone https://github.com/zxing1498/Bookmarks.git
cd Bookmarks
```

然后在浏览器扩展管理页 **加载已解压的扩展**（选 `Bookmarks` 文件夹）。详见下方安装步骤。

核心功能：

1. **智能标签自动分类** — 按工作 / 开发 / 学习 / 工具等标签整理收藏  
2. **收藏夹栏智能排序** — 不替换新标签页，按近 7 天使用习惯重排常用链接  
3. **一键整理现有收藏** — 批量归类并清理零散文件夹  

---

## 安装步骤

### Microsoft Edge

1. 地址栏输入 `edge://extensions/`  
2. 开启 **开发人员模式**  
3. 点击 **加载扩展** → 选择文件夹 `edge-smart-bookmarks`  

### Google Chrome

1. 地址栏输入 `chrome://extensions/`  
2. 开启 **开发者模式**  
3. 点击 **加载已解压的扩展程序** → 选择文件夹 `edge-smart-bookmarks`  

### Mozilla Firefox（128+）

1. 地址栏输入 `about:debugging#/runtime/this-firefox`  
2. 点击 **临时载入附加组件…**  
3. 选择 `edge-smart-bookmarks/manifest.json`  

> Firefox 为「临时载入」，关闭浏览器后需重新加载。若发布到 Firefox 商店可永久安装。

### 其他 Chromium 浏览器

安装方式与 Chrome 相同，在各自的扩展管理页加载本文件夹即可。

---

## 安装后

1. 将扩展 **固定到工具栏**（拼图图标 → 图钉）  
2. 点击扩展图标 → **一键整理现有收藏**  
3. 按下方说明配置新标签页快捷链接来源  
4. **刷新新标签页** 查看效果  

---

## 新标签页快捷链接设置

本扩展**不会替换**新标签页，通过重排**书签栏**影响搜索框下方的快捷链接。

| 浏览器 | 设置路径 |
|--------|----------|
| **Edge** | 设置 → 开始、主页和新建标签页 → 新建标签页布局 → 快捷链接选 **收藏夹栏** |
| **Chrome** | 设置 → 外观 → 快捷方式 → 选 **书签栏中的书签** |
| **Firefox** | 新标签页 → 右上角齿轮 → 确认显示 **书签** / 书签栏相关内容 |

---

## 功能说明

### 智能标签分类（默认）

根据网页**标题、URL、域名**自动打标签：

| 标签 | 示例 |
|------|------|
| 工作 | 飞书、万邑通、订单、打卡、OA |
| 开发 | GitHub、API、MCP、localhost |
| 学习 | 教程、课程、交互式课程 |
| 工具 | Figma、Notion、白板、词典 |
| 生活 | 购物、新闻 |
| 其他 | 无法匹配时 |

### 常用平铺顶层（默认）

近 7 天最常用的 **12 个**收藏平铺在书签栏顶层（新标签页快捷链接），其余归入标签文件夹。

### 一键整理

扫描全部收藏 → 自动打标签 → 移入对应文件夹 → 清理空文件夹 → 重排顺序。

---

## 设置项

| 选项 | 说明 |
|------|------|
| 分类方式 | 智能标签 / 按域名 |
| 收藏夹栏布局 | 常用平铺顶层 / 全部进文件夹 |
| 顶层平铺数量 | 4–24 个 |
| 自动排序 | 按近 7 天访问次数 + 停留时间 |

---

## 浏览器兼容性

| 浏览器 | 最低版本 | 说明 |
|--------|----------|------|
| Edge | 88+ | 完全支持 |
| Chrome | 88+ | 完全支持 |
| Firefox | 128+ | 需临时载入或商店安装 |
| Brave / Opera | — | 同 Chrome |

所有数据保存在本地，不上传服务器。

---

## 文件结构

```
edge-smart-bookmarks/
├── manifest.json           # 扩展清单（含 Firefox gecko 配置）
├── icons/
└── src/
    ├── browser.js          # Chrome / Firefox 跨浏览器 API
    ├── background.js
    ├── bookmarks-classify.js
    ├── bookmarks-sort.js
    ├── tags.js             # 智能标签规则
    ├── stats.js
    ├── utils.js
    └── popup.html/js/css
```

---

## 常见问题

**Q: Firefox 提示无法加载？**  
请升级到 Firefox 128 或更高版本（需支持 Manifest V3 模块型 Service Worker）。

**Q: 新标签页顺序没变？**  
确认快捷链接来源为「书签栏」，点击「立即重新排序」后刷新新标签页。

**Q: 与 Edge 专用功能有冲突吗？**  
扩展使用标准 WebExtensions API，不依赖 Edge 独有接口。
