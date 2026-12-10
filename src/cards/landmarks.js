/* 城市地标线稿。坐标系 160×80，地面在 y=79。
 * 默认：只描边；.f 用天空色填充（遮挡后面的线）；.s 半透明实心（积雪、水面）；.t 细线。
 * Landmarks.svg(code) → '<svg ...>…</svg>'
 */
const Landmarks = (() => {
  const water = (y = 76) => `<path class="t" d="M4,${y} q5,-2 10,0 t10,0 M34,${y + 2} q5,-2 10,0 t10,0 M118,${y + 1} q5,-2 10,0 t10,0"/>`;
  const rects = (list) => list.map(([x, y, w]) => `<rect class="f" x="${x}" y="${y}" width="${w}" height="${79 - y}"/>`).join('');

  const L = {
    // 东京：富士山 + 东京塔
    TYO: `<path class="f" d="M2,79 L44,42 Q48,39 52,42 L58,46 L64,42 Q67,40 70,43 L106,79Z"/>
      <path class="s" d="M36,49 L44,42 Q48,39 52,42 L58,46 L64,42 Q67,40 70,43 L77,49 L70,52 L64,48 L58,52 L52,47 L44,52Z"/>
      <path d="M106,79 L116,44 L118.6,16 M134,79 L124,44 L121.4,16 M120,16 V1"/>
      <path class="t" d="M109,72 H131 M110,66 H130 M112,57 H128 M115,48 H125 M110,66 L128,57 M130,66 L112,57 M112,57 L125,48 M128,57 L115,48 M109,72 L130,66 M131,72 L110,66"/>
      <path d="M112,79 Q120,69 128,79"/>
      <rect class="f" x="112.5" y="38" width="15" height="6" rx="1"/><rect class="f" x="116" y="24" width="8" height="4" rx="1"/>`,
    // 大阪：大阪城 + 松树
    OSA: `<path d="M22,79 V60"/><path class="f" d="M8,64 Q22,53 36,64Z M11,57 Q22,47 33,57Z M15,50 Q22,42 29,50Z"/>
      <path class="f" d="M80,79 L87,63 H149 L156,79Z"/><path class="t" d="M84,71 H152 M90,63 L86,79 M146,63 L150,79"/>
      <rect class="f" x="96" y="51" width="44" height="12"/>
      <path class="f" d="M88,53 Q95,52 98,46 H138 Q141,52 148,53Z"/>
      <rect class="f" x="102" y="39" width="32" height="7"/>
      <path class="f" d="M95,41 Q101,40 104,34 H132 Q135,40 141,41Z"/>
      <rect class="f" x="107" y="27" width="22" height="7"/>
      <path class="f" d="M101,29 Q106,28 109,21 H127 Q130,28 135,29Z"/>
      <path class="f" d="M110,21 L118,13 L126,21Z"/><path class="t" d="M102,56 h5 M111,56 h5 M120,56 h5 M129,56 h5"/>`,
    // 香港：维港天际线 + 帆船
    HKG: `${rects([[58, 54, 9], [68, 46, 8], [134, 50, 9], [144, 58, 10]])}
      <path class="f" d="M78,79 V38 L84,28 L88,16 L92,28 V79Z"/><path class="t" d="M78,52 L92,38 M78,38 L92,52 M78,66 L92,52 M78,52 L92,66 M84,28 L88,40"/>
      <path class="f" d="M96,79 V40 H106 V79Z"/>
      <path class="f" d="M110,79 V20 L112,15 H120 L122,20 V79Z"/><path class="t" d="M110,26 H122 M114,30 V76 M118,30 V76"/>
      <path class="f" d="M124,79 V34 H132 V79Z"/>
      <path class="f" d="M12,73 Q24,78 38,73 L36,70 H14Z"/>
      <path class="f" d="M21,69 V48 Q30,55 30,69Z M30,69 V53 Q37,59 37,69Z"/><path class="t" d="M21,54 L27,56 M21,60 L29,61 M30,58 L35,60 M30,64 L36,64"/>
      <path d="M0,79 H160"/>${water(76)}`,
    // 澳门：大三巴牌坊
    MFM: `<path d="M84,79 H156"/>
      <path class="f" d="M94,79 V48 H146 V79Z"/><path class="f" d="M100,48 V36 H140 V48Z"/>
      <path class="f" d="M106,36 V26 H134 V36Z"/><path class="f" d="M110,26 L120,13 L130,26Z"/>
      <path d="M120,13 V6 M117,9 H123"/>
      <path d="M104,79 V68 Q108,62 112,68 V79 M116,79 V66 Q120,59 124,66 V79 M128,79 V68 Q132,62 136,68 V79"/>
      <path class="t" d="M99,48 V79 M141,48 V79 M106,40 V46 M114,40 V46 M126,40 V46 M134,40 V46 M117,29 H123 V34 H117Z"/>`,
    // 台北：台北 101 + 山
    TPE: `<path class="f" d="M0,79 L22,60 L36,67 L56,52 L86,79Z"/>
      <path class="f" d="M108,79 L110,58 H130 L132,79Z"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const y = 58 - i * 5; return `<path class="f" d="M111,${y} L109,${y - 5} H131 L129,${y}Z"/>`; }).join('')}
      <path class="f" d="M114,18 H126 L124,13 H116Z"/><path d="M120,13 V0"/>`,
    // 首尔：南山 + N 首尔塔
    SEL: `<path class="f" d="M30,79 Q92,38 158,79Z"/>
      <path class="f" d="M98,59 V32 H102 V59Z"/><path class="f" d="M92,32 H108 L106,24 H94Z"/>
      <path class="f" d="M96,24 H104 V19 H96Z"/><path d="M100,19 V2"/>
      <path class="t" d="M52,70 v-5 M58,66 v-5 M66,62 v-5 M132,66 v-5 M140,70 v-5"/>`,
    // 新加坡：金沙酒店 + 摩天轮
    SIN: `<circle cx="30" cy="48" r="20"/><circle class="t" cx="30" cy="48" r="2"/>
      <path class="t" d="M30,28 V68 M10,48 H50 M16,34 L44,62 M44,34 L16,62"/><path d="M30,48 L22,79 M30,48 L38,79"/>
      <path class="f" d="M70,79 L73,36 H83 L82,79Z M95,79 L98,36 H108 L107,79Z M120,79 L123,36 H133 L132,79Z"/>
      <path class="f" d="M64,31 Q100,27 144,31 L144,36 H64Z"/>
      <path d="M0,79 H160"/>${water(76)}`,
    // 上海：东方明珠 + 上海中心 + 金茂
    SHA: `${rects([[40, 56, 10], [52, 48, 9], [74, 58, 9]])}
      <path d="M92,79 L101,52 M114,79 L105,52 M103,79 V52"/>
      <circle class="f" cx="103" cy="47" r="9"/><path class="f" d="M101,38 V21 H105 V38Z"/><circle class="f" cx="103" cy="18" r="4.5"/>
      <path d="M103,13.5 V1"/>
      <path class="f" d="M124,79 C122,52 126,30 130,10 L137,12 C139,38 137,58 139,79Z"/>
      <path class="f" d="M144,79 V40 L146,32 L148,20 L150,32 L152,40 V79Z"/>
      <path d="M0,79 H160"/>${water(76)}`,
    // 北京：天坛祈年殿
    BJS: `<path class="f" d="M64,79 V74 H156 V79Z"/><path class="f" d="M72,74 V70 H148 V74Z"/>
      <path class="f" d="M96,70 V61 H124 V70Z"/><path class="f" d="M84,63 L94,55 H126 L136,63Z"/>
      <path class="f" d="M100,55 V49 H120 V55Z"/><path class="f" d="M90,51 L99,43 H121 L130,51Z"/>
      <path class="f" d="M104,43 V38 H116 V43Z"/><path class="f" d="M96,39 L104,31 H116 L124,39Z"/>
      <path d="M110,31 V26"/><circle class="f" cx="110" cy="24" r="2"/>
      <path class="t" d="M102,70 V61 M108,70 V61 M114,70 V61 M120,70 V61"/>
      <path class="t" d="M14,79 V66 M10,69 Q14,58 18,69 M30,79 V70 M27,72 Q30,64 33,72"/>`,
    // 广州：广州塔
    CAN: `${rects([[30, 58, 10], [42, 50, 8], [138, 54, 10]])}
      <path class="f" d="M98,79 C110,58 110,30 102,8 H122 C114,30 114,58 126,79Z"/>
      <path class="t" d="M101,72 H123 M105,62 H119 M107,52 H117 M107,42 H117 M105,32 H119 M103,20 H121 M101,72 L119,62 M123,72 L105,62 M105,62 L117,52 M119,62 L107,52 M107,42 L119,32 M117,42 L105,32 M105,32 L121,20 M119,32 L103,20"/>
      <path d="M112,8 V0"/><path d="M0,79 H160"/>${water(76)}`,
    // 深圳：平安金融中心
    SZX: `${rects([[34, 54, 10], [46, 44, 9], [130, 48, 10], [142, 58, 9]])}
      <path class="f" d="M100,79 V26 L104,16 H116 L120,26 V79Z"/><path d="M110,16 V1"/>
      <path class="t" d="M100,26 H120 M104,30 V76 M110,30 V76 M116,30 V76"/>
      <path class="f" d="M74,79 V36 H86 V79Z"/>`,
    // 悉尼：歌剧院 + 海港大桥
    SYD: `<path d="M0,61 Q30,26 60,61"/><path d="M0,64 H60"/><path class="t" d="M10,51 V64 M20,44 V64 M30,42 V64 M40,44 V64 M50,51 V64"/>
      <rect class="f" x="2" y="56" width="5" height="23"/><rect class="f" x="53" y="56" width="5" height="23"/>
      <path class="f" d="M62,79 V73 H156 V79Z"/>
      <path class="f" d="M68,73 C70,58 78,48 92,44 C88,56 88,66 90,73Z"/>
      <path class="f" d="M88,73 C90,54 100,42 116,36 C110,50 110,64 112,73Z"/>
      <path class="f" d="M110,73 C112,56 122,46 136,42 C132,54 132,66 134,73Z"/>
      <path class="f" d="M130,73 C132,62 140,56 150,54 C148,62 148,68 150,73Z"/>
      ${water(77)}`,
    MEL: null,
    // 洛杉矶：好莱坞山 + 棕榈树
    LAX: `<circle cx="64" cy="24" r="8"/>
      <path class="f" d="M0,79 Q36,46 78,62 Q108,50 160,68 V79Z"/>
      <text x="14" y="66" transform="rotate(-9 14 66)">HOLLYWOOD</text>
      <path d="M118,79 Q116,56 122,34"/>
      <path d="M122,34 Q112,29 103,36 M122,34 Q114,23 105,23 M122,34 Q125,23 134,21 M122,34 Q132,29 141,36 M122,34 Q121,27 117,21"/>
      <path d="M142,79 Q141,64 146,52"/>
      <path d="M146,52 Q139,48 133,53 M146,52 Q140,44 134,44 M146,52 Q149,44 155,43 M146,52 Q153,48 159,53"/>`,
    // 旧金山湾区：金门大桥
    SFO: `<path class="f" d="M0,79 V62 Q12,54 24,60 L30,79Z"/>
      <path d="M0,63 H160"/>
      <path d="M24,60 Q42,62 61,22 Q95,62 131,22 Q146,48 160,56"/>
      <path class="t" d="M72,40 V63 M82,51 V63 M92,56 V63 M102,56 V63 M112,51 V63 M122,40 V63 M48,44 V63 M38,54 V63 M140,40 V63 M150,50 V63"/>
      <path class="f" d="M58,79 V20 H64 V79Z M128,79 V20 H134 V79Z"/>
      <path class="t" d="M58,30 H64 M58,42 H64 M58,54 H64 M128,30 H134 M128,42 H134 M128,54 H134"/>
      ${water(74)}`,
    // 西雅图：雷尼尔山 + 太空针塔
    SEA: `<path class="f" d="M0,79 L38,42 Q44,37 50,42 L98,79Z"/>
      <path class="s" d="M30,50 L38,42 Q44,37 50,42 L58,50 L52,53 L46,48 L40,53Z"/>
      <path d="M116,79 L121,40 M130,79 L125,40 M118,60 H128"/>
      <path class="f" d="M108,37 Q123,30 138,37 L134,41 H112Z"/>
      <path class="f" d="M117,31 L123,26 L129,31Z"/><path d="M123,26 V6"/>`,
    // 达拉斯：重聚塔
    DFW: `${rects([[30, 50, 10], [42, 40, 9], [53, 56, 10], [138, 52, 10], [149, 60, 9]])}
      <path d="M113,79 L116,42 M123,79 L120,42 M118,79 V42"/>
      <circle class="f" cx="118" cy="34" r="10"/>
      <path class="t" d="M108,34 H128 M110,28 H126 M110,40 H126 M118,24 V44 M113,25 Q110,34 113,43 M123,25 Q126,34 123,43"/>`,
    // 芝加哥：威利斯大厦
    CHI: `${rects([[26, 56, 9], [36, 48, 8]])}
      <path class="f" d="M92,79 V44 H100 V79Z M100,79 V30 H108 V79Z M108,79 V18 H116 V79Z M116,79 V26 H124 V79Z"/>
      <path d="M110,18 V4 M114,18 V6"/>
      <path class="f" d="M132,79 L136,30 H146 L150,79Z"/><path class="t" d="M134,54 L148,40 M134,40 L148,54 M133,68 L149,54 M133,54 L149,68"/>
      <path d="M138,30 V20 M144,30 V22"/>
      ${water(76)}`,
    // 纽约：帝国大厦 + 自由女神
    NYC: `<path class="f" d="M22,79 V64 H36 V79Z"/><path class="f" d="M26,64 L28,48 H31 L33,64Z"/>
      <path d="M31,50 L35,37"/><circle class="s" cx="35.5" cy="35" r="1.8"/><path class="t" d="M27,47 L25,44 M29.5,46 V43 M32,47 L34,44"/>
      ${rects([[66, 54, 10], [78, 46, 9], [128, 50, 10], [140, 58, 10]])}
      <path class="f" d="M95,79 V40 H125 V79Z"/><path class="f" d="M99,40 V30 H121 V40Z"/>
      <path class="f" d="M103,30 V22 H117 V30Z"/><path class="f" d="M106,22 V13 H114 V22Z"/>
      <path d="M110,13 V0"/><path class="t" d="M102,44 V76 M110,44 V76 M118,44 V76"/>`,
    // 华盛顿/阿什本：国会大厦
    IAD: `<path class="f" d="M50,79 V62 H150 V79Z"/><path class="t" d="M58,66 V79 M66,66 V79 M74,66 V79 M126,66 V79 M134,66 V79 M142,66 V79"/>
      <path class="f" d="M84,62 V52 H116 V62Z"/><path class="f" d="M88,52 Q100,26 112,52Z"/>
      <path class="f" d="M97,32 H103 V26 H97Z"/><path d="M100,26 V18"/>
      <path class="t" d="M90,58 V62 M95,56 V62 M100,56 V62 M105,56 V62 M110,58 V62"/>`,
    // 迈阿密：棕榈 + 海浪
    MIA: `<circle cx="52" cy="34" r="10"/><path class="t" d="M40,50 H64 M44,54 H60"/>
      <path d="M112,79 Q108,56 116,32"/>
      <path d="M116,32 Q105,28 96,34 M116,32 Q108,21 98,21 M116,32 Q120,21 130,19 M116,32 Q127,27 136,34"/>
      <path d="M0,70 Q20,64 40,70 T80,70 T120,70 T160,70"/>${water(76)}`,
    // 多伦多：CN 塔 + 罗渣士中心
    YYZ: `<path class="f" d="M40,79 Q62,60 84,79Z"/>${rects([[88, 54, 9], [134, 48, 9], [145, 58, 10]])}
      <path class="f" d="M116,79 L119,30 H123 L126,79Z"/><path class="f" d="M112,34 H130 L127,25 H115Z"/>
      <path class="f" d="M118,20 H124 V15 H118Z"/><path d="M121,15 V0"/>
      ${water(77)}`,
    // 温哥华：雪山 + 城市
    YVR: `<path class="f" d="M0,79 L30,46 L46,58 L70,36 L110,79Z"/><path class="s" d="M62,44 L70,36 L78,45 L72,48 L67,45Z M24,53 L30,46 L36,52 L31,54Z"/>
      ${rects([[96, 52, 9], [107, 42, 8], [117, 48, 10], [129, 58, 9], [140, 50, 10]])}${water(77)}`,
    // 法兰克福：天际线 + 美因河铁桥
    FRA: `<path class="f" d="M78,79 V30 L82,22 L86,30 V79Z"/>
      <path class="f" d="M92,79 V18 H102 V79Z"/><path d="M97,18 V4"/>
      ${rects([[106, 36, 9], [117, 28, 8], [127, 44, 10], [139, 52, 9], [62, 50, 10]])}
      <path d="M0,70 Q14,62 28,70 Q42,62 56,70"/><path d="M0,70 H56"/><path class="t" d="M14,66 V70 M42,66 V70"/>
      ${water(76)}`,
    // 阿姆斯特丹：运河房屋
    AMS: `${[[60, 40], [76, 34], [92, 42], [108, 30], [124, 38], [140, 44]].map(([x, y]) => `<path class="f" d="M${x},79 V${y + 6} L${x + 3},${y + 6} V${y + 2} L${x + 8},${y - 4} L${x + 13},${y + 2} V${y + 6} L${x + 16},${y + 6} V79Z"/><path class="t" d="M${x + 4},${y + 12} h3 M${x + 9},${y + 12} h3 M${x + 4},${y + 20} h3 M${x + 9},${y + 20} h3 M${x + 4},${y + 28} h3 M${x + 9},${y + 28} h3"/>`).join('')}
      <path d="M8,72 Q26,60 44,72"/><path d="M0,72 H56"/>${water(77)}`,
    // 伦敦：大本钟 + 伦敦眼
    LON: `<circle cx="46" cy="44" r="26"/><circle class="t" cx="46" cy="44" r="3"/>
      <path class="t" d="M46,18 V70 M20,44 H72 M28,26 L64,62 M64,26 L28,62"/><path d="M46,44 L34,79 M46,44 L58,79"/>
      <path class="f" d="M108,79 V30 H122 V79Z"/><circle class="f" cx="115" cy="37" r="4.5"/>
      <path class="f" d="M106,30 H124 L120,22 H110Z"/><path class="f" d="M110,22 L115,7 L120,22Z"/>
      <path class="t" d="M112,46 V76 M118,46 V76"/>
      <path class="f" d="M124,79 V58 H160 V79Z"/><path class="t" d="M130,58 V54 M138,58 V54 M146,58 V54 M154,58 V54"/>`,
    // 巴黎：埃菲尔铁塔
    PAR: `<path d="M97,79 C108,64 114,44 117,20 M143,79 C132,64 126,44 123,20"/>
      <path class="f" d="M103,62 H137 V58 H103Z"/><path d="M105,79 Q120,64 135,79"/>
      <path class="f" d="M110,44 H130 V41 H110Z"/><path class="f" d="M117,20 H123 L121,9 H119Z"/><path d="M120,9 V1"/>
      <path class="t" d="M106,58 L116,44 M134,58 L124,44 M111,41 L118,24 M129,41 L122,24 M104,72 L114,62 M136,72 L126,62"/>
      ${water(77)}`,
    // 莫斯科：圣瓦西里大教堂
    MOW: `<path class="f" d="M70,79 V58 H150 V79Z"/>
      <path class="f" d="M104,58 V30 H116 V58Z"/><path class="f" d="M102,30 L110,8 L118,30Z"/><path d="M110,8 V2"/>
      ${[[82, 50, 7], [96, 44, 6], [124, 44, 6], [138, 50, 7]].map(([x, y, r]) => `<path class="f" d="M${x - r + 1},58 V${y}"/><path class="f" d="M${x - r},${y} Q${x - r - 2},${y - r} ${x},${y - 2 * r} Q${x + r + 2},${y - r} ${x + r},${y}Z"/><path d="M${x},${y - 2 * r} V${y - 2 * r - 4}"/>`).join('')}
      <path class="t" d="M80,58 V79 M140,58 V79"/>`,
    // 迪拜：哈利法塔
    DXB: `${rects([[60, 56, 10], [72, 48, 8], [134, 52, 10], [146, 60, 9]])}
      <path class="f" d="M108,79 V54 H111 V36 H114 V20 H116 V8 L117,0 L118,8 V20 H120 V36 H123 V54 H126 V79Z"/>
      <path class="f" d="M88,79 V44 Q92,36 96,44 V79Z"/>`,
    // 伊斯坦布尔：清真寺
    IST: `<path class="f" d="M70,79 V60 H150 V79Z"/><path class="f" d="M88,60 Q110,30 132,60Z"/>
      <path class="f" d="M76,60 Q84,50 92,60Z M128,60 Q136,50 144,60Z"/><path d="M110,38 V32"/>
      <path class="f" d="M64,79 V26 H68 V79Z M152,79 V26 H156 V79Z"/><path class="f" d="M64,26 L66,16 L68,26Z M152,26 L154,16 L156,26Z"/>${water(77)}`,
    // 孟买：印度门
    BOM: `<path class="f" d="M86,79 V34 H134 V79Z"/><path class="f" d="M84,34 H136 V28 H84Z"/>
      <path class="f" d="M86,28 V20 Q91,14 96,20 V28 M124,28 V20 Q129,14 134,20 V28"/>
      <path d="M100,79 V54 Q110,40 120,54 V79"/><path class="t" d="M90,40 h4 M126,40 h4"/>${water(77)}`,
    // 杭州：雷峰塔 + 西湖
    HGH: `<path class="f" d="M0,79 Q30,60 62,70 Q80,64 92,72 V79Z"/>
      <path class="f" d="M104,79 V68 H136 V79Z"/>
      ${[0, 1, 2, 3, 4].map((i) => { const y = 68 - i * 9, w = 28 - i * 3.4, x = 120 - w / 2; return `<path class="f" d="M${x - 4},${y} Q${x},${y - 2} ${x + 1},${y - 4} H${x + w - 1} Q${x + w},${y - 2} ${x + w + 4},${y}Z"/><rect class="f" x="${x + 2}" y="${y - 9}" width="${w - 4}" height="5"/>`; }).join('')}
      <path class="f" d="M112,23 L120,12 L128,23Z"/><path d="M120,12 V5"/>
      <path class="t" d="M4,76 q5,-2 10,0 t10,0 M40,77 q5,-2 10,0 t10,0 M142,77 q5,-2 10,0"/>`,
    // 凤凰城：仙人掌 + 平顶山
    PHX: `<circle cx="40" cy="24" r="8"/>
      <path class="f" d="M0,79 V64 Q6,60 12,60 H44 Q50,60 54,66 L58,79Z"/>
      <path class="f" d="M70,79 V52 Q76,48 82,52 L86,58 H104 L108,79Z"/>
      <path class="f" d="M122,79 V34 Q126,29 130,34 V79Z"/>
      <path class="f" d="M122,58 H114 Q110,58 110,54 V42 Q110,38 114,40 V52 H122Z"/>
      <path class="f" d="M130,52 H138 Q142,52 142,48 V36 Q142,32 138,34 V46 H130Z"/>
      <path class="t" d="M126,38 V76 M144,79 h10 M60,79 h8"/>`,
    // 中国（只认出国家时）：长城
    CN: `<path class="f" d="M0,79 L28,52 L48,62 L76,40 L104,60 L126,46 L160,66 V79Z"/>
      <path d="M0,70 L28,52 L48,62 L76,40 L104,60 L126,46 L160,66"/>
      <path class="t" d="M0,73 L28,55 L48,65 L76,43 L104,63 L126,49 L160,69"/>
      <path class="f" d="M70,44 V32 H82 V44Z"/><path class="t" d="M70,32 v-3 h3 v3 M76,32 v-3 h3 v3 M74,44 V38 Q76,35 78,38 V44"/>
      <path class="f" d="M120,50 V40 H132 V50Z"/><path class="t" d="M120,40 v-3 h3 v3 M126,40 v-3 h3 v3"/>
      <path class="t" d="M8,64 v-2 M16,59 v-2 M36,56 v-2 M56,57 v-2 M90,51 v-2 M110,56 v-2 M144,57 v-2"/>`,
    // 美国（只认出国家时）：自由女神
    US: `<path class="f" d="M96,79 V66 H144 V79Z"/><path class="f" d="M104,66 V54 H136 V66Z"/>
      <path class="f" d="M112,54 L114,30 Q120,26 126,30 L128,54Z"/>
      <path class="f" d="M114,30 Q113,22 120,20 Q127,22 126,30Z"/>
      <path class="t" d="M115,21 L111,15 M118,19 V12 M122,19 V12 M125,21 L129,15"/>
      <path d="M126,34 L134,12"/><path class="f" d="M131,12 H137 L136,9 H132Z"/><path class="s" d="M134,9 Q131,5 134,2 Q137,5 134,9Z"/>
      <path class="t" d="M116,40 Q120,44 124,40 M115,48 H125"/>${water(76)}`,
    // 默认：小城天际线 + 飞机
    _: `<path class="f" d="M0,79 Q40,62 80,72 Q120,60 160,70 V79Z"/>
      ${rects([[92, 56, 9], [103, 48, 8], [113, 54, 10], [125, 44, 8], [135, 58, 9]])}
      <path class="t" d="M14,34 h20 M20,30 h8" stroke-dasharray="2 3"/>
      <path class="f" d="M38,32 L58,30 L64,26 L66,26 L64,30 L70,29 L72,31 L64,33 L60,38 L57,38 L59,33 L44,34Z"/>`,
  };
  L.SJC = L.SFO;
  L.MEL = L.SYD;
  L.KHH = L.TPE;
  L.TXG = L.TPE;
  L.PUS = L.SEL;
  L.CCN = L.SEL;
  L.KIX = L.OSA;

  function svg(code) {
    const body = L[code] || L._;
    return `<svg class="lm" viewBox="0 0 160 80" aria-hidden="true">${body}</svg>`;
  }
  return { svg, has: (c) => !!L[c] };
})();
