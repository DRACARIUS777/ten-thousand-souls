// node tools/play.js tools/try-screens.js [WxH]   (THEME=light or dark to force one)
// Plays the real opening, then walks every sanctum, champion and Call surface in a real saved world.
const assert = require('assert');
module.exports = async ({ page }) => {
  if (process.env.THEME) await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: process.env.THEME }] });
  await page.goto(); await page.wait(2000);
  const tag = await page.eval('innerWidth + ""'), ev = js => page.eval(js), shot = async n => { await page.wait(450); await page.shot(`sc-${n}-${tag}`); };
  const click = async s => { await ev('document.getElementById("toasts").replaceChildren(); return 1'); await page.click(s); await page.wait(250); };
  const closeAll = () => ev('[...document.querySelectorAll("dialog[open] .x")].reverse().forEach(b => { b.hidden = false; b.click(); }); return 1');
  await shot('open');
  await click('dialog [data-skip]'); await shot('offer');
  await click('dialog [data-yes]'); await page.wait(900); await shot('beam');
  await page.wait(3500); await shot('card');
  for (let i = 0; i < 3; i++) await click('dialog [data-next]');
  await shot('three'); await click('dialog [data-done]'); await click('dialog [data-no]');
  assert.strictEqual(await ev('Champs.list().length'), 3);
  await closeAll();
  await ev('const g = Sim.S.g; UI.busy = true; g.res.faith = 9000; g.res.essence = 5000; g.res.ore = 900; g.res.sigil = 2; g.floor.best = 6; g.build.barracks = 4; Sim.S.dust = 1500; Champs.makeGear("weapon", 2, 5); Champs.makeGear("charm", 0, 2); UI.go("champs"); return 1');
  await shot('roster'); await click('.sc-token'); await shot('formation'); await click('[data-do="ch-row"][data-id="2"]');
  await click('.grid .card'); await shot('champ');
  await click('[data-do="ch-level"][data-id="10"]'); assert(await ev('Champs.list().some(c => c.lvl >= 10)'), 'no level up');
  await click('[data-do="ch-gear"][data-id="weapon"]'); await shot('gear'); await click('dialog [data-wear]');
  await ev('document.querySelector(".s-champ").scrollTop = 700; return 1'); await shot('champ-low');
  await click('[data-do="ch-offer"]'); await click('dialog [data-food]'); await click('dialog [data-go]'); await shot('offering'); await closeAll();
  await ev('UI.go("summon"); return 1'); await shot('summon');
  await click('[data-do="su-gift"]'); await click('dialog [data-skip]'); await shot('ten'); await click('dialog [data-done]');
  assert.strictEqual(await ev('Champs.list().length'), 13); assert(await ev('!document.querySelector("[data-do=su-gift]") && Sim.S.g.story.flags.freeTen === 1'), 'free ten offered twice');
  await click('[data-do="su-call"][data-id="1"]'); await page.wait(3500); await shot('one'); await closeAll();
  await click('[data-do="su-name"]'); await shot('byname'); await closeAll();
  await ev('Sim.S.g.floor.best = Math.max(10, Sim.S.g.floor.best); Sim.S.dust = Math.max(1000, Sim.S.dust); return 1'); await click('[data-do="su-tab"][data-id="legends"]'); await click('[data-do="su-legend"][data-id="10"]'); await shot('legends'); await closeAll();
  await ev('UI.go("sanctum"); return 1'); await page.wait(600); await shot('sanctum');
  { // people can be talked to, except while they pass the middle of a building or its name: that tap is for the building
    const free = `const at = e => { const b = e.getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); }, all = [...document.querySelectorAll('.sc-walker')], ok = all.filter(e => at(e) === e);`;
    let n = 0; const met = new Set(); // everybody comes out into the open sooner or later
    for (let i = 0; i < 60; i++) { const l = await ev(free + ' return ok.map(e => e.dataset.id)'); l.forEach(id => met.add(id)); n = l.length; if (n && i > 40) break; await page.wait(250); }
    console.log('people in the open', n, 'now,', met.size, 'in ten seconds, of', await ev('document.querySelectorAll(".sc-walker").length')); assert(n, 'nobody can be talked to');
    assert(await ev(`const s = [...document.querySelectorAll('.sc-spot')]; return s.every(e => { const b = e.getBoundingClientRect(), h = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return e.contains(h); })`), 'something covers a building');
    await ev(free + ' ok[0].click(); return 1'); await shot('talk');
  }
  await click('[data-do="sa-open"][data-id="staff"]'); await shot('staff'); await click('dialog [data-sa="hire"][data-id="cook"]'); await shot('staff-pick'); await click('dialog [data-sa="appoint"]'); await shot('staff-set');
  assert(await ev('const id = Sim.S.g.staff.cook; return !!id && !Sim.S.g.party.includes(id) && /cook/.test(Champs.ready(id, Date.now())) && Meta.posts()[0].text.length > 5'), 'no cook'); await closeAll();
  await ev('UI.go("champ", { id: Sim.S.g.staff.cook }); return 1'); await shot('cook'); await click('[data-do="ch-post"]'); await shot('job'); await click('dialog [data-post=""]'); assert(await ev('!Sim.S.g.staff.cook && UI.current === "champ"'), 'still cooking'); await closeAll(); await ev('UI.go("sanctum"); return 1'); await page.wait(600);
  await click('.sc-spot[data-id="forge"]'); await shot('forge-new'); await click('dialog [data-sa="build"]'); await shot('built'); assert(await ev('!!document.querySelector("dialog[open] [data-sa=build]")'), 'the sheet closed after building'); await shot('forge'); await closeAll();
  await click('[data-do="sa-open"][data-id="errands"]'); await click('dialog [data-sa="trip"]'); await click('dialog [data-sa="crew"]'); await shot('errands'); await click('dialog [data-sa="send"]'); await closeAll();
  for (const k of ['houses', 'kitchen', 'storehouse', 'circle', 'barracks', 'yard', 'infirmary', 'tavern', 'library', 'memorial', 'altar']) { await ev(`Sim.S.g.build.${k} ||= 1; document.querySelector('.sc-spot[data-id="${k}"]').click(); return 1`); assert(await ev('!!document.querySelector("dialog[open] .panel")'), k); await closeAll(); }
  await ev('const c = Champs.list().find(c => c.kind === "soul"); Champs.kill(c.id, 6, "the Stair", Date.now()); UI.go("champs", { tab: "fallen" }); return 1'); await shot('fallen');
  // everybody left is on a post: the floor sheet says so and leads to the staff list
  await ev('for (const c of Champs.list()) { if (c.kind === "soul" && Object.keys(Sim.S.g.staff).length < 2) Meta.appoint(["cook", "nurse"][Object.keys(Sim.S.g.staff).length], c.id); else c.wound = Date.now() + 6e5; } Champs.setParty([]); UI.go("stair", { floor: 1 }); return 1'); await page.wait(400); await shot('all-posted');
  await click('dialog [data-sheet="staff"]'); await page.wait(400); assert(await ev('return UI.current === "sanctum" && !!document.querySelector("dialog [data-sa=dismiss]")'), 'no way from the sheet to the staff'); await closeAll();
  assert(await ev('document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".screen")].every(s => s.scrollWidth <= s.clientWidth + 1)'), 'sideways scroll');
  // choosing a job starts and ends on the champion, and Back undoes one step at a time
  await ev('for (const c of Champs.list()) c.wound = 0; for (const p of Object.keys(Sim.S.g.staff)) Meta.appoint(p, null); UI.go("champs"); return 1'); await ev('UI.go("champ", { id: Champs.list().find(c => c.kind === "soul").id }); return 1'); const who = await ev('document.querySelector(".s-champ h2").textContent');
  await click('[data-do="ch-post"]'); await click('dialog [data-post="blacksmith"]'); assert(await ev('UI.current === "champ" && !!Sim.S.g.staff.blacksmith && !document.querySelector("dialog[open]")'), 'a job leads away from the champion');
  assert.strictEqual(await ev('document.querySelector(".s-champ h2").textContent'), who); await click('.sc-where button'); assert(await ev('UI.current === "sanctum" && !!document.querySelector("dialog[open]")'), 'where does not lead there'); await closeAll();
  await click('#back'); assert.strictEqual(await ev('UI.current'), 'champ'); await click('#back'); assert.strictEqual(await ev('UI.current'), 'champs');
  // several home at once: closing the preview sends nobody and says so, its own button sends them
  await ev('for (const c of Champs.list()) if (c.from) c.from.stays = ""; UI.go("champs"); return 1'); const beds = await ev('Champs.beds()');
  await click('[data-do="ch-home"]'); await click('dialog [data-h="all"]'); await click('dialog .sc-foot [data-h="look"]'); await shot('home'); await click('dialog .x');
  assert(await ev('/Nobody was sent home/.test(document.getElementById("toasts").textContent)'), 'closing the preview looks like sending'); assert.strictEqual(await ev('Champs.beds()'), beds);
  await click('[data-do="ch-home"]'); await click('dialog [data-h="all"]'); await page.click('dialog .sc-foot [data-h="look"]'); await page.click('dialog .sc-foot [data-h="go"]');
  assert(await ev('Champs.beds()') === beds && await ev('!!document.querySelector("dialog .sc-foot [data-h=go]")'), 'a double click sends people or closes the preview'); await page.wait(600); await click('dialog .sc-foot [data-h="go"]'); assert(await ev('Champs.beds()') < beds, 'nobody went home'); await closeAll();
  console.log('screens ok');
};
