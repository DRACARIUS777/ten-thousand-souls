// node tools/play.js tools/try-under.js [WxH]
// Real modules and the real battle screen; only the opening is switched off and fights are stepped to their end at once.
const assert = require('assert');
module.exports = async ({ page }) => {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'Opening', { value: { start() {} } });` });
  const hook = () => page.eval('window.__go = UI.go; UI.go = (n, a) => { if (a?.battle) window.__b = a.battle; return __go(n, a); }; return 1');
  await page.goto(); await page.wait(2500);
  const tag = await page.eval('innerWidth + ""'), shot = n => page.shot(`un-${n}-${tag}`);
  const tidy = () => page.eval('document.querySelectorAll("dialog").forEach(d => { d.close(); d.remove(); }); document.querySelectorAll("#toasts>*").forEach(t => t.remove()); return 1');
  const view = () => page.eval('const e = document.querySelector(".s-under"); return !e ? UI.current : e.querySelector(".un-offer") ? "offer" : e.querySelector(".un-map") ? "map" : e.querySelector(".un-sum") ? "sum" : e.querySelector("[data-do=un-on]") ? "after" : e.querySelector("[data-do=un-choose]") ? "event" : e.querySelector("[data-do=un-fight]") ? "wait" : "door"');
  const tap = async sel => { await tidy(); await page.eval(`document.querySelector('${sel}').click(); return 1`); await page.wait(250); };
  const bad = () => page.eval('const e = document.querySelector(".s-under"); return { small: [...e.querySelectorAll("*")].filter(x => !x.closest("svg,canvas,.champ,.sr") && [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 13).map(x => x.tagName + "." + x.className).slice(0, 5), wide: e.scrollWidth > e.clientWidth + 1, tiny: [...e.querySelectorAll("button:not(:disabled),summary")].filter(x => x.offsetHeight && x.offsetHeight < 44 && !x.matches("summary")).map(x => x.className).slice(0, 5) }');
  const look = async n => { await tidy(); await shot(n); assert.deepStrictEqual(await bad(), { small: [], wide: false, tiny: [] }, n); };
  // play the fight on screen to its end, then wait for the screen to hand back
  const fight = async (lose) => {
    await tidy(); assert.strictEqual(await page.eval('return UI.current'), 'battle');
    await page.eval(`const b = window.__b; ${lose ? 'for (const u of b.units) if (u.side === "us") { u.hp = 0; u.state = "down"; } b.over = true; b.win = false;' : 'for (let i = 0; i < 20000 && !b.over; i++) { for (const u of b.units) if (u.side === "us") u.hp = u.max; Arena.step(b); }'} return b.over`);
    for (let i = 0; i < 40 && await page.eval('return UI.current') === 'battle'; i++) { await tidy(); await page.wait(300); }
    assert.strictEqual(await page.eval('return UI.current'), 'under', 'battle did not hand back');
    await page.wait(200);
  };
  await tidy(); await hook();
  await page.eval(`
    const g = Sim.S.g; g.res.faith = 1e6; g.floor.best = 9; g.build.barracks = 2; Champs.call(10, Date.now());
    for (const id of g.order) { const c = g.champs[id]; c.star = 3; Champs.giveXp(id, 60000); }
    Champs.autoParty(Date.now()); UI.go('under'); return 1`);
  await page.wait(600);
  await look('door');
  await tap('.un-god.g-quiet'); await shot('god'); await tidy();
  await page.eval('document.querySelector(".s-under").scrollTop = 9999; return 1'); await look('door-foot');
  await tap('[data-do=un-start]');
  assert.strictEqual(await view(), 'map');
  await look('map');
  const seen = new Set(); let reloaded = false;
  for (let i = 0; i < 80; i++) {
    const v = await view();
    if (v === 'sum') break;
    if (v === 'battle') { if (!seen.has('battle')) { seen.add('battle'); await page.wait(1500); await shot('battle'); } await fight(); }
    else if (v === 'map') {
      const step = await page.eval('return Sim.S.g.under.run.step');
      if (step >= 2 && !reloaded) { // reload mid-run
        reloaded = true; await look('map-mid');
        await tap('.un-chip'); await shot('detail'); await tidy();
        await tap('.un-face'); await shot('party'); await tidy();
        const was = await page.eval('return JSON.stringify(Sim.S.g.under.run)');
        await page.eval('UI.save(); return 1'); await page.wait(1200);
        await page.goto(); await page.wait(2500); await tidy(); await hook();
        await page.eval('UI.go("under"); return 1'); await page.wait(500);
        assert.strictEqual(await page.eval('return JSON.stringify(Sim.S.g.under.run)'), was, 'run changed over a reload');
        assert.strictEqual(await view(), 'map');
        continue;
      }
      // prefer room kinds not visited yet, to photograph them all
      const kind = await page.eval(`const n = [...document.querySelectorAll('.un-node.next')], seen = ${JSON.stringify([...seen])}; const p = n.find(x => !seen.includes(x.className.match(/k-(\\w+)/)[1])) || n[0]; p.classList.add('pick'); return p.className.match(/k-(\\w+)/)[1]`);
      seen.add(kind); await tap('.un-node.pick');
    } else if (v === 'offer') {
      if (!seen.has('o1')) { seen.add('o1'); await look('offer'); }
      await tap('[data-do=un-take]');
    } else if (v === 'event') {
      const id = await page.eval('return Sim.S.g.under.run.event.id'), k = ['rest', 'forge', 'shrine'].includes(id) ? id : 'story';
      if (!seen.has('e-' + k)) { seen.add('e-' + k); await look(k); }
      await tap('[data-do=un-choose]:not([disabled])');
    } else if (v === 'after') { if (!seen.has('after')) { seen.add('after'); await look('after'); } await tap('[data-do=un-on]'); }
    else assert.fail('stuck on ' + v);
  }
  assert.strictEqual(await view(), 'sum'); assert(reloaded, 'never reloaded');
  await look('summary');
  assert(await page.eval('return Sim.S.g.under.run === null && Sim.S.g.under.best === 1'), 'a win should open depth 1');
  // tablets of every kind, a reload in the middle of a fight, then a loss
  await tap('[data-do=un-again]'); await tap('[data-do=un-depth][data-id="1"]'); await look('door-deep'); await tap('[data-do=un-start]');
  const offer = async (n, list) => { await page.eval(`const r = Sim.S.g.under.run; r.offer = ${list}; r.boons = [{ id: "kindling", tier: 1 }, { id: "blanket", tier: 2 }]; UI.go("under"); return 1`); await page.wait(300); await look(n); };
  await offer('offer2', '[{ id: "bell", tier: 2 }, { id: "murmur", tier: 1 }, { id: "kiln", tier: 1 }]');
  await offer('offer3', '[{ id: "kindling", tier: 2 }, { id: "blanket", tier: 3 }, { id: "jackpot", tier: 1 }]');
  await tap('[data-do=un-take]');
  await tap('.un-node.next'); await tidy();
  await page.eval('UI.save(); return 1'); await page.wait(1200);
  await page.goto(); await page.wait(2500); await tidy(); await hook();
  await page.eval('UI.go("under"); return 1'); await page.wait(400);
  assert.strictEqual(await view(), 'wait'); await look('wait');
  await tap('[data-do=un-fight]'); await fight(true);
  assert.strictEqual(await view(), 'sum'); await look('lost');
  await tap('[data-do=un-again]'); await tap('[data-do=un-start]');
  if (await view() === 'door') await tap('[data-do=un-start]');
  // some of the party, then all of it, die on the Stair during a descent
  for (const all of [false, true]) {
    await page.eval(`const g = Sim.S.g; g.under.run = null; for (const c of Champs.list()) c.wound = 0; if (Champs.list().length < 5) Champs.call(10, Date.now()); Champs.autoParty(Date.now()); const why = Under.start(g.party.slice(), Date.now()); if (why) throw new Error(why); const r = g.under.run; r.fights = 1; r.loot.faith = 100; r.party.slice(${all ? 0 : 1}).forEach(id => Champs.kill(id, 9, 'fell', Date.now())); if (!${all}) r.hp[r.party[0]] = 0; UI.go('stair'); UI.go('under'); return 1`);
    await page.wait(400); assert.strictEqual(await view(), 'sum'); await look(all ? 'all-dead' : 'some-dead');
    const text = await page.eval('return document.querySelector(".un-sum").textContent');
    assert(all ? /Nobody came back.*fell on the Stair.*Nothing this time/s.test(text) : /Those who are left woke.*100 faith/s.test(text), text); assert(!/very much alive/.test(text), text);
    await tap('[data-do=un-again]');
  }
  console.log('after a loss:', await view(), 'seen:', [...seen].join(' '));
  console.log('under ok');
};
