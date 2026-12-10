/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 后台管理接口路由
 * 功能简介：仪表盘统计、商品 / 分类 / 用户三个实体的增删改查（含搜索与分页）、
 *           AI 调用日志查询。全部接口经 requireAdmin 校验，未登录 401、非管理员 403。
 *           数据读写走仓库层，SQLite（路径 A）与 Supabase（路径 B）均可用。
 */
const express = require('express');
const router = express.Router();
const repo = require('../lib/repo');
const { toGoods, pageData } = require('../lib/repo');
const { result } = require('../lib/util');
const { requireAdmin } = require('../lib/auth');

// 后台所有接口统一鉴权
router.use(requireAdmin);

/**
 * 解析分页参数
 * @param {Object} query - req.query
 * @returns {{page:number,size:number}} 分页参数
 */
function pageParams(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(query.size) || 8));
  return { page, size };
}

/**
 * 校验并整理商品入参
 * @param {Object} body - 请求体
 * @returns {{error:string}|{data:Object}} 错误信息或整理后的字段
 */
function pickGoodsBody(body) {
  const name = String(body.name || '').trim();
  const price = Number(body.price);
  const origin = Number(body.origin) || price;
  const categoryId = Number(body.category_id);
  if (!name || name.length > 40) return { error: '商品名称不能为空且不超过 40 字' };
  if (!(price > 0)) return { error: '售价必须大于 0' };
  if (origin < price) return { error: '原价不能小于售价' };
  return {
    data: {
      name, price, origin, category_id: categoryId,
      icon: String(body.icon || '📦').slice(0, 4),
      tags: String(body.tags || '').split(/[,，]/).map(s => s.trim()).filter(Boolean).join(','),
      sold: Number(body.sold) || 0,
      ship: String(body.ship || '48小时内发货'),
      stock: Math.max(0, Number(body.stock) || 0),
      intro: String(body.intro || '').trim(),
      detail: String(body.detail || '').trim(),
      status: body.status === 0 || body.status === '0' ? 0 : 1
    }
  };
}

/**
 * GET /api/admin/stats/overview
 * 功能：仪表盘数据（总数卡片、各分类商品数、近 7 天新增、热销 Top5）
 */
router.get('/stats/overview', async (req, res) => {
  const data = await repo.statsOverview();
  res.json(result(0, 'ok', data));
});

// ---------------------------------------------------------------------------
// 实体一：商品
// ---------------------------------------------------------------------------

/**
 * GET /api/admin/goods
 * 功能：后台商品列表（含下架商品），支持关键词搜索与分页
 */
router.get('/goods', async (req, res) => {
  const p = pageParams(req.query);
  const { list, total } = await repo.listGoods({
    kw: String(req.query.kw || '').trim(),
    page: p.page, size: p.size, sort: 'updated', onlyOn: false
  });
  res.json(result(0, 'ok', pageData(list.map(toGoods), total, p)));
});

/**
 * POST /api/admin/goods
 * 功能：新增商品；编号留空时自动生成
 */
router.post('/goods', async (req, res) => {
  const checked = pickGoodsBody(req.body || {});
  if (checked.error) return res.json(result(4001, checked.error));
  const g = checked.data;
  if (!(await repo.findCategory(g.category_id))) return res.json(result(4001, '请选择有效的分类'));

  let id = String((req.body || {}).id || '').trim();
  if (!id) {
    id = await repo.nextGoodsId();
  } else if (await repo.findGoods(id)) {
    return res.json(result(4002, '商品编号已存在'));
  }

  const row = await repo.createGoods({ ...g, id });
  res.json(result(0, '新增成功', toGoods(row)));
});

/**
 * PUT /api/admin/goods/:id
 * 功能：修改商品
 */
router.put('/goods/:id', async (req, res) => {
  const old = await repo.findGoods(req.params.id);
  if (!old) return res.json(result(4004, '商品不存在'));
  const checked = pickGoodsBody(req.body || {});
  if (checked.error) return res.json(result(4001, checked.error));
  if (!(await repo.findCategory(checked.data.category_id))) {
    return res.json(result(4001, '请选择有效的分类'));
  }
  const row = await repo.updateGoods(old.id, checked.data);
  res.json(result(0, '保存成功', toGoods(row)));
});

/**
 * DELETE /api/admin/goods/:id
 * 功能：删除商品，同时清理其收藏记录
 */
router.delete('/goods/:id', async (req, res) => {
  const ok = await repo.deleteGoods(req.params.id);
  if (!ok) return res.json(result(4004, '商品不存在'));
  await repo.clearFavoritesByGoods(req.params.id);
  res.json(result(0, '已删除'));
});

// ---------------------------------------------------------------------------
// 实体二：分类
// ---------------------------------------------------------------------------

/**
 * GET /api/admin/categories
 * 功能：分类列表（含每个分类的商品数），支持搜索与分页
 */
router.get('/categories', async (req, res) => {
  const p = pageParams(req.query);
  const { list, total } = await repo.listCategories({
    onlyOn: false, kw: String(req.query.kw || '').trim(), page: p.page, size: p.size
  });
  res.json(result(0, 'ok', pageData(list, total, p)));
});

/**
 * POST /api/admin/categories
 * 功能：新增分类
 */
router.post('/categories', async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  if (!name || name.length > 10) return res.json(result(4001, '分类名称不能为空且不超过 10 字'));
  if (await repo.findCategoryByName(name)) return res.json(result(4002, '分类名称已存在'));
  const row = await repo.createCategory({
    name, icon: String(body.icon || '🏷️').slice(0, 4),
    sort: Number(body.sort) || 99, status: body.status === 0 ? 0 : 1
  });
  res.json(result(0, '新增成功', row));
});

/**
 * PUT /api/admin/categories/:id
 * 功能：修改分类
 */
router.put('/categories/:id', async (req, res) => {
  const old = await repo.findCategory(req.params.id);
  if (!old) return res.json(result(4004, '分类不存在'));
  const body = req.body || {};
  const name = String(body.name || old.name).trim();
  const dup = await repo.findCategoryByName(name);
  if (dup && Number(dup.id) !== Number(old.id)) return res.json(result(4002, '分类名称已存在'));
  const row = await repo.updateCategory(old.id, {
    name, icon: String(body.icon || old.icon).slice(0, 4),
    sort: Number(body.sort) || old.sort, status: body.status === 0 ? 0 : 1
  });
  res.json(result(0, '保存成功', row));
});

/**
 * DELETE /api/admin/categories/:id
 * 功能：删除分类；分类下仍有商品时拒绝
 */
router.delete('/categories/:id', async (req, res) => {
  const used = await repo.countGoodsInCategory(req.params.id);
  if (used > 0) return res.json(result(4003, `该分类下还有 ${used} 件商品，请先移出或删除商品`));
  const ok = await repo.deleteCategory(req.params.id);
  res.json(result(ok ? 0 : 4004, ok ? '已删除' : '分类不存在'));
});

// ---------------------------------------------------------------------------
// 实体三：用户
// ---------------------------------------------------------------------------

/**
 * GET /api/admin/users
 * 功能：用户列表（不含密码字段），支持搜索与分页
 */
router.get('/users', async (req, res) => {
  const p = pageParams(req.query);
  const { list, total } = await repo.listUsers({
    kw: String(req.query.kw || '').trim(), page: p.page, size: p.size
  });
  res.json(result(0, 'ok', pageData(list, total, p)));
});

/**
 * PUT /api/admin/users/:id
 * 功能：修改昵称、角色、启用状态（禁止把自己禁用/降级）
 */
router.put('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  const row = await repo.findUserById(id);
  if (!row) return res.json(result(4004, '用户不存在'));
  const body = req.body || {};
  if (id === req.user.id && (Number(body.status) === 0 || (body.role && body.role !== 'admin'))) {
    return res.json(result(4005, '不能禁用或降权当前登录的管理员账号'));
  }
  const status = Number(body.status) === 0 ? 0 : 1;
  await repo.updateUser(id, {
    nickname: String(body.nickname || row.nickname).trim(),
    role: body.role === 'admin' || body.role === 'user' ? body.role : row.role,
    status
  });
  if (status === 0) await repo.deleteTokensByUser(id);
  res.json(result(0, '保存成功'));
});

/**
 * DELETE /api/admin/users/:id
 * 功能：删除用户（连带 token 与收藏），不允许删除自己
 */
router.delete('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.json(result(4005, '不能删除当前登录的账号'));
  const ok = await repo.deleteUser(id);
  if (!ok) return res.json(result(4004, '用户不存在'));
  await repo.deleteTokensByUser(id);
  await repo.clearFavoritesByUser(id);
  res.json(result(0, '已删除'));
});

// ---------------------------------------------------------------------------
// AI 调用日志
// ---------------------------------------------------------------------------

/**
 * GET /api/admin/ai/logs
 * 功能：分页查询大模型调用记录
 */
router.get('/ai/logs', async (req, res) => {
  const p = pageParams(req.query);
  const { list, total } = await repo.listAiLogs({ page: p.page, size: p.size });
  res.json(result(0, 'ok', pageData(list, total, p)));
});

/**
 * GET /api/admin/ai/logs/:id
 * 功能：查询单条调用记录的完整提示词与返回内容
 */
router.get('/ai/logs/:id', async (req, res) => {
  const row = await repo.findAiLog(req.params.id);
  if (!row) return res.json(result(4004, '记录不存在'));
  res.json(result(0, 'ok', row));
});

module.exports = router;
