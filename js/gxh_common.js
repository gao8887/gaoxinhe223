/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 公共脚本
 * 功能简介：封装接口请求（自动携带 token、统一 401 处理）、登录态读写、
 *           提示条、金额格式化、底部导航渲染、商品卡片与返回顶部组件，
 *           供全部前台页面与 AI 客服页共用。
 */

/** 后端接口前缀：本地同源为空，分离部署时由 js/gxh_config.js 提供公网地址 */
const GXH_API = (window.GXH_API_BASE || '') + '/api';

/** localStorage 中保存登录态的键名 */
const GXH_TOKEN_KEY = 'gxh_token';
const GXH_USER_KEY = 'gxh_user';

/* ============================ 登录态 ============================ */

/**
 * 读取 token（先查 sessionStorage，再查 localStorage）
 * @returns {string} token，未登录返回空字符串
 */
function gxh_getToken() {
  return sessionStorage.getItem(GXH_TOKEN_KEY) || localStorage.getItem(GXH_TOKEN_KEY) || '';
}

/**
 * 保存 token 与用户信息
 * @param {string} token - 登录凭证
 * @param {Object} user - 用户对象
 * @param {boolean} [persist=true] - true 存 localStorage（关闭浏览器仍有效）；false 仅本次会话
 * @returns {void}
 */
function gxh_setLogin(token, user, persist = true) {
  const store = persist ? localStorage : sessionStorage;
  const other = persist ? sessionStorage : localStorage;
  other.removeItem(GXH_TOKEN_KEY);
  other.removeItem(GXH_USER_KEY);
  store.setItem(GXH_TOKEN_KEY, token);
  store.setItem(GXH_USER_KEY, JSON.stringify(user || {}));
}

/**
 * 读取缓存的用户信息
 * @returns {Object|null} 用户对象
 */
function gxh_getUser() {
  const raw = sessionStorage.getItem(GXH_USER_KEY) || localStorage.getItem(GXH_USER_KEY) || 'null';
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

/**
 * 清除登录态
 * @returns {void}
 */
function gxh_clearLogin() {
  [localStorage, sessionStorage].forEach(s => {
    s.removeItem(GXH_TOKEN_KEY);
    s.removeItem(GXH_USER_KEY);
  });
}

/**
 * 是否需要登录：未登录时提示并跳转登录页
 * @param {string} [redirect] - 登录后要回到的页面，默认当前地址
 * @returns {boolean} true 表示已登录可以继续
 */
function gxh_needLogin(redirect) {
  if (gxh_getToken()) return true;
  const back = redirect || (location.pathname.split('/').pop() + location.search);
  gxh_toast('请先登录');
  setTimeout(() => {
    location.href = 'login.html?redirect=' + encodeURIComponent(back);
  }, 600);
  return false;
}

/* ============================ 请求封装 ============================ */

/**
 * 统一请求方法
 * @param {string} method - GET / POST / PUT / DELETE
 * @param {string} url - 接口地址（不含 /api 前缀）
 * @param {Object} [body] - 请求体
 * @param {boolean} [silent=false] - 为 true 时不自动跳转登录页（供后台自己处理）
 * @returns {Promise<Object>} 接口 data 字段
 */
async function gxh_request(method, url, body, silent = false) {
  const headers = { 'Content-Type': 'application/json' };
  const token = gxh_getToken();
  if (token) headers.Authorization = 'Bearer ' + token;

  const resp = await fetch(GXH_API + url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  let json;
  try {
    json = await resp.json();
  } catch (e) {
    throw new Error('返回内容不是合法 JSON（HTTP ' + resp.status + '）');
  }
  console.log(`[API] ${method} ${url} ->`, json);

  // 401：登录态失效，统一清理并跳转登录页
  if (resp.status === 401 || json.code === 401) {
    gxh_clearLogin();
    if (!silent) {
      gxh_toast('登录已过期，请重新登录');
      setTimeout(() => {
        location.href = 'login.html?redirect=' + encodeURIComponent(location.pathname.split('/').pop() + location.search);
      }, 700);
    }
    throw new Error(json.msg || '未登录');
  }
  if (json.code !== 0) throw new Error(json.msg || '接口返回异常');
  return json.data;
}

/**
 * GET 请求
 * @param {string} url - 接口地址
 * @returns {Promise<any>} 数据
 */
async function gxh_get(url) {
  return gxh_request('GET', url);
}

/**
 * POST 请求
 * @param {string} url - 接口地址
 * @param {Object} [body] - 请求体
 * @returns {Promise<any>} 数据
 */
async function gxh_post(url, body) {
  return gxh_request('POST', url, body);
}

/**
 * PUT 请求
 * @param {string} url - 接口地址
 * @param {Object} [body] - 请求体
 * @returns {Promise<any>} 数据
 */
async function gxh_put(url, body) {
  return gxh_request('PUT', url, body);
}

/**
 * DELETE 请求
 * @param {string} url - 接口地址
 * @returns {Promise<any>} 数据
 */
async function gxh_del(url) {
  return gxh_request('DELETE', url);
}

/* ============================ 小工具 ============================ */

/**
 * 转义 HTML，防止接口内容破坏页面结构（XSS 防护）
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
 * 金额格式化：保留两位小数，整数不显示 .00
 * @param {number} n - 金额
 * @returns {string} 形如 19.9 / 299
 */
function gxh_money(n) {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace(/0$/, '');
}

/**
 * 轻提示
 * @param {string} msg - 提示文字
 * @param {number} [ms=1800] - 显示时长
 * @returns {void}
 */
function gxh_toast(msg, ms = 1800) {
  let el = document.querySelector('.gxh_toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'gxh_toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('gxh_show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('gxh_show'), ms);
}

/**
 * 渲染底部导航
 * @param {string} active - 当前高亮项：home / list / search / ai / profile
 * @returns {void}
 */
function gxh_bottomNav(active) {
  const box = document.getElementById('gxh_bottom_nav');
  if (!box) return;
  const items = [
    { key: 'home', href: 'index.html', icon: 'icon-shouye', text: '首页' },
    { key: 'list', href: 'list.html', icon: 'icon-shuangshiyi', text: '分类' },
    { key: 'ai', href: 'ai.html', icon: 'icon-liaotianjilu', text: 'AI 导购' },
    { key: 'search', href: 'search.html', icon: 'icon-a-duoduoshipintab', text: '搜索' },
    { key: 'profile', href: 'profile.html', icon: 'icon-gerenzhongxin-zhihui', text: '我的' }
  ];
  box.className = 'gxh_bottom-nav';
  box.innerHTML = '<ul>' + items.map(it =>
    `<li class="${it.key === active ? 'gxh_active' : ''}" onclick="location.href='${it.href}'">` +
    `<i class="iconfont ${it.icon}"></i><div>${it.text}</div></li>`).join('') + '</ul>';
}

/**
 * 返回顶部按钮
 * @returns {void}
 */
function gxh_initToTop() {
  const btn = document.createElement('button');
  btn.className = 'gxh_to-top';
  btn.innerHTML = '↑';
  btn.title = '返回顶部';
  document.body.appendChild(btn);
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  window.addEventListener('scroll', () => {
    btn.classList.toggle('gxh_show', window.scrollY > 320);
  });
}

/**
 * 把商品对象渲染成商品卡片（列表页 / 首页 / 搜索页共用）
 * @param {Object} g - 商品对象
 * @param {boolean} [isSmall=false] - 是否渲染成四列小卡片
 * @returns {string} 卡片 HTML
 */
function gxh_goods_card(g, isSmall = false) {
  if (isSmall) {
    return (
      '<a class="gxh_goods-link" href="detail.html?id=' + encodeURIComponent(g.id) + '">' +
      '<div class="gxh_goods-item4">' +
      '<div class="gxh_goods_thumb" style="height:88px;font-size:34px">' + gxh_escape(g.icon) + '</div>' +
      '<p class="gxh_goods-price4">¥' + gxh_money(g.price) + '</p>' +
      '</div></a>'
    );
  }
  const tags = (g.tags || []).slice(0, 2).map(t => gxh_escape(t)).join(' · ');
  return (
    '<a class="gxh_goods-link" href="detail.html?id=' + encodeURIComponent(g.id) + '">' +
    '<div class="gxh_goods-item" data-id="' + gxh_escape(g.id) + '">' +
    '<div class="gxh_goods_thumb">' + gxh_escape(g.icon) + '</div>' +
    '<div class="gxh_goods-info">' +
    '<p class="gxh_goods-name">' + gxh_escape(g.name) +
    '<span class="gxh_goods_cat">' + gxh_escape(g.category) + '</span></p>' +
    '<div class="gxh_goods-tag">' + tags + '</div>' +
    '<p class="gxh_goods-price">¥' + gxh_money(g.price) +
    ' <span style="color:#999;font-size:12px;font-weight:normal;text-decoration:line-through;">¥' +
    gxh_money(g.origin) + '</span></p>' +
    '<p class="gxh_goods-sold">已拼' + gxh_escape(g.soldText || g.sold) + '件</p>' +
    '</div></div></a>'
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
    '<a class="gxh_ai_card" href="detail.html?id=' + encodeURIComponent(g.id) + '" title="' + gxh_escape(g.name) + '">' +
    '<div class="gxh_ai_card_thumb">' + gxh_escape(g.icon) + '</div>' +
    '<div class="gxh_ai_card_body">' +
    '<div class="gxh_ai_card_name">' + gxh_escape(g.name) + '</div>' +
    '<div class="gxh_ai_card_price">¥' + gxh_money(g.price) + '</div>' +
    '</div></a>'
  ).join('');
  return '<div class="gxh_ai_cards">' + cards + '</div>';
}

/**
 * 把 LLM 回复里的 [[G1001]] 标记替换成可读文本，避免把标记直接显示给用户
 * @param {string} text - 模型回复原文
 * @returns {string} 去掉标记、整理空格后的文本
 */
function gxh_strip_goods_tags(text) {
  return String(text)
    .replace(/\[\[([A-Z]\d{4})\]\]/g, '')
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

/**
 * 渲染分类 Tab
 * @param {string} activeName - 当前选中分类名
 * @returns {Promise<void>}
 */
async function gxh_renderCatTabs(activeName) {
  const box = document.getElementById('gxh_cat_tabs');
  if (!box) return;
  const cats = await gxh_get('/categories');
  box.innerHTML = cats.map(c =>
    `<a href="list.html?cat=${encodeURIComponent(c.name)}" class="${c.name === activeName ? 'gxh_on' : ''}">` +
    `${gxh_escape(c.icon)} ${gxh_escape(c.name)}</a>`).join('');
}
