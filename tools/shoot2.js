/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 页面截图脚本（report 用）
 * 功能简介：用 Chrome DevTools Protocol 驱动无头 Chrome，按任务清单打开前台/后台页面、
 *           注入登录 token、模拟点击与输入，截取视口图或整页长图，并收集控制台日志。
 * 用法：
 *   node tools/shoot2.js              # 全部任务
 *   node tools/shoot2.js home         # 只跑名字含 home 的任务
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8223';
const OUT_DIR = path.join(__dirname, '..', 'shots');
const DEBUG_PORT = 9334;

/* --------------------------------------------------------------------------
 * 任务清单
 * vp       视口尺寸
 * login    是否需要注入登录 token（'admin' 用管理员账号）
 * full     是否整页长图
 * ------------------------------------------------------------------------ */

/** 前台移动端视口 */
const MOBILE = { width: 430, height: 932 };
/** 后台桌面视口 */
const DESKTOP = { width: 1360, height: 900 };

const TASKS = [
  { name: 'r01-home', url: '/index.html', vp: MOBILE, wait: 1500, full: true, desc: '首页（轮播 + 分类 Tab + 商品流）' },
  { name: 'r02-list', url: '/list.html?cat=百货', vp: MOBILE, wait: 1200, full: true, desc: '列表页（分类 + 排序 + 分页）' },
  { name: 'r03-detail', url: '/detail.html?id=G1005', vp: MOBILE, wait: 1200, full: true, desc: '详情页（URL 传参 + 规格 + 推荐）' },
  { name: 'r04-profile', url: '/profile.html', vp: MOBILE, wait: 1600, full: true, login: 'user', desc: '个人中心（收藏 + 统计）' },
  { name: 'r05-login', url: '/login.html', vp: MOBILE, wait: 1000, desc: '登录页' },
  { name: 'r06-register', url: '/register.html', vp: MOBILE, wait: 1200, full: true, desc: '注册页（图形验证码 + 密码强度）' },
  { name: 'r07-search', url: '/search.html?kw=' + encodeURIComponent('百货'), vp: MOBILE, wait: 1400, full: true, desc: '搜索页（关键词 + 历史 + 结果）' },
  { name: 'r08-ai', url: '/ai.html', vp: MOBILE, wait: 1500, desc: 'AI 导购客服页' },
  { name: 'r09-admin-dashboard', url: '/admin/index.html', vp: DESKTOP, wait: 2200, login: 'admin', full: true, desc: '后台仪表盘（真实统计图表）' },
  { name: 'r10-admin-goods', url: '/admin/goods.html', vp: DESKTOP, wait: 1600, login: 'admin', full: true, desc: '后台商品管理（搜索 + 分页 + 弹窗）' },
  { name: 'r11-admin-category', url: '/admin/category.html', vp: DESKTOP, wait: 1500, login: 'admin', full: true, desc: '后台分类管理' },
  { name: 'r12-admin-user', url: '/admin/user.html', vp: DESKTOP, wait: 1500, login: 'admin', full: true, desc: '后台用户管理' }
];

/**
 * 确保目录存在
 * @param {string} dir - 目录
 * @returns {void}
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/** 简易 CDP 客户端 */
class CDP {
  /**
   * @param {string} wsUrl - 浏览器调试地址
   */
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', () => reject(new Error('WebSocket 连接失败')));
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.handlers.has(msg.method)) {
        this.handlers.get(msg.method).forEach(fn => fn(msg.params));
      }
    });
  }

  /**
   * 发送命令
   * @param {string} method - CDP 方法
   * @param {Object} [params] - 参数
   * @returns {Promise<any>} 结果
   */
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  /**
   * 监听事件
   * @param {string} method - 事件名
   * @param {Function} fn - 回调
   * @returns {void}
   */
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }

  /** 关闭连接 */
  close() {
    try { this.ws.close(); } catch (e) { /* 忽略 */ }
  }
}

/**
 * 启动无头 Chrome
 * @returns {Promise<{proc:Object, wsUrl:string}>} 进程与调试地址
 */
async function launchChrome() {
  ensureDir(OUT_DIR);
  const proc = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    '--window-size=430,932',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${path.join(OUT_DIR, '.chrome-profile2')}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ], { stdio: 'ignore' });

  for (let i = 0; i < 80; i += 1) {
    try {
      const resp = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (resp.ok) {
        const info = await resp.json();
        return { proc, wsUrl: info.webSocketDebuggerUrl };
      }
    } catch (e) { /* 继续等 */ }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Chrome 调试端口未就绪');
}

/**
 * 调用后端登录接口拿 token
 * @param {string} username - 账号
 * @param {string} password - 密码
 * @returns {Promise<{token:string, user:Object}>} 登录结果
 */
async function login(username, password) {
  const resp = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const json = await resp.json();
  if (json.code !== 0) throw new Error('登录失败：' + json.msg);
  return json.data;
}

/**
 * 执行单个截图任务
 * @param {CDP} cdp - CDP 客户端
 * @param {Object} task - 任务定义
 * @param {Object} cred - 登录凭证
 * @returns {Promise<Object>} 任务结果
 */
async function runTask(cdp, task, cred) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

  /**
   * 在指定会话里发送命令
   * @param {string} method - CDP 方法
   * @param {Object} [params] - 参数
   * @returns {Promise<any>} 结果
   */
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++cdp.id;
    cdp.pending.set(id, { resolve, reject });
    cdp.ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const logs = [];
  cdp.on('Runtime.consoleAPICalled', p => {
    const text = (p.args || []).map(a => {
      if (a.type === 'string') return a.value;
      if (a.value !== undefined) return JSON.stringify(a.value);
      return a.description || a.type;
    }).join(' ');
    logs.push(`[console.${p.type}] ${text}`);
  });
  cdp.on('Runtime.exceptionThrown', p => {
    logs.push('[exception] ' + (p.exceptionDetails.exception
      ? p.exceptionDetails.exception.description
      : p.exceptionDetails.text));
  });

  await send('Page.enable');
  await send('Runtime.enable');

  const vp = task.vp || MOBILE;
  await send('Emulation.setDeviceMetricsOverride', {
    width: vp.width, height: vp.height, deviceScaleFactor: 2, mobile: vp.width < 700
  });

  // 注入登录态：在页面脚本执行前写入 localStorage
  if (task.login && cred) {
    const u = task.login === 'admin' ? cred.admin : cred.user;
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `localStorage.setItem('gxh_token', ${JSON.stringify(u.token)});` +
        `localStorage.setItem('gxh_user', ${JSON.stringify(JSON.stringify(u.user))});`
    });
  }

  await send('Page.navigate', { url: BASE + task.url });
  await new Promise(r => setTimeout(r, task.wait || 1200));

  if (task.after) await task.after(send);
  if (task.after) await new Promise(r => setTimeout(r, 600));

  // 整页截图：按内容高度重设视口再截
  if (task.full) {
    const metrics = await send('Page.getLayoutMetrics');
    const h = Math.min(4200, Math.ceil(metrics.cssContentSize.height));
    await send('Emulation.setDeviceMetricsOverride', {
      width: vp.width, height: h, deviceScaleFactor: 2, mobile: vp.width < 700
    });
    await new Promise(r => setTimeout(r, 400));
  }

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(OUT_DIR, task.name + '.png');
  fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
  fs.writeFileSync(path.join(OUT_DIR, task.name + '.console.txt'),
    logs.join('\n') || '（无控制台输出）', 'utf8');

  await cdp.send('Target.closeTarget', { targetId });
  return { name: task.name, file, logs, desc: task.desc };
}

(async () => {
  const only = process.argv[2];
  const cred = {
    admin: await login('gxh_admin', 'Gxh@2026'),
    user: await login('gxh_gaoxinhe', 'Gxh@123456')
  };
  console.log('登录凭证已获取（管理员 / 普通用户）');

  const { proc, wsUrl } = await launchChrome();
  const cdp = new CDP(wsUrl);
  await cdp.ready;

  const results = [];
  for (const task of TASKS) {
    if (only && !task.name.includes(only)) continue;
    try {
      const r = await runTask(cdp, task, cred);
      results.push(r);
      console.log(`✅ ${r.name}  ${r.desc}  (console ${r.logs.length} 条)`);
    } catch (e) {
      console.error(`❌ ${task.name} 失败：`, e.message);
    }
  }

  cdp.close();
  proc.kill();
  console.log(`\n共生成 ${results.length} 张截图，目录：${OUT_DIR}`);
})().catch(e => {
  console.error('截图脚本失败：', e);
  process.exit(1);
});
