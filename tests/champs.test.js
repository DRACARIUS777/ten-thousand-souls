// Run: node tests/champs.test.js
const assert = require('assert');
const Sim = require('../src/sim.js'); require('../src/balance.js'); const H = require('../src/data-heroes.js'), C = require('../src/champs.js');

const fallen = [], die = Sim.fallen;
Sim.fallen = (id, how) => { fallen.push([id, how]); return die(id, how); };
Sim.create(7);
const g = Sim.S.g = { res: { faith: 1e7, essence: 1e7, ore: 1e6, sigil: 2, echo: 0 }, champs: {}, order: [], nextId: 1, dead: [], party: [], formation: {}, gear: {}, nextGear: 1,
  floor: { best: 0 }, build: { circle: 1, barracks: 1, forge: 1 }, pity: { three: 0, four: 0 }, calls: 0, seen: 0 };

// tables
assert.equal(Object.keys(H.CLASSES).length, 8);
const skills = Object.values(H.SKILLS);
for (const c in H.CLASSES) for (const k of ['class', 'ult']) assert.equal(skills.filter(s => s.cls === c && s.kind === k).length, 1, c + ' ' + k);
assert(skills.filter(s => s.kind === 'any' && !s.gear).length >= 20);
for (const [job] of Sim.JOBS) assert(Object.keys(H.JOB_CLASS[job]).every(c => H.CLASSES[c]), job);
for (const s of ['weapon', 'armor', 'charm']) assert(H.GEAR[s].length >= 6);
assert.equal(Object.keys(H.UNIQUES).length, 20);
for (const u of Object.values(H.UNIQUES)) assert(H.GEAR[u.slot].some(b => b.id === u.base), u.name);
for (const c of Sim.CHARS) assert(H.CLASSES[H.LEGEND_CLASS[c.key]], c.key);
let lines = 0;
for (const set of Object.values(H.LINES)) for (const [k, v] of Object.entries(set)) {
  assert(['any', 'low', 'high', 'kid', 'spouse'].includes(k) || H.TRAITS[k], k); lines += v.length;
  for (const s of v) for (const m of s.match(/\{\w+\}/g) || []) assert(['{kid}', '{spouse}', '{home}', '{job}', '{ally}'].includes(m), s);
}
assert(lines >= 250 && Object.keys(H.LINES).length === 12);

// calling, pity, cap
assert.equal(C.cap(), 16);
const got = C.call(10, 0);
assert(got.length === 10 && got.some(r => r.star >= 3) && g.res.faith === 1e7 - Balance.call.ten);
assert(C.list().every(c => Sim.S.people[c.pid].away && c.pot >= c.star && c.pot <= 7 && C.ceiling(c.id) > 0));
assert.equal(C.call(10, 0), null, 'roster full');
assert(C.callNamed(Sim.candidates().id, 0) && g.res.sigil === 1);
let fours = 0, gap = 0;
for (let i = 0; i < 30; i++) {
  for (const c of C.list().slice(3)) C.release(c.id, 0);
  for (const r of C.call(10, 0)) { gap++; if (r.star === 4) { assert(gap <= 50); gap = 0; fours++; } }
}
assert(fours > 0);

// growth
const [a, b, c, d] = C.list(); a.star = 2; a.pot = 4; a.lvl = 1; a.xp = 0;
assert(C.feed(a.id, 1e6).levels === 19 && a.lvl === 20 && C.ceiling(a.id) > C.power(a.id));
assert.equal(C.canPromote(a.id), ''); assert(C.promote(a.id) && a.star === 3);
assert(a.skills.length >= 2);

// gear
const before = C.power(a.id), gid = C.makeGear('weapon', 2, 10);
assert(C.equip(a.id, gid) && C.power(a.id) > before);
assert(C.upgradeGear(gid).ok && g.gear[gid].lvl === 1);
assert.equal(C.salvage([gid]), 0, 'worn gear is kept');
const uid = C.makeGear('charm', 4, 20, 'spare_key'); C.equip(a.id, uid);
assert(C.fighter(a.id).skills.includes('u_spare_key'));
assert(C.unequip(a.id, 'charm') && C.salvage([uid]) > 0);

// party
g.floor.best = 10;
const party = C.autoParty(0);
assert(party.length >= 3 && party.length <= 5);
for (const id of party) { const s = C.stats(id); for (const k of ['hp', 'atk', 'def', 'spd', 'crit', 'critDmg', 'range', 'haste', 'power']) assert(s[k] > 0, k); }
b.morale = 10; b.loyalty = 30; assert(C.ready(b.id, 0));
C.wound(c.id, 60000, 0); assert(C.ready(c.id, 0));

// every line fills in
for (const m in H.LINES) for (let i = 0; i < 40; i++) { const s = C.line(a.id, m); assert(s && !s.includes('{'), m + ': ' + s); }

// legends
Sim.S.roster.winter = { st: 'ready', city: 0, battle: 0 };
const lid = C.addLegend('winter', 0);
assert.equal(C.addLegend('winter', 0), lid); assert.equal(C.get(lid).star, 6);
assert.equal(C.kill(lid, 3, 'a beast', 0), null); assert(C.get(lid).away > 0 && !fallen.some(f => f[0] == null));

// loss
Sim.S.people[d.pid].partner = a.pid; Sim.S.people[a.pid].partner = d.pid; C.bond(a.id, d.id, 80); d.morale = 90; d.loyalty = 90;
const echo = g.res.echo, pid = a.pid;
assert(C.kill(a.id, 7, 'a floor beast', 0).died.floor === 7);
assert(!C.get(a.id) && fallen.some(f => f[0] === pid) && d.morale < 60 && d.loyalty < 75 && g.res.echo > echo && d.bonds[a.id] === undefined);
assert(g.gear[gid].who === null);
assert(C.line(d.id, 'allydeath'));
const loy = d.loyalty, out = C.offer(d.id, [b.id, lid, d.id], 0);
assert(out.xp > 0 && !C.get(b.id) && C.get(lid) && d.loyalty < loy);
assert(C.release(d.id, 0));

// free calls, legend sync, effects from Meta
const full = C.list().length; g.build.barracks = 0; const seenGear = [];
globalThis.Meta = { effect: n => ({ forgeMax: 0, defMul: 2, critAdd: 0.1, callDiscount: -0.2, rosterCap: 100, callOdds: 1 })[n] ?? 1, emit: (t, x) => { if (t === 'gear') seenGear.push(x); }, can: () => true, pay: c => { g.res.faith -= c.faith || 0; return true; } };
const faithWas = g.res.faith, free = C.callFree(20, 0, { minStar: 3, family: true });
assert(free.length === 20 && free.every(r => r.star >= 3) && g.res.faith === faithWas && C.list().length === full + 20);
assert(free.every(r => { const p = Sim.S.people[C.get(r.id).pid]; return p.partner != null && p.kids.length; }));
assert(C.call(1, 0) && g.res.faith === faithWas - Math.round(Balance.call.one * 1.2));
const x = free[0].id, hard = C.stats(x), piece = C.makeGear('armor', 1, 1);
assert(seenGear.length === 1 && seenGear[0].gid === piece && !C.upgradeGear(piece).ok);
delete globalThis.Meta;
assert(hard.def > C.stats(x).def * 1.9 && hard.crit > C.stats(x).crit + 0.09);
Sim.S.roster.lamp = { st: 'ready' };
assert.equal(C.syncLegends(0).length, 1); assert.equal(C.syncLegends(0).length, 0);
JSON.parse(JSON.stringify(g));
console.log('champs ok:', lines, 'lines,', skills.length, 'skills');
