// 用法：node scripts/shot.cjs <html> <out.png> [dark|light] [fill|dots] [width] [dpr]
const { chromium } = require('playwright');
(async () => {
  const [, , file, out, theme = 'light', style = 'fill', width = '1280', dpr = '1'] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +width, height: 900 }, deviceScaleFactor: +dpr, colorScheme: theme });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + require('path').resolve(file));
  if (theme === 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  if (style === 'dots') await p.click('.demo [data-style=dots]');
  await p.waitForTimeout(400);
  await p.screenshot({ path: out, fullPage: true });
  console.log(errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
