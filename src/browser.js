/**
 * 跨浏览器 API 封装（Chrome / Edge / Firefox 及其他 Chromium 系浏览器）
 * Firefox 提供 browser.*（Promise），Chromium 提供 chrome.*
 */
const api = globalThis.browser ?? globalThis.chrome;

if (!api) {
  throw new Error("智能收藏夹：未找到浏览器扩展 API");
}

export default api;
