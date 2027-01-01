// What stays with people: scars, feuds, promises to the dead, changed characters, news from home and the children of the fallen.
// How they are today is feel.js; this is what they carry. Numbers in Balance.life, words in LifeData.
// On a champion: scars [{k, vs, wins, floor}], vow {k, of, left, ...}, kept, guilt, did {counters}, turned [{from, to}], news [{k, name, rel, at}], heir {...}. In g: feuds [{a, b, why, of}].
const Life = (() => {
  const B = () => globalThis.Balance.life, D = () => globalThis.LifeData, C = () => globalThis.Champs, F = () => globalThis.Feel, M = () => globalThis.Meta, Si = () => globalThis.Sim, T = () => globalThis.TowerData;
  const G = () => Si().S.g, R = () => Si().rand(), pick = a => a[Math.floor(R() * a.length)], P = id => Si().S.people[id];
  const first = c => c.name.split(' ')[0], has = (c, t) => c.traits.includes(t);
  const log = (c, now, text) => { c.log.unshift([now, text]); if (c.log.length > 12) c.log.pop(); };
  const started = () => G().floor.best >= globalThis.Balance.feel.from;
  const fill = (text, t) => { let ok = true; const s = text.replace(/\{(\w+)\}/g, (_, k) => { if (t[k] == null) ok = false; return t[k]; }); return ok ? s.replace(/(^|[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase()) : null; };
  const say = (lines, t) => { const ok = lines.map(l => fill(l, t)).filter(Boolean); return ok.length ? pick(ok) : ''; };
  const foe = id => T().BOSSES[id]?.name || 'the ' + (T().ENEMIES[id]?.name || 'dark').replace(/^The /, '');
  const count = (c, k) => { const d = c.did ||= {}; return d[k] = (d[k] || 0) + 1; };

  // ---- scars ----
  const scars = c => c.scars || [], fears = c => scars(c).filter(s => s.k === 'fear').map(s => s.vs), faced = c => scars(c).filter(s => s.k === 'faced').map(s => s.vs);
  function scar(c, by, floor, now) { // by: the enemy that brought them down, if one did. Answers a sentence, or nothing
    const old = scars(c); if (old.filter(s => s.k !== 'faced').length >= B().scar.most) return '';
    if (by && !old.some(s => s.vs === by) && R() < B().scar.fear) {
      (c.scars ||= []).push({ k: 'fear', vs: by, wins: 0, floor }); log(c, now, `Nearly killed by ${foe(by)}. Still sees it at night.`);
      return `${first(c)} cannot stop thinking about ${foe(by)}.`;
    }
    const left = Object.keys(D().SCARS).filter(k => !old.some(s => s.k === k)), k = pick(left);
    (c.scars ||= []).push({ k, floor }); log(c, now, `${D().SCARS[k].name}, from floor ${floor}.`);
    return fill(D().SCARS[k].got, { name: first(c) });
  }

  // ---- feuds: a bond below zero ----
  const feuds = () => (G().feuds ||= []).filter(f => C().get(f.a) && C().get(f.b));
  const feudOf = id => feuds().find(f => f.a === id || f.b === id) || null;
  const rival = id => { const f = feudOf(id); return f ? C().get(f.a === id ? f.b : f.a) : null; };
  function feud(a, b, why, now, of) {
    const x = C().get(a), y = C().get(b);
    if (!x || !y || a === b || feuds().length >= B().feud.most || feudOf(a) || feudOf(b) || (x.bonds[b] || 0) >= B().feud.friends) return '';
    G().feuds = [...feuds(), { a, b, why, of }]; x.bonds[b] = y.bonds[a] = B().feud.from;
    const text = fill(D().FEUDS[why], { a: first(x), b: first(y), of });
    log(x, now, text); log(y, now, text); return text;
  }
  function peace(now) { // a bond that has climbed back to zero ends it, and they come out of it as friends
    const over = feuds().filter(f => (C().get(f.a).bonds[f.b] || 0) >= 0), out = [];
    for (const f of over) {
      const x = C().get(f.a), y = C().get(f.b); x.bonds[f.b] = y.bonds[f.a] = B().feud.after;
      const text = `${first(x)} and ${first(y)} have made their peace.`; log(x, now, text); log(y, now, text); out.push(text);
    }
    G().feuds = feuds().filter(f => !over.includes(f)); return out;
  }
  function passed(id, went, now) { // left out once too often, and somebody else went instead
    const o = went.map(C().get).filter(c => c && c.id !== id).sort((a, b) => C().power(b.id) - C().power(a.id))[0];
    return o && R() < B().feud.passed ? feud(id, o.id, 'passed', now) : '';
  }

  // ---- what it does in numbers ----
  function force(c, stat) {
    let m = 1; for (const s of scars(c)) m *= 1 + (D().SCARS[s.k]?.fx[stat] || 0);
    if (stat !== 'hp' && stat !== 'atk' && stat !== 'def') return m;
    const party = G().party, o = party.includes(c.id) && rival(c.id);
    return m * (1 + B().vow.kept * (c.kept || 0)) * (c.guilt ? 1 - B().vow.guilt : 1) * (o && party.includes(o.id) ? 1 - B().feud.cost : 1);
  }

  // ---- promises ----
  const kidsOf = pid => (P(pid)?.kids || []).filter(k => !P(k).dead && !P(k).away);
  const promise = v => fill(D().VOWS[v.k].promise, { ...v, foe: v.vs && foe(v.vs) }).replace(/^T/, 't');
  function swear(c, lost, went, floor, now) { // the dying say one thing, and a friend carries it
    const kids = kidsOf(lost.pid).filter(k => Si().age(P(k)) < 18), best = G().floor.best, left = B().vow.floors;
    const mate = went.filter(o => o !== c && (lost.bonds[o.id] || 0) >= B().vow.hears).sort((a, b) => lost.bonds[b.id] - lost.bonds[a.id])[0];
    const can = [{ k: 'floor', n: Math.max(best, floor) + 1 + Math.floor(R() * 3) }];
    if (kids.length) { const k = pick(kids); can.push({ k: 'child', pid: k, kid: first(P(k)) }); }
    if (lost.by) can.push({ k: 'avenge', vs: lost.by });
    if (mate) can.push({ k: 'friend', cid: mate.id, friend: first(mate) });
    const v = pick(can); c.vow = { ...v, of: lost.first, left };
    log(c, now, `Promised ${lost.first} ${promise(c.vow)}.`);
    return say(D().VOWS[v.k].words, { ...v, foe: v.vs && foe(v.vs), to: first(c) });
  }
  function keep(c, now) {
    const v = c.vow; c.vow = null; c.kept = Math.min(B().vow.most, (c.kept || 0) + 1); c.guilt = null;
    C().morale(c.id, 10); C().loyal(c.id, 5); log(c, now, `Kept the promise to ${v.of}.`); count(c, 'kept');
    return [`${first(c)} kept the promise to ${v.of}, and is stronger for it.`, turn(c, 'kept', now)];
  }
  function fail(c, now) {
    const v = c.vow; c.vow = null; c.guilt = { of: v.of }; C().morale(c.id, -12); log(c, now, `Broke the promise to ${v.of}.`);
    return [`${first(c)} broke the promise to ${v.of}, and will not forget it.`];
  }
  const wardCost = () => ({ faith: B().vow.ward + 10 * G().floor.best });
  function helpChild(id, now) { // answers '' when it worked
    const c = C().get(id); if (c?.vow?.k !== 'child') return 'There is nobody to look after.';
    if (!M()?.can?.(wardCost())) return 'Not enough faith for that.';
    M().pay(wardCost()); const p = P(c.vow.pid); if (p && !p.dead) p.mood = 100;
    keep(c, now); return '';
  }
  function vows(r, info, kills, went, now) { // counted in floors fought, never in time, so being away breaks nothing
    const out = [];
    for (const c of C().list(o => o.vow)) {
      const v = c.vow, there = r.win && went.includes(c), gone = v.k === 'friend' && !C().get(v.cid);
      if (v.k === 'child' && P(v.pid)?.dead) { c.vow = null; continue; } // nothing left to keep, and not their fault
      if (gone && G().dead.some(d => d.id === v.cid)) out.push(...fail(c, now));
      else if (gone || there && (v.k === 'floor' && info.n >= v.n || v.k === 'avenge' && kills[v.vs])) out.push(...keep(c, now));
      else if (!r.withdrew && --v.left <= 0) out.push(...(v.k === 'friend' ? keep : fail)(c, now));
    }
    return out;
  }

  // ---- changed by it ----
  const AGAINST = [['cheerful', 'grumpy'], ['brave', 'anxious'], ['shy', 'chatty']];
  function turn(c, on, now, times = c.did?.[on] || 0) {
    if (c.kind !== 'soul' || (c.turned || []).length >= B().turns) return '';
    const fits = t => { const rest = c.traits.filter(x => x !== t.from); return !rest.includes(t.to) && !AGAINST.some(p => p.includes(t.to) && rest.some(x => x !== t.to && p.includes(x))); };
    const t = D().TURNS.find(q => q.on === on && has(c, q.from) && times >= q.n && fits(q));
    if (!t || R() >= t.chance) return '';
    c.traits = c.traits.map(x => x === t.from ? t.to : x); const p = P(c.pid); if (p) p.traits = c.traits.slice(); // and so they are when they go home
    (c.turned ||= []).push({ from: t.from, to: t.to }); const text = fill(t.text, { name: first(c) }); log(c, now, text);
    M()?.emit?.('changed', { id: c.id }); return text;
  }

  // ---- after a floor ----
  const remember = (id, b) => { // before they are buried: nothing of this can be read afterwards
    const c = C().get(id); if (c?.kind !== 'soul') return null;
    const p = P(c.pid), fam = new Set(p ? [p.partner, ...p.kids, ...p.parents] : []);
    return { id, pid: c.pid, name: c.name, first: first(c), bonds: { ...c.bonds }, kin: C().list(o => o.id !== id && o.pid != null && fam.has(o.pid)).map(o => o.id), rival: rival(id)?.id, by: b.units.find(u => u.side === 'us' && u.id === id)?.felled || null };
  };
  // b: the settled fight, lost: what remember() gave for the dead. Answers sentences for the result page, and the last words by the id of who said them
  function floor(b, r, info, lost, now) {
    if (!started()) return { said: [], words: {} };
    const said = [], words = {}, add = (k, text) => { if (text) said.push({ k, text }); }, went = b.party.map(C().get).filter(Boolean), unit = id => b.units.find(u => u.side === 'us' && u.id === id);
    if (b.guarded) { const [a, u] = [b.guarded.by, b.guarded.for].map(id => unit(id).name.split(' ')[0]); add('guard', `${a} stepped in front of ${u} and took the blow.`); const c = C().get(b.guarded.by); if (c) log(c, now, `Took a blow that was meant for ${u}.`); }
    lost = lost.filter(Boolean);
    for (const text of vows(r, info, b.kills, went, now)) add('vow', text);
    for (const l of lost) {
      const near = o => l.kin.includes(o.id) ? 100 : l.bonds[o.id] || 0;
      const hears = went.filter(o => !o.vow && near(o) >= B().vow.hears).sort((x, y) => near(y) - near(x))[0];
      if (hears && R() < B().vow.chance) {
        const text = swear(hears, l, went, info.n, now), d = G().dead.find(x => x.id === l.id);
        words[l.id] = { text, who: first(hears) }; if (d) d.words = text;
        add('vow', `${first(hears)} promised ${l.first} ${promise(hears.vow)}.`);
      }
      const enemy = C().get(l.rival); if (enemy) { F()?.set(enemy.id, 'grieving', 2, now, `Never made peace with ${l.first}.`); log(enemy, now, `Never made peace with ${l.first}.`); }
      for (const o of C().list(x => near(x) >= 50)) { count(o, 'buried'); add('turn', turn(o, 'buried', now)); }
      const angry = C().list(o => near(o) >= 50).sort((x, y) => near(y) - near(x))[0], blamed = angry && went.filter(o => o !== angry).sort((x, y) => (angry.bonds[x.id] || 0) - (angry.bonds[y.id] || 0))[0];
      if (blamed && R() < B().feud.blame) add('feud', feud(angry.id, blamed.id, 'blame', now, l.first));
    }
    // beaten: it died, they were there and stayed on their feet. Running away does not count
    if (!r.withdrew) for (const c of went.filter(o => !r.saved.includes(o.id))) for (const s of scars(c)) if (s.k === 'fear' && b.kills[s.vs] && ++s.wins >= B().scar.cure) { s.k = 'faced'; log(c, now, `Not afraid of ${foe(s.vs)} any more.`); add('faced', `${first(c)} is not afraid of ${foe(s.vs)} any more.`); }
    for (const c of r.saved.map(C().get).filter(o => o?.kind === 'soul')) {
      count(c, 'rescues');
      if (R() < B().scar.chance) add('scar', scar(c, unit(c.id)?.felled, info.n, now));
      add('turn', turn(c, 'rescues', now));
    }
    if (r.win) for (const c of went) {
      if (info.n % 10 === 0) { count(c, 'bosses'); add('turn', turn(c, 'bosses', now)); }
      add('turn', turn(c, 'friends', now, Object.values(c.bonds).filter(v => v >= 60).length));
    }
    for (const text of peace(now)) add('peace', text);
    return { said, words };
  }

  // ---- home ----
  const family = p => ({ partner: p.partner, kids: p.kids.slice(), parents: p.parents.slice() });
  const REL = { partner: ['wife', 'husband'], kid: ['daughter', 'son'], parent: ['mother', 'father'] };
  const word = (rel, p) => REL[rel][p.sex === 'f' ? 0 : 1];
  const canVisit = id => { const c = C().get(id); return !!c && (!c.busy || c.busy === 'post' || c.busy === 'arena') && !C().stays(c) && !C().descending(id); }; // nobody leaves in the middle of a descent
  function hear(c, n, now, hid = '') { // it reaches them, one way or another. hid: what they think of you for it
    log(c, now, n.k === 'birth' ? `${n.name} was born at home.` : n.k === 'death' ? `Lost ${n.name}, their ${n.rel}, at home.` : `${n.name} has stopped waiting.`);
    if (n.k === 'birth') { C().morale(c.id, 20); F()?.set(c.id, 'proud', 2, now, `Has a baby at home: ${n.name}.`); return ''; }
    C().morale(c.id, n.k === 'death' ? -12 : -18); F()?.set(c.id, n.k === 'death' ? 'grieving' : 'lonely', 3, now, (n.k === 'death' ? `Lost ${n.name}, their ${n.rel}.` : `${n.name} stopped waiting.`) + hid);
    if (n.k !== 'left') return '';
    count(c, 'left'); return turn(c, 'left', now);
  }
  const direct = (cid, n, now) => { const c = C().get(cid); if (c) hear(c, n, now); };
  function arrived(cid, n, now) { const c = C().get(cid); if (c) (c.news ||= []).push({ ...n, at: now }); } // the letter is on your desk, and they do not know yet
  function answer(cid, n, how, now) { // tell, hide or visit. False when it cannot be done
    const c = C().get(cid); if (!c) return how !== 'visit';
    if (how === 'visit' && !canVisit(cid)) return false;
    if (how === 'hide') return true;
    const i = (c.news || []).findIndex(x => x.k === n.k && x.name === n.name); 
    if (i >= 0) { c.news.splice(i, 1); hear(c, n, now); C().loyal(cid, 6); } // otherwise they found out before you said it
    if (how === 'visit') {
      const g = G(); for (const p in g.staff) if (g.staff[p] === cid) delete g.staff[p];
      g.party = g.party.filter(x => x !== cid); C().leaveArena?.(cid); c.busy = 'visit'; c.back = now + B().visit * 60000; log(c, now, 'Went home for a while.');
    }
    return true;
  }
  function news(c, k, p, rel, now) { // through you, by letter; or straight to them when you have had one lately
    const g = G(), n = { k, name: first(p), rel };
    if (now < (g.mail || 0)) return hear(c, n, now);
    g.mail = now + B().mail * 60000; M()?.emit?.('home', { id: c.id, pid: c.pid, news: n, by: p.id });
  }
  function tick(now) { // once a minute of open play, and after a break
    if (!started()) return;
    const S = Si().S;
    for (const c of C().list(o => o.kind === 'soul')) {
      if (c.busy === 'visit' && c.back <= now) { c.busy = null; C().morale(c.id, 25); C().loyal(c.id, 6); F()?.set(c.id, 'merry', 2, now, 'Has been home.'); log(c, now, 'Came back from home.'); }
      const p = P(c.pid); if (!p) continue;
      const was = c.fam; c.fam = family(p); // compared with a minute ago, so whatever Earth does to them is noticed
      if (c.baby === undefined) c.baby = p.left != null && S.t - p.left < 2 * Si().DAY && Si().expecting?.(p.id) && R() < B().baby ? p.left + Math.round((3 + R() * 6) * Si().DAY) : 0;
      p.left ??= S.t; // called before this was written down
      if (c.baby && S.t >= c.baby) { c.baby = 0; const kid = Si().newborn(p.id); if (kid) { c.fam = family(p); news(c, 'birth', kid, word('kid', kid), now); } }
      if (was) for (const [id, rel] of [[was.partner, 'partner'], ...was.kids.map(k => [k, 'kid']), ...was.parents.map(k => [k, 'parent'])]) {
        const q = id != null && P(id); if (!q || !q.dead || q.dead.stair || c.mourned?.includes(id)) continue;
        (c.mourned ||= []).push(id); news(c, 'death', q, word(rel, q), now);
      }
      else c.mourned = [p.partner, ...p.kids, ...p.parents].filter(i => i != null && P(i).dead); // gone before we started looking
    }
  }
  const opened = (c, n) => G().letters.find(l => l.from.cid === c.id && l.news?.k === n.k && l.news.name === n.name)?.read ?? true; // only read letters are ever cleared away
  function dawn(now) { // a new day
    const all = C().list(), S = Si().S, free = all.filter(c => !c.busy && !(c.away > now));
    for (const f of feuds()) C().bond(f.a, f.b, B().feud.thaw);
    peace(now);
    if (R() < B().feud.clash) { // two who would never have chosen each other
      const pairs = []; for (const a of free) for (const b of free) if (a.id < b.id && D().CLASH.some(([x, y]) => has(a, x) && has(b, y) || has(a, y) && has(b, x)) && (a.bonds[b.id] || 0) < 25) pairs.push([a, b]);
      if (pairs.length) feud(...pick(pairs).map(c => c.id), 'clash', now);
    }
    for (const c of all.filter(o => o.news?.length && now - o.news[0].at >= globalThis.Balance.feel.day * 60000)) if (R() < B().found) { // you get a day to read the letter
      const n = c.news.shift(); if (!opened(c, n)) { hear(c, n, now); continue; }
      hear(c, n, now, ' You knew, and said nothing.'); log(c, now, `You knew about ${n.name} and said nothing.`); C().loyal(c.id, -20); C().morale(c.id, -10); F()?.set(c.id, 'angry', 3, now, `You knew about ${n.name} and said nothing.`);
      count(c, 'lied'); turn(c, 'lied', now); M()?.emit?.('found', { id: c.id, name: n.name });
    }
    for (const c of all.filter(o => o.kind === 'soul')) {
      const p = P(c.pid), q = p?.partner != null ? P(p.partner) : null;
      if (!q || q.dead || q.away || p.left == null || S.t - p.left < B().wait * Si().YEAR) continue;
      if (R() < B().leaves * (q.traits?.includes('loyal') ? 0.3 : 1) * (p.married ? 1 : 2) && Si().part(p.id)) { c.fam = family(p); news(c, 'left', q, word('partner', q), now); }
    }
  }

  // ---- the children of the fallen ----
  const parentOf = p => G().dead.find(d => d.pid != null && p.parents?.includes(d.pid)) || null;
  function heir() { // now and then the Call finds one of them
    const pool = [...new Set(G().dead.filter(d => d.pid != null).flatMap(d => kidsOf(d.pid)))].filter(k => { const a = Si().age(P(k)); return a >= 18 && a < 56; });
    return pool.length && R() < B().heir ? P(pick(pool)) : null;
  }
  function arrive(c, p, now) { // just Called: whose child is this?
    const d = parentOf(p); if (!d) return;
    const offered = d.died.how === 'an offering', why = offered ? 'offered' : R() < 0.5 ? 'finish' : 'ask', parent = d.look?.sex === 'f' ? 'mother' : 'father';
    c.heir = { id: d.id, of: first(d), parent, floor: d.died.floor, why, line: say(D().HEIRS[why], { of: first(d), parent, floor: d.died.floor }) };
    c.loyalty = offered ? 15 : why === 'ask' ? 30 : 65; log(c, now, `The child of ${d.name}.`);
    if (why === 'finish') { c.vow = { k: 'floor', n: Math.max(G().floor.best, d.died.floor) + 1, of: first(d), left: B().vow.child }; F()?.set(c.id, 'eager', 1, now, `Has waited years for this.`); }
    else F()?.set(c.id, 'angry', offered ? 4 : 2, now, offered ? `You offered ${first(d)}.` : `Wants to know what happened to ${first(d)}.`);
    const it = G().gear[d.arms]; if (it && it.who == null) { C().equip(c.id, it.id); c.heir.arms = it.name; log(c, now, `Carries what ${first(d)} carried: ${it.name}.`); }
  }

  // ---- for the screens ----
  function carries(c) { // everything that stays with them: [{name, text, bad}]
    const o = rival(c.id), f = feudOf(c.id), out = scars(c).map(s => s.k === 'fear' ? { name: `Afraid of ${foe(s.vs)}`, text: `${pct(B().scar.weak)} less damage to it. Beat it ${B().scar.cure - s.wins} more time${B().scar.cure - s.wins > 1 ? 's' : ''} and the fear is gone.`, bad: true }
      : s.k === 'faced' ? { name: `Has faced ${foe(s.vs)}`, text: `${pct(B().scar.strong)} more damage to it.` } : { ...D().SCARS[s.k], bad: true });
    if (o) out.push({ name: `At odds with ${first(o)}`, text: `${fill(D().FEUDS[f.why], { a: first(C().get(f.a)), b: first(C().get(f.b)), of: f.of })} Both ${pct(B().feud.cost)} weaker in one party, until they have won enough together to make peace.`, bad: true });
    if (c.vow) out.push({ name: `Promised ${c.vow.of} ${promise(c.vow)}`, text: `${c.vow.left} floor${c.vow.left > 1 ? 's' : ''} left${c.vow.k === 'friend' ? ' to get through' : c.vow.k === 'child' ? ' to do it' : '. They have to be there'}.`, vow: c.vow.k });
    if (c.kept) out.push({ name: c.kept > 1 ? 'Kept their promises' : 'Kept a promise', text: `${pct(B().vow.kept * c.kept)} stronger.` });
    if (c.guilt) out.push({ name: `Broke a promise to ${c.guilt.of}`, text: `${pct(B().vow.guilt)} weaker, until they keep another one.`, bad: true });
    for (const t of c.turned || []) out.push({ name: `Used to be ${t.from}`, text: `Now ${t.to}.` });
    if (c.heir) out.push({ name: `${first(C().get(c.heir.id) || G().dead.find(d => d.id === c.heir.id) || { name: c.heir.of })}'s child`, text: c.heir.floor && c.heir.why !== 'offered' ? `Their ${c.heir.parent} fell on floor ${c.heir.floor}.` : `Their ${c.heir.parent} was offered.` });
    return out;
  }
  const pct = v => Math.round(v * 100) + '%';
  function warn(c, info) { // what matters on this floor, for the floor page
    const o = rival(c.id), out = fears(c).filter(id => info.enemies.includes(id)).map(id => ({ bad: true, text: `Afraid of ${foe(id)}.` }));
    const short = Math.round((C().green?.(c) || 0) * 100), knows = info.enemies.filter(id => C().known?.(c, id) && !fears(c).includes(id));
    if (short >= 3) out.push({ bad: true, text: `Green for their level: ${short}% weaker.` });
    if (knows.length) out.push({ text: `Knows ${knows.length === info.enemies.length ? 'everything' : `${knows.length} of the ${info.enemies.length} kinds`} here: up to ${Math.round(Math.max(...knows.map(id => C().known(c, id))) * 100)}% more damage.` });
    for (const id of faced(c)) if (info.enemies.includes(id)) out.push({ text: `Has faced ${foe(id)} before.` });
    if (o && G().party.includes(o.id)) out.push({ bad: true, text: `At odds with ${first(o)}.` });
    if (c.vow && (c.vow.k === 'floor' ? info.n >= c.vow.n : c.vow.k === 'avenge' && info.enemies.includes(c.vow.vs))) out.push({ text: `Promised ${c.vow.of} this one.` });
    return out;
  }

  return { force, fears, faced, feud, feuds, rival, passed, remember, floor, scar, turn, promise, wardCost, helpChild, arrived, direct, answer, canVisit, tick, dawn, heir, arrive, carries, warn };
})();
globalThis.Life = Life;
if (typeof module !== 'undefined') module.exports = Life;
