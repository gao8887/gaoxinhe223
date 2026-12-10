/**
 * 截取 Gitee 仓库首页，作为报告 2.2.6「发布网址在线访问截图」。
 * 策略：先点击“我知道了，不再自动展开”关掉服务浮层（该动作会写入 localStorage），
 *       刷新后浮层不再出现，再隐藏访客横幅并截图。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-08 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9343;
const PROFILE = 'C:/gao333/shots/.chrome-repo';
const OUT = 'C:/gao333/report/img/repo.png';
const URL = 'https://gitee.com/gaoxinhe0628/gao223/tree/main/backend';

// 关闭按钮的固定屏幕坐标（1280x1050 视口实测）
const CLOSE_POS = { x: 677, y: 505 };

// 隐藏访客横幅与右下帮助气泡
const REMOVE_MODAL = "(function(){" +
  "var n=0;" +
  "[].slice.call(document.querySelectorAll('body > div, body > section, body > aside'))" +
  ".filter(function(d){return (d.textContent||'').indexOf('不再自动展开')>=0;})" +
  ".forEach(function(d){d.remove();n++;});" +
  "return n;})()";

const HIDE_GUEST = "(function(){" +
  "var words=['免费加入','点此查找更多帮助'],n=0;" +
  "words.forEach(function(w){" +
  "  [].slice.call(document.querySelectorAll('*')).filter(function(d){return d.children.length===0&&(d.textContent||'').indexOf(w)>=0;})" +
  "  .forEach(function(el){var e=el;" +
  "    for(var i=0;i<12&&e;i++){var cs=getComputedStyle(e);" +
  "      if(cs.position==='fixed'||cs.position==='absolute'){e.style.display='none';n++;return;}e=e.parentElement;}" +
  "    el.style.display='none';n++;});});" +
  "var big=[].slice.call(document.querySelectorAll('div,section'))" +
  ".filter(function(d){return d.offsetHeight>150&&d.offsetHeight<520&&(d.textContent||'').indexOf('1400万')>=0;});" +
  "big.forEach(function(d){d.style.display='none';n++;});" +
  "return n;})()";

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
  await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1050, deviceScaleFactor: 2, mobile: false });

  // 第一次访问：点击关闭浮层（写入 localStorage）
  await s('Page.navigate', { url: URL });
  await new Promise(r => setTimeout(r, 5000));
  for (const type of ['mousePressed', 'mouseReleased']) {
    await s('Input.dispatchMouseEvent', {
      type, x: CLOSE_POS.x, y: CLOSE_POS.y, button: 'left', clickCount: 1
    });
  }
  await new Promise(r => setTimeout(r, 1500));

  // 刷新：浮层应不再自动展开
  await s('Page.reload', { ignoreCache: false });
  await new Promise(r => setTimeout(r, 7000));

  const rm = await s('Runtime.evaluate', { expression: REMOVE_MODAL, returnByValue: true });
  console.log('移除浮层节点：', rm.result && rm.result.value);
  const hidden = await s('Runtime.evaluate', { expression: HIDE_GUEST, returnByValue: true });
  console.log('隐藏访客元素：', hidden.result && hidden.result.value);
  await new Promise(r => setTimeout(r, 1200));

  const shot = await s('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: 1280, height: 1000, scale: 1 }
  });
  fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
  console.log('已保存', OUT);
  ws.close();
  proc.kill();
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
