/* 成就系统：根据各地区服务器数量计算解锁情况。
 * Achievements.evaluate(regions) → [{ id, icon, name, desc, got, hidden, progress:[cur,max] }]
 */
const Achievements = (() => {
  const CONT_NAME = { AS: '亚洲', EU: '欧洲', NA: '北美洲', SA: '南美洲', AF: '非洲', OC: '大洋洲' };
  const CONT_ICON = { AS: '🏯', EU: '🏰', NA: '🗽', SA: '🦙', AF: '🦁', OC: '🦘' };

  const lonOf = (code) => {
    const c = WORLD.countries[code];
    return c ? (c.c[0] / WORLD.w) * 360 - 180 : null;
  };

  /** 所有服务器所在经度之间的最大空档 < 180° ⇒ 任何时刻至少有一台在白天 */
  function sunNeverSets(codes) {
    const lons = codes.map(lonOf).filter((v) => v != null).sort((a, b) => a - b);
    if (lons.length < 3) return false;
    let gap = 360 - (lons[lons.length - 1] - lons[0]);
    for (let i = 1; i < lons.length; i++) gap = Math.max(gap, lons[i] - lons[i - 1]);
    return gap < 180;
  }

  function evaluate(regions) {
    const codes = Object.keys(regions).filter((k) => regions[k].total > 0);
    const n = codes.length;
    const servers = codes.reduce((s, k) => s + regions[k].total, 0);
    const online = codes.reduce((s, k) => s + regions[k].online, 0);
    const conts = new Set(codes.map((c) => WORLD.continent[c]).filter(Boolean));
    const has = (...cs) => cs.every((c) => regions[c] && regions[c].total > 0);
    const south = codes.some((c) => WORLD.countries[c] && WORLD.countries[c].c[1] > WORLD.eq);
    const count = (cs) => cs.filter((c) => has(c)).length;

    const list = [
      { id: 'first', icon: '🌱', name: '初来乍到', desc: '点亮第 1 个地区', progress: [n, 1] },
      { id: 'r5', icon: '🧭', name: '小有规模', desc: '点亮 5 个地区', progress: [n, 5] },
      { id: 'r10', icon: '✈️', name: '环游世界', desc: '点亮 10 个地区', progress: [n, 10] },
      { id: 'r20', icon: '🌍', name: '地球 Online', desc: '点亮 20 个地区', progress: [n, 20] },
      ...Object.keys(CONT_NAME).map((k) => ({
        id: 'c-' + k, icon: CONT_ICON[k], name: '踏足' + CONT_NAME[k], desc: `在${CONT_NAME[k]}拥有一台服务器`, progress: [conts.has(k) ? 1 : 0, 1],
      })),
      { id: 'six', icon: '👑', name: '六洲集齐', desc: '除南极洲外的六大洲全部点亮', progress: [conts.size, 6] },
      { id: 'greater-china', icon: '🥮', name: '两岸三地', desc: '中国、香港、澳门、台湾全部点亮', progress: [count(['CN', 'HK', 'MO', 'TW']), 4] },
      { id: 'south', icon: '🐧', name: '南半球', desc: '在赤道以南拥有一台服务器', progress: [south ? 1 : 0, 1] },
      { id: 'sun', icon: '☀️', name: '日不落', desc: '任何时刻都有服务器处在白天', progress: [sunNeverSets(codes) ? 1 : 0, 1] },
      { id: 'fleet10', icon: '🚢', name: '小型舰队', desc: '拥有 10 台服务器', progress: [servers, 10] },
      { id: 'fleet30', icon: '🛳️', name: '无敌舰队', desc: '拥有 30 台服务器', progress: [servers, 30] },
      { id: 'allup', icon: '💚', name: '全员在线', desc: '所有服务器同时在线', progress: [servers > 0 && online === servers ? 1 : 0, 1] },
      { id: 'pyongyang', icon: '🚀', name: '平壤', desc: '拥有一台朝鲜服务器（全国公网 IP 才一千出头）', hidden: true, progress: [has('KP') ? 1 : 0, 1] },
      { id: 'ice', icon: '🧊', name: '冰与火之地', desc: '拥有一台冰岛服务器', hidden: true, progress: [has('IS') ? 1 : 0, 1] },
    ];
    for (const a of list) {
      a.got = a.progress[0] >= a.progress[1];
      a.progress[0] = Math.min(a.progress[0], a.progress[1]);
    }
    return list;
  }

  function continentStats(regions) {
    const out = {};
    for (const k of Object.keys(CONT_NAME)) out[k] = { name: CONT_NAME[k], icon: CONT_ICON[k], lit: 0, total: 0 };
    for (const code of Object.keys(WORLD.names)) {
      const k = WORLD.continent[code];
      if (!out[k]) continue;
      out[k].total++;
      if (regions[code] && regions[code].total) out[k].lit++;
    }
    return out;
  }

  return { evaluate, continentStats, CONT_NAME };
})();
