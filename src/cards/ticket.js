/* 机票卡片 + 卷角揭开。依赖 Places、Landmarks、WorldMap（取国旗和地区名）。
 *
 * const c = Ticket.create(node, { origin, onOpen, onClick })  onClick：在概况里点「详细信息」时调用
 *   c.el                  DOM 节点
 *   c.update(node)        刷新实时数据（不重建 DOM，卷角状态保留）
 *   c.setOpen(bool, anim) 揭开 / 放回
 *
 * node: { id, name, region, city?, os, arch, cores, memTotal, swapTotal, diskTotal, online, uptime,
 *         cpu, hist[], memUsed, swapUsed, diskUsed, load:[l1,l5,l15], up, down, monthUp, monthDown,
 *         tcp, udp, procs, bill:{ text, days } | null, offAt, avail:{ ratio, outages, seconds } | null }
 *   avail 来自「节点在线率历史」插件；有至少 1 小时的数据时，概况里的「进程」换成「在线率」
 */
const Ticket = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtB = (n) => { const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; let i = 0; n = +n || 0; while (n >= 1024 && i < 5) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : Math.round(n)) + ' ' + u[i]; };
  const fmtShort = (n) => fmtB(n).replace(' ', '').replace(/B$/, '');
  const fmtUp = (s) => s >= 86400 ? Math.floor(s / 86400) + ' 天' : s >= 3600 ? Math.floor(s / 3600) + ' 小时' : Math.max(1, Math.floor(s / 60)) + ' 分钟';
  const pct = (a, b) => (b > 0 ? Math.min(100, (a / b) * 100) : 0);
  const pctA = (r) => (r >= 1 ? '100%' : (Math.floor(r * 10000) / 100).toFixed(2) + '%');
  function availCell(a) {
    if (!a || !(a.seconds >= 3600)) return '';
    const span = a.seconds >= 86400 ? `近 ${Math.min(30, Math.round(a.seconds / 86400))} 天` : `已统计 ${Math.floor(a.seconds / 3600)} 小时`;
    return `<div title="${span} · 宕机 ${a.outages} 次（节点在线率历史插件）"><span>在线率</span><b>${pctA(a.ratio)}</b></div>`;
  }
  const PH = { day: '白天', dawn: '清晨', dusk: '傍晚', night: '夜晚' };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function km(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function stars(seed) {
    let s = seed || 1, out = '';
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) out += `<i style="left:${(r() * 92 + 4).toFixed(1)}%;top:${(r() * 55 + 6).toFixed(1)}%;opacity:${(0.35 + r() * 0.6).toFixed(2)}"></i>`;
    return out;
  }
  const hash = (str) => { let h = 7; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) % 2147483647; return h || 1; };

  /** 装饰用条形码：由节点 ID 生成，每台机器固定不变 */
  function bars(seed) {
    let s = seed || 1, x = 0, out = '';
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    while (x < 148) {
      const w = r() < 0.55 ? 1 : r() < 0.6 ? 2 : 3;
      out += `<rect x="${x}" y="0" width="${w}" height="20"/>`;
      x += w + (r() < 0.55 ? 1 : 2);
    }
    return `<svg viewBox="0 0 ${x} 20" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
  }

  function bar(p) {
    const cls = p >= 90 ? 'max' : p >= 75 ? 'hi' : '';
    return `<div class="bar"><i class="${cls}" style="width:${p.toFixed(1)}%"></i></div>`;
  }
  function spark(n) {
    const h = n.hist && n.hist.length > 1 ? n.hist : [n.cpu || 0, n.cpu || 0];
    const N = h.length;
    const pts = h.map((v, i) => `${((i / (N - 1)) * 100).toFixed(2)},${(20 - (Math.min(100, v) / 100) * 18).toFixed(2)}`);
    return `<svg class="spark ${n.cpu >= 75 ? 'hi' : ''}" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M0,20L${pts.join('L')}L100,20Z"/><path class="l" d="M${pts.join('L')}"/></svg>`;
  }

  /* —— 卷角几何 ——
     右下角 C 被拖到 P：折线是 C、P 的中垂线。C 一侧的部分被翻起来，按折线镜像后就是翻起的那片纸。 */
  function geometry(W, H, P) {
    const C = { x: W, y: H };
    let nx = C.x - P.x, ny = C.y - P.y;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    const M = { x: (C.x + P.x) / 2, y: (C.y + P.y) / 2 };
    const side = (X) => (X.x - M.x) * nx + (X.y - M.y) * ny;
    const rect = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }];
    const keep = [], cut = [];
    for (let i = 0; i < 4; i++) {
      const A = rect[i], B = rect[(i + 1) % 4], sa = side(A), sb = side(B);
      (sa <= 0 ? keep : cut).push(A);
      if ((sa <= 0) !== (sb <= 0)) {
        const t = sa / (sa - sb), I = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t };
        keep.push(I); cut.push(I);
      }
    }
    const flap = cut.map((X) => { const d = side(X); return { x: X.x - 2 * d * nx, y: X.y - 2 * d * ny }; });
    return { keep, flap, M, nx, ny, len };
  }
  const poly = (pts, ox = 0, oy = 0) => `polygon(${pts.map((p) => `${(p.x + ox).toFixed(1)}px ${(p.y + oy).toFixed(1)}px`).join(',')})`;

  function create(node, opt = {}) {
    const el = document.createElement('article');
    el.className = 'tc';
    el.dataset.id = node.id;
    const place = node.city ? Places.byCode(node.city) || Places.match(node.name, node.region) : Places.match(node.name, node.region);
    const rn = WorldMap.regionName(node.region);
    const code = place ? place.code : node.region || '—';
    const cityLine = place && place.city && place.city !== rn ? `${place.city} · ${rn}` : rn;
    const ticketNo = `${code}-${String(node.id).replace(/[^0-9a-z]/gi, '').slice(-4).toUpperCase().padStart(4, '0')}`;
    const barcode = bars(hash(node.id + node.name));

    el.innerHTML = `
      <div class="uv" inert>
        <div class="uv-h"><div><h4>${esc(node.name)}</h4><p data-k="osline"></p></div>
          <button class="uv-back" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>放回机票</button></div>
        <div class="uv-m" data-k="bars"></div>
        <div class="uv-kv" data-k="kv"></div>
        <div class="uv-ft"><div class="uv-bill" data-k="bill"></div><button class="uv-go" type="button">详细信息<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
      </div>
      <div class="tk" role="group" aria-label="${esc(node.name)} 的机票">
        <div class="tk-sc" data-k="scene">
          <div class="tk-stars">${stars(hash(node.id))}</div><div class="tk-sky"></div>
          ${Landmarks.svg(place ? (place.city ? place.code : place.landmark || '_') : '_')}
          <div class="tk-lbl">登机牌 · 目的地</div>
          <div class="tk-code serif">${esc(code)}</div>
          <div class="tk-city">${esc(cityLine)}</div>
        </div>
        <div class="tk-bd">
          <div class="tk-f span2"><span>航班</span><b class="name"><span class="flag">${WorldMap.flagOf(node.region)}</span> ${esc(node.name)}</b></div>
          <div class="tk-f"><span>状态</span><b class="tk-st" data-k="st"></b></div>
          <div class="tk-f"><span>当地时间</span><b data-k="time"></b></div>
          <div class="tk-f" title="机器当地时间与你电脑时间的差"><span>时差</span><b data-k="tz">—</b></div>
          <div class="tk-f"><span>舱位</span><b data-k="cabin"></b></div>
        </div>
        <div class="tk-tear"><i></i></div>
        <div class="tk-stub" data-k="stub"></div>
        <div data-k="stamp"></div>
      </div>
      <div class="flapw" hidden><div class="flap"></div></div>
      <button class="tk-curl" type="button" aria-label="揭开机票，查看机器概况" title="拖动或点击卷角，查看机器概况"></button>`;

    const $ = (k) => el.querySelector(`[data-k="${k}"]`);
    const tk = el.querySelector('.tk'), uv = el.querySelector('.uv');
    const flapw = el.querySelector('.flapw'), flap = el.querySelector('.flap');
    const curl = el.querySelector('.tk-curl');

    /* —— 实时数据 —— */
    function update(n) {
      node = n;
      const lt = place && Places.localTime(place.tz);
      const ph = lt ? Places.phase(lt.hour) : 'day';
      $('scene').className = `tk-sc ph-${ph}`;
      $('time').textContent = lt ? `${lt.hh}:${lt.mm} ${PH[ph]}` : '—';
      const td = place && place.tz && Places.diff(place.tz);
      $('tz').textContent = td ? td.text : '—';
      $('cabin').textContent = `${n.cores || '?'}C / ${fmtShort(n.memTotal)}`;
      const late = n.online && (n.cpu >= 90 || pct(n.memUsed, n.memTotal) >= 95);
      const st = $('st');
      st.className = `tk-st ${!n.online ? 'cancel' : late ? 'late' : ''}`;
      st.innerHTML = `<i></i>${!n.online ? '取消' : late ? '延误' : '准点'}`;
      st.title = !n.online ? '离线' : late ? '负载很高' : `在线 · 已运行 ${fmtUp(n.uptime)}`;
      el.classList.toggle('off', !n.online);
      const bill = n.bill;
      const soon = bill && bill.days != null && bill.days >= 0 && bill.days <= 7;
      const until = !bill ? '—' : bill.days == null ? '长期' : bill.days < 0 ? '已过期' : bill.until || `${bill.days} 天后`;
      $('stub').innerHTML = `
        <div class="tk-f"><span>票价</span><b>${bill ? esc(bill.text) : '—'}</b></div>
        <div class="tk-f"><span>有效期至</span><b class="${soon || (bill && bill.days < 0) ? 'soon' : ''}" ${soon ? `title="还剩 ${bill.days} 天"` : ''}>${esc(until)}</b></div>
        <div class="tk-f" title="累计上传 + 下载流量"><span>里程</span><b>${fmtB((n.monthUp || 0) + (n.monthDown || 0))}</b></div>
        <div class="tk-bc">${barcode}<span>No. ${esc(ticketNo)}</span></div>`;
      $('stamp').innerHTML = n.online ? '' : `<div class="tk-stamp"><b>离线</b><small>${esc(n.offAt || '')}</small></div>`;

      $('osline').textContent = [n.os, n.arch].filter(Boolean).join(' · ');
      const mp = pct(n.memUsed, n.memTotal), sp = pct(n.swapUsed, n.swapTotal), dp = pct(n.diskUsed, n.diskTotal);
      $('bars').innerHTML = `<span>CPU</span>${bar(n.cpu || 0)}<b>${(n.cpu || 0).toFixed(0)}% · ${n.cores || '?'} 核</b>
        <span>内存</span>${bar(mp)}<b>${fmtB(n.memUsed)} / ${fmtB(n.memTotal)}</b>
        ${n.swapTotal ? `<span>交换</span>${bar(sp)}<b>${fmtB(n.swapUsed)} / ${fmtB(n.swapTotal)}</b>` : ''}
        <span>硬盘</span>${bar(dp)}<b>${fmtB(n.diskUsed)} / ${fmtB(n.diskTotal)}</b>`;
      const l = n.load || [];
      $('kv').innerHTML = `<div><span>负载</span><b>${l.map((v) => (+v).toFixed(2)).join(' ') || '—'}</b></div>
        ${availCell(n.avail) || `<div><span>进程</span><b>${n.procs ?? '—'}</b></div>`}
        <div><span>网速</span><b>↑${fmtShort(n.up)} ↓${fmtShort(n.down)}</b></div><div><span>连接</span><b>${n.tcp ?? 0} / ${n.udp ?? 0}</b></div>
        <div><span>流量</span><b>↑${fmtShort(n.monthUp)} ↓${fmtShort(n.monthDown)}</b></div><div><span>运行</span><b>${n.online ? fmtUp(n.uptime) : '离线'}</b></div>`;
      const b = n.bill;
      $('bill').innerHTML = b ? `<span>${esc(b.text)}</span><i>·</i><span class="${b.days != null && b.days <= 7 ? 'soon' : ''}">${b.days == null ? '长期有效' : b.days < 0 ? '已过期' : b.days + ' 天后到期'}</span>` : '';
    }

    /* —— 卷角 —— */
    let P = null, open = false, anim = 0, hover = false;
    const size = () => ({ W: tk.offsetWidth, H: tk.offsetHeight });
    const REST = 16, TEASE = 30;
    const restP = (d) => { const { W, H } = size(); return { x: W - d, y: H - d }; };
    const farP = () => { const { W, H } = size(); return { x: -W * 0.35, y: -H * 1.25 }; };

    function apply(p) {
      P = p;
      const { W, H } = size();
      if (!p) { tk.style.clipPath = ''; flapw.hidden = true; return; }
      const g = geometry(W, H, p);
      tk.style.clipPath = g.keep.length >= 3 ? poly(g.keep) : 'polygon(0 0,0 0,0 0)';
      if (g.flap.length < 3) { flapw.hidden = true; return; }
      flapw.hidden = false;
      // 翻起的纸片可以伸出卡片外，所以放在一个 3 倍大的盒子里
      flap.style.cssText = `left:${-W}px;top:${-H}px;width:${3 * W}px;height:${3 * H}px;clip-path:${poly(g.flap, W, H)};background:${shade(g, W, H)}`;
    }
    function shade(g, W, H) {
      // 从折线到纸尖：折线处暗一点，中间一道高光，像卷起来的纸背
      const vx = -g.nx, vy = -g.ny;
      const ang = (Math.atan2(vx, -vy) * 180) / Math.PI;
      const th = (ang * Math.PI) / 180, BW = 3 * W, BH = 3 * H;
      const L = Math.abs(BW * Math.sin(th)) + Math.abs(BH * Math.cos(th));
      const cx = 1.5 * W, cy = 1.5 * H, mx = g.M.x + W, my = g.M.y + H;
      const t0 = ((mx - cx) * vx + (my - cy) * vy) / L + 0.5;
      const t1 = t0 + g.len / 2 / L;
      const at = (f) => ((t0 + (t1 - t0) * f) * 100).toFixed(2) + '%';
      return `linear-gradient(${ang.toFixed(1)}deg, var(--tk-back2) ${at(0)}, var(--tk-back) ${at(0.18)}, var(--tk-hl) ${at(0.45)}, var(--tk-back) ${at(0.8)}, var(--tk-back2) ${at(1)})`;
    }
    function animate(to, ms, done) {
      cancelAnimationFrame(anim);
      if (reduced() || !P) { apply(to); done && done(); return; }
      const from = { ...P }, t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        apply({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
        if (k < 1) anim = requestAnimationFrame(step); else done && done();
      };
      anim = requestAnimationFrame(step);
    }
    function setOpen(v, withAnim = true) {
      if (v === open && P) return;
      open = v;
      el.classList.add('lift');
      if (v) {
        uv.inert = false; tk.inert = true;
        const end = () => { el.classList.add('open'); el.classList.remove('lift'); flapw.hidden = true; tk.style.visibility = 'hidden'; };
        withAnim ? animate(farP(), 520, end) : (apply(farP()), end());
        opt.onOpen && opt.onOpen(node.id, true);
      } else {
        tk.style.visibility = ''; el.classList.remove('open');
        uv.inert = true; tk.inert = false;
        const end = () => el.classList.remove('lift');
        if (withAnim) { if (!P) apply(farP()); animate(restP(REST), 520, end); } else { apply(restP(REST)); end(); }
        opt.onOpen && opt.onOpen(node.id, false);
      }
    }

    let drag = null;
    curl.addEventListener('pointerdown', (e) => {
      if (open) return;
      cancelAnimationFrame(anim);
      curl.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, moved: false };
      el.classList.add('lift');
    });
    curl.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
      if (!drag.moved) return;
      const r = tk.getBoundingClientRect(), { W, H } = size();
      apply({ x: Math.min(W - 6, e.clientX - r.left), y: Math.min(H - 6, e.clientY - r.top) });
    });
    const release = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (!moved) return setOpen(true);
      const { W, H } = size();
      const pulled = Math.hypot(W - P.x, H - P.y) / Math.hypot(W, H);
      pulled > 0.38 ? setOpen(true) : animate(restP(REST), 360, () => el.classList.remove('lift'));
    };
    curl.addEventListener('pointerup', release);
    curl.addEventListener('pointercancel', release);
    curl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } });
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; hover = true; if (!open && !drag) animate(restP(TEASE), 260); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; hover = false; if (!open && !drag) animate(restP(REST), 300); });
    el.querySelector('.uv-back').addEventListener('click', () => setOpen(false));
    // 第一层：点机票等于揭开；第二层：在概况里点「详细信息」（或概况空白处）才进详情页
    tk.addEventListener('click', (e) => { if (!e.target.closest('.tk-curl') && !open && !drag) setOpen(true); });
    el.querySelector('.uv').addEventListener('click', (e) => { if (open && !e.target.closest('.uv-back') && opt.onClick) opt.onClick(node.id); });

    // 卡片尺寸变化（窗口缩放、数据换行）时重新贴好卷角
    const ro = new ResizeObserver(() => { if (!open && !drag) apply(restP(hover ? TEASE : REST)); });
    ro.observe(tk);

    update(node);
    requestAnimationFrame(() => apply(restP(REST)));
    return { el, update, setOpen, isOpen: () => open, place };
  }

  return { create, km };
})();
