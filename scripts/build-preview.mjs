// 把地图组件和演示页打包成一个独立 HTML：build/preview.html
import fs from 'node:fs';
const r = (p) => fs.readFileSync(p, 'utf8');
const js = ['src/map/world-data.js', 'src/map/map.js', 'src/map/achievements.js', 'src/cards/places.js', 'src/cards/landmarks.js', 'src/cards/ticket.js', 'src/detail/charts.js', 'src/detail/detail.js', 'src/app/app.js'].map(r).join('\n');
const b64 = (p) => fs.readFileSync(p).toString('base64');
const font = b64('node_modules/country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2');
const serif = (w) => b64(`node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-${w}-normal.woff2`);
const html = r('src/preview/preview.html')
  .replace('<!--__BODY__-->', () => r('src/app/body.html'))
  .replace('/*__APPCSS__*/', () => r('src/app/app.css'))
  .replace('/*__MAPCSS__*/', () => r('src/map/map.css'))
  .replace('/*__TICKETCSS__*/', () => r('src/cards/ticket.css'))
  .replace('/*__DETAILCSS__*/', () => r('src/detail/detail.css'))
  .replace('/*__JS__*/', () => js)
  .replace('__FLAGFONT__', () => font)
  .replace('__SERIF400__', () => serif(400))
  .replace('__SERIF600__', () => serif(600));
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/preview.html', html);
console.log(`build/preview.html ${(html.length / 1024).toFixed(0)} KB`);
