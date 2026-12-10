// 把地图组件和演示页打包成一个独立 HTML：build/preview.html
import fs from 'node:fs';
const r = (p) => fs.readFileSync(p, 'utf8');
const js = ['src/map/world-data.js', 'src/map/map.js', 'src/map/achievements.js'].map(r).join('\n');
const font = fs.readFileSync('node_modules/country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2').toString('base64');
const html = r('src/preview/preview.html')
  .replace('/*__MAPCSS__*/', () => r('src/map/map.css'))
  .replace('/*__JS__*/', () => js)
  .replace('__FLAGFONT__', () => font);
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/preview.html', html);
console.log(`build/preview.html ${(html.length / 1024).toFixed(0)} KB`);
