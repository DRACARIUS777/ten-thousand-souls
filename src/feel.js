// Feelings and sickness: how each champion is today, why, and what it does to a floor. The numbers live in Balance.feel, the words in HeroData.FEELINGS.
// On a champion: feel {k, until, why, missed} is the mind, sick/immune (timestamps) the body, bed how much faster the infirmary heals them.
const Feel = (() => {
  const B = () => globalThis.Balance.feel, H = () => globalThis.HeroData, C = () => globalThis.Champs, M = () => globalThis.Meta, Si = () => globalThis.Sim;
  const G = () => Si().S.g, R = () => Si().rand(), MIN = 60000;
  const first = c => c.name.split(' ')[0], has = (c, t) => c.traits.includes(t), alive = id => { const p = Si().S.people[id]; return p && !p.dead; };
  const log = (c, now, text) => { c.log.unshift([now, text]); if (c.log.length > 12) c.log.pop(); };
  const started = () => G().floor.best >= B().from; // nobody has bad days before the first floors are learned

  const held = c => [c.sick ? { k: 'sick', why: '' } : null, c.feel || null].filter(Boolean); // what they feel now, sickness first
  const of = c => held(c).map(f => ({ ...f, ...H().FEELINGS[f.k] }));
  const is = (c, k) => k === 'sick' ? !!c.sick : c.feel?.k === k;
  const force = (c, stat) => held(c).reduce((m, f) => { const fx = H().FEELINGS[f.k].fx; return m * (1 + (fx.all || 0) + (fx[stat] || 0)); }, 1); // multiplies hp, atk or def

  // a stronger feeling is never pushed out by a weaker one
  function set(id, k, days, now, why = '') {
    const c = C().get(id), all = H().FEELINGS; if (!c || !started() || !all[k]) return false;
    if (c.feel && c.feel.until > now && all[c.feel.k].rank > all[k].rank) return false;
    c.feel = { k, until: now + days * B().day * MIN, why, missed: 0 }; return true;
  }

  // ---- sickness ----
  const below = c => c.kind === 'legend' && (G().floor.best < globalThis.Balance.legendFloor || ['earth', 'out'].includes(Si().S.roster[c.key]?.st)); // not living up here, or not now
  const home = (c, now) => c.busy !== 'exped' && c.busy !== 'bed' && c.busy !== 'visit' && !(c.away > now) && !below(c); // somewhere others can catch it from them, or they from others
  const beds = () => ({ all: 1 + (G().build.infirmary || 0), used: C().list(c => c.busy === 'bed').length });
  function infect(c, now, from) {
    if (c.sick || c.immune > now || c.busy === 'bed') return false;
    c.sick = now + B().sick.minutes * MIN * (0.75 + R() / 2);
    log(c, now, from ? `Caught something from ${first(from)}.` : 'Woke up sick.');
    return true;
  }
  function toBed(id, now) { // '' when it worked, otherwise why not
    const c = C().get(id), b = beds();
    if (!c || !c.sick) return 'They are not sick.';
    if (c.busy === 'bed') return 'Already in bed.';
    if (!home(c, now)) return 'They are not here just now.';
    if (C().descending(id)) return 'In the Undercroft until the descent is over.';
    if (b.used >= b.all) return 'Every bed in the infirmary is taken.';
    const g = G(); for (const p in g.staff) if (g.staff[p] === id) delete g.staff[p];
    C().leaveArena?.(id); c.busy = 'bed'; c.bed = B().sick.bed * Math.max(0.25, M()?.effect?.('woundTime') || 1);
    c.sick = now + (c.sick - now) * c.bed; g.party = g.party.filter(x => x !== id);
    return '';
  }
  function leaveBed(id, now) { // up before they are well: what is left takes its full time again
    const c = C().get(id); if (c?.busy !== 'bed') return false;
    c.busy = null; c.sick = now + Math.max(0, c.sick - now) / c.bed; return true;
  }
  function spread(party, now) { // everybody sick and not in the infirmary may pass it to one other
    const caught = [];
    for (const c of C().list(o => o.sick > now && home(o, now))) {
      if (R() >= B().sick.spread) continue;
      const near = C().list(o => o !== c && home(o, now) && !o.sick && !(o.immune > now) && party.includes(o.id) === party.includes(c.id));
      const o = near[Math.floor(R() * near.length)]; if (o && infect(o, now, c)) caught.push([o, c]);
    }
    return caught;
  }

  // ---- a new day ----
  function weights(c, now) {
    const w = {}, p = c.kind === 'soul' ? Si().S.people[c.pid] : null, low = c.morale < 45, high = c.morale >= 75;
    const add = (k, base, traits = {}) => { let v = base; for (const t of c.traits) v *= traits[t] ?? 1; if (v > 0) w[k] = v; };
    add('', 50);
    if (!c.busy && !c.sick) {
      add('eager', (high ? 15 : low ? 3 : 10) * Math.min(1, B().eager.crowd / C().list().length), // a big roster cannot all be itching for five places
         { ambitious: 2, brave: 1.6, lazy: 0.5, anxious: 0.6 });
      add('unwilling', (low ? 16 : 7) * (c.loyalty < 35 ? 2 : c.loyalty > 70 ? 0.5 : 1), { lazy: 2, anxious: 1.5, brave: 0.4, loyal: 0.4 });
    }
    if (c.morale >= 60) add('merry', 8, { cheerful: 2.5, generous: 1.3, grumpy: 0.3 });
    if ((G().floor.best + 1) % 5 === 0) add('afraid', 6, { anxious: 2.5, brave: 0.2 });
    if (p && !C().stays(c) && [p.partner, ...p.kids].some(i => i != null && alive(i) && !Si().S.people[i].away)) add('homesick', 8, { romantic: 2, ambitious: 0.6 });
    if (C().list().length > 3 && !Object.values(c.bonds).some(v => v >= 25)) add('lonely', 6, { shy: 1.5, chatty: 1.5 });
    return w;
  }
  const WHY = { eager: 'Woke up ready.', unwilling: 'Woke up wanting none of it.', merry: 'Slept well.', afraid: 'The next floor is a big one.', homesick: 'Somebody is waiting for them at home.', lonely: 'Has no real friend up here yet.' };
  function dawn(now) {
    for (const c of C().list()) {
      c.climbed = 0;
      if (!home(c, now) || c.wound > now) continue;
      if (!c.sick && R() < B().sick.chance) infect(c, now);
      if (c.feel) continue; // still busy with something that happened
      const w = Object.entries(weights(c, now)); let x = R() * w.reduce((s, [, v]) => s + v, 0);
      const k = (w.find(([, v]) => (x -= v) < 0) || w[0])[0]; if (k) set(c.id, k, 1, now, WHY[k]);
    }
  }
  function tick(now) { // once a minute of open play, and after a break; never during a fight
    const g = G();
    for (const c of C().list()) {
      if (c.sick && c.sick <= now) { c.sick = 0; c.immune = now + B().sick.immune * MIN; if (c.busy === 'bed') c.busy = null; log(c, now, 'Well again.'); }
      if (c.feel && c.feel.until <= now) c.feel = null;
    }
    globalThis.Life?.tick(now);
    if (started() && now >= (g.dawn || 0)) { g.dawn = now + B().day * MIN; dawn(now); globalThis.Life?.dawn(now); }
  }

  // ---- what happens to them ----
  function mourn(id, name, close, family, now) {
    if (family || close >= 50) set(id, 'grieving', family ? 4 : 2, now, `Lost ${name}.`);
    else if (R() < 0.15 + close / 100) set(id, 'afraid', 1, now, `Saw what happened to ${name}.`);
  }
  function witness(id, name, family, now) { if (family || R() < 0.35) set(id, 'angry', family ? 4 : 2, now, `Watched ${name} be offered.`); }

  // after a floor is settled. went: who climbed. Answers what the player should hear about, most important first
  function floor(went, r, info, first1, now) {
    if (!started()) return [];
    const names = {}, grudges = [], crew = went.map(C().get).filter(Boolean), say = (k, c) => (names[k] ||= []).push(first(c));
    for (const c of crew) {
      if (is(c, 'unwilling')) {
        if (R() < B().drag.chance) {
          for (const o of crew) C().morale(o.id, B().drag.morale);
          C().loyal(c.id, -3); say('unwilling', c);
        } else if (r.win && R() < 0.3) { c.feel = null; say('merry', c); }
      }
      if (is(c, 'merry')) for (const o of crew) if (o !== c) C().morale(o.id, B().cheer);
      if (is(c, 'eager')) c.feel.missed = 0;
      if (r.withdrew) continue;
      c.climbed = (c.climbed || 0) + 1;
      if (!r.win && R() < 0.3 * (has(c, 'anxious') ? 1.6 : has(c, 'brave') ? 0.3 : 1)) set(c.id, 'afraid', 1, now, `Lost on floor ${info.n}.`);
      else if (r.win && first1 && info.n % 5 === 0 && R() < 0.4) set(c.id, 'proud', 1, now, `Was there when floor ${info.n} fell.`);
      else if (c.climbed >= B().tired && R() < 0.5) set(c.id, 'tired', 1, now, `${c.climbed} floors today.`);
    }
    if (!r.withdrew) for (const c of C().list(o => is(o, 'eager') && !went.includes(o.id) && !C().ready(o.id, now))) {
      if (++c.feel.missed < B().eager.floors) continue;
      set(c.id, 'letdown', 2, now, `Wanted to fight and was passed over ${B().eager.floors} times.`); C().morale(c.id, B().eager.morale);
      log(c, now, 'Asked to fight. Was never picked.'); say('letdown', c);
      const text = globalThis.Life?.passed(c.id, went, now); if (text) grudges.push({ k: 'feud', text });
    }
    const caught = spread(went, now); for (const [o] of caught) say('sick', o);
    // one sentence for each thing that happened, however many it happened to
    const who = k => { const n = names[k], show = n.slice(0, 4), more = n.length - show.length; if (more) show.push(more + ' more'); return show.length > 1 ? show.slice(0, -1).join(', ') + ' and ' + show.at(-1) : show[0]; };
    const many = k => names[k].length > 1, tell = {
      sick: () => `${who('sick')} caught something${many('sick') ? '. It is going around.' : ` from ${first(caught[0][1])}.`}`,
      unwilling: () => `${who('unwilling')} did not want to be there, and it wore everybody down.`,
      letdown: () => `${who('letdown')} ${many('letdown') ? 'were' : 'was'} passed over ${B().eager.floors} floors in a row and ${many('letdown') ? 'have' : 'has'} lost heart.`,
      merry: () => `${who('merry')} ${many('merry') ? 'are' : 'is'} glad they came after all.`,
    };
    return Object.keys(tell).filter(k => names[k]).map(k => ({ k, text: tell[k]() })).concat(grudges);
  }

  // for the screens: who is missing and who needs something, right now
  function today(now) {
    const all = C().list(), sick = all.filter(c => c.sick > now && home(c, now));
    return { away: all.filter(c => (c.away > now || c.wound > now) && c.busy !== 'bed' && !sick.includes(c)).sort((a, b) => Math.max(a.away, a.wound) - Math.max(b.away, b.wound)), bed: all.filter(c => c.busy === 'bed'), visit: all.filter(c => c.busy === 'visit'),
      sick, unwilling: all.filter(c => is(c, 'unwilling') && G().party.includes(c.id) && !C().ready(c.id, now)), eager: all.filter(c => is(c, 'eager') && !G().party.includes(c.id) && !C().ready(c.id, now)) };
  }

  return { of, is, force, set, beds, infect, toBed, leaveBed, tick, mourn, witness, floor, today };
})();
globalThis.Feel = Feel;
if (typeof module !== 'undefined') module.exports = Feel;
