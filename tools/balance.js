// A sensible casual player on the real engine modules, to see how fast and how hard the climb is.
// node tools/balance.js [patch.js] [--nolegends] [--nights] [--dust=N]   (patch.js: module.exports = Balance => { ...overrides })
const path = require('path'), { spawn } = require('child_process');
// --nights: the breaks are 8 hours long, as for somebody who plays once a day
// --nofeel: without feelings and sickness, to see what they cost; --nolife: without scars, feuds, promises and the rest of life.js
// --noarena: nobody is ever sent into the arena
// --deep: 3 seeds to floor 60 or 20 hours, to see where the climb stalls. --worlds=N plays more or fewer of them
const args = process.argv.slice(2), opt = k => args.find(a => a.startsWith('--' + k));
const deep = !!opt('deep'), TOP = deep ? 60 : 30, HOURS = deep ? 20 : 6;
const SEEDS = Array.from({ length: opt('worlds') ? +opt('worlds').split('=')[1] : deep ? 3 : 6 }, (_, i) => i + 1), ROWS = [1, 3, 5, 8, 10, 11, 12, 13, 14, 15, 16, 18, 20, 25, 30, ...(deep ? [35, 40, 45, 50, 55, 60] : [])];
const patch = args.find(a => !a.startsWith('--'));

function play(seed) {
  const src = f => require(path.join(__dirname, '..', 'src', f));
  const Balance = src('balance.js');
  if (patch) require(path.resolve(patch))(Balance);
  const Sim = src('sim.js');
  src('data-heroes.js'); src('data-tower.js');
  const Champs = src('champs.js'), Feel = opt('nofeel') ? null : src('feel.js'), Life = opt('nolife') ? null : (src('data-life.js'), src('life.js')), Arena = src('arena.js'); src('data-meta.js'); const Meta = src('meta.js');
  const T = globalThis.TowerData, H = globalThis.HeroData;
  let now = new Date(2026, 11, 28, 9).getTime(), played = 0;
  Sim.create(seed); Meta.attach(Sim.S, now);
  if (opt('dust')) Sim.S.dust = +opt('dust').split('=')[1];
  const G = Sim.S.g, KEYS = ['faith', 'essence', 'ore'];
  const income = { faith: 0, essence: 0, ore: 0 }, spent = { faith: 0, essence: 0, ore: 0 };
  const track = fn => {
    const a = { ...G.res }, out = fn();
    for (const k of KEYS) { const d = G.res[k] - a[k]; if (d > 0) income[k] += d; else spent[k] -= d; }
    return out;
  };
  const wait = (seconds, battle) => { // open play passes
    for (let left = seconds; left > 0; left -= 5) { const s = Math.min(5, left); now += s * 1000; played += s / 60; track(() => Meta.tick(now, s / 60, { battle })); }
  };

  let boughtTen = null, deaths = 0, streak = 0, strong = 0, freeTen = false, sinceBreak = 0, sinceWait = 0;
  const floors = {}, fights = [];
  track(() => { Meta.gain({ faith: 3 * Balance.call.one }); Champs.call(3, now); });
  const roster = () => Champs.list();
  const rar = gid => { const x = G.gear[gid]; return x ? 1 + x.rar * 10 + x.lvl : 0; };

  function claims() {
    for (let i = 0; i < 20 && track(() => Meta.claimMain()); i++);
    Meta.daily(now).list.forEach((q, i) => track(() => Meta.claimDaily(i)));
    track(() => Meta.claimChest()); track(() => Meta.claimGift(now));
    for (const a of Meta.achievements()) if (a.done && !a.claimed) track(() => Meta.claimAch(a.id));
    Meta.titan(now).tiers.forEach((t, i) => track(() => Meta.claimTitan(i)));
    for (let i = G.exped.length - 1; i >= 0; i--) track(() => Meta.claimExped(i, now));
  }
  const unlocked = () => Object.keys(T.POWERS).filter(id => T.POWERS[id].floor <= G.floor.best + 1);
  function fight(n, titan) {
    const power = Champs.partyPower();
    const b = Arena.make({ floor: n, titan, party: G.party.map(id => Champs.fighter(id)), seed: Math.floor(Sim.rand() * 4e9), powers: unlocked(), perks: { energyMul: Meta.effect('energyRate') - 1 } });
    Arena.auto(b, true);
    for (let i = 0; i < 4000 && !b.over; i++) {
      Arena.step(b);
      // pull out while most can still be carried home
      const mine = b.units.filter(u => u.side === 'us' && !u.summon), out = mine.filter(u => u.state === 'down' || u.state === 'dead').length;
      if (!titan && !b.over && (out >= 2 || out * 3 >= mine.length) && b.energy < 50) Arena.withdraw(b);
    }
    wait(b.t, true);
    const before = G.dead.length, r = Arena.done(b);
    if (!titan) fights.push([n, power / Arena.floorInfo(n).power, r.win ? 1 : 0]);
    track(() => Arena.settle(b, now));
    if (!titan) fights.at(-1).push(G.dead.length - before);

    deaths += G.dead.length - before;
    return r;
  }
  function call(n) {
    const got = track(() => Champs.call(n, now));
    return !!got;
  }
  function manage() {
    claims();
    for (const c of Champs.pupils?.() || []) Champs.leaveArena(c.id); // whoever is needed may go; the rest go back in below, and nothing is lost by it
    if (Feel) for (const c of Feel.today(now).sick) Feel.toBed(c.id, now);
    if (Life) for (const c of roster()) if (c.vow?.k === 'child') track(() => Life.helpChild(c.id, now));
    // Legends: spend stardust as soon as there is enough
    if (!opt('nolegends') && G.floor.best >= Balance.legendFloor) for (const n of [10, 1]) for (;;) {
      const got = Sim.pull(n); if (!got) break;
      for (const x of got) Champs.addLegend(x.key, now);
    }
    if (!freeTen && G.floor.best >= 5) { freeTen = true; track(() => { Meta.gain({ faith: Balance.call.ten }); if (!call(10)) { Meta.build('houses'); call(10); } }); }
    const price = Balance.call.ten * (1 - Math.max(0, Meta.effect('callDiscount')));
    const room = () => Champs.cap() - roster().length;
    if (room() >= 10 && G.res.faith >= price && call(10) && boughtTen === null) boughtTen = played;
    if (roster().length < 6 && G.res.faith >= Balance.call.one) call(1);
    // Sanctum: cheapest useful thing, keeping enough back for the next ten-call while there is room for it
    for (let i = 0; i < 6; i++) {
      const want = ['forge', 'yard', 'infirmary', 'tavern', 'altar', 'library', 'memorial', 'circle', 'kitchen', 'storehouse', ...(room() < 10 ? ['houses', 'barracks'] : [])]
        .filter(k => !Meta.canBuild(k)).sort((a, b) => Meta.buildCost(a).faith - Meta.buildCost(b).faith);
      const k = room() < 10 ? (want.includes('houses') ? 'houses' : want.includes('barracks') ? 'barracks' : want.includes('forge') && !G.build.forge ? 'forge' : null) : want[0]; // saving for beds
      if (!k || (!['barracks', 'houses'].includes(k) && room() >= 10 && G.res.faith - Meta.buildCost(k).faith < price * 0.5 && G.build[k] > 0)) break;
      track(() => Meta.build(k));
    }
    for (const c of roster()) if (!Champs.canPromote(c.id)) track(() => Champs.promote(c.id));
    Champs.autoParty(now);
    // gear: best pieces to the party, then spend ore on them
    for (const slot of ['weapon', 'armor', 'charm']) {
      const best = Object.values(G.gear).filter(x => x.slot === slot).sort((a, b) => rar(b.id) - rar(a.id));
      G.party.forEach((id, i) => { if (best[i] && best[i].who !== id) Champs.equip(id, best[i].id); });
    }
    const worn = () => G.party.flatMap(id => Object.values(Champs.get(id).gear).filter(Boolean)).map(g => G.gear[g]).sort((a, b) => a.lvl - b.lvl);
    if (G.build.forge) for (let i = 0; i < 40; i++) if (!worn().some(x => track(() => Champs.upgradeGear(x.id)).ok)) break;
    const spare = Object.values(G.gear).filter(x => x.who == null).sort((a, b) => rar(b.id) - rar(a.id)).slice(12).map(x => x.id);
    if (spare.length) track(() => Champs.salvage(spare));
    // essence: lowest of the party first, in small bites; keep back a promotion that is otherwise ready
    for (let i = 0; i < 300; i++) {
      const can = G.party.map(id => Champs.get(id)).filter(c => c.lvl < Balance.cap(c.star)).sort((a, b) => a.lvl - b.lvl)[0];
      const keep = Math.max(0, ...G.party.map(id => Champs.get(id)).filter(c => c.lvl >= Balance.cap(c.star) && c.pot > c.star && c.star < 7).map(c => Balance.promote(c.star).essence));
      if (!can || G.res.essence - keep < 5 || !track(() => Champs.feed(can.id, Math.min(20, G.res.essence - keep))).spent) break;
    }
    // the bench keeps house: best fit first, never leaving fewer than two reserves
    if (!opt('nostaff')) for (const p of Meta.posts()) {
      const free = roster().filter(c => c.kind === 'soul' && !c.busy && !G.party.includes(c.id)).sort((a, b) => Meta.postPower(b, { ...p, v: 1 }) - Meta.postPower(a, { ...p, v: 1 }));
      if (p.open && !p.who && free.length > 2) Meta.appoint(p.id, free[0].id);
    }
    // the arena: the strongest who stay behind, so that a place in the party can be filled; a Veteran from the bench helps
    if (Champs.enterArena && !opt('noarena')) {
      const bench = () => roster().filter(c => !c.busy && !G.party.includes(c.id) && !Champs.noArena(c)).sort((a, b) => Champs.power(b.id) - Champs.power(a.id));
      for (const c of bench()) { if (Champs.pupils().length >= Champs.places()) break; const k = Champs.nextLesson(c); if (!Champs.lesson(c, k).done) Champs.enterArena(c.id, k); }
      for (const c of Champs.pupils()) { const m = c.lesson === 'sense' && bench().filter(o => Champs.rank(o) >= 3).pop(); if (m) Champs.spar(c.id, m.id); }
    }
    // errands for whoever is not climbing
    const idle = roster().filter(c => !G.party.includes(c.id) && !Champs.ready(c.id, now)).slice(0, 3).map(c => c.id);
    if (idle.length && G.exped.length < Meta.maxExped()) Meta.sendExped(G.floor.best >= 6 ? 'pilgrim' : 'errand', idle, now);
    Champs.autoParty(now);
  }

  while (G.floor.best < TOP && played < HOURS * 60) {
    wait(20); manage();
    if (G.party.length < Math.min(3, roster().length) || !G.party.length) { if (roster().length < 3 && G.res.faith >= 100) call(1); wait(180); if (!G.party.length) continue; }
    let n = G.floor.best + 1;
    if (streak >= 2 || Champs.partyPower() < 0.6 * Arena.floorInfo(n).power) { // far too weak (the floor page says so), or two defeats: farm something safer, rest, then try again
      // the highest floor the people they have now would find comfortable: after a wipe that is far below the best one
      const farm = () => { for (let f = G.floor.best; f > 1; f--) if (Champs.partyPower() >= 1.3 * Arena.floorInfo(f).power) return f; return 1; };
      for (let i = 0; i < 5; i++) { wait(20); manage(); if (G.party.length) fight(farm()); }
      wait(180); manage(); streak = 0;
      if (!G.party.length) continue;
    }
    // a sensible player does not send the reserves up: wait out wounds and nerves
    const power = Champs.partyPower();
    if ((G.party.length < Math.min(Champs.partyMax(), roster().length) || power < strong * 0.75) && sinceWait++ < 4) { wait(180); continue; }
    sinceWait = 0; strong = Math.max(strong * 0.97, power);
    if (G.floor.best >= 5 && !G.titan.tries) fight(Math.max(1, G.floor.best), true);
    const party = G.party.map(id => Champs.get(id)), f = floors[n] ||= { tries: 0, first: null, min: null };
    const r = fight(n);
    f.tries++; if (f.first === null) f.first = r.win ? 1 : 0;
    if (r.win) {
      streak = 0; const avg = k => party.reduce((s, c) => s + c[k], 0) / party.length;
      Object.assign(f, { min: played, lvl: avg('lvl'), star: avg('star'), size: party.length, deaths, faith: income.faith, essence: income.essence, ore: income.ore,
        idle: { faith: G.res.faith, essence: G.res.essence, ore: G.res.ore } });
    } else streak++;
    if ((sinceBreak += 1) >= 25) { sinceBreak = 0; now += (opt('nights') ? 480 : 20) * 60000; track(() => Meta.offline(now)); } // a short break
  }
  return { seed, fights, floors, boughtTen, best: G.floor.best, played, deaths, income, spent, held: G.res, champs: roster().length };
}

if (opt('seed')) {
  process.stdout.write(JSON.stringify(play(+opt('seed').split('=')[1])));
} else {
  const run = seed => new Promise((ok, no) => {
    const p = spawn(process.execPath, [__filename, ...args, '--seed=' + seed]); let out = '', err = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('close', code => code ? no(new Error(err)) : ok(JSON.parse(out)));
  });
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length, fix = (v, d = 0) => v.toFixed(d).padStart(6);
  // a few at a time: every world is a process of its own, and a hundred at once would choke the machine
  const all = [], turn = async () => { for (let i; (i = all.length) < SEEDS.length;) { all.push(null); all[i] = await run(SEEDS[i]); } };
  Promise.all(Array.from({ length: Math.max(1, require('os').cpus().length - 4) }, turn)).then(() => {
    console.log('floor  1stwin tries   min  plvl pstar  dead   faith essence    ore | unused faith ess ore   (seeds)');
    for (const n of ROWS) {
      const tried = all.map(r => r.floors[n]).filter(Boolean), won = tried.filter(f => f.min !== null);
      if (!won.length) { console.log(fix(n) + '  not cleared'); continue; }
      const m = k => mean(won.map(f => f[k])), idle = k => mean(won.map(f => f.idle[k]));
      console.log([fix(n), fix(100 * mean(tried.map(f => f.first)), 0) + '%', fix(mean(tried.map(f => f.tries)), 1), fix(m('min')), fix(m('lvl'), 1), fix(m('star'), 1), fix(m('deaths'), 1),
        fix(m('faith')), fix(m('essence')), fix(m('ore')), '|', fix(idle('faith')), fix(idle('essence')), fix(idle('ore')), ' ', won.length].join(' '));
    }
    // the aim: no new floor under 40%, by first tries and by the average world's own share of won tries
    const hard = Array.from({ length: TOP }, (_, i) => i + 1).map(n => [n, all.map(r => r.floors[n]).filter(Boolean)]).filter(([, t]) => t.length).map(([n, t]) => [n, mean(t.map(f => f.first || 0)), mean(t.map(f => f.min === null ? 0 : 1 / f.tries))]).filter(x => Math.min(x[1], x[2]) < 0.4);
    console.log('floors under 40% (first try / own share): ' + (hard.map(([n, a, b]) => `${n} (${fix(100 * a).trim()}/${fix(100 * b).trim()})`).join(', ') || 'none'));
    console.log('end: best ' + all.map(r => r.best).join('/') + ', minutes ' + all.map(r => Math.round(r.played)).join('/') + ', first bought ten-call at min ' + all.map(r => r.boughtTen === null ? '-' : Math.round(r.boughtTen)).join('/') + ', deaths ' + all.map(r => r.deaths).join('/') + ', champions ' + all.map(r => r.champs).join('/'));
    // what the risk labels in scr-stair.js promise: party power against advised power, in real fights
    console.log('power/advised  fights   won  somebody died  deaths each');
    const F = all.flatMap(r => r.fights), edges = [0, 0.77, 1, 1.3, 99] /* the four labels */;
    for (const [name, ok] of [['all', () => 1], ['1-10', n => n <= 10], ['11-20', n => n > 10 && n <= 20], ['21-30', n => n > 20 && n <= 30], ['31-60', n => n > 30], ['31+ plain', n => n > 30 && n % 5], ['31+ elite', n => n > 30 && n % 5 === 0], ['11+ plain', n => n > 10 && n % 5], ['11+ elite', n => n > 10 && n % 5 === 0], ['5 and 10', n => n <= 10 && n % 5 === 0]]) for (let i = 0; i + 1 < edges.length; i++) {
      const f = F.filter(x => ok(x[0]) && x[1] >= edges[i] && x[1] < edges[i + 1]); if (!f.length) continue;
      console.log(name.padEnd(10), String(edges[i]).padStart(5) + '+', fix(f.length), fix(100 * mean(f.map(x => x[2]))) + '%', fix(100 * mean(f.map(x => x[3] ? 1 : 0))) + '%', fix(mean(f.map(x => x[3])), 2));
    }
  }).catch(e => { console.error(e.message); process.exit(1); });
}
