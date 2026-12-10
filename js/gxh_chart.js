/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 轻量 canvas 图表库
 * 功能简介：不引入 ECharts 等第三方库，用原生 canvas 实现仪表盘需要的柱状图与折线图，
 *           支持高清屏（devicePixelRatio）、入场动画（requestAnimationFrame + 缓动）、
 *           坐标轴、网格线、数值标签与图例。数据全部来自后端统计接口。
 */

/**
 * 缓动函数：先快后慢
 * @param {number} t - 0~1 进度
 * @returns {number} 缓动后的进度
 */
function gxhEaseOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * 准备画布：按 CSS 尺寸与 DPR 设置实际像素，返回绘图上下文与尺寸
 * @param {HTMLCanvasElement} canvas - 画布元素
 * @returns {{ctx:CanvasRenderingContext2D, w:number, h:number}} 上下文与逻辑尺寸
 */
function gxhChartSetup(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(240, Math.round(rect.width));
  const h = Math.max(160, Math.round(rect.height));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/**
 * 绘制坐标轴与横向网格线
 * @param {CanvasRenderingContext2D} ctx - 上下文
 * @param {Object} box - 绘图区 {x, y, w, h}
 * @param {number} max - 纵轴最大值
 * @param {number} ticks - 刻度段数
 * @returns {void}
 */
function gxhDrawAxis(ctx, box, max, ticks = 4) {
  ctx.save();
  ctx.strokeStyle = '#eef1f6';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#98a2b3';
  ctx.font = '11px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i += 1) {
    const y = box.y + box.h - (box.h * i) / ticks;
    ctx.beginPath();
    ctx.moveTo(box.x, y);
    ctx.lineTo(box.x + box.w, y);
    ctx.stroke();
    const val = (max * i) / ticks;
    ctx.fillText(String(Math.round(val * 10) / 10), box.x - 6, y);
  }
  ctx.restore();
}

/**
 * 柱状图（带入场动画）
 * @param {HTMLCanvasElement} canvas - 画布
 * @param {Array<{label:string, value:number}>} items - 数据
 * @param {Object} [opts] - { color1, color2, unit }
 * @returns {void}
 */
function gxhBarChart(canvas, items, opts = {}) {
  const start = performance.now();
  const duration = 720;
  const color1 = opts.color1 || '#e02e24';
  const color2 = opts.color2 || '#ff8a65';

  /**
   * 按进度绘制一帧
   * @param {number} p - 0~1 进度
   * @returns {void}
   */
  const frame = p => {
    const { ctx, w, h } = gxhChartSetup(canvas);
    ctx.clearRect(0, 0, w, h);
    const box = { x: 40, y: 16, w: w - 58, h: h - 46 };
    const max = Math.max(1, ...items.map(i => i.value));
    gxhDrawAxis(ctx, box, max, 4);

    const slot = box.w / items.length;
    const barW = Math.min(26, slot * 0.52);

    items.forEach((it, i) => {
      const cx = box.x + slot * i + slot / 2;
      const bh = (it.value / max) * box.h * p;
      const y = box.y + box.h - bh;
      const grad = ctx.createLinearGradient(0, y, 0, box.y + box.h);
      grad.addColorStop(0, color2);
      grad.addColorStop(1, color1);
      ctx.fillStyle = grad;
      // 圆角矩形柱
      const r = Math.min(6, barW / 2, bh / 2);
      ctx.beginPath();
      ctx.moveTo(cx - barW / 2, box.y + box.h);
      ctx.lineTo(cx - barW / 2, y + r);
      ctx.quadraticCurveTo(cx - barW / 2, y, cx - barW / 2 + r, y);
      ctx.lineTo(cx + barW / 2 - r, y);
      ctx.quadraticCurveTo(cx + barW / 2, y, cx + barW / 2, y + r);
      ctx.lineTo(cx + barW / 2, box.y + box.h);
      ctx.closePath();
      ctx.fill();

      if (p > 0.85) {
        ctx.fillStyle = '#56607a';
        ctx.font = '11px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(it.value), cx, y - 5);
      }

      ctx.fillStyle = '#66708a';
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(it.label, cx, box.y + box.h + 8);
    });
  };

  const tick = now => {
    const p = Math.min(1, (now - start) / duration);
    frame(gxhEaseOut(p));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * 折线面积图（带入场动画）
 * @param {HTMLCanvasElement} canvas - 画布
 * @param {Array<{label:string, value:number}>} items - 数据
 * @param {Object} [opts] - { color }
 * @returns {void}
 */
function gxhLineChart(canvas, items, opts = {}) {
  const start = performance.now();
  const duration = 760;
  const color = opts.color || '#2b6cff';

  /**
   * 绘制一帧
   * @param {number} p - 0~1 进度
   * @returns {void}
   */
  const frame = p => {
    const { ctx, w, h } = gxhChartSetup(canvas);
    ctx.clearRect(0, 0, w, h);
    const box = { x: 40, y: 16, w: w - 58, h: h - 46 };
    const max = Math.max(1, ...items.map(i => i.value));
    gxhDrawAxis(ctx, box, max, 4);

    const step = items.length > 1 ? box.w / (items.length - 1) : box.w;
    const pts = items.map((it, i) => ({
      x: box.x + step * i,
      y: box.y + box.h - (it.value / max) * box.h * p,
      v: it.value
    }));

    // 面积渐变
    const grad = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    grad.addColorStop(0, 'rgba(43,108,255,.22)');
    grad.addColorStop(1, 'rgba(43,108,255,0)');
    ctx.beginPath();
    ctx.moveTo(pts[0].x, box.y + box.h);
    pts.forEach(pt => ctx.lineTo(pt.x, pt.y));
    ctx.lineTo(pts[pts.length - 1].x, box.y + box.h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 折线
    ctx.beginPath();
    pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 数据点与标签
    pts.forEach((pt, i) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#66708a';
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(items[i].label, pt.x, box.y + box.h + 8);

      if (p > 0.85) {
        ctx.fillStyle = '#56607a';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(pt.v), pt.x, pt.y - 7);
      }
    });
  };

  const tick = now => {
    const p = Math.min(1, (now - start) / duration);
    frame(gxhEaseOut(p));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * 窗口尺寸变化时重绘（图表跟随容器宽度）
 * @param {Function} redraw - 重绘函数
 * @returns {void}
 */
function gxhChartAutoResize(redraw) {
  let timer = null;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(redraw, 200);
  });
}
