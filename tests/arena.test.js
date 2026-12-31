// Run: node tests/arena.test.js   (pass floors as "1,10,20" to print only those, FAST=1 to skip the assertions)
const assert = require('assert');
const Sim = require('../src/sim.js');
const Balance = require('../src/balance.js');
const H = require('../src/data-heroes.js');
const C = require('../src/champs.js');
const T = require('../src/data-tower.js');
const A = require('../src/arena.js');

const COMPS = [ // a mix of good and careless line-ups
  ['warden', 'blade', 'hunter', 'mender', 'ember'], ['warden', 'mender', 'ember', 'blade', 'hunter'], ['blade', 'warden', 'oracle', 'hunter', 'lancer'],
  ['lancer', 'shade', 'mender', 'warden', 'ember'], ['blade', 'hunter', 'ember', 'shade', 'oracle'], ['warden', 'lancer', 'hunter', 'mender', 'shade'],
];
const ANY = Object.keys(H.SKILLS).filter(id => H.SKILLS[id].kind === 'any' && !H.SKILLS[id].gear);
const own = (cls, kind) => Object.keys(H.SKILLS).find(id => H.SKILLS[id].cls === cls && H.SKILLS[id].kind === kind);
// the champions Balance.target describes: no gear, no trait stats, star rounded up for some of the party
function fighters(n, seed) {
  const t = Balance.target(n), comp = COMPS[seed % COMPS.length];
  return comp.slice(0, t.party).map((cls, i) => {
    // gear, legends and perks are worth about this much on top of the bare curve by floor n
    // legends arrive after 10 all at once: measured, the bot's party on 15 and 20 is that much stronger than the straight line
    const kit = 1 + Math.min(1, n / 30) * 0.8 + (n > 10 && n <= 20 ? 0.25 : 0);
    const s = Balance.champ(t.lvl, t.star), c = H.CLASSES[cls], star = Math.floor(t.star) + (i / t.party < t.star % 1 ? 1 : 0);
    const skills = [own(cls, 'class')];
    // the third star teaches one; assume battles have taught a first by floor 20 and a second by 40
    const back = c.range > 100, pool = ANY.filter(id => (!H.SKILLS[id].cls || H.SKILLS[id].cls === cls) && !(back && H.SKILLS[id].fx.target === 'self'));
    for (let j = 0; j < (star >= 3) + (n >= 20) + (n >= 40); j++) skills.push(pool[(seed * 7 + i + j * 9) % pool.length]);
    if (star >= 5) skills.push(own(cls, 'ult'));
    return { id: i + 1, name: cls, cls, star, lvl: t.lvl, row: c.row, morale: 70, loyalty: 60, bonds: { 1: 50 }, traits: ['brave', 'curious'],
      stats: { ...s, hp: Math.round(s.hp * c.hp * kit), atk: s.atk * c.atk * kit, def: s.def * c.def * kit, spd: s.spd * c.spd, range: c.range, haste: c.haste }, skills };
  });
}
const powers = n => Object.keys(T.POWERS).filter(id => T.POWERS[id].floor <= n);
function play(n, seed) {
  const b = A.make({ floor: n, party: fighters(n, seed), seed: seed * 7919 + n, powers: powers(n) });
  A.auto(b, true);
  let guard = 0;
  while (!b.over) { A.step(b); assert(++guard <= 1000, `floor ${n} never ends`); }
  for (const u of b.units) assert(Number.isFinite(u.x + u.y + u.hp + u.energy + u.shield), `NaN on floor ${n}: ${JSON.stringify(u)}`);
  assert(Number.isFinite(b.damage + b.energy));
  return b;
}
const run = (n, k = 40) => {
  let win = 0, time = 0, deaths = 0, out = 0;
  for (let s = 0; s < k; s++) { const b = play(n, s), r = A.done(b); win += r.win; time += r.time; deaths += r.dead.length; out += !b.timeLeft && b.info.objective !== 'hold'; }
  return { floor: n, win: +(win / k).toFixed(2), time: +(time / k).toFixed(1), deaths: +(deaths / k).toFixed(2), timeouts: out, objective: A.floorInfo(n).objective };
};
const only = process.argv[2]?.split(',').map(Number);
const start = Date.now(), rows = (only || [1, 2, 3, 4, 5, 10, 15, 20, 30]).map(n => run(n));
console.table(rows);
console.log(rows.length * 40, 'battles in', Date.now() - start, 'ms');
if (process.env.FAST) process.exit(0);

// data
assert.strictEqual(T.ACTS.length, 10);
assert.strictEqual(new Set(T.INTROS).size, 100);
assert.deepStrictEqual(Object.values(T.POWERS).map(p => p.floor), [1, 2, 4, 6, 9, 12]);
for (const a of T.ACTS) {
  assert(a.enemies.length >= 4 && new Set(a.enemies.map(id => T.ENEMIES[id].role)).size === a.enemies.length, a.id + ' roles');
  for (const id of [...a.enemies, a.elite]) assert(T.ENEMIES[id].look.shape, id);
  assert(T.BOSSES[a.boss].look && T.BOSSES[a.boss].lines.length >= 2 && !T.ENEMIES[a.boss]);
}
for (const d of [...Object.values(T.ENEMIES), ...Object.values(T.BOSSES)]) for (const m of d.mech || []) for (const id of [m.into, m.enemy]) if (id) assert(T.ENEMIES[id], 'unknown ' + id);
for (let n = 1; n <= 230; n++) {
  const i = A.floorInfo(n);
  assert.deepStrictEqual(i, A.floorInfo(n));
  assert(i.waves.every(w => w.length && w.every(id => T.ENEMIES[id] || T.BOSSES[id])), 'waves ' + n);
}

// each extra skill brings energy of its own; a passive one needs none
{
  const energy = skills => { const b = A.make({ floor: 5, party: [{ ...fighters(5, 0)[0], skills }], seed: 1 }); A.step(b); return b.units[0].energy; }, k = own('warden', 'class');
  assert(energy([k, 'shout']) > energy([k]) && energy([k, 'goodarm']) === energy([k]));
}

// every skill runs
for (const [id, k] of Object.entries(H.SKILLS)) {
  if (k.fx.type === 'passive') continue;
  const party = fighters(20, 0).map(f => ({ ...f, skills: [id] }));
  const b = A.make({ floor: 20, party, seed: 3 });
  for (let i = 0; i < 300 && !b.over; i++) { for (const u of b.units) u.energy = 100; A.step(b); }
  for (const u of b.units) assert(Number.isFinite(u.x + u.y + u.hp + u.shield), 'skill ' + id);
}

// determinism, and a battle survives a JSON round trip
const sig = b => JSON.stringify([b.tick, b.damage, b.units.map(u => [u.x, u.y, u.hp, u.state])]);
assert.strictEqual(sig(play(15, 3)), sig(play(15, 3)));
{
  const a = A.make({ floor: 10, party: fighters(10, 1), seed: 5, powers: powers(10) });
  for (let i = 0; i < 60; i++) A.step(a);
  const c = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 100; i++) { A.step(a); A.step(c); }
  assert.strictEqual(sig(a), sig(c));
}

// god powers, withdrawal, titan
{
  const b = A.make({ floor: 20, party: fighters(20, 0), seed: 9, powers: powers(20) });
  b.energy = 100;
  const foe = b.units.find(u => u.side === 'them');
  assert(A.cast(b, 'smite', foe.x, foe.y));
  assert(!A.cast(b, 'refuse'), 'nobody is down');
  A.step(b);
  assert(b.ev.some(e => e.k === 'power'), 'events from casts reach the view');
  const u = b.units.find(x => x.side === 'us');
  u.state = 'down'; u.bleed = 50; b.downed.push(u.id);
  A.withdraw(b);
  const r = A.done(b);
  assert(r.withdrew && !r.win && r.dead.length + r.saved.length === 1);
  { // when somebody dies the one who loved them best speaks, alone, and only once it is too late to save them
    const f = A.make({ floor: 12, party: fighters(12, 1).map(c => ({ ...c, bonds: { 1: c.id === 3 ? 90 : 60 } })), seed: 5, powers: [] }), one = f.units.find(x => x.id === 1 && x.side === 'us'), said = [];
    for (const x of f.units) if (x.side === 'us') x.hp = x.max = 1e6;
    one.state = 'down'; one.hp = 0; one.bleed = 5;
    for (let i = 0; i < 12; i++) { A.step(f); if (one.state === 'down') assert(!f.ev.some(e => e.text === 'allydeath'), 'mourned while still alive'); said.push(...f.ev.filter(e => e.text === 'allydeath')); }
    assert(one.state === 'dead' && new Set(said).size === 1 && said[0].id === 3 && said[0].who === 1, JSON.stringify(said));
  }
  const t = A.make({ titan: true, party: fighters(30, 0), seed: 4, powers: powers(30) });
  A.auto(t, true);
  while (!t.over) A.step(t);
  assert(A.done(t).damage > 0 && !A.done(t).dead.length && t.t <= 60.01);
}

// settle against the real champions module: once only, legends survive, trial before best moves
{
  Sim.create(7);
  const g = Sim.S.g = { res: { faith: 1e6, essence: 0, ore: 0, sigil: 0, echo: 0 }, champs: {}, order: [], nextId: 1, dead: [], party: [], formation: {}, gear: {}, nextGear: 1,
    floor: { best: 0, stars: {}, tries: {} }, build: { circle: 1, barracks: 1 }, pity: { three: 0, four: 0 }, calls: 0, seen: 0 };
  const ids = C.call(3, 0).map(x => x.id);
  C.setParty(ids);
  const b = A.make({ floor: 1, party: ids.map(C.fighter), seed: 3, powers: ['smite'] });
  A.auto(b, true);
  while (!b.over) A.step(b);
  assert(b.win);
  const before = g.res.faith, out = A.settle(b, 1000);
  assert(out.first && g.res.faith === before + Balance.reward(1).faith && g.floor.best === 1 && g.champs[ids[0]].trial && g.champs[ids[0]].xp + g.champs[ids[0]].lvl > 1);
  assert.strictEqual(A.settle(b, 2000), out);
  // the fight trained them: everybody who came home, and what they used
  for (const id of ids) { const u = b.units.find(v => v.id === id), t = out.grown[id]; assert(t.up.hp > 0 && !!t.up.atk === !!(u.dealt || u.healed) && !!t.up.def === !!u.took && g.champs[id].wins === 1); }
  assert(b.units.some(u => u.dealt > 0) && b.units.some(u => u.took > 0));
  const was = JSON.stringify(ids.map(id => g.champs[id].train)), quit = A.make({ floor: 1, party: ids.map(C.fighter), seed: 4 });
  for (let i = 0; i < 80; i++) A.step(quit); A.withdraw(quit);
  assert.deepStrictEqual(A.settle(quit, 3000).grown, {}); assert.strictEqual(JSON.stringify(ids.map(id => g.champs[id]?.train)), was, 'a retreat teaches nothing');
  assert.strictEqual(g.res.faith, before + Balance.reward(1).faith);
  // a lost floor: souls go to the memorial, legends only rest
  g.champs[ids[0]].kind = 'legend';
  const l = A.make({ floor: 1, party: ids.map(C.fighter), seed: 2 });
  for (const u of l.units) if (u.side === 'us') { u.hp = 0; u.state = 'down'; u.bleed = 1; }
  A.step(l);
  assert.deepStrictEqual(A.settle(l, 5000).grown, {}, 'the fallen learn nothing');
  assert(g.champs[ids[0]].away > 5000 && !g.champs[ids[1]] && g.dead.length === 2);
}

// the real Meta accepts what settle sends it and pays once
{
  require('../src/data-meta.js'); const Meta = require('../src/meta.js');
  Sim.create(11);
  Sim.S.g = Meta.fresh(0);
  const g = Sim.S.g; g.res.faith = 1000;
  const ids = C.call(3, 0).map(x => x.id);
  const fight = lose => {
    const b = A.make({ floor: 1, party: ids.map(C.fighter).filter(Boolean), seed: 3 });
    if (lose) for (const u of b.units) if (u.side === 'us') { u.hp = 0; u.state = 'down'; u.bleed = 1; }
    while (!b.over) A.step(b);
    return [b, A.settle(b, 1000)];
  };
  const faith = g.res.faith, dust = Sim.S.dust || 0, [w, out] = fight(false);
  A.settle(w, 2000);
  assert(w.win && out.rewards.faith > 0 && g.res.faith >= faith + out.rewards.faith && Sim.S.dust === dust + out.rewards.dust && g.floor.best === 1);
  fight(true);
  assert(g.dead.length === 3 && g.floor.best === 1);
}

// the secret heart only tilts chances: kind is sometimes paid more, cruel sometimes meets a stronger boss, and nothing shows it
{
  const Meta = globalThis.Meta, H = globalThis.MetaData.HEART; Sim.create(12); Sim.S.g = Meta.fresh(0);
  const g = Sim.S.g, party = C.callFree(3, 0).map(r => C.fighter(r.id)), many = 1500; g.floor.best = 40;
  const ratios = floor => Array.from({ length: many }, (_, i) => { const b = A.make({ floor, party, seed: i * 7919 + 1 }); b.over = b.win = true; const s = b.grudge; return { s, k: A.settle(b, 0).rewards.essence / A.pays(floor, false).essence }; });
  const top = 1 + H.sway + 0.02, mean = l => l.reduce((a, x) => a + x.k, 0) / l.length, set = o => Object.assign(g.stats, { offered: 0, deaths: 0, released: 0, unwilling: 0, saved: 0 }, o);
  set({ released: 5, saved: 20 }); const kind = Meta.heart(); assert(kind >= 0.7 && Meta.heart(true) < kind, 'a death in the fight itself counts');
  const low = ratios(19), good = ratios(20), lucky = good.filter(x => x.k > top).length / many;
  assert(low.every(x => x.k <= top && x.k >= 1 - H.sway - 0.02 && x.s === 1) && Math.abs(mean(low) - 1) < 0.02, 'nothing before floor 20');
  assert(lucky > 0.02 && lucky < 0.12 && good.every(x => x.s === 1 && x.k > 0.8) && new Set(good.map(x => x.k)).size > 20, 'a chance, never a fixed share: ' + lucky);
  set({ offered: 1 }); const one = Meta.heart(); set({ offered: 10 }); assert(Meta.heart() === -1 && one < 0 && one > -0.2, 'it darkens little by little');
  const bad = ratios(20), hard = bad.filter(x => x.s > 1); assert(hard.length > many * 0.13 && hard.length < many * 0.23 && hard.every(x => x.s <= 1.21));
  assert(mean(hard) > 1.15 && Math.abs(mean(bad.filter(x => x.s === 1)) - 1) < 0.03, 'a stronger boss pays more, and nothing is taken away');
  assert(ratios(21).every(x => x.s === 1), 'only bosses');
  set({ offered: 1, released: 3 }); assert(Meta.heart() >= 0, 'it can be made good again');
  const seen = A.make({ floor: 20, party, seed: 3 }); seen.over = seen.win = true; assert(!/grudge|fortune|heart|cruel/i.test(JSON.stringify([A.settle(seen, 0).rewards, Object.keys(g), Object.keys(g.stats)])), 'nothing gives it away');
}

// every boss can be beaten at target strength, and endless floors end
if (!only) {
  const bosses = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(n => run(n, 12));
  console.table(bosses);
  for (const r of bosses) assert(r.win > 0, 'boss never beaten on floor ' + r.floor);
  play(150, 1); // the endless keeps rising: only has to end
  const endless = [110, 120].map(n => run(n, 12));
  console.table(endless);
  for (const r of endless) assert(r.win > 0, 'endless floor never beaten: ' + r.floor);
  for (const floor of [10, 60]) {
    const dmg = Object.keys(T.BOSSES).map((_, titan) => { const b = A.make({ titan, floor, party: fighters(floor, 0), seed: 4 }); while (!b.over) A.step(b); return A.done(b).damage; });
    console.log('titan damage at floor', floor, dmg.join(' '));
    assert(Math.min(...dmg) > 0);
  }
  assert.strictEqual(A.make({ titan: { week: '2027-W01', name: 'Mount Regret' }, party: fighters(10, 0), seed: 1 }).info.boss, A.make({ titan: { week: '2027-W01', name: 'Mount Regret' }, party: fighters(10, 0), seed: 2 }).info.boss);
}

// the advised power keeps up with the foes: a party well above it nearly always wins high up, and one well below it does not
{
  for (let n = 71; n <= 220; n++) assert(A.floorInfo(n + 100).power > A.floorInfo(n).power * 3 && (n % 10 || A.floorInfo(n + 10).power > A.floorInfo(n).power * 1.1), 'the advice stands still at floor ' + n);
  const odds = k => { let win = 0, all = 0;
    for (const n of [90, 100, 110, 125, 150]) for (let s = 0; s < 12; s++, all++) {
      const party = fighters(n, s), mine = party.reduce((p, f) => p + Balance.power({ ...f.stats, crit: 0.06, critDmg: 1.6 }) * (1 + Balance.skillPower * (f.skills.length - 2)), 0), m = k * A.floorInfo(n).power / mine;
      for (const f of party) Object.assign(f.stats, { hp: f.stats.hp * m, atk: f.stats.atk * m, def: f.stats.def * m });
      const b = A.make({ floor: n, party, seed: s * 7919 + n, powers: powers(n) }); A.auto(b, true); while (!b.over) A.step(b); win += !!b.win; }
    return win / all; };
  const high = odds(1.4), low = odds(0.5); /* these stand-ins know more skills than the number credits them for */ console.log('floors 90 to 150: 1.4 x advised wins', high.toFixed(2) + ', 0.5 x wins', low.toFixed(2));
  assert(high > 0.85 && low < 0.45, 'the risk labels are not honest high up');
}

// loose on purpose, Balance is still moving: the opening is safe and nothing later is a walkover or a wall
for (const r of rows) {
  if (r.floor <= 4) assert(r.win > 0.9 && r.time >= 8 && r.time <= 45, 'early floor ' + JSON.stringify(r));
  else if (r.floor % 10 === 0) assert(r.win > 0 && r.time >= 15, 'boss floor ' + JSON.stringify(r));
  else assert(r.win > 0, 'floor ' + JSON.stringify(r));
}
// helpers called up in a fight need a face, or drawing them throws every frame
{
  const party = fighters(10, 1).map(f => ({ ...f, look: { skin: 1, hair: 1, sex: 'f' }, skills: ['pigeons'] })), b = A.make({ floor: 10, party, seed: 5, powers: powers(10) });
  for (let i = 0; i < 600 && !b.over && !b.units.some(u => u.summon && u.side === 'us'); i++) A.step(b);
  const s = b.units.filter(u => u.summon && u.side === 'us'); assert(s.length && s.every(u => u.look), 'a helper has no look');
}
// battle experience in the fight: energy, own moves, known enemies, marked ground, finishing off, rolling with blows
{
  const mk = (n, o, seed = 3) => A.make({ floor: n, party: fighters(n, seed).map(f => ({ ...f, ...o })), seed, powers: [] }), us = b => b.units.filter(u => u.side === 'us');
  assert(us(mk(12, {})).every(u => u.energy === 0 && u.rank === 0) && us(mk(12, { rank: 3 })).every(u => u.energy === 0 && u.rank === 3));
  // the same people and the same fights: each step up wins more
  const wins = o => { let w = 0; for (let s = 0; s < 40; s++) { const b = mk(17, o, s); A.auto(b, true); while (!b.over) A.step(b); w += !!b.win; } return w; };
  const kinds = Object.fromEntries(A.floorInfo(17).enemies.map(e => [e, 6])), none = wins({}), some = wins({ rank: 2 }), all = wins({ rank: 4, knows: kinds }), known = wins({ knows: kinds });
  console.log('floor 17, 40 fights: untried', none, 'seasoned', some, 'master who knows them', all, 'untried who knows them', known);
  assert(all > some && some > none && known > none);
  // a bomb on the floor: the seasoned are off it before it goes, the others stand and take it; also in the corners and on a flooded lane
  for (const z of [{ x: 300, y: 200, r: 60 }, { x: 40, y: 75, r: 60 }, { x: 500, y: 80, r: 55, lane: true }, { x: 500, y: 390, r: 55, lane: true }]) for (const rank of [0, 2]) {
    const b = mk(12, { rank }), u = us(b)[0]; b.units = b.units.filter(v => v === u || v.side === 'them'); for (const v of b.units) if (v !== u) { v.x = 900; v.y = 230; v.stats.spd = 0; v.stats.atk = 0; }
    for (let i = 0; i < 5; i++) A.step(b); Object.assign(u, { x: z.x, y: z.y, state: 'idle' }); u.stats.spd = Math.max(u.stats.spd, 60);
    b.zones.push({ ...z, kind: z.lane ? 'flood' : 'bomb', life: 18, max: 18, dmg: 1 }); const at = b.zones.at(-1); for (let i = 0; i < 17; i++) A.step(b);
    const on = z.lane ? Math.abs(u.y - z.y) <= z.r : Math.hypot(u.x - z.x, u.y - z.y) <= z.r; if (rank) assert(!on && at.life > 0, 'still on marked ground ' + JSON.stringify(z)); }
}
{ // the lantern and the cart can be lost: enemies run for them, past people who cannot stop them, and a taunt holds them back
  for (const n of [42, 27]) {
    const mk = () => { const b = A.make({ floor: n, party: Array.from({ length: 5 }, (_, i) => ({ id: 900 + i, name: 'P' + i, cls: 'blade', look: {}, stats: { hp: 1e7, atk: 1, def: 0, spd: 40, range: 40, haste: 1, crit: 0, critDmg: 1.5 }, skills: [], traits: [] })), seed: 7 }); assert(b.prop, 'floor ' + n); return b; };
    const run = b => { for (let i = 0; i < 3000 && !b.over; i++) { A.step(b); if (b.held) for (const u of b.units) if (u.side === 'them') u.buffs = [{ k: 'taunt', v: b.units[0].uid, left: 9, by: 0 }]; } return A.done(b); };
    const open = mk(), r = run(open); assert(!r.win && open.prop.hp <= 0 && open.t < 60 && !r.dead.length, open.prop.kind + ' never broke');
    const held = mk(); held.held = true; run(held); assert.strictEqual(held.prop.hp, held.prop.max, 'a taunt keeps them off the ' + held.prop.kind);
  }
}
// a weaker tune from the same piper must not take the better one away
{
  const mk = (id, cls, skills) => ({ id, name: cls, cls, star: 5, lvl: 30, row: 1, morale: 70, loyalty: 70, bonds: {}, traits: [], stats: { hp: 4000, atk: 100, def: 20, spd: 60, crit: 0, critDmg: 1.5, range: 250, haste: 1 }, skills });
  const b = Arena.make({ floor: 12, party: [mk(1, 'piper', ['encore', 'march']), mk(2, 'warden', [])], seed: 5, powers: [] }), piper = b.units.find(u => u.cls === 'piper'), other = b.units.find(u => u.cls === 'warden');
  for (let i = 0; i < 60; i++) Arena.step(b);
  for (const u of b.units) if (u.side === 'them') { u.hp = u.max = 1e6; u.stats.atk = 1; }
  let both = false; for (let i = 0; i < 60; i++) { if (i % 20 === 0) piper.energy = 100; Arena.step(b); const l = other.buffs.filter(f => f.k === 'atk' && f.by === piper.uid).map(f => f.v); both ||= l.includes(0.28) && l.includes(0.14); }
  assert(both, 'the stronger tune stays while the weaker one runs');
}
console.log('arena ok');
