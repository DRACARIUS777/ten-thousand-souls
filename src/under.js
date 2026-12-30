// The Undercroft: one descent at a time, kept whole in S.g.under. Nobody dies down here, but the party may climb the Stair in between and die there.
const Under = (() => {
  const D = () => globalThis.UnderData, A = () => globalThis.Arena, B = () => globalThis.Balance, C = () => globalThis.Champs;
  const S = () => globalThis.Sim.S, G = () => S().g;
  const STEPS = 9, FLOOR = 8;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const day = now => new Date(now).toISOString().slice(0, 10);
  const state = () => (G().under ||= { depth: 0, best: 0, day: '', done: 0, met: {}, run: null });
  const run = () => state().run;

  function rnd(r) { // mulberry32, state in the run
    let t = (r.rs = (r.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (r, a) => a[Math.floor(rnd(r) * a.length)];

  function open() { return G().floor.best < FLOOR ? `Clear floor ${FLOOR} of the Stair first.` : ''; }

  // hardships are cumulative up to the run's depth; curses come on top
  function burdens(r) { return [...D().HARDSHIPS.slice(0, r.depth + 1), ...r.curses.map(id => D().CURSES[id])]; }
  function toll(r) {
    const t = { foe: {}, ally: {}, taken: 0, heal: 1, energy: 1, bleed: 1, extra: 0, loot: 1, boss: 1, eliteWaves: 0, rest: B().under.rest, noReroll: false };
    for (const h of burdens(r)) {
      for (const k in h.foe) t.foe[k] = (t.foe[k] || 1) * h.foe[k];
      for (const k in h.ally) t.ally[k] = (t.ally[k] || 0) + h.ally[k];
      for (const k of ['heal', 'energy', 'bleed', 'loot', 'boss']) if (h[k]) t[k] *= h[k];
      for (const k of ['taken', 'extra', 'eliteWaves']) if (h[k]) t[k] += h[k];
      if (h.rest) t.rest = h.rest;
      if (h.noReroll) t.noReroll = true;
    }
    return t;
  }

  function addCurse(r) {
    const free = Object.keys(D().CURSES).filter(id => !r.curses.includes(id));
    if (!free.length) return null;
    const id = pick(r, free); r.curses.push(id); return id;
  }

  function buildMap(r) {
    const map = [];
    for (let s = 0; s < STEPS; s++) {
      const n = s === STEPS - 1 ? 1 : s === 0 ? 2 : 2 + (rnd(r) < 0.5 ? 1 : 0);
      const kinds = [];
      for (let i = 0; i < n; i++) {
        let kind = s === STEPS - 1 ? 'boss' : s === 0 ? 'fight' : pick(r, ['fight', 'fight', 'fight', 'story', 'story', 'forge', 'shrine', ...(s > 2 ? ['elite', 'elite', 'rest'] : [])]);
        if (s === STEPS - 2 && i === 0) kind = 'rest';
        if (kinds.includes(kind) && kind !== 'fight') kind = 'fight';
        kinds.push(kind);
      }
      map.push(kinds.map((kind, i) => ({ id: `n${s}_${i}`, step: s, kind, links: [], label: pick(r, D().ROOM_LABELS[kind]) })));
    }
    for (let s = 0; s < STEPS - 1; s++) {
      const a = map[s], b = map[s + 1];
      a.forEach((node, i) => { const j = Math.floor(i * b.length / a.length); node.links.push(b[j].id); if (b.length > 1 && rnd(r) < 0.6) node.links.push(b[(j + 1) % b.length].id); });
      for (const t of b) if (!a.some(node => node.links.includes(t.id))) pick(r, a).links.push(t.id);
    }
    return map;
  }

  function start(ids, now) {
    const why = open(), u = state();
    if (why) return why;
    if (u.run && !u.run.over) return 'A descent is already under way.';
    const party = [...new Set(ids || [])].filter(id => C().get(id));
    if (!party.length || party.length > C().partyMax()) return 'Choose your party.';
    for (const id of party) { const no = C().ready(id, now); if (no) return `${C().get(id).name}: ${no}`; }
    const seed = Math.floor(globalThis.Sim.rand() * 1e9);
    const r = u.run = { seed, rs: seed || 1, depth: clamp(u.depth, 0, D().HARDSHIPS.length - 1), step: -1, map: [], at: null, party, hp: Object.fromEntries(party.map(id => [id, 1])), boons: [], curses: [],
      loot: { faith: 0, essence: 0, ore: 0 }, offer: null, event: null, fights: 0, over: null, rerolls: 1, cleared: true, paid: false,
      floor: G().floor.best, act: 0, started: now };
    r.act = 1 + Math.floor(rnd(r) * Math.min(10, Math.floor(r.floor / 10) + 1));
    r.map = buildMap(r);
    for (let i = burdens(r).reduce((n, h) => n + (h.curse || 0), 0); i > 0; i--) addCurse(r);
    return '';
  }

  const nodeOf = (r, id) => r.map.flat().find(n => n.id === id);
  function choices() {
    const r = run();
    if (!r || ended() || !r.cleared) return [];
    return r.at ? nodeOf(r, r.at).links.map(id => nodeOf(r, id)) : r.map[0];
  }

  // ---- boons ----
  const held = (r, id) => r.boons.find(b => b.id === id);
  const gods = r => new Set(r.boons.filter(b => !D().BOONS[b.id].duo).map(b => D().BOONS[b.id].god));
  function eligible(r, god) {
    const have = gods(r);
    return Object.entries(D().BOONS).filter(([id, d]) => (!god || d.god === god) && (held(r, id)?.tier || 0) < (d.duo ? 1 : 3) && (!d.duo || d.gods.every(g => have.has(g)))).map(([id]) => id);
  }
  function rollTier(r, floor) { const x = rnd(r) + r.depth * 0.01; return Math.max(floor, x > 0.93 ? 3 : x > 0.65 ? 2 : 1); }
  function offerOne(r, god, floor, not = []) {
    let pool = eligible(r, god).filter(id => !not.includes(id));
    if (!pool.length) pool = eligible(r).filter(id => !not.includes(id));
    if (!pool.length) return null;
    const duos = pool.filter(id => D().BOONS[id].duo), mine = pool.filter(id => !D().BOONS[id].duo && gods(r).has(D().BOONS[id].god));
    // lean toward gods already followed, and put a duo forward when one is open: builds should come together
    const id = duos.length && rnd(r) < 0.25 ? pick(r, duos) : mine.length && rnd(r) < 0.4 ? pick(r, mine) : pick(r, pool.filter(i => !D().BOONS[i].duo).length ? pool.filter(i => !D().BOONS[i].duo) : pool);
    const have = held(r, id)?.tier || 0;
    state().met[id] = 1;
    return { id, tier: D().BOONS[id].duo ? 1 : Math.min(3, Math.max(have + 1, rollTier(r, floor))) };
  }
  function makeOffer(r, floor) {
    const out = [];
    while (out.length < 3) { const o = offerOne(r, null, floor, out.map(x => x.id)); if (!o) break; out.push(o); }
    return out.length ? out : null;
  }
  function grant(r, o) {
    const old = held(r, o.id);
    if (old) old.tier = Math.max(old.tier, o.tier); else r.boons.push({ id: o.id, tier: o.tier });
    state().met[o.id] = 1;
  }
  function boonText(boon) {
    const d = D().BOONS[boon.id];
    return d ? d.text.replace(/\{v\}/g, d.v[(boon.tier || 1) - 1]) : '';
  }
  function pickBoon(i) {
    const r = run(), o = r?.offer?.[i];
    if (!o) return false;
    grant(r, o); r.offer = null; r.offerFloor = 0;
    return true;
  }
  function reroll() {
    const r = run();
    if (!r?.offer || r.rerolls < 1 || toll(r).noReroll) return false;
    r.rerolls--; r.offer = makeOffer(r, r.offerFloor || 1);
    return true;
  }

  // ---- rooms ----
  const level = (r, s) => Math.max(1, Math.round(r.floor + B().under.offset + B().under.perStep * s));
  const living = r => r.party.filter(id => r.hp[id] > 0 && C().get(id));
  // also over when the last one who could go on has died on the Stair
  function ended() { const r = run(); if (r && !r.over && !living(r).length) r.over = 'loss'; return !!r?.over; }

  function enter(nodeId, now) {
    const r = run(), node = choices().find(n => n.id === nodeId);
    if (!node) return null;
    r.at = node.id; r.step = node.step; r.cleared = false; r.event = null;
    if (node.kind === 'fight' || node.kind === 'elite' || node.kind === 'boss') return { kind: node.kind, battle: fight() };
    if (node.kind === 'story') r.event = { id: pick(r, D().EVENTS).id };
    else if (node.kind === 'shrine') r.event = { id: 'shrine', curse: pick(r, Object.keys(D().CURSES).filter(id => !r.curses.includes(id))) || null, boon: offerOne(r, null, 3) };
    else r.event = { id: node.kind };
    const e = eventInfo();
    return { kind: node.kind, event: e, text: e.text };
  }

  // what the room is asking: {id,title,text,choices:[{label,hint,disabled}]}
  function eventInfo() {
    const r = run(), ev = r?.event;
    if (!ev) return null;
    if (ev.id === 'rest') {
      const t = toll(r);
      return { id: 'rest', title: 'A Quiet Corner', text: 'Nothing moves. You could sleep, or you could shake something off.', choices: [{ label: 'Rest', hint: `Everyone recovers ${Math.round(t.rest * 100)}% health.` }, { label: 'Shake off a curse', hint: r.curses.length ? D().CURSES[r.curses[0]].name : 'You carry none.', disabled: !r.curses.length }] };
    }
    if (ev.id === 'forge') return { id: 'forge', title: 'A Cold Forge', text: 'Enough heat left for one piece.', choices: ['weapon', 'armor', 'charm'].map(slot => ({ label: 'Forge ' + (slot === 'armor' ? 'some armor' : 'a ' + slot), hint: 'Yours to keep.' })) };
    if (ev.id === 'shrine') {
      const c = D().CURSES[ev.curse], d = ev.boon && D().BOONS[ev.boon.id];
      return { id: 'shrine', title: 'A Crooked Shrine', text: d ? `${D().GODS[d.god].name} offers ${d.name}. The price is written underneath.` : 'The shrine is empty.',
        choices: [{ label: d ? `Take ${d.name}` : 'Nothing here', hint: d ? `${boonText(ev.boon)} Curse: ${c ? c.text : 'none'}` : '', disabled: !d }, { label: 'Walk away', hint: 'No curse, no gift.' }] };
    }
    const d = D().EVENTS.find(e => e.id === ev.id);
    return { id: d.id, title: d.title, text: d.text, choices: d.choices.map(c => ({ label: c.label, hint: '' })) };
  }

  function addLoot(r, key, share, gained) {
    const base = B().reward(level(r, r.step))[key] * B().under.eventPay;
    const n = Math.round(base * share * (share > 0 ? toll(r).loot : 1));
    const was = r.loot[key];
    r.loot[key] = Math.max(0, was + n);
    if (r.loot[key] !== was) gained.push(`${r.loot[key] > was ? '+' : ''}${r.loot[key] - was} ${key}`);
  }
  function mendRun(r, id, d) { if (r.hp[id] > 0) r.hp[id] = clamp(r.hp[id] + d, 0.05, 1); } // events bruise but do not fell
  function forge(r, slot, rar, gained) {
    const gid = C().makeGear?.(slot, rar, level(r, r.step));
    if (gid != null) gained.push(G().gear[gid]?.name || 'a piece of gear');
  }
  function apply(r, op, gained, says) {
    const ids = living(r), worst = ids.slice().sort((a, b) => r.hp[a] - r.hp[b])[0];
    if (op.roll) { const [p, yes, no] = op.roll, won = rnd(r) < p; says.push(won ? 'Luck holds.' : 'Luck does not hold.'); for (const o of won ? yes : no) apply(r, o, gained, says); return; }
    if (op.hp) { for (const id of ids) mendRun(r, id, op.hp); gained.push(`${op.hp > 0 ? '+' : ''}${Math.round(op.hp * 100)}% health`); }
    if (op.hurtOne) { const id = pick(r, ids); mendRun(r, id, -op.hurtOne); gained.push(`${C().get(id)?.name} is hurt`); }
    if (op.healOne) { mendRun(r, worst, op.healOne); gained.push(`${C().get(worst)?.name} is patched up`); }
    if (op.boon || op.god) { const o = offerOne(r, op.god, op.boon || 1); if (o) { grant(r, o); gained.push(D().BOONS[o.id].name); } }
    if (op.curse) { const id = addCurse(r); if (id) gained.push('Curse: ' + D().CURSES[id].name); }
    if (op.cure && r.curses.length) gained.push('Lifted: ' + D().CURSES[r.curses.shift()].name);
    if (op.loot) for (const k in op.loot) addLoot(r, k, op.loot[k], gained);
    if (op.gear) forge(r, pick(r, ['weapon', 'armor', 'charm']), op.gear, gained);
    if (op.reroll) { r.rerolls += op.reroll; gained.push('a reroll'); }
  }

  function choose(i) {
    const r = run(), info = eventInfo(), ch = info?.choices[i];
    if (!ch || ch.disabled) return null;
    const ev = r.event, gained = [], says = [];
    if (ev.id === 'rest') {
      if (i === 0) { apply(r, { hp: toll(r).rest }, gained, says); says.unshift('Everyone sleeps.'); }
      else { apply(r, { cure: 1 }, gained, says); says.push('It slides off.'); }
    } else if (ev.id === 'forge') { forge(r, ['weapon', 'armor', 'charm'][i], 1 + (rnd(r) < 0.3 ? 1 : 0), gained); says.push('The metal takes its shape.'); }
    else if (ev.id === 'shrine') {
      if (i === 0) { grant(r, ev.boon); gained.push(D().BOONS[ev.boon.id].name); if (ev.curse) { r.curses.push(ev.curse); gained.push('Curse: ' + D().CURSES[ev.curse].name); } says.push('The bargain is struck.'); }
      else says.push('The shrine does not mind. It can wait.');
    } else {
      const c = D().EVENTS.find(e => e.id === ev.id).choices[i];
      says.push(c.say);
      for (const op of c.ops) apply(r, op, gained, says);
    }
    r.event = null; r.cleared = true;
    return { text: says.join(' '), gained };
  }

  // ---- fights ----
  function fight() {
    const r = run(), node = r && !ended() && !r.cleared && nodeOf(r, r.at);
    if (!node || !['fight', 'elite', 'boss'].includes(node.kind)) return null;
    const T = globalThis.TowerData, t = toll(r), U = B().under, act = T.ACTS[r.act - 1], lvl = level(r, node.step), own = B().underFoe(lvl);
    const seed = (r.seed + node.step * 7919 + 13) >>> 0, roll = { rs: seed | 0 };
    const pack = n => Array.from({ length: n + t.extra }, () => pick(roll, act.enemies));
    const size = U.foes + Math.floor(node.step / 3);
    const waves = node.kind === 'boss' ? [[act.boss, ...pack(1)]]
      : node.kind === 'elite' ? [[act.elite, ...pack(size - 3)], ...(t.eliteWaves ? [pack(size - 2)] : [])]
      : [pack(Math.ceil(size / 2)), pack(Math.floor(size / 2))];
    const triggers = r.boons.flatMap(b => { const d = D().BOONS[b.id]; return d.fx(d.v[b.tier - 1]); });
    if (t.taken) triggers.push({ rule: 'taken', v: t.taken });
    const party = living(r).map(id => C().fighter(id)).filter(Boolean);
    return A().make({
      party, floor: lvl, seed, powers: Object.entries(T.POWERS).filter(([, p]) => p.floor <= G().floor.best).map(([id]) => id),
      custom: {
        name: `The Undercroft, room ${node.step + 1}`, kind: node.kind === 'fight' ? 'normal' : node.kind, objective: node.kind === 'boss' ? 'boss' : 'slay', act: r.act, waves, time: U.time, blow: B().underBlow(lvl),
        intro: node.label, triggers, hp: r.hp, ally: t.ally, foe: { ...t.foe, hp: (t.foe.hp || 1) * own.hp * U.hp * (node.kind === 'boss' ? U.bossHp * t.boss : 1), atk: (t.foe.atk || 1) * own.atk * U.atk * (node.kind === 'boss' ? U.bossAtk : 1) },
        heal: t.heal, energy: t.energy, bleed: t.bleed,
      },
    });
  }

  function settleFight(b, now) {
    const r = run();
    if (!r || r.over || r.cleared || !b?.over || b.under) return null;
    b.under = true;
    const node = nodeOf(r, r.at), t = toll(r), res = A().done(b), U = B().under;
    const fallen = [];
    for (const u of b.units) {
      if (u.side !== 'us' || u.summon) continue;
      const out = u.state === 'down' || u.state === 'dead' || res.dead.includes(u.id);
      r.hp[u.id] = out ? 0 : clamp(u.hp / u.max + (res.win ? U.breather : 0), 0.01, 1);
      if (out) { fallen.push(u.id); C().wound?.(u.id, B().woundMinutes * 60000, now); }
    }
    r.fights++;
    if (b.loot) for (const k in b.loot) r.loot[k] += Math.round(b.loot[k] * t.loot);
    if (!res.win) { r.over = 'loss'; return { win: false, fallen }; }
    const pay = B().reward(level(r, node.step)), k = (node.kind === 'fight' ? 1 : 2) * U.pay * t.loot;
    for (const key of ['faith', 'essence', 'ore']) r.loot[key] += Math.round(pay[key] * k);
    r.cleared = true;
    if (node.kind === 'boss') r.over = 'win';
    else { r.offerFloor = node.kind === 'elite' ? 2 : 1; r.offer = makeOffer(r, r.offerFloor); }
    return { win: true, fallen, offer: r.offer };
  }

  // ---- the end ----
  function leave(now) {
    const r = run();
    if (!r || ended()) return null;
    r.over = 'left';
    return finish(now);
  }

  // pays out a run that has ended, once
  function finish(now) {
    const u = state(), r = u.run;
    if (!r?.over || r.paid) return null;
    r.paid = true;
    if (u.day !== day(now)) { u.day = day(now); u.done = 0; }
    const U = B().under, full = u.done < U.fullRuns, share = full ? 1 : U.repeat;
    if (r.fights) u.done++;
    const win = r.over === 'win', reward = {}, dead = r.party.filter(id => !C().get(id)).length, lost = dead === r.party.length; // nobody left to carry it up
    for (const k of ['faith', 'essence', 'ore']) reward[k] = lost ? 0 : Math.round((r.loot[k] + (win ? B().reward(r.floor)[k] * U.winPay * (1 + r.depth * U.depthPay) : 0)) * share);
    let first = false;
    if (win) {
      // best counts depths beaten, so depth 0 beaten makes best 1
      first = r.depth + 1 > u.best;
      if (first) { u.best = r.depth + 1; reward.dust = U.dust * (r.depth + 1); }
      u.depth = Math.min(D().HARDSHIPS.length - 1, Math.max(u.depth, r.depth + 1));
    }
    globalThis.Meta?.gain?.(reward);
    u.run = null;
    return { result: r.over, depth: r.depth, reward, share, first, dead, lost };
  }

  return { open, start, choices, enter, fight, settleFight, pick: pickBoon, reroll, choose, eventInfo, leave, ended, finish, boonText, toll: () => (run() ? toll(run()) : null) };
})();
globalThis.Under = Under;
if (typeof module !== 'undefined') module.exports = Under;
