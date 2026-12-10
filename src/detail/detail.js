/* 节点详情页：目的地横幅 + 实时仪表 + 护照资料页 + 有效期/出勤 + 历史图表。
 * 依赖 Places、Landmarks、WorldMap、Charts。
 *
 * const d = Detail.mount(container, { node, nodes, source, origin, onPick, onBack, maxHours })
 *   maxHours 记录保留时长（小时），超出的时间范围按钮不显示
 *   d.update(node, nodes)   实时数据刷新
 *   d.destroy()
 * source: {
 *   records(id, hours) → Promise<{ t[], cpu[], ram[], swap[], disk[], netIn[], netOut[], load[], tcp[], udp[], procs[] }>
 *   ping(id, hours)    → Promise<{ tasks:[{ id, name }], data:{ [taskId]: [[ms, v|null]] } }>
 *   days(id)           → Promise<{ bars:[{ from, to, ratio:0..1|null, exact, off }], avail:{ ratio, outages, seconds } | null }>
 *                        最近 30 个 24 小时的在线比例；avail 是在线率插件的精确汇总，没装插件就是 null
 * }
 */
const Detail = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtB = (n) => { const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; let i = 0; n = +n || 0; while (n >= 1024 && i < 5) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) : Math.round(n)) + ' ' + u[i]; };
  const fmtUpLong = (s) => { s = Math.floor(s || 0); const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d} 天 ${h} 时` : h ? `${h} 时 ${m} 分` : `${m} 分`; };
  const pct = (a, b) => (b > 0 ? Math.min(100, (a / b) * 100) : 0);
  /** 在线率：向下取两位，避免 99.996% 显示成 100.00% */
  const pctA = (r) => (r >= 1 ? '100%' : (Math.floor(r * 10000) / 100).toFixed(2) + '%');
  const fmtDur = (s) => { s = Math.round(s || 0); return s >= 86400 ? `${Math.floor(s / 86400)} 天${Math.floor((s % 86400) / 3600) ? ` ${Math.floor((s % 86400) / 3600)} 小时` : ''}` : s >= 3600 ? `${Math.floor(s / 3600)} 小时${Math.floor((s % 3600) / 60) ? ` ${Math.floor((s % 3600) / 60)} 分钟` : ''}` : `${Math.max(1, Math.round(s / 60))} 分钟`; };
  const range = (a, b) => { const f = (t) => { const d = new Date(t), p = (x) => String(x).padStart(2, '0'); return `${d.getMonth() + 1}-${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; }; return `${f(a)} – ${f(b)}`; };
  const PH = { day: '白天', dawn: '清晨', dusk: '傍晚', night: '夜晚' };
  const RANGES = [['实时', 0], ['4 小时', 4], ['1 天', 24], ['7 天', 168], ['30 天', 720]];
  const C = { ink: 'var(--ink2)', acc: 'var(--accent)', b: '#5b8db8', g: '#6a9a6b', w: 'var(--warn)' };

  function bar(p) {
    const cls = p >= 90 ? 'max' : p >= 75 ? 'hi' : '';
    return `<div class="bar"><i class="${cls}" style="width:${p.toFixed(1)}%"></i></div>`;
  }

  /* 护照机读码（MRZ）：用节点信息拼出两行 44 位，纯属彩蛋 */
  function mrz(n, place) {
    const clean = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, '<');
    const pad = (s) => (s + '<'.repeat(44)).slice(0, 44);
    const cc3 = { US: 'USA', JP: 'JPN', HK: 'HKG', MO: 'MAC', TW: 'TWN', CN: 'CHN', KR: 'KOR', SG: 'SGP', DE: 'DEU', FR: 'FRA', GB: 'GBR', CA: 'CAN', AU: 'AUS', NL: 'NLD' }[n.region] || clean(n.region) + '<';
    const l1 = pad(`P<${cc3}${clean(place ? place.code : 'KMR')}<<${clean(n.os).slice(0, 18)}<${clean(n.arch)}`);
    const id = clean(String(n.id).replace(/-/g, '')).slice(0, 9);
    const l2 = pad(`${id}<${n.cores || 0}${cc3}${clean(n.virt || 'VM')}<${Math.round((n.memTotal || 0) / 1024 ** 3)}G${Math.round((n.diskTotal || 0) / 1024 ** 3)}G<<<<<<<<<<${(n.cores || 0) % 10}`);
    return `${esc(l1)}<br>${esc(l2)}`;
  }

  function mount(root, opt) {
    let { node, nodes } = opt;
    const place = opt.place || (node.city && Places.byCode(node.city)) || Places.match(node.name, node.region);
    const rn = WorldMap.regionName(node.region);
    const cityLine = place && place.city && place.city !== rn ? `${place.city} · ${rn}` : rn;
    const lmCode = place ? (place.city ? place.code : place.landmark || '_') : '_';
    let tab = 'load', hours = 0, charts = [], live = { t: [], cpu: [], ram: [], swap: [], disk: [], netIn: [], netOut: [], load: [], tcp: [], udp: [] };

    root.innerHTML = `
      <div class="dt">
        <aside class="dt-side">
          <button class="dt-back" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18 9 12l6-6"/></svg>全部节点</button>
          <input class="dt-q" type="search" placeholder="搜索节点" autocomplete="off">
          <nav class="dt-list" data-k="list"></nav>
        </aside>
        <div class="dt-main">
          <div class="dt-mobile"><button class="dt-back" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18 9 12l6-6"/></svg>全部节点</button><select class="dt-sel" data-k="sel" aria-label="切换节点"></select></div>
          <header class="tk-sc dt-hero" data-k="hero">
            <div class="tk-stars">${'<i></i>'.repeat(14)}</div><div class="tk-sky"></div>
            ${Landmarks.svg(lmCode)}
            <div class="tk-lbl">目的地</div>
            <div class="dt-code serif">${esc(place ? place.code : node.region)}</div>
            <div class="tk-city">${esc(cityLine)}</div>
            <h1 class="dt-name"><span class="flag">${WorldMap.flagOf(node.region)}</span>${esc(node.name)}<span class="dt-st" data-k="st"></span></h1>
            <div class="dt-time" data-k="time"></div>
          </header>
          <section class="dt-live" data-k="live"></section>
          <div class="dt-two">
            <section class="card dt-pass"><div class="dt-h"><h2 class="serif">护照资料页</h2><span>PASSPORT</span></div><div data-k="pass"></div><div class="mrz" data-k="mrz"></div></section>
            <div class="dt-col">
              <section class="card dt-valid"><div class="dt-h"><h2 class="serif">有效期</h2><span data-k="price"></span></div><div data-k="valid"></div></section>
              <section class="card dt-days"><div class="dt-h"><h2 class="serif">最近 30 天出勤</h2><span class="dt-avail" data-k="avail"></span></div><div class="days" data-k="days"></div><div class="days-x"><span>30 天前</span><span>现在</span></div><p class="days-n" data-k="daysn" hidden></p></section>
            </div>
          </div>
          <section class="dt-charts">
            <div class="dt-ctl">
              <div class="tabs" data-k="tabs"><button class="tab" data-t="load" aria-pressed="true">负载</button><button class="tab" data-t="ping" aria-pressed="false">延迟</button></div>
              <div class="tabs" data-k="ranges">${RANGES.filter(([, h]) => !opt.maxHours || h <= opt.maxHours).map(([l, h]) => `<button class="tab" data-h="${h}" aria-pressed="${h === 0}">${l}</button>`).join('')}</div>
            </div>
            <div class="dt-grid" data-k="grid"></div>
          </section>
        </div>
      </div>`;
    const $ = (k) => root.querySelector(`[data-k="${k}"]`);

    // 星星位置固定下来
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    root.querySelectorAll('.dt-hero .tk-stars i').forEach((s) => { s.style.left = (rnd() * 60 + 2).toFixed(1) + '%'; s.style.top = (rnd() * 70 + 5).toFixed(1) + '%'; s.style.opacity = (0.3 + rnd() * 0.6).toFixed(2); });

    root.querySelectorAll('.dt-back').forEach((b) => b.addEventListener('click', () => opt.onBack && opt.onBack()));
    $('sel').addEventListener('change', (e) => opt.onPick && opt.onPick(e.target.value));
    $('list').addEventListener('click', (e) => { const a = e.target.closest('[data-id]'); if (a && opt.onPick) opt.onPick(a.dataset.id); });
    root.querySelector('.dt-q').addEventListener('input', drawList);

    function drawList() {
      const q = root.querySelector('.dt-q').value.trim().toLowerCase();
      $('list').innerHTML = nodes.filter((n) => !q || n.name.toLowerCase().includes(q)).map((n) =>
        `<button type="button" class="dt-item ${n.id === node.id ? 'on' : ''}" data-id="${esc(n.id)}"><span class="flag">${WorldMap.flagOf(n.region)}</span><span class="nm">${esc(n.name)}</span><i class="${n.online ? '' : 'off'}"></i></button>`).join('');
      $('sel').innerHTML = nodes.map((n) => `<option value="${esc(n.id)}" ${n.id === node.id ? 'selected' : ''}>${esc(n.name)}</option>`).join('');
    }

    function drawStatic() {
      const n = node;
      const rows = [
        ['姓名', n.name], ['国籍', rn + (place && place.city ? ' · ' + place.city : '')],
        ['处理器', `${n.cpuName || '未知'}${n.cores ? ` ×${n.cores}` : ''}`], ['架构', [n.arch, n.virt].filter(Boolean).join(' · ') || '—'],
        ['系统', n.os || '—'], ['内核', n.kernel || '—'],
        ['内存', fmtB(n.memTotal) + (n.swapTotal ? ` · 交换 ${fmtB(n.swapTotal)}` : '')], ['硬盘', fmtB(n.diskTotal)],
      ];
      if (n.gpu && n.gpu !== 'None') rows.push(['显卡', n.gpu]);
      $('pass').innerHTML = `<div class="pass"><div class="pass-photo"><span class="flag">${WorldMap.flagOf(n.region)}</span><div class="pass-stamp">${esc(place ? place.code : n.region)}</div></div>
        <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`;
      $('mrz').innerHTML = mrz(n, place);

      const b = n.bill;
      $('price').textContent = b ? b.text : '';
      if (!b) { $('valid').innerHTML = '<p class="muted">后台没有填写价格和到期时间。</p>'; return; }
      if (b.days == null) { $('valid').innerHTML = `<div class="v-big serif">长期有效</div><p class="muted">没有到期时间，或者是免费机器。</p>`; return; }
      const cyc = b.cycle || 30, used = Math.max(0, Math.min(1, 1 - b.days / cyc));
      $('valid').innerHTML = `<div class="v-big serif ${b.days <= 7 ? 'soon' : ''}">${b.days < 0 ? '已过期' : `还剩 ${b.days} 天`}</div>
        <div class="v-bar"><i style="width:${(used * 100).toFixed(1)}%"></i></div>
        <div class="v-x"><span>本期已用 ${(used * 100).toFixed(0)}%</span><span>${esc(b.until || '')} 到期</span></div>`;
    }

    function drawLive() {
      const n = node, lt = place && Places.localTime(place.tz), ph = lt ? Places.phase(lt.hour) : 'day';
      $('hero').className = `tk-sc dt-hero ph-${ph}`;
      const td = place && place.tz && Places.diff(place.tz);
      $('time').innerHTML = lt ? `<span class="serif">${lt.hh}:${lt.mm}</span><small>${PH[ph]} · ${lt.offset}${td ? ' · ' + (td.min ? '比你' + td.text : '和你同时区') : ''}</small>` : '';
      const late = n.online && n.cpu >= 90;
      $('st').className = `dt-st ${!n.online ? 'cancel' : late ? 'late' : ''}`;
      $('st').innerHTML = `<i></i>${!n.online ? '离线' : late ? '负载高' : '在线'}`;
      const mp = pct(n.memUsed, n.memTotal), dp = pct(n.diskUsed, n.diskTotal), l = n.load || [];
      const tile = (k, v, sub, b) => `<div class="tile"><span>${k}</span><b class="serif">${v}</b>${b != null ? bar(b) : ''}<small>${sub}</small></div>`;
      $('live').innerHTML = n.online ? [
        tile('CPU', `${(n.cpu || 0).toFixed(1)}<em>%</em>`, `${n.cores || '?'} 核`, n.cpu || 0),
        tile('内存', `${mp.toFixed(0)}<em>%</em>`, `${fmtB(n.memUsed)} / ${fmtB(n.memTotal)}`, mp),
        tile('硬盘', `${dp.toFixed(0)}<em>%</em>`, `${fmtB(n.diskUsed)} / ${fmtB(n.diskTotal)}`, dp),
        tile('网速', `${fmtB(n.down).replace(' ', '<em>')}/s</em>`, `↑ ${fmtB(n.up)}/s`),
        tile('负载', (+l[0] || 0).toFixed(2), l.slice(1).map((v) => (+v).toFixed(2)).join(' · ') || '—'),
        tile('连接', `${n.tcp ?? 0}`, `UDP ${n.udp ?? 0} · 进程 ${n.procs ?? '—'}`),
        tile('运行', fmtUpLong(n.uptime).replace(/ (天|时|分)/g, '<em>$1</em>'), `流量 ↑${fmtB(n.monthUp)} ↓${fmtB(n.monthDown)}`),
      ].join('') : `<div class="tile wide"><span>状态</span><b class="serif">离线</b><small>${esc(n.offAt ? n.offAt + ' 起失去联系' : '暂时联系不上这台机器')}</small></div>`;

      // 实时图表的数据来自页面打开后的实时推送
      if (n.online) {
        const L = live, now = Date.now();
        L.t.push(now); L.cpu.push(n.cpu); L.ram.push(mp); L.swap.push(pct(n.swapUsed, n.swapTotal)); L.disk.push(n.diskUsed);
        L.netIn.push(n.down); L.netOut.push(n.up); L.load.push(+l[0] || 0); L.tcp.push(n.tcp || 0); L.udp.push(n.udp || 0);
        if (L.t.length > 150) for (const k in L) L[k].shift();
        if (tab === 'load' && hours === 0) feed(L);
      }
    }

    const zip = (t, a) => t.map((x, i) => [x, a[i] == null ? null : a[i]]);
    function loadCharts(r) {
      const T = r.t, n = node, gb = 1024 ** 3;
      return [
        ['CPU', r.cpu.at(-1) != null ? r.cpu.at(-1).toFixed(1) + '%' : '', { yMax: 100, fmt: (v) => v.toFixed(0) + '%', series: [{ name: 'CPU', color: C.ink, data: zip(T, r.cpu) }] }],
        ['内存', '', { yMax: 100, fmt: (v) => v.toFixed(0) + '%', series: [{ name: '内存', color: C.ink, data: zip(T, r.ram) }, ...(n.swapTotal ? [{ name: '交换', color: C.acc, data: zip(T, r.swap) }] : [])] }],
        ['网络', '', { fmt: (v) => fmtB(v) + '/s', series: [{ name: '下载', color: C.ink, data: zip(T, r.netIn) }, { name: '上传', color: C.acc, data: zip(T, r.netOut) }] }],
        ['硬盘', fmtB(n.diskTotal), { yMax: n.diskTotal || undefined, fmt: (v) => fmtB(v), series: [{ name: '已用', color: C.ink, data: zip(T, r.disk) }] }],
        ['负载', '', { fmt: (v) => v.toFixed(2), series: [{ name: '1 分钟', color: C.ink, data: zip(T, r.load) }] }],
        ['连接', '', { fmt: (v) => Math.round(v) + '', series: [{ name: 'TCP', color: C.ink, data: zip(T, r.tcp) }, { name: 'UDP', color: C.acc, data: zip(T, r.udp) }] }],
      ].map(([title, sub, o]) => ({ title, sub, o: { ...o, group: 'dt-' + node.id } }));
    }

    function clearCharts() { charts.forEach((c) => c.chart.destroy()); charts = []; }
    function render(list, extra = '') {
      clearCharts();
      $('grid').className = `dt-grid ${tab === 'ping' ? 'one' : ''}`;
      $('grid').innerHTML = list.map((c, i) => `<div class="card chc"><div class="chc-h"><h3>${esc(c.title)}</h3><span>${esc(c.sub || '')}</span></div><div class="chc-legend">${c.o.series.length > 1 ? c.o.series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('') : ''}</div><div class="chc-b" data-i="${i}"></div></div>`).join('') + extra;
      charts = list.map((c, i) => ({ title: c.title, chart: Charts.line($('grid').querySelector(`[data-i="${i}"]`), c.o) }));
    }
    function feed(r) {
      const list = loadCharts(r);
      if (charts.length !== list.length || $('grid').classList.contains('one')) return render(list);
      list.forEach((c, i) => { charts[i].chart.update(c.o); });
    }

    let token = 0;
    async function refresh() {
      const my = ++token;
      if (tab === 'load') {
        if (hours === 0) return render(loadCharts(live));
        $('grid').innerHTML = '<div class="dt-wait">正在读取记录…</div>'; clearCharts();
        const r = await opt.source.records(node.id, hours);
        if (my === token) render(loadCharts(r));
      } else {
        $('grid').innerHTML = '<div class="dt-wait">正在读取延迟…</div>'; clearCharts();
        const p = await opt.source.ping(node.id, hours || 1);
        if (my !== token) return;
        const colors = [C.acc, C.b, C.g, C.ink, C.w];
        const series = p.tasks.map((t, i) => ({ name: t.name, color: colors[i % colors.length], data: p.data[t.id] || [] }));
        const stats = series.map((s) => {
          const v = s.data.map((d) => d[1]), ok = v.filter((x) => x != null);
          const avg = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
          return `<div class="pst"><i style="background:${s.color}"></i><b>${esc(s.name)}</b><span>平均 ${avg == null ? '—' : avg.toFixed(0) + ' ms'}</span><span>丢包 ${v.length ? ((1 - ok.length / v.length) * 100).toFixed(1) : '—'}%</span></div>`;
        }).join('');
        render([{ title: '延迟', sub: hours === 0 ? '最近 1 小时' : '', o: { fmt: (v) => v.toFixed(0) + ' ms', area: false, series, group: 'dt-ping' } }], `<div class="psts">${stats}</div>`);
      }
    }
    $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; for (const x of $('tabs').children) x.setAttribute('aria-pressed', x === b); refresh(); });
    $('ranges').addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (!b) return; hours = +b.dataset.h; for (const x of $('ranges').children) x.setAttribute('aria-pressed', x === b); refresh(); });

    async function drawDays() {
      const { bars, avail: a } = await opt.source.days(node.id);
      const ok = bars.filter((d) => d.ratio != null);
      const avg = ok.length ? ok.reduce((x, d) => x + d.ratio, 0) / ok.length : null;
      const est = avg == null ? '' : `估算可用率 ${pctA(avg)}`;
      if (a && a.seconds >= 86400) {
        const n = Math.max(1, Math.min(30, Math.round(a.seconds / 86400)));
        $('avail').innerHTML = `${n === 30 ? '30 天' : `近 ${n} 天`}可用率 <b>${pctA(a.ratio)}</b><i>·</i>宕机 ${a.outages} 次`;
      } else if (a) {
        $('avail').innerHTML = `${est ? est + '<i>·</i>' : ''}精确统计中，已记录 ${fmtDur(a.seconds)}`;
      } else {
        $('avail').textContent = est;
        $('avail').title = est ? '按监控记录估算：某段时间没有上报就算离线' : '';
      }
      $('days').innerHTML = bars.map((d) => {
        const r = d.ratio, cls = r == null ? 'na' : r >= 0.999 ? 'ok' : r >= 0.98 ? 'warn' : 'bad';
        const what = r == null ? '无记录' : `${pctA(r)} 在线${d.exact ? (d.off ? ` · 离线 ${fmtDur(d.off)}` : '') : a ? ' · 估算' : ''}`;
        return `<i class="${cls}${a && r != null && !d.exact ? ' est' : ''}" title="${esc(range(d.from, d.to))} · ${what}"></i>`;
      }).join('');
      const note = $('daysn');
      note.hidden = !a;
      if (a) note.textContent = bars.some((d) => d.ratio != null && !d.exact)
        ? '实心格子来自「节点在线率历史」插件的精确记录，浅色格子是插件安装前按监控记录估算的。短暂断线很快重连不算宕机。'
        : '数据来自「节点在线率历史」插件的精确记录。短暂断线很快重连不算宕机。';
    }

    drawList(); drawStatic(); drawLive(); refresh(); drawDays();
    // 用最近几分钟的上报数据先把实时图表铺满
    if (opt.source.recent) opt.source.recent(node.id).then((r) => {
      if (!r || !r.t || !r.t.length) return;
      for (const k in live) live[k] = [...(r[k] || []), ...live[k]];
      if (tab === 'load' && hours === 0) render(loadCharts(live));
    });
    return {
      update(n, all) { node = n; if (all) { nodes = all; drawList(); } drawLive(); },
      destroy() { clearCharts(); root.innerHTML = ''; },
    };
  }

  return { mount };
})();
