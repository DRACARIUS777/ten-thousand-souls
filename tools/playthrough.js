// A new game played by tapping what a player sees: node tools/play.js tools/playthrough.js [WxH]
// PART=open,early,mid,death,late (default: all). Each part saves the world, so a later one can be run on its own.
const assert = require('assert'), player = require('./player');
const PART = (process.env.PART || 'open,early,mid,death,late').split(',');

module.exports = async ({ page }) => {
  const p = await player(page, 'pl'), { click, has, shot, clear, until, dialog } = p;
  await p.reload();
  const ev = js => page.eval(js);
  const state = () => ev(`const g = Sim.S.g; return { floor: g.floor.best, champs: Object.keys(g.champs).length, dead: g.dead.length, faith: Math.floor(g.res.faith), essence: Math.floor(g.res.essence), ore: Math.floor(g.res.ore), letters: g.letters.length, screen: UI.current }`);
  // fight the floor the sheet is open on, on auto at x3, and stop at the result
  async function fight(label) {
    await click('dialog [data-do=st-climb]');
    await p.until('UI.current === "battle"', 5000);
    await page.wait(600); if (await has('dialog.scene [data-skip]')) { await shot(label + '-scene'); await clear(); }
    await page.wait(2500); await shot(label + '-battle');
    if (!await ev('return Sim.S.g.set.auto')) await click('[data-do=st-auto]');
    while (await ev('return (Sim.S.g.set.battle || 1) !== 3')) await click('[data-do=st-speed]');
    assert(await until('document.querySelector(".st-summary, .st-grave")', 150000), 'the fight never ended');
    await page.wait(400);
    while (await has('.st-grave button')) { await shot(label + '-grave'); await click('.st-grave button'); await page.wait(500); }
    await page.wait(2200); if (await has('dialog.scene [data-skip]')) await clear();
    await shot(label + '-result');
    console.log(label, JSON.stringify(await state()));
  }

  // a first visit plays a short scene; let it be read, then get on with it
  const nav = async id => { await click(`#nav [data-id=${id}]`); await page.wait(900); if (await has('.talk')) { await shot('scene-' + id); await clear(); } };

  if (PART.includes('open')) {
    await until('document.querySelector("dialog.scene")', 8000); await page.wait(1200); await shot('01-hello');
    for (let i = 0; i < 12 && await has('dialog.scene [data-next]'); i++) await click('dialog.scene [data-next]');
    await page.wait(500); await shot('02-offer');
    // turn the offer down: the free three must still be there, on every way to them
    await click('dialog [data-no]'); await page.wait(400); await nav('stair'); await click('.st-now'); await page.wait(400); await shot('02b-nobody');
    await click('dialog .st-go [data-id=summon]'); await page.wait(500); await shot('02c-still-free');
    assert(!await has('[data-do=su-call]'), 'paid calls on offer before the free three');
    await click('[data-do=ch-first]'); await page.wait(1200); await shot('03-beam');
    await until('document.querySelector(".sc-person")', 9000); await shot('04-person');
    for (let i = 0; i < 3 && await has('dialog [data-next]'); i++) { await click('dialog [data-next]'); await page.wait(300); if (i === 1) await shot('05-person3'); }
    await shot('06-hand'); await click('dialog [data-done]'); await page.wait(600); await shot('07-floorone');
    await clear(); await nav('stair'); await shot('08-stair'); await clear();
    await click('.st-now'); await page.wait(500); await shot('09-sheet');
    await fight('10-f1');
    await p.dump('open');
  }
  if (PART.includes('early')) {
    if (!PART.includes('open')) await p.load('open');
    await clear();
    // level up, the way the game points at it
    await nav('champs'); await page.wait(400); await shot('11-champs');
    await click('.sc-cell .champ'); await page.wait(400); await shot('12-champ');
    await click('[data-do=ch-level][data-id="1"]'); await page.wait(500); await shot('13-levelled');
    await click('#goal'); await page.wait(500); await shot('14-goal');
    await clear();
    await nav('stair'); await click('.st-now'); await fight('15-f2');
    await clear();
    await p.pass(5); await page.wait(1000); await shot('16-after-f2');
    await clear(); await nav('letters'); await page.wait(500); await shot('17-letters');
    await click('.s-letters [data-do]'); await page.wait(500); await shot('18-letter');
    if (await has('.ea-paper button[data-do]:not([data-do*=back])')) { await click('.ea-paper button[data-do]:not([data-do*=back])'); await page.wait(500); await shot('19-answered'); }
    await clear(); await nav('earth'); await page.wait(900); await shot('20-earth');
    await nav('summon'); await page.wait(400); await shot('21-call');
    await nav('sanctum'); await page.wait(700); await shot('22-sanctum');
    await click('#goal'); await page.wait(600); await shot('23-goal');
    console.log('early', JSON.stringify(await state()));
    await p.dump('early');
  }

  const goFloor = async () => { await clear(); await nav('stair'); await page.wait(400); await click('.st-now'); await page.wait(300); };
  // later content only: a party that has been at it a while
  const boost = (best, extra = '') => ev(`const g = Sim.S.g; g.floor.best = ${best}; for (let n = 1; n <= ${best}; n++) g.floor.stars[n] ||= 2;
    Object.assign(g.res, { faith: 40000, essence: 9000, ore: 900, sigil: 3 }); if (Champs.list().length < 5) Champs.callFree(5, Date.now()); for (const c of Champs.list()) { c.wound = 0; c.morale = 80; Champs.giveXp(c.id, 20000); } ${extra} Champs.autoParty(Date.now()); await UI.save(); UI.refresh(); return 1`);

  if (PART.includes('mid')) {
    await p.load('early');
    await ev('const g = Sim.S.g; for (const c of Champs.list()) { c.wound = 0; c.morale = Math.max(c.morale, 70); } return 1');
    for (const n of [3, 4, 5]) { await goFloor(); await fight('30-f' + n); }
    await clear(); await page.wait(1200); await nav('summon'); await page.wait(500); await shot('31-freeten');
    if (await has('[data-do=su-gift]')) {
      await click('[data-do=su-gift]'); await page.wait(900); await click('dialog [data-skip]'); await page.wait(400); await shot('32-ten');
      const n = await ev('return Champs.list().length'); await p.reload();
      assert.strictEqual(await ev('return Champs.list().length'), n, 'ten-call lost on reload');
      await clear(); await nav('summon'); assert(!await has('[data-do=su-gift]'), 'free ten twice');
    } else p.note('no free ten after floor ' + await ev('return Sim.S.g.floor.best'));
    await click('[data-do=su-tab][data-id=legends]'); await page.wait(300); await shot('33-sealed');
    await nav('champs'); await page.wait(400); await shot('34-roster');
    await click('[data-do=ch-auto]'); await click('.sc-token'); await page.wait(300); await shot('35-formation'); await click('[data-do=ch-row][data-id="1"]');
    await click('.sc-cell .champ'); await page.wait(400); await click('[data-do=ch-gear][data-id=armor]'); await page.wait(400); await shot('36-gear');
    if (await has('dialog [data-wear]')) await click('dialog [data-wear]');
    await clear(); await nav('sanctum'); await page.wait(500);
    await click('.sc-spot[data-id=forge]'); await page.wait(400); await shot('37-forge');
    if (await has('dialog [data-sa=build]')) await click('dialog [data-sa=build]');
    await page.wait(600); await shot('38-built'); await clear();
    await boost(9); await goFloor(); await shot('39-boss-sheet'); await fight('40-f10'); await clear();
    await p.dump('mid');
  }
  if (PART.includes('death')) {
    await p.load('mid'); await clear();
    await boost(29); await goFloor();
    await ev('const make = Arena.make; Arena.make = o => { const b = make(o); for (const u of b.units) if (u.side === "us") u.hp = u.max = 1; return b; }; return 1');
    await click('dialog [data-do=st-climb]'); await page.wait(800); await clear();
    if (!await ev('return Sim.S.g.set.auto')) await click('[data-do=st-auto]');
    while (await ev('return (Sim.S.g.set.battle || 1) !== 3')) await click('[data-do=st-speed]');
    assert(await until('/[0-9]s left/.test(document.querySelector(".st-battle").textContent)', 60000), 'nobody went down');
    assert.strictEqual(await ev('return document.querySelector("[data-do=st-speed]").textContent + (/[0-9]s left/.test(document.querySelector(".st-battle").textContent) ? "" : "?")'), 'x1', 'bleeding out at x3');
    assert(await until('document.querySelector(".st-grave")', 150000), 'nobody died'); await page.wait(1500); await shot('50-grave');
    const before = await ev('return JSON.stringify([Sim.S.g.dead.length, Champs.list().length])');
    await p.reload(); await shot('51-after-reload');
    assert.strictEqual(await ev('return JSON.stringify([Sim.S.g.dead.length, Champs.list().length])'), before, 'a reload undid a death');
    await clear(); await nav('champs'); await click('[data-do=ch-tab][data-id=fallen]'); await page.wait(300); await shot('52-fallen');
    await click('.sc-grave'); await page.wait(400); await shot('53-epitaph'); await click('[data-do=ch-back]');
    // reload in the middle of a fight
    await ev('for (const c of Champs.list()) { c.wound = 0; c.morale = 80; } return 1');
    await boost(29); await goFloor(); await click('dialog [data-do=st-climb]'); await page.wait(2500); await clear();
    const n = await ev('return Champs.list().length'); await p.reload(); await shot('54-reload-midfight');
    assert.strictEqual(await ev('return Champs.list().length'), n, 'leaving mid-fight lost somebody');
    // every champion gone: nothing is given back, and the sheet points at the Call
    await ev('for (const c of Champs.list()) Champs.kill(c.id, 29, "the Stair", Date.now()); await UI.save(); UI.go("stair"); return 1');
    await page.wait(600); await clear(); await click('.st-now'); await page.wait(400); await shot('55-nobody');
    await click('dialog .st-go [data-id=summon]'); await page.wait(500); await shot('56-call-again');
    assert(await has('[data-do=su-call]') && !await has('[data-do=ch-first]'), 'the free three came back');
  }
  if (PART.includes('late')) {
    await p.load('mid'); await clear(); await boost(31, 'for (const c of Champs.list()) { c.wound = 0; c.morale = 80; }');
    await ev('if (Champs.list().length < 9) Champs.callFree(9, Date.now()); UI.go("champs"); return 1'); await page.wait(400); await clear();
    await click('.sc-cell .champ'); await page.wait(300); await click('[data-do=ch-offer]'); await page.wait(400); await shot('60-offer');
    await click('dialog [data-food]'); await click('dialog [data-go]'); await page.wait(300); await shot('61-offer-confirm');
    await click('[data-yes]'); await click('[data-yes]'); await page.wait(400); await shot('62-offered'); await clear();
    await click('[data-do=ch-release]'); await page.wait(300); await shot('63-release'); await click('[data-yes]'); await page.wait(900); await shot('64-released'); await clear();
    await nav('sanctum'); await page.wait(400); await shot('65-sanctum-late'); await click('[data-do=sa-open][data-id=errands]'); await page.wait(400);
    await click('dialog [data-sa=trip]'); await click('dialog [data-sa=crew]'); await click('dialog [data-sa=send]'); await page.wait(300); await shot('66-errand'); await clear();
    await p.pass(62, 4); await ev('UI.go("sanctum"); return 1'); await clear(); await click('[data-do=sa-open][data-id=errands]'); await click('dialog [data-sa=claim]'); await page.wait(600); await shot('67-errand-home'); await clear();
    await nav('goals'); await clear();
    for (const t of ['decrees', 'main', 'ach', 'gift', 'titan', 'laws', 'codex']) { await click(`.st-goals [data-tab=${t}]`); await page.wait(400); await shot('68-goals-' + t); }
    await click('.st-goals [data-tab=ach]'); if (await has('[data-do=st-all]')) { await click('[data-do=st-all]'); await page.wait(500); await shot('69-claimed'); await clear(); }
    await click('.st-goals [data-tab=titan]'); await click('[data-do=st-titan]'); await page.wait(1500); await clear();
    if (!await ev('return Sim.S.g.set.auto')) await click('[data-do=st-auto]');
    assert(await until('document.querySelector(".st-summary")', 150000), 'titan never ended'); await page.wait(1800); await clear(); await shot('70-titan');
    // Earth: a breach, a person, a miracle
    await ev('UI.go("earth"); Sim.S.g.quests.main = Math.max(10, Sim.S.g.quests.main); Sim.S.g.breach.left = 1000; return 1'); await clear(); await page.wait(2500); await shot('71-breach');
    if (await has('[data-ea=warn]')) await click('[data-ea=warn]'); await page.wait(1500); await shot('72-breach-watch'); await clear();
    await click('.ea-tabs [data-id=people]'); await page.wait(400); await shot('73-people'); await click('[data-do=ea-find][data-id=sad]'); await page.wait(600); await shot('74-person');
    await click('[data-do=ea-follow]'); if (await has('[data-do=ea-act]')) await click('[data-do=ea-act]'); await page.wait(400); await shot('75-miracle'); await clear();
    await click('#gear'); await page.wait(300); await shot('76-settings'); await clear();
    // hours away
    await ev(`localStorage.setItem('off', +localStorage.getItem('off') + 9 * 3600000); return 1`); await page.wait(2500); await shot('77-away'); await clear();
    await p.reload(); await shot('78-continue'); await clear();
    // one fight under the Stair
    await ev('for (const c of Champs.list()) { c.wound = 0; c.morale = 80; } UI.go("sanctum"); return 1'); await clear();
    await click('[data-do=ui-go][data-id=under]'); await page.wait(600); await shot('80-under');
    await click('.s-under .btn.go'); await page.wait(900); await shot('81-under-map');
    await click('.s-under .un-node.next, .s-under .un-choice', 'Fight'); await page.wait(1500); await clear(); await shot('83-under-fight');
    if (await ev('return UI.current === "battle"')) {
      if (!await ev('return Sim.S.g.set.auto')) await click('[data-do=st-auto]');
      assert(await until('UI.current !== "battle" || document.querySelector(".st-summary")', 150000), 'undercroft fight never ended'); await page.wait(1800); await clear(); await shot('84-under-after');
    } else p.note('no undercroft fight: first room was not a fight');
  }
};
