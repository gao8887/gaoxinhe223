/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 前台商城接口路由
 * 功能简介：分类、商品列表（分页/分类/关键词/排序）、详情（含相关推荐）、搜索、
 *           收藏、AI 会话回放与健康检查。数据来源由仓库层决定（SQLite / Supabase）。
 */
const express = require('express');
const router = express.Router();
const repo = require('../lib/repo');
const { toGoods, pageData, PROVIDER } = require('../lib/repo');
const { result } = require('../lib/util');
const { modeInfo } = require('../lib/llm');
const { requireAuth } = require('../lib/auth');
const store = require('../lib/store');
const { soldText } = require('../lib/format');

/**
 * 解析分页参数并做边界保护
 * @param {Object} query - req.query
 * @returns {{page:number,size:number}} 分页参数
 */
function pageParams(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(query.size) || 8));
  return { page, size };
}

/**
 * GET /api/categories
 * 功能：返回上架分类（含每类商品数）
 */
router.get('/categories', async (req, res) => {
  const rows = await repo.listCategories({ onlyOn: true });
  res.json(result(0, 'ok', rows.list));
});

/**
 * GET /api/goods
 * 功能：商品列表，支持 category / kw / sort / page / size
 */
router.get('/goods', async (req, res) => {
  const p = pageParams(req.query);
  const opt = {
    kw: String(req.query.kw || '').trim(),
    category: String(req.query.category || '').trim(),
    sort: req.query.sort,
    page: p.page,
    size: p.size,
    onlyOn: true
  };
  const { list, total } = await repo.listGoods(opt);
  res.json(result(0, 'ok', pageData(list.map(toGoods), total, p)));
});

/**
 * GET /api/goods/search?kw=xxx&page=1
 * 功能：关键词搜索（独立接口便于统计搜索行为）
 */
router.get('/goods/search', async (req, res) => {
  const kw = String(req.query.kw || '').trim();
  if (!kw) return res.json(result(4001, '请输入搜索关键词'));
  const p = pageParams(req.query);
  const { list, total } = await repo.listGoods({
    kw, sort: req.query.sort, page: p.page, size: p.size, onlyOn: true
  });
  res.json(result(0, 'ok', { kw, ...pageData(list.map(toGoods), total, p) }));
});

/**
 * GET /api/goods/:id
 * 功能：商品详情（附带同类推荐）
 */
router.get('/goods/:id', async (req, res) => {
  const row = await repo.findGoods(req.params.id);
  if (!row) return res.json(result(4004, '商品不存在或已下架'));
  const goods = toGoods(row);
  const related = (await repo.relatedGoods(goods.category_id, goods.id, 4)).map(toGoods);
  res.json(result(0, 'ok', { ...goods, related }));
});

/**
 * GET /api/sessions
 * 功能：AI 会话列表
 */
router.get('/sessions', async (req, res) => {
  const userId = req.query.user_id ? Number(req.query.user_id) : undefined;
  res.json(result(0, 'ok', {
    list: await store.listSessions(20, userId),
    stats: await store.stats()
  }));
});

/**
 * GET /api/sessions/:id/messages
 * 功能：查询某个会话的历史消息
 */
router.get('/sessions/:id/messages', async (req, res) => {
  const session = await store.getSession(req.params.id);
  if (!session) return res.json(result(4004, '会话不存在'));
  res.json(result(0, 'ok', { session, list: await store.listMessages(session.id, 50) }));
});

/**
 * DELETE /api/sessions/:id
 * 功能：删除会话及其消息
 */
router.delete('/sessions/:id', async (req, res) => {
  const ok = await store.removeSession(req.params.id);
  res.json(result(ok ? 0 : 4004, ok ? '已删除' : '会话不存在'));
});

/**
 * GET /api/favorites
 * 功能：当前登录用户的收藏列表
 */
router.get('/favorites', requireAuth, async (req, res) => {
  const rows = await store.listFavorites(req.user.id);
  res.json(result(0, 'ok', {
    total: rows.length,
    list: rows.map(r => ({
      ...r,
      tags: String(r.tags || '').split(',').filter(Boolean),
      soldText: soldText(r.sold)
    }))
  }));
});

/**
 * POST /api/favorites/:goodsId
 * 功能：收藏商品
 */
router.post('/favorites/:goodsId', requireAuth, async (req, res) => {
  const goods = await repo.findGoods(req.params.goodsId);
  if (!goods || Number(goods.status) !== 1) return res.json(result(4004, '商品不存在'));
  const added = await store.addFavorite(req.user.id, goods.id);
  res.json(result(0, added ? '已收藏' : '已收藏过', { favorited: true, added }));
});

/**
 * DELETE /api/favorites/:goodsId
 * 功能：取消收藏
 */
router.delete('/favorites/:goodsId', requireAuth, async (req, res) => {
  const removed = await store.removeFavorite(req.user.id, req.params.goodsId);
  res.json(result(0, removed ? '已取消收藏' : '未收藏', { favorited: false, removed }));
});

/**
 * GET /api/health
 * 功能：服务自检：运行模式、模型、数据源、数据量
 */
router.get('/health', async (req, res) => {
  const info = modeInfo();
  const ping = await repo.ping();
  res.json(result(0, 'ok', {
    ok: true,
    mock: info.mock,
    model: info.model,
    hasKey: info.hasKey,
    port: Number(process.env.PORT || 8325),
    uptime_s: Math.round(process.uptime()),
    node: process.version,
    provider: PROVIDER,
    datasource: ping,
    ai: await store.stats()
  }));
});

module.exports = router;
