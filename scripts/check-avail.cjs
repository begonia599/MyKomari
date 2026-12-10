// 在线率插件适配检查：node scripts/check-avail.cjs <端口> <输出前缀>
// 配合 mock-komari.cjs 的 --avail-days=N / --no-avail 使用
const { chromium } = require('playwright');
(async () => {
  const [, , port = '8790', out = 'avail'] = process.argv;
  const base = `http://localhost:${port}`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Shanghai' });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(base + '/'); await p.waitForTimeout(3500);
  // 概况里的「在线率 / 进程」
  const kv = await p.$$eval('.tc', (cs) => cs.map((c) => {
    const cell = [...c.querySelectorAll('.uv-kv > div')].find((d) => /在线率|进程/.test(d.textContent));
    return `${c.querySelector('.tk-code')?.textContent.trim()}=${cell ? cell.textContent.replace(/\s+/g, '') : '?'}${cell && cell.title ? ' [' + cell.title + ']' : ''}`;
  }));
  console.log('overview:', kv.slice(0, 7).join(' | '));
  await p.click('.tc:nth-child(2) .tk-sc'); await p.waitForTimeout(800);
  await p.screenshot({ path: out + '-peel.png', clip: await p.$eval('.tc:nth-child(2)', (e) => { const r = e.getBoundingClientRect(); return { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 }; }) });
  const id = await p.$eval('.tc:nth-child(2)', (e) => e.dataset.id || '');
  // 直接打开详情页链接（新页面），验证会等插件探测结果
  const ids = await p.evaluate(() => [...document.querySelectorAll('.tc')].map((c) => c.dataset.id));
  const extra = (process.env.IDS || '').split(',').filter(Boolean);
  for (const nid of [ids[1], ids[6], ...extra]) {
    const q = await b.newPage({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Shanghai' });
    q.on('pageerror', (e) => errs.push(e.message));
    await q.goto(`${base}/#node-${nid}`); await q.waitForTimeout(3000);
    const d = await q.evaluate(() => {
      const bars = [...document.querySelectorAll('.days i')];
      return { name: document.querySelector('.dt-name')?.textContent, avail: document.querySelector('[data-k=avail]')?.textContent,
        exact: bars.filter((i) => !i.classList.contains('est') && !i.classList.contains('na')).length, est: bars.filter((i) => i.classList.contains('est')).length,
        na: bars.filter((i) => i.classList.contains("na")).length, low: bars.filter((i) => /warn|bad/.test(i.className)).map((i) => i.title).join(" ; "), first: bars[0]?.title, last: bars[bars.length - 1]?.title,
        note: document.querySelector('[data-k=daysn]')?.hidden ? '(无说明)' : document.querySelector('[data-k=daysn]')?.textContent };
    });
    console.log('detail', JSON.stringify(d));
    const sec = await q.$('.dt-days'); await sec.scrollIntoViewIfNeeded(); await sec.screenshot({ path: `${out}-days-${nid.slice(-2)}.png` });
    await q.close();
  }
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors', id ? '' : '(卡片没有 data-id)');
  await b.close();
})();
