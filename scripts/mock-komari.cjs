// 本地假 Komari：按 Komari 源码里的接口格式返回演示数据，用来测试正式主题
// 用法：node scripts/mock-komari.cjs [端口] [--no-ws] [--private]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = +(process.argv.find((a) => /^\d+$/.test(a)) || 8790);
const NO_WS = process.argv.includes('--no-ws'), PRIVATE = process.argv.includes('--private');
// 「节点在线率历史」插件：--no-avail 当作没装；--avail-days=N 假装插件装了 N 天（默认 12，详情页会同时有精确格子和估算格子）
const NO_AVAIL = process.argv.includes('--no-avail');
const AVAIL_DAYS = +((process.argv.find((a) => a.startsWith('--avail-days=')) || '').split('=')[1] || 12);
// Komari 1.6 的 public:queryMetrics：--no-metrics 假装是 1.5（没有这个方法）
const NO_METRICS = process.argv.includes('--no-metrics');
const DIST = path.resolve('build/theme/dist');
const GB = 1024 ** 3;
const flag = (cc) => String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
const iso = (ms) => new Date(ms).toISOString();

// [名称, 地区, 系统, 架构, CPU, 核, 内存GB, 硬盘GB, 虚拟化, 价格, 周期, 到期天数]
const BASE = [
  ['甲骨文法兰西', 'FR', 'Ubuntu 24.04 LTS', 'arm64', 'Neoverse-N1', 4, 24, 200, 'kvm', -1, 0, null],
  ['东京备份', 'JP', 'Debian GNU/Linux 12', 'amd64', 'AMD EPYC 7B13', 1, 1, 20, 'kvm', 4, 30, 23],
  ['香港探针', 'HK', 'Debian GNU/Linux 12', 'amd64', 'Intel Xeon Platinum 8160', 1, 0.5, 10, 'kvm', 30, 30, 5],
  ['begonia主服务器', 'US', 'Ubuntu 24.04 LTS', 'amd64', 'AMD Ryzen 9 5950X', 4, 8, 160, 'kvm', 80, 365, 213],
  ['德州家宽', 'US', 'Debian GNU/Linux 12', 'amd64', 'Intel N100', 4, 16, 500, 'none', 0, 0, null],
  ['墨尔本NAT', 'AU', 'Alpine Linux v3.20', 'amd64', 'Intel Xeon E5-2680 v4', 1, 0.25, 3, 'lxc', 0, 0, null],
  ['加拿大NAT', 'CA', 'Alpine Linux v3.20', 'amd64', 'Intel Xeon E5-2650 v2', 1, 0.5, 5, 'lxc', 0, 0, null],
  ['流量鸡', 'DE', 'Debian GNU/Linux 12', 'amd64', 'AMD EPYC 9634', 1, 1, 15, 'kvm', 1, 30, 19],
  ['阿里云杭州', 'CN', 'Alibaba Cloud Linux 3', 'amd64', 'Intel Xeon Platinum 8269CY', 2, 2, 40, 'kvm', 99, 365, 302],
  ['甲骨文凤凰城', 'US', 'Ubuntu 26.04 LTS', 'arm64', 'Neoverse-N1', 4, 23.41, 193.66, 'kvm', -1, 0, null],
  ['首尔探针', 'KR', 'Debian GNU/Linux 12', 'amd64', 'AMD EPYC 7763', 1, 1, 20, 'kvm', 0, 0, null],
  ['甲骨文日本', 'JP', 'Ubuntu 24.04 LTS', 'arm64', 'Neoverse-N1', 4, 24, 200, 'kvm', -1, 0, null],
  ['洛杉矶zgo线路机', 'US', 'Debian GNU/Linux 12', 'amd64', 'AMD EPYC 7543', 2, 2, 40, 'kvm', 66, 365, 141],
];
const clients = BASE.map((b, i) => ({
  uuid: `0000${i.toString(16).padStart(4, '0')}-1111-2222-3333-44445555${String(i).padStart(4, '0')}`,
  name: b[0], cpu_name: b[4], virtualization: b[8], arch: b[3], cpu_cores: b[5], os: b[2],
  kernel_version: b[3] === 'arm64' ? '7.0.0-1009-oracle' : '6.1.0-27-amd64', gpu_name: 'None', region: flag(b[1]),
  mem_total: Math.round(b[6] * GB), swap_total: b[6] >= 2 ? 8 * GB : 0, disk_total: Math.round(b[7] * GB),
  weight: i, price: b[9], billing_cycle: b[10], auto_renewal: false, currency: b[9] === 99 || b[9] === 30 ? '¥' : b[9] === 1 ? '€' : '$',
  expired_at: b[11] == null ? '0001-01-01T00:00:00Z' : iso(Date.now() + b[11] * 864e5), group: '', tags: '', hidden: i === 99,
  traffic_limit: 0, traffic_limit_type: 'max', created_at: iso(Date.now() - 90 * 864e5), updated_at: iso(Date.now()),
}));
const offline = new Set([clients[6].uuid]); // 加拿大NAT 离线，看看离线样式

let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const state = Object.fromEntries(clients.map((c) => [c.uuid, { cpu: 5 + rnd() * 30, up0: 1e5 + rnd() * 2e6, totalUp: rnd() * 300 * GB, totalDown: rnd() * 500 * GB, uptime: Math.floor(rnd() * 80 * 86400) }]));
function report(c, t = Date.now()) {
  const s = state[c.uuid];
  s.cpu = Math.min(97, Math.max(1, s.cpu + (Math.random() - 0.5) * 8));
  const up = s.up0 * (0.5 + Math.random()), down = up * (1 + Math.random());
  s.totalUp += up * 2; s.totalDown += down * 2;
  return {
    cpu: { usage: +s.cpu.toFixed(2) }, ram: { total: c.mem_total, used: Math.round(c.mem_total * 0.55) }, swap: { total: c.swap_total, used: Math.round(c.swap_total * 0.04) },
    load: { load1: +(s.cpu / 100 * c.cpu_cores).toFixed(2), load5: 0.4, load15: 0.35 }, disk: { total: c.disk_total, used: Math.round(c.disk_total * 0.38) },
    network: { up: Math.round(up), down: Math.round(down), totalUp: Math.round(s.totalUp), totalDown: Math.round(s.totalDown) },
    connections: { tcp: 20 + Math.floor(Math.random() * 30), udp: Math.floor(Math.random() * 10) }, uptime: s.uptime + Math.floor((t - start) / 1000),
    process: 120 + Math.floor(Math.random() * 40), message: '', updated_at: iso(t),
  };
}
const start = Date.now();
const offlineReport = (c) => ({ ...report(c), updated_at: iso(Date.now() - 3 * 3600e3) });
function snapshot() {
  const data = {};
  for (const c of clients) data[c.uuid] = offline.has(c.uuid) ? offlineReport(c) : report(c);
  return { online: clients.filter((c) => !offline.has(c.uuid)).map((c) => c.uuid), data };
}

/* 插件的事件账本：每台机器从 AVAIL_DAYS 天前开始记录，按 uuid 固定几次宕机；加拿大NAT 最近 3 小时离线 */
const T0 = Date.now();
const outages = Object.fromEntries(clients.map((c, i) => {
  const list = [];
  let s = (i + 3) * 7919;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = i % 4 === 1 ? 3 : i % 3 === 0 ? 1 : 0;
  for (let k = 0; k < n; k++) { const at = T0 - r() * AVAIL_DAYS * 864e5; list.push([at, at + (5 + r() * 90) * 60e3]); }
  if (offline.has(c.uuid)) list.push([T0 - 3 * 3600e3, Infinity]);
  return [c.uuid, list];
}));
/* 指标库（public:queryMetrics）：主控停机的时段所有节点都没数据；另外给两台机器安排插件安装前的断线 */
const SERVER_GAPS = [[T0 - 20 * 864e5, T0 - 20 * 864e5 + 5 * 3600e3], [T0 - 15 * 864e5 - 3 * 3600e3, T0 - 15 * 864e5 - 2 * 3600e3]];
const OLD_OUT = { 1: [[T0 - 17 * 864e5, T0 - 17 * 864e5 + 3 * 3600e3]], 4: [[T0 - 22 * 864e5, T0 - 22 * 864e5 + 8 * 3600e3]] };
const nodeStart = (i) => (i === 10 ? T0 - 6 * 864e5 : -Infinity);   // 一台 6 天前才加进来
function presentMinutes(i, a, b) {
  const c = clients[i], bad = [...SERVER_GAPS, ...(OLD_OUT[i] || []), ...outages[c.uuid]];
  let n = 0;
  for (let t = Math.ceil(Math.max(a, nodeStart(i)) / 60e3) * 60e3; t < Math.min(b, Date.now()); t += 60e3) if (!bad.some(([x, y]) => t >= x && t < y)) n++;
  return n;
}
function queryMetrics(P) {
  const now = Date.now(), H = 3600e3, D = 864e5;
  const start = P.start ? Date.parse(P.start) : now - (+P.hours || 4) * H, end = P.end ? Date.parse(P.end) : now;
  const hourly = start >= now - 600 * H - 60e3 && (+P.max_points || 500) >= (end - start) / H;
  const I = hourly ? H : D, ids = P.entity_ids || [P.entity_id];
  const series = ids.map((id) => {
    const i = clients.findIndex((c) => c.uuid === id), points = [];
    if (i >= 0) for (let k = Math.floor(start / I); k * I < end; k++) {
      const n = presentMinutes(i, Math.max(start, k * I), Math.min(end, (k + 1) * I));
      if (n) points.push({ time: new Date(k * I).toISOString(), value: 10, count: hourly ? n : Math.round(n / 60) || 1 });
    }
    return { metric_key: 'cpu.usage', entity_id: id, interval_seconds: I / 1000, count: points.length, points };
  });
  return { count: series.length, start: new Date(start).toISOString(), end: new Date(end).toISOString(), series };
}

function availSummary(days, uuids) {
  const now = Date.now(), ws = now - days * 864e5, since = T0 - AVAIL_DAYS * 864e5 + 7e3;
  const nodes = uuids.map((uuid) => {
    const list = outages[uuid];
    if (!list) return { uuid, currentState: 'unknown', trackingSince: new Date(now).toISOString(), onlineSeconds: 0, offlineSeconds: 0, observableSeconds: 0, unobservedSeconds: days * 86400, coverageRatio: 0, uptimeRatio: null, outageCount: 0 };
    const a = Math.max(ws, since), obs = Math.max(0, now - a);
    let off = 0, cnt = 0;
    for (const [x, y] of list) { const o = Math.min(now, y) - Math.max(a, x); if (o > 0) { off += o; cnt++; } }
    const observable = Math.round(obs / 1000), offlineSeconds = Math.round(off / 1000);
    return { uuid, currentState: offline.has(uuid) ? 'offline' : 'online', trackingSince: new Date(since).toISOString(), onlineSeconds: observable - offlineSeconds, offlineSeconds,
      observableSeconds: observable, unobservedSeconds: days * 86400 - observable, coverageRatio: +(observable / (days * 86400)).toFixed(4),
      uptimeRatio: observable ? +((observable - offlineSeconds) / observable).toFixed(4) : null, outageCount: cnt };
  });
  return { schemaVersion: 1, generatedAt: new Date(now).toISOString(), windowStart: new Date(ws).toISOString(), windowEnd: new Date(now).toISOString(), observerCoverage: { observableSeconds: 0, unobservedSeconds: 0 }, nodes };
}

function records(uuid, hours, type) {
  const c = clients.find((x) => x.uuid === uuid); if (!c) return [];
  const step = hours <= 24 ? 60e3 : 15 * 60e3, n = Math.floor((hours * 3600e3) / step), out = [];
  let cpu = 20; const now = Date.now();
  for (let i = 0; i < n; i++) {
    const t = now - (n - i) * step;
    if (offline.has(uuid) && t > now - 3 * 3600e3) continue;
    if (hours > 100 && i > n * 0.55 && i < n * 0.565) continue; // 一段停机
    if (hours > 100 && (i * 7919) % 211 === 0) continue;       // 零星缺失
    cpu = Math.min(95, Math.max(1, cpu + (Math.random() - 0.5) * 6));
    const r = { client: uuid, time: iso(t), cpu: +cpu.toFixed(2) };
    if (type !== 'cpu') Object.assign(r, {
      gpu: 0, ram: Math.round(c.mem_total * (0.5 + Math.random() * 0.05)), ram_total: c.mem_total, swap: Math.round(c.swap_total * 0.04), swap_total: c.swap_total,
      load: +(cpu / 100 * c.cpu_cores).toFixed(2), temp: 0, disk: Math.round(c.disk_total * 0.38), disk_total: c.disk_total,
      net_in: Math.round(Math.random() * 3e6), net_out: Math.round(Math.random() * 1.5e6), net_total_up: 0, net_total_down: 0,
      traffic_up: 0, traffic_down: 0, process: 150, connections: 40 + Math.floor(Math.random() * 20), connections_udp: 5,
    });
    out.push(r);
  }
  return out;
}
const TASKS = [{ id: 1, name: '上海电信' }, { id: 2, name: '上海联通' }, { id: 3, name: '上海移动' }];
function pings(uuid, hours, max) {
  const step = 60e3, n = Math.floor((hours * 3600e3) / step), recs = [];
  const base = 60 + (parseInt(uuid.slice(-2), 10) || 1) * 11;
  for (const t of TASKS) for (let i = 0; i < n; i++) recs.push({ task_id: t.id, time: iso(Date.now() - (n - i) * step), value: Math.random() < 0.01 ? -1 : Math.round(base * (1 + t.id * 0.05) + Math.random() * 15 + (Math.random() < 0.03 ? 80 : 0)) });
  let shown = recs;
  if (max && recs.length > max) { const k = Math.ceil(recs.length / max); shown = recs.filter((_, i) => i % k === 0); }
  return { count: shown.length, records: shown, tasks: TASKS.map((t) => ({ ...t, type: 'icmp', interval: 60, loss: 1, min: base, max: base + 95, avg: base + 10, total: n })) };
}

const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
const ok = (res, data) => json(res, 200, { status: 'success', message: '', data });
const deny = (res) => json(res, 401, { status: 'error', message: 'Unauthorized' });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname, q = (k) => u.searchParams.get(k);
  if (p === '/api/public') return ok(res, { sitename: 'bgnhub', description: 'mock', private_site: PRIVATE, record_preserve_time: 720, ping_record_preserve_time: 720, theme: 'Begonia',
    theme_settings: { brandName: '', mapStyle: '色块', defaultFace: '机票', cityOverrides: '加拿大NAT = YVR\nbegonia主服务器 = SJC', showBilling: true, showAchievements: true, footerText: '本地测试数据' } });
  if (p.startsWith('/api/') && PRIVATE && p !== '/api/me') return deny(res);
  if (p === '/api/me') return json(res, 200, { username: 'Guest', logged_in: false });
  if (p === '/api/nodes') return ok(res, clients);
  if (p.startsWith('/api/recent/')) { const c = clients.find((x) => x.uuid === p.slice(12)); return ok(res, c && !offline.has(c.uuid) ? Array.from({ length: 30 }, (_, i) => report(c, Date.now() - (30 - i) * 2000)) : []); }
  if (p === '/api/records/load') { const r = records(q('uuid'), +q('hours') || 4, q('load_type')); return ok(res, { records: r, count: r.length }); }
  if (p === '/api/records/ping') return ok(res, pings(q('uuid'), +q('hours') || 4));
  if (p === '/api/plugin/availability-history/v1/summary' && !NO_AVAIL) {
    let days = parseInt(q('days') || '30', 10); if (!(days >= 1)) days = 30; days = Math.min(90, days);
    return json(res, 200, availSummary(days, (q('uuids') || '').split(',').map((x) => x.trim()).filter(Boolean)));
  }
  if (p === '/api/rpc2' && req.method === 'POST') {
    let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
      const j = JSON.parse(b || '{}'), P = j.params || {};
      if (j.method === 'public:getPingRecords') return json(res, 200, { jsonrpc: '2.0', id: j.id, result: pings(P.uuid, +P.hours || 4, P.max_count) });
      if (j.method === 'public:queryMetrics') return NO_METRICS
        ? json(res, 200, { jsonrpc: '2.0', id: j.id, error: { code: -32601, message: 'Method not found' } })
        : json(res, 200, { jsonrpc: '2.0', id: j.id, result: queryMetrics(P) });
      if (j.method === 'common:getNodesLatestStatus') {
        const s = snapshot(), result = {};
        for (const c of clients) { const r = s.data[c.uuid]; result[c.uuid] = { client: c.uuid, time: r.updated_at, cpu: r.cpu.usage, ram: r.ram.used, ram_total: r.ram.total, swap: r.swap.used, swap_total: r.swap.total, load: r.load.load1, load5: r.load.load5, load15: r.load.load15, disk: r.disk.used, disk_total: r.disk.total, net_in: r.network.down, net_out: r.network.up, net_total_up: r.network.totalUp, net_total_down: r.network.totalDown, process: r.process, connections: r.connections.tcp + r.connections.udp, connections_udp: r.connections.udp, online: s.online.includes(c.uuid), uptime: r.uptime }; }
        return json(res, 200, { jsonrpc: '2.0', id: j.id, result });
      }
      json(res, 200, { jsonrpc: '2.0', id: j.id, error: { code: -32601, message: 'Method not found' } });
    });
    return;
  }
  if (p.startsWith('/api/')) return json(res, 404, { status: 'error', message: 'not found' });
  // 主题静态文件 + SPA 回退，和 Komari 一样替换标题、描述和自定义代码
  const f = path.join(DIST, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (p !== '/' && f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); return fs.createReadStream(f).pipe(res); }
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')
    .replace('<title>Komari Monitor</title>', '<title>bgnhub</title>').replace('A simple server monitor tool.', 'mock')
    .replace('</head>', '<!-- custom head --></head>').replace('</body>', '<!-- custom body --></body>');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
});
if (!NO_WS) {
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, sock, head) => {
    if (!req.url.startsWith('/api/clients')) return sock.destroy();
    wss.handleUpgrade(req, sock, head, (ws) => ws.on('message', (m) => { if (String(m) === 'get') ws.send(JSON.stringify({ status: 'success', data: snapshot() })); }));
  });
} else server.on('upgrade', (req, sock) => sock.destroy());
server.listen(PORT, () => console.log(`mock komari on http://localhost:${PORT}${NO_WS ? ' (no ws)' : ''}${PRIVATE ? ' (private)' : ''}`));
