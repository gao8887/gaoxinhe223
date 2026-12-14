/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 后台管理脚本（四个页面共用）
 * 功能简介：根据 body 的 data-page 决定渲染哪个页面：
 *           dashboard 数据看板 / goods 商品管理 / category 分类管理 / user 用户管理。
 *           统一做登录与管理员身份校验（未登录跳登录页、非管理员回前台），
 *           统一提供表格渲染、搜索、分页与新增/编辑弹窗。
 */

/** 侧边导航配置 */
const GXH_ADMIN_NAV = [
  { key: 'dashboard', href: 'index.html', icon: '📊', text: '数据看板' },
  { key: 'goods', href: 'goods.html', icon: '📦', text: '商品管理' },
  { key: 'category', href: 'category.html', icon: '🏷️', text: '分类管理' },
  { key: 'user', href: 'user.html', icon: '👥', text: '用户管理' }
];

/** 商品管理状态 */
const gxhGoodsState = { page: 1, size: 8, kw: '', total: 0, pages: 1 };
/** 分类管理状态 */
const gxhCatState = { page: 1, size: 8, kw: '', total: 0, pages: 1 };
/** 用户管理状态 */
const gxhUserState = { page: 1, size: 8, kw: '', total: 0, pages: 1 };
/** 分类下拉缓存 */
let gxhCategoryOptions = [];
/** 当前登录的管理员 */
let gxhAdminUser = null;

/* ============================ 外壳 ============================ */

/**
 * 渲染侧边栏与顶栏
 * @param {string} active - 当前页面 key
 * @param {string} title - 页面标题
 * @param {string} crumb - 面包屑说明
 * @returns {void}
 */
function gxhAdminShell(active, title, crumb) {
  document.getElementById('gxh_side').innerHTML = `
    <div class="gxh_logo">拼多多 · AI 导购<small>商家后台 v1.0</small></div>
    <nav>
      ${GXH_ADMIN_NAV.map(n => `
        <a href="${n.href}" class="${n.key === active ? 'gxh_on' : ''}">
          <i>${n.icon}</i>${n.text}
        </a>`).join('')}
      <a href="../index.html"><i>🏠</i>返回前台</a>
    </nav>
    <div class="gxh_side-foot">高薪和 · 24001010223<br>高级网页设计I 三级项目</div>`;

  document.getElementById('gxh_page_title').textContent = title;
  document.getElementById('gxh_page_crumb').textContent = crumb;
  document.getElementById('gxh_who').innerHTML =
    `<span>👤</span><b>${gxh_escape(gxhAdminUser.nickname)}</b>` +
    `<a href="javascript:void(0)" id="gxh_admin_logout">退出</a>`;
  document.getElementById('gxh_admin_logout').onclick = async () => {
    try { await gxh_post('/auth/logout'); } catch (e) { /* 忽略 */ }
    gxh_clearLogin();
    location.href = 'login.html';
  };
}

/**
 * 校验登录态与管理员身份
 * @returns {Promise<boolean>} 是否通过
 */
async function gxhAdminGuard() {
  if (!gxh_getToken()) {
    const back = location.pathname.split('/').pop() + location.search;
    location.replace('login.html?redirect=' + encodeURIComponent(back));
    return false;
  }
  try {
    const user = await gxh_get('/auth/me');
    if (user.role !== 'admin') {
      gxh_toast('该账号不是管理员，正在返回前台');
      setTimeout(() => { location.href = '../index.html'; }, 1200);
      return false;
    }
    gxhAdminUser = user;
    gxh_setLogin(gxh_getToken(), user);
    return true;
  } catch (e) {
    gxh_clearLogin();
    location.replace('login.html?redirect=' + encodeURIComponent('index.html'));
    return false;
  }
}

/* ============================ 通用组件 ============================ */

/**
 * 渲染分页条
 * @param {string} boxId - 容器 id
 * @param {Object} state - { page, pages, total }
 * @param {Function} onChange - 页码变化回调
 * @returns {void}
 */
function gxhAdminPager(boxId, state, onChange) {
  const box = document.getElementById(boxId);
  box.innerHTML =
    `<span>共 <em>${state.total}</em> 条</span>` +
    `<button class="gxh_btn-sm" id="${boxId}_prev" ${state.page <= 1 ? 'disabled' : ''}>上一页</button>` +
    `<span>第 <em>${state.page}</em> / ${state.pages} 页</span>` +
    `<button class="gxh_btn-sm" id="${boxId}_next" ${state.page >= state.pages ? 'disabled' : ''}>下一页</button>`;
  const prev = document.getElementById(boxId + '_prev');
  const next = document.getElementById(boxId + '_next');
  if (prev) prev.onclick = () => onChange(state.page - 1);
  if (next) next.onclick = () => onChange(state.page + 1);
}

/**
 * 打开弹窗
 * @param {string} title - 标题
 * @param {string} bodyHtml - 表单内容
 * @param {Function} onOk - 点击保存回调
 * @returns {void}
 */
function gxhAdminModal(title, bodyHtml, onOk) {
  let mask = document.getElementById('gxh_modal_mask');
  if (!mask) {
    mask = document.createElement('div');
    mask.id = 'gxh_modal_mask';
    mask.className = 'gxh_mask';
    mask.innerHTML = '<div class="gxh_modal" id="gxh_modal"></div>';
    document.body.appendChild(mask);
  }
  document.getElementById('gxh_modal').innerHTML = `
    <div class="gxh_modal-hd">${title}<button class="gxh_close" id="gxh_modal_close">×</button></div>
    <div class="gxh_modal-bd" id="gxh_modal_body">${bodyHtml}</div>
    <div class="gxh_modal-ft">
      <button class="gxh_btn-sm" id="gxh_modal_cancel">取消</button>
      <button class="gxh_btn-sm gxh_primary" id="gxh_modal_ok">保存</button>
    </div>`;
  mask.classList.add('gxh_show');

  const close = () => mask.classList.remove('gxh_show');
  document.getElementById('gxh_modal_close').onclick = close;
  document.getElementById('gxh_modal_cancel').onclick = close;
  mask.onclick = e => { if (e.target === mask) close(); };
  document.getElementById('gxh_modal_ok').onclick = async () => {
    const btn = document.getElementById('gxh_modal_ok');
    btn.disabled = true;
    btn.textContent = '保存中…';
    try {
      const ok = await onOk();
      if (ok !== false) close();
    } finally {
      btn.disabled = false;
      btn.textContent = '保存';
    }
  };
}

/**
 * 读取弹窗内表单值
 * @param {string} id - 控件 id
 * @returns {string} 去空格的值
 */
function gxhVal(id) {
  const el = document.getElementById(id);
  return el ? String(el.value).trim() : '';
}

/* ============================ 数据看板 ============================ */

/**
 * 渲染仪表盘
 * @returns {Promise<void>}
 */
async function gxhPageDashboard() {
  gxhAdminShell('dashboard', '数据看板', '首页 / 数据看板');
  const data = await gxh_get('/admin/stats/overview');

  document.getElementById('gxh_cards').innerHTML = `
    <div class="gxh_card">
      <div class="gxh_k">商品总数</div><div class="gxh_v">${data.counts.goods}</div>
      <div class="gxh_d">↑ 近 7 天新增 ${data.last7days.reduce((n, d) => n + d.count, 0)} 件</div>
    </div>
    <div class="gxh_card">
      <div class="gxh_k">分类总数</div><div class="gxh_v">${data.counts.categories}</div>
      <div class="gxh_d">覆盖 ${data.byCategory.filter(c => c.count > 0).length} 个有商品的分类</div>
    </div>
    <div class="gxh_card">
      <div class="gxh_k">注册用户</div><div class="gxh_v">${data.counts.users}</div>
      <div class="gxh_d">含 1 个管理员账号</div>
    </div>
    <div class="gxh_card">
      <div class="gxh_k">AI 调用 / Token</div><div class="gxh_v">${data.counts.aiCalls}</div>
      <div class="gxh_d">累计 ${data.tokens} tokens</div>
    </div>`;

  const barItems = data.byCategory
    .filter(c => c.name !== '推荐')
    .map(c => ({ label: c.name, value: c.count }));
  const lineItems = data.last7days.map(d => ({ label: d.date, value: d.count }));

  const barCanvas = document.getElementById('gxh_chart_bar');
  const lineCanvas = document.getElementById('gxh_chart_line');
  gxhBarChart(barCanvas, barItems, { color1: '#e02e24', color2: '#ff9b7a' });
  gxhLineChart(lineCanvas, lineItems, { color: '#2b6cff' });
  gxhChartAutoResize(() => {
    gxhBarChart(barCanvas, barItems, { color1: '#e02e24', color2: '#ff9b7a' });
    gxhLineChart(lineCanvas, lineItems, { color: '#2b6cff' });
  });

  // 热销 Top5（来自同一统计接口）
  document.getElementById('gxh_top_goods').innerHTML = data.topGoods.map((g, i) => `
    <tr>
      <td style="width:40px;color:#98a2b3">${i + 1}</td>
      <td><span class="gxh_name">${gxh_escape(g.name)}</span>
        <div class="gxh_sub">${gxh_escape(g.id)}</div></td>
      <td class="gxh_price">¥${gxh_money(g.price)}</td>
      <td>${g.sold >= 10000 ? (g.sold / 10000).toFixed(1) + '万' : g.sold} 件</td>
    </tr>`).join('');

  // 最近的 AI 调用（证明图表与业务数据同源，也便于答辩演示）
  const logs = await gxh_get('/admin/ai/logs?size=4');
  document.getElementById('gxh_ai_logs').innerHTML = logs.list.map(l => `
    <tr>
      <td>${gxh_escape(l.created_at)}</td>
      <td><span class="gxh_tag gxh_role">${gxh_escape(l.path)}</span></td>
      <td>${gxh_escape(l.model)}</td>
      <td>${l.tokens} tokens / ${l.elapsed_ms}ms</td>
      <td class="gxh_sub">${gxh_escape(String(l.answer_brief || '').slice(0, 42))}…</td>
    </tr>`).join('') || '<tr><td colspan="5" class="gxh_empty-tip">暂无调用记录</td></tr>';
}

/* ============================ 商品管理 ============================ */

/**
 * 渲染商品表格
 * @returns {Promise<void>}
 */
async function gxhLoadGoodsTable() {
  const q = `/admin/goods?page=${gxhGoodsState.page}&size=${gxhGoodsState.size}` +
    (gxhGoodsState.kw ? '&kw=' + encodeURIComponent(gxhGoodsState.kw) : '');
  const data = await gxh_get(q);
  gxhGoodsState.total = data.total;
  gxhGoodsState.pages = data.pages;

  document.getElementById('gxh_goods_table').innerHTML = data.list.map(g => `
    <tr>
      <td><span class="gxh_thumb">${gxh_escape(g.icon)}</span></td>
      <td>
        <div class="gxh_name">${gxh_escape(g.name)}</div>
        <div class="gxh_sub">${gxh_escape(g.id)} · ${gxh_escape(g.ship)}</div>
      </td>
      <td>${gxh_escape(g.category)}</td>
      <td class="gxh_price">¥${gxh_money(g.price)}</td>
      <td>${g.sold >= 10000 ? (g.sold / 10000).toFixed(1) + '万' : g.sold}</td>
      <td>${g.stock}</td>
      <td><span class="gxh_tag ${g.status ? 'gxh_on' : 'gxh_off'}">${g.status ? '上架' : '下架'}</span></td>
      <td class="gxh_sub">${gxh_escape(String(g.updated_at).slice(5, 16))}</td>
      <td>
        <div class="gxh_ops">
          <button class="gxh_btn-sm" data-edit="${gxh_escape(g.id)}">编辑</button>
          <button class="gxh_btn-sm gxh_danger" data-del="${gxh_escape(g.id)}">删除</button>
        </div>
      </td>
    </tr>`).join('') || '<tr><td colspan="9" class="gxh_empty-tip">没有匹配的商品</td></tr>';

  gxhAdminPager('gxh_goods_pager', gxhGoodsState, p => {
    gxhGoodsState.page = Math.max(1, Math.min(gxhGoodsState.pages, p));
    gxhLoadGoodsTable();
  });

  // 编辑 / 删除事件（事件委托）
  document.getElementById('gxh_goods_table').onclick = e => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    if (editBtn) gxhEditGoods(editBtn.dataset.edit, data.list);
    if (delBtn) gxhDeleteGoods(delBtn.dataset.del);
  };
}

/**
 * 打开商品新增/编辑弹窗
 * @param {string} [id] - 商品编号，不传为新增
 * @param {Array<Object>} [list] - 当前页数据（用于回填）
 * @returns {void}
 */
async function gxhEditGoods(id, list) {
  const g = id ? (list || []).find(x => x.id === id) : null;
  gxhCategoryOptions = await gxh_get('/categories');

  const body = `
    <div class="gxh_full">
      <label>商品名称</label>
      <input type="text" id="m_name" value="${gxh_escape(g ? g.name : '')}" placeholder="不超过 40 字">
    </div>
    <div>
      <label>售价（元）</label>
      <input type="number" id="m_price" step="0.1" value="${g ? g.price : ''}">
    </div>
    <div>
      <label>原价（元）</label>
      <input type="number" id="m_origin" step="0.1" value="${g ? g.origin : ''}">
    </div>
    <div>
      <label>所属分类</label>
      <select id="m_category">
        ${gxhCategoryOptions.filter(c => c.name !== '推荐').map(c =>
    `<option value="${c.id}" ${g && g.category === c.name ? 'selected' : ''}>${gxh_escape(c.name)}</option>`).join('')}
      </select>
    </div>
    <div>
      <label>图标（emoji）</label>
      <input type="text" id="m_icon" maxlength="4" value="${gxh_escape(g ? g.icon : '📦')}">
    </div>
    <div>
      <label>已拼件数</label>
      <input type="number" id="m_sold" value="${g ? g.sold : 0}">
    </div>
    <div>
      <label>库存</label>
      <input type="number" id="m_stock" value="${g ? g.stock : 100}">
    </div>
    <div class="gxh_full">
      <label>卖点标签（逗号分隔）</label>
      <input type="text" id="m_tags" value="${gxh_escape(g ? (g.tags || []).join(',') : '')}" placeholder="如：包邮,先用后付">
    </div>
    <div>
      <label>发货时效</label>
      <input type="text" id="m_ship" value="${gxh_escape(g ? g.ship : '48小时内发货')}">
    </div>
    <div>
      <label>状态</label>
      <select id="m_status">
        <option value="1" ${!g || g.status ? 'selected' : ''}>上架</option>
        <option value="0" ${g && !g.status ? 'selected' : ''}>下架</option>
      </select>
    </div>
    <div class="gxh_full">
      <label>一句话简介</label>
      <input type="text" id="m_intro" value="${gxh_escape(g ? g.desc : '')}">
    </div>
    <div class="gxh_full">
      <label>详情正文（详情页展示）</label>
      <textarea id="m_detail" rows="4">${gxh_escape(g ? g.detail : '')}</textarea>
    </div>`;

  gxhAdminModal(id ? '编辑商品 · ' + id : '新增商品', body, async () => {
    const payload = {
      name: gxhVal('m_name'),
      price: Number(gxhVal('m_price')),
      origin: Number(gxhVal('m_origin')),
      category_id: Number(gxhVal('m_category')),
      icon: gxhVal('m_icon'),
      sold: Number(gxhVal('m_sold')),
      stock: Number(gxhVal('m_stock')),
      tags: gxhVal('m_tags'),
      ship: gxhVal('m_ship'),
      status: Number(gxhVal('m_status')),
      intro: gxhVal('m_intro'),
      detail: gxhVal('m_detail')
    };
    try {
      if (id) await gxh_put('/admin/goods/' + encodeURIComponent(id), payload);
      else await gxh_post('/admin/goods', payload);
      gxh_toast(id ? '已保存' : '已新增');
      await gxhLoadGoodsTable();
      return true;
    } catch (err) {
      gxh_toast(err.message);
      return false;
    }
  });
}

/**
 * 删除商品
 * @param {string} id - 商品编号
 * @returns {Promise<void>}
 */
async function gxhDeleteGoods(id) {
  if (!confirm('确定删除商品 ' + id + ' ？删除后前台将不可见。')) return;
  try {
    await gxh_del('/admin/goods/' + encodeURIComponent(id));
    gxh_toast('已删除');
    await gxhLoadGoodsTable();
  } catch (e) {
    gxh_toast(e.message);
  }
}

/**
 * 初始化商品管理页
 * @returns {Promise<void>}
 */
async function gxhPageGoods() {
  gxhAdminShell('goods', '商品管理', '首页 / 商品管理');
  document.getElementById('gxh_goods_search').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      gxhGoodsState.kw = e.target.value.trim();
      gxhGoodsState.page = 1;
      gxhLoadGoodsTable();
    }
  });
  document.getElementById('gxh_goods_btn').onclick = () => {
    gxhGoodsState.kw = gxhVal('gxh_goods_search');
    gxhGoodsState.page = 1;
    gxhLoadGoodsTable();
  };
  document.getElementById('gxh_goods_add').onclick = () => gxhEditGoods();
  await gxhLoadGoodsTable();
}

/* ============================ 分类管理 ============================ */

/**
 * 渲染分类表格
 * @returns {Promise<void>}
 */
async function gxhLoadCatTable() {
  const q = `/admin/categories?page=${gxhCatState.page}&size=${gxhCatState.size}` +
    (gxhCatState.kw ? '&kw=' + encodeURIComponent(gxhCatState.kw) : '');
  const data = await gxh_get(q);
  gxhCatState.total = data.total;
  gxhCatState.pages = data.pages;

  document.getElementById('gxh_cat_table').innerHTML = data.list.map(c => `
    <tr>
      <td style="width:60px;font-size:20px">${gxh_escape(c.icon)}</td>
      <td><span class="gxh_name">${gxh_escape(c.name)}</span></td>
      <td>${c.goods_count} 件</td>
      <td>${c.sort}</td>
      <td><span class="gxh_tag ${c.status ? 'gxh_on' : 'gxh_off'}">${c.status ? '启用' : '停用'}</span></td>
      <td class="gxh_sub">${gxh_escape(c.created_at)}</td>
      <td>
        <div class="gxh_ops">
          <button class="gxh_btn-sm" data-edit="${c.id}">编辑</button>
          <button class="gxh_btn-sm gxh_danger" data-del="${c.id}">删除</button>
        </div>
      </td>
    </tr>`).join('') || '<tr><td colspan="7" class="gxh_empty-tip">没有匹配的分类</td></tr>';

  gxhAdminPager('gxh_cat_pager', gxhCatState, p => {
    gxhCatState.page = Math.max(1, Math.min(gxhCatState.pages, p));
    gxhLoadCatTable();
  });

  document.getElementById('gxh_cat_table').onclick = e => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    if (editBtn) gxhEditCat(Number(editBtn.dataset.edit), data.list);
    if (delBtn) gxhDeleteCat(Number(delBtn.dataset.del));
  };
}

/**
 * 新增/编辑分类
 * @param {number} [id] - 分类主键
 * @param {Array<Object>} [list] - 当前页数据
 * @returns {void}
 */
function gxhEditCat(id, list) {
  const c = id ? (list || []).find(x => x.id === id) : null;
  const body = `
    <div><label>分类名称</label>
      <input type="text" id="c_name" value="${gxh_escape(c ? c.name : '')}" placeholder="不超过 10 字"></div>
    <div><label>图标（emoji）</label>
      <input type="text" id="c_icon" maxlength="4" value="${gxh_escape(c ? c.icon : '🏷️')}"></div>
    <div><label>排序（越小越靠前）</label>
      <input type="number" id="c_sort" value="${c ? c.sort : 99}"></div>
    <div><label>状态</label>
      <select id="c_status">
        <option value="1" ${!c || c.status ? 'selected' : ''}>启用</option>
        <option value="0" ${c && !c.status ? 'selected' : ''}>停用</option>
      </select></div>`;

  gxhAdminModal(id ? '编辑分类' : '新增分类', body, async () => {
    const payload = {
      name: gxhVal('c_name'), icon: gxhVal('c_icon'),
      sort: Number(gxhVal('c_sort')), status: Number(gxhVal('c_status'))
    };
    try {
      if (id) await gxh_put('/admin/categories/' + id, payload);
      else await gxh_post('/admin/categories', payload);
      gxh_toast(id ? '已保存' : '已新增');
      await gxhLoadCatTable();
      return true;
    } catch (err) {
      gxh_toast(err.message);
      return false;
    }
  });
}

/**
 * 删除分类
 * @param {number} id - 分类主键
 * @returns {Promise<void>}
 */
async function gxhDeleteCat(id) {
  if (!confirm('确定删除该分类？分类下有商品时会被拒绝。')) return;
  try {
    await gxh_del('/admin/categories/' + id);
    gxh_toast('已删除');
    await gxhLoadCatTable();
  } catch (e) {
    gxh_toast(e.message);
  }
}

/**
 * 初始化分类管理页
 * @returns {Promise<void>}
 */
async function gxhPageCategory() {
  gxhAdminShell('category', '分类管理', '首页 / 分类管理');
  document.getElementById('gxh_cat_search').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      gxhCatState.kw = e.target.value.trim();
      gxhCatState.page = 1;
      gxhLoadCatTable();
    }
  });
  document.getElementById('gxh_cat_btn').onclick = () => {
    gxhCatState.kw = gxhVal('gxh_cat_search');
    gxhCatState.page = 1;
    gxhLoadCatTable();
  };
  document.getElementById('gxh_cat_add').onclick = () => gxhEditCat();
  await gxhLoadCatTable();
}

/* ============================ 用户管理 ============================ */

/**
 * 渲染用户表格
 * @returns {Promise<void>}
 */
async function gxhLoadUserTable() {
  const q = `/admin/users?page=${gxhUserState.page}&size=${gxhUserState.size}` +
    (gxhUserState.kw ? '&kw=' + encodeURIComponent(gxhUserState.kw) : '');
  const data = await gxh_get(q);
  gxhUserState.total = data.total;
  gxhUserState.pages = data.pages;

  document.getElementById('gxh_user_table').innerHTML = data.list.map(u => `
    <tr>
      <td style="width:52px;font-size:22px">${gxh_escape(u.avatar || '🙂')}</td>
      <td><span class="gxh_name">${gxh_escape(u.nickname || u.username)}</span>
        <div class="gxh_sub">@${gxh_escape(u.username)}</div></td>
      <td><span class="gxh_tag ${u.role === 'admin' ? 'gxh_role' : ''}">${u.role === 'admin' ? '管理员' : '普通用户'}</span></td>
      <td><span class="gxh_tag ${u.status ? 'gxh_on' : 'gxh_off'}">${u.status ? '正常' : '已禁用'}</span></td>
      <td class="gxh_sub">${gxh_escape(String(u.created_at).slice(0, 10))}</td>
      <td class="gxh_sub">${gxh_escape(String(u.last_login_at || '—').slice(0, 16))}</td>
      <td>
        <div class="gxh_ops">
          <button class="gxh_btn-sm" data-edit="${u.id}">编辑</button>
          <button class="gxh_btn-sm gxh_danger" data-del="${u.id}">删除</button>
        </div>
      </td>
    </tr>`).join('') || '<tr><td colspan="7" class="gxh_empty-tip">没有匹配的用户</td></tr>';

  gxhAdminPager('gxh_user_pager', gxhUserState, p => {
    gxhUserState.page = Math.max(1, Math.min(gxhUserState.pages, p));
    gxhLoadUserTable();
  });

  document.getElementById('gxh_user_table').onclick = e => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    if (editBtn) gxhEditUser(Number(editBtn.dataset.edit), data.list);
    if (delBtn) gxhDeleteUser(Number(delBtn.dataset.del));
  };
}

/**
 * 编辑用户
 * @param {number} id - 用户主键
 * @param {Array<Object>} list - 当前页数据
 * @returns {void}
 */
function gxhEditUser(id, list) {
  const u = (list || []).find(x => x.id === id);
  if (!u) return;
  const body = `
    <div><label>用户名</label>
      <input type="text" value="${gxh_escape(u.username)}" disabled></div>
    <div><label>昵称</label>
      <input type="text" id="u_nick" value="${gxh_escape(u.nickname || '')}"></div>
    <div><label>角色</label>
      <select id="u_role">
        <option value="user" ${u.role === 'user' ? 'selected' : ''}>普通用户</option>
        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>管理员</option>
      </select></div>
    <div><label>状态</label>
      <select id="u_status">
        <option value="1" ${u.status ? 'selected' : ''}>正常</option>
        <option value="0" ${!u.status ? 'selected' : ''}>禁用</option>
      </select></div>`;

  gxhAdminModal('编辑用户 · ' + u.username, body, async () => {
    try {
      await gxh_put('/admin/users/' + id, {
        nickname: gxhVal('u_nick'), role: gxhVal('u_role'), status: Number(gxhVal('u_status'))
      });
      gxh_toast('已保存');
      await gxhLoadUserTable();
      return true;
    } catch (err) {
      gxh_toast(err.message);
      return false;
    }
  });
}

/**
 * 删除用户
 * @param {number} id - 用户主键
 * @returns {Promise<void>}
 */
async function gxhDeleteUser(id) {
  if (!confirm('确定删除该用户？其登录态与收藏会一并清除。')) return;
  try {
    await gxh_del('/admin/users/' + id);
    gxh_toast('已删除');
    await gxhLoadUserTable();
  } catch (e) {
    gxh_toast(e.message);
  }
}

/**
 * 初始化用户管理页
 * @returns {Promise<void>}
 */
async function gxhPageUser() {
  gxhAdminShell('user', '用户管理', '首页 / 用户管理');
  document.getElementById('gxh_user_search').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      gxhUserState.kw = e.target.value.trim();
      gxhUserState.page = 1;
      gxhLoadUserTable();
    }
  });
  document.getElementById('gxh_user_btn').onclick = () => {
    gxhUserState.kw = gxhVal('gxh_user_search');
    gxhUserState.page = 1;
    gxhLoadUserTable();
  };
  await gxhLoadUserTable();
}

/* ============================ 启动 ============================ */
(async () => {
  const ok = await gxhAdminGuard();
  if (!ok) return;
  const page = document.body.dataset.page;
  try {
    if (page === 'dashboard') await gxhPageDashboard();
    if (page === 'goods') await gxhPageGoods();
    if (page === 'category') await gxhPageCategory();
    if (page === 'user') await gxhPageUser();
  } catch (e) {
    console.error(e);
    gxh_toast(e.message);
  }
})();
