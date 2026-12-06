/**
 * 公共工具脚本
 * 功能简介：封装接口请求、统一响应校验、商品卡片渲染与常见 DOM 操作，
 *           供商城页与 AI 聊天页共用，避免重复代码。
 * 作者：高薪和  学号：24001010223
 */

/**
 * 后端接口前缀
 * 说明：本地与"前后端一起部署"时为空，走同源 /api；
 *       前端放 GitHub Pages、后端单独部署时，由 js/gxh_config.js 提供公网地址。
 */
const GXH_API = (window.GXH_API_BASE || '') + '/api';

/**
 * 发起 GET 请求并按统一响应体格式校验
 * @param {string} url - 接口地址（不含 /api 前缀）
 * @returns {Promise<any>} code 为 0 时返回 data，否则抛出异常
 */
async function gxh_get(url) {
  const resp = await fetch(GXH_API + url, { method: 'GET' });
  const json = await resp.json();
  console.log('[API] GET ' + url + ' ->', json);
  if (json.code !== 0) throw new Error(json.msg || '接口返回异常');
  return json.data;
}

/**
 * 发起 POST 请求并按统一响应体格式校验
 * @param {string} url - 接口地址（不含 /api 前缀）
 * @param {Object} body - 请求体
 * @returns {Promise<any>} code 为 0 时返回 data，否则抛出异常
 */
async function gxh_post(url, body) {
  const resp = await fetch(GXH_API + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await resp.json();
  console.log('[API] POST ' + url + ' ->', json);
  if (json.code !== 0) throw new Error(json.msg || '接口返回异常');
  return json.data;
}

/**
 * 转义 HTML，防止模型输出的内容破坏页面结构（XSS 防护）
 * @param {string} str - 原始文本
 * @returns {string} 转义后的文本
 */
function gxh_escape(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 读取地址栏参数
 * @param {string} name - 参数名
 * @returns {string|null} 参数值
 */
function gxh_query(name) {
  return new URLSearchParams(location.search).get(name);
}

/**
 * 把商品对象渲染成商品卡片（商城页与聊天页共用）
 * @param {Object} g - 商品对象
 * @param {boolean} [isSmall=false] - 是否渲染成四列小卡片
 * @returns {string} 卡片 HTML 字符串
 */
function gxh_goods_card(g, isSmall = false) {
  if (isSmall) {
    return (
      '<div class="gxh_goods-item4">' +
      '<div class="gxh_goods_thumb">' + gxh_escape(g.icon) + '</div>' +
      '<p class="gxh_goods-price4">¥' + g.price + '</p>' +
      '</div>'
    );
  }
  return (
    '<div class="gxh_goods-item" data-id="' + gxh_escape(g.id) + '">' +
    '<div class="gxh_goods_thumb">' + gxh_escape(g.icon) + '</div>' +
    '<div class="gxh_goods-info">' +
    '<p class="gxh_goods-name">' + gxh_escape(g.name) +
    '<span class="gxh_goods_cat">' + gxh_escape(g.category) + '</span></p>' +
    '<div class="gxh_goods-tag">' + gxh_escape(g.tags.join(' · ')) + '</div>' +
    '<p class="gxh_goods-price">¥' + g.price +
    ' <span style="color:#999;font-size:12px;font-weight:normal;text-decoration:line-through;">¥' + g.origin +
    '</span></p>' +
    '</div></div>'
  );
}

/**
 * 把 AI 回复渲染成卡片横滑列表
 * @param {Array<Object>} goods - 商品数组
 * @returns {string} 卡片容器 HTML，空数组时返回空字符串
 */
function gxh_ai_cards(goods) {
  if (!goods || !goods.length) return '';
  const cards = goods.map(g =>
    '<a class="gxh_ai_card" href="index.html" title="' + gxh_escape(g.name) + '">' +
    '<div class="gxh_ai_card_thumb">' + gxh_escape(g.icon) + '</div>' +
    '<div class="gxh_ai_card_body">' +
    '<div class="gxh_ai_card_name">' + gxh_escape(g.name) + '</div>' +
    '<div class="gxh_ai_card_price">¥' + g.price + '</div>' +
    '</div></a>'
  ).join('');
  return '<div class="gxh_ai_cards">' + cards + '</div>';
}

/**
 * 把 LLM 回复里的 [[G1001]] 标记替换成可读的商品名，避免把标记直接显示给用户
 * 说明：标记本身用于后端解析商品，展示时要去掉；同时清理中文之间多余的空格，
 *       否则会出现"可以看看  加厚狗窝"这种别扭的间隙。
 * @param {string} text - 模型回复原文
 * @returns {string} 去掉标记、整理空格后的文本
 */
function gxh_strip_goods_tags(text) {
  return String(text)
    .replace(/\[\[([A-Z]\d{4})\]\]/g, '')
    // 中文（或中文标点）之间的空白直接去掉
    .replace(/([\u4e00-\u9fa5，。！？、；：）】])\s+(?=[\u4e00-\u9fa5，。！？、；：（【])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * 提取 LLM 回复中标记的商品编号
 * @param {string} text - 模型回复原文
 * @returns {string[]} 商品编号数组（去重、最多 3 个）
 */
function gxh_parse_goods_ids(text) {
  const ids = (String(text).match(/\[\[([A-Z]\d{4})\]\]/g) || [])
    .map(t => t.replace(/[[\]]/g, ''));
  return [...new Set(ids)].slice(0, 3);
}
