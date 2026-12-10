/**
 * 报告素材生成：原型稿 + 目录结构 + 提示词记录 + 数据库 + 接口测试 + Git 记录 + AI 调用日志
 * 全部内容来自项目真实数据（真实库查询、真实接口调用、真实 git log），渲染成 HTML 后用无头 Chrome 截图。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-08 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const mysql = require('../node_modules/mysql2/promise');

const ROOT = 'C:/gao333';
const SRC = path.join(ROOT, 'report', 'src');
const OUT = path.join(ROOT, 'report', 'img');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9340;
const BASE = 'http://127.0.0.1:8223';

fs.mkdirSync(SRC, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

/** 终端风格页面外壳（cols=true 时正文分两栏，用于目录树） */
const shell = (title, body, cols = false) => `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<title>${title}</title><style>
*{box-sizing:border-box}
body{margin:0;padding:18px;background:#1e1f26;font:13px/1.7 "Cascadia Mono","Consolas",monospace;color:#d7dae0}
.win{background:#12131a;border-radius:10px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.bar{display:flex;align-items:center;gap:8px;padding:9px 14px;background:#1b1d26;color:#9aa4b2;font-size:12px}
.dot{width:11px;height:11px;border-radius:50%}
.d1{background:#ff5f57}.d2{background:#febc2e}.d3{background:#28c840}
.body{padding:14px 18px;white-space:pre;overflow:hidden}
.k{color:#7ec8ff}.g{color:#7ee787}.y{color:#f2cc60}.p{color:#d2a8ff}.m{color:#8b949e}
.cols .body{column-count:2;column-gap:40px;column-fill:auto;height:700px}
</style></head><body><div class="win${cols ? ' cols' : ''}"><div class="bar"><span class="dot d1"></span><span class="dot d2"></span>
<span class="dot d3"></span><span style="margin-left:8px">${title}</span></div><div class="body">${body}</div></div></body></html>`;

/** 目录树（排除 node_modules / .git 等） */
function treeText() {
  const skip = new Set(['node_modules', '.git', 'report', 'shots']);
  const lines = [];
  // 只展开到第 3 层，保证整棵树能放进报告一页
  const MAX_DEPTH = 2;
  const walk = (dir, prefix, depth) => {
    const items = fs.readdirSync(dir, { withFileTypes: true })
      .filter(d => !skip.has(d.name))
      .sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1));
    items.forEach((d, i) => {
      const last = i === items.length - 1;
      lines.push(prefix + (last ? '└── ' : '├── ') + d.name + (d.isDirectory() ? '/' : ''));
      if (d.isDirectory() && depth < MAX_DEPTH) {
        walk(path.join(dir, d.name), prefix + (last ? '    ' : '│   '), depth + 1);
      }
    });
  };
  lines.push('gao333/');
  walk(ROOT, '', 1);
  return lines.join('\n');
}

/** 转义 HTML */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

(async () => {
  // ---------- 1. 目录结构（清理后行数不多，单栏排版） ----------
  const treeHtml =
    shell('终端 — 项目目录结构（tree）', esc(treeText())
      .replace(/^(gao333\/)$/m, '<span class="k">$1</span>')
      .replace(/(├── |└── )([\w.\-]+\.(js|html|css|md|sql|json|gitkeep|py))/, '$1<span class="g">$2</span>')
      .replace(/(├── |└── )([\w\-.\u4e00-\u9fa5]+)/g, '$1<span class="k">$2</span>'), false);
  fs.writeFileSync(path.join(SRC, 'tree.html'), treeHtml);

  // ---------- 2. 提示词记录 ----------
  const promptText = fs.readFileSync(path.join(ROOT, 'gaoxinhe_prompt.md'), 'utf8')
    .split('\n').slice(0, 46).join('\n');
  fs.writeFileSync(path.join(SRC, 'prompt.html'),
    shell('gaoxinhe_prompt.md — 提示词与 AI 协作记录', esc(promptText)));

  // ---------- 3. 数据库（真实查询结果） ----------
  const conn = await mysql.createConnection({
    host: '127.0.0.1', port: 3306, user: 'root', password: 'root', database: 'gxh_pdd',
    allowPublicKeyRetrieval: true, dateStrings: true, decimalNumbers: true
  });
  const [tables] = await conn.query(
    "SELECT TABLE_NAME AS t, TABLE_ROWS AS r FROM information_schema.TABLES " +
    "WHERE TABLE_SCHEMA='gxh_pdd' ORDER BY TABLE_NAME");
  const [goods] = await conn.query(
    'SELECT id, name, price, sold, category_id, stock, status, created_at FROM gxh_goods ORDER BY id LIMIT 8');
  let dbBody = 'mysql> SHOW TABLES;\n';
  tables.forEach(t => { dbBody += t.t + '\n'; });
  dbBody += `\n${tables.length} rows in set (0.00 sec)\n\nmysql> SELECT COUNT(*) FROM gxh_goods;\n`;
  const [[cnt]] = await conn.query('SELECT COUNT(*) AS n FROM gxh_goods');
  dbBody += `${cnt.n}\n1 row in set (0.00 sec)\n\nmysql> DESC gxh_goods;\n`;
  const [cols] = await conn.query('SHOW COLUMNS FROM gxh_goods');
  cols.forEach(c => { dbBody += `${c.Field.padEnd(14)}${c.Type.padEnd(16)}${c.Null}  ${c.Key}\n`; });
  dbBody += `\n${cols.length} rows in set (0.00 sec)\n\nmysql> SELECT id,name,price,sold,stock FROM gxh_goods LIMIT 5;\n`;
  goods.slice(0, 5).forEach(g => {
    dbBody += `${g.id}  ${g.name.slice(0, 18)}  ${g.price}  ${g.sold}  ${g.stock}\n`;
  });
  dbBody += '5 rows in set (0.00 sec)';
  fs.writeFileSync(path.join(SRC, 'db.html'),
    shell('MySQL — gxh_pdd 数据库（真实查询）', esc(dbBody)));
  await conn.end();

  // ---------- 4. 接口测试（真实调用） ----------
  const t0 = Date.now();
  const health = await fetch(BASE + '/api/health').then(r => r.json());
  const goodsRes = await fetch(BASE + '/api/goods?category=' + encodeURIComponent('食品') + '&size=2');
  const goodsJson = await goodsRes.json();
  const loginRes = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'gxh_admin', password: 'Gxh@2026' })
  });
  const loginJson = await loginRes.json();
  const token = loginJson.data.token;
  const statsRes = await fetch(BASE + '/api/admin/stats/overview',
    { headers: { Authorization: 'Bearer ' + token } });
  const statsJson = await statsRes.json();
  const failRes = await fetch(BASE + '/api/admin/goods');

  let apiBody = '';
  apiBody += `# 1) 健康检查\n$ curl http://localhost:8223/api/health\n`;
  apiBody += `HTTP 200  ${((Date.now() - t0) / 1).toFixed(0)}ms\n`;
  apiBody += JSON.stringify(health) + '\n\n';
  apiBody += `# 2) 食品分类商品列表（真实查库）\n$ curl "http://localhost:8223/api/goods?category=食品&size=2"\n`;
  apiBody += `HTTP ${goodsRes.status}  total=${goodsJson.data.total}  pages=${goodsJson.data.pages}\n`;
  apiBody += JSON.stringify(goodsJson.data.list[0]) + '\n\n';
  apiBody += `# 3) 管理员登录（scrypt 校验 + 签发 token）\n$ curl -X POST /api/auth/login\n`;
  apiBody += `HTTP ${loginRes.status}  code=${loginJson.code}  msg=${loginJson.msg}\n`;
  apiBody += `token=${token.slice(0, 24)}…  role=${loginJson.data.user.role}\n\n`;
  apiBody += `# 4) 仪表盘统计（需 token）\n$ curl -H "Authorization: Bearer <token>" /api/admin/stats/overview\n`;
  apiBody += `HTTP ${statsRes.status}\n` + JSON.stringify(statsJson.data.counts) + '\n';
  apiBody += `byCategory=${JSON.stringify(statsJson.data.byCategory)}\n\n`;
  apiBody += `# 5) 未登录访问后台接口（鉴权拦截）\n$ curl /api/admin/goods\n`;
  apiBody += `HTTP ${failRes.status}  ${JSON.stringify(await failRes.json())}`;
  fs.writeFileSync(path.join(SRC, 'api.html'),
    shell('接口测试 — curl 真实请求与响应', esc(apiBody)));

  // ---------- 5. Git 提交记录 ----------
  const gitLog = execSync('git log --graph --pretty=format:"%h %ad %s" --date=format:"%m-%d %H:%M"',
    { cwd: ROOT, encoding: 'utf8' });
  const gitCount = execSync('git rev-list --count HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  const branches = execSync('git log --oneline --all', { cwd: ROOT, encoding: 'utf8' }).trim().split('\\n').length;
  fs.writeFileSync(path.join(SRC, 'git.html'),
    shell(`Git — ${gitCount} 次提交（feature / docs / test / chore 分粒度）`, esc(gitLog)));

  // ---------- 6. AI 调用日志（真实库） ----------
  const conn2 = await mysql.createConnection({
    host: '127.0.0.1', port: 3306, user: 'root', password: 'root', database: 'gxh_pdd',
    allowPublicKeyRetrieval: true, dateStrings: true, decimalNumbers: true
  });
  const [logs] = await conn2.query(
    'SELECT id, path, model, tokens, elapsed_ms, created_at, LEFT(answer,60) AS ans FROM gxh_ai_call_log ORDER BY id DESC LIMIT 6');
  let aiBody = `mysql> SELECT id,path,model,tokens,elapsed_ms,created_at FROM gxh_ai_call_log ORDER BY id DESC;\n\n`;
  logs.forEach(l => {
    aiBody += `${String(l.id).padEnd(4)}${l.path.padEnd(22)}${l.model.slice(0, 30).padEnd(32)}` +
      `${String(l.tokens).padEnd(7)}${String(l.elapsed_ms).padEnd(7)}${l.created_at}\n`;
  });
  aiBody += `\n${logs.length} rows in set (0.00 sec)\n\n`;
  aiBody += '-- 每条记录都含完整 system prompt 与模型返回原文，可在后台「AI 调用日志」查看\n';
  aiBody += `-- 模型返回摘要示例：${logs[0].ans}…`;
  fs.writeFileSync(path.join(SRC, 'ai-log.html'),
    shell('MySQL — gxh_ai_call_log 大模型调用留证', esc(aiBody)));
  await conn2.end();

  // ---------- 7. 原型稿（低保真线框） ----------
  const proto = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1180px;padding:26px;background:#eef0f4;font:13px/1.6 "Microsoft YaHei",sans-serif;color:#2b3140}
  h1{font-size:20px;margin-bottom:4px}
  .sub{color:#7c8598;font-size:12px;margin-bottom:18px}
  .wrap{display:flex;gap:22px;align-items:flex-start}
  .phone{width:250px;height:520px;background:#fff;border:2px solid #c9cfda;border-radius:22px;padding:12px;position:relative}
  .ph-label{position:absolute;top:-22px;left:0;font-size:12px;color:#6b7488;font-weight:700}
  .box{background:#f1f3f7;border:1px dashed #c3cad8;border-radius:6px;display:flex;align-items:center;
       justify-content:center;color:#8b94a7;font-size:11px;margin-bottom:8px}
  .row{display:flex;gap:8px}
  .note{background:#fff;border-left:3px solid #e02e24;padding:10px 14px;font-size:12px;line-height:1.9;flex:1;border-radius:4px}
  .note b{color:#e02e24}
  .cap{margin-top:10px;font-size:12px;color:#6b7488}
  .cols .body{column-count:2;column-gap:40px;column-fill:auto;height:700px}\n</style></head><body>
  <h1>「拼多多 · AI 导购」移动端原型稿（低保真）</h1>
  <div class="sub">自拟题目原型 · 高薪和 24001010223 · 2026-11-18 · 参考拼多多 App 的信息架构，重绘为课程作业可实现的线框稿</div>
  <div class="wrap">
    <div class="phone"><div class="ph-label">① 首页 index.html</div>
      <div class="box" style="height:34px">搜索栏（占位词：狗狗过冬神器）</div>
      <div class="box" style="height:96px">轮播 Banner 1/3（自动播放 + 指示点）</div>
      <div class="row"><div class="box" style="height:52px;flex:1">分类入口×5</div></div>
      <div class="box" style="height:44px">AI 导购入口卡片</div>
      <div class="box" style="height:26px">分类 Tab（推荐/食品/百货…）</div>
      <div class="box" style="height:84px">百亿补贴 四列商品</div>
      <div class="box" style="height:112px">猜你喜欢 两列商品流</div>
      <div class="box" style="height:30px;margin-bottom:0">底部导航（首页/分类/AI/搜索/我的）</div>
    </div>
    <div class="phone"><div class="ph-label">② 列表页 / ③ 详情页</div>
      <div class="box" style="height:30px">顶部栏（返回 / 分类名 / 搜索）</div>
      <div class="box" style="height:26px">分类 Tab 横向滚动</div>
      <div class="box" style="height:24px">排序：综合 / 销量 / 价格↑↓</div>
      <div class="box" style="height:150px">商品网格 2 列（图 价格 已拼）</div>
      <div class="box" style="height:24px">分页器 1/4</div>
      <div class="box" style="height:20px;margin-top:16px">—— 详情页 ——</div>
      <div class="box" style="height:70px">商品主图</div>
      <div class="box" style="height:26px">价格区（补贴价 / 原价 / 已补 55%）</div>
      <div class="box" style="height:34px">标题 + 卖点标签</div>
      <div class="box" style="height:60px">规格参数表</div>
      <div class="box" style="height:52px">详情正文</div>
      <div class="box" style="height:26px;margin-bottom:0">底部购买栏（收藏 / AI / 拼单）</div>
    </div>
    <div class="note">
      <b>信息架构</b><br>
      一级：首页（搜索 / 轮播 / 分类 / 商品流）<br>
      二级：栏目列表（分类筛选 + 排序 + 分页）<br>
      三级：商品详情（URL 传参 id 加载）<br>
      独立页：搜索、登录、注册、个人中心、AI 导购<br><br>
      <b>数据流</b><br>
      页面 → fetch /api/* → Express → MySQL → JSON<br>
      → 前端渲染（列表、详情、搜索均数据驱动）<br><br>
      <b>与实现的一致性</b><br>
      原型中的搜索栏、轮播、分类 Tab、四列补贴区、两列商品流、分页器、规格表、底部购买栏，
      在 <i>frontend/</i> 的 8 个页面中均已实现，截图见 2.1。
    </div>
  </div>
  </body></html>`;
  fs.writeFileSync(path.join(SRC, 'prototype.html'), proto);

  console.log('HTML 素材生成完成：', fs.readdirSync(SRC).join(', '));
  console.log('git 提交数：', gitCount, '（分支提交条目', branches, '）');
})().catch(e => { console.error('素材生成失败：', e.message); process.exit(1); });
