/* 城市识别：从节点名称里认出常见机房城市，得到城市代码、时区和经纬度。
 * Places.match(name, regionCode) → { code, city, tz, lat, lon } | null
 * Places.localTime(tz) → { hh, mm, hour, offset }
 * Places.diff(tz) → { min, text }  机器时区相对访客的时差
 */
const Places = (() => {
  // [代码, 中文名, 时区, 纬度, 经度, 国家, ...别名（小写匹配）]
  const CITIES = [
    ['LAX', '洛杉矶', 'America/Los_Angeles', 34.05, -118.24, 'US', '洛杉矶', 'los angeles', 'lax', ' la '],
    ['SJC', '圣何塞', 'America/Los_Angeles', 37.34, -121.89, 'US', '圣何塞', 'san jose', 'sjc', '硅谷', 'silicon valley'],
    ['SFO', '旧金山', 'America/Los_Angeles', 37.77, -122.42, 'US', '旧金山', 'san francisco', 'sfo'],
    ['SEA', '西雅图', 'America/Los_Angeles', 47.61, -122.33, 'US', '西雅图', 'seattle', 'sea'],
    ['PHX', '凤凰城', 'America/Phoenix', 33.45, -112.07, 'US', '凤凰城', 'phoenix', 'phx', '亚利桑那', 'arizona'],
    ['LAS', '拉斯维加斯', 'America/Los_Angeles', 36.17, -115.14, 'US', '拉斯维加斯', 'las vegas', 'las'],
    ['DFW', '达拉斯', 'America/Chicago', 32.78, -96.8, 'US', '达拉斯', 'dallas', 'dfw', '德州', 'texas'],
    ['CHI', '芝加哥', 'America/Chicago', 41.88, -87.63, 'US', '芝加哥', 'chicago', 'chi', 'ord'],
    ['KCX', '堪萨斯城', 'America/Chicago', 39.1, -94.58, 'US', '堪萨斯', 'kansas'],
    ['NYC', '纽约', 'America/New_York', 40.71, -74.01, 'US', '纽约', 'new york', 'nyc', 'ny'],
    ['IAD', '阿什本', 'America/New_York', 39.04, -77.49, 'US', '阿什本', 'ashburn', '弗吉尼亚', 'virginia', 'iad'],
    ['MIA', '迈阿密', 'America/New_York', 25.76, -80.19, 'US', '迈阿密', 'miami', 'mia'],
    ['ATL', '亚特兰大', 'America/New_York', 33.75, -84.39, 'US', '亚特兰大', 'atlanta', 'atl'],
    ['BUF', '布法罗', 'America/New_York', 42.89, -78.88, 'US', '布法罗', 'buffalo'],
    ['YYZ', '多伦多', 'America/Toronto', 43.65, -79.38, 'CA', '多伦多', 'toronto', 'yyz'],
    ['YUL', '蒙特利尔', 'America/Toronto', 45.5, -73.57, 'CA', '蒙特利尔', 'montreal', 'yul', 'bhs'],
    ['YVR', '温哥华', 'America/Vancouver', 49.28, -123.12, 'CA', '温哥华', 'vancouver', 'yvr'],
    ['MEX', '墨西哥城', 'America/Mexico_City', 19.43, -99.13, 'MX', '墨西哥', 'mexico'],
    ['SAO', '圣保罗', 'America/Sao_Paulo', -23.55, -46.63, 'BR', '圣保罗', 'sao paulo', 'são paulo', 'gru'],
    ['SCL', '圣地亚哥', 'America/Santiago', -33.45, -70.67, 'CL', '圣地亚哥', 'santiago', 'scl'],
    ['BUE', '布宜诺斯艾利斯', 'America/Argentina/Buenos_Aires', -34.6, -58.38, 'AR', '布宜诺斯艾利斯', 'buenos aires'],
    ['TYO', '东京', 'Asia/Tokyo', 35.68, 139.69, 'JP', '东京', 'tokyo', 'tyo', 'nrt', 'hnd'],
    ['OSA', '大阪', 'Asia/Tokyo', 34.69, 135.5, 'JP', '大阪', 'osaka', 'osa', 'kix'],
    ['HKG', '香港', 'Asia/Hong_Kong', 22.32, 114.17, 'HK', '香港', 'hong kong', 'hongkong', 'hkg'],
    ['MFM', '澳门', 'Asia/Macau', 22.19, 113.54, 'MO', '澳门', 'macau', 'macao', 'mfm'],
    ['TPE', '台北', 'Asia/Taipei', 25.03, 121.57, 'TW', '台北', 'taipei', 'tpe'],
    ['KHH', '高雄', 'Asia/Taipei', 22.63, 120.3, 'TW', '高雄', 'kaohsiung'],
    ['TXG', '彰化', 'Asia/Taipei', 24.08, 120.54, 'TW', '彰化', 'changhua', '台中', 'taichung'],
    ['SEL', '首尔', 'Asia/Seoul', 37.57, 126.98, 'KR', '首尔', 'seoul', 'sel', 'icn'],
    ['PUS', '釜山', 'Asia/Seoul', 35.18, 129.08, 'KR', '釜山', 'busan'],
    ['CCN', '春川', 'Asia/Seoul', 37.88, 127.73, 'KR', '春川', 'chuncheon'],
    ['SIN', '新加坡', 'Asia/Singapore', 1.35, 103.82, 'SG', '新加坡', 'singapore', 'sin', 'sg'],
    ['KUL', '吉隆坡', 'Asia/Kuala_Lumpur', 3.14, 101.69, 'MY', '吉隆坡', 'kuala lumpur', 'kul'],
    ['BKK', '曼谷', 'Asia/Bangkok', 13.76, 100.5, 'TH', '曼谷', 'bangkok', 'bkk'],
    ['SGN', '胡志明市', 'Asia/Ho_Chi_Minh', 10.82, 106.63, 'VN', '胡志明', 'ho chi minh', 'sgn'],
    ['HAN', '河内', 'Asia/Ho_Chi_Minh', 21.03, 105.85, 'VN', '河内', 'hanoi', 'han'],
    ['MNL', '马尼拉', 'Asia/Manila', 14.6, 120.98, 'PH', '马尼拉', 'manila', 'mnl'],
    ['JKT', '雅加达', 'Asia/Jakarta', -6.21, 106.85, 'ID', '雅加达', 'jakarta', 'cgk'],
    ['BOM', '孟买', 'Asia/Kolkata', 19.08, 72.88, 'IN', '孟买', 'mumbai', 'bom'],
    ['DEL', '新德里', 'Asia/Kolkata', 28.61, 77.21, 'IN', '德里', 'delhi', 'del'],
    ['DXB', '迪拜', 'Asia/Dubai', 25.2, 55.27, 'AE', '迪拜', 'dubai', 'dxb'],
    ['IST', '伊斯坦布尔', 'Europe/Istanbul', 41.01, 28.98, 'TR', '伊斯坦布尔', 'istanbul', 'ist'],
    ['SHA', '上海', 'Asia/Shanghai', 31.23, 121.47, 'CN', '上海', 'shanghai', 'sha'],
    ['BJS', '北京', 'Asia/Shanghai', 39.9, 116.4, 'CN', '北京', 'beijing', 'bjs', 'pek'],
    ['SZX', '深圳', 'Asia/Shanghai', 22.54, 114.06, 'CN', '深圳', 'shenzhen', 'szx'],
    ['CAN', '广州', 'Asia/Shanghai', 23.13, 113.26, 'CN', '广州', 'guangzhou', 'can'],
    ['HGH', '杭州', 'Asia/Shanghai', 30.27, 120.16, 'CN', '杭州', 'hangzhou', 'hgh', '西湖'],
    ['NKG', '南京', 'Asia/Shanghai', 32.06, 118.8, 'CN', '南京', 'nanjing'],
    ['CTU', '成都', 'Asia/Shanghai', 30.57, 104.07, 'CN', '成都', 'chengdu', 'ctu'],
    ['CKG', '重庆', 'Asia/Shanghai', 29.56, 106.55, 'CN', '重庆', 'chongqing'],
    ['WUH', '武汉', 'Asia/Shanghai', 30.59, 114.31, 'CN', '武汉', 'wuhan'],
    ['TAO', '青岛', 'Asia/Shanghai', 36.07, 120.38, 'CN', '青岛', 'qingdao'],
    ['ZHA', '张家口', 'Asia/Shanghai', 40.77, 114.88, 'CN', '张家口', 'zhangjiakou'],
    ['HUH', '呼和浩特', 'Asia/Shanghai', 40.84, 111.75, 'CN', '呼和浩特', 'hohhot'],
    ['SYD', '悉尼', 'Australia/Sydney', -33.87, 151.21, 'AU', '悉尼', 'sydney', 'syd'],
    ['MEL', '墨尔本', 'Australia/Melbourne', -37.81, 144.96, 'AU', '墨尔本', 'melbourne', 'mel'],
    ['AKL', '奥克兰', 'Pacific/Auckland', -36.85, 174.76, 'NZ', '奥克兰', 'auckland', 'akl'],
    ['FRA', '法兰克福', 'Europe/Berlin', 50.11, 8.68, 'DE', '法兰克福', 'frankfurt', 'fra'],
    ['NUE', '纽伦堡', 'Europe/Berlin', 49.45, 11.08, 'DE', '纽伦堡', 'nuremberg', 'nürnberg', 'nbg'],
    ['FAL', '法尔肯施泰因', 'Europe/Berlin', 50.48, 12.37, 'DE', '法尔肯施泰因', 'falkenstein', 'fsn'],
    ['DUS', '杜塞尔多夫', 'Europe/Berlin', 51.23, 6.77, 'DE', '杜塞尔多夫', 'dusseldorf', 'düsseldorf'],
    ['AMS', '阿姆斯特丹', 'Europe/Amsterdam', 52.37, 4.9, 'NL', '阿姆斯特丹', 'amsterdam', 'ams'],
    ['LON', '伦敦', 'Europe/London', 51.51, -0.13, 'GB', '伦敦', 'london', 'lon', 'lhr'],
    ['MAN', '曼彻斯特', 'Europe/London', 53.48, -2.24, 'GB', '曼彻斯特', 'manchester'],
    ['PAR', '巴黎', 'Europe/Paris', 48.86, 2.35, 'FR', '巴黎', 'paris', 'par', 'cdg'],
    ['RBX', '鲁贝', 'Europe/Paris', 50.69, 3.18, 'FR', '鲁贝', 'roubaix', 'rbx'],
    ['GRA', '格拉沃利讷', 'Europe/Paris', 50.99, 2.13, 'FR', 'gravelines', 'gra'],
    ['SBG', '斯特拉斯堡', 'Europe/Paris', 48.57, 7.75, 'FR', '斯特拉斯堡', 'strasbourg', 'sbg'],
    ['MRS', '马赛', 'Europe/Paris', 43.3, 5.37, 'FR', '马赛', 'marseille', 'mrs'],
    ['ZRH', '苏黎世', 'Europe/Zurich', 47.38, 8.54, 'CH', '苏黎世', 'zurich', 'zrh'],
    ['MIL', '米兰', 'Europe/Rome', 45.46, 9.19, 'IT', '米兰', 'milan', 'mil'],
    ['MAD', '马德里', 'Europe/Madrid', 40.42, -3.7, 'ES', '马德里', 'madrid', 'mad'],
    ['WAW', '华沙', 'Europe/Warsaw', 52.23, 21.01, 'PL', '华沙', 'warsaw', 'waw'],
    ['STO', '斯德哥尔摩', 'Europe/Stockholm', 59.33, 18.07, 'SE', '斯德哥尔摩', 'stockholm', 'sto', 'arn'],
    ['HEL', '赫尔辛基', 'Europe/Helsinki', 60.17, 24.94, 'FI', '赫尔辛基', 'helsinki', 'hel'],
    ['OSL', '奥斯陆', 'Europe/Oslo', 59.91, 10.75, 'NO', '奥斯陆', 'oslo', 'osl'],
    ['DUB', '都柏林', 'Europe/Dublin', 53.35, -6.26, 'IE', '都柏林', 'dublin', 'dub'],
    ['MOW', '莫斯科', 'Europe/Moscow', 55.76, 37.62, 'RU', '莫斯科', 'moscow', 'mow'],
    ['KIV', '基希讷乌', 'Europe/Chisinau', 47.01, 28.86, 'MD', '基希讷乌', 'chisinau'],
    ['REK', '雷克雅未克', 'Atlantic/Reykjavik', 64.15, -21.94, 'IS', '雷克雅未克', 'reykjavik'],
    ['JNB', '约翰内斯堡', 'Africa/Johannesburg', -26.2, 28.05, 'ZA', '约翰内斯堡', 'johannesburg', 'jnb'],
    ['CAI', '开罗', 'Africa/Cairo', 30.04, 31.24, 'EG', '开罗', 'cairo', 'cai'],
    ['LOS', '拉各斯', 'Africa/Lagos', 6.52, 3.38, 'NG', '拉各斯', 'lagos'],
    ['NBO', '内罗毕', 'Africa/Nairobi', -1.29, 36.82, 'KE', '内罗毕', 'nairobi'],
    ['FNJ', '平壤', 'Asia/Pyongyang', 39.04, 125.76, 'KP', '平壤', 'pyongyang'],
  ].map(([code, city, tz, lat, lon, cc, ...alias]) => ({ code, city, tz, lat, lon, cc, alias }));

  // 认不出城市时，按国家给一个默认时区（多时区国家取机房最集中的那个）
  const COUNTRY_TZ = {
    CN: 'Asia/Shanghai', HK: 'Asia/Hong_Kong', MO: 'Asia/Macau', TW: 'Asia/Taipei', JP: 'Asia/Tokyo', KR: 'Asia/Seoul',
    KP: 'Asia/Pyongyang', SG: 'Asia/Singapore', MY: 'Asia/Kuala_Lumpur', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh',
    PH: 'Asia/Manila', ID: 'Asia/Jakarta', IN: 'Asia/Kolkata', AE: 'Asia/Dubai', SA: 'Asia/Riyadh', IL: 'Asia/Jerusalem',
    TR: 'Europe/Istanbul', KZ: 'Asia/Almaty', MN: 'Asia/Ulaanbaatar', US: 'America/Los_Angeles', CA: 'America/Toronto',
    MX: 'America/Mexico_City', BR: 'America/Sao_Paulo', AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago',
    CO: 'America/Bogota', PE: 'America/Lima', GB: 'Europe/London', IE: 'Europe/Dublin', FR: 'Europe/Paris', DE: 'Europe/Berlin',
    NL: 'Europe/Amsterdam', BE: 'Europe/Brussels', LU: 'Europe/Luxembourg', CH: 'Europe/Zurich', AT: 'Europe/Vienna',
    IT: 'Europe/Rome', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', PL: 'Europe/Warsaw', CZ: 'Europe/Prague', SE: 'Europe/Stockholm',
    NO: 'Europe/Oslo', FI: 'Europe/Helsinki', DK: 'Europe/Copenhagen', IS: 'Atlantic/Reykjavik', RU: 'Europe/Moscow',
    UA: 'Europe/Kyiv', RO: 'Europe/Bucharest', BG: 'Europe/Sofia', GR: 'Europe/Athens', HU: 'Europe/Budapest', MD: 'Europe/Chisinau',
    LV: 'Europe/Riga', LT: 'Europe/Vilnius', EE: 'Europe/Tallinn', RS: 'Europe/Belgrade', AU: 'Australia/Sydney',
    NZ: 'Pacific/Auckland', ZA: 'Africa/Johannesburg', EG: 'Africa/Cairo', NG: 'Africa/Lagos', KE: 'Africa/Nairobi',
    MA: 'Africa/Casablanca',
  };

  // 只认出国家时，用该国的代表地标
  const COUNTRY_LANDMARK = { FR: 'PAR', JP: 'TYO', DE: 'FRA', CA: 'YYZ', KR: 'SEL', CN: 'CN', HK: 'HKG', MO: 'MFM', TW: 'TPE', SG: 'SIN',
    GB: 'LON', NL: 'AMS', AU: 'SYD', RU: 'MOW', AE: 'DXB', TR: 'IST', IN: 'BOM', US: 'US' };

  function match(name, cc) {
    const s = ` ${String(name || '').toLowerCase()} `;
    let best = null;
    for (const c of CITIES) {
      if (cc && c.cc !== cc) continue;
      for (const a of c.alias) {
        const hit = a.length <= 3 && /^[a-z ]+$/.test(a)
          ? new RegExp(`(^|[^a-z])${a.trim()}([^a-z]|$)`).test(s)
          : s.includes(a);
        if (hit && (!best || a.length > best.len)) best = { c, len: a.length };
      }
    }
    if (best) return best.c;
    if (cc && COUNTRY_TZ[cc]) {
      const lm = COUNTRY_LANDMARK[cc];
      const ref = lm && CITIES.find((c) => c.code === lm);
      return { code: cc, city: null, tz: COUNTRY_TZ[cc], cc, landmark: lm || null, lat: ref ? ref.lat : null, lon: ref ? ref.lon : null };
    }
    return null;
  }

  const fmts = {};
  function localTime(tz, now = new Date()) {
    try {
      const f = (fmts[tz] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'shortOffset' }));
      const parts = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
      const off = (parts.timeZoneName || '').replace('GMT', 'UTC') || 'UTC';
      return { hh: parts.hour, mm: parts.minute, hour: +parts.hour + parts.minute / 60, offset: off === 'UTC' ? 'UTC+0' : off };
    } catch (e) {
      return null;
    }
  }

  /** 某时区此刻相对 UTC 的分钟数（含夏令时） */
  function offsetMin(tz, now = new Date()) {
    try {
      const f = (fmts['o' + tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
      const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, +x.value]));
      const t = Math.floor(now.getTime() / 60000) * 60000;
      return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t) / 60000);
    } catch (e) {
      return null;
    }
  }

  /**
   * 时差：机器所在时区 − 访客浏览器时区
   * → { min, text }  text 如「同时区」「快 1 小时」「慢 15 小时」「快 2 小时 30 分」
   */
  function diff(tz, now = new Date()) {
    const o = offsetMin(tz, now);
    if (o == null) return null;
    const min = o + now.getTimezoneOffset();
    if (!min) return { min, text: '同时区' };
    const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60;
    return { min, text: `${min > 0 ? '快' : '慢'} ${h ? h + ' 小时' : ''}${h && m ? ' ' : ''}${m ? m + ' 分' : ''}` };
  }

  /** 昼夜：dawn 5-7 / day 7-17 / dusk 17-19 / night */
  function phase(hour) {
    if (hour >= 7 && hour < 17) return 'day';
    if (hour >= 5 && hour < 7) return 'dawn';
    if (hour >= 17 && hour < 19) return 'dusk';
    return 'night';
  }

  function byCode(code) {
    const c = String(code || '').trim().toUpperCase();
    return CITIES.find((x) => x.code === c) || null;
  }

  /** 访客所在地：按浏览器时区找一个代表城市（Asia/Shanghai → 上海） */
  function origin() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return CITIES.find((c) => c.tz === tz) || null;
    } catch (e) {
      return null;
    }
  }

  /** 后台「手动指定城市」：每行一条，「节点名称 = 城市代码」，例如「VPS-1 = LAX」 */
  function parseOverrides(text) {
    const map = {};
    for (const line of String(text || '').split(/\r?\n/)) {
      const m = line.split(/[=＝:：]/);
      if (m.length < 2) continue;
      const name = m[0].trim(), code = m.slice(1).join('').trim().toUpperCase();
      if (name && byCode(code)) map[name] = code;
    }
    return map;
  }

  return { match, localTime, diff, phase, byCode, origin, parseOverrides, CITIES };
})();
