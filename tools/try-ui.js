// node tools/play.js tools/try-ui.js [WxH]   (THEME=light or dark to force one)
// Engine modules and screens that do not exist yet are stood in for here, never in the game itself.
const assert = require('assert');
const STUBS = `
  window.__err = [];
  window.Meta ||= { listeners: [], attach(S, now) { S.g ||= { res: { faith: 1250, essence: 40, ore: 20, sigil: 1, echo: 0 }, floor: { best: 2 }, quests: { main: 1 }, champs: {}, dead: [], letters: [], build: {}, calls: 1, seen: now - 3 * 3600000, set: { sfx: .7, music: .4, shake: true, speed: 10 } }; },
    tick() {}, offline: () => ({ ms: 3 * 3600000, faith: 840, xp: [{}, {}], exped: [], news: ['Ines Moreau had a daughter.', 'A festival broke out in Lagos.'] }),
    nextGoal: () => ({ title: 'Climb to floor 3 of the Drowned Orchard', have: 2, need: 3, go: 'stair' }), badges: () => ({ champs: 2, letters: 1 }) };
`;
module.exports = async ({ page }) => {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: STUBS });
  if (process.env.THEME) await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: process.env.THEME }] });
  await page.goto(); await page.wait(2500);
  const tag = await page.eval('innerWidth + ""');
  assert(await page.eval('!document.getElementById("loading")'), 'still loading');
  await page.shot(`ui-away-${tag}`);
  // the real opening is showing on a new world: walk away from it, as a player may
  await page.click('dialog [data-skip]'); await page.wait(200); await page.click('dialog [data-no]'); await page.wait(200);
  await page.eval(`
    const champ = (id, name, star, cls) => ({ id, name, star, cls, lvl: 4, kind: 'soul', seed: 9, look: { skin: '#c98d62', hair: '#2b1d14', sex: 'f' }, from: { city: 0, job: '', age: 30, stays: '' }, traits: [], morale: 80 });
    const list = [champ(1, 'Ines Moreau', 1, 'blade'), champ(2, 'Tunde Bello', 3, 'warden'), champ(3, 'Mei <Chen>', 5, 'ember')];
    list.forEach(c => Sim.S.g.champs[c.id] = c);
    for (const n of ['earth', 'sanctum', 'stair', 'champs', 'summon', 'goals', 'letters']) UI.screen(n, { title: n === 'champs' ? 'Champions' : null, mount(el) { el.innerHTML = '<div class="col" style="padding:16px"><h2 class="h2">Champions</h2><div class="tabs"><button class="on">All</button><button>Resting</button></div><div class="grid">' + Object.values(Sim.S.g.champs).map(c => UI.champCard(c)).join('') + '</div><div class="row"><button class="btn go">Climb</button><button class="btn">Rest</button><button class="btn ghost">Later</button><button class="btn sm">Sort</button><button class="btn" disabled>Locked</button></div><div class="panel"><b>Morale</b><span class="bar"><i style="width:60%"></i></span></div><div class="list"><button class="item"><span class="tag">New</span> A letter from home</button></div></div>'; } });
    UI.busy = true; UI.go('champs'); return 1`); // busy holds back story scenes
  await page.wait(400); await page.shot(`ui-screen-${tag}`);
  assert(await page.eval('document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("#nav button:not([hidden])")].every(b => b.scrollWidth <= b.clientWidth + 1)'), 'sideways overflow');
  assert.strictEqual(await page.eval('[UI.num(999), UI.num(1234), UI.num(2500000), UI.esc("<a>")].join()'), '999,1.2k,2.5M,&#60;a&#62;');
  await page.eval('window.__done = false; UI.scene([{ who: "Ledger", text: "There you are. The last one left a mess, and ten thousand people who think the sky has always had a staircase in it." }, { who: "Ines", text: "Who is there?" }]).then(() => window.__done = true); return 1');
  await page.wait(1500); await page.shot(`ui-scene-${tag}`);
  for (let i = 0; i < 4 && await page.eval('!!document.querySelector("dialog.scene")'); i++) await page.click('dialog.scene [data-next]');
  assert(await page.eval('window.__done && !document.querySelector("dialog")'), 'scene did not finish');
  await page.eval('UI.reward({ faith: 74, essence: 19, dust: 20 }, "Floor cleared"); return 1'); await page.wait(900); await page.shot(`ui-reward-${tag}`);
  await page.click('dialog .go'); await page.wait(250); await page.shot(`ui-fly-${tag}`); await page.wait(900);
  await page.click('#gear'); await page.wait(400); await page.shot(`ui-settings-${tag}`);
  await page.click('dialog [data-new]'); assert(await page.eval('/erase/.test(document.querySelector("dialog [data-new]").textContent)'), 'no second step');
  await page.cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 }); await page.wait(200);
  assert(await page.eval('!document.querySelector("dialog")'), 'Escape did not close');
  await page.eval('window.__ok = null; UI.confirm({ title: "Release Ines?", text: "She goes home to her family.", yes: "Send her home" }).then(v => window.__ok = v); return 1');
  await page.click('dialog [data-yes]'); assert.strictEqual(await page.eval('window.__ok'), true);
  await page.eval('Sim.S.g.floor.best = 3; UI.refresh(); await UI.save(); return 1'); await page.wait(300); await page.shot(`ui-unlock-${tag}`);
  console.log('ui ok');
};
