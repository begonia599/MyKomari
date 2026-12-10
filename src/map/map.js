/* 世界地图「点亮」组件。依赖 world-data.js 里的 WORLD。
 *
 * WorldMap.render(el, {
 *   regions: { CN: { total: 2, online: 1 }, ... },  // 按地区统计的服务器
 *   style: 'fill' | 'dots',                         // 色块 / 点阵
 *   selected: 'JP' | null,
 *   onSelect: (code|null) => {},
 *   tip: (code, info) => html                       // 可选，自定义悬停提示
 * })
 */
const WorldMap = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  let tipEl = null;

  const regionName = (code) => (WORLD.names && WORLD.names[code]) || code;

  /** 地区代码 → 国旗 emoji */
  const flagOf = (code) =>
    /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🏳️';

  /** Komari 的 region 字段（通常是国旗 emoji，也可能是代码或中文）→ 地区代码 */
  const ALIAS = {
    UK: 'GB', 中国: 'CN', 中国大陆: 'CN', 大陆: 'CN', 香港: 'HK', 中国香港: 'HK', 澳门: 'MO', 中国澳门: 'MO',
    台湾: 'TW', 中国台湾: 'TW', 美国: 'US', 日本: 'JP', 韩国: 'KR', 新加坡: 'SG', 德国: 'DE', 法国: 'FR',
    英国: 'GB', 加拿大: 'CA', 澳大利亚: 'AU', 俄罗斯: 'RU', 荷兰: 'NL', 印度: 'IN', 朝鲜: 'KP',
  };
  function regionCode(raw) {
    if (!raw) return null;
    const s = String(raw).trim();
    const cps = [...s].map((c) => c.codePointAt(0));
    if (cps.length >= 2 && cps[0] >= 0x1f1e6 && cps[0] <= 0x1f1ff && cps[1] >= 0x1f1e6 && cps[1] <= 0x1f1ff) {
      return String.fromCharCode(cps[0] - 0x1f1a5, cps[1] - 0x1f1a5);
    }
    if (ALIAS[s]) return ALIAS[s];
    const up = s.toUpperCase();
    if (ALIAS[up]) return ALIAS[up];
    if (/^[A-Z]{2}$/.test(up)) return up;
    for (const [k, v] of Object.entries(WORLD.names)) if (v === s) return k;
    return null;
  }

  const el = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };

  function stateOf(info) {
    if (!info || !info.total) return '';
    if (info.online === 0) return 'down';
    if (info.online < info.total) return 'partial';
    return 'lit';
  }

  function dotsPath(code) {
    const s = WORLD.dots[code];
    if (!s) return '';
    const { step, cols } = WORLD;
    let d = '';
    for (const t of s.split(',')) {
      const n = parseInt(t, 36);
      const x = (n % cols) * step + step / 2, y = Math.floor(n / cols) * step + step / 2;
      d += `M${x} ${y}h0`;
    }
    return d;
  }

  // 提示框：显示期间定时确认鼠标下面还是同一个国家，不是就收起。
  // 不依赖 pointerleave：页面滚动、地图重画、浏览器补发的鼠标事件都可能让它收不到
  let tipCode = null, tipNode = null, tipTimer = 0;
  const pos = { x: -1, y: -1 };
  addEventListener('pointermove', (e) => { pos.x = e.clientX; pos.y = e.clientY; }, { passive: true, capture: true });
  function stillOver() {
    if (pos.x < 0) return false;
    const hit = document.elementFromPoint(pos.x, pos.y);
    return !!(hit && tipNode && (hit === tipNode || (hit.closest && hit.closest('[data-code]') === tipNode)) && tipNode.isConnected);
  }
  function showTip(evt, html, code, node) {
    pos.x = evt.clientX; pos.y = evt.clientY;
    tipCode = code; tipNode = node;
    if (!stillOver()) return hideTip();
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.className = 'wm-tip';
      document.body.appendChild(tipEl);
    }
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const pad = 14, r = tipEl.getBoundingClientRect();
    let x = evt.clientX + pad, y = evt.clientY + pad;
    if (x + r.width > innerWidth - 8) x = evt.clientX - r.width - pad;
    if (y + r.height > innerHeight - 8) y = evt.clientY - r.height - pad;
    tipEl.style.transform = `translate(${x}px, ${y}px)`;
    if (!tipTimer) tipTimer = setInterval(() => { if (!stillOver()) hideTip(); }, 150);
  }
  function hideTip() {
    if (tipEl) tipEl.hidden = true;
    tipCode = tipNode = null;
    clearInterval(tipTimer); tipTimer = 0;
  }
  // 滚动、切走窗口时立刻收起，滚动停下后再按鼠标实际位置确认一次
  let settle = 0;
  addEventListener('scroll', () => { hideTip(); clearTimeout(settle); settle = setTimeout(() => { if (!stillOver()) hideTip(); }, 120); }, { passive: true, capture: true });
  addEventListener('blur', hideTip);
  document.addEventListener('visibilitychange', hideTip);
  document.documentElement.addEventListener('pointerleave', hideTip);

  function defaultTip(code, info) {
    const head = `<b>${flagOf(code)} ${regionName(code)}</b>`;
    if (!info || !info.total) return `${head}<span class="wm-tip-sub">尚未点亮</span>`;
    const off = info.total - info.online;
    return `${head}<span class="wm-tip-sub">${info.total} 台服务器 · ${off ? `<em>${off} 台离线</em>` : '全部在线'}</span>`;
  }

  function render(container, opt) {
    const regions = opt.regions || {};
    const style = opt.style === 'dots' ? 'dots' : 'fill';
    const tip = opt.tip || defaultTip;
    container.classList.add('wm');
    container.dataset.style = style;
    container.innerHTML = '';
    hideTip(); // 地图重画时旧节点被换掉，收不到 pointerleave
    if (!container.dataset.wmTip) { container.dataset.wmTip = '1'; container.addEventListener('pointerleave', hideTip); }

    const svg = el('svg', { viewBox: `0 0 ${WORLD.w} ${WORLD.h}`, class: 'wm-svg', role: 'img', 'aria-label': '服务器分布地图' });
    const gLand = el('g', { class: 'wm-land' });
    const gMark = el('g', { class: 'wm-marks' });
    svg.append(gLand, gMark);

    const bind = (node, code) => {
      node.dataset.code = code;
      node.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') showTip(e, tip(code, regions[code]), code, node); });
      node.addEventListener('pointerleave', hideTip);
      node.addEventListener('click', () => opt.onSelect && opt.onSelect(regions[code]?.total ? (opt.selected === code ? null : code) : null));
    };

    for (const [code, c] of Object.entries(WORLD.countries)) {
      const st = stateOf(regions[code]);
      const cls = `wm-c ${st ? 'is-' + st : ''} ${opt.selected === code ? 'is-sel' : ''} ${opt.selected && opt.selected !== code ? 'is-dim' : ''}`;
      if (style === 'fill' && c.d) {
        const p = el('path', { d: c.d, class: cls });
        bind(p, code);
        gLand.appendChild(p);
      } else if (style === 'dots' && WORLD.dots[code]) {
        const p = el('path', { d: dotsPath(code), class: cls });
        bind(p, code);
        gLand.appendChild(p);
      }
    }

    // 标记点：已点亮的地区画一个呼吸的圆点；没有轮廓的小地区（香港、澳门、新加坡…）靠它显示
    const lit = Object.keys(regions).filter((k) => regions[k].total && WORLD.countries[k]);
    lit.sort((a, b) => WORLD.countries[a].c[1] - WORLD.countries[b].c[1]);
    for (const code of lit) {
      const [x, y] = WORLD.countries[code].c;
      const st = stateOf(regions[code]);
      const small = !WORLD.countries[code].d;
      const g = el('g', { class: `wm-mark is-${st} ${small ? 'is-small' : ''} ${opt.selected && opt.selected !== code ? 'is-dim' : ''}`, transform: `translate(${x} ${y})` });
      g.append(el('circle', { class: 'wm-pulse', r: 4 }), el('circle', { class: 'wm-dot', r: small ? 3.6 : 3 }));
      if (small || style === 'dots') g.append(el('circle', { class: 'wm-hit', r: 9 }));
      bind(g, code);
      gMark.appendChild(g);
    }

    svg.addEventListener('click', (e) => {
      if (e.target === svg && opt.onSelect) opt.onSelect(null);
    });
    container.appendChild(svg);
  }

  return { render, regionCode, regionName, flagOf, stateOf };
})();
