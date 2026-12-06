/**
 * 商城与通用接口路由
 * 功能简介：提供商品目录、会话管理、运行状态等基础接口，供前端页面调用。
 * 作者：高薪和
 */
const express = require('express');
const router = express.Router();
const { GOODS_CATALOG, CATEGORIES } = require('../../catalog');
const { result } = require('../lib/util');
const { modeInfo } = require('../lib/llm');
const store = require('../lib/store');

/**
 * GET /api/goods
 * 功能：返回商品列表，可按分类过滤，供首页商品流与商品卡片使用
 * 查询参数：category（可选，分类名）
 * 响应体：{ code, msg, data: { list, categories } }
 */
router.get('/goods', (req, res) => {
  const category = String(req.query.category || '').trim();
  const list = category && category !== '推荐'
    ? GOODS_CATALOG.filter(g => g.category === category)
    : GOODS_CATALOG;
  res.json(result(0, 'ok', { list, categories: CATEGORIES, total: list.length }));
});

/**
 * GET /api/goods/:id
 * 功能：查询单个商品详情
 * @param {string} id - 商品编号，如 G1005
 * @returns {{code:number,msg:string,data:Object|null}} 商品对象或 null
 */
router.get('/goods/:id', (req, res) => {
  const goods = GOODS_CATALOG.find(g => g.id === req.params.id);
  if (!goods) return res.json(result(4004, '商品不存在'));
  res.json(result(0, 'ok', goods));
});

/**
 * GET /api/sessions
 * 功能：返回最近会话列表，支持历史对话回放
 * 响应体：{ code, msg, data: { list, stats } }
 */
router.get('/sessions', (req, res) => {
  res.json(result(0, 'ok', { list: store.listSessions(20), stats: store.stats() }));
});

/**
 * GET /api/sessions/:id/messages
 * 功能：返回某个会话的历史消息
 * @param {number} id - 会话主键
 * @returns {{code:number,msg:string,data:Array}} 消息数组
 */
router.get('/sessions/:id/messages', (req, res) => {
  const session = store.getSession(req.params.id);
  if (!session) return res.json(result(4004, '会话不存在'));
  res.json(result(0, 'ok', { session, list: store.listMessages(session.id, 50) }));
});

/**
 * DELETE /api/sessions/:id
 * 功能：删除会话及其消息
 * @param {number} id - 会话主键
 * @returns {{code:number,msg:string,data:null}} 操作结果
 */
router.delete('/sessions/:id', (req, res) => {
  const ok = store.removeSession(req.params.id);
  res.json(result(ok ? 0 : 4004, ok ? '已删除' : '会话不存在'));
});

/**
 * GET /api/health
 * 功能：返回服务运行状态与当前模型模式（真实调用 / 离线模拟），便于自检
 * 响应体：{ code, msg, data: { ok, mock, model, hasKey, port, uptime } }
 */
router.get('/health', (req, res) => {
  const info = modeInfo();
  res.json(result(0, 'ok', {
    ok: true,
    mock: info.mock,
    model: info.model,
    hasKey: info.hasKey,
    baseUrl: info.baseUrl,
    port: Number(process.env.PORT || 8325),
    uptime_s: Math.round(process.uptime()),
    node: process.version
  }));
});

module.exports = router;
