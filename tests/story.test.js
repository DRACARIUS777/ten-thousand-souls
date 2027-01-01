// Run: node tests/story.test.js
const assert = require('assert'), Sim = require('../src/sim.js'), D = require('../src/data-story.js'), Story = require('../src/story.js');
const bad = /[{}]|undefined|null|NaN/;
const clean = (s, tag) => assert(typeof s === 'string' && s && !bad.test(s), tag + ': ' + s);
const got = { morale: 0, align: 0, belief: 0, gain: 0, paid: 0, letters: 0, released: [] };
let funds = 1e9;
globalThis.Meta = { listeners: [], emit(t, d) { if (t === 'letter') { got.letters++; const l = Sim.S.g.letters.at(-1); seen.set(l.family + ':' + l.title + l.body.slice(0, 12), 1); } this.listeners.forEach(f => f(t, d)); },
  can: c => (c.faith || 0) + (c.essence || 0) <= funds, pay: () => got.paid++, gain: () => got.gain++, align: d => got.align += d, belief: (c, d) => got.belief += d };
globalThis.Champs = { morale: (id, d) => got.morale += d, loyal() {}, release: id => got.released.push(id) };

Sim.create(11);
const S = Sim.S;
S.g = { tick: 0, floor: { best: 0 }, champs: {}, dead: [], letters: [], belief: Array(24).fill(70) };
// champions with as much family as possible
var seen = new Map();
const rich = S.people.filter(p => p.partner != null && p.kids.filter(k => Sim.age(S.people[k]) > 5 && Sim.age(S.people[k]) < 17).length > 0 && p.job >= 0).slice(0, 6);
rich.push(...S.people.filter(p => !rich.includes(p) && p.job >= 0 && p.parents.length && p.friends.length).slice(0, 3));
rich.forEach((p, i) => { Sim.leave(p.id); S.g.champs[i + 1] = { id: i + 1, kind: 'soul', pid: p.id, name: p.name, star: i ? 2 : 4, morale: 80, loyalty: 50 }; });

let now = 1e9;
assert.equal(Story.tick(now), null); assert.equal(S.g.letters.length, 0, 'no post before floor 2');
S.g.floor.best = 2;
Story.tick(now);
assert.equal(S.g.letters.length, 1); assert(['spouse', 'child'].includes(S.g.letters[0].family), 'first letter is from home, got ' + S.g.letters[0].family);
Story.tick(now + 1000); assert.equal(S.g.letters.length, 1, 'too soon');
for (let i = 0; i < 30; i++) Story.tick(now += 241000);
assert.equal(S.g.letters.length, 5, 'no more than 5 unread');

// events give their own letters and one-time scenes
const read = () => S.g.letters.forEach(l => { l.read = true; });
const scenes = [];
const fire = (type, d, family) => { read(); Meta.emit(type, d); const s = Story.tick(now += 241000); if (s) scenes.push(s); if (family) assert.equal(S.g.letters.at(-1).family, family, type); };
fire('call', { ids: [1] }); assert(scenes.includes('first-4star'));
fire('promote', { id: 1 }, 'promoted');
S.g.champs[2].wound = now + 1e6; read(); Story.tick(now += 241000); assert.equal(S.g.letters.at(-1).family, 'wounded');
Sim.fallen(S.g.champs[3].pid, 'floor 3'); S.g.dead.push({ ...S.g.champs[3], died: { floor: 3 } }); const gone = S.g.champs[3].name; delete S.g.champs[3];
fire('death', { id: 3 }, 'fallen'); assert(scenes.includes('first-death'));
assert(S.g.letters.at(-1).about.endsWith(` of ${gone}, who fell on floor 3`), S.g.letters.at(-1).about);
fire('offer', { id: 1, pids: [S.g.champs[4].pid] }, 'offered');
const home = S.g.champs[5].pid; delete S.g.champs[5]; fire('release', { id: 5, pid: home }, 'released'); assert(/, who came home$/.test(S.g.letters.at(-1).about));
fire('release', { id: 5, pid: home, n: 4 }, 'released'); assert(/, who came home with 3 others$/.test(S.g.letters.at(-1).about), 'one letter for all of them');
fire('breach', { city: 2, win: true }, 'breachWon');
fire('breach', { city: 2, win: false }, 'breachLost');

// somebody who wants to stay is not sent home by a letter, and nothing is paid for trying
{
  const had = globalThis.Champs.stays, cid = +Object.keys(S.g.champs)[0]; globalThis.Champs.stays = () => 'alone';
  S.g.letters.push({ id: 'zz', from: { cid }, choices: [{ label: 'x', fx: { home: true, faith: 5 } }], chosen: null, read: false }); const was = JSON.stringify(got);
  assert(!Story.choose('zz', 0, now) && JSON.stringify(got) === was); S.g.letters.pop();
  globalThis.Champs.stays = had;
}

// every template can be filled, and choosing applies its effects
for (let i = 0; i < 1500; i++) {
  const l = S.g.letters.at(-1);
  clean(l.from.name, l.family); clean(l.title, l.family); clean(l.body, l.family); l.choices.forEach(c => clean(c.label, l.family));
  if (i % 100 === 0) S.g.belief.fill(i % 200 ? 5 : 70);
  if (l.chosen == null) assert(Story.choose(l.id, i % l.choices.length, now));
  assert(!Story.choose(l.id, 0, now), 'answered twice');
  if (i % 9 === 0) Meta.emit('breach', { city: i % 24, win: i % 2 > 0 });
  if (i % 7 === 0) Meta.emit('promote', { id: 1 });
  if (i % 11 === 0) Meta.emit('death', { id: 3 });
  if (i % 13 === 0) Meta.emit('offer', { id: 1, pids: [S.g.dead[0].pid] });
  if (i % 17 === 0) Meta.emit('release', { id: 1 });
  if (i % 23 === 0) for (const c of Object.values(S.g.champs)) { const by = S.people[c.pid].partner; if (by != null && !S.people[by].away) { Meta.emit('home', { id: c.id, pid: c.pid, news: { k: ['birth', 'death', 'left'][i % 3], name: 'Mira', rel: 'mother' }, by }); break; } }
  if (i % 29 === 0) Meta.emit('changed', { id: 1 });
  if (i % 19 === 0) S.g.champs[2].wound = now + 1e7 + i;
  Story.tick(now += 241000);
}
assert(S.g.letters.length <= 60, 'post keeps growing');
assert(got.morale && got.align && got.belief && got.gain && got.paid && got.released.length && got.letters > 500);
const families = new Set([...seen.keys()].map(k => k.split(':')[0]));
for (const f in D.LETTERS) assert(families.has(f), 'never sent: ' + f);
const total = Object.values(D.LETTERS).reduce((n, f) => n + f.list.length, 0);
assert(total >= 60, 'templates ' + total);
assert.equal([...seen.keys()].filter(k => k.startsWith('weather')).length, D.LETTERS.weather.list.length, 'the child writes each letter once');

// nothing repeats until its family is used up
S.g.story.used = {}; S.g.story.queue = []; const run = [];
for (let i = 0; i < D.LETTERS.breachWon.list.length * 3; i++) { read(); Meta.emit('breach', { city: 1, win: true }); Story.tick(now += 241000); run.push(S.g.letters.at(-1).title); }
for (let i = 0; i < run.length; i += 2) assert.notEqual(run[i], run[i + 1], 'repeat: ' + run.join(' | '));

// a cost that cannot be paid leaves the letter open
funds = 0;
S.g.letters.push({ id: 'x', from: { cid: 1 }, choices: [{ label: 'a', fx: { faith: -20 } }], chosen: null });
assert.equal(Story.choose('x', 0, now), false); assert.equal(S.g.letters.at(-1).chosen, null); assert.equal(Story.choose('x', 5, now), false);

// scenes
for (const id in D.SCENES) { const s = Story.scene(id); assert(s.length, id); s.forEach(x => { clean(x.text, id); assert(x.who && x.mood); }); }
assert(Story.scene('open').length >= 5); assert.deepEqual(Story.scene('nope'), []);
for (let a = 1; a <= 10; a++) assert(Story.scene(`act${a}-after`).length >= 4 && Story.scene(`act${a}-after`).length <= 8, 'act ' + a);
S.g.story.seen = {};
assert.equal(Story.unlock('letters'), 'unlock-letters'); assert.equal(Story.unlock('letters'), null); assert.equal(Story.unlock('earth'), null);
assert.equal(Story.onFloor(1, true), 'act1-arrive'); assert.equal(Story.onFloor(1, true), null); assert.equal(Story.onFloor(9, false), null);
assert.equal(Story.onFloor(9, true), 'act1-boss'); assert.equal(Story.onFloor(10, true), 'act1-after'); assert.equal(Story.onFloor(5, true), null); assert.equal(Story.onFloor(110, true), null);
assert.deepEqual(Story.waiting().filter(x => x.startsWith('act')), ['act1-arrive', 'act1-boss', 'act1-after', 'act2-arrive'], 'kept until they are closed'); assert(Story.waiting().includes('lesson-powers') && Story.waiting().includes('lesson-refuse'), 'lessons wait among the notes, nothing opens in a fight'); Story.heard('act1-boss', 0); assert(!Story.waiting().includes('act1-boss') && Story.waiting().includes('act1-after')); assert.equal(Story.onFloor(9, true), null);
read(); assert.equal(Story.onFloor(100, true), 'act10-after');
const end = S.g.letters.at(-1); assert.equal(end.family, 'landing'); assert.equal(end.choices.length, 3); clean(end.body, 'landing');
assert(Story.choose(end.id, 0, now)); assert(S.g.story.flags['ending-stay']);

// how things work: told once each, about somebody it happened to, one at a time, and not before the first floor
{
  const was = S.g.champs, base = { morale: 80, train: { atk: 0 }, scars: [], knows: {}, fought: 0, climbs: 1 }; S.g.story.seen = {}; S.g.story.waiting = []; S.g.story.taught = 0; S.g.letters = []; S.g.party = [];
  const mk = (id, name, o) => ({ ...base, id, name, ...o }), cast = [mk(1, 'Ana B', { train: { atk: 0.2 } }), mk(2, 'Bo C', { fought: 2 }), mk(3, 'Cy D', { knows: { reedling: 3 } }), mk(4, 'Di E', { taught: 1 }), mk(5, 'Ed F', { scars: [{ k: 'knee' }] }), mk(6, 'Flo G', { vow: { k: 'floor' } }), mk(7, 'Gus H', { low: 1 }), mk(8, 'Hal I', { arena: 1 }), mk(9, 'Ida J', { foe: 1 }), mk(10, 'Jo K', {})];
  S.g.champs = Object.fromEntries(cast.map(c => [c.id, c])); Object.assign(Champs, { green: c => c.low ? 0.2 : 0, training: c => !!c.arena, ready: () => '' }); globalThis.Life = { rival: id => S.g.champs[id].foe ? {} : null };
  S.g.letters.push({ id: 'n', from: { cid: 10 }, news: { k: 'death' }, chosen: null, read: false }); S.g.champs[10].news = [{ k: 'death' }];
  const best = S.g.floor.best; let t = 1e12; S.g.floor.best = 0; assert.equal(Story.lesson(t), null); S.g.floor.best = 5;
  const told = {}; for (let i = 0; i < 40; i++) { const id = Story.lesson(t), again = Story.lesson(t + 1000); assert.equal(again && id, null, 'two at once'); if (id) { assert(!told[id], 'twice ' + id); told[id] = Story.scene(id).map(x => x.text).join(' '); assert(Story.waiting().includes(id), 'no note'); assert.equal(Story.lesson(t + 1e6), null, 'a second one before the first is read'); Story.heard(id, t); } t += 60000; }
  const whom = { green: 'Gus', news: 'Jo', vow: 'Flo', scar: 'Ed', feud: 'Ida', skill: 'Di', training: 'Ana', battles: 'Bo', known: 'Cy', arena: 'Hal' };
  for (const k in whom) assert(told['lesson-' + k]?.includes(whom[k]), k + ': ' + told['lesson-' + k]);
  assert.equal(Object.keys(told).length, Object.keys(D.SCENES).filter(k => k.startsWith('lesson-') && !/powers|refuse/.test(k)).length, 'a lesson nobody ever hears');
  S.g.story.seen = {}; S.g.story.about = { 'lesson-arena': 'Sofía' }; assert(Story.scene('lesson-arena')[0].text.startsWith('Sofía is in'), Story.scene('lesson-arena')[0].text);
  Story.heard('first-death', t); assert.equal(Story.lesson(t + 59000), null, 'straight after another scene'); assert(Story.lesson(t + 60000));
  S.g.champs = was; S.g.floor.best = best; delete globalThis.Life; for (const k of ['green', 'training', 'ready']) delete Champs[k];
}

for (let i = 0; i < 2000; i++) clean(Story.bark(i), 'bark');
assert.equal(Meta.listeners.length, 1);
console.log('ok story', total, 'templates,', Object.keys(D.SCENES).length, 'scenes');
