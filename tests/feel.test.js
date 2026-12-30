// Run: node tests/feel.test.js
const assert = require('assert');
const Balance = require('../src/balance.js'), Sim = require('../src/sim.js'), H = require('../src/data-heroes.js');
const C = require('../src/champs.js'), F = require('../src/feel.js'); require('../src/data-tower.js'); const A = require('../src/arena.js');
require('../src/data-meta.js'); const Meta = require('../src/meta.js');
const MIN = 60000, near = (a, b, m) => assert(Math.abs(a - b) <= 1 + b * 0.002, m + ': ' + a + ' ' + b);
let now = new Date(2026, 11, 28, 12).getTime();
Sim.create(11); Meta.attach(Sim.S, now); const g = Sim.S.g;
g.build.barracks = 10; g.floor.best = 1;
const ids = C.callFree(12, now).map(x => x.id), who = i => C.get(ids[i]), clear = () => { for (const c of C.list()) { c.feel = null; c.sick = 0; c.immune = 0; c.busy = null; c.morale = 70; c.loyalty = 60; c.climbed = 0; } g.staff = {}; };
for (const id of ids) C.get(id).traits = ['curious', 'generous'];
const win = { win: true, withdrew: false }, loss = { win: false, withdrew: false }, lose = Sim.rand, roll = v => { Sim.rand = () => v; }, real = () => { Sim.rand = lose; };

// nothing before floor 2 is cleared
F.tick(now); assert(!g.dawn && !F.set(ids[0], 'eager', 1, now) && !F.floor(ids.slice(0, 5), win, { n: 1 }, true, now).length);
g.floor.best = 3;

// what a feeling does to a fighter: eager is exactly ten in a hundred on health, attack and defence; both kinds add up
clear(); const plain = C.stats(ids[0]);
assert(F.set(ids[0], 'eager', 1, now)); let s = C.stats(ids[0]);
near(s.hp, plain.hp * 1.1, 'hp'); near(s.atk, plain.atk * 1.1, 'atk'); near(s.def, plain.def * 1.1, 'def'); near(s.power, plain.power * 1.1, 'power');
assert(C.fighter(ids[0]).stats.atk === s.atk && C.ceiling(ids[0]) === (clear(), C.ceiling(ids[0])));
F.infect(who(0), now); near(C.stats(ids[0]).atk, plain.atk * 0.8, 'sick'); F.set(ids[0], 'eager', 1, now); near(C.stats(ids[0]).atk, plain.atk * 0.88, 'both');
assert.deepEqual(F.of(who(0)).map(f => f.name), ['Sick', 'Eager to fight']);

// grief is not pushed out by a good morning, but ends
clear(); F.set(ids[0], 'grieving', 2, now); assert(!F.set(ids[0], 'eager', 1, now) && F.is(who(0), 'grieving'));
g.dawn = now + 1e9; F.tick(now + 31 * MIN); assert(!who(0).feel);

// eager and left out: the third floor in a row turns it, being taken starts the count again, a retreat does not count
clear(); const team = ids.slice(1, 6); F.set(ids[0], 'eager', 1, now);
roll(0.99);
F.floor(team, win, { n: 3 }, false, now); F.floor(team, { withdrew: true }, { n: 3 }, false, now); F.floor(team, win, { n: 3 }, false, now); assert.equal(who(0).feel.missed, 2);
F.floor([ids[0], ...team.slice(1)], win, { n: 3 }, false, now); assert.equal(who(0).feel.missed, 0);
let said = []; for (let i = 0; i < 3; i++) said = F.floor(team, win, { n: 3 }, false, now);
assert(F.is(who(0), 'letdown') && who(0).morale <= 55 && said[0].k === 'letdown' && C.stats(ids[0]).atk < plain.atk);
// somebody who could not go is not passed over
clear(); F.set(ids[0], 'eager', 1, now); who(0).busy = 'exped'; F.floor(team, win, { n: 3 }, false, now); assert.equal(who(0).feel.missed, 0);

// unwilling: taken along, they may wear the team down; never when the roll is good
clear(); F.set(ids[1], 'unwilling', 1, now); roll(0.99); F.floor(team, win, { n: 3 }, false, now); assert(who(2).morale === 70);
roll(0.1); said = F.floor(team, win, { n: 3 }, false, now); assert(said.some(x => x.k === 'unwilling') && who(2).morale < 63 && who(7).morale === 70);

// sickness: 15 in 100 a floor for each one walking about, none at all from the infirmary
clear(); real(); let caught = 0; const N = 4000;
for (let i = 0; i < N; i++) { clear(); who(0).sick = now + 9 * MIN; F.floor(ids.slice(0, 5), win, { n: 3 }, false, now); caught += C.list(c => c.sick).length - 1; }
assert(Math.abs(caught / N - 0.15) < 0.02, 'spread ' + caught / N);
clear(); g.party = ids.slice(0, 5); assert(!Meta.appoint('nurse', ids[0])); F.infect(who(0), now); const until = who(0).sick; g.party = ids.slice(0, 5);
assert.equal(F.toBed(ids[0], now), ''); assert(who(0).busy === 'bed' && !g.staff.nurse && !g.party.includes(ids[0]) && who(0).sick < until && C.ready(ids[0], now).startsWith('In the infirmary'));
assert(Meta.appoint('nurse', ids[0]) && who(0).busy === 'bed'); assert(Meta.sendExped('errand', [ids[0]], now));
for (let i = 0; i < 300; i++) F.floor(ids.slice(1, 6), win, { n: 3 }, false, now); assert.equal(C.list(c => c.sick).length, 1);
F.leaveBed(ids[0], now); assert(who(0).busy === null && Math.abs(who(0).sick - until) < 5); assert.equal(F.toBed(ids[0], now), '');
F.infect(who(1), now); assert.equal(F.toBed(ids[1], now), ''); F.infect(who(2), now); assert(g.build.infirmary === 1 && F.toBed(ids[2], now).includes('taken')); assert.equal(F.today(now).sick.length, 1);
F.tick(who(0).sick); assert(!who(0).sick && who(0).busy === null && !F.infect(who(0), now));

// legends who are not up here stay well, are never passed over, and one in bed cannot be sent to Earth
clear(); Sim.S.roster.winter = { st: 'ready', city: 0, battle: 0, lvl: 1 }; const lid = C.addLegend('winter', now); roll(0.001);
g.dawn = 0; F.tick(now); assert(!C.get(lid).sick && C.list(c => c.sick).length > 5);
g.floor.best = 12; clear(); F.infect(C.get(lid), now); assert.equal(F.toBed(lid, now), ''); assert(Sim.abed('winter') && !Sim.deploy('winter', 0)); F.leaveBed(lid, now); assert(Sim.deploy('winter', 0));
assert(F.toBed(lid, now) && !F.today(now).sick.length); Sim.recall('winter'); g.floor.best = 3; real();
// a sickness that has run out does not spread, whoever is recovering is listed once, and one floor never costs more than the limit
clear(); roll(0.01); who(1).sick = now - 1; assert(!F.floor(team, win, { n: 3 }, false, now).length); who(1).away = now + 1e6; who(1).sick = now + 1e6; { const t = F.today(now); assert(t.away.includes(who(1)) && !t.sick.length && F.toBed(ids[1], now)); } who(1).away = 0; real();
clear(); g.party = ids.slice(1, 6); for (const id of g.party) F.set(id, 'unwilling', 1, now); { const f = A.make({ floor: 3, party: g.party.map(C.fighter), seed: 2 }); A.withdraw(f); while (!f.over) A.step(f); roll(0.01); const out = A.settle(f, now); real(); assert(out.feels.length === 1 && out.feels[0].text.includes(' and ')); for (const id of g.party) assert(C.get(id).morale >= 70 - Balance.loseMorale, 'morale ' + C.get(id).morale); }

clear(); g.party = ids.slice(1, 6); F.set(ids[1], 'unwilling', 1, now); F.set(ids[0], 'unwilling', 1, now); assert.deepEqual(F.today(now).unwilling.map(c => c.id), [ids[1]]);

// what happens around them: a friend's death, an offering, a hard day
clear(); g.dawn = now + 1e9; real(); C.bond(ids[2], ids[3], 80); C.kill(ids[3], 3, 'x', now); assert(F.is(who(2), 'grieving') && who(2).feel.why.startsWith('Lost '));
clear(); roll(0.1); C.offer(ids[0], [ids[4]], now); assert(C.list(c => F.is(c, 'angry')).length >= 5);
clear(); for (let i = 0; i < Balance.feel.tired; i++) F.floor([ids[5]], win, { n: 3 }, false, now); assert(F.is(who(5), 'tired'));
clear(); F.floor([ids[5]], loss, { n: 3 }, false, now); assert(F.is(who(5), 'afraid')); real();

// days go by: most people are fine, every kind of morning turns up, and nothing is left broken
clear(); const seen = {}; let people = 0;
for (let d = 0; d < 400; d++) { now += Balance.feel.day * MIN; g.dawn = 0; for (const c of C.list()) { c.morale = 30 + d % 60; c.feel = null; } F.tick(now); for (const c of C.list()) { people++; for (const f of F.of(c)) seen[f.k] = (seen[f.k] || 0) + 1; assert(!c.feel || c.feel.why); } }
for (const k of ['sick', 'eager', 'unwilling', 'merry', 'afraid', 'homesick', 'lonely']) if (k !== 'afraid') assert(seen[k] > 0, k);
assert(seen.eager / people > 0.08 && seen.eager / people < 0.25, 'eager ' + seen.eager / people); assert(seen.sick / people < 0.15, 'sick ' + seen.sick / people);
for (const k in H.FEELINGS) assert(H.LINES[k].any.length >= 4 && H.FEELINGS[k].text, k);

// a whole fight, an old save without any of this, and eight hours away
for (const c of C.list()) { delete c.feel; delete c.sick; delete c.immune; delete c.climbed; } delete g.dawn;
C.autoParty(now); const b = A.make({ floor: 4, party: g.party.map(C.fighter), seed: 3 }); A.auto(b, true); while (!b.over) A.step(b); assert(Array.isArray(A.settle(b, now).feels));
{ // Best party: a well and willing mender goes before a much stronger one who is not, but that one is better than none
  const free = C.list(c => !C.ready(c.id, now)), was = free.map(c => [c, c.cls, c.lvl, c.star, c.sick, c.feel]), [weak, strong] = free;
  assert(free.length > C.partyMax()); for (const c of free) { c.cls = 'blade'; delete c.sick; delete c.feel; }
  Object.assign(weak, { cls: 'mender', lvl: 1, star: 1 }); Object.assign(strong, { cls: 'mender', lvl: 50, star: 5 });
  const goes = () => { const p = C.autoParty(now); assert(p.length === C.partyMax() && new Set(p).size === p.length); return [weak, strong].map(c => +p.includes(c.id)).join(''); };
  assert.strictEqual(goes(), '01', 'both well: the stronger'); strong.sick = now + 60 * MIN; assert.strictEqual(goes(), '10', 'one sick');
  delete strong.sick; strong.feel = { k: 'unwilling' }; assert.strictEqual(goes(), '10', 'one unwilling');
  weak.sick = now + 60 * MIN; assert.strictEqual(goes(), '01', 'neither fit: still one of them');
  C.setParty([weak.id]); const kept = JSON.stringify(g); assert(C.bestParty(now).includes(strong.id)); assert(JSON.stringify(g) === kept, 'asking who would go changes nothing');
  for (const [c, cls, lvl, star, sick, feel] of was) { Object.assign(c, { cls, lvl, star, sick, feel }); if (!sick) delete c.sick; if (!feel) delete c.feel; } C.autoParty(now);
}
for (let i = 0; i < 60; i++) Meta.tick(now += MIN, 1); F.infect(C.list()[0], now); Meta.offline(now += 8 * 60 * MIN); assert(C.list(c => c.sick && c.sick <= now).length === 0);
assert(!JSON.stringify(g).includes('null,"until"')); for (const c of C.list()) for (const k of ['hp', 'atk', 'def', 'power']) assert(C.stats(c.id)[k] > 0);
console.log('feel ok', Object.entries(seen).map(([k, n]) => k + ' ' + (100 * n / people).toFixed(1) + '%').join(', '));
