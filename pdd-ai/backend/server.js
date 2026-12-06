/**
 * 服务入口
 * 功能简介：启动 Express 服务（端口 8325），托管前端静态页面并提供 AI / 商城接口，
 *           统一处理跨域、JSON 解析、请求日志、错误响应。
 * 作者：高薪和 · 学号 24001010223
 * 启动：node backend/server.js  或  npm start
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const { formatTime, result } = require('./lib/util');
const aiRouter = require('./routes/ai');
const storeRouter = require('./routes/store');

const app = express();
const PORT = Number(process.env.PORT || 8325);

// ---------------------------------------------------------------------------
// 中间件
// ---------------------------------------------------------------------------

// 跨域：允许所有来源（实验要求），并放行预检请求
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// JSON 解析（限制 1MB）
app.use(express.json({ limit: '1mb' }));

// 请求日志：方法、路径、耗时，便于取证与排错
app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on('finish', () => {
    console.log(`[${formatTime()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`);
  });
  next();
});

// ---------------------------------------------------------------------------
// 路由
// ---------------------------------------------------------------------------
app.use('/api/ai', aiRouter);
app.use('/api', storeRouter);

// 前端静态资源（index.html 与 pdd 商城页面）
app.use(express.static(path.join(__dirname, '..', 'frontend'), { extensions: ['html'] }));

// 404 兜底：接口返回统一格式，页面返回 404 提示
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json(result(4004, `接口不存在：${req.originalUrl}`));
  }
  res.status(404).send('<h1>404</h1><p>页面不存在，请从 <a href="/index.html">首页</a> 进入。</p>');
});

// 全局错误处理：任何未捕获异常都转换为统一响应结构
app.use((err, req, res, next) => {
  console.error('[服务异常]', err && err.stack ? err.stack : err);
  if (res.headersSent) return next(err);
  res.status(500).json(result(5000, '服务内部错误：' + (err && err.message ? err.message : '未知错误')));
});

// ---------------------------------------------------------------------------
// 启动
// ---------------------------------------------------------------------------
const server = app.listen(PORT, () => {
  const mode = String(process.env.LLM_MOCK || '0') === '1' ? '离线模拟(mock)' : '真实调用(real)';
  console.log('=========================================================');
  console.log(` 拼多多 · AI 导购客服  已启动`);
  console.log(` 地址：http://localhost:${PORT}/index.html`);
  console.log(` 端口：${PORT}（学号后三位）`);
  console.log(` 模型：${process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash'}  模式：${mode}`);
  console.log(` 接口：POST /api/ai/chat | POST /api/ai/recommend | GET /api/goods | GET /api/health`);
  console.log('=========================================================');
});

// 优雅退出：关闭 HTTP 服务，避免端口占用
['SIGINT', 'SIGTERM'].forEach(sig => {
  process.on(sig, () => {
    console.log(`\n收到 ${sig}，正在关闭服务…`);
    server.close(() => process.exit(0));
  });
});

module.exports = app;
