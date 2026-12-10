/**
 * 页面主体：问候、地图、机票、成就、详情页路由。数据从外面喂进来：
 *
 * const app = App.start({ source, style, face, brand, footer, showAch })
 *   source   详情页用的历史数据源（见 detail.js）
 *   style    地图样式 'fill' | 'dots'
 *   face     机票默认朝向 'ticket' | 'overview'
 * app.setNodes(nodes)  节点列表变化（新增 / 删除 / 改名）
 * app.live()           节点对象里的实时数值已就地更新，重画会变的部分
 * app.setLive(ok)      实时连接状态
 * app.setStyle(style) / app.redraw() / app.toast(msg)
 */
const App = (() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtB = (n) => { const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; n = +n || 0; let i = 0; while (n >= 1024 && i < 5) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : Math.round(n)) + ' ' + u[i]; };

  function start(cfg) {
    let nodes = [], style = cfg.style || 'fill', selected = null, group = '全部', q = '', prevGot = null, detail = null, detailId = null;
    const cards = new Map(), origin = Places.origin();
    const keyOf = (n) => [n.name, n.region, n.city || ''].join('|');

    if (cfg.brand) { $('brand').textContent = cfg.brand; }
    if (cfg.footer) $('footx').textContent = ' · ' + cfg.footer;
    if (cfg.showAch === false) $('achSec').hidden = true;

    function regions() {
      const r = {};
      for (const n of nodes) { if (!n.region) continue; const x = (r[n.region] ||= { total: 0, online: 0 }); x.total++; if (n.online) x.online++; }
      return r;
    }
    function toast(msg) {
      const t = document.createElement('div');
      t.className = 'toast'; t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2600);
    }

    function drawHello() {
      const h = new Date().getHours();
      const hi = h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好';
      const off = nodes.filter((n) => !n.online).length;
      $('greet').innerHTML = `${hi}，` + (!nodes.length ? '还没有服务器' : off ? `<em>${off} 台服务器离线</em>` : `${nodes.length} 台服务器全部在线`);
      const on = nodes.filter((n) => n.online);
      const up = on.reduce((s, n) => s + (n.up || 0), 0), down = on.reduce((s, n) => s + (n.down || 0), 0);
      const total = nodes.reduce((s, n) => s + (n.monthUp || 0) + (n.monthDown || 0), 0);
      $('stats').innerHTML = `<span>在线 <b>${on.length} / ${nodes.length}</b></span><span>上传 <b>${fmtB(up)}/s</b></span><span>下载 <b>${fmtB(down)}/s</b></span><span>累计流量 <b>${fmtB(total)}</b></span>`;
    }

    let mapKey = '';
    function drawMap(force) {
      const reg = regions();
      const codes = Object.keys(reg).sort((a, b) => reg[b].total - reg[a].total || a.localeCompare(b));
      // 在线数没变就不重画地图，省得每两秒重建一次 SVG
      const key = style + '|' + selected + '|' + codes.map((k) => k + reg[k].online + '/' + reg[k].total).join(',');
      if (!force && key === mapKey) return;
      mapKey = key;
      $('mapTitle').textContent = `已点亮 ${codes.length} 个地区`;
      $('mapSub').textContent = `收集进度 ${codes.length} / ${Object.keys(WORLD.names).length}`;
      WorldMap.render($('map'), { regions: reg, style, selected, onSelect: (c) => { selected = c; drawMap(); drawNodes(); } });
      $('chips').innerHTML = codes.map((k) => {
        const r = reg[k], st = WorldMap.stateOf(r);
        const n = r.online < r.total ? `${r.online}/${r.total}` : `×${r.total}`;
        return `<button class="chip is-${st}" data-c="${k}" aria-pressed="${selected === k}"><span class="flag">${WorldMap.flagOf(k)}</span>${esc(WorldMap.regionName(k))}<span class="n">${n}</span></button>`;
      }).join('');
    }

    function drawNodes() {
      const groups = ['全部', ...new Set(nodes.map((n) => n.group).filter(Boolean))];
      if (!groups.includes(group)) group = '全部';
      $('tabs').hidden = groups.length < 2;
      $('tabs').innerHTML = groups.map((g) => `<button class="tab" data-g="${esc(g)}" aria-pressed="${g === group}">${esc(g)}<small>${g === '全部' ? nodes.length : nodes.filter((n) => n.group === g).length}</small></button>`).join('');
      const kw = q.trim().toLowerCase();
      const box = $('nodes');
      const list = [...nodes].sort((a, b) => b.online - a.online || (a.weight || 0) - (b.weight || 0));
      let shown = 0, i = 0;
      for (const n of list) {
        let c = cards.get(n.id);
        if (c && c.key !== keyOf(n)) { c.el.remove(); c = null; }
        if (!c) {
          c = Ticket.create(n, { origin, onClick: (id) => { location.hash = 'node-' + id; } });
          c.key = keyOf(n);
          if (face === 'overview') c.setOpen(true, false);
          cards.set(n.id, c);
        } else c.update(n);
        const ok = (group === '全部' || n.group === group) && (!selected || n.region === selected)
          && (!kw || (n.name + (n.os || '') + WorldMap.regionName(n.region) + (c.place ? c.place.code + (c.place.city || '') : '') + (n.tags || '')).toLowerCase().includes(kw));
        c.el.hidden = !ok;
        if (ok) shown++;
        if (box.children[i] !== c.el) box.insertBefore(c.el, box.children[i] || null);
        i++;
      }
      $('empty').hidden = shown > 0 || !nodes.length;
    }

    function drawAch() {
      if (cfg.showAch === false) return;
      const reg = regions();
      const cs = Object.values(Achievements.continentStats(reg));
      $('conts').innerHTML = cs.map((c) => `<div class="card ct ${c.lit ? '' : 'no'}"><div class="ct-h">${c.name}<span>${c.lit} / ${c.total}</span></div><div class="bar"><i style="width:${Math.max(c.lit ? 4 : 0, c.lit / c.total * 100)}%"></i></div></div>`).join('');
      const list = Achievements.evaluate(reg);
      const got = new Set(list.filter((a) => a.got).map((a) => a.id));
      $('achSub').textContent = `已解锁 ${got.size} / ${list.length}`;
      const shown = list.filter((a) => !a.hidden || a.got).sort((a, b) => b.got - a.got);
      $('ach').innerHTML = shown.map((a) => {
        const isNew = prevGot && a.got && !prevGot.has(a.id);
        const sub = !a.got && a.progress[1] > 1 ? `${a.desc} · ${a.progress[0]}/${a.progress[1]}` : a.desc;
        return `<div class="card badge ${a.got ? '' : 'no'} ${isNew ? 'new' : ''}"><span class="ic">${a.icon}</span><b>${esc(a.name)}</b><small>${esc(sub)}</small></div>`;
      }).join('') + (list.some((a) => a.hidden && !a.got) ? '<div class="card badge no"><span class="ic">？</span><b>隐藏成就</b><small>达成后才会显示</small></div>' : '');
      if (prevGot) for (const a of list) if (a.got && !prevGot.has(a.id)) toast(`${a.icon} 解锁成就「${a.name}」`);
      // 还没拿到节点时不记基线，否则第一次加载会把所有成就都当成「新解锁」
      prevGot = nodes.length ? got : null;
    }

    const all = () => { drawHello(); drawMap(true); drawNodes(); drawAch(); };

    function route() {
      const m = location.hash.match(/^#node-(.+)$/);
      const n = m && nodes.find((x) => x.id === decodeURIComponent(m[1]));
      if (n && detail && detailId === n.id) return;
      if (detail) { detail.destroy(); detail = null; detailId = null; }
      $('home').hidden = !!n;
      $('detail').hidden = !n;
      if (n) {
        detailId = n.id;
        detail = Detail.mount($('detail'), { node: n, nodes, source: cfg.source, origin, maxHours: cfg.maxHours,
          onPick: (id) => { location.hash = 'node-' + id; }, onBack: () => { location.hash = ''; } });
        scrollTo(0, 0);
      } else if (m && nodes.length) {
        // 找不到的节点（已删除或被隐藏）：回首页
        history.replaceState(null, '', location.pathname + location.search);
        $('home').hidden = false; $('detail').hidden = true;
      }
    }
    addEventListener('hashchange', route);

    function live() {
      if (detail) { const n = nodes.find((x) => x.id === detailId); if (n) detail.update(n, nodes); }
      else { drawHello(); drawMap(); drawNodes(); }
    }

    $('chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; selected = selected === b.dataset.c ? null : b.dataset.c; drawMap(); drawNodes(); });
    $('tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; group = b.dataset.g; drawNodes(); });
    $('q').addEventListener('input', (e) => { q = e.target.value; drawNodes(); });

    // 机票 / 概况：访客自己的选择记在本地
    let face = (() => { try { return localStorage.getItem('begonia-face') || cfg.face || 'ticket'; } catch (e) { return cfg.face || 'ticket'; } })();
    const paintFace = () => { for (const x of $('face').children) x.setAttribute('aria-pressed', (x.dataset.v === '1') === (face === 'overview')); };
    paintFace();
    $('face').addEventListener('click', (e) => {
      const b = e.target.closest('.tab'); if (!b) return;
      face = b.dataset.v === '1' ? 'overview' : 'ticket';
      try { localStorage.setItem('begonia-face', face); } catch (err) { /* 隐私模式 */ }
      paintFace();
      let i = 0;
      for (const c of cards.values()) { const v = face === 'overview'; if (c.el.hidden) { c.setOpen(v, false); continue; } setTimeout(() => c.setOpen(v), i++ * 60); }
    });

    const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>';
    const root = document.documentElement;
    const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const paintBtn = () => { $('themeBtn').innerHTML = isDark() ? SUN : MOON; };
    $('themeBtn').addEventListener('click', () => {
      root.dataset.theme = isDark() ? 'light' : 'dark';
      try { localStorage.setItem('begonia-theme', root.dataset.theme); } catch (e) { /* 隐私模式 */ }
      paintBtn();
    });
    paintBtn();

    // 换天 / 换小时的时候问候语和天色跟着变
    setInterval(() => { if (!detail) drawHello(); }, 60e3);

    drawHello(); drawMap(true); drawAch();

    return {
      setNodes(list) {
        nodes = list;
        const ids = new Set(list.map((n) => n.id));
        for (const [id, c] of cards) if (!ids.has(id)) { c.el.remove(); cards.delete(id); }
        all();
        route();
        if (detail) detail.update(nodes.find((x) => x.id === detailId), nodes);
      },
      live,
      setLive(ok) { const el = $('live'); el.classList.toggle('off', !ok); el.title = ok ? '实时数据已连接' : '实时数据连接中断，正在重连'; },
      setStyle(s) { style = s; drawMap(true); },
      redraw: all,
      reset() { for (const c of cards.values()) c.el.remove(); cards.clear(); selected = null; prevGot = null; },
      toast,
      get nodes() { return nodes; },
    };
  }

  return { start, fmtB, esc };
})();
