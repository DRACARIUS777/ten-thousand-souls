// Plays floors in real hidden browsers with a party of the strength each floor asks for, and reports what breaks.
// node tools/playtest.js [floors] [WxH]     floors: 1-100 or 5,10,41-45 (default: all 100 and a few of the endless ones, about seven minutes)
// node tools/playtest.js quick              one floor of every kind, goal and modifier, about two minutes
// REAL=1 plays at the speed of a real player (x1). SHARDS=4 browsers at once. SPEED=6 is how much faster the page's clock runs.
// node tools/playtest.js --selftest         breaks the game on purpose, in the page only, and fails if that goes unnoticed
// Each floor is climbed until it is won (three tries, stronger each time). Floors ending in 7 are also lost on purpose.
// Prints a line per floor and every BUG; pictures go to the temp folder it names at the end.
const assert = require('assert'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const REAL = !!process.env.REAL, SPEED = REAL ? 1 : +(process.env.SPEED || 6), BREAK = process.env.BREAK || '';

// ---- in the page ----
// both clocks run faster together: the game saves by one and animates by the other
const CLOCK = `{ const raf = requestAnimationFrame.bind(window), now = performance.now.bind(performance); performance.now = () => now() * ${SPEED}; window.requestAnimationFrame = f => raf(t => f(t * ${SPEED})); }`;
const NO_OPENING = `Object.defineProperty(window, 'Opening', { value: { start() {}, owed: () => false } });`; // tools/natural.js plays the opening

// watch every tick of every fight
const WATCH = `if (!window.__pt) {
  const pt = window.__pt = { bugs: [] }, bug = m => { if (!pt.bugs.includes(m)) pt.bugs.push(m); }, { make, step, settle } = Arena;
  Arena.make = o => { const b = make(o); Object.assign(pt, { b, settles: 0, out: null, mech: {}, cast: {}, downs: 0 }); return b; };
  Arena.step = b => {
    const t = b.tick, over = b.over;
    if (${JSON.stringify(BREAK)} === 'nan' && t === 20) b.units[0].x = NaN;
    step(b);
    if (!over && b.tick !== t + 1) bug('the fight clock did not advance');
    for (const e of b.ev) { if (e.k === 'cast' && e.text) pt.mech[e.text] = 1; if (e.k === 'power') pt.cast[e.id] = 1; }
    pt.downs = b.downed.length;
    for (const u of b.units) {
      const who = u.side + ' ' + (u.enemy || u.cls);
      for (const k of ['x', 'y', 'hp', 'max', 'shield', 'energy']) if (!Number.isFinite(u[k])) bug(who + ': ' + k + ' is ' + u[k]);
      if (u.hp > u.max + 1) bug(who + ': more health than its maximum');
      if (['down', 'dead', 'gone'].includes(u.state)) continue;
      if (u.hp <= 0 && !b.over) bug(who + ': still standing with no health');
      if (u.x < -1 || u.x > 1001 || u.y < -1 || u.y > 421) bug(who + ': left the field');
    }
    if (!(b.energy >= 0 && b.energy <= 100)) bug('god energy is ' + b.energy);
    return b;
  };
  Arena.settle = (b, now) => { pt.settles++; const r = Sim.S.g.res, was = { ...r, dust: Sim.S.dust }, out = settle(b, now); if (!pt.out) { pt.out = out; pt.got = Object.fromEntries(Object.keys(was).map(k => [k, (k === 'dust' ? Sim.S.dust : r[k]) - was[k]])); } return out; };
  if (${JSON.stringify(BREAK)} === 'draw') { const c = ArenaView.create; ArenaView.create = x => { const v = c(x), d = v.draw; let n = 0; v.draw = (...a) => { if (++n > 30) throw new Error('broken on purpose'); return d(...a); }; return v; }; }
  if (${JSON.stringify(BREAK)} === 'pay') { const p = Arena.settle; Arena.settle = (b, now) => { const o = p(b, now); pt.got.essence *= 3; return o; }; }
} return 1`;

// a world standing in front of floor n with the people who would be there, brought to aim x the advised power by means a player has
const rig = (n, aim) => `
  const g = Sim.S.g, now = Date.now(), t = Balance.target(${n}), info = Arena.floorInfo(${n}), D = HeroData, seed = ${n};
  for (const id of g.order.slice()) { const c = Champs.get(id); if (c.kind === 'soul') Sim.comeHome(c.pid); delete g.champs[id]; }
  Object.assign(g, { order: [], party: [], formation: {}, gear: {}, staff: {}, exped: [] });
  g.floor.best = ${n - 1}; g.floor.stars = {}; for (let i = 1; i < ${n}; i++) g.floor.stars[i] = 3;
  Object.assign(g.res, { faith: 500, essence: 100, ore: 50 }); g.story.flags.freeTen = 1; g.story.pending = []; g.story.queue = [];
  Object.assign(g.set, { auto: ${!REAL}, battle: ${REAL ? 1 : 3} });
  const comp = [['warden', 'blade', 'hunter', 'mender', 'ember'], ['digger', 'mender', 'ember', 'brawler', 'trapper'], ['brawler', 'warden', 'piper', 'hunter', 'lancer'], ['lancer', 'shade', 'mender', 'warden', 'ember'], ['warden', 'lancer', 'hunter', 'mender', 'shade']][seed % 5];
  const ids = Champs.callFree(Champs.partyMax(), now).map(r => r.id), any = Object.keys(D.SKILLS).filter(k => D.SKILLS[k].kind === 'any' && !D.SKILLS[k].gear);
  const own = (c, kind) => Object.keys(D.SKILLS).find(k => D.SKILLS[k].cls === c.cls && D.SKILLS[k].kind === kind);
  ids.forEach((id, i) => { const c = Champs.get(id); Object.assign(c, { cls: comp[i], star: Math.floor(t.star) + (i / ids.length < t.star % 1 ? 1 : 0), pot: 7, lvl: t.lvl, xp: 0, train: null, fought: null, morale: 80, loyalty: 70 });
    c.skills = [own(c, 'class')]; if (c.star >= 3) { const fit = any.filter(k => !D.SKILLS[k].cls || D.SKILLS[k].cls === c.cls); c.skills.push(fit[(seed * 7 + i * 5) % fit.length]); }; if (c.star >= 5) c.skills.push(own(c, 'ult')); });
  Champs.setParty(ids);
  const want = info.power * ${aim}, team = () => ids.map(Champs.get).sort((a, b) => Champs.power(a.id) - Champs.power(b.id)), lvl = (c, d) => { c.lvl += d; c.train = c.fought = null; return true; };
  const worn = c => Object.values(c.gear).map(x => g.gear[x]).filter(Boolean), slack = Math.min(15, Math.floor(${n} / 3));
  const up = c => { const slot = ['weapon', 'armor', 'charm'].find(s => c.gear[s] == null), w = worn(c); let x;
    if (slot) return Champs.equip(c.id, Champs.makeGear(slot, Math.min(4, Math.floor(${n} / 20)), ${n}));
    if (x = w.find(y => y.lvl < slack)) return !!++x.lvl;
    if (c.lvl < Balance.cap(c.star)) return lvl(c, 1);
    if (x = w.find(y => y.rar < 4)) return !!++x.rar;
    if (x = w.find(y => y.lvl < 15)) return !!++x.lvl;
    if (c.star < 7) { c.star++; if (c.star === 5) c.skills.push(own(c, 'ult')); return true; }
    return false; };
  for (let i = 0; i < 400 && Champs.partyPower() > want * 1.05; i++) { const c = team().filter(c => c.lvl > 1).pop(); if (c) lvl(c, -1); else { const s = team().filter(c => c.star > 1).pop(); if (!s) break; s.star--; } }
  for (let i = 0; i < 900 && Champs.partyPower() < want; i++) if (!team().some(up)) break;
  return { power: Champs.partyPower() / info.power, kind: info.kind, objective: info.objective, mods: info.mods, waves: info.waves.length, party: ids.length,
    lvl: Math.round(team().reduce((s, c) => s + c.lvl, 0) / ids.length), star: +(team().reduce((s, c) => s + c.star, 0) / ids.length).toFixed(1),
    mech: (TowerData.BOSSES[info.boss]?.mech || (info.kind === 'elite' ? info.enemies.flatMap(e => TowerData.ENEMIES[e].mech || []) : [])).map(m => m.type) }`;

// numbers that are not numbers, anywhere in the game's own part of the save
const ROTTEN = `const bad = [], walk = (o, at) => { for (const k in o) { const v = o[k]; if (typeof v === 'number' ? !Number.isFinite(v) : v === undefined) bad.push(at + k + ' is ' + v); else if (v && typeof v === 'object') walk(v, at + k + '.'); } };
  walk(Sim.S.g, ''); const g = Sim.S.g; for (const id of g.party) if (!g.champs[id]) bad.push('the party lists somebody who is gone');
  for (const x of Object.values(g.gear)) if (x.who != null && !g.champs[x.who]) bad.push('gear is worn by somebody who is gone');
  for (const k in g.res) if (g.res[k] < 0) bad.push(k + ' is below zero');
  return bad.slice(0, 5)`;

module.exports = async ({ page }) => {
  const floors = JSON.parse(process.env.FLOORS), p = await require('./player')(page, 'pt'), { click, has, shot, clear, until } = p, ev = js => page.eval(js);
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK + NO_OPENING });
  let where = '', seen = page.errors.length; const bug = m => console.log(`BUG ${where}: ${m}`), drain = async () => (await ev('return __pt.bugs.splice(0)')).forEach(bug);
  const start = async () => { await p.reload(); await ev(WATCH); await clear(); };

  async function climb(n, aim, lose) {
    await click('#nav [data-id=earth]'); const s = await ev(rig(n, aim)), name = `f${n}${lose ? '-lose' : ''}`; where = `floor ${n}${lose ? ' (losing)' : ''}`;
    if (!lose && n <= 100 && s.power < aim * 0.95) bug(`even the best party reaches only ${s.power.toFixed(2)} of the advised power`);
    for (let i = 0; ; i++) { await clear(); try { await click('#nav [data-id=stair]'); await clear(); await click(`[data-do=st-floor][data-n="${n}"]`); break; } catch (e) { if (i === 2) throw e; } } // a scene may start between two taps and walk off to another screen
    const promise = await ev(`const show = [...document.querySelectorAll('dialog .st-rewards > span b')].map(b => b.textContent), pays = Arena.pays(${n}, true); return { show, want: Object.values(pays).filter(v => v > 0).map(v => UI.num(v)), pays }`);
    if (promise.show.join() !== promise.want.join()) bug(`the floor page promises ${promise.show} but a win pays ${promise.want}`);
    await shot(name + '-sheet'); await click('dialog [data-do=st-climb]');
    assert(await until('UI.current === "battle"', 5000), 'Climb did not start a fight'); await clear();
    if (REAL) await click('[data-do=st-auto]');
    await page.wait(REAL ? 6000 : 700); if (await ev('return !document.querySelector(".st-summary, .st-grave")')) await shot(name + '-fight');
    const over = 'document.querySelector(".st-summary, .st-grave")';
    for (let tick = -1, still = 0; !await ev(`return !!${over}`);) {
      if (await p.dialog()) await clear();
      const at = await ev('return __pt.b.over ? -1 : __pt.b.tick'); still = at === tick ? still + 1 : 0; tick = at;
      if (still === 40) { bug('the fight froze or its result never came'); await shot(name + '-stuck'); throw new Error('stuck at tick ' + at); }
      await page.wait(300);
    }
    let graves = 0; while (await has('.st-grave button')) { if (!graves++) await shot(name + '-grave'); await click('.st-grave button'); await page.wait(300); }
    await until('document.querySelector(".st-summary")', 5000); await page.wait(500); await clear(); await shot(name + '-result');
    const r = await ev(`const pt = __pt, b = pt.b, d = Arena.done(b), g = Sim.S.g; return { win: b.win, time: b.t, best: g.floor.best, settles: pt.settles, wave: b.wave, mech: Object.keys(pt.mech), cast: Object.keys(pt.cast), downs: pt.downs, dead: d.dead, left: d.dead.filter(id => g.champs[id] || g.party.includes(id)),
      paid: pt.out?.rewards || {}, got: pt.got || {}, note: localStorage['tts-battle'] || '', page: !!document.querySelector(b.win ? '.st-won' : '.st-lost'), sway: MetaData.HEART.sway }`);
    await drain(); (await ev(ROTTEN)).forEach(m => bug('save: ' + m));
    if (r.settles !== 1) bug(`the fight was settled ${r.settles} times`);
    if (!r.page) bug('the result page does not say what happened');
    if (r.best !== (r.win ? n : n - 1)) bug(`best floor is ${r.best} after a ${r.win ? 'win' : 'loss'}`);
    if (r.left.length) bug('somebody died and is still on the roster');
    if (graves !== r.dead.length) bug(`${r.dead.length} died but ${graves} memorials were shown`);
    if (r.note) bug('the fight in progress was not cleared from storage');
    if (!r.win && Object.keys(r.paid).length) bug('a lost floor paid out');
    for (const k of r.win ? ['faith', 'essence', 'ore', 'dust'] : []) {
      const x = r.paid[k] || 0, full = promise.pays[k] || 0, top = k === 'dust' ? 1 : (1 + r.sway) * (n < 20 ? 1 : 1.6), low = k === 'dust' ? 1 : 1 - r.sway;
      if (x > full * top + 1 || x < full * low - 1) bug(`${k}: paid ${x}, promised about ${full}`);
      if (Math.abs(r.got[k] - x) > 0.01 && !(k === 'faith' && r.got[k] > x)) bug(`${k}: the page says ${x} but ${r.got[k]} arrived`);
    }
    if (lose && r.win && s.power < 0.4) bug(`a party at ${s.power.toFixed(2)} of the advised power won`);
    if (r.win) { await click('.st-buttons [data-do=ui-go][data-id=stair]'); await clear(); if (!await has(`.st-now[data-n="${n + 1}"]`)) bug(`floor ${n + 1} did not open`); }
    if (n % 10 === 0) { // a boss floor is worth a save and a reload
      const pick = 'const g = Sim.S.g; return JSON.stringify([g.floor.best, g.order, g.dead.length, Object.keys(g.gear).length, g.res.essence, g.res.ore])', was = await ev('await UI.save(); ' + pick);
      await start(); if (await ev(pick) !== was) bug('something was lost by saving and reloading');
    }
    return { ...s, ...r };
  }

  await start();
  for (const n of floors) for (const lose of n % 10 === 7 && !BREAK ? [false, true] : [false]) {
    where = 'floor ' + n; const t0 = Date.now(), tries = []; let r;
    try {
      for (const aim of lose ? [0.35] : [1.15, 1.6, 2.2]) { r = await climb(n, aim, lose); tries.push(r.win ? 'won' : 'lost'); if (lose || r.win) break; }
      if (!lose && !r.win) { const m = `not won in three tries, the last at ${r.power.toFixed(1)} times the advised power`; if (n > 100) console.log(`NOTE 0 f${n}: ${m}`); else bug(m); } // the endless floors are meant to stop people somewhere
      console.log(`FLOOR ${String(n).padStart(3)}${lose ? ' losing' : ''} ${r.kind}/${r.objective}${r.mods.length ? ' ' + r.mods.join('+') : ''}  ${tries.join(', ')} at ${r.power.toFixed(2)} power (lvl ${r.lvl}, ${r.star} stars)  ${r.time.toFixed(0)}s  waves ${r.wave}/${r.waves}  fell ${r.downs}  died ${r.dead.length}  seen: ${[...r.mech, ...r.cast].join(' ') || '-'}  [${Math.round((Date.now() - t0) / 1000)}s]`);
    } catch (e) { await drain().catch(() => {}); bug('the playthrough stopped: ' + e.message.split('\n')[0]); await page.shot(`pt-f${n}-stopped-${p.tag}`).catch(() => {}); await start().catch(e => bug('and the page did not come back: ' + e.message)); }
    for (const e of new Set(page.errors.slice(seen))) bug('page error: ' + e.split('\n').slice(0, 3).join(' | ')); seen = page.errors.length;
  }
};

// ---- the launcher ----
const OUT = path.join(os.tmpdir(), 'playtest'); // not tools/out: hundreds of pictures in a synced folder keep the computer busy
function run(floors, size, env = {}) {
  return new Promise(done => {
    const kid = spawn(process.execPath, [path.join(__dirname, 'play.js'), __filename, size], { env: { ...process.env, ...env, FLOORS: JSON.stringify(floors), OUT } }); let rest = ''; const lines = [];
    const take = d => { const l = (rest + d).split(/\r?\n/); rest = l.pop(); for (const s of l) { lines.push(s); if (/^(FLOOR|BUG|NOTE)/.test(s) && !env.BREAK) console.log(s); } };
    kid.stdout.on('data', take); kid.stderr.on('data', take); kid.on('close', () => { if (rest) lines.push(rest); done(lines); });
  });
}
function quick() { // the first floor that shows something none before it did
  for (const f of ['balance', 'data-tower', 'arena']) require('../src/' + f + '.js');
  const seen = new Set(), out = [];
  for (let n = 1; n <= 100; n++) { const i = Arena.floorInfo(n), news = [i.kind, i.objective, ...i.mods].filter(x => !seen.has(x)); if (news.length) { news.forEach(x => seen.add(x)); out.push(n); } }
  return [...out, 27, 50, 100].join(); // 27 is also lost on purpose
}
if (require.main === module) (async () => {
  const args = process.argv.slice(2), size = args.find(a => /^\d+x\d+$/.test(a)) || '1280x800', t0 = Date.now();
  if (args.includes('--selftest')) {
    const want = { nan: /BUG .* x is NaN/, draw: /BUG .*broken on purpose/, pay: /BUG .*essence: the page says/ };
    const out = await Promise.all(Object.keys(want).map(k => run([3], size, { BREAK: k })));
    Object.keys(want).forEach((k, i) => { const ok = out[i].some(l => want[k].test(l)); console.log(ok ? 'noticed' : 'MISSED', k); if (!ok) { process.exitCode = 1; console.log(out[i].slice(-15).join('\n')); } });
    return;
  }
  const list = args.includes('quick') ? quick() : args.find(a => /^\d+([-,]\d+)*$/.test(a)) || '1-100,101,110,125,150';
  const floors = list.split(',').flatMap(r => { const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
  const n = Math.min(floors.length, +(process.env.SHARDS || Math.max(1, Math.min(4, os.cpus().length >> 2)))), parts = Array.from({ length: n }, (_, i) => floors.filter((_, j) => j % n === i));
  const lines = (await Promise.all(parts.map(f => run(f, size)))).flat(), done = re => new Set(lines.map(l => l.match(re)?.[1]).filter(Boolean).map(Number));
  const never = floors.filter(f => !done(/^(?:FLOOR +|BUG floor )(\d+)/).has(f)); if (never.length) lines.push(...await run(never, size)); // a browser that did not start gets one more chance
  const played = done(/^FLOOR +(\d+) /);
  const group = re => { const m = new Map(); for (const l of lines) { const x = l.match(re); if (x && !/interrupted before/.test(l)) (m.get(x[2]) || m.set(x[2], []).get(x[2])).push(x[1]); } return m; };
  const bugs = group(/^BUG floor ([\d]+[^:]*): (.*)/), notes = group(/^NOTE \d+ (?:f(\d+)\S*: )?(.*)/), missing = floors.filter(f => !played.has(f));
  console.log(`\n${played.size} of ${floors.length} floors played at ${size} in ${Math.round((Date.now() - t0) / 1000)}s, pictures in ${OUT}${missing.length ? ', NOT FINISHED: ' + missing.join(' ') : ''}`);
  for (const [name, m] of [['BUGS', bugs], ['BALANCE, LOOK AND FEEL', notes]]) { console.log(`${name}: ${m.size || 'none'}`); for (const [what, on] of m) console.log(`  ${what}   (${on.filter(Boolean).length ? 'floor ' + [...new Set(on)].slice(0, 12).join(', ') : 'anywhere'})`); }
  if (missing.length && !lines.some(l => /^BUG/.test(l))) console.log(lines.slice(-20).join('\n')); // the browser itself failed
  process.exitCode = bugs.size || missing.length ? 1 : 0;
})();
