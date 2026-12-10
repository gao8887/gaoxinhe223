/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-06 | 大模型：DeepSeek-V4-Flash |
 * 运行环境配置
 * 功能简介：统一决定前端请求哪个后端，兼容三种运行场景：
 *           1) 本地开发：页面由 Express 托管，同源，走 /api
 *           2) 前后端分开部署：前端在 GitHub Pages / Netlify，后端在 Render / Zeabur，
 *              此时填 BACKEND_BASE_URL，接口跨域请求（后端已开放 CORS）
 *           3) 前后端一起部署：页面仍由 Express 托管，自动识别为同源，不绕公网
 *
 * ★ 部署后只改这一行：填你的后端公网地址（结尾不要带 /），例如
 *   window.GXH_BACKEND_BASE_URL = 'https://pdd-ai-223.onrender.com';
 *   本地开发保持空字符串即可。
 */
window.GXH_BACKEND_BASE_URL = '';

/**
 * 判断是否本机调试地址
 * @param {string} host - location.hostname
 * @returns {boolean} localhost / 127.0.0.1 / [::1] 返回 true
 */
function gxh_isLocalHost(host) {
  return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(host);
}

/**
 * 计算接口根地址
 * 规则：
 *   - 本机调试         → 同源（''），不依赖公网
 *   - 没配置后端地址   → 同源（''），并在控制台提示
 *   - 配置的就是当前站 → 同源（''），避免自己请求自己
 *   - 其他情况         → 使用配置的公网后端地址
 * @returns {string} 接口根地址：'' 表示同源，否则是形如 https://xxx.com 的地址
 */
function gxh_resolveApiBase() {
  const configured = (window.GXH_BACKEND_BASE_URL || '').replace(/\/+$/, '');
  if (gxh_isLocalHost(location.hostname)) return '';
  if (!configured) {
    if (/\.github\.io$/i.test(location.hostname)) {
      console.warn('[配置] 当前在 GitHub Pages 上运行，但 GXH_BACKEND_BASE_URL 为空，' +
        '接口会 404。请编辑 js/gxh_config.js 填写后端公网地址。');
    }
    return '';
  }
  try {
    const backend = new URL(configured);
    if (backend.host === location.host) return ''; // 后端就托管着本页
    return backend.origin;
  } catch (e) {
    console.error('[配置] GXH_BACKEND_BASE_URL 不是合法 URL：' + configured);
    return '';
  }
}

/** 供其他脚本使用的接口根地址 */
window.GXH_API_BASE = gxh_resolveApiBase();

console.log('[配置] 接口根地址：' + (window.GXH_API_BASE || '（同源 /api）'));
