// 打包正式主题：build/theme/（komari-theme.json + preview.png + dist/）→ build/Begonia-<版本>.zip
// 先跑 node scripts/build-preview.mjs 和 node scripts/theme-preview.cjs 生成预览图
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const r = (p) => fs.readFileSync(p, 'utf8');
const out = 'build/theme', assets = `${out}/dist/assets`;
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(assets, { recursive: true });
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
const put = (name, data) => { fs.writeFileSync(`${assets}/${name}`, data); return name; };

// 字体：Source Serif 4（OFL）和 Twemoji 国旗（CC-BY 4.0）
const font = (src, name) => put(name, fs.readFileSync(src));
const serif400 = font('node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff2', 'source-serif-4-400.woff2');
const serif600 = font('node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-600-normal.woff2', 'source-serif-4-600.woff2');
const flags = font('node_modules/country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2', 'twemoji-country-flags.woff2');

const css = [
  `@font-face { font-family: "Source Serif 4"; font-weight: 400; font-display: swap; src: url(${serif400}) format("woff2"); }`,
  `@font-face { font-family: "Source Serif 4"; font-weight: 600; font-display: swap; src: url(${serif600}) format("woff2"); }`,
  `@font-face { font-family: "Twemoji Country Flags"; unicode-range: U+1F1E6-1F1FF, U+1F3F4, U+E0062-E007F; src: url(${flags}) format("woff2"); font-display: swap; }`,
  r('src/app/app.css'), r('src/map/map.css'), r('src/cards/ticket.css'), r('src/detail/detail.css'),
].join('\n');
const js = [
  '/*! Begonia theme for Komari · https://github.com/begonia599/MyKomari · map data: Natural Earth (public domain) · flag font: Twemoji (CC-BY 4.0) */',
  ...['src/map/world-data.js', 'src/map/map.js', 'src/map/achievements.js', 'src/cards/places.js', 'src/cards/landmarks.js', 'src/cards/ticket.js',
    'src/detail/charts.js', 'src/detail/detail.js', 'src/app/app.js', 'src/theme/komari.js'].map(r),
  'Komari.boot().catch((e) => { console.error(e); const g = document.getElementById("greet"); if (g) g.textContent = "数据加载失败，请稍后刷新"; });',
].join('\n;\n');
const cssName = put(`begonia-${hash(css)}.css`, css);
const jsName = put(`begonia-${hash(js)}.js`, js);

const manifest = JSON.parse(r('komari-theme.json'));
const html = r('src/theme/index.html')
  .replace('<link rel="icon"', `<meta name="begonia-version" content="${manifest.version}" />\n<link rel="icon"`)
  .replace('<!--__BODY__-->', () => r('src/app/body.html'))
  .replace('__CSS__', cssName).replace('__JS__', jsName).replace('__SERIF400__', serif400);
// Komari 会替换这几处，必须原样存在；JS/CSS 里也不能出现 </head> </body>，否则会被插入自定义代码
for (const need of ['<title>Komari Monitor</title>', 'A simple server monitor tool.', '</head>', '</body>', 'Powered by']) {
  if (!html.includes(need)) throw new Error('index.html 缺少 ' + need);
}
for (const [n, s] of [['js', js], ['css', css]]) if (/<\/(head|body)>/i.test(s)) throw new Error(n + ' 里出现了 </head> 或 </body>');
fs.writeFileSync(`${out}/dist/index.html`, html);

fs.writeFileSync(`${out}/komari-theme.json`, JSON.stringify(manifest, null, 2) + '\n');
// 预览图：优先用刚截的 build/preview.png，没有就用仓库里存的 assets/preview.png
const shot = ['build/preview.png', 'assets/preview.png'].find((f) => fs.existsSync(f));
if (shot) fs.copyFileSync(shot, `${out}/preview.png`);
else console.warn('没有预览图，主题包里不会有 preview.png');

const zip = `build/${manifest.short}-${manifest.version}.zip`;
fs.rmSync(zip, { force: true });
execFileSync('zip', ['-q', '-r', '-X', '../' + zip.split('/').pop(), '.'], { cwd: out });
const kb = (p) => (fs.statSync(p).size / 1024).toFixed(0) + ' KB';
console.log(`${zip} ${kb(zip)}  (js ${kb(`${assets}/${jsName}`)}, css ${kb(`${assets}/${cssName}`)})`);
