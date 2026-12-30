// node tools/play.js tools/try-stair.js [WxH]   (PART=stair,battle,end,goals to run some of it)
// Uses the real modules; only the opening scene is switched off.
const assert = require('assert');
const PART = (process.env.PART || 'stair,battle,end,goals,lent,titan,reload,input,under,genesis').split(',');
module.exports = async ({ page }) => {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'Opening', { value: { start() {} } });` });
  await page.goto(); for (let i = 0; i < 100 && !await page.eval('return !!Sim.S?.g'); i++) await page.wait(100); await page.wait(1000);
  const tag = await page.eval('innerWidth + ""'), shot = n => page.shot(`st-${n}-${tag}`);
  const closeAll = async () => { for (let i = 0; i < 12 && await page.eval('!!document.querySelector("dialog")'); i++) { await page.eval('const d = document.querySelector("dialog"); (d.querySelector("[data-skip]") || d.querySelector(".x"))?.click(); return 1'); await page.wait(120); } await page.eval('document.querySelectorAll("#toasts>*").forEach(t => t.remove()); return 1'); };
  const wide = () => page.eval('return [...document.querySelectorAll("*")].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest("canvas,#flies,#toasts") && !e.matches(".st-step") && !e.closest(".tabs,#nav")).map(e => e.tagName + "." + e.className).slice(0, 5)');
  await closeAll();
  // a party of five around floor 14
  await page.eval(`
    const S = Sim.S, g = S.g; g.res.faith = 1e6; g.res.essence = 1e6; g.floor.best = 13; g.dawn = 1e15; for (let n = 1; n <= 13; n++) g.floor.stars[n] = 1 + n % 3;
    g.build.barracks = 2; Champs.call(10, Date.now());
    for (const id of g.order) { const c = g.champs[id]; c.star = 3; Champs.giveXp(id, 30000); c.fought = null; }
    Champs.autoParty(Date.now()); UI.go('stair'); return 1`);
  await page.wait(700); await closeAll();
  if (PART.includes('stair')) {
    await shot('stair');
    assert.deepStrictEqual(await wide(), [], 'sideways overflow on the stair');
    await closeAll(); await page.click('.st-now'); await page.wait(500); await shot('sheet');
    await page.eval('document.querySelector("dialog").scrollTop = 9999; return 1'); await page.wait(200); await shot('sheet2');
    const rows = () => page.eval('return JSON.stringify(Sim.S.g.formation)'), was = await rows();
    await page.click('[data-do=st-row]'); assert.notStrictEqual(await rows(), was, 'row did not change');
    // the floor page says so when nobody who goes is a mender, and names one who could
    const team = async (cls, wound, others) => { await closeAll(); await page.eval(`const g = Sim.S.g; window.__was ||= JSON.stringify([g.party, Object.values(g.champs).map(c => [c.id, c.cls, c.wound])]);
      for (const c of Object.values(g.champs)) { c.cls = 'blade'; c.wound = 0; } const c = Champs.get(g.party[0]); c.cls = '${cls}'; c.wound = ${wound} ? Date.now() + 6e5 : 0;
      if (${others}) Champs.list(c => !g.party.includes(c.id) && !Champs.ready(c.id, Date.now()))[0].cls = 'mender'; return 1`); await page.click('.st-now'); await page.wait(300);
      return page.eval('return document.querySelector("dialog .st-noheal")?.textContent || ""'); };
    assert.strictEqual(await team('mender', false, false), '', 'warned although a mender goes');
    assert(/no mender/.test(await team('mender', true, false)), 'a wounded mender stays behind');
    assert(!/free to go/.test(await team('blade', false, false)), 'nobody is free to go'); assert(/free to go/.test(await team('blade', false, true)), 'a free mender is not named'); await shot('noheal'); assert.deepStrictEqual(await wide(), [], 'the warning is too wide');
    await page.eval('window.__is = Feel.is; Feel.is = (c, k) => k === "sick" && c.cls === "mender" || __is(c, k); return 1'); assert(!/free to go/.test(await team('blade', false, true)), 'a sick mender is offered'); await page.eval('Feel.is = __is; return 1');
    await team('blade', false, true); await page.click('dialog [data-do=st-fill]'); await page.wait(300); assert(await page.eval('return !document.querySelector("dialog .st-noheal")'), 'Best party took no mender');
    // two menders, the stronger at odds with the warden: the name on the page is the one Best party takes
    for (const feud of [false, true]) {
      await team('blade', false, true); await closeAll();
      const [strong, calm] = await page.eval(`const g = Sim.S.g, now = Date.now(), out = Champs.list(c => !g.party.includes(c.id) && !Champs.ready(c.id, now)).slice(0, 2); for (const c of out) { c.cls = 'mender'; delete c.sick; delete c.feel; }
        const front = Champs.get(g.party[0]); front.cls = 'warden'; out.sort((a, b) => Champs.power(b.id) - Champs.power(a.id)); window.__feuds = g.feuds; g.feuds = ${feud} ? [{ a: front.id, b: out[0].id }] : []; return out.map(c => [c.id, c.name, Champs.power(c.id)])`);
      assert(calm[2] > strong[2] * 0.86, 'the two are too far apart for this check'); await page.click('.st-now'); await page.wait(300);
      const said = await page.eval('return document.querySelector("dialog .st-noheal").textContent'), want = feud ? calm : strong; assert(said.includes(want[1] + ' is free to go'), `feud ${feud}: ${said}`);
      await page.click('dialog [data-do=st-fill]'); await page.wait(300); assert(await page.eval(`return Sim.S.g.party.includes(${want[0]})`), 'Best party took another one'); await page.eval('Sim.S.g.feuds = __feuds; return 1');
    }
    await closeAll(); await page.eval('const [p, all] = JSON.parse(__was); Sim.S.g.party = p; for (const [id, cls, w] of all) Object.assign(Sim.S.g.champs[id], { cls, wound: w }); return 1');
    await closeAll();
    await page.eval('document.querySelector(".s-stair").scrollTop = 0; return 1'); await page.wait(300); await shot('stair-top');
  }
  const start = async (floor) => {
    await page.eval(`
      window.__n ||= { settle: 0, kinds: {}, seen: {} };
      if (!window.__wrapped) { window.__wrapped = true; const s = Arena.settle, st = Arena.step, mk = Arena.make;
        Arena.settle = (...a) => { __n.settle++; return s(...a); };
        Arena.make = o => window.__b = mk(o);
        Arena.step = b => { st(b); for (const e of b.ev) { __n.kinds[e.k] = (__n.kinds[e.k] || 0) + 1; (window.__ev ||= []).push(e); } }; }
      Sim.S.g.story.seen = Sim.S.g.story.seen || {}; UI.go('battle', { floor: ${floor} }); return 1`);
    await page.wait(500); for (let i = 0; i < 6 && await page.eval('!!document.querySelector("dialog.scene")'); i++) await page.click('dialog.scene [data-skip]');
  };
  if (PART.includes('battle')) {
    await page.eval('Sim.S.g.set.battle = 1; Sim.S.g.set.auto = false; return 1');
    const earth = await page.eval('return Sim.S.g.set.speed');
    await start(10); await page.wait(900); await shot('boss-card');
    await page.wait(3200); await shot('battle');
    await page.click('[data-power=smite]'); await shot('aim');
    const c = await page.eval('const r = document.querySelector(".st-field").getBoundingClientRect(); return [r.width * .72, r.height * .62]');
    await page.tap(...c); await page.wait(120); await shot('smite');
    const before = await page.eval('return [__b.tick, Object.values(Sim.S.g.champs).length]');
    await page.click('[data-do=st-pause]'); const t = await page.eval('return __b.tick'); await page.wait(400); assert.strictEqual(await page.eval('return __b.tick'), t, 'pause did not pause'); await page.click('[data-do=st-pause]');
    // (pulling out while paused is checked in the reload part)
    // 20 units, for the frame rate
    await page.eval('const them = __b.units.filter(u => u.side === "them" && !u.boss)[0] || __b.units.find(u => u.side === "them"); for (let i = 0; __b.units.length < 20; i++) __b.units.push({ ...them, uid: 900 + i, boss: false, scale: 1, x: 420 + (i % 7) * 70, y: 90 + (i % 5) * 70, buffs: [], hp: them.max = 1e7 }); for (const u of __b.units) { u.hp = u.max = Math.max(u.max, 1e6); } return 1');
    await page.wait(500); console.log('fps with', await page.eval('return __b.units.length'), 'units:', await page.fps()); await shot('crowd');
    // one of ours goes down
    await page.eval('const u = __b.units.find(u => u.side === "us"); u.hp = 0; u.state = "down"; u.bleed = 120; __b.downed.push(u.id); __b.energy = 100; return 1');
    await page.wait(700); await shot('down');
    assert(await page.eval('!document.querySelector(".st-fallen").hidden'), 'no fallen card');
    assert(before[0] > 0);
    // walking away asks first; saying no keeps the fight going
    await page.eval('UI.go("stair"); return 1'); await page.wait(200);
    assert.deepStrictEqual(await page.eval('return [UI.current, !!document.querySelector("dialog"), __n.settle]'), ['battle', true, 0]);
    assert(await page.eval('return !!localStorage["tts-battle"]'), 'no record with somebody down');
    await closeAll(); await page.wait(300); assert.strictEqual(await page.eval('return UI.current'), 'battle');
    await page.eval('UI.go("stair"); return 1'); await page.wait(200);
    await page.eval('[...document.querySelectorAll("dialog button")].find(b => b.textContent.trim() === "Retreat").click(); return 1');
    await page.wait(1500); await closeAll();
    assert.deepStrictEqual(await page.eval('return [__n.settle, !!document.querySelector(".st-result > *"), localStorage["tts-battle"] || null]'), [1, true, null]);
    assert.strictEqual(await page.eval('return Sim.S.g.set.speed'), earth, 'earth speed changed');
  }
  const until = async (js, ms = 90000) => { for (let i = 0; i < ms / 300; i++) { if (await page.eval(`return !!(${js})`)) return true; await page.wait(300); } return false; };
  const skip = closeAll;
  if (PART.includes('end')) {
    await page.eval('Sim.S.g.set.battle = 3; Sim.S.g.set.auto = true; for (const c of Champs.list()) c.wound = 0; return 1'); // anybody wounded in the parts before would open the floor page instead
    if (await page.eval('return !!window.__n')) await page.eval('__n.settle = 0; return 1');
    await start(2); assert(await until('document.querySelector(".st-summary")'), 'no victory');
    await page.wait(1500); await skip(); await page.wait(600); await shot('victory');
    assert.strictEqual(await page.eval('return __n.settle'), 1, 'settle must run once');
    assert.deepStrictEqual(await wide(), [], 'sideways overflow on the result');
    await skip(); await page.click('[data-do=st-next]'); await page.wait(600); console.log(await page.eval('return [UI.current, __b.floor, !!document.querySelector("dialog"), document.querySelector("dialog")?.textContent.slice(0,80), Sim.S.g.party.map(i => Champs.ready(i, Date.now()))]')); assert.strictEqual(await page.eval('return __b.floor'), 3, 'next floor'); await skip();
    // a lost fight with deaths (the floor 3 fight is ended first, or leaving it would ask)
    await closeAll(); await page.eval("Arena.withdraw(__b); return 1"); await page.wait(1500); await closeAll();
    await start(30); await page.eval('__n.settle = 0; for (const u of __b.units) if (u.side === "us") { u.hp = 1; u.max = 1; } return 1');
    assert(await until('document.querySelector(".st-grave")'), 'no memorial'); await page.wait(1800); await shot('grave');
    let graves = 0; while (await page.eval('!!document.querySelector(".st-grave button")')) { await page.click('.st-grave button'); graves++; await page.wait(250); }
    await page.wait(1200); await skip(); await shot('defeat');
    console.log('graves', graves, 'settled', await page.eval('return __n.settle'), 'events', JSON.stringify(await page.eval('return __n.kinds')));
  }
  if (PART.includes('goals')) {
    await closeAll();
    await page.eval('Sim.S.g.floor.best = 31; Sim.S.g.res.echo = 90; if (!Object.keys(Sim.S.g.champs).length) Champs.call(3, Date.now()); UI.go("goals"); return 1'); await page.wait(500); await skip(); await shot('goals');
    for (const tab of ['main', 'ach', 'gift', 'titan', 'laws', 'codex', 'genesis']) {
      await page.click(`.st-goals [data-tab=${tab}]`); await page.wait(350); await shot('goals-' + tab);
      assert.deepStrictEqual(await wide(), [], 'sideways overflow on ' + tab);
    }
    await page.click('.st-goals [data-tab=gift]'); await page.click('[data-do=st-gift]'); await page.wait(700); await shot('claim');
  }
  if (PART.includes('lent')) {
    await closeAll();
    await page.eval(`Sim.S.g.floor.best = 13; window.__handed = null; const b = Arena.make({ floor: 3, party: Champs.autoParty(Date.now()).map(i => Champs.fighter(i)), seed: 5, powers: ['smite', 'mend'] }); b.safe = true; window.__lent = b; UI.go('battle', { battle: b, done: x => window.__handed = x.over }); return 1`);
    await page.wait(600); await closeAll();
    await page.eval('const u = __lent.units.find(u => u.side === "us"); u.hp = 0; u.state = "down"; u.bleed = 120; __lent.downed.push(u.id); return 1'); await page.wait(500); await shot('safe');
    assert(await page.eval('return /door/.test(document.querySelector(".st-ffact").textContent)'), 'safe fight still sounds deadly');
    await page.eval('Sim.S.g.set.battle = 3; Arena.auto(__lent, true); return 1');
    for (let i = 0; i < 300 && await page.eval('return window.__handed === null'); i++) await page.wait(300);
    assert.strictEqual(await page.eval('return window.__handed'), true, 'done(b) not called');
    await page.eval('window.Under = { open: () => "Opens at floor 8." }; UI.go("stair"); return 1'); await page.wait(400); await closeAll(); await page.eval('document.querySelector(".st-under").scrollIntoView(); return 1'); await shot('under');
  }
  if (PART.includes('titan')) {
    await closeAll();
    await page.eval(`Sim.S.g.floor.best = 13; if (!Object.keys(Sim.S.g.champs).length) Champs.call(5, Date.now()); Champs.autoParty(Date.now()); const s = Arena.settle, mk = Arena.make; window.__t = 0; Arena.settle = (...a) => { __t++; return s(...a); }; Arena.make = o => window.__tb = mk(o); Sim.S.g.set.auto = false; UI.go('battle', { titan: true }); return 1`);
    await page.wait(600); await closeAll(); await page.wait(2600);
    const n = await page.eval('return Object.keys(Sim.S.g.champs).length');
    await page.eval('const u = __tb.units.find(u => u.side === "us"); u.hp = 0; u.state = "down"; u.bleed = 3; __tb.downed.push(u.id); return 1'); await page.wait(200); await shot('titan');
    await page.wait(600); await page.eval('__tb.timeLeft = 0.2; return 1');
    for (let i = 0; i < 40 && !await page.eval('return !!document.querySelector(".st-summary, .st-grave")'); i++) await page.wait(300);
    assert(await page.eval('return !document.querySelector(".st-grave")'), 'memorial for the living');
    assert.strictEqual(await page.eval('return Object.keys(Sim.S.g.champs).length'), n); assert.strictEqual(await page.eval('return __t'), 1);
    await page.wait(600); await shot('titan-result'); await closeAll(); await page.click('[data-do=st-titan-loot]'); await page.wait(300);
    assert.deepStrictEqual(await page.eval('return [UI.current, document.querySelector("[role=tab][aria-selected=true]").dataset.tab]'), ['goals', 'titan']);
  }
  const key = async k => { for (const type of ['keyDown', 'keyUp']) await page.cdp('Input.dispatchKeyEvent', { type, key: k, text: type === 'keyDown' ? k : undefined }); await page.wait(150); };
  const centre = sel => page.eval(`const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]`);
  const fresh = () => page.eval(`Sim.S.g.floor.best = 30; Sim.S.g.set.auto = false; Sim.S.g.set.battle = 1; for (const c of Object.values(Sim.S.g.champs)) { c.wound = 0; c.away = 0; } if (Champs.list().length < 5) Champs.call(10, Date.now()); for (const c of Champs.list()) { c.star = 4; Champs.giveXp(c.id, 1e5); c.fought = null; /* as usual for the level */ } Champs.autoParty(Date.now()); return 1`);
  const reload = async () => { await page.eval('await UI.save(); return 1'); await page.goto(); await page.wait(2500); };
  const rec = () => page.eval('return localStorage["tts-battle"] || null');
  if (PART.includes('reload')) {
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await fresh();
    const ticks = async n => { const t = await page.eval('return __b.tick'); for (let i = 0; i < 60 && await page.eval('return __b.tick') < t + n; i++) await page.wait(100); }; // the boss walks in first, slowly on a busy computer
    await start(5); await ticks(1);
    { const r = JSON.parse(await rec()); assert.deepStrictEqual([r.dead, r.downed], [[], []]); assert(r.up.length, 'the fight is not noted'); }
    const ids = await page.eval('const [a, b, c] = __b.units.filter(u => u.side === "us"); a.hp = 0; a.state = "dead"; __b.dead.push(a.id); b.hp = 0; a.tried = true; for (const o of Champs.list()) o.loyalty = 90; b.state = "down"; b.bleed = 900; __b.downed.push(b.id, c.id); return [a.id, b.id, c.id]');
    await ticks(2);
    const r = JSON.parse(await rec()); assert.deepStrictEqual([r.dead, r.downed], [[ids[0]], [ids[1]]], 'the rescued one must not be listed'); assert(r.up.includes(ids[2]), 'who is standing hears the last words'); assert(r.tried.includes(ids[0])); // a mender may be on the way to the second one too
    const tries = await page.eval('return Sim.S.g.floor.tries[5] || 0');
    await page.eval('delete Sim.S.g.story?.seen["first-death"]; if (Sim.S.g.story?.queue) Sim.S.g.story.queue = []; return 1');
    await reload(); await shot('recovered');
    assert.strictEqual(await rec(), null);
    assert.deepStrictEqual(await page.eval(`const s = Sim.S.g.story, d = Sim.S.g.dead.find(d => d.id === ${ids[0]}); return [!!s.seen['first-death'] || s.pending.includes('first-death') || s.waiting.includes('first-death'), s.queue.some(q => q.family === 'fallen' && q.sub.pid === d.pid) || Sim.S.g.letters.some(l => l.family === 'fallen' && l.from.cid === d.id)]`), [true, true], 'the story missed a death settled by a reload');
    assert.deepStrictEqual(await page.eval(`return [UI.current, !!document.querySelector('.st-grave'), Sim.S.g.dead.some(d => d.id === ${ids[0]}), !!Sim.S.g.champs[${ids[2]}], Sim.S.g.floor.tries[5]]`), ['battle', true, true, true, tries + 1]);
    // somebody tried to save them, and closing the page does not make the others forget it
    assert(await page.eval(`return Champs.list().every(o => o.loyalty > 84)`), 'a reload cost more loyalty than a retreat');
    while (await page.eval('!!document.querySelector(".st-grave button")')) { await page.click('.st-grave button'); await page.wait(200); }
    await page.wait(900); await closeAll(); await shot('recovered-result');
    assert(await page.eval('return /cut off/.test(document.querySelector(".st-summary").textContent)'));
    const n = await page.eval('return Sim.S.g.dead.length');
    await reload(); assert.strictEqual(await page.eval('return Sim.S.g.dead.length'), n); assert.notStrictEqual(await page.eval('return UI.current'), 'battle', 'recovered twice');
    for (const bad of ['{nonsense', '{"born":1,"floor":5,"downed":[],"dead":[1,2,3]}']) {
      await page.eval(`localStorage['tts-battle'] = '${bad}'; return 1`); await reload();
      assert.deepStrictEqual(await page.eval('return [!!Sim.S.g, Sim.S.g.dead.length, localStorage["tts-battle"] || null]'), [true, n, null]);
    }
    // ui.js's own buttons ask first, like the menu; a yes settles the fight as a retreat and the result still shows
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await fresh(); await start(5); await page.wait(600);
    await page.eval('__n.settle = 0; const b = document.createElement("button"); b.dataset.do = "ui-go"; b.dataset.id = "champs"; document.body.append(b); b.click(); b.remove(); return 1'); await page.wait(400);
    assert.strictEqual(await page.eval('return __n.settle'), 0, 'left without asking'); await page.click('dialog [data-yes]'); await page.wait(1200);
    assert.deepStrictEqual(await page.eval('return [UI.current, __n.settle, !!document.querySelector(".st-summary, .st-grave")]'), ['battle', 1, true]);
    // pulled out while paused: the result comes without having to press Resume
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await fresh(); await start(5); await page.wait(600); await page.click('[data-do=st-pause]'); await page.wait(200);
    await page.click('[data-do=st-leave]'); await page.wait(300); await page.click('dialog [data-yes]'); await page.wait(2500); assert(await page.eval('return !!document.querySelector(".st-summary, .st-grave")'), 'no result after pulling out while paused');
    // back after a long while: the welcome dialog opens over the result and must not replace it
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await page.wait(300); await closeAll(); await fresh(); await start(5); await page.wait(600);
    await page.eval('const u = __b.units.find(u => u.side === "us"); u.hp = 0; u.state = "dead"; __b.dead.push(u.id); return 1'); await page.wait(400);
    await page.eval('Object.defineProperty(Sim.S.g, "seen", { value: Date.now() - 6e5, enumerable: true, configurable: true }); return 1');
    await reload(); await shot('away'); await closeAll(); await page.wait(400);
    assert.deepStrictEqual(await page.eval('return [!!document.querySelector(".st-grave"), !!document.querySelector(".st-field")]'), [true, false]);
    await closeAll();
  }
  if (PART.includes('input')) {
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await fresh();
    await page.eval('Sim.S.g.floor.best = 30; return 1');
    await start(12); await page.wait(900); await closeAll(); await page.wait(3000);
    const ids = await page.eval('return [...document.querySelectorAll(".st-power")].map(b => b.dataset.power)');
    const log = () => page.eval('return (window.__cast ||= []).splice(0)');
    await page.eval('window.__cast = []; const c = Arena.cast; Arena.cast = (b, id, x, y) => { const ok = c(b, id, x, y); __cast.push([id, ok]); return ok; }; return 1');
    const reset = id => page.eval('__b.energy = 100; for (const p of __b.powers) p.cd = 0; for (const u of __b.units) u.hp = u.max = 1e6; return 1');
    for (let i = 0; i < ids.length; i++) {
      await reset(); if (ids[i] === 'refuse') await page.eval('const u = __b.units.find(u => u.side === "us"); u.hp = 0; u.state = "down"; u.bleed = 300; __b.downed.push(u.id); return 1');
      await page.wait(200); await key(String(i + 1)); const got = await log(); assert.deepStrictEqual(got, [[ids[i], true]], 'key ' + (i + 1) + ' ' + JSON.stringify(got));
    }
    console.log('keys', ids.join());
    const to = await page.eval('const r = document.querySelector(".st-field").getBoundingClientRect(); return [r.width * .7, r.y + r.height * .55]');
    const mouse = (type, [x, y]) => page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await reset(); await page.wait(200);
    let from = await centre('[data-power=smite]');
    await mouse('mousePressed', from); await mouse('mouseMoved', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]); await mouse('mouseMoved', to); await mouse('mouseReleased', to); await page.wait(200);
    assert.deepStrictEqual(await log(), [['smite', true]], 'mouse drag');
    await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    const touch = (type, p) => page.cdp('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await reset(); await page.wait(200);
    await touch('touchStart', from); for (let k = 1; k <= 6; k++) await touch('touchMove', [from[0] + (to[0] - from[0]) * k / 6, from[1] + (to[1] - from[1]) * k / 6]); await touch('touchEnd'); await page.wait(300);
    assert.deepStrictEqual(await log(), [['smite', true]], 'touch drag'); console.log('drag ok, mouse and touch');
    await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: false });
    await page.eval('Arena.withdraw(__b); return 1'); await page.wait(1500); await closeAll();
  }
  if (PART.includes('under')) {
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await fresh();
    await page.eval('Sim.S.g.under = undefined; UI.go("under"); return 1'); await page.wait(500); await closeAll(); await shot('under-door');
    await page.click('[data-do=un-start]'); await page.wait(400); await shot('under-map');
    await page.eval('document.querySelector(".un-choice").click(); return 1'); await page.wait(900); await closeAll();
    assert.strictEqual(await page.eval('return UI.current'), 'battle'); await shot('under-fight'); assert.strictEqual(await rec(), null);
    await page.eval('Sim.S.g.set.battle = 3; document.querySelector("[data-do=st-auto]").click(); if (!Sim.S.g.set.auto) document.querySelector("[data-do=st-auto]").click(); return 1');
    for (let i = 0; i < 300 && await page.eval('return UI.current === "battle"'); i++) await page.wait(300);
    await page.wait(500); await closeAll(); await shot('under-after');
    assert.deepStrictEqual(await page.eval('return [UI.current, Sim.S.g.under.run?.fights ?? "over", document.body.classList.contains("st-fighting")]'), ['under', 1, false]);
  }
  if (PART.includes('genesis')) {
    await closeAll(); await page.eval('UI.go("stair"); return 1'); await fresh();
    const born = await page.eval('Sim.S.g.res.echo = 90; return Sim.S.g.born');
    await page.eval('UI.go("goals", { tab: "genesis" }); return 1'); await page.wait(500); await closeAll(); await shot('genesis-before');
    await page.click('[data-do=st-pick]'); await page.click('[data-do=st-genesis]'); await page.wait(300); await page.click('[data-do=st-genesis]');
    for (let i = 0; i < 40; i++) { await page.wait(300); if (await page.eval('return !!document.querySelector("dialog.scene [data-skip]")')) await page.click('dialog.scene [data-skip]'); else if (await page.eval('return !!window.Sim?.S?.g && Sim.S.g.born !== ' + born).catch(() => false)) break; }
    await page.wait(2500); await shot('genesis-after');
    assert.deepStrictEqual(await page.eval(`return [Sim.S.g.born !== ${born}, Sim.S.g.floor.best, Object.keys(Sim.S.g.champs).length >= 0, UI.current !== 'battle', localStorage['tts-battle'] || null]`), [true, 0, true, true, null]);
    console.log('genesis: now on', await page.eval('return [UI.current, Sim.S.g.genesis, Sim.S.g.res.echo, Object.keys(Sim.S.g.champs).length]'));
  }
  console.log('stair ok');
};
