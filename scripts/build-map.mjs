// 生成主题内置的世界地图数据：src/map/world-data.js
// 数据源：Natural Earth 1:110m（world-atlas 包，公有领域）
// 处理：藏南并入中国；台湾、香港、澳门按服务器所在地区单独统计；去掉南极洲。
// 用法：npm run map
import fs from 'node:fs';
import * as topo from 'topojson-client';
import { geoPath, geoContains, geoArea, geoCentroid } from 'd3-geo';
import { geoMiller } from 'd3-geo-projection';
import pc from 'polygon-clipping';
import iso from 'i18n-iso-countries';

const W = 1000;
const LAT_MIN = -56, LAT_MAX = 83.5;
const DOT_STEP = 6; // 点阵间距（投影坐标）

const t = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-110m.json'));
const fc = topo.feature(t, t.objects.countries);

const NO_ID = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };
const toMulti = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
// polygon-clipping 输出的外环是逆时针（平面约定），d3-geo 的球面约定相反，需要翻转环方向
const rewind = (mp) => mp.map((poly) => poly.map((ring) => ring.slice().reverse()));
const touched = new Set();

// 1. 按 alpha-2 归并几何
const geo = new Map();
for (const f of fc.features) {
  const a2 = f.id ? iso.numericToAlpha2(f.id) : NO_ID[f.properties.name];
  if (!a2) { console.warn('skip', f.id, f.properties.name); continue; }
  if (a2 === 'AQ') continue;
  const m = toMulti(f.geometry);
  if (geo.has(a2)) { geo.set(a2, pc.union(geo.get(a2), m)); touched.add(a2); } else geo.set(a2, m);
}

// 法属圭亚那单独成区（GF），否则点亮法国时南美洲也会亮一块
{
  const fr = geo.get('FR');
  const lonOf = (poly) => poly[0].reduce((a, p) => a + p[0], 0) / poly[0].length;
  geo.set('GF', fr.filter((poly) => lonOf(poly) < -30));
  geo.set('FR', fr.filter((poly) => lonOf(poly) >= -30));
}

// 2. 藏南：印度多边形中位于传统习惯线以北的部分划入中国
//    南界大致沿阿鲁纳恰尔邦与阿萨姆邦的山麓分界，与印度多边形求交，不影响不丹和缅甸。
const zangnan = [[
  [91.4, 26.85], [92.0, 26.88], [92.6, 26.93], [93.2, 26.95], [93.8, 27.05],
  [94.3, 27.35], [94.8, 27.6], [95.3, 27.72], [95.7, 27.45], [96.0, 27.2],
  [96.3, 27.0], [97.6, 27.0], [97.6, 30.5], [91.4, 30.5], [91.4, 26.85],
]];
const cut = pc.intersection(geo.get('IN'), [zangnan]);
geo.set('IN', pc.difference(geo.get('IN'), [zangnan]));
geo.set('CN', pc.union(geo.get('CN'), cut));
touched.add('IN'); touched.add('CN');
for (const k of touched) geo.set(k, rewind(geo.get(k)));

// 3. 投影
const all = { type: 'FeatureCollection', features: [...geo].map(([id, c]) => ({ type: 'Feature', id, geometry: { type: 'MultiPolygon', coordinates: c } })) };
const proj = geoMiller();
proj.fitWidth(W, { type: 'MultiPoint', coordinates: [[-180, LAT_MIN], [180, LAT_MAX]] });
const yTop = proj([0, LAT_MAX])[1], yBot = proj([0, LAT_MIN])[1];
proj.translate([proj.translate()[0], proj.translate()[1] - yTop]);
const H = Math.round(yBot - yTop);
const path = geoPath(proj).digits(1);

const r1 = (v) => Math.round(v * 10) / 10;
const countries = {};
for (const f of all.features) {
  // 标记点放在面积最大的那块陆地上（避免法国落到法属圭亚那、美国落到阿拉斯加之外）
  let best = null, bestA = -1;
  for (const poly of f.geometry.coordinates) {
    const g = { type: 'Polygon', coordinates: poly };
    const a = geoArea(g);
    if (a > bestA) { bestA = a; best = g; }
  }
  const c = proj(geoCentroid(best));
  countries[f.id] = { d: path(f), c: [r1(c[0]), r1(c[1])] };
}

// 4. 点阵：网格点落在哪个国家
const cols = Math.floor(W / DOT_STEP), rows = Math.floor(H / DOT_STEP);
const dots = {};
for (let r = 0; r < rows; r++) {
  for (let q = 0; q < cols; q++) {
    const x = q * DOT_STEP + DOT_STEP / 2, y = r * DOT_STEP + DOT_STEP / 2;
    const ll = proj.invert([x, y]);
    if (!ll) continue;
    for (const f of all.features) {
      if (geoContains(f, ll)) { (dots[f.id] ||= []).push(r * cols + q); break; }
    }
  }
}
// 太小没分到点的国家，至少在标记点位置给一个
for (const [k, c] of Object.entries(countries)) {
  if (dots[k]) continue;
  const q = Math.min(cols - 1, Math.floor(c.c[0] / DOT_STEP)), r = Math.min(rows - 1, Math.floor(c.c[1] / DOT_STEP));
  dots[k] = [r * cols + q];
}
const dotStr = {};
for (const [k, v] of Object.entries(dots)) dotStr[k] = v.map((n) => n.toString(36)).join(',');

// 5. 110m 精度里没有轮廓的小地区，只画标记点
const SMALL = {
  HK: [114.17, 22.32], MO: [113.55, 22.17], SG: [103.82, 1.35], MT: [14.45, 35.9],
  BH: [50.55, 26.07], MU: [57.55, -20.25], MC: [7.42, 43.74], LI: [9.55, 47.16],
  AD: [1.52, 42.51], SM: [12.46, 43.94], VA: [12.45, 41.9], MV: [73.5, 4.2],
  SC: [55.45, -4.68], BB: [-59.55, 13.17], AG: [-61.8, 17.07], GI: [-5.35, 36.14],
  JE: [-2.13, 49.21], GG: [-2.58, 49.45], IM: [-4.55, 54.23], BM: [-64.75, 32.3],
  KY: [-81.25, 19.31], VG: [-64.62, 18.42], AW: [-69.97, 12.52], CW: [-68.99, 12.17],
  LU: [6.13, 49.81], MH: [171.18, 7.13], GU: [144.79, 13.44], PF: [-149.4, -17.65],
  RE: [55.53, -21.12], CV: [-23.6, 15.1], KM: [43.87, -11.88], ST: [6.61, 0.19],
  TO: [-175.2, -21.18], WS: [-172.1, -13.76], KI: [173.0, 1.42], DM: [-61.37, 15.41],
  LC: [-60.98, 13.91], VC: [-61.2, 13.25], GD: [-61.68, 12.12], KN: [-62.78, 17.3],
  PR: [-66.5, 18.22], BS: [-77.4, 25.03], IS: [-19.0, 64.9],
};
for (const [k, ll] of Object.entries(SMALL)) {
  if (countries[k]) continue;
  const p = proj(ll);
  countries[k] = { c: [r1(p[0]), r1(p[1])] };
}

// 6. 中文名（固定下来，避免不同浏览器 Intl 输出不一致）
const dn = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
const NAME_OVERRIDE = { HK: '香港', MO: '澳门', TW: '台湾', AE: '阿联酋', XK: '科索沃', GB: '英国', US: '美国', KR: '韩国', KP: '朝鲜' };
const names = {};
for (const a2 of [...Object.keys(iso.getAlpha2Codes()), 'XK']) names[a2] = NAME_OVERRIDE[a2] || dn.of(a2);

// 7. 大洲
const CONT = {
  AS: 'AF AM AZ BH BD BT BN KH CN CY GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE',
  EU: 'AL AD AT BY BE BA BG HR CZ DK EE FO FI FR DE GI GR GG HU IS IE IM IT JE XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB VA AX',
  AF: 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW',
  NA: 'AI AG AW BS BB BZ BM BQ VG CA KY CR CU CW DM DO SV GL GD GP GT HT HN JM MQ MX MS NI PA PR BL KN LC MF PM VC SX TT TC US VI UM',
  SA: 'AR BO BR CL CO EC FK GF GY PY PE SR UY VE GS',
  OC: 'AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TK TO TV VU WF',
};
const continent = {};
for (const [k, list] of Object.entries(CONT)) for (const c of list.split(' ')) continent[c] = k;

const out = `// 由 scripts/build-map.mjs 生成，请勿手改。地图数据：Natural Earth（公有领域）
const WORLD = ${JSON.stringify({ w: W, h: H, eq: r1(proj([0, 0])[1]), step: DOT_STEP, cols, countries, dots: dotStr, names, continent })};
`;
fs.mkdirSync('src/map', { recursive: true });
fs.writeFileSync('src/map/world-data.js', out);
console.log(`world-data.js: ${(out.length / 1024).toFixed(1)} KB, ${Object.keys(countries).length} regions, ${W}x${H}, dots ${Object.values(dots).reduce((a, b) => a + b.length, 0)}`);
