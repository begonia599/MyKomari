// 打开某台节点的详情页截图：node scripts/check-detail.cjs out.png [light|dark] [width] [tab]
const { chromium } = require('playwright');
(async () => {
  const [, , out, theme = 'light', width = '1280', tab = 'load'] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +width, height: 900 }, deviceScaleFactor: 1, timezoneId: 'Asia/Shanghai' });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + require('path').resolve('build/preview.html') + '#node-n9');
  await p.evaluate((t) => { document.documentElement.dataset.theme = t; document.querySelector('.demo').remove(); }, theme);
  await p.waitForTimeout(700);
  if (tab === 'ping') { await p.click('[data-t=ping]'); await p.waitForTimeout(600); }
  if (tab === '7d') { await p.click('[data-h="168"]'); await p.waitForTimeout(600); }
  const c = await p.$('.chc-b');
  if (c) { const bb = await c.boundingBox(); await p.mouse.move(bb.x + bb.width * 0.6, bb.y + 60); await p.waitForTimeout(100); }
  await p.screenshot({ path: out, fullPage: true });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
