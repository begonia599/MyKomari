/* 极简折线图：SVG 按真实像素绘制，鼠标悬停时同一组图表同步显示同一时刻。
 *
 * Charts.line(el, {
 *   series: [{ name, color, data: [[ms, value|null], ...] }],
 *   yMax?: number, yMin?: 0, fmt: (v) => string, area?: true, group?: 'detail', unit?: ''
 * })
 */
const Charts = (() => {
  const groups = {};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = (x) => String(x).padStart(2, '0');

  function niceMax(v) {
    if (!(v > 0)) return 1;
    const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
  }
  function tLabel(t, span) {
    const d = new Date(t);
    if (span <= 36 * 3600e3) return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    return `${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  }
  function tFull(t) {
    const d = new Date(t);
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  }
  function nearest(data, t) {
    let lo = 0, hi = data.length - 1;
    if (hi < 0) return -1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; data[m][0] < t ? (lo = m) : (hi = m); }
    return Math.abs(data[lo][0] - t) <= Math.abs(data[hi][0] - t) ? lo : hi;
  }

  function line(el, opt) {
    el.classList.add('ch');
    el.innerHTML = '<svg></svg><div class="ch-tip" hidden></div>';
    const svg = el.querySelector('svg'), tip = el.querySelector('.ch-tip');
    const st = { opt, x0: 0, x1: 1, W: 0, H: 0, X: null, Y: null };

    function draw() {
      const { series, fmt } = st.opt;
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      st.W = W; st.H = H;
      const all = series.filter((s) => s.data && s.data.length);
      if (!all.length) { svg.innerHTML = `<text class="ch-empty" x="${W / 2}" y="${H / 2}">暂无数据</text>`; return; }
      let x0 = Infinity, x1 = -Infinity, ym = 0;
      for (const s of all) for (const [t, v] of s.data) { if (t < x0) x0 = t; if (t > x1) x1 = t; if (v != null && v > ym) ym = v; }
      if (x1 === x0) x1 = x0 + 1;
      const yMax = st.opt.yMax ?? niceMax(ym * 1.1);
      const narrow = W < 360;
      // 左边距按最长的刻度文字算，避免「9.54 MB/s」这种被裁掉
      const lw = Math.max(...[0, 0.5, 1].map((k) => String(fmt(yMax * k)).length));
      const P = { l: Math.max(30, Math.ceil(lw * 6.4) + 12), r: 8, t: 8, b: 20 };
      const X = (t) => P.l + ((t - x0) / (x1 - x0)) * (W - P.l - P.r);
      const Y = (v) => P.t + (1 - Math.min(v, yMax) / yMax) * (H - P.t - P.b);
      Object.assign(st, { x0, x1, X, Y, P, yMax });

      let g = '';
      for (let i = 0; i <= 2; i++) {
        const v = (yMax * i) / 2, y = Y(v).toFixed(1);
        g += `<line class="ch-gl" x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/><text class="ch-yl" x="${P.l - 6}" y="${+y + 4}">${esc(fmt(v))}</text>`;
      }
      const n = narrow ? 2 : 4, span = x1 - x0;
      for (let i = 0; i <= n; i++) {
        const t = x0 + (span * i) / n;
        g += `<text class="ch-xl" x="${X(t).toFixed(1)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${tLabel(t, span)}</text>`;
      }
      // 断点：数据缺失（null）或时间间隔明显变大时断开，不把离线时段连成一条直线
      for (const s of all) {
        const d = s.data, gaps = [];
        for (let i = 1; i < d.length; i++) gaps.push(d[i][0] - d[i - 1][0]);
        const med = gaps.length ? gaps.slice().sort((a, b) => a - b)[gaps.length >> 1] : 0;
        let path = '', area = '', seg = [];
        const flush = () => {
          if (!seg.length) return;
          path += 'M' + seg.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L');
          if (st.opt.area !== false) area += `M${seg[0][0].toFixed(1)},${Y(0).toFixed(1)}L` + seg.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + `L${seg[seg.length - 1][0].toFixed(1)},${Y(0).toFixed(1)}Z`;
          seg = [];
        };
        for (let i = 0; i < d.length; i++) {
          const [t, v] = d[i];
          if (v == null || (i && med && t - d[i - 1][0] > med * 4)) flush();
          if (v != null) seg.push([X(t), Y(v)]);
        }
        flush();
        if (area && all.length <= 2) g += `<path class="ch-a" d="${area}" style="fill:${s.color}"/>`;
        g += `<path class="ch-l" d="${path}" style="stroke:${s.color}"/>`;
      }
      g += `<line class="ch-x" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" visibility="hidden"/>`;
      g += all.map((s, i) => `<circle class="ch-d" data-i="${i}" r="3.2" style="stroke:${s.color}" visibility="hidden"/>`).join('');
      g += `<rect class="ch-hit" x="${P.l}" y="0" width="${W - P.l - P.r}" height="${H}"/>`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = g;
    }

    function show(t) {
      const cross = svg.querySelector('.ch-x');
      if (!cross) return;
      if (t == null || t < st.x0 || t > st.x1) { cross.setAttribute('visibility', 'hidden'); svg.querySelectorAll('.ch-d').forEach((d) => d.setAttribute('visibility', 'hidden')); tip.hidden = true; return; }
      const x = st.X(t);
      cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
      const all = st.opt.series.filter((s) => s.data && s.data.length);
      let rows = '';
      all.forEach((s, i) => {
        const k = nearest(s.data, t), dot = svg.querySelector(`.ch-d[data-i="${i}"]`);
        const v = k >= 0 ? s.data[k][1] : null;
        if (v == null) { dot.setAttribute('visibility', 'hidden'); } else { dot.setAttribute('cx', st.X(s.data[k][0])); dot.setAttribute('cy', st.Y(v)); dot.setAttribute('visibility', 'visible'); }
        rows += `<div><i style="background:${s.color}"></i>${esc(s.name)}<b>${v == null ? '—' : esc(st.opt.fmt(v))}</b></div>`;
      });
      tip.innerHTML = `<time>${tFull(t)}</time>${rows}`;
      tip.hidden = false;
      const tw = tip.offsetWidth;
      tip.style.left = (x + 12 + tw > st.W ? x - tw - 12 : x + 12) + 'px';
    }

    svg.addEventListener('pointermove', (e) => {
      if (!st.X) return;
      const r = svg.getBoundingClientRect(), x = e.clientX - r.left;
      const t = st.x0 + ((x - st.P.l) / (st.W - st.P.l - st.P.r)) * (st.x1 - st.x0);
      broadcast(t);
    });
    svg.addEventListener('pointerleave', () => broadcast(null));
    const key = opt.group || 'default';
    (groups[key] ||= new Set()).add(show);
    function broadcast(t) { for (const f of groups[key]) f(t); }

    const ro = new ResizeObserver(draw);
    ro.observe(el);
    draw();
    return {
      update(o) { st.opt = { ...st.opt, ...o }; draw(); },
      destroy() { ro.disconnect(); groups[key].delete(show); },
    };
  }

  return { line, niceMax };
})();
