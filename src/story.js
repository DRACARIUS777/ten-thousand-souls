// Scenes, letters and street talk. State lives in Sim.S.g.story; time only ever arrives as `now`.
const Story = (() => {
  const GAP = 4 * 60000, MAX_UNREAD = 5, KEEP = 60;
  const D = () => globalThis.StoryData, W = () => globalThis.Sim, M = () => globalThis.Meta, C = () => globalThis.Champs;
  const G = () => W().S?.g;
  const pick = a => a[Math.floor(W().rand() * a.length)];
  const shuffle = a => a.map(x => [W().rand(), x]).sort((m, n) => m[0] - n[0]).map(x => x[1]);
  const first = p => p.name.split(' ')[0];
  const here = p => p && !p.dead && !p.away;
  function state() {
    const s = G().story || (G().story = {});
    for (const [k, v] of Object.entries({ flags: {}, seen: {}, used: {}, queue: [], pending: [], waiting: [], hurt: {}, about: {}, n: 0, last: 0, wn: 0, taught: 0 })) if (s[k] === undefined) s[k] = v;
    return s;
  }
  const champ = id => G().champs?.[id] || G().dead?.find(c => c.id === id) || null;
  const climbing = () => Object.values(G().champs || {}).filter(c => c.pid != null && !c.died);
  const snap = id => { const c = champ(id); return c && c.pid != null ? { cid: c.id, pid: c.pid } : null; };

  // ---- who writes ----
  const relWord = { spouse: (w, h) => h.married || h.spouse != null ? (w.sex === 'f' ? 'wife' : 'husband') : 'partner', child: w => w.sex === 'f' ? 'daughter' : 'son', parent: w => w.sex === 'f' ? 'mother' : 'father', friend: () => 'friend' };
  function relatives(h, kind) {
    const P = W().S.people, age = W().age;
    const ids = { spouse: [h.partner ?? h.spouse], child: h.kids, parent: h.parents, friend: h.friends || [] }[kind];
    return ids.filter(i => i != null).map(i => P[i]).filter(p => here(p) && age(p) >= (kind === 'child' ? 5 : 16));
  }
  function writer(who, h) {
    if (who === 'self') return here(h) || (h && !h.dead) ? { p: h, rel: '' } : null;
    const kinds = who === 'any' ? ['spouse', 'parent', 'child', 'friend'] : [who];
    for (const k of kinds) {
      let l = relatives(h, k); if (who === 'child') l = l.filter(p => W().age(p) < 18);
      if (l.length) { const p = pick(l); return { p, rel: relWord[k](p, h) }; }
    }
    return null;
  }
  function weatherChild() {
    const s = state(), P = W().S.people;
    if (s.weather == null) for (let i = 0; i < 4000; i++) { const p = pick(P); if (here(p) && Math.floor(W().age(p)) === 7) { s.weather = p.id; break; } }
    const p = P[s.weather]; return here(p) ? p : null;
  }

  // ---- tokens ----
  function facts(who, h, w, rel, city, cid) {
    const S = W().S, job = p => p && p.job >= 0 ? W().JOBS[p.job][0].toLowerCase() : null;
    const self = who === 'citizen' || who === 'kid' ? w : h; // whose city and job the letter talks about
    const t = { city: W().CITIES[city ?? self?.city]?.name, job: job(self), writer: w && first(w), age: w && Math.floor(W().age(w)), rel: rel || null };
    if (h) {
      const f = h.sex === 'f';
      Object.assign(t, { hero: first(h), they: f ? 'she' : 'he', them: f ? 'her' : 'him', their: f ? 'her' : 'his', They: f ? 'She' : 'He', Their: f ? 'Her' : 'His', parent: f ? 'mum' : 'dad', Parent: f ? 'Mum' : 'Dad' });
      for (const k of h.kids) { const c = S.people[k]; if (!c.dead && W().age(c) >= 2 && W().age(c) < 18) t[c.sex === 'f' ? 'daughter' : 'son'] ??= first(c); }
      const o = climbing().filter(c => c.id !== cid); if (o.length) t.other = first(pick(o));
    }
    return t;
  }
  function fill(text, t) {
    let ok = true;
    const out = text.replace(/\{(\w+)\}/g, (_, k) => { if (t[k] == null) ok = false; return t[k]; });
    return ok ? out.replace(/(^|[^\p{L}])([Aa]) (?=[aeiou])/gu, '$1$2n ') : null; // not \b: to it the last letter of Sofía is a word
  }
  function render([title, body, ...choices], t) {
    const r = { title: fill(title, t), body: fill(body, t), choices: choices.map(([label, fx]) => ({ label: fill(label, t), fx: { ...fx } })) };
    return r.title && r.body && r.choices.every(c => c.label) ? r : null;
  }

  // ---- delivery ----
  function post(letter, now) {
    const s = state(), g = G(), l = { id: 'L' + ++s.n, ...letter, at: now, read: false, chosen: null };
    g.letters.push(l);
    while (g.letters.length > KEEP) { const i = g.letters.findIndex(q => q.read || q.chosen != null); if (i < 0) break; g.letters.splice(i, 1); }
    M()?.emit?.('letter', { id: l.id }); return l;
  }
  // "Wife of Jonas Weber, who fell on floor 7": many letters never say the name themselves
  function about(family, h, rel, cid, more) { // more: how many others went home with them
    const died = champ(cid)?.died; // may have happened while the letter was on its way
    const fate = family === 'offered' || died?.how === 'an offering' ? ', who was offered' : family === 'fallen' || died ? ', who fell' + (died?.floor ? ' on floor ' + died.floor : '')
      : family === 'released' || !champ(cid) ? ', who came home' + (more > 0 ? ` with ${more} other${more > 1 ? 's' : ''}` : '') : family === 'wounded' ? ', who is hurt' : family === 'promoted' ? ', who was promoted' : ', who climbs';
    return rel[0].toUpperCase() + rel.slice(1) + ' of ' + h.name + fate;
  }
  function send(family, sub, now) {
    const s = state(), fam = D().LETTERS[family], h = sub?.pid != null ? W().S.people[sub.pid] : null;
    if (sub?.news && !G().champs?.[sub.cid]) return false; // they died or went home while it waited: nobody left to tell
    let w = null, rel = '', city = sub?.city, name;
    if (fam.who === 'citizen') w = W().candidates();
    else if (fam.who === 'kid') w = weatherChild();
    else if (sub?.by != null && fam.who === 'left') { w = W().S.people[sub.by]; rel = sub.news.rel; }
    else if (fam.who !== 'city') { if (!h) return false; const got = writer(fam.who, h); if (got) ({ p: w, rel } = got); }
    if (fam.who === 'city') { if (city == null) return false; name = pick(['City hall, ', 'The evening paper, ']) + W().CITIES[city].name; }
    else if (!w) return false; else name = w.name;
    const t = { ...facts(fam.who, h, w, rel, city, sub?.cid), ...(sub?.news && { name: sub.news.name, kin: sub.news.rel }) };
    const asks = sub?.cid != null && family === 'request' && C()?.stays?.(champ(sub.cid)); // somebody who wants to stay does not ask to go home
    const can = fam.list.map((tpl, i) => [i, render(tpl, t)]).filter(x => x[1] && !(asks && x[1].choices.some(o => o.fx.home)));
    let used = s.used[family] || [], fresh = can.filter(x => !used.includes(x[0]));
    if (family === 'weather') fresh = fresh.slice(0, 1); // told in order, and only once
    else if (!fresh.length && can.length) { const prev = used[used.length - 1]; used = []; fresh = can.filter(x => can.length < 2 || x[0] !== prev); }
    if (!fresh.length) return false;
    const [i, r] = pick(fresh);
    s.used[family] = [...used, i];
    post({ family, from: { name, pid: w ? w.id : null, cid: sub?.cid ?? null }, city: city ?? (h || w).city, ...(rel && { about: about(family, h, rel, sub.cid, sub.more) }), ...(sub?.news && { news: sub.news }), ...r }, now);
    if (sub?.news) globalThis.Life?.arrived(sub.cid, sub.news, now); // from here on it is you who knows, and not they
    if (family === 'weather') s.wn = s.n;
    return true;
  }
  const forChampion = (family, now) => shuffle(climbing()).slice(0, 8).some(c => send(family, { cid: c.id, pid: c.pid }, now));
  function ambient(now) {
    const s = state(), g = G();
    if (!s.n) return shuffle(['spouse', 'child']).some(f => forChampion(f, now)) || forChampion('parent', now) || send('citizen', null, now);
    const b = g.belief || [], avg = b.reduce((n, v) => n + v, 0) / (b.length || 1), by = best => b.reduce((m, v, i) => best(v, b[m]) ? i : m, 0);
    const bag = [['spouse', 3], ['child', 3], ['parent', 2], ['friend', 1], ['request', 3], ['prayer', 2], ['citizen', 2], ['hate', 1]];
    if (s.n - s.wn >= 4) bag.push(['weather', 4]);
    if (b.length && avg >= 50) bag.push(['beliefHigh', 2]);
    if (b.length && avg <= 15) bag.push(['beliefLow', 2]);
    return bag.map(([f, n]) => [Math.pow(W().rand(), 1 / n), f]).sort((m, n) => n[0] - m[0]).some(([, f]) => {
      if (f === 'beliefHigh') return send(f, { city: by((v, x) => v > x) }, now);
      if (f === 'beliefLow') return send(f, { city: by((v, x) => v < x) }, now);
      return ['spouse', 'child', 'parent', 'friend', 'request'].includes(f) ? forChampion(f, now) : send(f, null, now);
    });
  }

  // ---- how things work, told the first time it happens ----
  const LESSON_GAP = 60000; // since Ledger last spoke: a new god has enough to read
  const sum = o => Object.values(o || {}).reduce((n, v) => n + v, 0);
  const LESSONS = [ // [id, does it happen to this one?], the rare and urgent first
    ['lesson-green', c => C()?.green?.(c) >= 0.1],
    ['lesson-news', c => c.news?.length && G().letters?.some(l => l.news && l.chosen == null && l.from.cid === c.id)],
    ['lesson-vow', c => c.vow],
    ['lesson-scar', c => c.scars?.some(s => s.k !== 'faced')],
    ['lesson-feud', c => globalThis.Life?.rival(c.id)],
    ['lesson-skill', c => c.taught],
    ['lesson-training', c => sum(c.train) > 0 && c.climbs > 0],
    ['lesson-battles', c => c.fought >= 2],
    ['lesson-known', c => Object.values(c.knows || {}).some(n => n >= 3)],
    ['lesson-arena', c => G().floor.best >= 3 && !G().party.includes(c.id) && C()?.ready?.(c.id, G().seen) === '' && C()?.training?.(c)],
  ];
  // leaves a note, about one a minute at most, and answers its id
  function lesson(now) {
    const s = G() && state(); if (!s || !(G().floor?.best >= 1) || now >= s.taught && now - s.taught < LESSON_GAP || s.waiting.some(id => id.startsWith('lesson-'))) return null; // one at a time, or they pile up unread
    for (const [id, is] of LESSONS) {
      const c = !s.seen[id] && Object.values(G().champs || {}).find(is); if (!c) continue;
      s.taught = now; s.about = { ...s.about, [id]: first(c) }; s.seen[id] = 1; return wait(id);
    }
    return null;
  }

  function heard(id, now) { const s = state(); s.seen[id] = 1; s.taught = now; for (const k of ['waiting', 'pending']) s[k] = s[k].filter(x => x !== id); }
  // handed out but not closed yet: saved, so a reload can show them again
  const wait = id => { state().waiting.push(id); return id; };
  const waiting = () => G() ? [...state().waiting] : [];

  // ---- events ----
  const pend = id => { const s = state(); if (!s.seen[id]) { s.seen[id] = 1; s.pending.push(id); } };
  const who = (pid, cid) => pid != null ? { pid, cid: cid ?? G().dead?.find(c => c.pid === pid)?.id ?? null } : snap(cid); // released people are already off the roster
  const queue = (family, sub) => { const q = state().queue; if (sub && q.length < 12) q.push({ family, sub }); else if (sub?.news) globalThis.Life?.direct(sub.cid, sub.news, G().seen); }; // no room for the letter: they hear by themselves
  function on(type, d = {}) {
    if (!G()) return;
    if (type === 'call' && d.ids?.some(i => champ(i)?.star >= 4)) pend('first-4star');
    else if (type === 'saved') pend('first-rescue');
    else if (type === 'death') { pend('first-death'); queue('fallen', who(d.pid, d.id)); }
    else if (type === 'offer') { pend('first-offering'); queue('offered', who(d.pids?.[0])); }
    else if (type === 'release' && !d.unwilling) queue('released', { ...who(d.pid, d.id), more: (d.n || 1) - 1 });
    else if (type === 'promote') { pend('first-promotion'); queue('promoted', snap(d.id)); }
    else if (type === 'changed') queue('changed', snap(d.id));
    else if (type === 'home') queue({ birth: 'homebirth', death: 'homedeath', left: 'homeleft' }[d.news.k], { cid: d.id, pid: d.pid, news: d.news, by: d.by });
    else if (type === 'breach') queue(d.win ? 'breachWon' : 'breachLost', { city: d.city });
    else if (type === 'genesis') { const s = state(); s.queue = []; delete s.weather; pend('first-genesis'); } // old ids point at the old Earth
  }
  let hooked = null;
  function hook() { const l = M()?.listeners; if (l && l !== hooked) { hooked = l; if (!l.includes(on)) l.push(on); } }

  // call about once a second; returns the id of a scene that is waiting to be shown, or null
  function tick(now) {
    const g = G(); if (!g) return null;
    hook(); const s = state(); g.letters ||= [];
    for (const c of climbing()) {
      if (c.wound > now && s.hurt[c.id] !== c.wound) { s.hurt[c.id] = c.wound; queue('wounded', { cid: c.id, pid: c.pid }); }
      if (c.morale < 25) pend('first-refusal');
    }
    if (Object.values(g.champs || {}).some(c => c.feel || c.sick)) pend('first-feelings');
    if ((g.floor?.best || 0) >= 2 && now - s.last >= GAP && g.letters.filter(l => !l.read).length < MAX_UNREAD) {
      let sent = false;
      while (s.n && s.queue.length && !sent) { const q = s.queue.shift(); sent = send(q.family, q.sub, now); if (!sent && q.sub.news) globalThis.Life?.direct(q.sub.cid, q.sub.news, now); } // nobody left to write it: they hear by themselves
      if (!sent) sent = ambient(now);
      if (sent) s.last = now;
    }
    return s.pending.length ? wait(s.pending.shift()) : null;
  }

  function choose(letterId, i, now) {
    const l = G()?.letters.find(q => q.id === letterId), c = l?.choices[i];
    if (!c || l.chosen != null) return false;
    const fx = c.fx, cost = {}, gain = {};
    if (fx.home && l.from.cid != null && G().champs?.[l.from.cid] && (C()?.stays?.(G().champs[l.from.cid]) || C()?.descending?.(l.from.cid))) return false; // they will not or cannot go; the screen greys this out
    if (fx.news === 'visit' && globalThis.Life && !Life.canVisit(l.from.cid)) return false;
    for (const k of ['faith', 'essence']) if (fx[k] < 0) cost[k] = -fx[k]; else if (fx[k] > 0) gain[k] = fx[k];
    if (Object.keys(cost).length && M()) { if (M().can?.(cost) === false) return false; M().pay?.(cost); }
    if (Object.keys(gain).length) M()?.gain?.(gain);
    l.chosen = i; l.read = true;
    const who = l.from.cid != null ? G().champs?.[l.from.cid] : null;
    if (who) for (const [k, f] of [['morale', 'morale'], ['loyalty', 'loyal']]) if (fx[k]) {
      if (C()?.[f]) C()[f](who.id, fx[k]); else who[k] = Math.max(0, Math.min(100, (who[k] || 0) + fx[k]));
    }
    if (fx.belief && l.city != null) M()?.belief?.(l.city, fx.belief);
    if (fx.align) M()?.align?.(fx.align);
    if (fx.flag) state().flags[fx.flag] = true;
    if (fx.home && who) C()?.release?.(who.id, now);
    if (fx.news && l.news) globalThis.Life?.answer(l.from.cid, l.news, fx.news, now);
    return true;
  }

  function scene(id) {
    const lines = D().SCENES[id]; if (!lines) return [];
    const c = G() && climbing()[0], city = (c && W().CITIES[W().S.people[c.pid].city].name) || 'London';
    return lines.map(([who, text, mood]) => ({ who, text: fill(text, { city, name: G()?.story?.about?.[id] || 'Somebody' }), mood }));
  }
  function once(id) { if (!G() || !D().SCENES[id] || state().seen[id]) return null; state().seen[id] = 1; return wait(id); }
  const unlock = screen => once('unlock-' + screen);
  function onFloor(n, win, now = G()?.tick || 0) {
    if (!G() || !win || n > 100) return null;
    if (n === 100 && !state().seen.landing) {
      state().seen.landing = 1; G().letters ||= [];
      const [title, body, ...choices] = D().LANDING;
      post({ family: 'landing', from: { name: 'The first favourite', pid: null, cid: null }, city: null, title, body, choices: choices.map(([label, fx]) => ({ label, fx: { ...fx } })) }, now);
    }
    if (n === 1) once('lesson-powers'); if (n === 5) once('lesson-refuse'); // told on the way out, in time for the next floor
    const act = Math.ceil(n / 10), k = { 1: 'arrive', 9: 'boss', 0: 'after' }[n % 10], id = k ? once(`act${act}-${k}`) : null;
    if (n % 10 === 0) once(`act${act + 1}-arrive`); // the next place, before anybody goes there
    return id;
  }

  // something a passer-by says; pid makes it possible to name someone they know who was Called
  function bark(pid) {
    const B = D().BARKS, p = W().S.people[pid];
    const gone = p && [p.partner, ...p.kids, ...p.parents, ...p.friends].map(i => i != null && W().S.people[i]).find(q => q && q.away);
    const n = (pid || 0) * 7919 + Math.floor(W().S.t / 30), at = a => a[n % a.length]; // chatter must not disturb the saved seed
    if (gone) return fill(at(B.called), { name: first(gone) });
    return at(n % 2 ? B.stair : B.you);
  }

  return { hook, tick, lesson, heard, waiting, choose, scene, onFloor, unlock, bark, on };
})();
globalThis.Story = Story;
if (typeof module !== 'undefined') module.exports = Story;
