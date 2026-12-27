// Run: node tests/sim.test.js (all sections, in parallel) or node tests/sim.test.js <section>
const assert = require('assert'), Sim = require('../src/sim.js'), LAND = require('../src/land.js');
const { spawn } = require('child_process');
const { DAY, POP, CHARS, CHAR } = Sim;
const run = min => { for (let i = 0; i < min; i++) Sim.step(); };

function check(tag) {
  const S = Sim.S; let alive = 0;
  for (const p of S.people) {
    if (p.dead) { for (const id of [...p.parents, ...p.kids]) assert(S.people[id], tag + ': broken reference'); continue; }
    alive++;
    for (const k of ['mood', 'health', 'money', 'fx', 'fy', 't0', 't1', 'until']) assert(Number.isFinite(p[k]), `${tag}: ${p.name}.${k}=${p[k]}`);
    const a = Sim.pos(p); assert(Number.isFinite(a.x + a.y), tag + ': position');
    assert(S.cities[p.city].b[p.b] && S.cities[p.city].b[p.home].k === 'home', tag + ': home');
    for (const id of [...p.friends, ...p.parents, ...p.kids]) assert(S.people[id], tag + ': broken reference');
    if (p.partner != null) {
      const q = S.people[p.partner];
      assert.equal(q.partner, p.id, tag + ': one-sided partner'); assert(!p.dead && !q.dead, tag + ': dead partner');
      assert(Sim.age(p) >= 18 && Sim.age(q) >= 18, tag + ': minor paired'); assert(!Sim.related(p, q), tag + ': relatives paired');
    }
    for (const k of p.kids) assert((S.people[k].born - p.born) / Sim.YEAR >= 18, tag + ': parent was a minor');
  }
  return alive;
}

const by = s => CHARS.filter(q => q.side === s);
function century(seed) { // 300 days: everyone who started as a couple is past having children
  Sim.create(seed); const seen = [];
  for (let i = 0; i < 3; i++) { run(100 * DAY); seen.push(check('day ' + (i + 1) * 100)); }
  console.log('every 100 days:', seen.join(' '), JSON.stringify(Sim.S.stats), 'save', (JSON.stringify(Sim.S).length / 1e6).toFixed(1), 'MB');
  assert(seen.every(k => k > 8500 && k < 11500), 'population drifts');
}
const sections = {
  // every city stands on land
  map() {
    const inside = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
    for (const c of Sim.CITIES) assert(LAND.some(l => inside(c.lon, c.lat, l)), c.name + ' is in the sea');
  },
  // a peaceful world
  peace() {
    Sim.create(1); assert.equal(Sim.S.people.length, POP); assert.equal(check('start'), POP);
    const asleep = new Set(), worked = new Set();
    for (let i = 0; i < DAY; i++) { Sim.step(); if (i % 30 === 0) for (const p of Sim.S.people) { if (p.act === 'sleep') asleep.add(p.id); if (p.act === 'work') worked.add(p.id); } }
    assert(asleep.size > 9500, 'people sleep'); assert(worked.size > 4000, 'people work');
    const t = process.hrtime.bigint(); run(59 * DAY); const ms = Number(process.hrtime.bigint() - t) / 1e6;
    const n = check('60 days'); assert(n > 9000 && n < 11000, 'population ' + n);
    console.log(`60 days: ${n} alive, ${JSON.stringify(Sim.S.stats)}, ${(ms / 59 / DAY).toFixed(4)} ms per step`);
  },
  // saving, loading and continuing equals never having stopped
  save() {
    Sim.create(2); Sim.S.dust = 1e6; Sim.pull(60); Object.keys(Sim.S.roster).forEach((k, i) => Sim.deploy(k, i % 24)); run(500);
    const save = JSON.stringify(Sim.S); run(2000); const a = JSON.stringify(Sim.S);
    Sim.load(JSON.parse(save)); run(2000); assert(JSON.stringify(Sim.S) === a, 'load changes the future');
  },
  // pulls: rates, pity, first ten always has both sides
  pulls() {
    Sim.create(3); Sim.S.dust = 1e9; const c = [0, 0, 0, 0]; let gapE = 0, gapM = 0, maxE = 0, maxM = 0;
    for (let i = 0; i < 100000; i++) { const r = CHAR[Sim.pull(1)[0].key].rar; c[r]++; gapE++; gapM++; if (r >= 2) { maxE = Math.max(maxE, gapE); gapE = 0; } if (r === 3) { maxM = Math.max(maxM, gapM); gapM = 0; } }
    console.log('100k pulls:', c.map(v => (v / 1000).toFixed(1) + '%').join(' '), 'longest wait', maxE, maxM);
    assert(maxE <= Sim.PITY_EPIC && maxM <= Sim.PITY_MYTHIC); assert(c[3] / 1e5 > 0.02 && c[3] / 1e5 < 0.045); assert(c[0] / 1e5 > 0.5 && c[0] / 1e5 < 0.62);
    for (let i = 0; i < 3000; i++) assert.equal(new Set(Sim.pull(10).map(g => CHAR[g.key].side)).size, 2);
    Sim.S.dust = 50; assert.equal(Sim.pull(1), null); assert.equal(Sim.S.dust, 50);
  },
  // staged battles always end and give a mix of results
  battles() {
    const res = {}; let len = 0, hurt = 0, killed = 0;
    Sim.create(4); Sim.S.dust = 1e9; while (Object.keys(Sim.S.roster).length < 24) Sim.pull(10);
    for (let i = 0; i < 200; i++) {
      for (const r of Object.values(Sim.S.roster)) Object.assign(r, { st: 'ready', battle: 0, lvl: 1 });
      Sim.S.battles = [];
      const b = Sim.stage(i % 24, [by('h')[i % 12].key, by('v')[i * 7 % 12].key]); assert(b);
      let k = 0; while (!b.end) { Sim.step(); assert(++k < 300, 'battle never ends'); }
      res[b.end.res] = (res[b.end.res] || 0) + 1; len += k; hurt += b.hurt; killed += b.killed;
    }
    console.log('200 battles:', res, 'average', len / 200, 'minutes,', hurt / 200, 'hurt,', killed / 200, 'killed'); assert(res.h > 40 && res.v > 40); assert(hurt / 200 > 2, 'bystanders are never hurt');
  },
  // all villains loose, nobody to stop them
  villains() {
    Sim.create(5); Sim.S.dust = 1e9; while (Object.keys(Sim.S.roster).length < 24) Sim.pull(10);
    by('v').forEach((v, i) => Sim.deploy(v.key, i)); run(60 * DAY); const n = check('villains'); console.log('60 days of villains:', n, JSON.stringify(Sim.S.stats)); assert(n > 7500);
    by('h').forEach((v, i) => Sim.deploy(v.key, i + 10)); run(20 * DAY); console.log('heroes arrive:', check('heroes'), JSON.stringify(Sim.S.stats));
  },
  // generations later: the population must hold without the couples it started with
  centuryA: () => century(7),
  centuryB: () => century(8),
  // people Called to the Stair: alive, ageing, out of reach, and able to come home or not
  away() {
    Sim.create(9); const S = Sim.S, ids = [];
    const two = S.people.find(p => p.partner != null && p.id < p.partner && p.kids.some(k => Sim.age(S.people[k]) < 14 && S.people[k].parents.includes(p.partner)));
    const orphan = S.people[two.kids.find(k => Sim.age(S.people[k]) < 14 && S.people[k].parents.includes(two.partner))];
    assert(Sim.leave(two.id) && !orphan.log.some(l => /taken in/.test(l[1])), 'taken in with a parent still home');
    assert(Sim.leave(two.partner) && /taken in/.test(orphan.log[0][1]), 'nobody took the child in');
    assert(!Sim.leave(two.id), 'left twice'); assert.equal(Sim.status(two), 'Called to the Stair');
    ids.push(two.id, two.partner);
    while (ids.length < 300) { const p = Sim.candidates(); assert(!p.away && !p.dead && Sim.age(p) >= 18 && Sim.age(p) < 56); Sim.leave(p.id); ids.push(p.id); }
    const before = ids.map(i => { const p = S.people[i]; return [p.partner, p.kids.length, p.city, p.money, p.log.length].join(); });
    run(30 * DAY); check('away'); assert.equal(S.alive, S.people.filter(p => !p.dead).length);
    ids.forEach((i, n) => {
      const p = S.people[i]; assert(p.away && !p.dead, 'something happened to an away person');
      const was = before[n].split(','); assert.equal([p.city, p.money].join(), [was[2], was[3]].join(), 'an away person lived on');
      if (p.partner != null && S.people[p.partner].away) assert.equal([p.partner, p.kids.length, p.city, p.money, p.log.length].join(), before[n]);
    });
    assert.match(Sim.interfere(two.id, 'smite'), /out of reach/);
    const save = JSON.stringify(S); run(1000); const a = JSON.stringify(Sim.S); Sim.load(JSON.parse(save)); run(1000); assert(JSON.stringify(Sim.S) === a, 'load changes the future with people away');
    const W = Sim.S;
    for (const i of ids.slice(0, 150)) { assert(Sim.comeHome(i)); assert(!W.people[i].away && /home/i.test(Sim.status(W.people[i]))); }
    for (const i of ids.slice(150)) { assert(Sim.fallen(i, 'floor 3')); const p = W.people[i]; assert(p.dead && !p.away && Sim.status(p) === 'Fell on the Stair'); assert(JSON.stringify(p).length < 700, 'dead record too big'); }
    assert(!Sim.comeHome(ids[200]) && !Sim.fallen(ids[200]));
    assert(W.people.some(p => !p.dead && p.log.some(l => /fell on the Stair/.test(l[1]))), 'no mourning');
    run(10 * DAY); check('home and fallen'); console.log('away:', W.alive, 'alive');
  },
  // breaches, miracle prices, Legends off the Stair party
  meta() {
    Sim.create(10); const S = Sim.S, got = { emit: [], align: 0, belief: 0, paid: 0 }; let faith = 1000;
    require('../src/balance.js');
    globalThis.Meta = { can: c => faith >= c.faith, pay: c => { faith -= c.faith; got.paid += c.faith; }, align: d => got.align += d, belief: (c, d) => got.belief += d, emit: (t, d) => got.emit.push([t, d]) };
    S.g = { tick: 0, party: [1, 2], champs: { 1: { kind: 'legend', key: 'lamp' }, 2: { kind: 'soul' } } };
    const p = S.people.find(q => Sim.age(q) > 30);
    for (let i = 0; i < 10; i++) Sim.interfere(p.id, 'heal'); assert.equal(got.paid, 200); assert.equal(got.belief, 6, 'belief is capped per hour'); assert.equal(got.align, 0);
    faith = 0; assert.match(Sim.interfere(p.id, 'gift'), /faith/); assert.equal(Sim.event('festival', 0), false);
    Sim.event('meteor', 1); assert(got.align < 0);
    S.dust = 1e6; while (!S.roster.lamp) Sim.pull(10); Sim.deploy('lamp', 3); assert.deepEqual(S.g.party, [2]);
    let wins = 0, losses = 0;
    for (let i = 0; i < 40; i++) {
      S.battles = []; if (i % 2) Object.keys(S.roster).filter(k => CHAR[k].side === 'h').forEach(k => { Object.assign(S.roster[k], { st: 'ready', battle: 0 }); Sim.deploy(k, i % 24); });
      else for (const r of Object.values(S.roster)) Object.assign(r, { st: 'ready', battle: 0 });
      const b = Sim.breach(i % 24); assert(b && b.breach); const n = b.f.filter(f => f.side === 'v').length; assert(n >= 2 && n <= 4);
      let k = 0; while (!b.end) { Sim.step(); assert(++k < 300); }
      b.end.res === 'h' ? wins++ : losses++;
    }
    // stardust follows real time, however fast Earth runs
    const fight = () => { S.battles = []; for (const r of Object.values(S.roster)) Object.assign(r, { st: 'ready', battle: 0 }); const b = Sim.stage(0, [by('h').find(c => S.roster[c.key]).key, by('v').find(c => S.roster[c.key]).key]); let k = 0; while (!b.end) { Sim.step(); assert(++k < 300); } return b.end; };
    delete S.g.dustPay; S.g.tick = 1e9; let e = fight(); while (!e.reward) e = fight();
    const dust = S.dust; for (let i = 0; i < 5; i++) assert.equal(fight().reward, 0); assert.equal(S.dust, dust, 'farmed stardust');
    S.g.tick += 600000; e = fight(); while (!e.reward) e = fight(); assert(S.dust > dust);
    assert(wins && losses, 'breaches ' + wins + '/' + losses); assert.equal(got.emit.filter(e => e[0] === 'breach').length, 40);
    for (const t of ['miracle', 'event', 'legend']) assert(got.emit.some(e => e[0] === t), t);
    check('meta');
  },
  // every power and event, on many kinds of people
  powers() {
    Sim.create(6);
    for (let i = 0; i < 400; i++) for (const act of ['heal', 'gift', 'job', 'match', 'move', 'power', 'smite']) assert.equal(typeof Sim.interfere(i, act, i % 20), 'string');
    for (let i = 0; i < 400; i++) for (const q of ['day', 'news', 'family', 'heroes', 'cheer']) assert(!/undefined|NaN|null/.test(Sim.talk(i, q)) && Sim.talk(i, q));
    const flyer = Sim.S.people.find(p => !p.dead && !p.fly && Sim.age(p) > 25 && Sim.age(p) < 60 && p.health > 90); // hurt in flight: lands first, then walks
    Sim.interfere(flyer.id, 'move', (flyer.city + 9) % 24); run(20); Sim.interfere(flyer.id, 'smite'); assert(flyer.fly && Sim.S.t < flyer.t1, 'left the plane mid-air');
    while (flyer.fly) Sim.step(); assert(Math.hypot(Sim.pos(flyer).x - Sim.CITIES[flyer.city].x, Sim.pos(flyer).y - Sim.CITIES[flyer.city].y) < 45, 'landed outside the city');
    for (const e of ['festival', 'plague', 'meteor']) for (let i = 0; i < 24; i++) Sim.event(e, i);
    check('events'); run(10 * DAY); console.log('after chaos:', check('after events'), JSON.stringify(Sim.S.stats));
  },
};
if (process.argv[2]) { sections[process.argv[2]](); console.log('ok ' + process.argv[2], process.uptime().toFixed(0) + ' s'); }
else for (const s in sections) spawn(process.execPath, [__filename, s], { stdio: 'inherit' }).on('exit', c => { if (c) { process.exitCode = 1; console.log('FAILED ' + s); } });
