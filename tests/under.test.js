// Run: node tests/under.test.js   (FAST=1 prints win rates only)
const assert = require('assert');
const Sim = require('../src/sim.js');
const Balance = require('../src/balance.js');
require('../src/data-heroes.js'); const C = require('../src/champs.js');
require('../src/data-tower.js'); const A = require('../src/arena.js');
require('../src/data-meta.js'); const Meta = require('../src/meta.js');
const D = require('../src/data-under.js'), U = require('../src/under.js');

const NOW = Date.UTC(2027, 0, 1);
const COMPS = [['warden', 'blade', 'hunter', 'mender', 'ember'], ['warden', 'mender', 'ember', 'blade', 'hunter'], ['blade', 'warden', 'oracle', 'hunter', 'lancer'],
  ['lancer', 'shade', 'mender', 'warden', 'ember'], ['warden', 'lancer', 'hunter', 'mender', 'shade']];

// a floor-10 world: real champions, levelled and classed as Balance.target describes
function world(seed, depth, above = 0) { // above: stars over a typical party
  Sim.create(100 + seed);
  const g = Sim.S.g = Meta.fresh(NOW), t = Balance.target(10);
  g.floor.best = 10; g.res.faith = 1e5;
  const ids = C.call(5, NOW).map(x => x.id);
  ids.forEach((id, i) => {
    const c = C.get(id), cls = COMPS[seed % COMPS.length][i];
    Object.assign(c, { cls, star: Math.floor(t.star) + (i < 1 ? 1 : 0) + above, lvl: t.lvl + above * 6, skills: [], train: null, fought: null, morale: 70, loyalty: 60 }); // no training yet: Champs gives them what is usual for their level
    c.skills = Object.keys(HeroData.SKILLS).filter(k => HeroData.SKILLS[k].cls === cls && HeroData.SKILLS[k].kind === 'class');
    // by floor 10 the bot's climbers have learned a skill in battle nearly every other time, and the third star always taught one
    const know = (c.star >= 3) + ((seed * 7 + i * 3) % 10 < 5), back = HeroData.CLASSES[cls].range > 100;
    const pool = Object.keys(HeroData.SKILLS).filter(k => { const s = HeroData.SKILLS[k]; return s.kind === 'any' && !s.gear && (!s.cls || s.cls === cls) && !(back && s.fx.target === 'self'); });
    for (let j = 0; j < know; j++) c.skills.push(pool[(seed * 11 + i * 5 + j * 7) % pool.length]);
  });
  g.under = { depth, best: depth, day: '', done: 0, met: {}, run: null };
  return ids.slice(0, C.partyMax());
}

// sensible: stick with one or two gods, take duos and high tiers, rest when hurt, take the fights that pay in boons
function score(o, run) {
  const d = D.BOONS[o.id], mine = run.boons.filter(b => D.BOONS[b.id].god === d.god).length;
  return o.tier * 3 + (d.duo ? 8 : 0) + mine * 2 + (['mell', 'hask'].includes(d.god) ? 1 : 0);
}
function descend(seed, depth, smart, roundTrip, above) {
  const ids = world(seed, depth, above);
  assert.strictEqual(U.start(ids, NOW), '');
  let k = 0, rs = seed + 7;
  const rand = n => ((rs = (rs * 48271) % 2147483647) % n);
  const run = () => Sim.S.g.under.run;
  const log = [];
  while (!run().over) {
    assert(++k < 200, 'run never ends');
    const r = run();
    if (r.offer) {
      const i = smart ? r.offer.reduce((best, o, j) => score(o, r) > score(r.offer[best], r) ? j : best, 0) : rand(r.offer.length);
      assert(U.pick(i));
    } else if (r.event) {
      const e = U.eventInfo(), ok = e.choices.map((c, i) => i).filter(i => !e.choices[i].disabled);
      const out = U.choose(smart ? ok[0] : ok[rand(ok.length)]);
      assert(out && typeof out.text === 'string' && !/undefined|NaN/.test(out.text + out.gained));
    } else {
      const open = U.choices(); assert(open.length, 'dead end at step ' + r.step);
      const hurt = r.party.reduce((n, id) => n + r.hp[id], 0) / r.party.length < 0.6;
      const want = hurt ? ['rest', 'story', 'forge', 'shrine', 'fight', 'elite'] : ['elite', 'fight', 'story', 'forge', 'rest', 'shrine'];
      const node = smart ? open.slice().sort((a, b) => want.indexOf(a.kind) - want.indexOf(b.kind))[0] : open[rand(open.length)];
      const got = U.enter(node.id, NOW);
      assert(got);
      if (got.battle) {
        let b = got.battle, guard = 0;
        A.auto(b, true);
        while (!b.over) {
          A.step(b);
          if (roundTrip && b.tick === 40) b = JSON.parse(JSON.stringify(b));
          assert(++guard < 1200, 'fight never ends');
        }
        for (const u of b.units) assert(Number.isFinite(u.x + u.y + u.hp + u.max + u.shield + u.energy), 'NaN ' + u.name + ' ' + JSON.stringify(r.boons));
        U.settleFight(b, NOW);
      }
    }
    if (roundTrip) Sim.S.g.under = JSON.parse(JSON.stringify(Sim.S.g.under));
    log.push([run().step, run().loot.faith, Object.values(run().hp).map(v => v.toFixed(3)).join()]);
  }
  const r = run(), res = { win: r.over === 'win', step: r.step, boons: r.boons.length, log: JSON.stringify(log) };
  const paid = U.finish(NOW);
  assert(paid && Number.isFinite(paid.reward.faith + paid.reward.essence + paid.reward.ore) && U.finish(NOW) === null && !Sim.S.g.under.run);
  if (res.win) assert(Sim.S.g.under.depth === Math.min(20, depth + 1) && paid.reward.dust > 0);
  assert.strictEqual(Object.keys(C.list()).length, 5, 'nobody dies down here');
  return res;
}
function rate(depth, smart, n, above) {
  let win = 0, step = 0;
  for (let s = 0; s < n; s++) { const r = descend(s, depth, smart, false, above); win += r.win; step += r.step + 1; }
  return { depth, picks: smart ? 'sensible' : 'random', win: +(win / n).toFixed(2), room: +(step / n).toFixed(1) };
}

const start = Date.now();
// measured over 400 descents each: sensible 0.47, random 0.34, strong at the bottom 0.80 to 0.84. The bounds below leave about two standard errors
const rows = [rate(0, true, 200), rate(0, false, 200), rate(5, true, 40), rate(10, true, 40), rate(20, true, 40), rate(20, true, 60, 2)];
console.table(rows);
console.log('descents in', Date.now() - start, 'ms');
if (process.env.FAST) process.exit(0);

// data
const boons = Object.values(D.BOONS);
assert.strictEqual(boons.filter(b => !b.duo).length, 60);
assert.strictEqual(boons.filter(b => b.duo).length, 10);
for (const g in D.GODS) assert.strictEqual(boons.filter(b => !b.duo && b.god === g).length, 12, g);
assert(Object.keys(D.CURSES).length >= 14 && D.EVENTS.length >= 25 && D.HARDSHIPS.length === 21);
for (const e of D.EVENTS) assert(e.choices.length >= 2 && e.choices.length <= 3, e.id);
assert.strictEqual(new Set(D.EVENTS.map(e => e.id)).size, D.EVENTS.length);
world(1, 0);
for (const id in D.BOONS) for (const tier of [1, 2, 3]) assert(!/\{|undefined/.test(U.boonText({ id, tier })), id);

// every boon at once, then each alone, runs clean
{
  const ids = world(2, 0);
  const all = Object.values(D.BOONS).flatMap(b => b.fx(b.v[2]));
  for (const triggers of [all, ...Object.values(D.BOONS).map(b => b.fx(b.v[0]))]) {
    const b = A.make({ floor: 8, seed: 5, party: ids.map(C.fighter), powers: ['smite', 'mend'], custom: { name: 'x', kind: 'normal', objective: 'slay', act: 1, waves: [['windfall', 'bogroot', 'mossnurse'], ['reedling']], triggers, hp: {} } });
    A.auto(b, true);
    let n = 0;
    while (!b.over) { A.step(b); assert(++n < 1200); }
    for (const u of b.units) assert(Number.isFinite(u.hp + u.shield + u.energy + u.x), JSON.stringify(triggers));
  }
}

// the same run, saved and reloaded along the way, goes the same way
assert.strictEqual(descend(3, 2, true, true).log, descend(3, 2, true, false).log);

// leaving keeps what was found; full pay only for the first three a day
{
  const ids = world(4, 0);
  assert.strictEqual(U.start(ids, NOW), '');
  Sim.S.g.under.run.loot.faith = 100;
  const faith = Sim.S.g.res.faith, out = U.leave(NOW);
  assert(out.share === 1 && Sim.S.g.res.faith === faith + 100);
  Object.assign(Sim.S.g.under, { day: '2027-01-01', done: 3 });
  U.start(ids, NOW); Sim.S.g.under.run.loot.faith = 100;
  assert.strictEqual(U.leave(NOW).reward.faith, 40);
  Sim.S.g.floor.best = 5;
  assert(U.open() && U.start(ids, NOW));
}

{ // the party may climb the Stair during a descent. Whoever dies there does not come back down here, and when nobody is left the descent is over
  const faith = () => Sim.S.g.res.faith, die = id => C.kill(id, 9, 'fell', NOW), begin = seed => { const ids = world(seed, 0); assert.strictEqual(U.start(ids, NOW), ''); Object.assign(Sim.S.g.under.run, { fights: 1 }).loot.faith = 100; return ids; };
  let ids = begin(4); die(ids[0]); assert(!U.ended()); const got = U.enter(U.choices()[0].id, NOW);
  assert.deepStrictEqual(got.battle.party, ids.slice(1), 'the dead stay out of the next fight');
  got.battle.over = true; for (const u of got.battle.units) if (u.side === 'us') { u.hp = 0; u.state = 'down'; }
  let was = faith(); U.settleFight(got.battle, NOW); let out = U.finish(NOW); assert(out.result === 'loss' && out.dead === 1 && !out.lost && faith() === was + out.reward.faith && out.reward.faith > 0, 'the others carry it up');
  ids = begin(4); U.enter(U.choices()[0].id, NOW); ids.forEach(die); was = faith(); // in front of an open door
  assert(!U.fight() && !U.choices().length && U.leave(NOW) === null && U.ended()); out = U.finish(NOW);
  assert(out.lost && out.dead === ids.length && faith() === was && !Object.values(out.reward).some(Boolean) && !Sim.S.g.under.run, 'nobody left to carry it up'); assert(!U.ended());
  ids = begin(4); Sim.S.g.under.run.hp[ids[0]] = 0; ids.slice(1).forEach(die); was = faith(); // the only one alive had already fallen down here
  assert(U.ended()); out = U.finish(NOW); assert(!out.lost && faith() === was + 100 && !C.descending(ids[0]));
  ids = begin(4); const star = C.get(ids[0]); star.kind = 'legend'; ids.slice(1).forEach(die); assert(!U.ended() && C.descending(star.id)); die(star.id); was = faith(); // a legend does not die, but is sent away to recover
  assert(C.get(star.id).away > NOW && !C.descending(star.id) && U.ended()); out = U.finish(NOW); assert(out.lost && faith() === was, 'a fallen legend carries nothing up');
}

const [smart, random, d5, d10, d20, strong] = rows;
assert(smart.win >= 0.4 && smart.win <= 0.78, 'depth 0 ' + smart.win);
assert(smart.win >= random.win + 0.04, 'picks should matter');
assert(d5.win < smart.win && d10.win <= d5.win && d20.win <= d10.win, 'deeper is harder');
assert(strong.win >= 0.2 && strong.win <= 0.93, 'the bottom is for the strong, but it can be beaten: ' + strong.win);
{ // changes to the Stair must not reach down here, neither through the foes nor through smite and hazards
  const b = A.make({ floor: 48, party: [], seed: 1, custom: { name: 'x', kind: 'normal', objective: 'slay', act: 5, waves: [['glazier']], triggers: [], hp: {}, blow: Balance.underBlow(48) } });
  assert(b.units.find(u => u.id === 'glazier').max === Math.round(Balance.foe(48, false).hp * 0.75) && b.blow.hp === Balance.underBlow(48).hp && A.make({ floor: 48, party: [], seed: 1 }).blow.hp === Balance.foe(48).hp);
  for (const n of [3, 10]) assert(Math.abs(Balance.underBlow(n).hp - Balance.foe(n, false).hp) < 1e-6);
  for (const n of [12, 30, 100, 130]) assert(Math.abs(Balance.foe(n, false).hp / Balance.underBlow(n).hp - 1.08) < 0.005, 'the Undercroft keeps its own numbers');
}
{ // the damage counted against a Titan is the number that is saved
  const g = Sim.S.g; g.titan = { week: Meta.weekKey(NOW), best: 0, tries: 0, claimed: [] };
  const ids = C.callFree(3, NOW).map(x => x.id), b = A.make({ titan: 5, party: ids.map(C.fighter), seed: 3 }); while (!b.over) A.step(b);
  A.settle(b, NOW); assert(b.damage > 0 && g.titan.best === A.done(b).damage);
}
console.log('under ok');
