const { chromium } = require('playwright');
(async () => {
  const [, , out, theme = 'light'] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1, timezoneId: 'Asia/Shanghai' });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + require('path').resolve('build/preview.html'));
  await p.evaluate((t) => { document.documentElement.dataset.theme = t; document.querySelector('.demo').remove(); }, theme);
  await p.evaluate(() => { Math.random = () => 0.31; });
  await p.click('#bOff').catch(() => {});
  await p.evaluate(() => document.querySelector('#nodes').scrollIntoView());
  await p.waitForTimeout(300);
  // 拖动第二张卡的卷角到一半
  const cards = await p.$$('.tc');
  const curl = await cards[1].$('.tk-curl');
  const bb = await curl.boundingBox();
  await p.mouse.move(bb.x + bb.width - 10, bb.y + bb.height - 10);
  await p.mouse.down();
  await p.mouse.move(bb.x - 90, bb.y - 110, { steps: 8 });
  await p.waitForTimeout(100);
  const box = await p.$('#nodes');
  await box.screenshot({ path: out + '-drag.png' });
  await p.mouse.up();
  await p.waitForTimeout(800);
  await box.screenshot({ path: out + '-open.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
