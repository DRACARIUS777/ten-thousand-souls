// Progression engine: resources, buildings, goals, idle income, prestige. All state lives in S.g, all time is real.
// Conventions: canBuild / canGenesis / sendExped answer '' when fine, else the reason; claim* answer the reward or null.
const Meta = (() => {
  const D = () => globalThis.MetaData, C = () => globalThis.Champs;
  const world = () => globalThis.Sim;
  let attached = null;
  const St = () => { const s = world()?.S; return s?.g ? s : attached; };
  const g = () => St().g;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = v => Number.isFinite(v) ? v : 0;
  const listeners = [];
  const MIN = 60000, HOUR = 3600000, REST = 1; // REST: morale a resting champion regains per minute before Champs applies moraleRest

  // ---- dates ----
  const pad = n => String(n).padStart(2, '0');
  const dayKey = now => { const d = new Date(now); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function weekKey(now) { // ISO week of the local date
    const d = new Date(now), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    return t.getUTCFullYear() + '-W' + pad(Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7));
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 0; }

  // ---- state ----
  function fresh(now) {
    const b = globalThis.Balance;
    return { v: 1, born: now, seen: now, res: { ...b.start }, align: 0, belief: Array(24).fill(b.startBelief), laws: [], breach: { left: b.breachMinutes * MIN, count: 0 },
      champs: {}, order: [], staff: {}, nextId: 1, dead: [], party: [], formation: {}, gear: {}, nextGear: 1, floor: { best: 0, stars: {}, tries: {}, fails: {} },
      build: { circle: 1, barracks: 1, houses: 1, kitchen: 1, storehouse: 1, yard: 1, infirmary: 1, forge: 0, tavern: 0, library: 0, memorial: 1, altar: 1 },
      pity: { three: 0, four: 0 }, calls: 0, exped: [], nextExped: 1,
      quests: { main: 0, daily: { day: '', list: [], chest: false }, ach: {}, gifts: { last: '', n: 0 } },
      titan: { week: '', best: 0, tries: 0, claimed: [] }, letters: [], story: { flags: {}, seen: {} }, codex: { enemies: {}, legends: {}, places: {} },
      perks: {}, relics: [], genesis: 0, ascended: [],
      stats: { floors: 0, kills: 0, deaths: 0, saved: 0, calls: 0, offered: 0, released: 0, damage: 0, playMs: 0 },
      tick: now, acc: 0, set: { sfx: 0.7, music: 0.4, shake: true, speed: 1, auto: false } };
  }
  function fill(have, want) { // add whatever an older save lacks without touching what it has
    for (const k in want) {
      if (have[k] === undefined || have[k] === null) have[k] = want[k];
      else if (want[k] && typeof want[k] === 'object' && !Array.isArray(want[k])) fill(have[k], want[k]);
    }
  }
  function attach(S, now) { if (!S.g) S.g = fresh(now); else fill(S.g, fresh(now)); for (const key in S.roster || {}) S.g.codex.legends[key] = 1; // owned before anything was counting
    attached = S; if (world()?.S === S) C()?.syncLegends?.(now); return S.g; }

  // ---- resources ----
  const held = k => k === 'dust' ? num(St().dust) : num(g().res[k]);
  const can = cost => Object.entries(cost || {}).every(([k, v]) => held(k) >= v);
  function add(k, v) { if (k === 'dust') St().dust = num(St().dust) + v; else g().res[k] = num(g().res[k]) + v; }
  function pay(cost) { if (!can(cost)) return false; for (const [k, v] of Object.entries(cost || {})) if (v > 0) add(k, -v); return true; }
  function gain(res) { for (const [k, v] of Object.entries(res || {})) if (Number.isFinite(v) && v > 0) add(k, v); return res; }

  // ---- effects ----
  function alignTier() {
    const a = g().align, list = D().ALIGN[a < 0 ? 'dread' : 'grace'];
    return list.filter(t => Math.abs(a) >= t.at).pop() || D().ALIGN.neutral;
  }
  function sources() {
    const G = g(), out = [alignTier().fx];
    for (const k in D().BUILDINGS) if (G.build[k] > 0) out.push(D().BUILDINGS[k].fx(G.build[k]));
    for (const p of D().POSTS) { const c = G.champs[G.staff[p.id]]; if (c && G.build[p.at] > 0) out.push({ [p.fx]: postPower(c, p) }); }
    for (const id of G.laws) { const l = D().LAWS.find(q => q.id === id); if (l) out.push(l.fx); }
    for (const p of D().PERKS) { const n = G.perks[p.id] || 0; if (n) out.push(Object.fromEntries(Object.entries(p.fx).map(([k, v]) => [k, v * n]))); }
    for (const r of G.relics) if (r && r.fx) out.push(r.fx); // relics may be plain ids (no effect) or {fx}
    return out;
  }
  function effect(name) {
    const mul = D().EFFECTS[name]?.kind === 'mul';
    let v = mul ? 1 : 0;
    for (const fx of sources()) if (fx[name]) v = mul ? v * (1 + fx[name]) : v + fx[name];
    if (name === 'woundTime') return Math.max(0.25, v);
    if (name === 'forgeMax') return Math.min(15, v);
    if (name === 'callDiscount') return clamp(v, -0.5, 0.5);
    if (name === 'yardXp' || name === 'rosterCap') return Math.max(0, Math.round(v));
    return v;
  }

  // ---- the secret heart: -1 cruel .. 1 kind, worked out from what was done, never stored or shown ----
  function heart(lost) {
    const H = D().HEART, G = g(), sum = o => Object.keys(o).reduce((s, k) => s + num(G.stats[k]) * o[k], 0), dark = sum(H.cruel) - sum(H.atone);
    return dark > 0 ? -Math.min(1, dark / H.full) : H.kind.reduce((s, d) => s + (d.held(G, lost) ? d.w : 0), 0);
  }
  // both answer a factor, 1 when nothing happens; roll gives 0..1
  function fortune(n, lost, roll) { // a kind god is sometimes paid more
    const H = D().HEART, h = g() && n >= H.from ? heart(lost) : 0;
    return h > 0 && roll() < H.gift(h) ? H.giftSize(roll()) : 1;
  }
  function grudge(n, roll) { // a cruel one sometimes meets a stronger boss
    const H = D().HEART, h = g() && n >= H.from ? heart() : 0;
    return h < 0 && roll() < H.foe(-h) ? H.foeSize(roll()) : 1;
  }

  // ---- staff: a champion on a post stays off the Stair and works in the Sanctum instead ----
  const postOf = id => D().POSTS.find(p => p.id === id);
  // posts somebody is good at: their old job on Earth, and one talent they were born with
  const suits = c => D().POSTS.filter((p, i) => p.jobs.includes(c.from?.job) || i === c.seed % D().POSTS.length).map(p => p.id);
  const postPower = (c, p) => p.v * (1 + 0.2 * (c.star - 1)) * (suits(c).includes(p.id) ? 1.5 : 1);
  const postHeld = id => D().POSTS.find(p => g().staff[p.id] === id) || null;
  const posts = () => D().POSTS.map(p => { const c = g().champs[g().staff[p.id]]; return { ...p, open: g().build[p.at] > 0, who: c || null, text: c ? p.say(postPower(c, p)) : '' }; });
  function appoint(post, id) { // id null leaves the post empty; whoever held it is free again
    const G = g(), p = postOf(post), c = id == null ? null : G.champs[id];
    if (!p) return 'There is no such post.';
    if (id != null) {
      if (!c) return 'Nobody there.';
      if (!(G.build[p.at] > 0)) return `Build the ${D().BUILDINGS[p.at].name} first.`;
      if (c.kind !== 'soul') return 'Legends do not do chores.';
      if (c.busy === 'exped') return 'Away on an errand.';
      if (c.busy === 'bed') return 'In the infirmary until they are well.';
      if (c.busy === 'visit') return 'At home for a while.';
      if (C()?.descending?.(id)) return 'In the Undercroft until the descent is over.';
    }
    const was = G.champs[G.staff[post]]; if (was) was.busy = null;
    delete G.staff[post];
    if (c) {
      const old = postHeld(c.id); if (old) delete G.staff[old.id];
      G.staff[post] = c.id; c.busy = 'post'; G.party = G.party.filter(x => x !== c.id);
    }
    return '';
  }

  // ---- belief, alignment, faith ----
  const avgBelief = () => g().belief.reduce((n, b) => n + b, 0) / g().belief.length;
  function belief(city, d) { // the hourly cap on miracles is applied by the caller (Sim), which knows what a miracle is
    const B = g().belief; if (!(city >= 0 && city < B.length) || !Number.isFinite(d)) return 0;
    const was = B[city]; B[city] = clamp(was + d, 0, 100); return B[city] - was;
  }
  function align(d) { if (Number.isFinite(d)) g().align = clamp(g().align + d, -100, 100); return g().align; }
  const faithRate = () => globalThis.Balance.faithRate(avgBelief()) * effect('faithMul');

  // ---- idle time ----
  const resting = now => Object.values(g().champs).filter(c => c.busy !== 'exped' && !(c.away > now) && !(c.wound > now));
  function rest(minutes, now, share, battle) { // yard XP and morale in whole minutes only, so nothing is lost to rounding
    const Ch = C(); if (!Ch || minutes <= 0) return [];
    if (!battle) globalThis.Feel?.tick(now);
    const xp = Math.round(effect('yardXp') * minutes * share); // Champs applies xpMul and moraleRest itself
    return resting(now).map(c => {
      const n = c.busy ? 0 : xp, alone = !c.busy && !(battle && g().party.includes(c.id)) && !!Ch.trainAlone?.(c.id, minutes * share);
      if (n > 0) Ch.giveXp?.(c.id, n);
      Ch.morale?.(c.id, REST * minutes); return { id: c.id, n, alone };
    }).filter(x => x.n > 0 || x.alone);
  }
  // ---- breaches: counted in real open play, never during a floor ----
  function breachCity() { // the louder a city believes, the likelier the rift opens over it
    const w = g().belief.map(b => 20 + b * b / 20);
    let x = world().rand() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < w.length - 1 && (x -= w[i]) >= 0) i++;
    return i;
  }
  function breachClock(minutes) {
    const G = g(), b = G.breach;
    if (G.floor.best < 5 || G.quests.main < 10 || !world()?.breach) return;
    b.left -= minutes * MIN;
    if (b.left > MIN) return;
    if (b.city == null) { b.city = breachCity(); b.left = Math.max(b.left, 0); emit('breachSoon', { city: b.city, ms: b.left }); }
    if (b.left > 0) return;
    const opened = world().breach(b.city);
    // a city already fighting cannot take a second rift: warn again elsewhere in a minute
    b.left = opened ? Math.max(5, globalThis.Balance.breachMinutes + effect('breachDelay')) * MIN : MIN;
    if (opened) b.count++;
    b.city = null;
  }
  function tick(now, minutes, opts) {
    const G = g(), m = clamp(num(minutes), 0, 10);
    G.tick = now; G.seen = Math.max(G.seen, now);
    add('faith', faithRate() * m); G.stats.playMs += m * MIN;
    G.acc += m;
    if (G.acc >= 1) { const whole = Math.floor(G.acc); G.acc -= whole; rest(whole, now, 1, opts?.battle); }
    roll(now);
    if (!opts?.battle) breachClock(m);
  }
  function offline(now) {
    const G = g(), ms = Math.max(0, now - G.seen), used = Math.min(ms, (8 + effect('offlineHours')) * HOUR), minutes = used / MIN;
    // shortcut: a clock that was once set far ahead pays nothing until real time catches up; nothing is ever taken
    G.seen = Math.max(G.seen, now); G.tick = now;
    const share = globalThis.Balance.offlineShare, faith = Math.floor(faithRate() * minutes * share);
    add('faith', faith);
    const xp = rest(Math.floor(minutes), now, share);
    const exped = G.exped.map((e, i) => ({ i, kind: e.kind, name: kindOf(e.kind)?.name, end: e.end })).filter(e => e.end <= now);
    roll(now);
    // champions and expeditions are reported by their own fields; news holds what has no field
    const news = ms > used ? ['The altar filled up after ' + Math.round(used / HOUR) + ' hours. A bigger one holds more.'] : [];
    return { ms, faith, xp, exped, news };
  }

  // ---- buildings ----
  const buildCost = k => { const l = g().build[k] || 0; return l >= 10 ? null : globalThis.Balance.building(k, l); };
  function canBuild(k) {
    if (!D().BUILDINGS[k]) return 'No such building.';
    const cost = buildCost(k); if (!cost) return 'Already as grand as it gets.';
    if (can(cost)) return '';
    return 'Needs ' + Object.entries(cost).filter(([r, v]) => held(r) < v).map(([r, v]) => Math.ceil(v - held(r)) + ' more ' + r).join(' and ') + '.';
  }
  function build(k) {
    if (canBuild(k)) return false;
    pay(buildCost(k)); const lvl = g().build[k] = (g().build[k] || 0) + 1; emit('build', { k, lvl }); return true;
  }

  // ---- measures shared by quests and achievements ----
  const champList = () => Object.values(g().champs);
  function measure(key) {
    const G = g(), [a, b] = key.split(':'), top = (list, f) => list.reduce((n, x) => Math.max(n, num(f(x))), 0);
    switch (a) {
      case 'stat': return num(G.stats[b]);
      case 'build': return num(G.build[b]);
      case 'best': return G.floor.best;
      case 'champs': return champList().length;
      case 'topLvl': return Math.max(num(G.stats.topLvl), top(champList(), c => c.lvl));
      case 'topStar': return Math.max(num(G.stats.topStar), top(champList(), c => c.star));
      case 'topBond': return top(champList(), c => top(Object.values(c.bonds || {}), x => x));
      case 'worn': return champList().filter(c => Object.values(c.gear || {}).some(Boolean)).length;
      case 'stars': return Object.values(G.floor.stars).reduce((n, s) => n + s, 0);
      case 'maxTries': return top(Object.values(G.floor.tries), x => x);
      case 'maxBuild': return top(Object.values(G.build), x => x);
      case 'buildSum': return Object.values(G.build).reduce((n, l) => n + l, 0);
      case 'belief': return Math.floor(avgBelief());
      case 'grace': return Math.max(0, G.align);
      case 'dread': return Math.max(0, -G.align);
      case 'faith': case 'sigil': return Math.floor(G.res[a]);
      case 'codexEnemies': return Object.keys(G.codex.enemies).length;
      case 'codexLegends': return Object.keys(G.codex.legends).length;
      case 'codexPlaces': return Object.keys(G.codex.places).length;
      case 'genesis': return G.genesis;
      case 'read': return G.letters.filter(l => l.read || l.chosen != null).length; // the letter event fires on arrival
      case 'days': return G.quests.gifts.n;
      case 'mixed': return (G.stats.ev_festival ? 1 : 0) + (G.stats.ev_meteor ? 1 : 0);
      default: return 0;
    }
  }

  // ---- main quests ----
  function mainStep(i) {
    const M = D().MAIN; if (i < M.length) return M[i];
    const k = i - M.length + 1, n = 100 + 10 * k;
    return { id: 'beyond' + k, title: 'Beyond the Landing', text: 'Clear floor ' + n + '. There is always another step.', stat: 'best', need: n, go: 'stair', reward: { faith: 5000 + 1000 * k, essence: 2500, ore: 600, sigil: 2 } };
  }
  function nextGoal() {
    const i = g().quests.main, q = mainStep(i);
    const have = measure(q.stat);
    return { id: q.id, step: i + 1, title: q.title, text: q.text, have: Math.min(have, q.need), need: q.need, done: have >= q.need, reward: { ...q.reward }, go: q.go };
  }
  function claimMain() { const q = nextGoal(); if (!q.done) return null; g().quests.main++; gain(q.reward); return q.reward; }

  // ---- daily decrees ----
  const tmpl = id => D().DAILY.find(q => q.id === id);
  function eligible(q) {
    const G = g(), list = champList(), n = list.length, spare = n - globalThis.Balance.partyMax(G.floor.best), free = 12 + effect('rosterCap') - n;
    switch (q.when) {
      case 'early': return G.floor.best < 90;
      case 'deep': return G.floor.best >= 8;
      case 'room': return free >= (q.need(G.floor.best) || 1);
      case 'levels': return list.some(c => c.lvl < c.star * 10);
      case 'promotable': return !!C()?.canPromote && list.some(c => C().canPromote(c.id) === '');
      case 'spare': return spare >= 1;
      case 'spare2': return spare >= 2 && maxExped() >= 2;
      case 'forge': return G.build.forge > 0 && Object.values(G.gear).some(x => x.lvl < effect('forgeMax'));
      case 'buildable': return Object.keys(D().BUILDINGS).some(k => { const c = buildCost(k); return c && G.res.ore >= c.ore && G.res.faith + 60 * faithRate() >= c.faith; }); // within an hour's reach
      case 'titan': return G.floor.best >= 5;
      case 'crowded': return n >= 12;
      default: return true;
    }
  }
  function roll(now) { // moves forward only; whatever was earned and not collected is paid on the way
    const G = g(), d = G.quests.daily, day = dayKey(now), week = weekKey(now);
    if (day > d.day) {
      d.list.forEach((q, i) => { if (q.done && !q.claimed) gain(D().decreeReward(G.floor.best, i)); });
      if (d.list.length && d.list.every(q => q.done) && !d.chest) gain(D().chestReward(G.floor.best));
      const pool = D().DAILY.filter(eligible).sort((a, b) => hash(day + a.id) - hash(day + b.id)), pick = [];
      // three different kinds of task, so one action cannot finish the lot
      for (const q of pool) if (pick.length < 3 && !pick.some(p => tmpl(p.id).ev === q.ev)) pick.push(q);
      G.quests.daily = { day, chest: false, list: pick.map(q => ({ id: q.id, have: 0, need: q.need(G.floor.best), done: false, claimed: false })) };
    }
    if (week > G.titan.week) {
      D().TITAN_TIERS.forEach((tier, i) => { if (G.titan.best >= tier.score && !G.titan.claimed.includes(i)) gain(tier.reward); });
      G.titan = { week, best: 0, tries: 0, claimed: [] };
    }
  }
  function daily(now) {
    roll(now); const G = g(), d = G.quests.daily;
    return { day: d.day, chest: d.chest, chestReady: !d.chest && d.list.length > 0 && d.list.every(q => q.done), chestReward: D().chestReward(G.floor.best),
      list: d.list.map((q, i) => ({ ...q, title: tmpl(q.id)?.title, text: tmpl(q.id)?.text, go: tmpl(q.id)?.go, reward: D().decreeReward(G.floor.best, i) })) };
  }
  function claimDaily(i) {
    const G = g(), q = G.quests.daily.list[i]; if (!q || !q.done || q.claimed) return null;
    q.claimed = true; bump('decrees'); const r = D().decreeReward(G.floor.best, i); gain(r); sweep(); return r;
  }
  function claimChest() {
    const G = g(), d = G.quests.daily; if (d.chest || !d.list.length || !d.list.every(q => q.done)) return null;
    d.chest = true; bump('chests'); const r = D().chestReward(G.floor.best); gain(r); sweep(); return r;
  }
  function progress(ev, n) {
    for (const q of g().quests.daily.list) if (!q.done && tmpl(q.id)?.ev === ev) { q.have = Math.min(q.need, q.have + n); q.done = q.have >= q.need; }
  }

  // ---- achievements ----
  function sweep() { // `have` only ever rises, so a new world cannot take progress back
    const got = g().quests.ach;
    for (const a of D().ACH) {
      const v = Math.min(a.need, measure(a.stat));
      if (v > (got[a.id]?.have || 0)) (got[a.id] ||= { have: 0, claimed: false }).have = v;
    }
  }
  function achievements() {
    sweep(); const got = g().quests.ach;
    return D().ACH.map(a => {
      const have = got[a.id]?.have || 0, done = have >= a.need, hide = a.secret && !done;
      return { id: a.id, group: a.group, title: hide ? '???' : a.title, text: hide ? 'A secret.' : a.text, have, need: a.need, done, claimed: !!got[a.id]?.claimed, secret: a.secret, reward: { ...a.reward } };
    });
  }
  function claimAch(id) {
    sweep(); const a = D().ACH.find(q => q.id === id), s = g().quests.ach[id];
    if (!a || !s || s.claimed || s.have < a.need) return null;
    s.claimed = true; gain(a.reward); return a.reward;
  }

  // ---- events ----
  function bump(k, n = 1) { g().stats[k] = num(g().stats[k]) + n; }
  const peak = (k, v) => { g().stats[k] = Math.max(num(g().stats[k]), num(v)); };
  const kindAct = act => { const p = globalThis.Balance.miracle[act]; if (p > 0) align(p / 50); }; // Sim already pushes cruel acts towards Dread
  const ON = {
    call(d) { const ids = d.ids || []; bump('calls', ids.length); progress('call', ids.length); for (const id of ids) peak('topStar', g().champs[id]?.star); },
    levelup(d) { bump('levelups'); peak('topLvl', d.lvl); progress('levelup', 1); },
    promote(d) { bump('promotes'); peak('topStar', d.star); progress('promote', 1); },
    death() { bump('deaths'); },
    saved() { bump('saved'); progress('saved', 1); },
    floor(d) {
      const G = g();
      if (!d.win) { bump('losses'); return; }
      progress('win', 1); if (d.first) { bump('floors'); progress('first', 1); G.breach.left += 3 * MIN; G.belief = G.belief.map(b => Math.min(100, b + 0.3)); } // the climb is seen from the ground
      if (d.stars >= 3) { bump('perfect'); progress('perfect', 1); }
      const h = new Date(G.tick).getHours(); if (h >= 2 && h < 4) bump('owl');
      G.codex.places[Math.floor((d.n - 1) % 100 / 10) + 1] = 1;
    },
    kill(d) { const n = d.n || 1; bump('kills', n); progress('kill', n); const e = g().codex.enemies; e[d.enemy] = num(e[d.enemy]) + n; },
    offer(d) { bump('offered', d.n || 1); },
    release(d) { if (d.unwilling) return bump('unwilling'); bump('released'); progress('release', 1); }, // no reward for sending back somebody who begged to stay
    gear(d) { bump('gear'); peak('topRar', d.rar); progress('gear', 1); },
    forge() { bump('forges'); progress('forge', 1); },
    build() { bump('builds'); progress('build', 1); },
    exped() { bump('expeds'); progress('exped', 1); },
    legend(d) { g().codex.legends[d.key] = 1; },
    miracle(d) { bump('miracles'); if (d.act === 'smite') bump('smites'); kindAct(d.act); progress('miracle', 1); },
    event(d) { bump('ev_' + d.kind); kindAct(d.kind); progress('event', 1); },
    breach(d) { bump('breaches'); if (d.win) bump('breachWins'); },
    letter() { bump('letters'); },
    bond() { bump('bonds'); },
    titan(d) { bump('titans'); bump('damage', num(d.score)); progress('titan', 1); },
    law() { bump('laws'); },
  };
  function emit(type, data = {}) {
    if (!St()?.g) return;
    ON[type]?.(data); sweep();
    for (const f of [...listeners]) f(type, data);
  }

  // ---- expeditions ----
  const kindOf = id => D().EXPEDS.find(k => k.id === id);
  const maxExped = () => Math.min(3, 1 + Math.floor(g().floor.best / 15));
  const expedKinds = () => D().EXPEDS.map(k => ({ ...k, unlocked: g().floor.best >= k.floor, slots: maxExped() - g().exped.length }));
  function sendExped(kind, ids, now) {
    const G = g(), k = kindOf(kind), list = [...new Set(ids || [])];
    if (!k || G.floor.best < k.floor) return 'That road is not open yet.';
    if (G.exped.length >= maxExped()) return 'No more expeditions until one comes home.';
    if (list.length < 1 || list.length > 3) return 'Send one to three champions.';
    for (const id of list) { const c = G.champs[id]; if (!c || c.busy || c.sick || c.away > now || c.wound > now || C()?.descending?.(id)) return (c?.name || 'Someone') + ' cannot go just now.'; }
    for (const id of list) G.champs[id].busy = 'exped';
    G.party = G.party.filter(id => !list.some(x => String(x) === String(id)));
    G.exped.push({ id: G.nextExped++, kind, champs: list, start: now, end: now + k.hours * HOUR });
    emit('exped', { kind }); return '';
  }
  function claimExped(i, now) {
    const G = g(), e = G.exped[i]; if (!e || now < e.end) return null;
    G.exped.splice(i, 1);
    const k = kindOf(e.kind), crew = e.champs.map(id => G.champs[id]).filter(Boolean);
    for (const c of crew) c.busy = null;
    if (!k) return { name: e.kind, reward: {}, story: 'They came home.', champs: e.champs };
    const fits = crew.filter(c => k.classes.includes(c.cls) || (c.traits || []).some(t => k.traits.includes(t))).length;
    // longer trips pay less per hour than short ones, so checking in often is rewarded but never required
    const scale = Math.pow(k.hours, 0.8) * (0.6 + 0.2 * crew.length) * (1 + 0.2 * fits) * effect('expedMul'), b = G.floor.best;
    const base = { faith: 45 + 5 * b, essence: 20 + 4 * b, ore: 10 + 2 * b };
    const reward = {};
    for (const r in k.pay) reward[r] = r === 'sigil' ? k.pay[r] : Math.round(base[r] * k.pay[r] * scale * (r === 'essence' ? effect('essenceMul') : r === 'ore' ? effect('oreMul') : 1));
    gain(reward);
    const xp = Math.round((30 + 6 * b) * k.hours);
    for (const c of crew) { C()?.giveXp?.(c.id, xp); C()?.morale?.(c.id, k.id === 'family' ? 30 : 6); }
    const seed = hash(e.id + ':' + e.start), who = crew.length ? crew[seed % crew.length].name.split(' ')[0] : 'Somebody';
    const story = k.stories[(seed >>> 8) % k.stories.length].replace(/\{name\}/g, who);
    let gear = null;
    if (k.hours >= 8 && (seed % 100) < 40 * effect('gearLuck')) {
      const rar = (seed >>> 16) % 3 ? 1 : 2;
      gear = C()?.makeGear?.(['weapon', 'armor', 'charm'][(seed >>> 4) % 3], rar, Math.max(1, b)) ?? null;

    }
    bump('claims'); progress('claim', 1); sweep();
    return { name: k.name, reward, story, champs: e.champs, xp, gear };
  }

  // ---- welcome gifts ----
  function gift(now) {
    const s = g().quests.gifts, L = D().GIFTS, i = s.n % L.length;
    return { n: s.n, i, total: L.length, available: dayKey(now) > s.last, name: L[i].name, reward: { ...L[i].reward }, next: L[(i + 1) % L.length] };
  }
  function claimGift(now) {
    const q = gift(now); if (!q.available) return null;
    const s = g().quests.gifts; s.last = dayKey(now); s.n++; gain(q.reward); sweep(); return q.reward;
  }

  // ---- Titan ----
  function titan(now) {
    roll(now); const t = g().titan;
    return { week: t.week, name: D().TITANS[hash(t.week) % D().TITANS.length], best: t.best, tries: t.tries, claimed: t.claimed,
      tiers: D().TITAN_TIERS.map((q, i) => ({ ...q, i, reached: t.best >= q.score, claimed: t.claimed.includes(i) })) };
  }
  function titanScore(score, now) {
    roll(now); const t = g().titan, s = Math.max(0, num(score));
    t.tries++; t.best = Math.max(t.best, s); emit('titan', { score: s }); return t.best;
  }
  function claimTitan(i) {
    const t = g().titan, q = D().TITAN_TIERS[i]; if (!q || t.best < q.score || t.claimed.includes(i)) return null;
    t.claimed.push(i); gain(q.reward); return q.reward;
  }

  // ---- commandments ----
  const laws = () => D().LAWS.map(l => ({ ...l, on: g().laws.includes(l.id), full: g().laws.length >= D().MAX_LAWS }));
  function setLaw(id, on) {
    const G = g(), l = D().LAWS.find(q => q.id === id), has = G.laws.includes(id);
    if (!l || !!on === has || (on && G.laws.length >= D().MAX_LAWS)) return false;
    // the pull is undone on repeal, so switching a law on and off cannot farm alignment (the clamp can round it)
    if (on) { G.laws.push(id); align(l.lean * 4); emit('law', { id }); } else { G.laws = G.laws.filter(x => x !== id); align(-l.lean * 4); }
    return true;
  }

  // ---- perks and Genesis ----
  const perkCost = (p, lvl) => Math.round(p.cost * Math.pow(p.grow, lvl));
  const perkList = () => D().PERKS.map(p => { const lvl = g().perks[p.id] || 0, cost = lvl >= p.max ? null : perkCost(p, lvl); return { ...p, lvl, cost, can: cost != null && can({ echo: cost }) }; });
  function buyPerk(id) {
    const p = D().PERKS.find(q => q.id === id), lvl = g().perks[id] || 0;
    if (!p || lvl >= p.max || !pay({ echo: perkCost(p, lvl) })) return false;
    g().perks[id] = lvl + 1; return true;
  }
  function canGenesis() {
    if (g().floor.best < 30) return 'Clear floor 30 first. You have reached ' + g().floor.best + '.';
    if (!champList().length) return 'You need a champion to carry into the next world.';
    return '';
  }
  const genesisEcho = () => Math.round(D().echoFor(g().floor.best) * effect('echoGain'));
  function genesis(championId, now, seed) { // answers the new world, or null if it cannot happen
    const W = world(), old = St(), G = old.g, c = G.champs[championId];
    if (canGenesis() || !c || !W) return null;
    const echo = genesisEcho(), dust = old.dust, roster = old.roster || {}, worldNo = G.genesis + 1;
    const record = { name: c.name, cls: c.cls, star: c.star, look: c.look, traits: c.traits, skills: c.skills, world: worldNo,
      epitaph: c.name + ' climbed to floor ' + G.floor.best + ' and was remembered when the world began again.' };
    // decrees and titan claims travel too, or a new world would hand out the same ones twice
    const S = W.create(seed), n = fresh(now);
    Object.assign(n, { perks: G.perks, codex: G.codex, quests: G.quests, titan: G.titan, relics: G.relics, set: G.set, stats: G.stats, genesis: worldNo, ascended: [...G.ascended, record] });
    n.story.seen = G.story.seen; n.res.echo = num(G.res.echo) + echo;
    S.g = n; S.dust = num(dust);
    for (const key in roster) S.roster[key] = { ...roster[key], st: 'ready', battle: 0, city: 0, fx: 0, fy: 0, x: 0, y: 0, t0: 0, t1: 0, next: 0, until: 0, hp: 0, did: '' };
    attached = S;
    n.res.faith += effect('startFaith'); n.res.essence += effect('startStores'); n.res.ore += effect('startStores');
    for (const key in S.roster) C()?.addLegend?.(key, now);
    emit('genesis', { echo }); return S;
  }

  // ---- things worth a look ----
  function badges(now) {
    roll(now); const G = g(), d = G.quests.daily, list = champList();
    const one = globalThis.Balance.call.one * (1 - effect('callDiscount'));
    const goals = (nextGoal().done ? 1 : 0) + d.list.filter(q => q.done && !q.claimed).length + (!d.chest && d.list.length && d.list.every(q => q.done) ? 1 : 0)
      + achievements().filter(a => a.done && !a.claimed).length + (gift(now).available ? 1 : 0) + titan(now).tiers.filter(t => t.reached && !t.claimed).length;
    return {
      sanctum: Object.keys(D().BUILDINGS).filter(k => !canBuild(k)).length + G.exped.filter(e => e.end <= now).length, // finished errands are collected there
      champs: C()?.canPromote ? list.filter(c => C().canPromote(c.id) === '').length : 0,
      summon: list.length + 10 <= 12 + effect('rosterCap') && G.res.faith >= one * 9 ? 1 : 0, // ten cost nine
      stair: 0,
      goals: goals + (G.floor.best >= 5 && !G.titan.tries ? 1 : 0), // an untried Titan
      letters: G.letters.filter(l => !l.read).length,
    };
  }

  return { fresh, attach, emit, listeners, can, pay, gain, belief, align, alignTier, avgBelief, faithRate, tick, offline, buildCost, canBuild, build, effect, heart, fortune, grudge, posts, postHeld, postPower, suits, appoint,
    expedKinds, sendExped, claimExped, maxExped, nextGoal, claimMain, daily, claimDaily, claimChest, achievements, claimAch, gift, claimGift,
    titan, titanScore, claimTitan, laws, setLaw, perkList, buyPerk, canGenesis, genesisEcho, genesis, badges, dayKey, weekKey };
})();
globalThis.Meta = Meta;
if (typeof module !== 'undefined') module.exports = Meta;
