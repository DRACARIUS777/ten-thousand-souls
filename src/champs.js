// Champions: calling, growth, loss, gear and party. Operates on Sim.S.g; every other module is reached at call time.
const Champs = (() => {
  const H = () => globalThis.HeroData, B = () => globalThis.Balance, Si = () => globalThis.Sim, M = () => globalThis.Meta, F = () => globalThis.Feel, L = () => globalThis.Life;
  const G = () => Si().S.g;
  const HOUR = 3600000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const R = () => Si().rand();
  const pick = a => a[Math.floor(R() * a.length)];
  const person = pid => pid == null ? null : Si().S.people[pid];
  const first = name => name.split(' ')[0];

  // Meta lookups: missing module or effect is neutral (0 for additive, 1 for multipliers)
  const bonus = name => { const v = M()?.effect?.(name); return v > 0 ? v : 0; };
  const mul = name => { const v = M()?.effect?.(name); return v > 0 ? v : 1; };
  const signed = name => M()?.effect?.(name) || 0; // additive effects that laws may push below zero
  const emit = (type, data) => M()?.emit?.(type, data);
  const can = cost => M()?.can ? M().can(cost) : Object.entries(cost).every(([k, v]) => (k === 'dust' ? Si().S.dust : G().res[k]) >= v);
  function pay(cost) {
    if (!can(cost)) return false;
    if (M()?.pay) M().pay(cost); else for (const [k, v] of Object.entries(cost)) if (k === 'dust') Si().S.dust -= v; else G().res[k] -= v;
    return true;
  }
  function gain(res) { if (M()?.gain) M().gain(res); else for (const [k, v] of Object.entries(res)) G().res[k] += v; }
  function log(c, now, text) { c.log.unshift([now, text]); if (c.log.length > 12) c.log.pop(); }

  const get = id => G().champs[id] || null;
  const list = filter => { const a = G().order.map(get).filter(Boolean); return filter ? a.filter(filter) : a; };
  const cap = () => 12 + (M()?.effect ? bonus('rosterCap') : 4 * (G().build.barracks || 0));
  const beds = () => list(c => c.kind === 'soul').length; // legends live elsewhere: an old collection must not block the Call
  const partyMax = () => B().partyMax(G().floor.best);
  const rowOf = cls => H().CLASSES[cls].row;

  const nobody = p => ![p.partner, ...p.kids, ...p.parents].some(i => i != null && !person(i).dead); // no partner, no child and no parent is left
  // The rule from before 2027: unhappy on Earth, and no child to go back to. Only for people Called back then who were never asked.
  function unhappy(p) {
    const lost = i => Si().S.people[i].dead;
    if (p.kids.some(k => !lost(k))) return '';
    if (p.job < 0 && p.mood < 65) return 'work';
    if (p.partner == null && p.mood < 62) return 'alone';
    return p.mood >= 55 ? '' : Si().S.cities[p.city].fear > 25 ? 'fear' : 'low';
  }
  // Somebody with nowhere else to be: a key of HeroData.STAYS, or '' for everybody else. Settled when they are Called, whatever happens at home later
  const stays = c => c.kind !== 'soul' ? '' : c.from.stays ??= person(c.pid) ? unhappy(person(c.pid)) : '';

  // ---- making champions ----
  function syncSkills(c) { // class skill always, the ultimate at 5 stars
    const all = H().SKILLS, mine = Object.entries(all).filter(([, s]) => s.cls === c.cls);
    const add = id => { if (!c.skills.includes(id)) c.skills.push(id); };
    add(mine.find(([, s]) => s.kind === 'class')[0]);
    if (c.star >= 5) add(mine.find(([, s]) => s.kind === 'ult')[0]);
  }
  const extras = c => c.skills.filter(id => H().SKILLS[id].kind === 'any').length;
  const room = star => star < 3 ? 2 : 3; // a place is kept free for the one the third star teaches
  function lessons(c) { // what they could still learn. Nobody reaches the back row, so what only helps yourself is wasted there
    const all = H().SKILLS, back = rowOf(c.cls) === 2;
    return Object.keys(all).filter(id => all[id].kind === 'any' && (!all[id].cls || all[id].cls === c.cls) && !all[id].gear && !c.skills.includes(id) && !(back && all[id].fx.target === 'self'));
  }
  function learn(c) {
    const pool = lessons(c);
    if (!pool.length || extras(c) >= room(c.star)) return null;
    const id = pick(pool); c.skills.push(id); return id;
  }
  function weighted(w) {
    const e = Object.entries(w); let x = R() * e.reduce((s, [, v]) => s + v, 0);
    for (const [k, v] of e) if ((x -= v) < 0) return k;
    return e[0][0];
  }
  function blank(o, now) {
    const g = G(), c = { id: g.nextId++, kind: 'soul', pid: null, key: null, name: '', cls: 'blade', star: 1, pot: 1, lvl: 1, xp: 0, seed: Math.floor(R() * 1e9), traits: [], skills: [],
      morale: 70, loyalty: 50, bonds: {}, gear: { weapon: null, armor: null, charm: null }, wound: 0, away: 0, busy: null, trial: false, kills: 0, climbs: 0, joined: now,
      look: { skin: 0, hair: 0, sex: 'f' }, from: { city: 0, job: '', age: 0 }, log: [], died: null, train: { hp: 0, atk: 0, def: 0, crit: 0 }, wins: 0, taught: 0, fought: 0, knows: {}, ...o };
    syncSkills(c); if (c.star >= 3) learn(c); g.champs[c.id] = c; g.order.push(c.id); return c;
  }
  function rollStar() {
    const g = G(), odds = B().call.odds.slice(), circle = g.build.circle || 0, up = (circle >= 5) + (circle >= 10);
    odds[0] -= 0.015 * up; odds[2] += 0.01 * up; odds[3] += 0.005 * up;
    const m = mul('callOdds'), rare = (odds[2] + odds[3]) * (m - 1);
    odds[2] *= m; odds[3] *= m; odds[0] -= rare;
    g.pity.three++; g.pity.four++;
    let x = R(), star = x < odds[3] ? 4 : x < odds[3] + odds[2] ? 3 : x < odds[3] + odds[2] + odds[1] ? 2 : 1;
    if (g.pity.four >= B().call.pityFour) star = 4; else if (g.pity.three >= B().call.pityThree) star = Math.max(star, 3);
    if (star >= 3) g.pity.three = 0; if (star === 4) g.pity.four = 0;
    return star;
  }
  function enlist(p, now, minStar = 1) {
    const star = Math.max(rollStar(), minStar);
    if (star >= 3) G().pity.three = 0; if (star >= 4) G().pity.four = 0;
    const extra = +weighted(B().call.extra);
    const job = Si().JOBS[p.job]?.[0];
    const cls = job ? weighted(H().JOB_CLASS[job]) : pick(Object.keys(H().CLASSES));
    const c = blank({ pid: p.id, name: p.name, cls, star, pot: Math.min(7, star + extra), traits: p.traits.slice(), morale: 60 + Math.floor(R() * 21), loyalty: 40 + Math.floor(R() * 21),
      look: { skin: p.skin, hair: p.look, sex: p.sex }, from: { city: p.city, job: Si().jobName(p), age: Math.floor(Si().age(p)), stays: nobody(p) ? 'nowhere' : '' } }, now);
    log(c, now, 'Called to the Stair from ' + Si().CITIES[p.city].name + '.');
    Si().leave(p.id); L()?.arrive(c, p, now);
    G().calls++;
    return { id: c.id, star, isNew: true };
  }
  function caller() { // whom the Call finds. It passes over most of those who have nobody, but never over a child of the fallen
    for (;;) { const c = Si().candidates(), p = typeof c === 'number' ? person(c) : c; if (!p || !nobody(p) || p.parents.some(i => G().dead.some(d => d.pid === i)) || R() >= B().call.passes) return p; }
  }
  function call(n, now) {
    const price = B().call, faith = Math.round((n === 10 ? price.ten : price.one * n) * (1 - clamp(signed('callDiscount'), -0.5, 0.5)));
    if (n < 1 || beds() + n > cap() || !can({ faith })) return null;
    const got = [];
    for (let i = 0; i < n; i++) {
      const p = L()?.heir() || caller();
      if (!p) break;
      got.push(enlist(p, now));
    }
    if (!got.length) return null;
    pay({ faith: Math.round(faith * got.length / n) });
    emit('call', { ids: got.map(r => r.id) });
    return got;
  }
  function familyFirst() { // someone with a partner and children waiting for them, if one turns up
    let best = null, top = -1;
    for (let i = 0; i < 400 && top < 2; i++) {
      const c = Si().candidates(), p = typeof c === 'number' ? person(c) : c; if (!p) break;
      const score = (p.partner != null && !person(p.partner).away) + p.kids.some(k => !person(k).dead && !person(k).away);
      if (score > top) { best = p; top = score; }
    }
    return best;
  }
  // scripted calls: free, never refused for a full roster
  function callFree(n, now, { minStar = 1, family = false } = {}) {
    const got = [];
    for (let i = 0; i < n; i++) {
      const p = family ? familyFirst() : caller();
      if (!p) break;
      got.push(enlist(p, now, minStar));
    }
    if (got.length) emit('call', { ids: got.map(r => r.id) });
    return got;
  }
  function callNamed(pid, now) {
    const p = person(pid);
    if (!p || p.dead || p.away || Si().age(p) < 18 || beds() >= cap() || !pay({ sigil: 1 })) return null;
    const got = [enlist(p, now)];
    emit('call', { ids: [got[0].id] });
    return got;
  }
  function addLegend(key, now) { // ignores the roster cap: a pulled legend is never turned away
    const ch = Si().CHAR[key]; if (!ch || !Si().S.roster[key]) return null;
    const had = list(c => c.key === key)[0]; if (had) return had.id;
    const a = pick(Object.keys(H().TRAITS)); let b = pick(Object.keys(H().TRAITS)); while (b === a) b = pick(Object.keys(H().TRAITS));
    const c = blank({ kind: 'legend', key, name: ch.name, cls: H().LEGEND_CLASS[key] || 'blade', star: 3 + ch.rar, pot: 7, traits: [a, b], morale: 80, loyalty: 60,
      from: { city: Si().S.roster[key].city || 0, job: '', age: 0 } }, now);
    log(c, now, 'Answered the call.');
    return c.id;
  }

  const syncLegends = now => Object.keys(Si().S.roster || {}).filter(key => !list(c => c.key === key).length).map(key => addLegend(key, now)).filter(id => id != null);

  // ---- what fighting teaches ----
  const adept = c => Object.keys(H().ADEPT)[Math.floor(c.seed / 997) % 15] || null; // from the seed, so it is born with them and old saves have it
  const gift = c => c.kind === 'soul' ? Object.keys(H().GIFTS)[Math.floor(c.seed / 100003) % 16 - 10] || null : null; // good in a fight from birth; the seed again
  // battle experience. Levels can be bought, this cannot. A save from before it existed counts as usual for the level
  const fought = c => c.fought ??= Math.max(B().exp.need(c.lvl), (c.climbs || 0) / 2);
  const rank = c => B().exp.ranks.filter(n => fought(c) >= n).length;
  const green = c => { const E = B().exp, need = E.need(c.lvl); return E.green * Math.max(0, need - fought(c)) / (need + E.soft); }; // share they fight below their level
  const known = (c, enemy) => Math.min(B().exp.known.most, B().exp.known.per * (c.knows?.[enemy] || 0));
  const settled = c => G().floor.best >= B().train.stayFloor && !!stays(c); // nowhere else to be, and something up here to stay for
  const limit = (c, k, lvl = c.lvl) => B().train[k] * lvl * (adept(c) === k ? B().train.adept : 1) * (settled(c) ? B().train.stay : 1);
  const typical = (k, lvl) => B().train[k] * (lvl - 1) * B().train.typical;
  const trained = c => c.train ||= { hp: typical('hp', c.lvl), atk: typical('atk', c.lvl), def: typical('def', c.lvl), crit: typical('crit', c.lvl) }; // called before training existed
  // wins still to go before a fight teaches a skill; null when there is nothing more to learn that way
  function nextSkill(c) {
    const t = c.taught || 0, all = B().train.skills;
    if (t >= all.length || extras(c) >= room(c.star)) return null;
    return Math.max(1, Math.ceil(all[t] * (adept(c) === 'skill' ? 0.5 : 1)) - (c.wins || 0));
  }
  // after a floor. did: how much of each stat they used, 1 being an equal share of the party's; k: what the fight was worth
  function practise(id, did, k, floor, won, now, met = []) { // met: the kinds of enemy they saw
    const c = get(id); if (!c) return null;
    const T = B().train, t = trained(c), up = {}, hard = Math.min(1, (8 + floor) / c.lvl); // an easy floor has little to teach
    for (const s in t) {
      const d = Math.min(limit(c, s) - t[s], T[s] * T.gain * Math.min(2, did[s] || 0) * k * hard * (adept(c) === s ? T.fast : 1));
      if (d > 0) { t[s] += d; up[s] = d; }
    }
    const E = B().exp, was = rank(c);
    const usual = B().target(floor).lvl; // a floor can only teach so much, or floor 1 would make up for any level bought later
    c.fought = Math.max(fought(c), Math.min(E.ranks[0] + E.most * E.need(usual), fought(c) + (won ? 1 : E.lost) * Math.min(1, usual / c.lvl) ** E.ease));
    for (const e of met) (c.knows ||= {})[e] = (c.knows[e] || 0) + (globalThis.TowerData?.BOSSES[e] ? E.known.boss : 1);
    const risen = rank(c) > was ? H().RANKS[rank(c)][0] : null; if (risen) log(c, now, `${risen}, after floor ${floor}.`);
    let skill = null;
    if (won && floor >= G().floor.best - T.near) {
      const due = nextSkill(c) === 1;
      c.wins = (c.wins || 0) + 1;
      if (due && (skill = learn(c))) { c.taught = (c.taught || 0) + 1; log(c, now, 'Learned ' + H().SKILLS[skill].name + ' on floor ' + floor + '.'); }
    }
    return { up, skill, risen };
  }

  // some practise in the yard by themselves: the ambitious and the brave, and everybody with nowhere else to be. The lazy do not
  const drives = c => c.kind === 'soul' && !c.traits.includes('lazy') && (c.traits.includes('ambitious') || c.traits.includes('brave')) || !!stays(c);
  const alone = (c, k) => settled(c) ? limit(c, k) : typical(k, c.lvl) * (adept(c) === k ? B().train.adept : 1); // the rest has to be fought for
  const drill = (c, share = 0.5) => Math.min(B().exp.ranks[2] - 1, B().exp.need(c.lvl) * (settled(c) ? 1 : share)); // how much of the experience practice can give; never a Veteran
  const xpTo = (c, lvl) => { let n = -c.xp; for (let l = c.lvl; l < lvl; l++) n += xpNeed(l); return n; };
  const goal = c => Math.min(B().cap(c.star), B().target(G().floor.best).lvl);
  const training = c => drives(c) && (c.lvl < goal(c) || Object.keys(trained(c)).some(k => trained(c)[k] < alone(c, k) - 1e-9) || fought(c) < drill(c) - 1e-9); // is there anything left to do alone?
  function trainAlone(id, minutes) { // real minutes of free time; answers whether they went
    const c = get(id); if (!c || !(minutes > 0) || !training(c)) return false;
    const T = B().train, t = trained(c);
    if (c.lvl < goal(c)) giveXp(id, Math.min(T.aloneXp * minutes, Math.ceil(xpTo(c, goal(c)) / xpMul(c))));
    for (const k in t) t[k] = Math.max(t[k], Math.min(alone(c, k), t[k] + T[k] * T.alone * minutes * (settled(c) ? T.stayPace : 1) * (adept(c) === k ? T.fast : 1)));
    const was = rank(c); c.fought = Math.max(fought(c), Math.min(drill(c), fought(c) + B().exp.alone * minutes * (settled(c) ? T.stayPace : 1)));
    if (rank(c) > was) log(c, G().seen, `${H().RANKS[rank(c)][0]}, after practising alone.`);
    return true;
  }

  // ---- the arena: one lesson at a time for whoever is sent there. busy 'arena'; `lesson` what they learn, or `spar` whose partner they are ----
  const tied = c => c.busy === 'exped' ? 'Away on an errand.' : c.busy === 'bed' ? 'In the infirmary until they are well.' : c.busy === 'visit' ? 'At home for a while.' : descending(c.id) ? 'In the Undercroft until the descent is over.' : ''; // why nobody can give them anything to do here
  const pupils = () => list(c => c.busy === 'arena' && c.spar == null), partner = id => list(c => c.busy === 'arena' && c.spar === id)[0] || null;
  const places = () => bonus('arena');
  const noArena = c => !c ? 'Nobody there.' : tied(c) || (c.kind === 'legend' && G().floor.best < B().legendFloor ? `Legends wait until floor ${B().legendFloor} is cleared.` : c.kind === 'legend' && ['earth', 'out'].includes(Si().S.roster[c.key]?.st) ? 'On Earth just now.' : '');
  function lesson(c, k = c.lesson) { // how far they are, how far the arena can take them, how much a minute gives, and the enemies a partner can still tell them about
    const T = B().train, E = B().exp, sense = k === 'sense', mate = sense ? partner(c.id) : null, pace = T.arena.pace * (settled(c) ? T.stayPace : 1);
    const have = sense ? fought(c) : trained(c)[k], most = sense ? drill(c, mate ? T.arena.spar : T.arena.sense) : alone(c, k);
    const told = e => T.arena.knows * Math.min(mate.knows[e], E.known.most / E.known.per), tells = Object.keys(mate?.knows || {}).filter(e => (c.knows?.[e] || 0) < told(e) - 1e-9);
    return { have, most, rate: pace * (sense ? E.alone : T[k] * T.alone * (adept(c) === k ? T.fast : 1)), tells, told, done: have >= most - 1e-9 && !tells.length };
  }
  function nextLesson(c) { // what they lack most
    if (green(c) >= 0.1 && !lesson(c, 'sense').done) return 'sense';
    const gap = k => { const l = lesson(c, k); return l.done ? 0 : 1 - l.have / l.most; };
    return Object.keys(H().LESSONS).reduce((a, b) => gap(b) > gap(a) ? b : a);
  }
  function occupy(c) { const g = G(); for (const k in g.staff) if (g.staff[k] === c.id) delete g.staff[k]; g.party = g.party.filter(x => x !== c.id); leaveArena(c.id); c.busy = 'arena'; }
  function enterArena(id, k) { // '' when it worked. Also changes the lesson of somebody who is inside
    const c = get(id), no = noArena(c); if (no) return no;
    if (!H().LESSONS[k ??= nextLesson(c)]) return 'Nobody teaches that.';
    if (!pupils().includes(c)) { if (pupils().length >= places()) return 'Every place in the arena is taken.'; occupy(c); }
    c.lesson = k; if (k !== 'sense' && partner(id)) leaveArena(partner(id).id);
    return '';
  }
  function spar(id, mate) { // a Veteran teaches battle sense, and takes no place of their own
    const c = get(id), m = get(mate), no = noArena(m); if (no) return no;
    if (!pupils().includes(c) || c.lesson !== 'sense' || m === c) return 'Only for battle sense.';
    if (rank(m) < 3) return 'Only a Veteran can teach this.';
    if (partner(id)) leaveArena(partner(id).id);
    occupy(m); m.spar = id; return '';
  }
  function leaveArena(id) { // at any time; nothing is lost. A partner has nobody left to teach and is free too
    const c = get(id); if (c?.busy !== 'arena') return false;
    const m = c.spar == null && partner(id); c.busy = c.spar = c.lesson = null; if (m) leaveArena(m.id);
    return true;
  }
  function trainArena(id, minutes) { // real minutes; answers whether they learned anything
    const c = get(id); if (!c || !(minutes > 0) || c.busy !== 'arena' || c.spar != null) return false;
    const l = lesson(c), t = trained(c), k = c.lesson, d = l.rate * minutes; if (l.done) return false;
    if (k !== 'sense') { t[k] = Math.max(t[k], Math.min(l.most, t[k] + d)); return true; }
    const was = rank(c); c.fought = Math.max(l.have, Math.min(l.most, l.have + d));
    for (const e of l.tells) (c.knows ||= {})[e] = Math.min(l.told(e), (c.knows[e] || 0) + d);
    if (rank(c) > was) log(c, G().seen, `${H().RANKS[rank(c)][0]}, after training in the arena.`);
    return true;
  }

  // ---- numbers ----
  function gearStats(it) { // everything a piece gives, as a fight counts it
    const D = H(), out = {}; if (!it) return out;
    const scale = (1 + B().gear.perRarity * it.rar) * (1 + B().gear.perLevel * it.lvl), add = (k, v) => { out[k] = (out[k] || 0) + v; };
    for (const [k, v] of Object.entries(D.GEAR[it.slot].find(x => x.id === it.base)?.stats || {})) add(k, v > 0 ? v * scale : v);
    for (const a of it.affix) add(a.k, a.v);
    const u = it.unique && D.UNIQUES[it.unique]; if (u?.fx.type === 'passive') add(u.fx.stat, u.fx.v);
    return out;
  }
  function stats(id, peak) { // peak: at the top of their potential, fully trained, on their own, with no gear, friends or mood
    const c = get(id); if (!c) return null;
    const g = G(), D = H(), cl = D.CLASSES[c.cls], lvl = peak ? B().cap(c.pot) : c.lvl, base = B().champ(lvl, peak ? c.pot : c.star);
    const got = k => (peak ? limit(c, k, lvl) : trained(c)[k]) / 100, tr = k => (1 + got(k)) / (1 + typical(k, lvl) / 100);
    const pct = { hp: 0, atk: 0, def: 0, spd: 0, haste: 0 }, flat = { crit: 0, critDmg: 0 };
    const add = (k, v) => { if (k in pct) pct[k] += v; else if (k in flat) flat[k] += v; };
    if (!peak) for (const slot in c.gear) for (const [k, v] of Object.entries(gearStats(g.gear[c.gear[slot]]))) add(k, v);
    const inParty = !peak && g.party.includes(c.id), mates = inParty ? g.party.filter(x => x !== c.id && get(x)) : [];
    const bonds = mates.map(x => Math.max(0, c.bonds[x] || 0)), p = person(c.pid);
    const met = { bonded: bonds.some(v => v >= 50), back: (g.formation[c.id] ?? rowOf(c.cls)) === 2, partner: p?.partner != null };
    for (const t of c.traits) {
      const tr = D.TRAITS[t];
      if (tr && (!tr.when || met[tr.when])) for (const k in tr.stats) add(k, tr.stats[k]);
    }
    if (gift(c)) { const own = D.GIFTS[gift(c)][2]; for (const k in own) add(k, own[k]); }
    const close = Math.min(0.12, bonds.reduce((s, v) => s + v / 100 * 0.04, 0));
    pct.atk += close; pct.def += close;
    if (peak) ; else if (c.morale >= 75) pct.atk += 0.05; else if (c.morale < 25) { pct.atk -= 0.15; pct.def -= 0.1; }
    const able = peak ? 1 : 1 - green(c), today = k => (peak ? 1 : able * (F()?.force(c, k) ?? 1) * (L()?.force(c, k) ?? 1)); // sick, eager, grieving... and what stays with them
    const s = {
      hp: Math.round(base.hp * cl.hp * tr('hp') * (1 + pct.hp) * mul('hpMul') * today('hp')),
      atk: base.atk * cl.atk * tr('atk') * (1 + pct.atk) * mul('atkMul') * today('atk'),
      def: base.def * cl.def * tr('def') * (1 + pct.def) * mul('defMul') * today('def'),
      spd: base.spd * cl.spd * (1 + pct.spd) * (peak ? 1 : L()?.force(c, 'spd') ?? 1),
      crit: clamp(base.crit + got('crit') + flat.crit + signed('critAdd'), 0, 0.75), critDmg: base.critDmg + flat.critDmg,
      range: cl.range, haste: cl.haste * (1 + pct.haste) * (peak ? 1 : L()?.force(c, 'haste') ?? 1),
    };
    s.power = Math.round(B().power(s) * (1 + B().skillPower * (peak ? room(c.pot) : extras(c))) * (peak ? 1 : 1 + B().exp.power * rank(c)));
    return s;
  }
  const power = id => stats(id)?.power || 0, ceiling = id => stats(id, true)?.power || 0;
  const partyPower = () => G().party.reduce((s, id) => s + power(id), 0);

  // ---- growth ----
  const xpNeed = lvl => B().xpNeed(lvl);
  const xpMul = c => c.traits.reduce((m, t) => m * (H().TRAITS[t]?.xp || 1), mul('xpMul'));
  function giveXp(id, n) {
    const c = get(id); if (!c || !(n > 0)) return 0;
    const top = B().cap(c.star), from = c.lvl;
    c.xp += Math.round(n * xpMul(c));
    while (c.lvl < top && c.xp >= xpNeed(c.lvl)) { c.xp -= xpNeed(c.lvl); c.lvl++; }
    if (c.lvl >= top) c.xp = 0;
    if (c.lvl > from) emit('levelup', { id, lvl: c.lvl });
    return c.lvl - from;
  }
  function feed(id, essence) { // never takes more essence than the level cap can use
    const c = get(id); if (!c || c.lvl >= B().cap(c.star)) return { spent: 0, levels: 0 };
    const need = xpTo(c, B().cap(c.star));
    const spent = Math.min(Math.floor(essence), Math.ceil(need / xpMul(c) / B().essenceXp));
    if (spent <= 0 || !pay({ essence: spent })) return { spent: 0, levels: 0 };
    return { spent, levels: giveXp(id, spent * B().essenceXp) };
  }
  const promoteCost = id => B().promote(get(id).star);
  function canPromote(id) {
    const c = get(id);
    if (!c) return 'Nobody there.';
    if (c.star >= 7) return 'Already at seven stars.';
    if (c.lvl < B().cap(c.star)) return 'Reach level ' + B().cap(c.star) + ' first.';
    if (c.pot <= c.star) return 'This is as far as they go, unless a Named Trial says otherwise.';
    return can(promoteCost(id)) ? '' : 'Not enough essence or faith.';
  }
  function promote(id) {
    if (canPromote(id) || !pay(promoteCost(id))) return false;
    const c = get(id); c.star++; syncSkills(c); if (c.star === 3) learn(c); loyal(id, 8); morale(id, 10);
    emit('promote', { id, star: c.star });
    return true;
  }
  function trial(ids, floor) { // call after a won floor: a floor within 2 of the best raises each climber's potential, once
    if (floor < G().floor.best - 2) return [];
    return ids.filter(id => { const c = get(id); if (!c || c.trial || c.kind === 'legend') return false; c.trial = true; c.pot = Math.min(7, c.pot + 1); return true; });
  }

  // ---- hearts ----
  function morale(id, d) {
    const c = get(id); if (!c) return;
    if (d > 0) d *= mul('moraleRest');
    for (const t of c.traits) d *= (d < 0 ? H().TRAITS[t]?.moraleLoss : H().TRAITS[t]?.moraleGain) || 1;
    c.morale = clamp(c.morale + d, 0, 100);
  }
  function loyal(id, d) { const c = get(id); if (c) c.loyalty = clamp(c.loyalty + (d > 0 ? d * mul('loyaltyGain') : d), 0, 100); }
  function bond(a, b, d) {
    const x = get(a), y = get(b); if (!x || !y || a === b) return;
    if (d > 0) d *= mul('bondGain');
    if (d > 0) for (const c of [x, y]) for (const t of c.traits) d *= H().TRAITS[t]?.bond || 1;
    const was = x.bonds[b] || 0, is = clamp(was + d, Math.min(0, was), 100); // below zero only by a feud (life.js)
    x.bonds[b] = y.bonds[a] = is;
    if (was < 50 && is >= 50) emit('bond', { a, b });
  }

  // ---- leaving ----
  function kinOf(c) { // ids of roster champions who are family of c; read before Sim changes the family
    const p = person(c.pid); if (!p) return [];
    const fam = new Set([p.partner, ...p.kids, ...p.parents]);
    return list(o => o.id !== c.id && o.pid != null && fam.has(o.pid)).map(o => o.id);
  }
  function remove(c) {
    const g = G();
    for (const slot in c.gear) unequip(c.id, slot);
    leaveArena(c.id); delete g.champs[c.id]; delete g.formation[c.id];
    for (const k in g.staff) if (g.staff[k] === c.id) delete g.staff[k];
    g.order = g.order.filter(x => x !== c.id); g.party = g.party.filter(x => x !== c.id);
    for (const o of list()) delete o.bonds[c.id];
  }
  function bury(c, floor, how, now) {
    c.died = { now, floor, how }; const arms = c.gear.weapon; // for a child who may come for it
    const { id, kind, pid, name, cls, star, lvl, kills, climbs, joined, look, from, traits, seed, died } = c;
    G().dead.push({ id, kind, pid, name, cls, star, lvl, kills, climbs, joined, look, from, traits, seed, died, arms, log: c.log.slice(0, 5) });
    remove(c);
    Si().fallen(pid, how);
  }
  // tried: the player spent something trying to save them, which the others saw
  function kill(id, floor, how, now, tried) {
    const c = get(id); if (!c) return null;
    if (c.kind === 'legend') { if (descending(id)) { const r = G().under.run; r.party = r.party.filter(x => x !== id); } c.away = now + B().legendAwayHours * HOUR; // no more in the descent than somebody who died
      G().party = G().party.filter(x => x !== id); return null; }
    const kin = kinOf(c), bonds = { ...c.bonds };
    bury(c, floor, how || 'the Stair', now);
    for (const o of list()) {
      const close = Math.max(0, bonds[o.id] || 0), family = kin.includes(o.id);
      morale(o.id, -(6 + close * 0.25 + (family ? 30 : 0)));
      loyal(o.id, -(3 + close * 0.08 + (family ? 15 : 0)) * (tried ? 0.3 : 1));
      F()?.mourn(o.id, first(c.name), close, family, now);
      if (family || close >= 50) log(o, now, 'Lost ' + c.name + ' on floor ' + floor + '.');
    }
    gain({ echo: Math.round((c.star + c.lvl / 10) * mul('echoGain')) }); // everything else they had is gone
    emit('death', { id, pid: c.pid, name: c.name, floor });
    return G().dead[G().dead.length - 1];
  }
  const usable = c => c && !c.busy && !descending(c.id);
  function offer(targetId, foodIds, now) {
    const t = get(targetId), food = [...new Set(foodIds)].map(get).filter(c => usable(c) && c.kind === 'soul' && c.id !== targetId);
    if (!t || !food.length) return { xp: 0, skill: null };
    let xp = 0, skill = null;
    for (const c of food) {
      let spent = c.xp; for (let l = 1; l < c.lvl; l++) spent += xpNeed(l);
      xp += Math.round(120 * c.star * c.star + spent * 0.6);
      if (!skill && R() < 0.12 * c.star) skill = learn(t);
      const kin = kinOf(c);
      bury(c, G().floor.best, 'an offering', now);
      for (const o of list()) {
        const family = kin.includes(o.id);
        morale(o.id, family ? -35 : -8);
        loyal(o.id, family ? -35 : -7);
        F()?.witness(o.id, first(c.name), family, now);
        log(o, now, 'Watched ' + c.name + ' be offered' + (family ? '. Will not forget it.' : '.'));
      }
    }
    giveXp(targetId, xp);
    M()?.align?.(-4 * food.length);
    emit('offer', { id: targetId, n: food.length, pids: food.map(c => c.pid) });
    return { xp, skill };
  }
  const homes = now => { const g = G(), day = M()?.dayKey?.(now) || ''; return g.homes?.day === day ? g.homes : g.homes = { day, n: 0 }; }; // who went home today
  const homesLeft = now => Math.max(0, B().homeDay - homes(now).n); // how many more count for Grace and loyalty
  const canLeave = c => !!c && c.kind === 'soul' && c.busy !== 'exped' && !descending(c.id); // a post is simply left empty
  const spare = c => canLeave(c) && c.busy !== 'visit' && !G().party.includes(c.id); // may go in a group; whoever is marked `keep` is shown, but never sent
  function sendHome(ids, now) { // together: one letter, and thanks for the first few of a day only, or calling and sending home would buy a good name
    const all = [...new Set(ids)].map(get).filter(canLeave), forced = all.filter(c => stays(c)), glad = all.filter(c => !stays(c)), thanks = Math.min(glad.length, homesLeft(now));
    for (const c of all) remove(c);
    for (const c of all) Si().comeHome(c.pid, forced.includes(c));
    homes(now).n += glad.length;
    M()?.align?.(3 * thanks - 3 * forced.length); // sent back to a life they had left: nobody up here admires that
    for (const o of list()) { if (thanks) loyal(o.id, 2 * thanks); if (forced.length) loyal(o.id, -2 * forced.length); }
    const writes = c => { const p = person(c.pid); return !!p && [p.partner, ...p.kids, ...p.parents].some(i => i != null && !person(i).dead && !person(i).away); };
    for (const l of [glad, forced]) if (l.length) { const c = l.find(writes) || l[0]; emit('release', { id: c.id, pid: c.pid, name: c.name, at: now, unwilling: l === forced, n: l.length }); }
    return all.length;
  }
  const release = (id, now) => sendHome([id], now) > 0, releaseAll = (ids, now) => sendHome(ids.filter(id => spare(get(id)) && !get(id).keep), now);
  function wound(id, ms, now) { const c = get(id); if (c) c.wound = Math.max(c.wound, now + ms * mul('woundTime')); }

  // ---- gear ----
  function makeGear(slot, rar, floor, unique) {
    const g = G(), D = H();
    let u = unique === true ? pick(Object.keys(D.UNIQUES).filter(k => D.UNIQUES[k].slot === slot)) : unique || null;
    if (u) { slot = D.UNIQUES[u].slot; rar = Math.max(rar, 3); }
    const base = u ? D.GEAR[slot].find(b => b.id === D.UNIQUES[u].base) : pick(D.GEAR[slot]);
    const keys = Object.keys(D.AFFIX), affix = [], deep = 1 + Math.min(floor || 1, 100) / 100;
    for (let i = clamp(rar, 1, 4); i > 0; i--) {
      const k = keys.splice(Math.floor(R() * keys.length), 1)[0], a = D.AFFIX[k];
      affix.push({ k, v: Math.round((a.min + R() * (a.max - a.min)) * deep * 1000) / 1000 });
    }
    const id = g.nextGear++;
    g.gear[id] = { id, slot, base: base.id, name: u ? D.UNIQUES[u].name : D.gearName(R, base.name, rar), rar, lvl: 0, affix, unique: u, who: null, lock: false };
    emit('gear', { gid: id, rar });
    return id;
  }
  function unequip(id, slot) {
    const c = get(id), it = c && G().gear[c.gear[slot]]; if (!it) return false;
    it.who = null; c.gear[slot] = null; return true;
  }
  function equip(id, gid) {
    const c = get(id), it = G().gear[gid]; if (!c || !it) return false;
    if (it.who != null) unequip(it.who, it.slot);
    unequip(id, it.slot);
    c.gear[it.slot] = it.id; it.who = c.id; return true;
  }
  function upgradeGear(gid) {
    const it = G().gear[gid]; if (!it) return { ok: false, cost: null };
    const top = M()?.effect ? Math.min(H().GEAR.maxLevel, bonus('forgeMax')) : H().GEAR.maxLevel; // 0: no forge built
    if (it.lvl >= top) return { ok: false, cost: null };
    const cost = H().GEAR.cost(it.lvl, it.rar), ok = pay(cost);
    if (ok) { it.lvl++; emit('forge', { gid }); }
    return { ok, cost };
  }
  function salvage(gids) { // worn and locked pieces are skipped; returns the ore gained
    let ore = 0;
    for (const gid of new Set(gids)) {
      const it = G().gear[gid]; if (!it || it.who != null || it.lock) continue;
      ore += H().GEAR.salvage(it.rar, it.lvl); delete G().gear[gid];
    }
    if (ore) gain({ ore });
    return ore;
  }

  // ---- party ----
  function setParty(ids) {
    const g = G(), out = [];
    for (const id of new Set(ids)) {
      const c = get(id); if (!c || out.length >= partyMax() || (c.kind === 'legend' && g.floor.best < B().legendFloor)) continue;
      // a legend cannot be in two places; one that is mid-fight on Earth stays there
      if (c.kind === 'legend' && Si().S.roster[c.key]?.st === 'earth' && !Si().recall(c.key)) continue;
      out.push(id); g.formation[id] ??= rowOf(c.cls);
    }
    g.party = out;
    return out;
  }
  const descending = id => { const r = G().under?.run; return !!r && !r.over && r.party.includes(id); }; // down in the Undercroft: they may still climb the Stair, but not work, travel or lie in bed
  function ready(id, now) {
    const c = get(id);
    if (!c) return 'Gone.';
    if (c.busy === 'post') return `Works as the ${M().postHeld(id)?.name.toLowerCase()}.`;
    if (c.busy === 'bed') return 'In the infirmary, sick for ' + Math.max(1, Math.ceil((c.sick - now) / 60000)) + ' more min.';
    if (c.busy === 'visit') return 'At home for ' + Math.max(1, Math.ceil((c.back - now) / 60000)) + ' more min.';
    if (c.busy === 'arena') return c.spar != null ? 'Sparring in the arena.' : 'Training in the arena.';
    if (c.busy) return 'Away on an expedition.';
    if (c.wound > now) return 'Wounded for ' + Math.ceil((c.wound - now) / 60000) + ' more min.';
    if (c.away > now) return 'Recovering for ' + Math.ceil((c.away - now) / 60000) + ' more min.';
    if (c.kind === 'legend' && G().floor.best < B().legendFloor) return 'Legends wait until floor ' + B().legendFloor + ' is cleared.';
    if (c.kind === 'legend' && Si().S.roster[c.key]?.st === 'out') return 'Still recovering on Earth.';
    if (c.kind === 'legend' && Si().S.roster[c.key]?.battle) return 'Fighting on Earth just now.'; // setParty would drop them and leave the place empty
    if (c.morale < 25 && c.loyalty < 70) return 'Refuses to go. Morale is too low.';
    return '';
  }
  // where somebody is right now. at: the Sanctum building they are found in, or 'gate' (the foot of the Stair), or '' when they are not there at all
  function where(c, now = G().seen) {
    const built = k => G().build[k] > 0, at = (k, text) => ({ at: k, text });
    const until = t => { const m = Math.max(1, Math.ceil((t - now) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
    if (c.busy === 'exped') { const e = G().exped.find(x => x.champs.includes(c.id)), k = e && globalThis.MetaData?.EXPEDS.find(x => x.id === e.kind); return { at: '', text: `On an errand${k ? ': ' + k.name : ''}${!e ? '' : e.end > now ? `, back in ${until(e.end)}` : ', back and waiting to be collected'}` }; }
    if (c.busy === 'visit') return { at: '', text: `Visiting home, back in ${until(c.back)}` };
    if (descending(c.id)) return { at: '', text: 'In the Undercroft' };
    if (c.busy === 'post') { const p = M().postHeld(c.id); return at(p.at, `Working as the ${p.name.toLowerCase()}`); }
    if (c.busy === 'bed') return at('infirmary', `Sick in bed, ${until(c.sick)} to go`);
    if (c.wound > now) return at('infirmary', `Healing a wound, ${until(c.wound)} to go`);
    if (c.away > now) return at('infirmary', `Recovering, ${until(c.away)} to go`);
    if (c.kind === 'legend' && ['earth', 'out'].includes(Si().S.roster[c.key]?.st)) return { at: '', text: 'On Earth' };
    if (c.busy === 'arena') return at('yard', c.spar != null ? `Sparring with ${first(get(c.spar).name)} in the arena` : `In the arena: ${H().LESSONS[c.lesson][0].toLowerCase()}`);
    if (G().party.includes(c.id)) return at('gate', 'With the party, at the foot of the Stair');
    if (c.morale < 45 && built('tavern')) return at('tavern', 'Being cheered up');
    if (training(c)) return at('yard', 'Practising in the yard');
    const spots = [['yard', 'Keeping in practice'], ['houses', 'Resting at home'], ['kitchen', 'Having something to eat'], ['yard', 'Hitting a straw dummy'], ['library', 'Reading'], ['houses', 'Asleep'], ['tavern', 'Having a drink'], ['barracks', 'Playing cards on a bunk']].filter(s => built(s[0]));
    return at(...spots[(c.id * 7 + Math.floor(now / 600000)) % spots.length]); // somewhere else every ten minutes
  }
  function bestParty(now = G().seen) { // only says who would go; the floor page asks it too
    const max = partyMax(), out = [], worth = c => power(c.id) * (F()?.is(c, 'unwilling') || F()?.is(c, 'sick') ? 0.85 : 1); // left at home unless clearly the better choice
    const pool = list(c => !ready(c.id, now)).sort((a, b) => worth(b) - worth(a));
    const take = test => { // the best that fits; a feud with somebody already picked weighs against them
      let c = null, top = -1; for (const o of pool) if (!out.includes(o.id) && test(o)) { const w = worth(o) * (out.includes(L()?.rival(o.id)?.id) ? 0.85 : 1); if (w > top) [c, top] = [o, w]; }
      if (c && out.length < max) out.push(c.id);
    };
    take(c => c.cls === 'warden'); if (!out.length) take(c => rowOf(c.cls) === 0);
    const picked = out.length; take(c => c.cls === 'mender' && !F()?.is(c, 'sick') && !F()?.is(c, 'unwilling')); // a well and willing mender first, however strong the other one is
    if (out.length === picked) take(c => c.cls === 'mender');
    take(c => rowOf(c.cls) === 2 && c.cls !== 'mender');
    take(c => rowOf(c.cls) < 2 && c.cls !== 'warden');
    while (out.length < Math.min(max, pool.length)) { const n = out.length; take(c => c.cls !== 'mender'); if (out.length === n) take(() => true); if (out.length === n) break; }
    return out;
  }
  function autoParty(now) {
    const out = bestParty(now); for (const id of out) G().formation[id] = rowOf(get(id).cls);
    return setParty(out);
  }
  function fighter(id) {
    const c = get(id); if (!c) return null;
    const skills = c.skills.slice();
    for (const slot in c.gear) { const u = G().gear[c.gear[slot]]?.unique; if (u && H().SKILLS['u_' + u]) skills.push('u_' + u); }
    return { id: c.id, name: c.name, cls: c.cls, legend: c.key, look: c.look, star: c.star, lvl: c.lvl, stats: stats(id), skills, traits: c.traits.slice(),
      row: G().formation[id] ?? rowOf(c.cls), morale: c.morale, loyalty: c.loyalty, bonds: { ...c.bonds }, fears: L()?.fears(c), faced: L()?.faced(c), rank: rank(c), knows: { ...c.knows } };
  }

  // ---- talk ----
  function line(id, moment, who) { // who: the one it is about, when the roster cannot tell (they fell in the fight going on)
    const c = get(id) || G().dead.find(d => d.id === id), set = c && H().LINES[moment];
    if (!set) return '';
    const p = person(c.pid), name = q => first(Si().S.people[q].name);
    const kids = p ? p.kids.filter(k => !Si().S.people[k].dead) : [];
    const mates = G().party.filter(x => x !== c.id).map(get).filter(Boolean);
    const lost = moment === 'allydeath' || moment === 'offerwitness' ? G().dead.filter(d => d.id !== c.id).pop() : null;
    const ally = get(who) || lost || mates.sort((a, b) => (c.bonds?.[b.id] || 0) - (c.bonds?.[a.id] || 0))[0];
    const job = c.from.job && c.from.job !== 'Looking for work' ? c.from.job.toLowerCase() : '';
    const fill = {
      kid: kids.length ? name(pick(kids)) : '', spouse: p?.partner != null ? name(p.partner) : '',
      home: c.kind === 'soul' ? Si().CITIES[c.from.city].name : '', job, ally: ally ? first(ally.name) : '',
    };
    const pool = [...set.any];
    const weigh = lines => { if (lines) pool.push(...lines, ...lines); }; // personal lines come up twice as often
    for (const t of c.traits) weigh(set[t]);
    if (c.loyalty < 35) weigh(set.low); else if (c.loyalty > 70) weigh(set.high);
    if (fill.kid) weigh(set.kid);
    if (fill.spouse) weigh(set.spouse);
    if (c.kind === 'legend' && (moment === 'tap' || moment === 'call' || moment === 'sortie')) { const own = Si().CHAR[c.key].line; weigh([own, own, own]); }
    const ok = pool.filter(s => (s.match(/\{\w+\}/g) || []).every(m => fill[m.slice(1, -1)]));
    if (!ok.length) return '';
    return pick(ok).replace(/\b([Aa]) \{job\}/g, (_, a) => a + (/^[aeiou]/.test(job) ? 'n ' : ' ') + job).replace(/\{(\w+)\}/g, (_, k) => fill[k]);
  }

  return { call, callFree, callNamed, addLegend, syncLegends, get, list, cap, beds, stats, power, ceiling, partyPower, xpNeed, giveXp, feed, promoteCost, canPromote, promote, trial, adept, limit, trained, nextSkill, lessons, gift, where, practise, stays, settled, drives, training, trainAlone, tied, pupils, partner, places, noArena, lesson, nextLesson, enterArena, spar, leaveArena, trainArena, gearStats, homesLeft, spare, releaseAll, descending, fought, rank, green, known, full: id => extras(get(id)) >= room(get(id).star),
    offer, release, kill, wound, morale, loyal, bond, equip, unequip, makeGear, upgradeGear, salvage, setParty, partyMax, bestParty, autoParty, ready, fighter, line };
})();
globalThis.Champs = Champs;
if (typeof module !== 'undefined') module.exports = Champs;
