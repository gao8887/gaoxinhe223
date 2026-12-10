/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 服务入口
 * 功能简介：启动 Express 服务（端口 8223），托管前端静态页面，挂载
 *           前台商城 / 登录注册 / 后台管理 / AI 导购 四组接口，
 *           统一处理跨域、JSON 解析、请求日志与错误响应。
 * 启动：node backend/server.js  或  npm start
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { formatTime, result } = require('./lib/util');
const aiRouter = require('./routes/ai');
const shopRouter = require('./routes/shop');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = Number(process.env.PORT || 8223);

// ---------------------------------------------------------------------------
// 中间件
// ---------------------------------------------------------------------------

// 跨域：按项目规则使用 cors 中间件开放全部来源，本配置仅用于课程作业
app.use(cors());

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
// 路由（按前缀挂载，顺序不影响匹配）
// ---------------------------------------------------------------------------
app.use('/api/auth', authRouter);   // 验证码 / 注册 / 登录 / 个人资料
app.use('/api/admin', adminRouter); // 后台管理（内部统一 requireAdmin 鉴权）
app.use('/api/ai', aiRouter);       // AI 导购（对话 / 结构化输出）
app.use('/api', shopRouter);        // 分类 / 商品 / 搜索 / 收藏 / 会话 / 健康检查

// 前端静态资源：前台页面在 frontend/，后台页面在 frontend/admin/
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
  const { PROVIDER } = require('./lib/repo');
  const DB_LABEL = {
    mysql: `MySQL（${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'gxh_pdd'}）`,
    sqlite: 'SQLite（backend/data/pdd_ai.sqlite）',
    supabase: `Supabase（${process.env.SUPABASE_URL || '未配置 URL'}）`
  };
  const dbLabel = DB_LABEL[PROVIDER] || PROVIDER;
  console.log('=========================================================');
  console.log(' 拼多多 · AI 导购  已启动');
  console.log(` 前台：http://localhost:${PORT}/index.html`);
  console.log(` 后台：http://localhost:${PORT}/admin/index.html`);
  console.log(` 端口：${PORT}（学号后三位）`);
  console.log(` 数据源：${dbLabel}　[DB_PROVIDER=${PROVIDER}]`);
  console.log(` 模型：${process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash'}  模式：${mode}`);
  console.log('=========================================================');
});

// 优雅退出：关闭 HTTP 服务与数据库，避免端口占用与文件锁
['SIGINT', 'SIGTERM'].forEach(sig => {
  process.on(sig, () => {
    console.log(`\n收到 ${sig}，正在关闭服务…`);
    server.close(() => process.exit(0));
  });
});

module.exports = app;
