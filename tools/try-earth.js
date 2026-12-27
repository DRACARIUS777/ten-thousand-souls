// node tools/play.js tools/try-earth.js [WxH]
const assert = require('assert');
module.exports = async ({ page }) => {
  await page.wait(2500);
  const tag = await page.eval('innerWidth + ""'), shot = n => page.shot(`earth-${n}-${tag}`), pause = ms => page.wait(ms);
  const shut = () => page.eval('document.querySelectorAll("dialog").forEach(d => { d.close(); d.remove(); }); return 1');
  await shut();
  await page.eval(`const g = Sim.S.g; g.floor.best = 6; g.quests.main = 10; g.res.faith = 900; g.res.sigil = 2; g.res.essence = 100; g.belief = g.belief.map((b, i) => (i * 17) % 90); g.breach.left = 1e9;
    for (const k of ['lamp', 'rust', 'saltwing', 'widow']) Sim.S.roster[k] ||= { lvl: 1, st: 'ready', city: 0, fx: 0, fy: 0, x: 0, y: 0, t0: 0, t1: 0, hp: 0, next: 0, until: 0, battle: 0, wins: 0, losses: 0, did: '' };
    UI.go('earth'); return 1`);
  await pause(1500); await shot('world');
  console.log('fps world', await page.fps());
  await page.click('[data-do="ea-belief"]'); await pause(400); await shot('belief'); await page.click('[data-do="ea-belief"]');
  await page.click('[data-do="ea-tab"][data-id="people"]'); await pause(300); await shot('people');
  await page.eval(`window.__p = Sim.S.people.find(p => p.city === 7 && Sim.age(p) > 28 && Sim.age(p) < 50 && p.partner != null && p.kids.length && !p.dead); UI.go('earth', { person: __p.id }); return 1`);
  await pause(2500); await shot('person');
  console.log('fps city', await page.fps());
  // Call by name, then the champion link and the talk in the street
  await page.click('[data-ea="call"]'); await pause(400); await shot('callconfirm');
  await page.click('dialog [data-yes]'); await pause(500);
  assert(await page.eval('!!__p.away'), 'not called');
  assert(await page.eval('!!document.querySelector(\'[data-do="ea-champ"]\')'), 'no champion link');
  await page.eval(`const q = Sim.S.people[__p.partner]; q.act = 'relax'; UI.go('earth', { person: q.id }); return 1`); await pause(5000); await shot('kin');
  // a breach: warning, then the rift
  await page.eval('Sim.S.g.breach.left = 40000; Sim.S.g.breach.city = null; return 1'); await pause(1800);
  assert(await page.eval('!document.querySelector(\'[data-ea="warn"]\').hidden'), 'no warning');
  await page.click('[data-ea="warn"]'); await pause(2500); await shot('warning');
  await page.eval('Sim.S.g.breach.left = 500; return 1'); await pause(1800);
  assert(await page.eval('Sim.S.battles.some(b => b.breach) || !!Sim.S.lastBattle?.breach'), 'no breach');
  await shot('breach');
  await page.eval('UI.go("earth", { city: 7 }); return 1'); await page.click('[data-do="ea-tab"][data-id="battle"]'); await pause(800); await shot('battletab');
  await page.click('[data-do="ea-tab"][data-id="roster"]'); await pause(500); await shot('legends');
  await page.click('[data-do="ea-tab"][data-id="events"]'); await pause(500); await shot('events');
  await page.click('[data-do="ea-tab"][data-id="events"]'); await page.click('[data-do="ea-globe"]'); await pause(2000); await shot('globe');
  await page.eval("const c = document.querySelector('.ea-map'); for (let i = 0; i < 60; i++) c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); return 1"); await pause(300); await shot('stair');
  // the Stair in the world leads to the Stair
  assert(await page.eval(`
    const c = document.querySelector('.ea-map'), r = c.getBoundingClientRect(); window.__went = null; const go = UI.go; UI.go = n => { window.__went = n; return true; };
    for (let x = r.width - 2; x > 0 && !window.__went; x -= 6) for (const f of [0.3, 0.45]) { for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: r.x + x, clientY: r.y + r.height * f, bubbles: true })); if (window.__went) break; }
    UI.go = go; return window.__went === 'stair'`), 'the Stair cannot be tapped');
  // letters
  await page.eval('UI.go("letters"); return 1'); await pause(300);
  await page.eval('Sim.S.g.story.last = 0; for (let i = 0, t = Date.now(); i < 6; i++) Story.tick(t += 300000); Sim.S.g.letters.forEach(l => l.at = Date.now() - 60000); UI.refresh(); return 1');
  await pause(700); await shut(); await shot('inbox');
  await page.click('.ea-env'); await pause(500); await shot('letter');
  assert(await page.eval('!!document.querySelector(".ea-sheetpaper")'), 'letter did not open');
  await page.eval('[...document.querySelectorAll(\'[data-do="ea-answer"]\')].find(b => !b.disabled)?.click(); return 1'); await pause(400); await shot('answered');
  assert(await page.eval('!!document.querySelector(".ea-answered")'), 'answer not shown');
  await page.eval('Sim.S.g.letters.length = 0; UI.go("letters"); return 1'); await pause(300); await shot('noletters');
  assert(await page.eval('document.documentElement.scrollWidth <= innerWidth'), 'sideways overflow');
  console.log('earth ok');
};
