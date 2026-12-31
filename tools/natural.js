// A whole new game to floor 10 by taps alone, with nothing handed out: node tools/play.js tools/natural.js [WxH]
// It reads the state to decide, as a player reads the screen, but only taps change anything. When everybody needs rest
// the clock moves on, and the minutes spent waiting are printed. TOP=5 stops sooner. SPEED=4 draws the same fights faster.
// START=world.json goes on from a saved world (JSON of Sim.S) instead of a new game, MINUTES=20 is how long it may play.
const assert = require('assert'), fs = require('fs'), player = require('./player');
const { START } = process.env, TOP = +(process.env.TOP || 10), MINUTES = +(process.env.MINUTES || 25);

module.exports = async ({ page }) => {
  if (process.env.SPEED) await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `{ const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => f(t * ${+process.env.SPEED})); }` });
  const p = await player(page, 'nat' + (process.env.NAME || '')), { click, has, shot, clear, until, note } = p, ev = js => page.eval(js), t0 = Date.now();
  let waited = 0, fights = 0; const log = [], once = new Set();
  const see = () => ev(`const g = Sim.S.g, now = Date.now(), goal = Meta.nextGoal();
    return { best: g.floor.best, faith: Math.floor(g.res.faith), essence: Math.floor(g.res.essence), ore: Math.floor(g.res.ore), beds: Champs.cap() - Champs.beds(), dead: g.dead.length,
      goal: goal && { id: goal.id, done: !!goal.done, title: goal.title }, gift: g.floor.best >= 5 && !g.story?.flags?.freeTen, owed: Opening.owed(), max: Champs.partyMax(), build: g.build,
      jobs: Meta.posts().filter(q => q.open && !q.who).map(q => q.id), dust: Sim.S.dust, deeds: Meta.achievements().filter(a => a.done && !a.claimed).length,
      worn: g.party.flatMap(id => Object.values(Champs.get(id).gear)).map(id => g.gear[id]).filter(x => x && x.lvl < Math.min(HeroData.GEAR.maxLevel, Meta.effect('forgeMax'))).map(x => ({ id: x.id, ...HeroData.GEAR.cost(x.lvl, x.rar) })), spare: Object.values(g.gear).filter(x => x.who == null).map(x => x.slot),
      champs: Champs.list().map(c => ({ id: c.id, lvl: c.lvl, cap: Balance.cap(c.star), star: c.star, power: Champs.power(c.id), ready: !Champs.ready(c.id, now), party: g.party.includes(c.id), free: !c.busy, soul: c.kind === 'soul', gear: c.gear, can: !Champs.canPromote(c.id), next: Math.ceil((Champs.xpNeed(c.lvl) - c.xp) / Balance.essenceXp) })) }`);
  const nav = async id => { await clear(); await click(`#nav [data-id=${id}]`); await page.wait(400); await clear(); };
  const wait = async m => { await p.pass(m); waited += m; await clear(); };
  const first = async name => { if (!once.has(name)) { once.add(name); await shot(name); } };

  async function build(k) {
    await nav('sanctum'); await click(`.sc-spot[data-id=${k}]`); await page.wait(300);
    const ok = await has('dialog [data-sa=build]'); if (ok) await click('dialog [data-sa=build]');
    await page.wait(300); await clear(); return ok;
  }
  // one round of housekeeping: claim, call, build, dress, level
  async function manage() {
    await clear(); let s = await see();
    for (let i = 0; i < 4 && s.goal?.done; i++) { await click('#goal'); await page.wait(400); await first('goal-paid'); await clear(); s = await see(); }
    if (s.owed || s.gift) { await nav('summon'); await click(s.owed ? '[data-do=ch-first]' : '[data-do=su-gift]'); await page.wait(400); await first(s.owed ? 'three' : 'ten'); await clear(); s = await see(); }
    if (s.best >= 10 && s.beds >= 10 && await ev('return Sim.S.g.res.faith >= Balance.call.ten')) { await nav('summon'); if (await has('[data-do=su-tab][data-id=call]')) await click('[data-do=su-tab][data-id=call]'); await click('[data-do=su-call][data-id="10"]'); await page.wait(400); await clear(); s = await see(); }
    const short = () => s.champs.filter(c => c.free).length < s.max + 2; // people on a post cannot climb
    if (s.best >= 1) {
      for (let i = 0; i < 6 && short() && s.beds > 0 && s.faith >= 120; i++) { await nav('summon'); if (await has('[data-do=su-tab][data-id=call]')) await click('[data-do=su-tab][data-id=call]'); await click('[data-do=su-call][data-id="1"]'); await page.wait(300); await clear(); s = await see(); }
    }
    if (s.goal?.id === 'letter' && s.best >= 2) {
      await nav('letters'); if (await has('.s-letters [data-do]')) { await click('.s-letters [data-do]'); await page.wait(300); if (await has('.ea-paper button[data-do]:not([data-do*=back])')) await click('.ea-paper button[data-do]:not([data-do*=back])'); await clear(); }
    }
    const want = { forge: 'forge', beds: 'houses', yard: 'yard' }[s.goal?.id];
    if (want && await ev(`!Meta.canBuild('${want}')`)) await build(want);
    s = await see();
    while (s.jobs.length && s.champs.filter(c => c.free && !c.party && c.soul).length > 3) { // the bench keeps house
      await nav('sanctum'); await click('[data-do=sa-open][data-id=staff]'); await click(`dialog [data-sa=hire][data-id=${s.jobs[0]}]`); await page.wait(200);
      const id = await ev(`const p = Sim.S.g.party, b = [...document.querySelectorAll('dialog [data-sa=appoint]')].find(b => { const c = Champs.get(+b.dataset.id); return !p.includes(c.id) && !c.busy; }); return b.dataset.id`);
      await click(`dialog [data-sa=appoint][data-id="${id}"]`); await first('staffed'); await clear(); s = await see();
    }
    if (s.best >= 10) { // what somebody who got this far also does
      if (s.deeds) { await nav('goals'); await click('[data-do=st-tab][data-tab=ach]'); await click('[data-do=st-all]'); await first('deeds'); await clear(); }
      for (let i = 0; i < 4 && (s = await see()).dust >= 100; i++) { await nav('summon'); await click('[data-do=su-tab][data-id=legends]'); await first('legends'); await click(`[data-do=su-legend][data-id="${s.dust >= 1000 ? 10 : 1}"]`); await page.wait(400); await first('legend'); await clear(); }
      for (let i = 0; i < 3; i++) {
        const k = await ev(`return Object.keys(MetaData.BUILDINGS).filter(k => !Meta.canBuild(k) && (!['barracks', 'houses'].includes(k) || Champs.cap() - Champs.beds() < 3) && Sim.S.g.res.faith - Meta.buildCost(k).faith > 250).sort((a, b) => Meta.buildCost(a).faith - Meta.buildCost(b).faith)[0] || ''`);
        if (!k || !await build(k)) break;
      }
      s = await see(); const up = s.worn.filter(x => x.ore <= s.ore && x.faith <= s.faith - 250).sort((a, b) => a.ore - b.ore).slice(0, 4);
      if (up.length) { await nav('sanctum'); await click('.sc-spot[data-id=forge]'); await page.wait(300); await first('forge'); for (const x of up) if (await has(`dialog [data-sa=up][data-id="${x.id}"]`)) await click(`dialog [data-sa=up][data-id="${x.id}"]`); await clear(); s = await see(); }
    }
    for (const c of s.champs.filter(c => c.party || s.champs.length <= s.max)) for (const slot of ['weapon', 'armor', 'charm']) {
      if (c.gear[slot] != null || !s.spare.includes(slot)) continue;
      await nav('champs'); await click(`.champ[data-id="${c.id}"]`); await click(`[data-do=ch-gear][data-id=${slot}]`); await page.wait(200);
      if (await has('dialog [data-wear]')) { await click('dialog [data-wear]'); s.spare.splice(s.spare.indexOf(slot), 1); } await clear();
    }
    for (let i = 0; i < 12; i++) { // lowest of the party first
      s = await see(); const team = s.champs.filter(c => c.party).sort((a, b) => a.lvl - b.lvl), up = team.find(c => c.can), c = up || team.find(c => c.lvl < c.cap && c.next <= s.essence);
      if (!c) break;
      if (!await ev(`UI.current === 'champ' && !!document.querySelector('.sc-face[data-art="champ:${c.id}"]')`)) { await nav('champs'); await click(`.champ[data-id="${c.id}"]`); }
      await click(up ? '[data-do=ch-promote]' : '[data-do=ch-level][data-id="1"]'); if (up) { await page.wait(300); if (await has('dialog [data-yes]')) await click('dialog [data-yes]'); await first('promoted'); await clear(); }
    }
  }
  async function sheet(n) { await nav('stair'); await click(n ? `[data-do=st-floor][data-n="${n}"]` : '.st-now'); await page.wait(200); const was = await ev('return JSON.stringify(Sim.S.g.party)'); await click('dialog [data-do=st-fill]'); if (!n && START) await first('sheet-' + ((await see()).best + 1));
    const out = await ev(`const now = Date.now(), g = Sim.S.g; return g.party.length < Champs.partyMax() ? Champs.list(c => !g.party.includes(c.id) && !Champs.ready(c.id, now)).map(c => c.name + ' ' + JSON.stringify(Sim.S.roster[c.key] || '')).join() : ''`); if (out) note('Best party left a place empty, though these could go: ' + out.slice(0, 300) + ' | party before ' + was + ', after ' + await ev('return JSON.stringify(Sim.S.g.party)') + ' | page errors ' + JSON.stringify(page.errors).slice(0, 400)); return ev('return document.querySelector("dialog .st-odds em").textContent'); }
  async function fight(n, says) {
    const before = await see(); await click('dialog [data-do=st-climb]'); await until('UI.current === "battle"', 5000); await page.wait(500); await clear();
    if (!await ev('return !!Sim.S.g.set.auto')) await click('[data-do=st-auto]');
    while (await ev('return (Sim.S.g.set.battle || 1) !== 3')) await click('[data-do=st-speed]');
    if (START && n > before.best) { await page.wait(2500); if (await ev('return !document.querySelector(".st-summary, .st-grave")')) await first('fight-' + n); }
    assert(await until('document.querySelector(".st-summary, .st-grave")', 150000), 'the fight never ended');
    while (await has('.st-grave button')) { await first('grave'); await click('.st-grave button'); await page.wait(400); }
    await page.wait(1200); await clear(); fights++;
    const s = await see(), won = await ev('return !!document.querySelector(".st-won")'), why = await ev('return document.querySelector(".st-lost p")?.textContent || ""');
    log.push({ n, says, won, dead: s.dead - before.dead });
    console.log(`${Math.round((Date.now() - t0) / 1000)}s +${waited}min  floor ${n}  "${says}"  ${won ? 'won' : 'LOST ' + why}  died ${s.dead - before.dead}  left ${s.champs.length}  lvl ${s.champs.filter(c => c.party).map(c => c.lvl).join('/')}  faith ${s.faith} essence ${s.essence} ore ${s.ore}`);
    if (!won) await first('loss'); else if (n % 5 === 0) await shot('won-' + n);
  }

  if (START) {
    const S = JSON.parse(fs.readFileSync(START, 'utf8')); Object.assign(S.g.story.flags, { freeTen: 1 }); // that gift is long gone
    await page.eval(`localStorage.setItem('off', ${S.g.tick + 60000} - (Date.now() - (+localStorage.getItem('off') || 0))); return 1`); // go on at the hour it was saved
    await p.inject(JSON.stringify(S)); await shot('start'); await clear();
  } else {
    await p.reload(); await until('document.querySelector("dialog.scene")', 8000);
    while (await has('dialog.scene [data-next]')) await click('dialog.scene [data-next]');
    await click('dialog [data-yes]'); await page.wait(500); await clear();
  }
  let farmed = 0;
  while ((await see()).best < TOP && Date.now() - t0 < MINUTES * 60000) {
    await manage();
    const s = await see(), fit = s.champs.filter(c => c.ready).length;
    if (!fit || fit < Math.min(s.max, s.champs.filter(c => c.free).length)) { await wait(4); if (!fit) continue; }
    const n = s.best + 1; let says = await sheet();
    if (/Risky|not come back/.test(says) && farmed < 12 && s.best >= 1) { // grow on the highest known floor that is not a gamble
      farmed++; let k = s.best; await clear();
      while (/Risky|not come back/.test(says = await sheet(k)) && k > 1) { k--; await clear(); }
      await fight(k, says); await wait(4); continue;
    }
    farmed = 0; await fight(n, says);
  }
  const s = await see(), sum = {};
  for (const f of log) { const r = sum[f.says] ||= { fights: 0, won: 0, died: 0 }; r.fights++; r.won += f.won; r.died += f.dead; }
  console.log(`reached floor ${s.best} in ${Math.round((Date.now() - t0) / 60000)} min of play and ${waited} min of waiting, ${fights} fights, ${s.dead} dead, ${s.champs.length} left`, JSON.stringify(sum));
  await shot('end'); assert(s.best >= TOP, 'did not get there');
};
