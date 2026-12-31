// The auto-battler. A battle is a plain JSON object; step() moves it one tenth of a second.
const Arena = (() => {
  const B = () => globalThis.Balance, T = () => globalThis.TowerData;
  const W = 1000, H = 420, HZ = 10, TOP = 70, BOT = 395;
  const RANGE = { warden: 45, blade: 45, lancer: 90, hunter: 340, ember: 300, shade: 45, mender: 280, oracle: 260, brawler: 45, digger: 70, trapper: 210, piper: 250 };
  const MELEE = 100; // longer reach than this is a ranged attack
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function hash(a, b = 0) { let t = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35)) >>> 0; t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; }
  function rnd(b) { // mulberry32, state in the battle
    let t = (b.rs = (b.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // a Sanctum / perk / law bonus, or nothing when there is no game state to read it from
  const effect = (name, neutral) => (globalThis.Sim?.S?.g && globalThis.Meta?.effect ? globalThis.Meta.effect(name) : neutral);

  function floorInfo(n) {
    const td = T(), bal = B(), ai = Math.floor((n - 1) / 10) % 10, act = td.ACTS[ai];
    const kind = n % 10 === 0 ? 'boss' : n % 5 === 0 ? 'elite' : 'normal';
    let objective = kind === 'boss' ? 'boss' : 'slay';
    if (kind === 'normal' && n > 2) {
      const pool = ['slay', 'slay', 'hold', ...(n > 5 ? ['guard'] : []), ...(n > 6 ? ['escort'] : [])];
      objective = n === 3 ? 'hold' : n === 4 ? 'slay' : pool[hash(n, 1) * pool.length | 0];
    }
    const mods = [], keys = Object.keys(td.MODS);
    let nm = n < 15 /* one new trouble at a time */ || kind === 'boss' ? 0 : hash(n, 2) < 0.4 ? 1 : 0;
    if (n > 100) nm = Math.min(4, 1 + Math.floor((n - 101) / 20) + (kind === 'boss' ? 0 : 1));
    for (let i = 0; mods.length < nm; i++) { const m = keys[hash(n, 10 + i) * keys.length | 0]; if (!mods.includes(m)) mods.push(m); }
    // the first floors show only the simpler foes of the act
    const pool = act.enemies.slice(0, n <= 2 ? 2 : n <= 4 ? 3 : act.enemies.length);
    const count = bal.foeCount(n) + (mods.includes('crowded') ? td.MODS.crowded.count : 0);
    const nw = kind === 'boss' ? 1 : objective === 'hold' || objective === 'escort' ? 3 : n < 7 ? 2 : 2 + (hash(n, 3) < 0.5 ? 1 : 0);
    const total = kind === 'boss' ? 3 : kind === 'elite' ? count - 3 : count;
    const waves = [], off = hash(n, 4) * pool.length | 0;
    for (let w = 0, k = off; w < nw; w++) {
      const size = Math.floor(total / nw) + (w < total % nw ? 1 : 0), list = [];
      for (let i = 0; i < size; i++, k++) list.push(pool[k % pool.length]);
      waves.push(list);
    }
    if (kind === 'elite') waves[nw - 1].unshift(act.elite);
    if (kind === 'boss') waves[0].unshift(act.boss);
    const tg = bal.target(n), c = bal.champ(tg.lvl, tg.star), r = bal.reward(n);
    return {
      n, act: ai + 1, name: `${act.name}, floor ${n}`, kind, objective, waves,
      power: Math.round(Math.max(bal.power({ ...c, haste: 1 }) * tg.party * bal.advise(n), bal.adviseHigh(n) * (kind !== 'boss' && act.soft || 1))),
      enemies: [...new Set(waves.flat())], boss: kind === 'boss' ? act.boss : null, mods,
      rewards: { faith: r.faith, essence: r.essence, ore: r.ore, dust: r.dust, gear: bal.gearChance(n) },
      intro: td.INTROS[(n - 1) % td.INTROS.length],
    };
  }

  const emit = (b, k, u, extra) => { b.q.push({ k, uid: u ? u.uid : 0, x: u ? u.x : 0, y: u ? u.y : 0, ...extra }); };
  const say = (b, u, moment, who) => { if (u.side === 'us' && !u.summon) emit(b, 'say', u, { id: u.id, text: moment, who }); };
  const standing = u => u.state !== 'down' && u.state !== 'dead' && u.state !== 'gone';
  const living = (b, side) => b.units.filter(u => u.side === side && standing(u));
  const has = (u, t) => u.traits.includes(t);

  function unit(b, side, o) {
    const u = {
      uid: ++b.uid, side, id: o.id, name: o.name, cls: o.cls || null, enemy: o.enemy || null, legend: o.legend || null, look: o.look || null, star: o.star || 1,
      x: 0, y: 0, face: side === 'us' ? 1 : -1, hp: o.stats.hp, max: o.stats.hp, shield: 0, energy: 0, state: 'idle', st: 0, bleed: 0, buffs: [], boss: false, scale: o.scale || 1,
      stats: o.stats, skills: o.skills || [], si: 0, cd: 0, tgt: 0, traits: o.traits || [], passive: {}, extra: (o.skills || []).filter(k => k?.kind === 'any').length, loyalty: o.loyalty ?? 70, bonds: o.bonds || {}, fears: o.fears || [], faced: o.faced || [], rank: o.rank || 0, knows: o.knows || {}, role: o.role || null,
    };
    b.units.push(u);
    return u;
  }

  const skillOf = s => typeof s === 'string' ? globalThis.HeroData?.SKILLS?.[s] : s;
  function eachFx(fx, fn) { if (!fx) return; fn(fx); if (fx.also) for (const f of fx.also) eachFx(f, fn); }

  // fighter stats already hold level, gear, traits, bonds and passive uniques; only skill passives are added here
  function champion(b, f, i) {
    const s = { hp: 100, atk: 10, def: 10, spd: 60, crit: 0.05, critDmg: 1.6, haste: 1, ...f.stats };
    if (!(s.range > 10)) s.range = RANGE[f.cls] || 45;
    const skills = (f.skills || []).map(skillOf).filter(k => k?.fx);
    const u = unit(b, 'us', { ...f, stats: s, skills: skills.filter(k => k.fx.type !== 'passive') });
    for (const k of skills) eachFx(k.fx, fx => {
      if (fx.type !== 'passive') return;
      if (fx.stat === 'critDmg') u.stats = { ...u.stats, critDmg: u.stats.critDmg + fx.v };
      else u.passive[fx.stat] = (u.passive[fx.stat] || 0) + fx.v;
    });
    if (u.passive.hp) u.max = u.hp = Math.round(u.max * (1 + u.passive.hp));
    const row = f.row ?? (s.range > MELEE ? 2 : 0);
    u.x = 290 - row * 90 - (i % 2) * 18; u.y = 120 + ((i * 2) % 5) * 62;
    return u;
  }

  function foe(b, id, n, x, y) {
    const td = T(), bal = B(), bd = td.BOSSES[id], d = bd || td.ENEMIES[id], f = bal.foe(n, b.stair);
    const elite = !bd && td.ACTS[d.act - 1].elite === id, k = bd ? bal.boss : elite ? bal.elite : { hp: 1, atk: 1 };
    const m = { hp: 1, atk: 1, def: 1, spd: 1, haste: 1 };
    for (const s in b.foeMul) m[s] *= b.foeMul[s];
    for (const key of b.info.mods) for (const s of Object.keys(m)) if (td.MODS[key][s]) m[s] *= td.MODS[key][s];
    const stats = { hp: Math.round(f.hp * d.hp * k.hp * m.hp), atk: f.atk * d.atk * k.atk * m.atk, def: f.def * d.def * m.def, spd: 55 * d.spd * m.spd, range: d.range, haste: 0.85 * m.haste, crit: 0.04, critDmg: 1.5 };
    const u = unit(b, 'them', { id, enemy: id, name: d.name, look: d.look, stats, skills: d.skills, role: d.role, scale: elite ? d.size * 1.25 : d.size });
    u.boss = !!bd;
    if (d.mech) u.mech = d.mech.map(mc => ({ ...mc, t: mc.every ? Math.round(mc.every * 0.6) : 0, done: false }));
    u.x = clamp(x, 40, W - 30); u.y = clamp(y, TOP, BOT);
    return u;
  }

  function spawnWave(b) {
    const list = b.info.waves[b.wave++] || [];
    list.forEach((id, i) => {
      const bd = T().BOSSES[id];
      const u = foe(b, id, b.floor, bd ? 760 : 680 + (i % 3) * 75 + rnd(b) * 40, bd ? 230 : TOP + 20 + ((i * 3) % 7) * 46 + rnd(b) * 20);
      if (bd) emit(b, 'boss', u, { id, text: bd.lines[0] });
    });
    emit(b, 'wave', null, { n: b.wave });
  }

  function make(o) {
    const titan = !!o.titan, party = o.party || [];
    const avg = party.reduce((a, f) => a + (f.lvl || 1), 0) / (party.length || 1);
    const n = o.floor || clamp(Math.round(avg), 1, 100);
    const seed = o.seed >>> 0;
    let info = floorInfo(n);
    const c = o.custom;
    if (c) {
      const boss = c.waves.flat().find(id => T().BOSSES[id]) || null;
      info = { ...info, name: c.name, kind: c.kind, objective: c.objective, act: c.act, waves: c.waves, enemies: [...new Set(c.waves.flat())], boss, mods: [], intro: c.intro || '' };
    }
    if (titan) {
      // o.titan: true (boss by seed), an index, or Meta.titan() so that a week always brings the same one
      const ids = Object.keys(T().BOSSES), key = o.titan.week || o.titan.name || o.titan;
      const pick = typeof key === 'number' ? key : typeof key === 'string' ? [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) : seed;
      const id = ids[pick % ids.length];
      info = { ...info, name: o.titan.name || 'Titan', kind: 'boss', objective: 'boss', boss: id, enemies: [id], waves: [[id]], mods: [], intro: 'It does not fall. See how much of it you can.' };
    }
    const stair = !titan && !c, one = B().foe(n, stair); // one ordinary foe: hazards, smite and what has to be guarded scale off it
    const b = {
      t: 0, tick: 0, seed, stair, rs: seed || 1, floor: n, info, blow: c?.blow || one, energy: 30 + (o.perks?.energyStart || 0), powers: (o.powers || []).filter(id => T().POWERS[id]).map(id => ({ id, cd: 0 })),
      units: [], shots: [], zones: [], wave: 0, waves: info.waves.length, timeLeft: titan ? 60 : info.objective === 'hold' ? (n < 6 ? 22 : 32) : B().floorTime, prop: null, ev: [], q: [], over: false,
      uid: 0, titan, perks: o.perks || {}, energyRate: effect('energyRate', 1), bleed: B().bleedTicks + effect('bleedTicks', 0), party: party.map(f => f.id), downed: [], dead: [], kills: {}, damage: 0, auto: false, win: false, withdrew: false, settled: false, grudge: 1,
      guarded: titan || c ? {} : null, // who stepped in front of whom, once a fight, and only where people can die
    };
    if (c) setup(b, c);
    party.forEach((f, i) => champion(b, f, i));
    if (c) equip(b, c);
    if (info.objective === 'guard') { const hp = Math.round(one.atk * B().prop.lantern); b.prop = { kind: 'lantern', x: 130, y: 225, hp, max: hp }; }
    if (info.objective === 'escort') { const hp = Math.round(one.atk * B().prop.cart); b.prop = { kind: 'cart', x: 120, y: 240, hp, max: hp }; }
    spawnWave(b);
    fire(b, 'start');
    if (info.kind === 'boss' && !titan && !c) {
      const u = b.units.find(x => x.boss), k = b.grudge = globalThis.Meta?.grudge?.(n, () => rnd(b)) || 1;
      if (k > 1) { u.hp = u.max = Math.round(u.max * k); u.stats = { ...u.stats, atk: u.stats.atk * k }; }
    }
    if (titan) { const u = b.units.find(x => x.boss); u.hp = u.max = 1e9; u.mech = u.mech.filter(m => m.type !== 'enrage' && m.type !== 'devour'); u.stats.atk *= 0.7; }
    b.ev = b.q; b.q = [];
    return b;
  }

  // ---- custom fights: side rooms bring their own modifiers and triggers ----
  function setup(b, c) {
    if (c.time) b.timeLeft = c.time;
    b.foeMul = c.foe || {}; b.healMul = c.heal ?? 1; b.energyRate *= c.energy ?? 1; b.bleed = Math.round(b.bleed * (c.bleed ?? 1));
    b.triggers = (c.triggers || []).filter(t => t.on).map(t => ({ ...t, n: 0 }));
    b.rules = (c.triggers || []).filter(t => t.rule);
    b.loot = {}; b.depth = 0;
  }
  function equip(b, c) {
    const add = {};
    for (const t of c.triggers || []) if (t.stat) add[t.stat] = (add[t.stat] || 0) + t.v;
    for (const k in c.ally) add[k] = (add[k] || 0) + c.ally[k];
    for (const u of b.units) {
      for (const k in add) if (k === 'critDmg') u.stats = { ...u.stats, critDmg: u.stats.critDmg + add[k] }; else if (k !== 'hp') u.passive[k] = (u.passive[k] || 0) + add[k];
      u.max = Math.max(1, Math.round(u.max * Math.max(0.2, 1 + (add.hp || 0))));
      u.hp = Math.max(1, Math.round(u.max * (c.hp?.[u.id] ?? 1)));
    }
  }

  const slowed = u => u.buffs.some(f => f.k === 'stun' || (f.k === 'spd' && f.v < 0));
  const CONDS = {
    burning: (b, u, t) => !!t && (t.burnt || t.buffs.some(f => f.k === 'dot')), stunned: (b, u, t) => !!t && slowed(t), boss: (b, u, t) => !!t?.boss,
    foelow: (b, u, t) => !!t && t.hp < t.max * 0.35, low: (b, u) => !!u && u.hp < u.max * 0.4, full: (b, u) => !!u && u.hp >= u.max * 0.9,
    shielded: (b, u) => !!u && u.shield > 0, alone: (b, u) => !!u && living(b, 'us').filter(v => !v.summon).length === 1,
  };
  function rules(b, kind, u, t) {
    let v = 0;
    for (const r of b.rules) if (r.rule === kind && (!r.if || CONDS[r.if](b, u, t))) v += r.v;
    return v;
  }

  // run every trigger listening for `ev`. actor is the champion it happened to, t the other party, n a size (heal, shield)
  function fire(b, ev, actor, t, n) {
    if (!b.triggers?.length || b.depth > 2) return;
    b.depth++;
    for (const g of b.triggers) {
      if (g.on !== ev || (g.once && g.n) || (g.if && !CONDS[g.if](b, actor, t))) continue;
      if (g.once) g.n = 1;
      else if (g.every && (ev === 'tick' ? b.tick % g.every : ++g.n % g.every)) continue;
      if (g.chance && rnd(b) >= g.chance) continue;
      const us = living(b, 'us').filter(v => !v.summon);
      if (g.fx.type === 'rise') { if (actor?.state === 'down') rise(b, actor, g.fx.v, null); continue; }
      const from = g.each ? us : [actor && standing(actor) ? actor : us[rnd(b) * us.length | 0]];
      for (const u of from) if (u) react(b, u, g.fx, t, n);
    }
    b.depth--;
  }
  function react(b, u, fx, t, n) {
    switch (fx.type) {
      case 'ward': shield(b, u, (fx.stack ? u.shield : 0) + u.max * fx.v); break;
      case 'mendself': heal(b, u, u, u.max * fx.v); break;
      case 'echoheal': heal(b, u, u, n * fx.v); break;
      case 'echoshield': shield(b, u, u.shield + n * fx.v); break;
      case 'energy': if (fx.who === 'god') b.energy = Math.min(100, b.energy + fx.v); else gainEnergy(u, fx.v); break;
      case 'loot': b.loot[fx.key] = (b.loot[fx.key] || 0) + fx.n; break;
      case 'execute': if (t && !t.boss && standing(t) && t.hp < t.max * fx.v) hurt(b, u, t, t.hp + t.shield, { flat: true }); break;
      case 'burst': if (t) { // centred where it happened, alive or not
        emit(b, 'burst', t, { n: fx.r, by: u.uid }); b.zones.push({ x: t.x, y: t.y, r: fx.r, kind: 'burst', life: 4, max: 4 });
        for (const v of enemiesOf(b, u)) if (v !== t && dist(t, v) <= fx.r + 15 * (v.scale - 1)) hurt(b, u, v, atkOf(u) * fx.mult);
      } break;
      default: runFx(b, u, fx, t);
    }
  }

  // ---- numbers ----
  function buff(u, k) { let v = u.passive[k] || 0; for (const f of u.buffs) if (f.k === k && !u.buffs.some(o => o.k === k && o.by === f.by && Math.abs(o.v) > Math.abs(f.v))) v += f.v; return v; } // two of one kind from one person: only the stronger counts, and the weaker one is still there when it ends
  const stunned = u => u.buffs.some(f => f.k === 'stun');
  const atkOf = u => u.stats.atk * Math.max(0.2, 1 + buff(u, 'atk'));
  const defOf = u => u.stats.def * Math.max(0, 1 + buff(u, 'def'));
  const spdOf = u => u.stats.spd * Math.max(0.2, 1 + buff(u, 'spd'));
  const hasteOf = u => u.stats.haste * Math.max(0.3, 1 + buff(u, 'haste'));

  function addBuff(u, k, v, ticks, by) {
    const old = u.buffs.find(f => f.k === k && f.by === by && (f.v === v || k === 'dot'));
    if (old) { old.v = v; old.left = Math.max(old.left, ticks); } else u.buffs.push({ k, v, left: ticks, by });
  }
  // skills share one pool and take turns, so each one learned on top of the class skill brings energy of its own; without it a new skill only crowds out the old
  const gainEnergy = (u, v) => { u.energy = Math.min(100, u.energy + v * (1 + B().learnt * u.extra)); };

  function heal(b, src, u, amount) {
    if (!standing(u) || amount <= 0) return;
    if (u.side === 'us') amount *= (b.healMul ?? 1) * (1 + (u.passive.healed || 0));
    const got = Math.min(u.max - u.hp, amount);
    if (u.passive.overheal && amount - got >= 1) shield(b, u, u.shield + (amount - got) * u.passive.overheal);
    if (got < 1) return;
    if (src) src.healed = (src.healed || 0) + got;
    u.hp += got; emit(b, 'heal', u, { by: src?.uid || 0, n: Math.round(got) });
    if (u.side === 'us') fire(b, 'heal', u, null, got);
  }
  function shield(b, u, amount) {
    u.shield = Math.min(u.max, Math.max(u.shield, amount)); emit(b, 'shield', u, { n: Math.round(amount) });
    if (u.side === 'us') fire(b, 'shield', u, null, amount);
  }

  function shot(b, a, t, kind) { b.shots.push({ x: a.x, y: a.y - 20, tx: t.x, ty: t.y - 20, kind, side: a.side, life: 3, max: 3 }); }

  // raw is attack x multiplier; src may be null (god powers, hazards)
  function hurt(b, src, u, raw, o = {}) {
    if (!standing(u) || b.over) return 0;
    let dmg = o.flat ? raw : B().damage(raw, defOf(u)), crit = false;
    if (src && !o.flat && rnd(b) < src.stats.crit + buff(src, 'crit')) { dmg *= src.stats.critDmg; crit = true; }
    if (b.rules?.length) {
      if (src?.side === 'us' && u.side === 'them') dmg *= 1 + rules(b, 'dmg', src, u);
      else if (u.side === 'us') dmg *= 1 - Math.min(0.8, rules(b, 'taken', u, src));
    }
    if (src?.side === 'us' && u.enemy) { const l = B().life, k = B().exp.known; if (src.fears?.includes(u.enemy)) dmg *= 1 - l.scar.weak; else dmg *= 1 + (src.faced?.includes(u.enemy) ? l.scar.strong : 0) + Math.min(k.most, k.per * (src.knows?.[u.enemy] || 0)); }
    if (u.rank >= 4 && !o.flat) dmg *= 1 - B().exp.calm;
    dmg = Math.max(1, Math.round(dmg * (0.92 + rnd(b) * 0.16)));
    if (!b.guarded && u.side === 'us' && !u.summon && dmg >= u.hp + u.shield && guard(b, src, u, dmg)) return 0;
    if (u.side === 'us') u.took = (u.took || 0) + dmg; else if (src) src.dealt = (src.dealt || 0) + Math.min(dmg, u.hp);
    if (u.side === 'them') b.damage += b.titan ? dmg * (T().BOSSES[b.info.boss].titan || 1) : Math.min(dmg, u.hp); // evened out between Titans here, so the counter, the result page and the saved best agree
    const mirror = u.buffs.find(f => f.k === 'reflect');
    if (mirror && src && !o.flat) hurt(b, u, src, Math.min(dmg * mirror.v, src.max * 0.12), { flat: true });
    let left = dmg;
    if (u.shield > 0) { const a = Math.min(u.shield, left); u.shield -= a; left -= a; }
    u.hp -= left;
    emit(b, crit ? 'crit' : 'hit', u, { by: src?.uid || 0, n: dmg });
    if (u.side === 'us') {
      gainEnergy(u, 40 * dmg / u.max);
      if (u.hp > 0 && u.hp < u.max * 0.3 && !u.warned) { u.warned = true; say(b, u, 'lowhp'); }
    }
    if (u.hp <= 0) { u.hp = 0; fall(b, src, u); }
    if (src && !o.flat) {
      if (u.side === 'us') {
        const thorns = u.passive.thorns;
        if (thorns && standing(src)) hurt(b, u, src, dmg * thorns * (u.passive.thornCrit && rnd(b) < u.stats.crit + buff(u, 'crit') ? u.stats.critDmg : 1), { flat: true });
        if (standing(u)) fire(b, 'hurt', u, src);
      } else if (src.side === 'us') {
        if (src.passive.lifesteal) heal(b, src, src, dmg * src.passive.lifesteal);
        fire(b, 'hit', src, u);
        if (crit) fire(b, 'crit', src, u);
      }
    }
    return dmg;
  }

  // a very close friend steps in front of the blow that would have brought them down. Nobody asks them to
  function guard(b, src, u, dmg) {
    const G = B().life.guard, a = living(b, 'us').filter(v => v !== u && !v.summon && (v.bonds[u.id] || 0) >= G.bond).sort((x, y) => y.bonds[u.id] - x.bonds[u.id])[0];
    if (!a || rnd(b) >= G.chance * (has(a, 'brave') || has(a, 'loyal') ? 1.5 : has(a, 'anxious') ? 0.5 : 1)) return false;
    b.guarded = { by: a.id, for: u.id };
    a.x = clamp(u.x + 24, 20, W - 20); a.y = u.y; emit(b, 'guard', a, { by: u.uid, id: a.id }); say(b, a, 'stepin', u.id);
    hurt(b, src, a, Math.max(dmg, a.max * G.least), { flat: true });
    return true;
  }

  function grieve(b, u) {
    let closest = null, most = 0;
    for (const a of living(b, 'us')) {
      const bond = a.bonds[u.id] || u.bonds[a.id] || 0;
      if (bond < 40) continue;
      const v = 0.15 + bond * 0.0015 + (has(a, 'loyal') || has(a, 'romantic') ? 0.1 : 0);
      addBuff(a, 'atk', v, 100, -u.uid); addBuff(a, 'haste', 0.15, 100, -u.uid); if (bond > most) [closest, most] = [a, bond];
    }
    if (closest && u.state === 'dead') say(b, closest, 'allydeath', u.id); // one voice, and not while they can still be saved
  }

  function fall(b, src, u) {
    u.burnt = u.buffs.some(f => f.k === 'dot'); u.felled = src?.enemy || null; // hazards have no name
    u.shield = 0; u.buffs = []; u.st = 0;
    if (u.side === 'us') {
      if (u.summon) { u.state = 'gone'; return; }
      u.state = 'down'; u.bleed = Math.round(b.bleed * (b.info.mods.includes('cold') ? T().MODS.cold.bleed : 1));
      if (!b.downed.includes(u.id)) b.downed.push(u.id);
      emit(b, 'down', u, { by: src?.uid || 0, id: u.id }); say(b, u, 'down'); grieve(b, u); fire(b, 'down', u, src);
      return;
    }
    u.state = 'dead';
    emit(b, 'dead', u, { by: src?.uid || 0, id: u.id });
    b.kills[u.enemy] = (b.kills[u.enemy] || 0) + 1;
    if (src && src.side === 'us') src.killed = (src.killed || 0) + 1;
    if (!u.summon) b.energy = Math.min(100, b.energy + 4);
    fire(b, 'kill', src?.side === 'us' ? src : null, u);
    if (u.role === 'bomber') {
      emit(b, 'burst', u, { n: 70 });
      b.zones.push({ x: u.x, y: u.y, r: 70, kind: 'blast', life: 4, max: 4 });
      for (const v of living(b, 'us')) if (dist(u, v) < 70) hurt(b, u, v, u.stats.atk * 1.8);
    }
    if (u.boss) {
      const lines = T().BOSSES[u.id].lines;
      emit(b, 'boss', u, { id: u.id, text: lines[lines.length - 1] });
      for (const v of living(b, 'them')) { v.state = 'dead'; emit(b, 'dead', v, { id: v.id }); }
    }
  }

  function rise(b, u, frac, by) {
    u.state = 'idle'; u.st = 0; u.bleed = 0; u.hp = Math.max(1, Math.round(u.max * frac)); u.warned = false;
    emit(b, 'rise', u, { by: by?.uid || 0, id: u.id }); say(b, u, 'saved');
  }

  // ---- skills ----
  const lowest = list => list.reduce((a, u) => !a || u.hp / u.max < a.hp / a.max ? u : a, null);
  const nearest = (from, list) => list.reduce((a, u) => !a || dist(from, u) < dist(from, a) ? u : a, null);
  const farthest = (from, list) => list.reduce((a, u) => !a || dist(from, u) > dist(from, a) ? u : a, null);
  const enemiesOf = (b, u) => living(b, u.side === 'us' ? 'them' : 'us');
  const downedOf = (b, side) => b.units.filter(v => v.side === side && v.state === 'down');

  function runFx(b, u, fx, t, craft = 1) { // craft: how well they know the move
    if (b.over || !fx) return;
    const foes = enemiesOf(b, u), friends = living(b, u.side), atk = atkOf(u) * craft;
    if (!t || !standing(t) || t.side === u.side) t = nearest(u, foes);
    const around = r => (t ? foes.filter(v => dist(t, v) <= r + 15 * (v.scale - 1)) : []);
    switch (fx.type) {
      case 'hit': {
        const v = fx.target === 'low' ? lowest(foes) : fx.target === 'far' ? farthest(u, foes) : t;
        if (v) { shot(b, u, v, 'bolt'); hurt(b, u, v, atk * fx.mult); t = v; }
        break;
      }
      case 'aoe': if (t) { const r = fx.r || 80; b.zones.push({ x: t.x, y: t.y, r, kind: 'burst', life: 4, max: 4 }); emit(b, 'burst', t, { n: r, by: u.uid }); for (const v of around(r)) hurt(b, u, v, atk * fx.mult); } break;
      case 'line': if (t) {
        const dx = t.x - u.x, dy = t.y - u.y, len = Math.hypot(dx, dy) || 1, w = (fx.w || 40) / 2 + 12;
        shot(b, u, { x: u.x + dx / len * 500, y: u.y + dy / len * 500 }, 'lance');
        for (const v of foes) { const k = ((v.x - u.x) * dx + (v.y - u.y) * dy) / len, off = Math.abs((v.x - u.x) * dy - (v.y - u.y) * dx) / len; if (k >= 0 && k < 500 && off <= w) hurt(b, u, v, atk * fx.mult); }
      } break;
      case 'multi': for (let i = 0; i < (fx.n || 3); i++) { const l = enemiesOf(b, u); if (!l.length) break; const v = l[rnd(b) * l.length | 0]; shot(b, u, v, 'arrow'); hurt(b, u, v, atk * fx.mult); } break;
      case 'heal': for (const v of fx.target === 'all' ? friends : fx.target === 'self' ? [u] : [lowest(friends)].filter(Boolean)) heal(b, u, v, atk * fx.mult); break;
      case 'shield': for (const v of fx.target === 'all' ? friends : fx.target === 'low' ? [lowest(friends)].filter(Boolean) : [u]) shield(b, v, atk * fx.mult); break;
      case 'buff': for (const v of fx.target === 'all' ? friends : [u]) addBuff(v, fx.stat, fx.v, fx.ticks, u.uid); break;
      case 'debuff': for (const v of fx.r ? around(fx.r) : t ? [t] : []) addBuff(v, fx.stat, -Math.abs(fx.v), fx.ticks, u.uid); break;
      case 'stun': for (const v of fx.r ? around(fx.r) : t ? [t] : []) addBuff(v, 'stun', 0, v.boss ? Math.ceil(fx.ticks / 3) : fx.ticks, u.uid); break;
      case 'taunt': for (const v of foes) if (!v.boss && dist(u, v) <= (fx.r || 150)) addBuff(v, 'taunt', u.uid, fx.ticks, u.uid); break;
      // mult is the total over the whole duration; paid once a second
      case 'dot': for (const v of fx.r ? around(fx.r) : t ? [t] : []) addBuff(v, 'dot', atk * fx.mult / Math.max(1, Math.floor(fx.ticks / HZ)), fx.ticks, u.uid); break;
      case 'blink': {
        const v = lowest(foes);
        if (v) { u.x = clamp(v.x + (v.face > 0 ? -28 : 28), 20, W - 20); u.y = v.y; u.tgt = v.uid; hurt(b, u, v, atk * fx.mult); t = v; }
        break;
      }
      case 'revive': {
        const d = downedOf(b, u.side)[0];
        if (d) rise(b, d, fx.hp > 1 ? fx.hp / d.max : fx.hp, u);
        break;
      }
      case 'drain': if (t) { shot(b, u, t, 'drain'); heal(b, u, u, hurt(b, u, t, atk * fx.mult)); } break;
      case 'summon': {
        const have = friends.filter(v => v.summon).length;
        for (let i = 0; i < (fx.n || 1) && have + i < 8; i++) {
          let s;
          if (u.side === 'them') s = foe(b, fx.enemy || T().ACTS[b.info.act - 1].enemies[0], b.floor, u.x - 30 - rnd(b) * 50, u.y + (rnd(b) - 0.5) * 140);
          else {
            s = unit(b, 'us', { id: `summon${b.uid + 1}`, name: 'Spirit', enemy: fx.enemy || null, look: u.look, cls: 'blade', stats: { hp: u.max * 0.35, atk: u.stats.atk * 0.45, def: u.stats.def * 0.5, spd: 70, range: 45, haste: 1, crit: 0, critDmg: 1.5 }, scale: 0.7 });
            s.x = clamp(u.x + 40, 20, W - 20); s.y = clamp(u.y + (rnd(b) - 0.5) * 100, TOP, BOT);
          }
          s.summon = true;
        }
        break;
      }
    }
    if (fx.also) for (const f of fx.also) runFx(b, u, f, t, craft);
  }

  // is it worth spending this skill right now?
  function useful(b, u, k, t) {
    const type = k.fx.type;
    if (type === 'revive') return downedOf(b, u.side).length > 0;
    if (type === 'heal') return living(b, u.side).some(v => v.hp < v.max * 0.8) || (k.fx.also && downedOf(b, u.side).length > 0);
    if (!t) return false;
    return type === 'blink' || dist(u, t) <= Math.max(u.stats.range + 60, 280);
  }

  // ---- unit turn ----
  function pickTarget(b, u, foes) {
    const forced = u.buffs.find(f => f.k === 'taunt');
    if (forced) { const v = foes.find(x => x.uid === forced.v); if (v) return v; }
    const cur = foes.find(x => x.uid === u.tgt);
    if (cur && (b.tick + u.uid) % 10) return cur;
    if (u.rank >= 3) { const weak = lowest(foes.filter(v => dist(u, v) <= u.stats.range + 12 * (v.scale - 1))); if (weak && weak.hp < weak.max * B().exp.weak) return weak; }
    if (u.side === 'us') {
      if (u.cls === 'shade') { const back = foes.filter(v => v.stats.range > MELEE); if (back.length) return nearest(u, back); }
      if (u.cls === 'hunter') { const near = foes.filter(v => dist(u, v) <= u.stats.range); if (near.length) return lowest(near); }
      if (u.cls === 'warden') { const loose = foes.filter(v => v.x < u.x + 60); if (loose.length) return nearest(u, loose); }
    } else if (u.role === 'charger' || u.role === 'thief') {
      const soft = foes.filter(v => v.stats.range > MELEE);
      if (soft.length) return nearest(u, soft);
    }
    // shy souls are noticed last
    return foes.reduce((a, v) => { const d = dist(u, v) + (has(v, 'shy') ? 60 : 0); return !a || d < a.d ? { v, d } : a; }, null)?.v;
  }

  function move(u, x, y, stop, fast = 1) {
    const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
    if (d <= stop) return false;
    const s = Math.min(spdOf(u) / HZ * fast, d - stop);
    u.x = clamp(u.x + dx / d * s, 20, W - 20); u.y = clamp(u.y + dy / d * s, TOP, BOT);
    if (Math.abs(dx) > 1) u.face = dx > 0 ? 1 : -1;
    u.state = 'walk';
    return true;
  }

  const covers = (z, u) => z.lane ? Math.abs(z.y - u.y) <= z.r : dist(z, u) <= z.r;
  function clear(b, u) { // off the marked ground, by the shortest way that stays on the field
    const z = b.zones.find(q => q.dmg && covers(q, u)); if (!z) return false;
    if (z.lane) { const up = z.y - z.r - 2, down = z.y + z.r + 2; return move(u, u.x, up < TOP || down <= BOT && Math.abs(down - u.y) < Math.abs(up - u.y) ? down : up, 0); }
    // straight out if there is room, otherwise the nearest of eight ways round the edge
    const a = Math.atan2(u.y - z.y, u.x - z.x), at = [0, 1, -1, 2, -2, 3, -3, 4].map(i => ({ x: z.x + Math.cos(a + i * Math.PI / 4) * (z.r + 2), y: z.y + Math.sin(a + i * Math.PI / 4) * (z.r + 2) })).find(p => p.x > 20 && p.x < W - 20 && p.y > TOP && p.y < BOT);
    return !!at && move(u, at.x, at.y, 0);
  }
  function begin(u, state, act) { u.state = state; u.st = 0; u.act = act || null; }

  function basic(b, u, t) {
    const atk = atkOf(u);
    if (u.stats.range > MELEE) shot(b, u, t, u.cls === 'ember' || u.role === 'caster' ? 'fire' : ['mender', 'oracle', 'piper'].includes(u.cls) || u.role === 'healer' ? 'orb' : 'arrow');
    const dealt = hurt(b, u, t, atk);
    if (u.side === 'us') {
      gainEnergy(u, 9);
      if (u.cls === 'lancer') { const dx = t.x - u.x; for (const v of enemiesOf(b, u)) if (v !== t && Math.abs(v.y - t.y) < 26 && (v.x - t.x) * dx > 0 && Math.abs(v.x - t.x) < 80) hurt(b, u, v, atk * 0.5); }
      if (u.cls === 'ember') for (const v of enemiesOf(b, u)) if (v !== t && dist(v, t) < 55) hurt(b, u, v, atk * 0.4);
      if (u.cls === 'oracle') { addBuff(t, 'spd', -0.25, 20, u.uid); addBuff(t, 'haste', -0.15, 20, u.uid); }
      if (u.cls === 'brawler') heal(b, u, u, dealt * 0.08);
      if (u.cls === 'digger') addBuff(t, 'def', -0.18, 30, u.uid);
      if (u.cls === 'trapper') addBuff(t, 'spd', -0.2, 20, u.uid);
      if (u.cls === 'piper') { const v = living(b, 'us').filter(x => x !== u && !x.summon && x.skills.length).sort((x, y) => x.energy - y.energy)[0]; if (v) gainEnergy(v, 3); } // the tune carries whoever is most worn out
      if (b.info.mods.includes('thorns') && u.stats.range <= MELEE) hurt(b, t, u, dealt * T().MODS.thorns.thorns, { flat: true });
    } else {
      gainEnergy(u, 12);
      if (u.role === 'thief' && dealt) b.energy = Math.max(0, b.energy - 4);
    }
  }

  function act(b, u) {
    u.st++;
    if (u.cd > 0) u.cd--;
    if (stunned(u)) { u.state = 'idle'; u.act = null; return; }
    if (u.state === 'cast') {
      if (u.st === 4) {
        const a = u.act;
        if (a?.revive) { const d = b.units.find(v => v.uid === a.revive); if (d && d.state === 'down') rise(b, d, 0.3, u); }
        else if (a?.fx) runFx(b, u, a.fx, b.units.find(v => v.uid === u.tgt), 1 + B().exp.craft * u.rank);
      }
      if (u.st >= 7) begin(u, 'idle');
      return;
    }
    if (u.state === 'attack') {
      if (u.st === 3) {
        const a = u.act, t = b.units.find(v => v.uid === a?.uid);
        if (t && standing(t)) {
          if (a.heal) { shot(b, u, t, 'heal'); heal(b, u, t, atkOf(u) * 1.15); gainEnergy(u, 12); } else basic(b, u, t);
        } else if (a?.prop && b.prop) { const n = Math.round(atkOf(u)); b.prop.hp = Math.max(0, b.prop.hp - n); emit(b, 'hit', null, { x: b.prop.x, y: b.prop.y, by: u.uid, n }); }
      }
      if (u.st >= 5) begin(u, 'idle');
      return;
    }
    if (u.panic > 0) { u.panic--; move(u, 40, u.y, 0); u.face = -1; return; }
    // low loyalty: now and then they simply do not do as they are asked
    if (u.side === 'us' && u.loyalty < 30 && (b.tick + u.uid * 7) % 30 === 0 && !has(u, 'brave') && !has(u, 'loyal') && rnd(b) < (30 - u.loyalty) / 60 * (has(u, 'anxious') ? 2 : 1)) {
      u.panic = 15; say(b, u, 'lowhp'); return;
    }
    if (u.rank >= 2 && clear(b, u)) return;
    const foes = enemiesOf(b, u), t = pickTarget(b, u, foes);
    u.tgt = t ? t.uid : 0;

    if (u.side === 'us' && u.cls === 'mender' && !(b.tick < u.reviveAt)) {
      const d = nearest(u, downedOf(b, 'us'));
      if (d) {
        d.tried = true;
        if (move(u, d.x, d.y, 45)) return;
        u.reviveAt = b.tick + 80; u.face = d.x >= u.x ? 1 : -1; emit(b, 'cast', u, { id: u.id }); return begin(u, 'cast', { revive: d.uid });
      }
    }
    // skills take turns, the ultimate included
    const k = u.skills[u.si % (u.skills.length || 1)];
    if (k && u.energy >= (k.energy ?? 60)) {
      if (useful(b, u, k, t)) { u.energy -= k.energy ?? 60; u.si++; emit(b, 'cast', u, { id: u.id }); if (u.side === 'us') fire(b, 'cast', u, t); return begin(u, 'cast', k); }
      if (k.fx.type === 'revive' || k.fx.type === 'heal') u.si++;
    }
    if (u.cls === 'mender' || u.role === 'healer') {
      const hurtOne = lowest(living(b, u.side).filter(v => v.hp < v.max * 0.9));
      if (hurtOne) {
        if (move(u, hurtOne.x, hurtOne.y, u.stats.range)) return;
        u.state = 'idle';
        if (u.cd <= 0) { u.cd = Math.round(14 / hasteOf(u)); u.face = hurtOne.x >= u.x ? 1 : -1; begin(u, 'attack', { uid: hurtOne.uid, heal: true }); }
        return;
      }
    }
    // some attackers go for the lantern or cart instead of the people defending it
    if (u.side === 'them' && b.prop && !u.boss && u.uid % B().prop.one === 0 && !u.buffs.some(f => f.k === 'taunt')) {
      if (move(u, b.prop.x, b.prop.y, Math.min(u.stats.range, 200) + 20, B().prop.rush)) return;
      u.state = 'idle';
      if (u.cd <= 0) { u.cd = Math.round(14 / hasteOf(u)); u.face = -1; begin(u, 'attack', { prop: true }); }
      return;
    }
    if (!t) { // nothing to fight: drift back to a marching line
      if (u.side === 'us' && move(u, b.prop?.kind === 'cart' ? b.prop.x + 90 : 260, u.y, 4)) { u.face = 1; return; }
      u.state = 'idle'; return;
    }
    u.face = t.x >= u.x ? 1 : -1;
    const reach = u.stats.range + 12 * (t.scale - 1);
    if (dist(u, t) > reach) { move(u, t.x, t.y, reach - 2); return; }
    u.state = 'idle';
    if (u.cd <= 0) { u.cd = Math.round(12 / hasteOf(u)); begin(u, 'attack', { uid: t.uid }); }
  }

  function spread(b) { // keep bodies from stacking
    const l = b.units.filter(standing);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], c = l[j];
      if (a.side !== c.side) continue;
      const dx = c.x - a.x, dy = c.y - a.y, min = 17 * (a.scale + c.scale), d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const push = (min - d) * 0.15, ux = d ? dx / d : 0, uy = d ? dy / d : 1;
      a.x = clamp(a.x - ux * push, 20, W - 20); a.y = clamp(a.y - uy * push, TOP, BOT);
      c.x = clamp(c.x + ux * push, 20, W - 20); c.y = clamp(c.y + uy * push, TOP, BOT);
    }
  }

  // ---- bosses and elites ----
  function mechanics(b, u) {
    if (!standing(u) || stunned(u) || b.over) return;
    const atk = b.blow.atk;
    for (const m of u.mech) {
      if (m.type === 'split' || m.type === 'enrage') {
        if (m.done || u.hp > u.max * m.at) continue;
        m.done = true;
        if (m.type === 'split') { emit(b, 'burst', u, { n: 60 }); runFx(b, u, { type: 'summon', enemy: m.into, n: m.n }); }
        else { addBuff(u, 'atk', m.atk, 9999, u.uid); addBuff(u, 'haste', m.haste, 9999, u.uid); emit(b, 'cast', u, { id: u.id, text: 'enrage' }); }
        if (u.boss) emit(b, 'boss', u, { id: u.id, text: T().BOSSES[u.id].lines[1] });
        continue;
      }
      if (++m.t < m.every) continue;
      m.t = 0;
      emit(b, 'cast', u, { id: u.id, text: m.type });
      const us = living(b, 'us');
      if (!us.length) return;
      switch (m.type) {
        case 'summon': {
          const have = living(b, 'them').filter(v => v.summon).length;
          if (have < m.max) runFx(b, u, { type: 'summon', enemy: m.enemy, n: Math.min(m.n, m.max - have) });
          break;
        }
        case 'flood': // a lane that goes under after a warning
          b.zones.push({ x: W / 2, y: us[rnd(b) * us.length | 0].y, r: 55, kind: 'flood', life: 18, max: 18, dmg: atk * m.mult * 2.2, lane: true });
          break;
        case 'bombs': {
          const left = us.slice();
          for (let i = 0; i < 2 && left.length; i++) { const v = left.splice(rnd(b) * left.length | 0, 1)[0]; b.zones.push({ x: v.x, y: v.y, r: m.r, kind: 'bomb', life: 14, max: 14, dmg: atk * m.mult * 2 }); }
          break;
        }
        case 'mirror': addBuff(u, 'reflect', m.back, m.dur, u.uid); shield(b, u, u.max * 0.06); break;
        case 'swap': {
          const sorted = us.slice().sort((p, q) => p.x - q.x), a = sorted[0], z = sorted[sorted.length - 1];
          if (a !== z) { [a.x, z.x] = [z.x, a.x]; [a.y, z.y] = [z.y, a.y]; a.tgt = z.tgt = 0; emit(b, 'burst', a, { n: 40 }); emit(b, 'burst', z, { n: 40 }); }
          break;
        }
        case 'freeze': for (const v of us) addBuff(v, 'stun', 0, m.ticks, u.uid); b.zones.push({ x: W / 2, y: H / 2, r: 500, kind: 'freeze', life: m.ticks, max: m.ticks }); break;
        case 'devour': { heal(b, u, u, u.max * m.mult); const v = lowest(us); shot(b, u, v, 'drain'); hurt(b, u, v, atk * 2); break; }
      }
    }
  }

  // ---- god powers ----
  function cast(b, id, x, y) {
    const p = b.powers.find(q => q.id === id), d = T().POWERS[id];
    if (!p || !d || b.over || p.cd > 0 || b.energy < d.cost) return false;
    const mul = 1 + (b.perks.powerMul || 0), us = living(b, 'us'), them = living(b, 'them');
    const at = { x: x ?? W / 2, y: y ?? H / 2 };
    if (id === 'refuse') {
      const down = downedOf(b, 'us');
      if (!down.length) return false;
      const u = x == null ? down.reduce((a, v) => v.bleed < a.bleed ? v : a) : nearest(at, down);
      u.tried = true; at.x = u.x; at.y = u.y;
      rise(b, u, Math.min(1, 0.45 * mul), null);
    } else if (id === 'smite') {
      const dmg = b.blow.hp * 1.3 * mul;
      b.zones.push({ x: at.x, y: at.y, r: 85, kind: 'smite', life: 4, max: 4 });
      for (const u of them) if (dist(at, u) <= 85 + 15 * (u.scale - 1)) { hurt(b, null, u, dmg, { flat: true }); if (standing(u) && !u.boss) addBuff(u, 'stun', 0, 6, 0); }
    } else if (id === 'mend') {
      b.zones.push({ x: at.x, y: at.y, r: 140, kind: 'mend', life: 6, max: 6 });
      for (const u of us) if (dist(at, u) <= 140) heal(b, null, u, u.max * 0.35 * mul);
    } else if (id === 'ward') for (const u of us) shield(b, u, u.max * 0.25 * mul);
    else if (id === 'inspire') for (const u of us) { addBuff(u, 'atk', 0.3 * mul, 70, -1); addBuff(u, 'haste', 0.3 * mul, 70, -1); }
    else if (id === 'slow') for (const u of them) { const k = u.boss ? 0.3 : 0.55; addBuff(u, 'spd', -k, 60, -2); addBuff(u, 'haste', -k, 60, -2); }
    b.energy -= d.cost; p.cd = d.cd * HZ;
    emit(b, 'power', null, { id, x: at.x, y: at.y });
    fire(b, 'power');
    if (!living(b, 'them').length) check(b);
    return true;
  }

  function autoPlay(b) {
    const us = living(b, 'us'), them = living(b, 'them'), down = downedOf(b, 'us');
    const can = id => { const p = b.powers.find(q => q.id === id); return p && p.cd <= 0 && b.energy >= T().POWERS[id].cost; };
    if (down.length) {
      if (can('refuse')) return cast(b, 'refuse');
      // hold energy back for the fallen unless a mender can reach them
      if (b.powers.some(q => q.id === 'refuse') && down.some(u => u.bleed > 20) && !us.some(u => u.cls === 'mender')) return;
    }
    if (!them.length || !us.length) return;
    const weak = lowest(us), boss = them.find(u => u.boss);
    if (weak.hp < weak.max * 0.45 && can('mend')) return cast(b, 'mend', weak.x, weak.y);
    if (can('ward') && us.filter(u => u.hp < u.max * 0.7 && !u.shield).length >= 2) return cast(b, 'ward');
    if (can('slow') && (boss || them.length >= 6)) return cast(b, 'slow');
    if (can('inspire') && (boss || them.length >= 4) && b.energy >= 60) return cast(b, 'inspire');
    if (can('smite') && (b.energy >= 55 || them.some(u => u.hp < b.blow.hp))) {
      let best = them[0], score = -1;
      for (const u of them) { let s = 0; for (const v of them) if (dist(u, v) <= 85) s += v.role === 'healer' ? 2 : 1; if (s > score) { score = s; best = u; } }
      cast(b, 'smite', best.x, best.y);
    }
  }
  const auto = (b, on) => { b.auto = !!on; };

  // ---- the clock ----
  function finish(b, win) {
    if (b.over) return;
    const wiped = !living(b, 'us').some(u => !u.summon);
    b.over = true; b.win = win;
    for (const u of downedOf(b, 'us')) {
      // a wipe leaves nobody to carry anyone home; otherwise a lost floor takes whoever is still bleeding
      const dies = b.titan ? false : b.withdrew ? rnd(b) >= 0.6 : !win;
      if (dies) { u.state = 'dead'; u.bleed = 0; b.dead.push(u.id); emit(b, 'dead', u, { id: u.id }); }
      else rise(b, u, 0.2, null);
    }
    if (!win && wiped && !b.titan && !b.withdrew) for (const u of b.units) if (u.side === 'us' && !u.summon && u.state !== 'dead') { u.state = 'dead'; b.dead.push(u.id); }
    if (win) { const u = living(b, 'us').filter(v => !v.summon); if (u.length) say(b, u[rnd(b) * u.length | 0], 'win'); }
    emit(b, 'end', null, { n: win ? 1 : 0 });
  }

  function check(b) {
    const obj = b.info.objective, us = b.units.some(u => u.side === 'us' && !u.summon && standing(u));
    if (b.titan) { if (!us || !b.timeLeft) finish(b, true); }
    else if (!us) finish(b, false);
    else if (b.prop && b.prop.hp <= 0) finish(b, false);
    else if (obj === 'boss' ? !b.units.some(u => u.boss && u.side === 'them' && standing(u)) : !living(b, 'them').length && b.wave >= b.waves) finish(b, true);
    else if (b.prop?.kind === 'cart' && b.prop.x >= 860) finish(b, true);
    else if (!b.timeLeft) finish(b, obj === 'hold');
  }

  function step(b) {
    if (b.over) { b.ev = b.q; b.q = []; return b; }
    b.tick++; b.t = b.tick / HZ;
    b.energy = Math.min(100, b.energy + 0.2 * b.energyRate * (1 + (b.perks.energyMul || 0)) * (b.info.mods.includes('hush') ? T().MODS.hush.energy : 1));
    for (const p of b.powers) if (p.cd > 0) p.cd--;
    for (const s of b.shots) s.life--;
    b.shots = b.shots.filter(s => s.life > 0);
    for (const z of b.zones) {
      z.life--;
      if (z.life === 0 && z.dmg) { // warning over
        emit(b, 'burst', null, { x: z.x, y: z.y, n: z.r });
        for (const u of living(b, 'us')) if (z.lane ? Math.abs(u.y - z.y) <= z.r : dist(u, z) <= z.r) hurt(b, null, u, B().damage(z.dmg, defOf(u)), { flat: true });
      }
    }
    b.zones = b.zones.filter(z => z.life > 0);

    for (const u of b.units) {
      if (u.state === 'down') {
        if (b.titan) { if (++u.st >= 60) rise(b, u, 0.5, null); }
        else if (--u.bleed <= 0) { u.state = 'dead'; u.bleed = 0; b.dead.push(u.id); emit(b, 'dead', u, { id: u.id }); grieve(b, u); }
        continue;
      }
      if (!standing(u)) continue;
      for (const f of u.buffs) {
        f.left--;
        if (f.k === 'dot' && f.left % HZ === 0 && standing(u)) hurt(b, b.units.find(v => v.uid === f.by), u, f.v, { flat: true });
      }
      if (!standing(u)) continue;
      u.buffs = u.buffs.filter(f => f.left > 0);
      if (u.passive.regen && b.tick % HZ === 0) heal(b, u, u, u.max * u.passive.regen);
      gainEnergy(u, u.side === 'us' ? 0.4 : 0.5);
      const was = u.state;
      act(b, u);
      if (u.state !== was && (u.state === 'walk' || u.state === 'idle')) u.st = 0;
    }
    fire(b, 'tick');
    spread(b);
    for (const u of b.units) if (u.mech) mechanics(b, u);
    if (b.auto && b.tick % 4 === 0 && !b.over) autoPlay(b);
    if (b.units.length > 60) b.units = b.units.filter(u => u.side === 'us' || standing(u));

    if (!b.over) {
      b.timeLeft = Math.max(0, Math.round((b.timeLeft - 1 / HZ) * HZ) / HZ);
      const obj = b.info.objective;
      if (b.wave < b.waves && (!living(b, 'them').length || b.tick % (obj === 'hold' ? 90 : 160) === 0)) spawnWave(b);
      if (b.prop?.kind === 'cart' && living(b, 'us').length && !living(b, 'them').some(u => dist(u, b.prop) < 140)) b.prop.x = Math.min(860, b.prop.x + 1.6);
      check(b);
    }
    b.ev = b.q; b.q = [];
    return b;
  }

  function withdraw(b) {
    if (b.over) return false;
    b.withdrew = true;
    finish(b, false);
    return true;
  }

  function done(b) {
    if (!b.over) return null;
    const downed = b.downed.slice(), dead = b.dead.slice();
    return {
      win: b.win, stars: !b.win ? 0 : !downed.length ? 3 : !dead.length ? 2 : 1, time: b.t, downed, dead,
      saved: downed.filter(id => !dead.includes(id)), kills: { ...b.kills }, damage: Math.round(b.damage), withdrew: b.withdrew,
    };
  }

  // what winning floor n pays on average, buildings and laws counted. The floor page shows this; settle lets it land a little above or below
  function pays(n, first) {
    const base = B().reward(n), k = first ? 1 : B().repeat, out = {};
    for (const key of ['faith', 'essence', 'ore']) out[key] = Math.round(base[key] * k * effect(`${key}Mul`, 1));
    if (first) out.dust = base.dust;
    return out;
  }

  function settle(b, now) {
    if (!b.over) return null;
    if (b.settled) return b.result;
    b.settled = true;
    const out = b.result = { rewards: {}, levels: [], grown: {}, loot: [], first: false, lines: [] };
    const M = globalThis.Meta, C = globalThis.Champs, S = globalThis.Sim?.S, g = S?.g, r = done(b), bal = B(), n = b.floor;
    const champ = id => C?.get?.(id);
    const addLine = (id, moment) => { const c = champ(id), who = c?.name, text = C?.line?.(id, moment); if (text) out.lines.push({ id, who, text }); };
    if (b.titan) { M?.titanScore?.(Math.round(r.damage), now); return out; }
    if (g) { out.first = r.win && n > g.floor.best; g.floor.tries[n] = (g.floor.tries[n] || 0) + 1; }
    if (g) { const fails = g.floor.fails ||= {}; if (r.win) delete fails[n]; else fails[n] = (fails[n] || 0) + 1; }
    const heart = Object.values(g?.champs || {}).map(c => [c, c.morale]);
    if (r.win) {
      const lost = r.dead.some(id => champ(id)?.kind === 'soul'), H = globalThis.MetaData?.HEART, sway = H?.sway || 0;
      const extra = (M?.fortune?.(n, lost, () => rnd(b)) || 1) * (1 + (b.grudge - 1) * (H?.foePay || 0)); // never shown
      for (const [k, v] of Object.entries(pays(n, out.first))) out.rewards[k] = k === 'dust' ? v : Math.round(v * extra * (1 - sway + 2 * sway * rnd(b)));
      if (M?.gain) M.gain(out.rewards);
      else if (g) for (const [key, v] of Object.entries(out.rewards)) { if (key === 'dust') S.dust = (S.dust || 0) + v; else g.res[key] = (g.res[key] || 0) + v; }
      const luck = effect('gearLuck', 1) * extra;
      if (C?.makeGear && rnd(b) < bal.gearChance(n, out.first) * luck) {
        const roll = rnd(b) * luck + Math.min(0.25, n / 400) + (b.info.kind === 'boss' ? 0.25 : b.info.kind === 'elite' ? 0.1 : 0);
        const rar = roll > 1.2 ? 4 : roll > 1.02 ? 3 : roll > 0.82 ? 2 : roll > 0.5 ? 1 : 0;
        const gid = C.makeGear(['weapon', 'armor', 'charm'][rnd(b) * 3 | 0], rar, n, out.first && b.info.kind === 'boss');
        if (gid != null) out.loot.push(gid);
      }
    }
    // walking straight back out earns nothing
    const worth = r.withdrew ? 0 : r.win ? (out.first ? 1 : bal.repeat) : 0.2, xp = Math.round(bal.floorXp(n) * worth);
    const alive = b.party.filter(id => !r.dead.includes(id));
    for (const u of b.units) {
      const c = u.side === 'us' && !u.summon && champ(u.id);
      if (c) { c.climbs = (c.climbs || 0) + 1; c.kills = (c.kills || 0) + (u.killed || 0); }
    }
    const met = [...new Set((b.info.waves || []).slice(0, b.wave).flat())];
    const crew = b.units.filter(u => u.side === 'us' && !u.summon), use = { atk: u => (u.dealt || 0) + (u.healed || 0), def: u => u.took || 0, crit: u => u.killed || 0 };
    const share = (u, f) => f(u) * crew.length / (crew.reduce((s, v) => s + f(v), 0) || 1);
    for (const id of alive) {
      const from = champ(id)?.lvl;
      if (xp) C?.giveXp?.(id, xp);
      const to = champ(id)?.lvl;
      if (to > from) out.levels.push({ id, from, to });
      const u = crew.find(v => v.id === id);
      if (worth && u) out.grown[id] = C?.practise?.(id, { hp: 1, atk: share(u, use.atk), def: share(u, use.def), crit: share(u, use.crit) }, worth, n, r.win, now, met);
      C?.morale?.(id, r.win ? 4 : -6);
    }
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) if (!r.withdrew) C?.bond?.(alive[i], alive[j], (r.win ? 4 : 2) * effect('bondGain', 1));
    const lost = r.dead.map(id => globalThis.Life?.remember(id, b)); // before they are buried
    for (const id of r.saved) { C?.wound?.(id, bal.woundMinutes * 60000, now); M?.emit?.('saved', { id }); addLine(id, 'saved'); }
    for (const id of r.dead) C?.kill?.(id, n, `fell on floor ${n} of the Stair`, now, b.units.some(u => u.side === 'us' && u.id === id && u.tried));
    if (r.win && alive.length) addLine(alive[rnd(b) * alive.length | 0], 'win');
    if (g && r.win) {
      C?.trial?.(alive, n); // reads the old best
      g.floor.stars[n] = Math.max(g.floor.stars[n] || 0, r.stars); g.floor.best = Math.max(g.floor.best, n);
    }
    out.feels = globalThis.Feel?.floor(b.party, r, { n }, out.first, now) || []; // who was worn down, let down or infected by it
    const life = globalThis.Life?.floor(b, r, { n }, lost, now); if (life) { out.feels.push(...life.said); out.words = life.words; }
    for (const [c, was] of heart) c.morale = Math.max(c.morale, was - bal.loseMorale); // one bad floor cannot break a roster
    for (const [enemy, k] of Object.entries(r.kills)) M?.emit?.('kill', { enemy, n: k });
    M?.emit?.('floor', { n, win: r.win, first: out.first, stars: r.stars });
    return out;
  }

  return { floorInfo, make, step, cast, withdraw, auto, done, pays, settle };
})();
globalThis.Arena = Arena;
if (typeof module !== 'undefined') module.exports = Arena;
