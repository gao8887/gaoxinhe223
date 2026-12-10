/**
 * 全站公共脚本：底部导航跳转、频道 Tab 切换、搜索入口、轻提示
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-08 | 大模型：DeepSeek-V4-Flash
 * 说明：按项目规则，页面交互数据与错误都输出到浏览器控制台。
 */

/** 底部导航项与目标页面映射 */
const GXH_NAV = [
  { text: '首页', href: 'index.html' },
  { text: '多多视频', href: '' },
  { text: '点我领券', href: 'coupon.html' },
  { text: '聊天', href: 'chat.html' },
  { text: '个人中心', href: 'profile.html' }
];

/**
 * 轻提示
 * @param {string} msg - 提示文字
 * @returns {void}
 */
function gxhToast(msg) {
  let el = document.querySelector('.gxh-toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'gxh-toast';
    el.style.cssText = 'position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);' +
      'background:rgba(0,0,0,.75);color:#fff;font-size:13px;padding:8px 14px;border-radius:6px;' +
      'z-index:999;max-width:70%;text-align:center';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.display = 'none'; }, 1500);
  console.log('[提示]', msg);
}

/**
 * 绑定底部导航点击
 * @returns {void}
 */
function gxhBindNav() {
  const items = document.querySelectorAll('.gxh-bottom-nav li');
  items.forEach((li, i) => {
    li.addEventListener('click', () => {
      const target = GXH_NAV[i];
      console.log('[导航] 点击', target.text, '->', target.href || '（暂无页面）');
      if (!target.href) {
        gxhToast(target.text + ' 页面暂未实现');
        return;
      }
      location.href = target.href;
    });
  });
}

/**
 * 绑定搜索条点击
 * @param {string} selector - 搜索条选择器
 * @returns {void}
 */
function gxhBindSearch(selector) {
  const bar = document.querySelector(selector);
  if (!bar) return;
  bar.addEventListener('click', () => {
    console.log('[搜索] 进入搜索页');
    location.href = 'search.html';
  });
}

/**
 * 绑定频道 Tab（首页点击非"推荐"跳到分类页，分类页内原地切换）
 * @param {boolean} isCategoryPage - 是否分类页
 * @returns {void}
 */
function gxhBindTabs(isCategoryPage) {
  const tabs = document.querySelectorAll('.gxh-tab-nav li');
  tabs.forEach(li => {
    li.addEventListener('click', () => {
      if (!isCategoryPage) {
        if (li.textContent.trim() === '推荐') return;
        console.log('[频道] 切换到', li.textContent.trim(), '→ 分类页');
        location.href = 'category.html?cat=' + encodeURIComponent(li.textContent.trim());
        return;
      }
      tabs.forEach(x => x.classList.remove('gxh-active'));
      li.classList.add('gxh-active');
      console.log('[频道] 分类页切换：', li.textContent.trim());
      document.querySelectorAll('.gxh-cat-name').forEach(el => {
        el.textContent = li.textContent.trim();
      });
    });
  });
}

/**
 * 从地址栏读取 cat 参数并把分类页 Tab 置为激活
 * @returns {void}
 */
function gxhApplyCatParam() {
  const cat = new URLSearchParams(location.search).get('cat');
  if (!cat) return;
  document.querySelectorAll('.gxh-tab-nav li').forEach(li => {
    li.classList.toggle('gxh-active', li.textContent.trim() === cat);
  });
  console.log('[分类页] 当前分类：', cat);
}

document.addEventListener('DOMContentLoaded', () => {
  const isCat = !!document.querySelector('.gxh-cat-grid');
  gxhBindNav();
  gxhBindSearch('.gxh-search-bar, .gxh-cat-search');
  gxhBindTabs(isCat);
  if (isCat) gxhApplyCatParam();
});
