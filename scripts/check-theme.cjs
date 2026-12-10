// 对着本地假 Komari 跑正式主题：node scripts/check-theme.cjs <端口> <输出前缀>
const { chromium } = require('playwright');
(async () => {
  const [, , port = '8790', out = 'theme'] = process.argv;
  const base = `http://localhost:${port}`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Shanghai' });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(base + '/');
  await p.waitForTimeout(3500);
  const info = await p.evaluate(() => ({
    title: document.title, brand: document.getElementById('brand').textContent, greet: document.getElementById('greet')?.textContent,
    live: !document.getElementById('live').classList.contains('off'), cards: document.querySelectorAll('.tc').length,
    foot: document.querySelector('footer').textContent.trim(),
    codes: [...document.querySelectorAll('.tc')].map((c) => c.querySelector('.tk-code, .serif')?.textContent.trim()).join(' '),
    gate: document.querySelector('.gate')?.textContent || '',
  }));
  console.log(JSON.stringify(info, null, 1));
  await p.screenshot({ path: out + '-home.png', fullPage: true });
  if (info.cards) {
    await p.click('.tc:nth-child(10) .tk-sc'); await p.waitForTimeout(800);
    await p.click('.tc:nth-child(10) .uv-go'); await p.waitForTimeout(1500);
    console.log('detail', await p.evaluate(() => location.pathname + location.hash), await p.textContent('.dt-name'));
    console.log('ranges', await p.$$eval('[data-h]', (x) => x.map((b) => b.textContent).join('/')));
    await p.screenshot({ path: out + '-detail.png', fullPage: true });
    await p.click('[data-h="168"]'); await p.waitForTimeout(1500);
    console.log('7d charts', await p.$$eval('.chc path.ch-l', (x) => x.length));
    await p.screenshot({ path: out + '-7d.png', fullPage: true });
    await p.click('[data-t=ping]'); await p.waitForTimeout(1500);
    console.log('ping', await p.$eval('.psts', (x) => x.textContent));
    await p.reload(); await p.waitForTimeout(2500);
    console.log('reload keeps detail', await p.evaluate(() => !document.getElementById('detail').hidden));
  }
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
