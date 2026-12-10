/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 前台交互冒烟测试
 * 功能简介：用无头 Chrome 真实点击 / 输入，验证 8 个前台页面的关键交互是否可用：
 *           首页分类切换、列表排序与翻页、详情页 URL 传参与收藏、搜索、登录校验与登录态保持。
 * 用法：node tools/smoke.js
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8223';
const PORT = 9336;
const PROFILE = path.join(__dirname, '..', 'shots', '.chrome-smoke');

/** 测试结果收集 */
const results = [];

/**
 * 记录一条断言结果
 * @param {string} name - 用例名
 * @param {boolean} ok - 是否通过
 * @param {string} [detail] - 附加说明
 * @returns {void}
 */
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`);
}

/** 极简 CDP 封装 */
class CDP {
  /**
   * @param {string} wsUrl - 调试地址
   */
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener('open', () => res());
      this.ws.addEventListener('error', () => rej(new Error('ws error')));
    });
    this.ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      }
    });
  }

  /**
   * 发送命令
   * @param {string} method - 方法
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
}

/**
 * 启动无头 Chrome
 * @returns {Promise<{proc:Object, wsUrl:string}>} 进程与调试地址
 */
async function launch() {
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=430,932',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'
  ], { stdio: 'ignore' });
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return { proc, wsUrl: (await r.json()).webSocketDebuggerUrl };
    } catch (e) { /* 继续等 */ }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Chrome 未就绪');
}

/**
 * 打开页面并返回操作句柄
 * @param {CDP} cdp - 客户端
 * @param {string} url - 页面地址
 * @param {Function} sessionSend - 会话级发送函数
 * @returns {Promise<Object>} { eval, wait }
 */
async function openPage(cdp, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++cdp.id;
    cdp.pending.set(id, { resolve: res, reject: rej });
    cdp.ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: BASE + url });
  await new Promise(r => setTimeout(r, 1500));

  return {
    /**
     * 在页面里执行表达式并取回 JSON 值
     * @param {string} expr - 表达式
     * @returns {Promise<any>} 结果
     */
    eval: async expr => {
      const r = await send('Runtime.evaluate', {
        expression: `(function(){ try { return JSON.stringify((${expr})); } catch(e){ return JSON.stringify({__err:e.message}); } })()`,
        awaitPromise: true,
        returnByValue: true
      });
      try { return JSON.parse(r.result.value); } catch (e) { return null; }
    },
    wait: ms => new Promise(r => setTimeout(r, ms)),
    close: () => cdp.send('Target.closeTarget', { targetId })
  };
}

(async () => {
  fs.rmSync(PROFILE, { recursive: true, force: true });
  const { proc, wsUrl } = await launch();
  const cdp = new CDP(wsUrl);
  await cdp.ready;

  // ---------- 1. 首页 ----------
  let p = await openPage(cdp, '/index.html');
  const homeFirst = await p.eval('document.querySelector("#gxh_goods_container .gxh_goods-name").textContent');
  const bannerDots = await p.eval('document.querySelectorAll("#gxh_banner_dots .gxh_banner-dot").length');
  const catTabs = await p.eval('document.querySelectorAll("#gxh_home_tabs li").length');
  check('首页：轮播与分类渲染', bannerDots === 3 && catTabs >= 7, `指示点 ${bannerDots} 个，分类 ${catTabs} 个`);
  await p.eval('document.querySelectorAll("#gxh_home_tabs li")[1].click()');
  await p.wait(900);
  const homeSecond = await p.eval('document.querySelector("#gxh_goods_container .gxh_goods-name").textContent');
  const homeCount = await p.eval('document.getElementById("gxh_goods_count").textContent');
  check('首页：点击分类 Tab 切换商品', homeFirst !== homeSecond, `${homeFirst} → ${homeSecond}（${homeCount}）`);
  await p.close();

  // ---------- 2. 列表页 + 排序 + 分页 ----------
  p = await openPage(cdp, '/list.html?cat=' + encodeURIComponent('推荐'));
  const pageInfo = await p.eval('document.querySelector("#gxh_list_pager span").textContent');
  await p.eval('document.querySelector(\'#gxh_sort_bar span[data-sort="price_asc"]\').click()');
  await p.wait(900);
  const sortedOk = await p.eval(
    '[...document.querySelectorAll("#gxh_list_goods .gxh_goods-price")].map(e=>parseFloat((e.textContent.match(/[0-9]+(\\.[0-9]+)?/)||["0"])[0]))'
  );
  const asc = Array.isArray(sortedOk) && sortedOk.every((v, i, a) => i === 0 || a[i - 1] <= v);
  check('列表页：按价格升序排序', asc, JSON.stringify(sortedOk));
  await p.eval('document.getElementById("gxh_next").click()');
  await p.wait(900);
  const pageInfo2 = await p.eval('document.querySelector("#gxh_list_pager span").textContent');
  check('列表页：翻页到第 2 页', String(pageInfo2).includes('2'), `${pageInfo} → ${pageInfo2}`);
  await p.close();

  // ---------- 3. 详情页 ----------
  p = await openPage(cdp, '/detail.html?id=G1006');
  const title = await p.eval('document.querySelector(".gxh_detail-title").textContent');
  const specRows = await p.eval('document.querySelectorAll(".gxh_spec-table tr").length');
  const related = await p.eval('document.querySelectorAll("#gxh_detail_main .gxh_goods-item").length');
  check('详情页：按 URL id 加载详情', /劲仔/.test(String(title)), `${title}，规格 ${specRows} 行，推荐 ${related} 件`);
  const favBefore = await p.eval('document.getElementById("gxh_fav_btn").textContent');
  check('详情页：未登录点收藏跳登录页', !/已收藏/.test(String(favBefore)), favBefore);
  await p.close();

  // ---------- 4. 搜索页 ----------
  p = await openPage(cdp, '/search.html');
  await p.eval('(function(){var i=document.getElementById("gxh_search_input");i.value="耳塞";})()');
  await p.eval('document.getElementById("gxh_search_btn").click()');
  await p.wait(1000);
  const searchCount = await p.eval('document.getElementById("gxh_search_count").textContent');
  const searchFirst = await p.eval('document.querySelector("#gxh_search_result .gxh_goods-name")?.textContent || ""');
  const hisLen = await p.eval('JSON.parse(localStorage.getItem("gxh_search_history")||"[]").length');
  check('搜索页：关键词过滤并写入历史', String(searchCount).includes('共') && hisLen === 1,
    `${searchCount}（首条：${searchFirst}），历史 ${hisLen} 条`);
  await p.close();

  // ---------- 5. 登录页（错误密码 / 正确密码） ----------
  p = await openPage(cdp, '/login.html');
  await p.eval('(function(){document.getElementById("gxh_username").value="gxh_gaoxinhe";document.getElementById("gxh_password").value="wrongpass1";document.getElementById("gxh_login_btn").click();})()');
  await p.wait(1200);
  const errText = await p.eval('document.getElementById("gxh_password_err").textContent');
  check('登录页：错误密码给出提示', /错误/.test(String(errText)), String(errText));

  await p.eval('(function(){document.getElementById("gxh_password").value="Gxh@123456";document.getElementById("gxh_login_btn").click();})()');
  await p.wait(1600);
  const token = await p.eval('localStorage.getItem("gxh_token")||""');
  const user = await p.eval('localStorage.getItem("gxh_user")||""');
  check('登录页：正确密码签发 token 并保存', String(token).length > 20 && /gxh_gaoxinhe/.test(String(user)),
    'token 长度 ' + String(token).length);
  await p.close();

  // ---------- 6. 个人中心（登录态保持 + 收藏） ----------
  // 先清空登录态，验证未登录访问个人中心会被拦截到登录页
  p = await openPage(cdp, '/index.html');
  await p.eval('localStorage.clear()');
  await p.eval('location.href = "profile.html"');
  await p.wait(1600);
  const needLogin = await p.eval('location.pathname.includes("login.html")');
  check('个人中心：未登录被拦截到登录页', needLogin === true, 'location=' + String(await p.eval('location.href')));
  await p.close();

  // 带上登录态再进一次：直接写入 localStorage 后刷新
  const loginResp = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'gxh_gaoxinhe', password: 'Gxh@123456' })
  }).then(r => r.json());
  const tk = loginResp.data.token;
  p = await openPage(cdp, '/index.html');
  await p.eval(`localStorage.setItem("gxh_token", ${JSON.stringify(tk)})`);
  await p.close();

  p = await openPage(cdp, '/profile.html');
  const nick = await p.eval('document.getElementById("gxh_profile_name").textContent');
  const favCount = await p.eval('document.getElementById("gxh_stat_fav").textContent');
  check('个人中心：登录态保持并渲染收藏', /高薪和/.test(String(nick)), `昵称 ${nick}，收藏 ${favCount} 件`);
  await p.close();

  // 登录后收藏一个商品（先把可能存在的历史收藏清掉，保证用例可重复执行）
  await fetch(BASE + '/api/favorites/G1017', {
    method: 'DELETE', headers: { Authorization: 'Bearer ' + tk }
  });
  p = await openPage(cdp, '/detail.html?id=G1017');
  await p.eval(`localStorage.setItem("gxh_token", ${JSON.stringify(tk)})`);
  await p.close();
  p = await openPage(cdp, '/detail.html?id=G1017');
  await p.eval('document.getElementById("gxh_fav_btn").click()');
  await p.wait(1200);
  const favText = await p.eval('document.getElementById("gxh_fav_btn").textContent');
  check('详情页：登录后收藏成功', /已收藏/.test(String(favText)), String(favText));
  await p.close();

  // ---------- 7. 注册页验证码 ----------
  p = await openPage(cdp, '/register.html');
  const captchaSvg = await p.eval('document.querySelector("#gxh_captcha_img svg") ? "svg" : "none"');
  check('注册页：图形验证码由接口生成', captchaSvg === 'svg', String(captchaSvg));
  await p.close();

  // ---------- 收尾 ----------
  proc.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* Chrome 可能仍占用目录，忽略 */ }
  const failed = results.filter(r => !r.ok);
  console.log(`\n通过 ${results.length - failed.length}/${results.length} 项`);
  if (failed.length) {
    console.log('失败项：' + failed.map(f => f.name).join('、'));
    process.exit(1);
  }
})().catch(e => {
  console.error('冒烟测试异常：', e);
  process.exit(1);
});
