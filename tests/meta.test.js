// Run: node tests/meta.test.js
const assert = require('assert');
const Balance = require('../src/balance.js'), Sim = require('../src/sim.js');
require('../src/data-heroes.js');
const Champs = require('../src/champs.js'), D = require('../src/data-meta.js'), Meta = require('../src/meta.js');

const MIN = 60000, HOUR = 3600000;
let now = new Date(2026, 11, 28, 12).getTime();

function finite(o, path = 'g') {
  if (typeof o === 'number') assert(Number.isFinite(o), path + ' is ' + o);
  else if (o && typeof o === 'object') for (const k in o) finite(o[k], path + '.' + k);
}

// ---- tables ----
assert(D.MAIN.length >= 45, 'main ' + D.MAIN.length);
assert(D.DAILY.length >= 25); assert(D.ACH.length >= 70, 'ach ' + D.ACH.length); assert(Object.keys(D.BUILDINGS).length === 12); assert.deepEqual(D.POSTS.map(p => p.at).sort(), Object.keys(D.BUILDINGS).sort(), 'one job for each building');
assert(D.LAWS.length === 14); assert(D.PERKS.length >= 20); assert(D.EXPEDS.length >= 12); assert(D.GIFTS.length === 28);
assert(D.ALIGN.grace.length === 5 && D.ALIGN.dread.length === 5);
for (const list of [D.MAIN, D.DAILY, D.ACH, D.EXPEDS, D.LAWS, D.PERKS]) assert.equal(new Set(list.map(x => x.id)).size, list.length, 'duplicate id');
for (const b of Object.values(D.BUILDINGS)) assert(b.levels.length === 10 && b.levels.every(t => t && !/NaN|undefined/.test(t)));
for (const x of D.EXPEDS) assert(x.stories.length >= 4 && x.stories.every(s => s.includes('{name}')) && [1, 4, 8].includes(x.hours), x.id);
for (const src of [...Object.values(D.BUILDINGS).map(b => b.fx(10)), ...D.LAWS.map(l => l.fx), ...D.PERKS.map(p => p.fx), ...D.POSTS.map(p => ({ [p.fx]: p.v })), ...D.ALIGN.grace.map(t => t.fx), ...D.ALIGN.dread.map(t => t.fx)])
  for (const k in src) assert(D.EFFECTS[k], 'unknown effect ' + k);

// ---- old save ----
Sim.create(7);
assert(!Sim.S.g);
Meta.attach(Sim.S, now);
assert.equal(Sim.S.g.res.faith, Balance.start.faith);
delete Sim.S.g.quests.gifts; Sim.S.g.res.faith = 999; Meta.attach(Sim.S, now);
assert(Sim.S.g.quests.gifts && Sim.S.g.res.faith === 999, 'attach fills gaps only');
for (const [name, e] of Object.entries(D.EFFECTS)) assert(Number.isFinite(Meta.effect(name)), name + ' ' + e.kind);
assert.equal(Meta.effect('atkMul'), 1); assert.equal(Meta.effect('critAdd'), 0); assert.equal(Meta.effect('forgeMax'), 0); assert.equal(Meta.effect('nothing'), 0);

// ---- ten minutes of early play; the opening call of three is free ----
Sim.create(8); Meta.attach(Sim.S, now);
let G = Sim.S.g;
Meta.daily(now);
const claimAll = () => { while (Meta.claimMain()); };
Meta.gain({ faith: 3 * Balance.call.one }); assert.equal(Champs.call(3, now).length, 3); claimAll();
assert.equal(Math.floor(G.res.faith), Balance.start.faith + 60, 'first quest paid');
const first = G.order[0];
for (let m = 1; m <= 10; m++) {
  for (let s = 0; s < 60; s++) Meta.tick(now += 1000, 1 / 60);
  if (m % 2 === 0) {
    const n = m / 2, r = Balance.reward(n);
    G.floor.best = n; Meta.gain({ faith: r.faith, essence: r.essence, ore: r.ore }); Meta.emit('floor', { n, win: true, first: true, stars: 3 });
    if (n === 1) Champs.feed(first, 20);
    if (n === 2) { G.letters.push({ id: 1, read: true }); Meta.emit('letter', { id: 1 }); }
    claimAll();
    if (n === 2) { assert.equal(Meta.canBuild('forge'), ''); assert(Meta.build('forge')); claimAll(); }
  }
}
console.log('faith after 10 minutes, floors 1-5: ' + Math.floor(G.res.faith) + ' (ten-call ' + Balance.call.ten + ')');
assert(G.res.faith >= Balance.call.ten, 'first ten-call in ten minutes');
assert(Champs.get(first).lvl > 1, 'yard pays out');
assert.equal(Meta.nextGoal().id, 'beds');
Meta.gain({ faith: Balance.call.ten }); assert(Champs.call(10, now), 'the free ten-call'); // granted by the opening flow
assert.equal(Meta.badges(now).summon, 0, 'no room for ten yet');
{ const beds = Champs.cap(); assert(Meta.build('houses') && Meta.build('houses')); assert.equal(Champs.cap(), beds + 12, 'every level of the Houses is six beds'); } assert(Meta.claimMain());
console.log('faith left with room for ten more: ' + Math.floor(G.res.faith));
assert(Champs.call(10, now), 'first bought ten-call');

// ---- breaches ----
const seen = [], hear = t => { if (/^breach/.test(t)) seen.push(t); }; Meta.listeners.push(hear);
const openPlay = (n, opts) => { for (let i = 0; i < n; i++) Meta.tick(now += MIN, 1, opts); };
const step = G.quests.main; G.quests.main = 10; G.breach.left = 3 * MIN;
openPlay(10, { battle: true }); assert.equal(G.breach.left, 3 * MIN, 'no countdown during a floor');
openPlay(2); assert.deepStrictEqual(seen, ['breachSoon']);
openPlay(1); assert(G.breach.count === 1 && Sim.S.battles.some(b => b.breach) && G.breach.left >= 25 * MIN);
G.quests.main = step; const left = G.breach.left; openPlay(1); assert.equal(G.breach.left, left, 'none during the tutorial');
Meta.listeners.length = 0;

// ---- offline once, capped, clock backwards ----
const cap = 8 + Meta.effect('offlineHours'), before = G.res.faith, rate = Meta.faithRate();
const off = Meta.offline(now += 100 * HOUR);
assert.equal(off.faith, Math.floor(rate * cap * 60 * Balance.offlineShare));
assert(G.res.faith >= before + off.faith && off.news.length === 1);
assert.equal(Meta.offline(now).faith, 0, 'once');
assert.equal(Meta.offline(now - 5 * HOUR).faith, 0); assert.equal(Meta.offline(now).faith, 0, 'rewinding the clock pays nothing');
Meta.tick(now += 1000, -3); finite(G);

// ---- daily rollover ----
const d = Meta.daily(now);
assert.equal(d.list.length, 3); assert.equal(Meta.claimDaily(0), null);
const finishAll = () => G.quests.daily.list.forEach(q => { q.have = q.need; q.done = true; });
finishAll();
const had = G.res.faith, tomorrow = now + 24 * HOUR;
const d2 = Meta.daily(tomorrow);
assert(d2.day > d.day && d2.list.length === 3 && !d2.chest && G.res.faith > had, 'earned decrees are paid at rollover');
assert.equal(Meta.daily(now).day, d2.day, 'yesterday does not come back');
now = tomorrow; finishAll();
assert(Meta.claimDaily(0) && Meta.claimDaily(1) && Meta.claimDaily(2) && Meta.claimChest()); assert.equal(Meta.claimChest(), null);
for (let i = 0; i < 40; i++) { const l = Meta.daily(now + i * 24 * HOUR).list; assert.equal(l.length, 3, 'day ' + i); }
now += 40 * 24 * HOUR;
assert.equal(Meta.weekKey(new Date(2027, 0, 1, 12).getTime()), '2026-W53'); assert.equal(Meta.weekKey(new Date(2027, 0, 4, 12).getTime()), '2027-W01');

// ---- gifts, titan, achievements ----
assert(Meta.claimGift(now)); assert.equal(Meta.claimGift(now), null); assert(Meta.claimGift(now += 30 * 24 * HOUR));
Meta.titanScore(2500, now); assert(Meta.claimTitan(0) && Meta.claimTitan(1)); assert.equal(Meta.claimTitan(1), null); assert.equal(Meta.claimTitan(2), null);
assert(Meta.claimAch('c1')); assert.equal(Meta.claimAch('c1'), null); assert.equal(Meta.claimAch('c100'), null);

// ---- belief, alignment, laws, perks ----
Meta.belief(0, 500); assert.equal(G.belief[0], 100); Meta.belief(0, -200); assert.equal(G.belief[0], 0);
const a0 = G.align; Meta.emit('miracle', { act: 'heal' }); Meta.emit('miracle', { act: 'smite' }); assert.equal(G.align, a0 + 0.4, 'Sim charges the cruel ones');
assert(Meta.setLaw('tithe', true) && Meta.setLaw('rest', true) && Meta.setLaw('dig', true)); assert(!Meta.setLaw('drill', true));
assert(Meta.effect('faithMul') > 1); assert(Meta.setLaw('tithe', false));
Meta.pay({ echo: G.res.echo }); assert(!Meta.buyPerk('might')); Meta.gain({ echo: 100 }); assert(Meta.buyPerk('might') && Meta.buyPerk('dowry')); assert(Meta.effect('atkMul') > 1);

// ---- expeditions ----
const [p, q, r] = G.order;
assert.equal(Meta.sendExped('orchard', [p, q], now), '');
assert(Meta.sendExped('scrap', [r], now), 'one slot early on');
assert.equal(Meta.claimExped(0, now), null);
const haul = Meta.claimExped(0, now += HOUR);
assert(haul.reward.faith > 0 && !haul.story.includes('{') && !Champs.get(p).busy);

// ---- staff ----
{
  for (const x of D.POSTS) assert(D.BUILDINGS[x.at] && x.jobs.every(j => Sim.JOBS.some(k => k[0] === j)) && !/NaN|undefined/.test(x.say(Math.abs(x.v))), x.id);
  for (const [j] of Sim.JOBS) assert(D.POSTS.some(x => x.jobs.includes(j)), 'no post suits a ' + j);
  const a = Champs.get(p), b = Champs.get(q), plain = Meta.effect('moraleRest'); Champs.setParty([p, q]);
  a.from.job = 'Chef'; a.star = 2; assert(Meta.suits(a).includes('cook'));
  assert.equal(Meta.appoint('cook', p), ''); assert(Math.abs(Meta.effect('moraleRest') / plain - (1 + 0.12 * 1.2 * 1.5)) < 1e-9);
  assert(!G.party.includes(p) && /cook/.test(Champs.ready(p, now)) && Meta.sendExped('orchard', [p], now), 'a cook cannot be elsewhere');
  const xp = a.xp + a.lvl * 1e6; a.morale = 50; Meta.tick(now += MIN, 1); assert(a.xp + a.lvl * 1e6 === xp && a.morale > 50, 'staff rest but do not train');
  { // practice alone: not on a post, not while the party fights
    const had = [a.traits, a.train, b.traits, b.train, G.build.yard]; a.traits = b.traits = ['brave', 'shy']; a.lvl = Math.max(a.lvl, 5); b.lvl = Math.max(b.lvl, 5); a.train = { hp: 0, atk: 0, def: 0, crit: 0 }; b.train = { ...a.train };
    Meta.tick(now += MIN, 1, { battle: true }); assert(!a.train.atk && !b.train.atk);
    Meta.tick(now += MIN, 1); assert(!a.train.atk && b.train.atk > 0); [a.traits, a.train, b.traits, b.train, G.build.yard] = had;
  }
  assert.equal(Meta.appoint('nurse', p), ''); assert(!G.staff.cook && G.staff.nurse === p && Meta.effect('moraleRest') === plain, 'one post each');
  assert.equal(Meta.appoint('nurse', q), ''); assert(!a.busy && b.busy === 'post', 'the old nurse is free');
  const had = G.build.library; G.build.library = 0; assert(Meta.appoint('librarian', p)); G.build.library = had;
  { const id = Champs.callFree(1, now)[0].id; Meta.appoint('mason', id); assert(Champs.release(id, now) && !('mason' in G.staff), 'going home empties the post'); }
  { // sent back against their will: no decree, no deed, only the count that ends the perk
    const id = Champs.callFree(1, now)[0].id, day = () => JSON.stringify(G.quests.daily), was = [day(), G.stats.released], n = G.stats.unwilling || 0; Champs.get(id).from.stays = 'low';
    assert(Champs.release(id, now)); assert.deepStrictEqual([day(), G.stats.released], was); assert.equal(G.stats.unwilling, n + 1);
  }
  assert.equal(Meta.appoint('nurse', null), ''); assert(!b.busy && !G.staff.nurse && !Champs.ready(q, now).includes('Works'));
}

// ---- JSON round trip ----
finite(Sim.S.g);
assert.deepStrictEqual(JSON.parse(JSON.stringify(Sim.S.g)), Sim.S.g);
finite(Meta.badges(now));

// ---- the whole quest chain, one step at a time ----
const hero = G.order[0];
const reach = (key, need) => {
  const [a, b] = key.split(':'), c = Champs.get(hero);
  if (a === 'stat') G.stats[b] = Math.max(G.stats[b] || 0, need);
  else if (a === 'build') G.build[b] = need;
  else if (a === 'best') G.floor.best = need;
  else if (a === 'champs') { G.build.barracks = 10; while (G.order.length < need) { Meta.gain({ sigil: 1 }); assert(Champs.callNamed(Sim.candidates().id, now)); } }
  else if (a === 'topLvl') c.lvl = need;
  else if (a === 'topStar') c.star = need;
  else if (a === 'topBond') c.bonds[G.order[1]] = need;
  else if (a === 'worn') assert(Champs.equip(hero, Champs.makeGear('weapon', 1, 1)));
  else if (a === 'genesis') G.genesis = need;
  else if (a === 'read') G.letters.push({ read: true });
  else assert.fail('no way to satisfy ' + key);
};
while (G.quests.main < D.MAIN.length) {
  const g = Meta.nextGoal(), step = D.MAIN[G.quests.main];
  assert(['earth', 'sanctum', 'stair', 'champs', 'summon', 'goals', 'letters'].includes(g.go.split(':')[0]) && (!g.go.includes(':') || g.go.endsWith(':errands') || D.BUILDINGS[g.go.split(':')[1]]), g.go);
  if (!g.done) reach(step.stat, step.need);
  assert(Meta.claimMain(), 'stuck at ' + g.id);
}
assert.equal(Meta.nextGoal().id, 'beyond1'); assert.equal(Meta.claimMain(), null);

// ---- Genesis ----
G.genesis = 0; G.floor.best = 29; assert(Meta.canGenesis()); assert.equal(Meta.genesis(hero, now, 99), null);
G.floor.best = 40; G.res.echo = 0;
Sim.S.roster.lamp = { lvl: 3, st: 'earth', battle: 4, city: 2, t0: 5, t1: 9, wins: 1, losses: 0 }; Sim.S.dust = 1234;
assert.equal(Meta.genesis(999999, now, 99), null);
const echo = Meta.genesisEcho(), perks = G.perks, ach = Object.keys(G.quests.ach).length, name = Champs.get(hero).name;
const S2 = Meta.genesis(hero, now, 99);
G = S2.g;
assert(S2 === Sim.S && G.genesis === 1 && G.floor.best === 0 && G.res.echo === echo && S2.dust === 1234);
assert(G.perks === perks && Object.keys(G.quests.ach).length >= ach);
assert.equal(G.ascended[0].name, name); assert.equal(G.res.faith, Balance.start.faith + 400);
assert(S2.roster.lamp.st === 'ready' && !S2.roster.lamp.battle && Champs.list(c => c.key === 'lamp').length === 1);
finite(G);
Meta.tick(now += MIN, 1); Meta.offline(now += HOUR); Meta.badges(now);
console.log('meta ok');
