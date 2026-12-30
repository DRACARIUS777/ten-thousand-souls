// Run: node tests/life.test.js
const assert = require('assert');
const Balance = require('../src/balance.js'), Sim = require('../src/sim.js'), H = require('../src/data-heroes.js');
const C = require('../src/champs.js'), F = require('../src/feel.js'), D = require('../src/data-life.js'), L = require('../src/life.js'); require('../src/data-tower.js'); const A = require('../src/arena.js');
require('../src/data-story.js'); const Story = require('../src/story.js'); require('../src/data-meta.js'); const Meta = require('../src/meta.js');
const MIN = 60000, B = Balance.life, now = new Date(2026, 11, 28, 12).getTime(), dice = Sim.rand, roll = v => { Sim.rand = () => v; }, real = () => { Sim.rand = dice; };
Sim.create(11); Meta.attach(Sim.S, now); const S = Sim.S, g = S.g, P = S.people;
g.build.barracks = 10; g.floor.best = 7; g.dawn = 1e15;
const ids = C.callFree(14, now).map(x => x.id), who = i => C.get(ids[i]), near = (a, b, m) => assert(Math.abs(a - b) <= Math.max(1, b * 0.003), m + ': ' + a + ' ' + b);
const wipe = () => { g.feuds = []; for (const c of C.list()) { Object.assign(c, { feel: null, sick: 0, busy: null, morale: 70, loyalty: 60, bonds: {}, scars: [], vow: null, kept: 0, guilt: null, did: {}, turned: [], wound: 0, news: [], traits: ['curious', 'generous'] }); } };
const bond = (i, j, v) => { who(i).bonds[ids[j]] = who(j).bonds[ids[i]] = v; };
// a settled fight without the fighting: who fell to what, what was killed
const fight = (o = {}) => ({ party: ids.slice(0, 5), kills: o.kills || {}, guarded: null, units: ids.slice(0, 5).map((id, i) => ({ side: 'us', id, name: who(i)?.name || 'Gone Person', felled: o.felled || null })) });
const after = (o = {}) => { const b = fight(o), dead = (o.dead || []).map(i => ids[i]), lost = dead.map(id => L.remember(id, b)); for (const id of dead) C.kill(id, o.n || 8, 'fell', now); return L.floor(b, { win: o.win ?? true, withdrew: !!o.withdrew, saved: (o.saved || []).map(i => ids[i]), dead }, { n: o.n || 8 }, lost, now); };
const texts = r => r.said.map(s => s.text).join(' | '), clean = s => assert(s && !/[{}]|undefined|null|NaN/.test(s), s);
g.party = ids.slice(0, 5);

// ---- scars: what they cost, two at most, and a fear that is faced three times becomes a strength ----
wipe(); let base = C.stats(ids[0]);
for (const [k, s] of Object.entries(D.SCARS)) { who(0).scars = [{ k, floor: 1 }]; const st = C.stats(ids[0]); for (const f in s.fx) assert(Math.abs(st[f] / base[f] - 0.92) < 0.01, k); assert(st.power < base.power || k === 'hand' && st.power <= base.power, 'the shown power knows about ' + k); assert.equal(C.ceiling(ids[0]), (who(0).scars = [], C.ceiling(ids[0]))); }
roll(0.99); after({ saved: [0] }); assert(!who(0).scars.length, 'three in four get away with it');
roll(0.1); let r = after({ saved: [0], felled: Object.keys(TowerData.ENEMIES)[0] }); const foe = Object.keys(TowerData.ENEMIES)[0];
assert.deepEqual(L.fears(who(0)), [foe]); clean(texts(r)); r = after({ saved: [0], felled: foe }); assert.equal(who(0).scars.length, 2); after({ saved: [0] }); after({ saved: [0] }); assert.equal(who(0).scars.length, 2, 'two at most');
{ const c = who(1); c.scars = []; roll(0.1); after({ saved: [0, 1], felled: foe, kills: { [foe]: 1 } }); assert.equal(c.scars.at(-1).wins, 0, 'the fight that caused it is no win'); c.scars = []; }
assert(L.warn(who(0), { n: 8, enemies: [foe] })[0].bad && !L.warn(who(0), { n: 8, enemies: [] }).length);
{ const x = who(1), kept = [x.lvl, x.fought, x.knows]; x.knows = { [foe]: 2 }; assert(/^Knows everything here: up to 4%/.test(L.warn(x, { n: 8, enemies: [foe] }).at(-1).text)); x.lvl = 20; x.fought = 0; assert(/weaker/.test(L.warn(x, { n: 8, enemies: [] })[0].text)); [x.lvl, x.fought, x.knows] = kept; }
roll(0.99); after({ kills: { [foe]: 2 } }); after({ kills: { [foe]: 1 }, win: false, withdrew: true }); after({ kills: { [foe]: 1 }, saved: [0] }); after({ kills: {} }); after({ kills: { [foe]: 1 }, win: false }); assert.equal(L.faced(who(0)).length, 0); assert.equal(who(0).scars[0].wins, 2); r = after({ kills: { [foe]: 1 } });
assert.deepEqual([L.faced(who(0)), L.fears(who(0))], [[foe], []]); assert(texts(r).includes('not afraid')); L.carries(who(0)).forEach(x => { clean(x.name); clean(x.text); });
// ... and in a real fight: the same blow is 15% lighter or 10% heavier
{
  const dealt = (fears, faced) => { const f = { ...C.fighter(ids[0]), traits: [], fears, faced }; let sum = 0; for (let s = 0; s < 40; s++) { const b = A.make({ floor: 8, party: [f], seed: s }); for (const u of b.units) if (u.side === 'them') { u.hp = u.max = 1e9; u.enemy = foe; u.stats = { ...u.stats, atk: 0 }; } while (!b.over && b.tick < 200) A.step(b); sum += b.damage; } return sum; };
  const plain = dealt([], []); assert(Math.abs(dealt([foe], []) / plain - 0.85) < 0.02); assert(Math.abs(dealt([], [foe]) / plain - 1.1) < 0.02);
}

// ---- feuds: below zero, two at once, 5% each, and peace through winning together ----
wipe(); real(); base = C.stats(ids[0]); clean(L.feud(ids[0], ids[1], 'clash', now));
assert.equal(who(0).bonds[ids[1]], B.feud.from); near(C.stats(ids[0]).hp, base.hp * 0.95, 'hp'); near(C.stats(ids[0]).atk, base.atk * 0.95, 'atk');
g.party = ids.slice(1, 6); near(C.stats(ids[0]).hp, base.hp, 'apart they are fine'); g.party = ids.slice(0, 5);
assert(!L.feud(ids[0], ids[2], 'clash', now), 'one feud each'); bond(2, 3, 60); assert(!L.feud(ids[2], ids[3], 'clash', now), 'friends do not start one');
assert(L.feud(ids[4], ids[5], 'passed', now)); assert(!L.feud(ids[6], ids[7], 'clash', now), 'two at most');
C.bond(ids[0], ids[1], 10); assert(who(0).bonds[ids[1]] < 0 && L.feuds().length === 2); C.bond(ids[0], ids[1], 40); r = after(); assert(texts(r).includes('made their peace') && L.feuds().length === 1 && who(0).bonds[ids[1]] === B.feud.after);
{ // the best party avoids putting them together when somebody nearly as good is free
  wipe(); const cls = C.list().map(c => [c, c.cls, c.star]); for (const [c] of cls) { c.cls = 'blade'; c.star = 2; } const p = C.autoParty(now).slice(); L.feud(p[0], p[1], 'clash', now); const q = C.autoParty(now); assert(!(q.includes(p[0]) && q.includes(p[1])), 'rivals together'); for (const [c, k, s] of cls) { c.cls = k; c.star = s; } g.party = ids.slice(0, 5);
}
// a rival's death is mourned, and never cheers anybody up
wipe(); roll(0.99); L.feud(ids[0], ids[4], 'clash', now); const cheer = who(0).morale; after({ dead: [4] }); assert(who(0).morale < cheer && F.is(who(0), 'grieving') && !L.feuds().length); ids.splice(4, 1);
g.party = ids.slice(0, 5);

// ---- last words: only a friend who was there and lived can hear them ----
wipe(); roll(0); r = after({ dead: [4] }); assert(!Object.keys(r.words).length, 'nobody close enough'); ids.splice(4, 1); g.party = ids.slice(0, 5);
wipe(); bond(0, 4, 60); const gone = who(4), gid = gone.id, name = gone.name.split(' ')[0]; r = after({ dead: [4], felled: foe }); ids.splice(4, 1); g.party = ids.slice(0, 5);
const v = who(0).vow; assert(v && v.of === name && v.k === 'floor' && v.n > 8, JSON.stringify(v)); clean(r.words[gid].text); assert.equal(r.words[gid].who, who(0).name.split(' ')[0]); assert.equal(g.dead.at(-1).words, r.words[gid].text); clean(texts(r));
base = C.stats(ids[0]); roll(0.99); after({ n: v.n - 1 }); assert(who(0).vow); after({ n: v.n, win: false }); assert(who(0).vow); r = after({ n: v.n }); assert(!who(0).vow && who(0).kept === 1 && texts(r).includes('kept the promise')); near(C.stats(ids[0]).hp, base.hp * 1.03, 'kept');
// it runs out in floors fought, not in time and not in retreats; a broken one weighs until another is kept
who(1).vow = { k: 'floor', n: 99, of: 'Ada', left: 2 }; after({ withdrew: true, win: false }); assert.equal(who(1).vow.left, 2); L.tick(now + 1e9); L.dawn(now + 1e9); assert.equal(who(1).vow.left, 2);
base = C.stats(ids[1]); after({ win: false }); r = after({ win: false }); assert(who(1).guilt && !who(1).vow && texts(r).includes('broke the promise')); near(C.stats(ids[1]).hp, base.hp * 0.96, 'guilt');
who(1).vow = { k: 'avenge', vs: foe, of: 'Ada', left: 5 }; after({ kills: {} }); assert(who(1).vow); after({ kills: { [foe]: 1 } }); assert(!who(1).guilt && who(1).kept === 1);
who(1).kept = 2; who(1).vow = { k: 'floor', n: 1, of: 'Ada', left: 5 }; after(); assert.equal(who(1).kept, 2, 'a death never pays twice over');
// look after a friend: kept when they last it out, broken when they fall
who(2).vow = { k: 'friend', cid: ids[3], friend: 'X', of: 'Ada', left: 1 }; after(); assert.equal(who(2).kept, 1);
who(2).vow = { k: 'friend', cid: ids[4], friend: 'X', of: 'Ada', left: 9 }; after({ dead: [4] }); assert(who(2).guilt); ids.splice(4, 1); g.party = ids.slice(0, 5);
// a child: faith, asked for once
{ const kid = P.find(p => !p.dead && !p.away && Sim.age(p) < 10); who(3).vow = { k: 'child', pid: kid.id, kid: 'Mia', of: 'Ada', left: 3 }; g.res.faith = 0; assert(L.helpChild(ids[3], now) && who(3).vow); g.res.faith = 1000; assert.equal(L.helpChild(ids[3], now), ''); assert(g.res.faith === 1000 - L.wardCost().faith && who(3).kept === 1 && L.helpChild(ids[3], now)); }
// a death can start a feud, and an offering leaves no promise
wipe(); roll(0.3); bond(5, 4, 80); r = after({ dead: [4] }); ids.splice(4, 1); g.party = ids.slice(0, 5); assert(texts(r).includes('blames') && L.feuds()[0].why === 'blame');
wipe(); bond(0, 5, 90); roll(0.3); C.offer(ids[0], [ids[5]], now); ids.splice(5, 1); assert(!who(0).vow);

// ---- changed characters: a reason, a limit, no contradictions, and the same person on Earth ----
wipe(); roll(0.1); who(0).traits = ['anxious', 'cheerful']; r = after({ n: 10 }); assert.deepEqual(who(0).traits, ['brave', 'cheerful']); assert.deepEqual(P[who(0).pid].traits, ['brave', 'cheerful']); clean(texts(r));
who(1).traits = ['cheerful', 'grumpy']; assert.equal(L.turn(who(1), 'buried', now, 9), '', 'never the same twice'); who(1).traits = ['cheerful', 'romantic']; assert.equal(L.turn(who(1), 'buried', now, 2), ''); clean(L.turn(who(1), 'buried', now, 3)); clean(L.turn({ ...who(1), traits: ['romantic', 'lazy'] }, 'left', now, 1));
who(1).turned = [1, 2]; who(1).traits = ['shy', 'lazy']; assert.equal(L.turn(who(1), 'bosses', now, 9), '', 'twice in a life at most');
for (const t of D.TURNS) assert(H.TRAITS[t.from] && H.TRAITS[t.to], t.from);

// ---- taking the blow: only the closest, once a fight, and only where people can die ----
{
  wipe(); g.party = ids.slice(0, 3); real();
  const run = (o, tie) => { let n = 0, twice = 0, hurt = 0; for (let s = 0; s < 60; s++) {
    const party = g.party.map(C.fighter); for (const f of party) { f.bonds = Object.fromEntries(party.filter(q => q !== f).map(q => [q.id, tie])); f.stats = { ...f.stats, hp: f.stats.hp * 0.5 }; }
    const b = A.make({ floor: 9, party, seed: s, ...o }); let seen = 0; while (!b.over && b.tick < 900) { A.step(b); for (const e of b.ev) if (e.k === 'guard') { seen++; const a = b.units.find(u => u.uid === e.uid), f = b.units.find(u => u.uid === e.by); if (a.hp <= a.max * 0.55) hurt++; assert(a.id !== f.id); } } n += seen > 0; twice += seen > 1; } return [n, twice, hurt]; };
  const [n, twice, hurt] = run({}, 90); assert(n > 8 && n < 50 && !twice && hurt === n, [n, twice, hurt].join()); assert.equal(run({}, 60)[0], 0, 'not for just anybody'); assert.equal(run({ titan: 1 }, 90)[0], 0, 'nobody dies to a Titan');
  console.log('steps in', n, 'of 60 fights between very close friends');
}

// ---- home: real births, deaths and partings, by letter, and what happens if you keep quiet ----
{
  wipe(); g.party = []; const story = g.story; let sent = []; Meta.listeners.push((t, d) => { if (t === 'home' || t === 'found') sent.push([t, d]); });
  const c = C.list(o => { const p = P[o.pid]; return p.kids.some(i => !P[i].dead) && p.partner != null; })[0]; L.tick(now); const p = P[c.pid], old = p.partner;
  Story.tick(now); assert(!sent.length, 'nothing that was already so'); Sim.fallen(old, 'old age'); delete P[old].dead.stair; g.mail = 0; L.tick(now + MIN);
  assert.equal(sent.length, 1); assert.equal(sent[0][1].news.k, 'death'); L.tick(now + 2 * MIN); assert.equal(sent.length, 1, 'told once');
  assert(!c.feel, 'they do not know yet'); Story.tick(now); for (let i = 0; i < 12 && !g.letters.some(l => l.news); i++) { g.letters.forEach(l => { l.read = true; }); Story.tick(now + (i + 2) * 5 * MIN); }
  const l = g.letters.find(q => q.news); assert(l && l.family === 'homedeath', 'the letter'); clean(l.body); assert.equal(c.news.length, 1);
  const hide = l.choices.findIndex(q => q.fx.news === 'hide'); assert(Story.choose(l.id, hide, now)); assert(c.news.length === 1 && !c.feel);
  roll(0.01); g.feuds = []; L.dawn(l.at + MIN); real(); assert.equal(c.news.length, 1, 'a day to read the letter first');
  const was = c.loyalty; roll(0.01); g.feuds = []; L.dawn(l.at + Balance.feel.day * MIN); real(); assert(!c.news.length && c.loyalty <= was - 15 && F.is(c, 'grieving') && F.of(c)[0].text.includes('You knew') || c.feel.why.includes('You knew')); assert(sent.some(s => s[0] === 'found'));
  // told: grief and trust. home for a while: gone from party and post, back in better spirits
  wipe(); L.arrived(c.id, { k: 'death', name: 'Ada', rel: 'mother' }, now); assert(L.answer(c.id, { k: 'death', name: 'Ada' }, 'tell', now)); assert(F.is(c, 'grieving') && c.loyalty > 60 && !c.news.length);
  wipe(); g.party = [c.id]; L.arrived(c.id, { k: 'birth', name: 'Ada', rel: 'daughter' }, now); assert(L.answer(c.id, { k: 'birth', name: 'Ada' }, 'visit', now));
  assert(c.busy === 'visit' && !g.party.length && C.ready(c.id, now).startsWith('At home for 30') && Meta.appoint('cook', c.id) !== '' && !L.canVisit(c.id) && F.today(now).visit.includes(c)); assert(!C.setParty([c.id]).some(id => !C.ready(id, now)));
  assert(F.toBed(c.id, now) !== '');
  L.tick(now + 29 * MIN); assert.equal(c.busy, 'visit'); L.tick(now + 31 * MIN); assert(!c.busy && c.morale > 90);
  wipe(); assert(L.answer(c.id, { k: 'death', name: 'Ada' }, 'visit', now) && c.busy === 'visit' && !c.feel, 'they may go home even when they had found out');
  // no room for the letter: they hear by themselves. Dead before it was sent: no letter
  { const n = { k: 'death', name: 'Ada', rel: 'mother' }, q = story.queue; wipe(); story.queue = Array.from({ length: 12 }, () => ({ family: 'citizen', sub: {} })); Meta.emit('home', { id: c.id, pid: c.pid, news: n }); assert(F.is(c, 'grieving') && !c.news.length);
    const late = C.list(o => o !== c && !ids.slice(0, 5).includes(o.id))[0]; g.letters = []; story.queue = [{ family: 'homedeath', sub: { cid: late.id, pid: late.pid, news: n } }]; C.kill(late.id, 7, 'fell', now); Story.tick(now + 500 * MIN); assert(!g.letters.some(x => x.news), 'nobody left to tell'); story.queue = q; }
  // a letter nobody opened: they hear of it, and it is not held against you. And nobody goes home in the middle of a descent
  { wipe(); const n = { k: 'death', name: 'Ada', rel: 'mother' }; g.letters = [{ from: { cid: c.id }, news: n, read: false }]; L.arrived(c.id, n, now); const had = c.loyalty; roll(0.01); L.dawn(now + Balance.feel.day * MIN); real(); assert(!c.news.length && F.is(c, 'grieving') && c.loyalty === had && !c.feel.why.includes('You knew'));
    wipe(); g.under = { run: { party: [c.id], over: null } }; assert(!L.canVisit(c.id));
    // the same goes for a post, an errand and the infirmary
    { const b0 = g.floor.best; g.floor.best = Math.max(b0, 10); assert(/Undercroft/.test(Meta.appoint('cook', c.id)) && Meta.sendExped('errand', [c.id], now) !== '' && !c.busy); c.sick = now + 9 * MIN; assert(/Undercroft/.test(F.toBed(c.id, now)) && !c.busy); c.sick = 0; g.floor.best = b0; }
    { const n = C.list().length; assert(!C.release(c.id, now) && C.offer(C.list(o => o !== c)[0].id, [c.id], now).xp === 0 && C.list().length === n, 'nobody leaves in the middle of a descent'); }
    g.under.run.over = 'loss'; assert(L.canVisit(c.id)); delete g.under; }
  // a couple, and a baby that is really born
  const q = C.list(o => Sim.expecting(o.pid))[0]; if (q) { const n = S.people.length, k = Sim.newborn(q.pid); assert(k && S.people.length === n + 1 && P[q.pid].kids.includes(k.id) && k.city === P[P[q.pid].partner].city); }
  const m = C.list(o => P[o.pid].partner != null && !P[P[o.pid].partner].away)[0]; assert(m, 'somebody with a partner'); const ex = P[P[m.pid].partner]; sent = []; g.mail = 0; P[m.pid].left = S.t - 3 * Sim.YEAR; roll(0.01); L.dawn(now); real(); assert(P[m.pid].partner == null && ex.partner == null && sent.some(s => s[1].news?.k === 'left'));
  assert(L.answer(99999, { k: 'left', name: 'x' }, 'tell', now) && !L.answer(99999, { k: 'left', name: 'x' }, 'visit', now), 'gone in the meantime');
}

// ---- the child who comes back ----
{
  wipe(); g.dead = []; g.res.faith = 1e6; const c = C.list(o => P[o.pid].kids.length)[0] || C.list()[0], p = P[c.pid], kid = P.find(q => !q.dead && !q.away && Sim.age(q) > 19 && Sim.age(q) < 40);
  p.kids = [kid.id]; kid.parents = [p.id]; g.party = []; const gun = C.makeGear('weapon', 2, 8); C.equip(c.id, gun); C.kill(c.id, 6, 'fell', now); assert.equal(g.gear[gun].who, null);
  roll(0.99); assert(!L.heir()); roll(0); assert(L.heir() === kid); const got = C.call(1, now); real(); const k = C.get(got[0].id);
  assert(k.pid === kid.id && k.heir.of === c.name.split(' ')[0] && k.heir.floor === 6); assert.equal(k.gear.weapon, gun); clean(k.heir.line); assert(k.heir.why === 'finish' ? k.vow.n > 6 : k.loyalty === 30); L.carries(k).forEach(x => { clean(x.name); clean(x.text); });
  assert.equal(C.list(o => o.gear.weapon === gun).length, 1, 'one weapon, never a copy'); assert(!L.heir(), 'only once');
  // an offered parent, and a weapon somebody else carries now
  const o = C.list(x => x !== k)[0], kid2 = P.find(q => !q.dead && !q.away && q.id !== kid.id && Sim.age(q) > 19 && Sim.age(q) < 40); P[o.pid].kids = [kid2.id]; kid2.parents = [o.pid]; const g2 = C.makeGear('weapon', 1, 8); C.equip(o.id, g2); C.offer(k.id, [o.id], now); C.equip(k.id, g2);
  g.res.sigil = 1; const j = C.get(C.callNamed(kid2.id, now)[0].id); assert(j.heir.why === 'offered' && j.loyalty === 15 && F.is(j, 'angry') && j.gear.weapon == null); clean(j.heir.line); L.carries(j).forEach(x => { clean(x.name); clean(x.text); });
}

// a world from before any of this, and one that has not cleared floor 2
{ for (const c of C.list()) for (const k of ['scars', 'vow', 'kept', 'guilt', 'did', 'turned', 'news', 'fam', 'baby', 'mourned', 'heir']) delete c[k]; delete g.feuds; delete g.mail; L.tick(now); L.dawn(now); for (const c of C.list()) { assert(C.stats(c.id).power > 0); L.carries(c); C.fighter(c.id); } g.floor.best = 1; assert(!L.floor(fight(), { win: true, saved: [], dead: [] }, { n: 1 }, [], now).said.length); }
assert.doesNotThrow(() => JSON.parse(JSON.stringify(g)));
console.log('life ok');
