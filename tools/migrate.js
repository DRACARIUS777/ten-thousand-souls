// A world saved by the first release, opened by the new game: node tools/play.js tools/migrate.js [WxH]
const assert = require('assert'), fs = require('fs'), path = require('path'), player = require('./player');
const OLD = path.join(__dirname, '..', 'tests', 'fixtures', 'first-release', 'sim.js');

module.exports = async ({ page }) => {
  const p = await player(page, 'mg'), { click, has, shot, clear, until } = p;
  // made by the old engine itself, with what a player of that release would have had
  const Old = (globalThis.LAND = require(path.join(path.dirname(OLD), 'land.js')), require(OLD));
  Old.create(12345);
  Old.S.dust = 5000; Old.pull(10); Old.pull(10);
  const keys = Object.keys(Old.S.roster).slice(0, 3); keys.forEach((k, i) => Old.deploy(k, i));
  Old.S.follows = [5, 77, 4321];
  for (let i = 0; i < 3000; i++) Old.step();
  const state = JSON.parse(JSON.stringify(Old.S));
  assert.strictEqual(state.v, 1);
  const before = { alive: state.alive, t: state.t, follows: state.follows, roster: Object.keys(state.roster).sort(), out: keys.filter(k => state.roster[k].st === 'earth'), names: state.follows.map(i => state.people[i].name), dust: state.dust };
  console.log('old world', JSON.stringify(before));
  await p.inject(JSON.stringify(state));
  assert(await until('document.querySelector("dialog.scene")', 8000), 'an old world gets no opening'); await shot('01-hello');
  const now = await page.eval(`const S = Sim.S; return { t: S.t, follows: S.follows, roster: Object.keys(S.roster).sort(), names: S.follows.map(i => S.people[i].name), dust: S.dust, champs: Champs.list().map(c => c.kind), deployed: Object.keys(S.roster).filter(k => S.roster[k].st === 'earth') }`);
  assert(now.t >= before.t, 'time went back');
  for (const k of ['follows', 'roster', 'names', 'dust']) assert.deepStrictEqual(now[k], before[k], k + ' changed');
  for (const k of before.out) assert(now.deployed.includes(k), k + ' is no longer on Earth');
  assert.strictEqual(now.champs.filter(k => k === 'legend').length, before.roster.length, 'legends missing from the champions');
  for (let i = 0; i < 12 && await has('dialog.scene [data-next]'); i++) await click('dialog.scene [data-next]');
  await click('[data-yes]'); await until('document.querySelector(".sc-person")', 9000);
  await click('dialog [data-skip]'); await shot('02-three'); await click('dialog [data-done]');
  assert.strictEqual(await page.eval('return Champs.list(c => c.kind === "soul").length'), 3, 'no three souls');
  assert.strictEqual(await page.eval('return Sim.S.g.party.filter(i => Champs.get(i).kind === "legend").length'), 0, 'legends climb before floor 10');
  await click('[data-yes]'); await page.wait(900); await clear(); await shot('03-stair');
  await click('#nav [data-id=champs]'); await page.wait(900); await clear(); await shot('04-champs');
  await click('#nav [data-id=earth]'); await page.wait(900); await clear(); await shot('05-earth');
  await click('.ea-tabs [data-id=roster]'); await page.wait(500); await shot('06-legends');
  console.log('migrate ok');
};
