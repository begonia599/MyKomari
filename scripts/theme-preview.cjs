// 生成主题包里的 preview.png（需要先启动 node scripts/mock-komari.cjs 8790）
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, timezoneId: 'Asia/Shanghai' });
  await p.goto('http://localhost:' + (process.argv[2] || 8790) + '/');
  await p.waitForTimeout(3000);
  await p.evaluate(() => scrollTo(0, 0));
  await p.screenshot({ path: 'build/preview.png' });
  const d = await b.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', timezoneId: 'Asia/Shanghai' });
  await d.goto('http://localhost:' + (process.argv[2] || 8790) + '/');
  await d.waitForTimeout(3000);
  await d.screenshot({ path: process.argv[3] || 'build/dark.png' });
  await b.close();
})();
