/**
 * 正式主题的数据层：把 Komari 的接口转换成页面用的节点对象。
 *
 *   GET  /api/public             站点名、主题设置、记录保留时长
 *   GET  /api/nodes              节点静态信息（访客拿不到 IP）
 *   WS   /api/clients            发 "get" 拿在线列表和最新上报，每 2 秒一次
 *   POST /api/rpc2               WebSocket 连不上时用 common:getNodesLatestStatus 轮询
 *   GET  /api/recent/:uuid       最近一分钟的上报，铺满详情页的实时图表
 *   GET  /api/records/load       负载历史
 *   POST /api/rpc2 getPingRecords 延迟历史（带 max_count 让服务端先抽样，老版本退回 GET /api/records/ping）
 */
const Komari = (() => {
  const GB = 1024 ** 3;

  async function get(url) {
    const r = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.status === 'error') { const e = new Error((j && j.message) || r.statusText); e.status = r.status; throw e; }
    return 'data' in j && j.status ? j.data : j;
  }
  async function rpc(method, params) {
    const r = await fetch('/api/rpc2', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    const j = await r.json();
    if (j.error) throw new Error(j.error.message);
    return j.result;
  }

  /* —— 计费 —— */
  const CYCLE = [[30, '月'], [31, '月'], [90, '季'], [92, '季'], [180, '半年'], [184, '半年'], [365, '年'], [366, '年'], [730, '两年'], [1095, '三年'], [1825, '五年']];
  function bill(c) {
    const price = +c.price || 0, cyc = +c.billing_cycle || 0;
    let exp = c.expired_at ? Date.parse(c.expired_at) : NaN;
    // Komari 用 0001 年表示没填，用很远的将来表示长期
    if (!isFinite(exp) || exp < Date.UTC(2000, 0, 1) || exp > Date.now() + 100 * 365 * 864e5) exp = NaN;
    if (!price && !isFinite(exp)) return null;
    let text = '—';
    if (price < 0) text = '免费';
    else if (price > 0) {
      const unit = cyc < 0 ? '一次性' : (CYCLE.find(([d]) => d === cyc) || [])[1] || (cyc ? cyc + ' 天' : '');
      const cur = c.currency || '$';
      text = `${cur}${+price.toFixed(2)}${unit ? (unit === '一次性' ? ' · 一次性' : ' / ' + unit) : ''}`;
    }
    if (!isFinite(exp)) return { text, days: null, until: null, cycle: cyc > 0 ? cyc : null };
    const d = new Date(exp), p = (x) => String(x).padStart(2, '0');
    return { text, days: Math.ceil((exp - Date.now()) / 864e5), until: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, cycle: cyc > 0 ? cyc : 30 };
  }

  /* —— 节点 —— */
  function fromClient(c, overrides, showBilling) {
    const city = overrides[c.name] || null;
    let region = WorldMap.regionCode(c.region);
    if (!region) { const pl = city ? Places.byCode(city) : Places.match(c.name, null); if (pl && pl.cc) region = pl.cc; }
    return {
      id: c.uuid, name: c.name || c.uuid.slice(0, 8), region: region || '', city, group: c.group || '', weight: c.weight || 0,
      tags: c.tags || '', remark: c.public_remark || '',
      os: c.os || '', arch: c.arch || '', cpuName: c.cpu_name || '', cores: c.cpu_cores || 0, virt: c.virtualization || '',
      kernel: c.kernel_version || '', gpu: c.gpu_name && c.gpu_name !== 'None' ? c.gpu_name : '',
      memTotal: c.mem_total || 0, swapTotal: c.swap_total || 0, diskTotal: c.disk_total || 0,
      bill: showBilling ? bill(c) : null,
      online: false, uptime: 0, cpu: 0, hist: [], memUsed: 0, swapUsed: 0, diskUsed: 0, load: [0, 0, 0],
      up: 0, down: 0, monthUp: 0, monthDown: 0, tcp: 0, udp: 0, procs: 0, offAt: null,
    };
  }
  const stamp = (t) => { const d = new Date(t), p = (x) => String(x).padStart(2, '0'); return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

  /** WebSocket 上报（v2.Report）→ 节点 */
  function applyReport(n, r, online) {
    n.online = online;
    if (!r) return;
    const at = Date.parse(r.updated_at);
    if (!online) { if (isFinite(at) && at > 0) n.offAt = stamp(at); return; }
    n.offAt = null;
    n.cpu = +(r.cpu && r.cpu.usage) || 0;
    if (r.ram) { n.memUsed = r.ram.used || 0; if (r.ram.total) n.memTotal = r.ram.total; }
    if (r.swap) { n.swapUsed = r.swap.used || 0; if (r.swap.total) n.swapTotal = r.swap.total; }
    if (r.disk) { n.diskUsed = r.disk.used || 0; if (r.disk.total) n.diskTotal = r.disk.total; }
    if (r.load) n.load = [r.load.load1 || 0, r.load.load5 || 0, r.load.load15 || 0];
    if (r.network) { n.up = r.network.up || 0; n.down = r.network.down || 0; n.monthUp = r.network.totalUp || 0; n.monthDown = r.network.totalDown || 0; }
    if (r.connections) { n.tcp = r.connections.tcp || 0; n.udp = r.connections.udp || 0; }
    n.procs = r.process || 0;
    n.uptime = r.uptime || 0;
    n.hist = [...n.hist.slice(-39), n.cpu];
  }
  /** rpc2 common:getNodesLatestStatus（record 形状）→ 节点 */
  function applyRecord(n, r) {
    applyReport(n, r && {
      updated_at: r.time, cpu: { usage: r.cpu }, ram: { used: r.ram, total: r.ram_total }, swap: { used: r.swap, total: r.swap_total },
      disk: { used: r.disk, total: r.disk_total }, load: { load1: r.load, load5: r.load5, load15: r.load15 },
      network: { up: r.net_out, down: r.net_in, totalUp: r.net_total_up, totalDown: r.net_total_down },
      connections: { tcp: (r.connections || 0) - (r.connections_udp || 0), udp: r.connections_udp }, process: r.process, uptime: r.uptime,
    }, !!(r && r.online));
  }

  /* —— 历史数据 —— */
  const pct = (a, b) => (b ? (a / b) * 100 : null);
  /** 按时间分桶取平均，长时段的上万个点压到 max 个以内 */
  function bucket(rows, max) {
    if (rows.length <= max) return rows;
    const t0 = rows[0].t, span = rows[rows.length - 1].t - t0 || 1, out = [];
    let cur = null, k = -1;
    for (const r of rows) {
      const i = Math.min(max - 1, Math.floor(((r.t - t0) / span) * max));
      if (i !== k) { if (cur) out.push(avg(cur)); cur = []; k = i; }
      cur.push(r);
    }
    if (cur) out.push(avg(cur));
    return out;
    function avg(g) {
      const o = { t: g[g.length - 1].t };
      for (const key in g[0]) if (key !== 't') { const v = g.map((x) => x[key]).filter((x) => x != null); o[key] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
      return o;
    }
  }
  function columns(rows) {
    const out = { t: [], cpu: [], ram: [], swap: [], disk: [], netIn: [], netOut: [], load: [], tcp: [], udp: [], procs: [] };
    for (const r of rows) for (const k in out) out[k].push(r[k] ?? null);
    return out;
  }

  function source(state) {
    const recCache = new Map();
    async function loadRecords(id, hours) {
      const key = id + '|' + hours, hit = recCache.get(key);
      if (hit && Date.now() - hit.at < 60e3) return hit.p;
      const p = get(`/api/records/load?uuid=${encodeURIComponent(id)}&hours=${hours}`).then((d) => (d && d.records) || []);
      recCache.set(key, { at: Date.now(), p });
      p.catch(() => recCache.delete(key));
      return p;
    }
    return {
      async recent(id) {
        const list = await get(`/api/recent/${encodeURIComponent(id)}`).catch(() => []);
        const rows = (list || []).map((r) => ({
          t: Date.parse(r.updated_at), cpu: r.cpu ? r.cpu.usage : null, ram: r.ram ? pct(r.ram.used, r.ram.total) : null,
          swap: r.swap ? pct(r.swap.used, r.swap.total) : null, disk: r.disk ? r.disk.used : null,
          netIn: r.network ? r.network.down : null, netOut: r.network ? r.network.up : null, load: r.load ? r.load.load1 : null,
          tcp: r.connections ? r.connections.tcp : null, udp: r.connections ? r.connections.udp : null, procs: r.process,
        })).filter((r) => isFinite(r.t)).sort((a, b) => a.t - b.t);
        return columns(rows);
      },
      async records(id, hours) {
        const recs = await loadRecords(id, hours);
        const rows = recs.map((r) => ({
          t: Date.parse(r.time), cpu: r.cpu, ram: pct(r.ram, r.ram_total), swap: pct(r.swap, r.swap_total), disk: r.disk,
          netIn: r.net_in, netOut: r.net_out, load: r.load,
          tcp: r.connections_tcp ?? (r.connections != null ? r.connections - (r.connections_udp || 0) : null), udp: r.connections_udp, procs: r.process,
        })).filter((r) => isFinite(r.t)).sort((a, b) => a.t - b.t);
        return columns(bucket(rows, 480));
      },
      async ping(id, hours) {
        let d;
        try { d = await rpc('public:getPingRecords', { uuid: id, hours: String(hours), max_count: 3000 }); }
        catch (e) { d = await get(`/api/records/ping?uuid=${encodeURIComponent(id)}&hours=${hours}`); }
        const tasks = ((d && d.tasks) || []).map((t) => ({ id: t.id, name: t.name || '任务 ' + t.id }));
        const data = {};
        for (const r of (d && d.records) || []) {
          (data[r.task_id] ||= []).push([Date.parse(r.time), r.value >= 0 ? r.value : null]);
        }
        for (const k in data) {
          data[k].sort((a, b) => a[0] - b[0]);
          // 按桶抽样时保留丢包（null），让断点还在
          if (data[k].length > 600) {
            const src = data[k], step = src.length / 600, out = [];
            for (let i = 0; i < 600; i++) {
              const g = src.slice(Math.floor(i * step), Math.floor((i + 1) * step)), ok = g.filter((x) => x[1] != null);
              out.push([g[g.length - 1][0], ok.length ? ok.reduce((a, x) => a + x[1], 0) / ok.length : null]);
            }
            data[k] = out;
          }
        }
        for (const t of tasks) if (!data[t.id]) data[t.id] = [];
        return { tasks: tasks.filter((t) => data[t.id].length), data };
      },
      /** 最近 30 天每天的在线比例：按记录在当天覆盖的时间格子数估算 */
      async days(id) {
        const keep = state.keepHours || 720;
        const hours = Math.min(720, keep);
        const recs = await get(`/api/records/load?uuid=${encodeURIComponent(id)}&hours=${hours}&load_type=cpu`).then((d) => (d && d.records) || []).catch(() => []);
        const ts = recs.map((r) => Date.parse(r.time)).filter(isFinite).sort((a, b) => a - b);
        const out = [];
        const day0 = new Date(); day0.setHours(0, 0, 0, 0);
        if (ts.length < 2) {
          for (let i = 29; i >= 0; i--) { const d = new Date(day0.getTime() - i * 864e5); out.push({ date: `${d.getMonth() + 1}-${d.getDate()}`, ratio: null }); }
          return out;
        }
        // 记录间隔：取中位数（Komari 默认一分钟一条，长期数据可能被压缩成更大的间隔）
        const gaps = []; for (let i = 1; i < ts.length; i++) gaps.push(ts[i] - ts[i - 1]);
        gaps.sort((a, b) => a - b);
        const slot = Math.max(60e3, gaps[gaps.length >> 1]);
        const first = ts[0], now = Date.now();
        const cover = new Set(ts.map((t) => Math.floor(t / slot)));
        for (let i = 29; i >= 0; i--) {
          const s = day0.getTime() - i * 864e5, e = Math.min(s + 864e5, now), d = new Date(s);
          const from = Math.max(s, first);
          let ratio = null;
          if (e > from + slot) {
            let have = 0, need = 0;
            for (let k = Math.ceil(from / slot); k * slot < e; k++) { need++; if (cover.has(k)) have++; }
            ratio = need ? Math.min(1, have / need) : null;
          }
          out.push({ date: `${d.getMonth() + 1}-${d.getDate()}`, ratio });
        }
        return out;
      },
    };
  }

  /* —— 启动 —— */
  async function boot() {
    let pub;
    try { pub = await get('/api/public'); } catch (e) { pub = {}; }
    const set = pub.theme_settings || {};
    const overrides = Places.parseOverrides(set.cityOverrides || '');
    const state = { keepHours: +pub.record_preserve_time || 720 };
    const showBilling = set.showBilling !== false;
    const app = App.start({
      source: source(state),
      maxHours: state.keepHours,
      style: set.mapStyle === '点阵' ? 'dots' : 'fill',
      face: set.defaultFace === '概况' ? 'overview' : 'ticket',
      brand: (set.brandName || '').trim() || pub.sitename || 'Komari',
      footer: (set.footerText || '').trim(),
      showAch: set.showAchievements !== false,
    });

    let byId = new Map(), list = [];
    async function loadNodes() {
      const cs = await get('/api/nodes');
      const next = new Map();
      for (const c of (cs || []).sort((a, b) => (a.weight || 0) - (b.weight || 0))) {
        const fresh = fromClient(c, overrides, showBilling), old = byId.get(c.uuid);
        // 保留实时数值，只更新静态信息
        if (old) { for (const k of ['online', 'uptime', 'cpu', 'hist', 'memUsed', 'swapUsed', 'diskUsed', 'load', 'up', 'down', 'monthUp', 'monthDown', 'tcp', 'udp', 'procs', 'offAt']) fresh[k] = old[k]; }
        next.set(c.uuid, fresh);
      }
      byId = next; list = [...next.values()];
    }
    try { await loadNodes(); }
    catch (e) {
      if (e.status === 401 || e.status === 403 || pub.private_site) {
        document.getElementById('home').innerHTML = '<div class="gate"><h1 class="serif">这是一个私有站点</h1><p>登录后才能查看服务器状态。<a href="/admin">前往登录</a></p></div>';
        return;
      }
      throw e;
    }

    let first = true;
    function onData(d) {
      const online = new Set(d.online || []);
      let unknown = false;
      for (const [id, n] of byId) applyReport(n, d.data && d.data[id], online.has(id));
      for (const id of online) if (!byId.has(id)) unknown = true;
      if (first) { first = false; app.setNodes(list); } else app.live();
      if (unknown) loadNodes().then(() => app.setNodes(list)).catch(() => {});
    }

    // 实时：WebSocket 优先，连不上就退回 rpc2 轮询
    let ws = null, timer = null, poll = null, fails = 0;
    function connect() {
      try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/clients'); } catch (e) { return fallback(); }
      ws.onopen = () => { fails = 0; stopPoll(); app.setLive(true); ws.send('get'); timer = setInterval(() => ws.readyState === 1 && ws.send('get'), 2000); };
      ws.onmessage = (e) => { try { const j = JSON.parse(e.data); if (j.status === 'success' && j.data) onData(j.data); } catch (err) { /* 忽略坏消息 */ } };
      ws.onclose = () => { clearInterval(timer); app.setLive(false); fails++; if (fails >= 2) fallback(); setTimeout(connect, Math.min(30e3, 1500 * 2 ** Math.min(fails, 5))); };
      ws.onerror = () => {};
    }
    function fallback() {
      if (poll) return;
      const once = async () => {
        try {
          const r = await rpc('common:getNodesLatestStatus', {});
          const online = Object.keys(r || {}).filter((k) => r[k] && r[k].online);
          for (const [id, n] of byId) applyRecord(n, r && r[id]);
              if (first) { first = false; app.setNodes(list); } else app.live();
          app.setLive(online.length > 0 || !list.length);
        } catch (e) { /* 等下一轮 */ }
      };
      once(); poll = setInterval(once, 3000);
    }
    function stopPoll() { if (poll) { clearInterval(poll); poll = null; } }
    connect();
    // 实时数据迟迟不来时也先把页面画出来
    setTimeout(() => { if (first) { first = false; app.setNodes(list); } }, 2500);
    // 节点信息（新增、改名、价格）每 5 分钟刷新一次；切回标签页时立刻要一次数据
    setInterval(() => loadNodes().then(() => app.setNodes(list)).catch(() => {}), 300e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ws && ws.readyState === 1) ws.send('get'); });
  }

  return { boot, bill, fromClient, applyReport, source };
})();
