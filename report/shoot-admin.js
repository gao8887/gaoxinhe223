/**
 * 截图后台页面（先调接口拿管理员 token，再注入 localStorage）
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-09 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:8223';
const OUT = 'C:/gao333/report/admin-check';
const PORT = 9352;
const PROFILE = 'C:/gao333/shots/.chrome-admin';

const TASKS = [
  { n: '00-admin-login', u: '/admin/login.html', auth: false, vp: { w: 900, h: 700 } },
  { n: '01-dashboard', u: '/admin/index.html', auth: true, vp: { w: 1360, h: 1800 } },
  { n: '02-goods', u: '/admin/goods.html', auth: true, vp: { w: 1360, h: 1100 } }
];

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const login = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'gxh_admin', password: 'Gxh@2026' })
  }).then(r => r.json());
  if (login.code !== 0) throw new Error('登录失败：' + login.msg);
  const token = login.data.token;
  const user = JSON.stringify(login.data.user);
  console.log('已获取管理员 token');

  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) { wsUrl = (await r.json()).webSocketDebuggerUrl; break; }
    } catch (e) { /* wait */ }
    await new Promise(r => setTimeout(r, 250));
  }
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  for (const t of TASKS) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (method, params = {}) => new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { resolve: res, reject: rej });
      ws.send(JSON.stringify({ id: i, method, params, sessionId }));
    });
    await s('Page.enable');
    await s('Runtime.enable');
    await s('Emulation.setDeviceMetricsOverride', {
      width: t.vp.w, height: t.vp.h, deviceScaleFactor: 2, mobile: false
    });
    if (t.auth) {
      await s('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('gxh_token', ${JSON.stringify(token)});` +
          `localStorage.setItem('gxh_user', ${JSON.stringify(user)});`
      });
    }
    await s('Page.navigate', { url: BASE + t.u });
    await new Promise(r => setTimeout(r, 2200));
    const shot = await s('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, t.n + '.png'), Buffer.from(shot.data, 'base64'));
    console.log('✅', t.n);
    await send('Target.closeTarget', { targetId });
  }
  ws.close();
  proc.kill();
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
