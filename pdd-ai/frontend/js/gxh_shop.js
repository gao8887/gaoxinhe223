/**
 * 商城页交互脚本
 * 功能简介：加载商品目录并渲染首页/搜索页商品流，处理底部导航切页与分类切换，
 *           加载真实会话列表，点击会话可继续与 AI 导购对话。
 * 作者：高薪和  学号：24001010223
 */

/** 当前分类 */
let gxh_current_cat = '推荐';

/** 商品缓存，避免重复请求 */
let gxh_goods_cache = null;

/**
 * 加载商品目录
 * @returns {Promise<Array<Object>>} 商品数组
 */
async function gxh_load_goods() {
  if (gxh_goods_cache) return gxh_goods_cache;
  const data = await gxh_get('/goods');
  gxh_goods_cache = data.list || [];
  return gxh_goods_cache;
}

/**
 * 渲染首页商品区
 * @param {Array<Object>} list - 商品数组
 * @returns {void}
 */
function gxh_render_home(list) {
  const row4 = document.getElementById('gxh_goods_row4');
  const container = document.getElementById('gxh_goods_container');
  const count = document.getElementById('gxh_goods_count');

  // 百亿补贴：取前 4 件带补贴价的商品
  row4.innerHTML = list.slice(0, 4).map(g => gxh_goods_card(g, true)).join('');

  // 猜你喜欢：两列瀑布流
  container.innerHTML = list.map(g => gxh_goods_card(g)).join('');
  count.textContent = '共 ' + list.length + ' 件好物';
}

/**
 * 按分类过滤并重新渲染
 * @param {string} cat - 分类名
 * @returns {Promise<void>} 渲染完成
 */
async function gxh_filter_category(cat) {
  const all = await gxh_load_goods();
  gxh_current_cat = cat;
  const list = cat === '推荐' ? all : all.filter(g => g.category === cat);
  gxh_render_home(list.length ? list : all);
}

/**
 * 简单的本地关键词搜索（搜索页使用，不经过大模型）
 * @param {string} keyword - 搜索关键词
 * @returns {Promise<void>} 渲染完成
 */
async function gxh_search(keyword) {
  const all = await gxh_load_goods();
  const kw = String(keyword || '').trim();
  const list = kw
    ? all.filter(g => (g.name + g.category + g.desc + g.tags.join('')).includes(kw))
    : all;
  document.getElementById('gxh_search_result').innerHTML =
    (list.length ? list : all).map(g => gxh_goods_card(g)).join('');
  console.log('[搜索] 关键词：' + kw + ' 命中 ' + list.length + ' 件');
}

/**
 * 切换页面显示
 * @param {'home'|'search'|'chat'} page - 目标页面
 * @returns {void}
 */
function gxh_switch_page(page) {
  ['home', 'search', 'chat'].forEach(p => {
    const el = document.getElementById('gxh_page_' + p);
    if (el) el.style.display = p === page ? (p === 'home' ? 'block' : 'block') : 'none';
  });
  if (page === 'chat') gxh_render_sessions();
}

/**
 * 加载并渲染会话列表（对应数据库 sessions / messages 表）
 * @returns {Promise<void>} 渲染完成
 */
async function gxh_render_sessions() {
  const box = document.getElementById('gxh_session_list');
  try {
    const data = await gxh_get('/sessions');
    const list = data.list || [];
    if (!list.length) {
      box.innerHTML =
        '<div class="gxh_chat-item"><div class="gxh_session_avatar">🤖</div>' +
        '<div class="gxh_chat-content"><div class="gxh_chat-title-row">' +
        '<span class="gxh_chat-name">还没有对话</span></div>' +
        '<div class="gxh_chat-desc">去 AI 导购问一句，这里就会出现对话记录</div></div></div>';
      return;
    }
    box.innerHTML = list.map(s =>
      '<a class="gxh_chat-item" href="ai.html?session=' + s.id + '" style="text-decoration:none;color:inherit;">' +
      '<div class="gxh_session_avatar">🤖</div>' +
      '<div class="gxh_chat-content">' +
      '<div class="gxh_chat-title-row">' +
      '<span class="gxh_chat-name">' + gxh_escape(s.title) + '</span>' +
      '<span class="gxh_chat-time">' + gxh_escape(s.updated_at.slice(5, 16)) + '</span>' +
      '</div>' +
      '<div class="gxh_chat-desc">点击继续这段对话 ›</div>' +
      '</div></a>'
    ).join('');
  } catch (e) {
    box.innerHTML = '<div class="gxh_chat-item"><div class="gxh_chat-desc">会话加载失败：' +
      gxh_escape(e.message) + '</div></div>';
    console.error('[会话列表]', e);
  }
}

/**
 * 绑定首页与搜索页的交互事件
 * @returns {void}
 */
function gxh_bind_events() {
  // 点击搜索框进入搜索页
  document.getElementById('gxh_go_search').onclick = () => gxh_switch_page('search');

  // 返回首页
  document.getElementById('gxh_back_home').onclick = () => gxh_switch_page('home');

  // 搜索按钮
  document.getElementById('gxh_search_btn').onclick = () => {
    gxh_search(document.getElementById('gxh_search_input').value);
  };

  // 回车搜索
  document.getElementById('gxh_search_input').addEventListener('keydown', e => {
    if (e.key === 'Enter') gxh_search(e.target.value);
  });

  // 分类 Tab
  document.querySelectorAll('#gxh_tab_nav li').forEach(li => {
    li.onclick = () => {
      document.querySelectorAll('#gxh_tab_nav li').forEach(x => x.classList.remove('gxh_active'));
      li.classList.add('gxh_active');
      gxh_filter_category(li.dataset.cat);
    };
  });

  // 底部导航
  document.querySelectorAll('.gxh_bottom-nav li').forEach(li => {
    li.onclick = () => {
      const page = li.dataset.page;
      if (page === 'ai') {
        location.href = 'ai.html';
        return;
      }
      if (!['home', 'search', 'chat'].includes(page)) {
        alert('该页面为课堂练习占位，本实验重点为「AI 导购」');
        return;
      }
      document.querySelectorAll('.gxh_bottom-nav li').forEach(x => x.classList.remove('gxh_active'));
      li.classList.add('gxh_active');
      gxh_switch_page(page);
    };
  });

  // 最近搜索标签：点一下填入搜索框
  document.querySelectorAll('.gxh_search-tag').forEach(tag => {
    tag.onclick = () => {
      const text = tag.textContent.replace('更多 ▾', '').replace('热', '').trim();
      if (!text) return;
      document.getElementById('gxh_search_input').value = text;
      gxh_search(text);
    };
  });
}

/**
 * 页面初始化
 * @returns {Promise<void>} 初始化完成
 */
async function gxh_init_shop() {
  try {
    const list = await gxh_load_goods();
    gxh_render_home(list);
    gxh_bind_events();
    console.log('[商城] 商品加载完成，共 ' + list.length + ' 件');
  } catch (e) {
    console.error('[商城] 初始化失败：', e);
    document.getElementById('gxh_goods_count').textContent = '商品加载失败，请确认后端已启动';
  }
}

document.addEventListener('DOMContentLoaded', gxh_init_shop);
