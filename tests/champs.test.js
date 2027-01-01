// Run: node tests/champs.test.js
const assert = require('assert');
const Sim = require('../src/sim.js'); require('../src/balance.js'); const H = require('../src/data-heroes.js'), C = require('../src/champs.js');

const fallen = [], die = Sim.fallen;
Sim.fallen = (id, how) => { fallen.push([id, how]); return die(id, how); };
Sim.create(7);
const g = Sim.S.g = { res: { faith: 1e7, essence: 1e7, ore: 1e6, sigil: 2, echo: 0 }, champs: {}, order: [], nextId: 1, dead: [], party: [], formation: {}, gear: {}, nextGear: 1,
  floor: { best: 0 }, build: { circle: 1, barracks: 1, forge: 1 }, pity: { three: 0, four: 0 }, calls: 0, seen: 0 };

// tables
assert.equal(Object.keys(H.CLASSES).length, 12); for (const c of Object.values(H.CLASSES)) assert([0, 1, 2].includes(c.row), c.name);
const skills = Object.values(H.SKILLS);
for (const c in H.CLASSES) for (const k of ['class', 'ult']) assert.equal(skills.filter(s => s.cls === c && s.kind === k).length, 1, c + ' ' + k);
assert(skills.filter(s => s.kind === 'any' && !s.gear && !s.cls).length >= 20); for (const c in H.CLASSES) assert.equal(skills.filter(s => s.cls === c && s.kind === 'any').length, 2, c);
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
assert(lines >= 250 && Object.keys(H.LINES).length === 13 + Object.keys(H.FEELINGS).length);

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

// some are born adept; fighting trains what was used, up to a limit that grows with the level
{
  const born = Object.keys(H.ADEPT).indexOf('atk') * 997, mk = (seed, o = {}) => { const [r] = C.callFree(1, 0), x = C.get(r.id); return Object.assign(x, { seed, star: 2, pot: 4, lvl: 20, skills: x.skills.slice(0, 1), traits: [], morale: 60, fought: null /* as usual for the level */, from: { ...x.from, stays: '' } }, o); };
  const n = mk(14 * 997), ad = mk(born), many = Array.from({ length: 3000 }, (_, i) => C.adept({ seed: i * 7919 })).filter(Boolean).length;
  assert(!C.adept(n) && C.adept(ad) === 'atk' && many > 800 && many < 1200, 'about a third');
  // good in a fight from birth: about three in eight, and the numbers say so
  const share = Array.from({ length: 3000 }, (_, i) => C.gift({ kind: 'soul', seed: i * 100003 * 3 + 5 })).filter(Boolean).length; assert(share > 950 && share < 1300 && !C.gift(n), 'gifts ' + share);
  const strong = mk(14 * 997), heavy = Object.keys(H.GIFTS).indexOf('heavy') + 10; strong.seed = Math.ceil(heavy * 100003 / 997) * 997; assert.equal(C.gift(strong), 'heavy'); strong.cls = n.cls; assert(C.stats(strong.id).atk > C.stats(n.id).atk * 1.05);
  // a skill that belongs to a class is only ever offered to that class
  for (const cls in H.CLASSES) { strong.cls = cls; assert(C.lessons(strong).every(id => !H.SKILLS[id].cls || H.SKILLS[id].cls === cls) && C.lessons(strong).some(id => H.SKILLS[id].cls === cls), cls); }
  const was = C.stats(n.id), one = C.practise(n.id, { hp: 0, atk: 1, def: 0, crit: 0 }, 1, 20, false, 0), two = C.practise(ad.id, { atk: 1 }, 1, 20, false, 0);
  assert(one.up.atk > 0 && !one.up.def && two.up.atk > one.up.atk && C.stats(n.id).atk > was.atk && C.stats(n.id).def === was.def);
  assert(C.practise(n.id, { atk: 1 }, 1, 1, false, 0).up.atk < one.up.atk, 'an easy floor teaches less');
  for (let i = 0; i < 200; i++) for (const x of [n, ad]) C.practise(x.id, { hp: 2, atk: 2, def: 2, crit: 2 }, 1, 20, false, 0);
  assert(Math.abs(n.train.atk - C.limit(n, 'atk')) < 1e-9 && ad.train.atk > n.train.atk * 1.5 && C.ceiling(n.id) > C.power(n.id));
  assert.deepEqual(C.practise(n.id, { atk: 2 }, 1, 20, false, 0).up, {}, 'full');
  // someone from a save made before training: nobody wakes up weaker
  const old = mk(14 * 997, { train: undefined, wins: undefined, taught: undefined }), s = C.stats(old.id), b0 = Balance.champ(20, 2), k = H.CLASSES[old.cls];
  assert(Math.abs(s.atk / (b0.atk * k.atk) - 1) < 1e-6 && C.nextSkill(old) === Balance.train.skills[0]);
  // wins teach skills; below three stars a place is kept for the promotion, which always teaches
  g.floor.best = 20;
  const w = mk(14 * 997), quick = mk(4 * 997), win = (x, f) => C.practise(x.id, {}, 1, f, true, 0).skill;
  for (let i = 0; i < 40; i++) assert.equal(win(w, 10), null, 'far below the best floor'); assert.equal(w.wins, 0);
  for (let i = 1; i <= 10; i++) assert.equal(!!win(w, 20), i === 10);
  for (let i = 1; i <= 5; i++) assert.equal(!!win(quick, 20), i === 5, 'a born learner needs half');
  for (let i = 0; i < 40; i++) win(w, 20);
  assert.equal(w.skills.length, 3); assert.equal(C.nextSkill(w), null); assert(C.full(w.id));
  for (const r of C.callFree(8, 0)) { C.get(r.id).star = 7; assert.equal(C.offer(w.id, [r.id], 0).skill, null, 'an offering cannot take the place kept for the third star'); }
  w.lvl = 20; assert(C.promote(w.id) && w.star === 3 && w.skills.length === 4);
  for (const x of [n, ad, old, w, quick]) C.release(x.id, 0);
  for (const x of C.list()) x.morale = 60; // they watched the offerings
}

// battle experience: levels can be bought, this cannot
{
  const E = Balance.exp, x = C.get(C.callFree(1, 0)[0].id); Object.assign(x, { star: 7, pot: 7, lvl: 1, xp: 0, traits: ['shy', 'chatty'], train: null, morale: 60 }); x.from.stays = '';
  assert(x.fought === 0 && C.rank(x) === 0 && !C.green(x), 'new, and nothing is asked of level 1');
  for (let l = 1, was = 0; l <= Balance.cap(7); l++) { x.lvl = l; const p = C.power(x.id); assert(p >= was, 'a level made them weaker: ' + l); was = p; assert(C.green(x) >= 0 && C.green(x) < E.green); }
  x.lvl = 20; const raw = C.stats(x.id); x.fought = null; const usual = C.stats(x.id);
  assert(!C.green(x) && raw.atk < usual.atk * 0.85 && raw.hp < usual.hp * 0.85 && raw.power < usual.power * 0.8, 'level 20 and never fought is not level 20');
  assert(C.fought({ lvl: 20, climbs: 100 }) === 50 && C.fought({ lvl: 20 }) === E.need(20), 'old saves');
  // wins teach most, easy floors little, and the ranks come with a name
  const gain = (f, won) => { x.fought = 0; C.practise(x.id, {}, 1, f, won, 0, []); return x.fought; };
  assert(gain(30, true) === 1 && gain(30, false) === E.lost && gain(1, true) < 0.2);
  x.fought = E.ranks[0] - 0.5; assert(C.practise(x.id, {}, 1, 30, true, 0, []).risen === H.RANKS[1][0] && C.practise(x.id, {}, 1, 30, true, 0, []).risen === null);
  assert(H.RANKS.length === E.ranks.length + 1 && C.fighter(x.id).rank === 1);
  // what they have met, up to a limit; one boss is worth several fights
  x.knows = {}; require('../src/data-tower.js'); C.practise(x.id, {}, 1, 30, false, 0, ['reedling', 'odile']);
  assert(C.known(x, 'reedling') === E.known.per && C.known(x, 'odile') === E.known.per * E.known.boss && C.known(x, 'bogroot') === 0);
  for (let i = 0; i < 50; i++) C.practise(x.id, {}, 1, 30, false, 0, ['reedling']); assert(C.known(x, 'reedling') === E.known.most && C.fighter(x.id).knows.reedling === 51);
  // the arena gives half of it at most, and never takes any away
  x.traits = ['brave', 'shy']; x.fought = 0; x.lvl = Balance.target(g.floor.best).lvl; C.trainAlone(x.id, 1e6); assert(Math.abs(x.fought - E.need(x.lvl) / 2) < 1e-9);
  { const lvl = x.lvl; x.lvl = 24; x.fought = 4.9; x.log = []; C.trainAlone(x.id, 10); assert(C.rank(x) === 1 && x.log.some(l => JSON.stringify(l).includes(H.RANKS[1][0])), 'a rank reached alone is noted'); x.lvl = lvl; }
  { const was = [x.lvl, x.star, x.pot]; // low floors run out of things to teach, and take nothing away
    x.lvl = 1; x.fought = 0; for (let i = 0; i < 50; i++) C.practise(x.id, {}, 1, 1, true, 0, []); assert(x.fought === E.ranks[0]); x.lvl = 16; assert(C.green(x) > 0.05, 'floor 1 does not make up for fed levels'); C.practise(x.id, {}, 1, 17, true, 0, []); assert(x.fought > E.ranks[0]);
    x.fought = 60; C.practise(x.id, {}, 1, 1, true, 0, []); assert(x.fought === 60);
    // the arena never makes a Veteran, not even of somebody who chose to stay
    const best = g.floor.best; g.floor.best = 60; x.from.stays = 'low'; x.lvl = 50; x.fought = 0; for (let i = 0; i < 3; i++) C.trainAlone(x.id, 1e6); assert(C.settled(x) && E.need(50) > E.ranks[2] && C.rank(x) === 2, 'rank ' + C.rank(x)); g.floor.best = best; x.from.stays = ''; x.fought = 0;
    [x.lvl, x.star, x.pot] = was; }
  x.fought = 90; C.trainAlone(x.id, 1e6); assert(x.fought === 90 && C.rank(x) === 4);
  C.release(x.id, 0);
}

// some would rather not go home; some practise without being told
{
  const mk = (stays, traits, o = {}) => { const x = C.get(C.callFree(1, 0)[0].id); return Object.assign(x, { seed: 14 * 997, star: 3, pot: 4, lvl: 5, xp: 0, traits, train: { hp: 0, atk: 0, def: 0, crit: 0 }, from: { ...x.from, stays } }, o); };
  g.floor.best = 9;
  const stay = mk('alone', ['lazy', 'shy']), keen = mk('', ['brave', 'shy']), calm = mk('', ['shy', 'chatty']), idle = mk('', ['brave', 'lazy']), split = mk('', ['brave', 'shy']);
  const before = C.limit(stay, 'atk'), top = C.ceiling(stay.id);
  assert(!C.settled(stay) && C.drives(stay) && C.drives(keen) && !C.drives(calm) && !C.drives(idle) && !C.trainAlone(calm.id, 60));
  C.trainAlone(keen.id, 60); for (let i = 0; i < 60; i++) C.trainAlone(split.id, 1);
  assert(keen.train.atk > 0 && Math.abs(keen.train.atk - split.train.atk) < 0.1 && keen.lvl === split.lvl && Math.abs(keen.xp - split.xp) < 30, 'one long rest is many short ones');
  C.trainAlone(keen.id, 1e6); assert.equal(keen.lvl, Balance.target(9).lvl, 'practice alone stops at the usual level'); C.trainAlone(keen.id, 1e6);
  assert(keen.train.atk < C.limit(keen, 'atk') * 0.6 && !C.training(keen), 'the rest has to be fought for');
  g.floor.best = 10; assert(C.settled(stay) && C.limit(stay, 'atk') === before * 2 && C.ceiling(stay.id) > top);
  C.trainAlone(stay.id, 1e6); C.trainAlone(stay.id, 1e6); assert(Math.abs(stay.train.atk - C.limit(stay, 'atk')) < 1e-9);
  // decided by the life they had; a child settles it, and an old save is asked once
  const o = mk('', []), p = Sim.S.people[o.pid], ask = () => { delete o.from.stays; return C.stays(o); };
  Object.assign(p, { mood: 40, kids: [], partner: null, job: 1 }); assert.equal(ask(), 'alone'); p.mood = 90; assert.equal(C.stays(o), 'alone'); assert.equal(ask(), '');
  p.mood = 40; p.kids = [Sim.candidates().id]; assert.equal(ask(), '');
  const loyal = calm.loyalty, moodWas = Sim.S.people[stay.pid].mood; assert(C.release(stay.id, 0) && calm.loyalty < loyal && Sim.S.people[stay.pid].mood < Math.max(1, moodWas));
  for (const x of [keen, calm, idle, split, o]) C.release(x.id, 0);
}

// nowhere else to be: no partner, no child and no parent, settled at the Call. The Call passes over two of three, but never over a child of the fallen
{
  const P = Sim.S.people, alone = p => ![p.partner, ...p.kids, ...p.parents].some(i => i != null && !P[i].dead), real = Sim.candidates, all = P.filter(p => !p.dead && !p.away && Sim.age(p) >= 18 && Sim.age(p) < 56), share = all.filter(alone).length / all.length;
  const got = C.callFree(1500, 0).map(r => C.get(r.id)), lone = got.filter(c => C.stays(c)); assert(got.every(c => C.stays(c) === (alone(P[c.pid]) ? 'nowhere' : '')));
  assert(share > 0.08 && lone.length / got.length > share * 0.2 && lone.length / got.length < share * 0.55, `${(100 * lone.length / got.length).toFixed(1)}% of the Called, ${(100 * share).toFixed(1)}% of everybody`);
  for (const c of got) C.release(c.id, 0);
  const one = all.find(p => alone(p) && !p.away && p.parents.length === 0), other = all.find(p => !alone(p)); assert(one && other);
  const come = first => { let n = 0; for (let i = 0; i < 60; i++) { let asked = 0; Sim.candidates = () => asked++ ? other : one; const [r] = C.callFree(1, 0); if (C.get(r.id).pid === one.id) n++; C.release(r.id, 0); } Sim.candidates = real; return n; };
  const usual = come(); assert(usual > 5 && usual < 38, 'one in three comes: ' + usual);
  const dead = P.find(p => p.dead) || P[P.length - 1], was = dead.dead; dead.dead ||= { t: 0 }; one.parents = [dead.id]; g.dead.push({ id: -1, pid: dead.id, name: dead.name, died: { floor: 3, how: 'x' } }); assert.equal(come(), 60, 'a child of the fallen always comes'); g.dead.pop(); one.parents = []; dead.dead = was;
  const named = C.callNamed(one.id, 0); if (named) { assert(C.stays(C.get(named[0].id)) === 'nowhere'); C.release(named[0].id, 0); }
}
// the numbers on a piece of gear are the ones a fight uses
{
  const fork = { id: 'f', slot: 'weapon', base: 'garden_fork', rar: 3, lvl: 9, affix: [], who: null }, x = C.get(C.callFree(1, 0)[0].id); x.traits = []; x.morale = 60; const plain = C.stats(x.id).atk; g.gear.f = fork; C.equip(x.id, 'f'); x.seed = x.seed;
  assert(Math.round(C.gearStats(fork).atk * 100) === 74); const gift = C.gift(x) ? H.GIFTS[C.gift(x)][2].atk || 0 : 0; assert(Math.abs(C.stats(x.id).atk / plain - (1 + gift + C.gearStats(fork).atk) / (1 + gift)) < 1e-9); C.release(x.id, 0); delete g.gear.f;
}

// a legend in the middle of a battle on Earth cannot climb, and the best party fills that place with somebody else
{
  g.floor.best = 10; const key = Sim.CHARS[0].key || Sim.CHARS[0].id, had = Sim.S.roster[key]; Sim.S.roster[key] = { lvl: 1, st: 'ready', battle: 0 };
  const id = C.addLegend(key, 0), l = C.get(id); Object.assign(l, { star: 6, lvl: 40 }); while (C.list(c => !C.ready(c.id, 0)).length < 7) C.callFree(1, 0);
  C.autoParty(0); assert(g.party.includes(id) && g.party.length === 5);
  Object.assign(Sim.S.roster[key], { st: 'earth', battle: 1 }); assert(/Fighting/.test(C.ready(id, 0))); C.autoParty(0); assert(!g.party.includes(id) && g.party.length === 5, 'nobody took the empty place');
  delete g.champs[id]; g.order = g.order.filter(x => x !== id); if (had) Sim.S.roster[key] = had; else delete Sim.S.roster[key]; C.setParty([]);
}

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
const echo = g.res.echo, pid = a.pid, fallenName = a.name.split(' ')[0];
assert(C.kill(a.id, 7, 'a floor beast', 0).died.floor === 7);
assert(!C.get(a.id) && fallen.some(f => f[0] === pid) && d.morale < 60 && d.loyalty < 75 && g.res.echo > echo && d.bonds[a.id] === undefined);
assert(g.gear[gid].who === null);
{ // in a fight the line is about whoever just fell, not somebody buried long ago
  const b2 = C.get(b.id), said = new Set(); for (let i = 0; i < 200; i++) said.add(C.line(d.id, 'allydeath', b.id));
  assert([...said].some(s => s.includes(b2.name.split(' ')[0])) && ![...said].some(s => s.includes(fallenName)));
}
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
