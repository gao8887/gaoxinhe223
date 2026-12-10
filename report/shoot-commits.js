/**
 * 截取 Gitee 提交记录页（网页版 Git 提交记录），用于报告 2.2.6
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-09 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9353;
const PROFILE = 'C:/gao333/shots/.chrome-commits';
const OUT = 'C:/gao333/report/img/commits.png';
const URL = 'https://gitee.com/gaoxinhe0628/gao223/commits/main';

// 关掉未登录访客的推广浮层与横幅
const CLEAN = `(function(){
  var n = 0;
  var words = ['不再自动展开', '免费加入', '点此查找更多帮助'];
  words.forEach(function (w) {
    var hits = [].slice.call(document.querySelectorAll('*')).filter(function (d) {
      return d.children.length === 0 && (d.textContent || '').indexOf(w) >= 0;
    });
    hits.forEach(function (el) {
      var e = el;
      for (var i = 0; i < 12 && e; i++) {
        var cs = getComputedStyle(e);
        if (cs.position === 'fixed' || cs.position === 'absolute') {
          e.style.display = 'none'; n++; return;
        }
        e = e.parentElement;
      }
      el.style.display = 'none'; n++;
    });
  });
  var big = [].slice.call(document.querySelectorAll('div,section')).filter(function (d) {
    return d.offsetHeight > 150 && d.offsetHeight < 520 && (d.textContent || '').indexOf('1400万') >= 0;
  });
  big.forEach(function (d) { d.style.display = 'none'; n++; });
  return n;
})()`;

(async () => {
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

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });

  await s('Page.enable');
  await s('Runtime.enable');
  await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1100, deviceScaleFactor: 2, mobile: false });
  await s('Page.navigate', { url: URL });
  await new Promise(r => setTimeout(r, 5000));

  for (let k = 0; k < 6; k += 1) {
    const r = await s('Runtime.evaluate', { expression: CLEAN, returnByValue: true });
    if (k === 0) console.log('清理干扰元素：', r.result && r.result.value);
    await new Promise(r => setTimeout(r, 400));
  }

  const shot = await s('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: 1280, height: 1100, scale: 1 }
  });
  fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
  console.log('已保存', OUT);
  ws.close();
  proc.kill();
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
