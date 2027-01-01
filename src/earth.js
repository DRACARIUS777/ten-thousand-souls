// The Earth screen: camera, side sheet, meddling, battles, breaches. The clock and saving belong to main.js.
{
  const { CITIES, CHARS, CHAR, JOBS, RARITY, ABILITY, DAY } = Sim;
  const SPEEDS = [[0, 'Pause', 'Pause time'], [1, '1×', 'One minute a second'], [10, '10×', 'Ten minutes a second'], [60, '60×', 'One hour a second']];
  const TABS = [['people', 'People'], ['roster', 'Legends'], ['battle', 'Battle'], ['events', 'Events'], ['news', 'News']];
  const still = matchMedia('(prefers-reduced-motion:reduce)'), MIN = 60000;
  const esc = s => UI.esc(s), fmt = n => Math.round(n).toLocaleString('en-US'), first = p => p.name.split(' ')[0];
  const cityOpts = sel => CITIES.map((c, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${c.name}</option>`).join('');
  const G = () => Sim.S?.g, when = t => { const d = Sim.S.t - t; return d < 60 ? 'just now' : d < DAY ? Math.floor(d / 60) + ' h ago' : Math.floor(d / DAY) + ' d ago'; };

  // kept between visits
  let S = null, sel = null, follow = null, tab = 'people', shut = true, city = 7, beliefMap = false, before = 10;
  const cam = { x: 2000, y: 760, z: 0.2, tz: 0.2 }, team = new Set(), known = new Set();
  // rebuilt on every mount
  let root = null, canvas, g, view, W = 1, H = 1, dpr = 1, watching = 0, said = '', did = '', sigNow = '', hudSig = '', hudEnd = 0, ticked = 0, talked = 0, bubbles = [], resized = null;
  const $ = name => root.querySelector('[data-ea="' + name + '"]');

  const price = act => globalThis.Balance?.miracle[act] || 0;
  const affords = act => !price(act) || globalThis.Meta?.can?.({ faith: price(act) }) !== false;
  const tag = act => price(act) ? `<span class="ea-price">${UI.icon('faith')}${price(act)}<span class="sr"> faith</span></span>` : '';
  const miracleBtn = (act, label, extra = '') => `<button class="btn sm ${extra}" data-do="ea-act" data-id="${act}" data-price="${act}" data-ea="a-${act}">${label}${tag(act)}</button>`;
  const gate = () => view.querySelectorAll('[data-price]').forEach(b => { b.disabled = !affords(b.dataset.price); });
  const speed = () => { const v = G()?.set?.speed; return SPEEDS.some(s => s[0] === v) ? v : 10; };
  function setSpeed(v) { if (v > 1) before = v; if (G()?.set) G().set.speed = v; root?.querySelectorAll('[data-do="ea-speed"]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.id === v)); }
  const now = () => S.t + UI.frac;

  // ---- camera ----
  const minZ = () => Math.max(W / 3600, H / 1700), cityZ = () => Math.max(3, Math.min(W, H) / 62);
  // how much of the map the sheet is covering, so the camera can aim beside it
  function inset() { const side = $('side'); return shut ? [0, 0] : W >= 700 ? [side.offsetWidth, 0] : [0, side.offsetHeight]; }
  function bound() { const [ix, iy] = inset(); cam.z = Math.min(45, Math.max(minZ(), cam.z)); cam.x = Math.min(3600 - (W / 2 - ix) / cam.z, Math.max(W / 2 / cam.z, cam.x)); cam.y = Math.min(1700 - (H / 2 - iy) / cam.z, Math.max(H / 2 / cam.z, cam.y)); }
  function size() { const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr; cam.tz = Math.max(minZ(), cam.tz); cam.z = Math.max(minZ(), cam.z); bound(); }
  function zoomAt(f, x = W / 2, y = H / 2) { const wx = cam.x + (x - W / 2) / cam.z, wy = cam.y + (y - H / 2) / cam.z; cam.z = Math.min(45, Math.max(minZ(), cam.z * f)); cam.tz = cam.z; if (!follow) { cam.x = wx - (x - W / 2) / cam.z; cam.y = wy - (y - H / 2) / cam.z; } bound(); }
  function look(f, z) { follow = f; cam.tz = Math.max(minZ(), z || cam.z); }
  const fighter = key => { for (const b of S.battles) for (const f of b.f) if (f.key === key) return f; return null; };
  function target() {
    if (follow.type === 'at') return follow;
    if (follow.type === 'p') { const p = S.people[follow.id]; if (p.dead) return p.dead; if (p.away) return null; return fighter('p' + p.id) || { ...Sim.pos(p, now()) }; }
    if (follow.type === 'c') { const r = S.roster[follow.id]; return r?.st === 'earth' ? fighter(follow.id) || Sim.charPos(r, now()) : null; }
    const b = S.battles.find(q => q.id === follow.id); if (!b) return null;
    const up = b.f.filter(f => f.hp > 0), mean = k => up.length ? up.reduce((n, f) => n + f[k], 0) / up.length : b[k];
    return { x: mean('x'), y: mean('y') - 40 / cam.z };
  }
  function track(dt) {
    const k = still.matches ? 1 : 1 - Math.exp(-dt * 5), [ix, iy] = inset();
    let goal = follow && target();
    if (follow && !goal) follow = null;
    if (goal) {
      goal = { x: goal.x + ix / 2 / cam.z, y: goal.y + iy / 2 / cam.z };
      cam.x += (goal.x - cam.x) * k; cam.y += (goal.y - cam.y) * k;
      if (follow.type === 'at' && Math.abs(cam.z / cam.tz - 1) < 0.01 && Math.hypot(goal.x - cam.x, goal.y - cam.y) * cam.z < 1) follow = null;
    }
    const d = goal ? Math.hypot(goal.x - cam.x, goal.y - cam.y) : 0; // stay zoomed out until the target is close
    cam.z *= Math.pow(Math.max(minZ(), Math.min(cam.tz, d > 1 ? W / d : 99)) / cam.z, k); bound();
  }
  const goCity = c => look({ type: 'at', x: CITIES[c].x, y: CITIES[c].y }, cityZ());

  // ---- selection ----
  function show(name) { tab = name; shut = false; $('side').classList.remove('shut'); render(); view.scrollTop = 0; }
  function open(type, id) { sel = { type, id }; said = did = ''; if (type === 'p' || S.roster[id]?.st === 'earth') look({ type, id }, Math.max(cam.tz, 20)); show(type === 'p' ? 'person' : 'char'); }
  function watch(id) {
    const b = S.battles.find(q => q.id === id) || (S.lastBattle?.id === id ? S.lastBattle : null); if (!b) return false;
    hudEnd = 0; if (watching !== id) { before = speed() > 1 ? speed() : before; watching = id; }
    setSpeed(1); look(b.end ? { type: 'at', x: b.x, y: b.y } : { type: 'b', id }, Math.min(W, H) / 24); return true;
  }

  // ---- panels: html() draws, sig() says when a redraw is needed, tick() refreshes text without touching buttons ----
  const who = p => `<button class="item" data-do="ea-person" data-id="${p.id}"><span><b>${esc(p.name)}</b><small data-live="${p.id}"></small></span></button>`;
  const live = () => view.querySelectorAll('[data-live]').forEach(e => { const p = S.people[e.dataset.live]; e.textContent = (p.dead || p.away ? '' : Math.floor(Sim.age(p)) + ', ' + CITIES[p.city].name + '. ') + doing(p); });
  const doing = p => fighter('p' + p.id) ? 'Fighting' : Sim.status(p);
  const KEPT = { bed: 'Sick, in the infirmary', arena: 'In the arena of the Training Yard' };
  const card = (c, act, extra = '') => { const r = S.roster[c.key]; return `<button class="card r${c.rar}${r.st === 'out' ? ' gone' : ''}" data-ea="c-${c.key}" data-do="${act}" data-id="${c.key}" ${extra}><canvas width="160" height="170" data-art="legend:${c.key}"></canvas><b>${c.name}</b><small>${c.side === 'h' ? 'Hero' : 'Villain'}, level ${r.lvl}${act === 'ea-team' && Sim.abed(c.key) ? `<br>${KEPT[Sim.abed(c.key)]}` : ''}</small></button>`; };
  const owned = side => CHARS.filter(c => S.roster[c.key] && (!side || c.side === side));
  const bar = (id, label) => `<span>${label}</span><div class="bar"><i data-ea="${id}"></i></div><b class="num" data-ea="${id}n"></b>`;
  const setBar = (id, v) => { $(id).style.width = v + '%'; $(id).style.background = v < 30 ? 'var(--red)' : v < 55 ? '#e8930c' : '#3c7350'; $(id + 'n').textContent = Math.round(v); };
  const champOf = pid => Object.values(G()?.champs || {}).find(c => c.pid === pid);
  const kinOf = p => [...(p.partner != null ? [[p.partner, p.married ? 'Spouse' : 'Partner']] : []), ...p.parents.map(i => [i, 'Parent']), ...p.kids.map(i => [i, 'Child']), ...(p.friends || []).map(i => [i, 'Friend'])];
  const relList = p => { const rel = kinOf(p); return rel.length ? `<h3 class="h3">Family and friends</h3><div class="list">${rel.map(([i, r]) => { const q = S.people[i]; return `<button class="item" data-do="ea-person" data-id="${i}"><span><b>${esc(q.name)}</b><small>${r}${q.dead ? ', died' : q.away ? ', on the Stair' : ''}</small></span></button>`; }).join('')}</div>` : ''; };

  function personHtml() {
    const p = S.people[sel.id], a = Sim.age(p), c = p.away ? champOf(p.id) : null;
    const head = `<h2 class="h2">${esc(p.name)}</h2><p data-ea="sub"></p><p class="ea-now" data-ea="now"></p>
      <div class="row"><button class="btn sm" data-do="ea-follow" data-ea="fol" aria-pressed="${S.follows.includes(p.id)}">${S.follows.includes(p.id) ? 'Following' : 'Follow'}</button>${p.away ? '' : '<button class="btn sm" data-do="ea-locate" data-ea="loc">Find on map</button>'}${c ? `<button class="btn sm go" data-do="ea-champ" data-id="${c.id}">Their champion page</button>` : ''}</div>`;
    let body = '';
    if (p.away) body = '<p>They are somewhere on the Stair. No miracle from down here will reach them.</p>';
    else if (!p.dead) body = `<div class="ea-stats">${bar('mood', 'Mood')}${bar('hp', 'Health')}</div><p class="dim" data-ea="facts"></p><p class="ea-say" data-ea="overheard" hidden></p>
      <h3 class="h3">Talk</h3><p class="ea-say" role="status" data-ea="say"></p><div class="row">${[['day', 'How are you?'], ['news', 'What’s new?'], ['family', 'Who matters to you?'], ['heroes', 'Heard of any heroes?'], ['cheer', 'Say something kind']].map(([k, v]) => `<button class="btn sm ghost" data-do="ea-talk" data-id="${k}" data-ea="t-${k}">${v}</button>`).join('')}</div>
      <h3 class="h3">Meddle</h3><p class="dim" role="status" data-ea="did"></p><div class="row">${miracleBtn('heal', 'Heal')}${miracleBtn('gift', 'Give $500')}${a >= 18 ? (p.partner == null ? miracleBtn('match', 'Find them love') : '') + (p.power ? '' : miracleBtn('power', 'Grant powers')) : ''}${miracleBtn('smite', 'Smite (Dread)', 'danger')}</div>
      ${a >= 18 ? `${a < 68 ? `<div class="ea-pair"><select data-ea="job" aria-label="New job">${JOBS.map((j, i) => `<option value="${i}"${i === p.job ? ' selected' : ''}>${j[0]}</option>`).join('')}</select>${miracleBtn('job', 'Change job')}</div>` : ''}
      <div class="ea-pair"><select data-ea="move" aria-label="New city">${cityOpts(p.city)}</select>${miracleBtn('move', 'Move them')}</div>
      ${globalThis.Champs?.callNamed ? `<h3 class="h3">The Stair</h3><button class="btn go" data-do="ea-call" data-ea="call">Call by name<span class="ea-price">${UI.icon('sigil')}1<span class="sr"> sigil</span></span></button><p class="dim" data-ea="callwhy"></p>` : ''}` : ''}`;
    return head + body + relList(p) + '<h3 class="h3">Life so far</h3><ul class="ea-log" data-ea="log"></ul>';
  }
  function personTick() {
    const p = S.people[sel.id];
    $('sub').textContent = Math.floor(Sim.age(p)) + ' years old, ' + Sim.jobName(p).toLowerCase() + ', ' + CITIES[p.city].name; $('now').textContent = doing(p);
    const log = p.log.map(l => `<li>${esc(l[1])} <small class="dim">${when(l[0])}</small></li>`).join(''); if ($('log').dataset.was !== log) { $('log').innerHTML = log; $('log').dataset.was = log; }
    if (p.dead || p.away) return;
    setBar('mood', p.mood); setBar('hp', p.health);
    $('facts').textContent = 'Known for being ' + p.traits.join(' and ') + '. ' + (Sim.age(p) >= 18 ? 'Has $' + fmt(p.money) + '.' : '') + (p.power ? ' Has super strength.' : '') + (p.sick ? ' Has the plague.' : '');
    const missing = kinOf(p).some(([i]) => S.people[i].away);
    $('overheard').hidden = !missing; if (missing) $('overheard').textContent = 'Overheard: “' + (globalThis.Story?.bark?.(p.id) || '') + '”';
    $('say').textContent = said || 'Ask ' + first(p) + ' something.'; $('did').textContent = did;
    const call = view.querySelector('[data-ea="call"]');
    if (call) { const C = globalThis.Champs, why = (G()?.res.sigil || 0) < 1 ? 'You need a sigil. They are rare.' : C.beds && C.beds() >= C.cap() ? 'Your roster is full.' : ''; call.disabled = !!why; $('callwhy').textContent = why; }
    gate();
  }

  const views = {
    people: {
      sig: () => S.follows.join(),
      html: () => `<h2 class="h2">People</h2><p class="dim">Tap anyone on the map, or find them here.</p><input data-ea="q" type="search" placeholder="Search by name or city" aria-label="Search people by name or city" autocomplete="off">
        <div class="row ea-finds">${[['any', 'Surprise me'], ['happy', 'Happiest'], ['sad', 'Saddest'], ['old', 'Oldest'], ['rich', 'Richest'], ['young', 'Newest']].map(([k, v]) => `<button class="btn sm ghost" data-do="ea-find" data-id="${k}">${v}</button>`).join('')}</div>
        <div data-ea="found" class="list"></div><h3 class="h3">People you follow</h3><div class="list">${S.follows.map(i => who(S.people[i])).join('') || '<p class="empty">Nobody yet. Open a person and press Follow, and their life turns up in News.</p>'}</div>`,
      tick: live,
    },
    person: {
      sig: () => { const p = S.people[sel.id], a = Sim.age(p); return [p.id, !!p.dead, !!p.away, p.partner, p.married, p.kids.length, p.friends, p.city, a >= 18, a >= 68, p.power, S.follows.includes(p.id), kinOf(p).map(([i]) => (S.people[i].away ? 'a' : S.people[i].dead ? 'd' : '')).join()].join('|'); },
      html: personHtml, tick: personTick,
    },
    roster: {
      sig: () => Object.keys(S.roster).map(k => k + S.roster[k].lvl + S.roster[k].st).join(),
      html: () => `<h2 class="h2">Legends</h2><p class="dim">Send them down to walk the streets.</p>${owned().length ? '' : '<p class="empty">No Legend has answered you yet.</p>'}<button class="btn sm" data-do="ea-go" data-id="summon">Call for more</button>
        ${[['h', 'Heroes'], ['v', 'Villains']].map(([s, t]) => owned(s).length ? `<h3 class="h3">${t}</h3><div class="grid">${owned(s).map(c => card(c, 'ea-char')).join('')}</div>` : '').join('')}`,
    },
    char: {
      sig: () => { const r = S.roster[sel.id]; return [sel.id, r.lvl, r.st, r.battle, Sim.abed(sel.id)].join(); },
      html: () => {
        const c = CHAR[sel.id], r = S.roster[sel.id], p = Sim.power(sel.id), free = r.st !== 'out' && !r.battle && !Sim.abed(sel.id);
        return `<canvas class="ea-hero" width="300" height="315" data-art="legend:${c.key}"></canvas><h2 class="h2">${c.name}</h2><p>${RARITY[c.rar]} ${c.side === 'h' ? 'hero' : 'villain'}, level ${r.lvl}</p><p>“${c.line}”</p><p class="ea-now" data-ea="now"></p>
        <div class="ea-stats">${bar('chp', 'Health')}</div><p><b>${c.move}.</b> ${ABILITY[c.abil]}. Hits for about ${Math.round(p.pow)}, takes ${Math.round(p.hp)}.</p><p class="dim" data-ea="rec"></p>
        <h3 class="h3">${r.st === 'earth' ? 'Send somewhere else' : 'Send to Earth'}</h3><div class="ea-pair"><select data-ea="dest" data-city aria-label="City">${cityOpts(r.st === 'earth' ? r.city : city)}</select><button class="btn sm go" data-ea="send" data-do="ea-deploy" ${free ? '' : 'disabled'}>Send</button></div>
        <p class="dim">${c.side === 'h' ? 'Heroes help people around town and fly to any city under attack.' : 'Villains lurk, rob people, and attack within a few hours.'}</p>
        <div class="row">${r.st === 'earth' ? `<button class="btn sm" data-do="ea-locate" data-ea="loc">Find on map</button><button class="btn sm" data-do="ea-recall" data-ea="rcl" ${free ? '' : 'disabled'}>Call back</button>` : ''}<button class="btn sm ghost" data-do="ea-tab" data-id="roster">All Legends</button></div>`;
      },
      tick: () => { const r = S.roster[sel.id], f = fighter(sel.id); $('now').textContent = Sim.abed(sel.id) ? KEPT[Sim.abed(sel.id)] : r.st === 'ready' ? 'Ready, waiting for you' : r.st === 'out' ? r.did + ', back in ' + Math.max(1, Math.ceil((r.until - S.t) / 60)) + ' h' : r.did + ' (' + CITIES[r.city].name + ')'; setBar('chp', r.st === 'ready' ? 100 : r.st === 'out' ? 0 : 100 * (f ? f.hp / f.max : Math.min(1, r.hp / Sim.power(sel.id).hp))); $('rec').textContent = r.wins + ' wins, ' + r.losses + ' losses'; },
    },
    battle: {
      sig: () => S.battles.map(b => b.id).join() + Object.keys(S.roster).map(k => k + S.roster[k].st + S.roster[k].battle + Sim.abed(k)).join(),
      html: () => {
        const cards = s => owned(s).map(c => { const r = S.roster[c.key]; return card(c, 'ea-team', `aria-pressed="${team.has(c.key)}" ${r.st === 'out' || r.battle || Sim.abed(c.key) ? 'disabled' : ''}`); }).join('') || '<p class="dim">None yet.</p>';
        return `<h2 class="h2">Battle</h2>${S.battles.length ? `<h3 class="h3">Happening now</h3><div class="list">${S.battles.map(b => `<button class="item" data-do="ea-watch" data-id="${b.id}"><span><b>${CITIES[b.city].name}</b><small>${esc(b.f.map(f => f.name).join(', '))}</small></span></button>`).join('')}</div>` : ''}
        <h3 class="h3">Stage a battle</h3><p class="dim">At least one of each side. People nearby will run, and some will get hurt.</p><div class="ea-pair"><select data-ea="arena" data-city aria-label="City">${cityOpts(city)}</select><button class="btn sm go" data-do="ea-stage" data-ea="start">Fight</button></div><p class="dim" role="status" data-ea="did"></p>${owned().length ? '' : '<button class="btn sm" data-do="ea-go" data-id="summon">Call some fighters first</button>'}<h3 class="h3">Heroes</h3><div class="grid">${cards('h')}</div><h3 class="h3">Villains</h3><div class="grid">${cards('v')}</div>`;
      },
      tick: () => { $('did').textContent = did; },
    },
    events: {
      sig: () => String(city),
      html: () => `<h2 class="h2">Events</h2><p class="dim">Things that happen to a whole city at once.</p><div class="ea-pair"><select data-ea="evcity" data-city aria-label="City">${cityOpts(city)}</select><button class="btn sm" data-do="ea-gocity" data-ea="gc">Go there</button></div><p data-ea="cstat"></p>
        <div class="list">${[['festival', 'Throw a festival', 'Everyone awake goes out dancing. Fear drops.'], ['plague', 'Release a plague', 'Free, and remembered: Dread rises.'], ['meteor', 'Drop a meteor', 'Flattens several blocks. Free, and remembered: Dread rises.']].map(([k, t, d]) => `<button class="item" data-do="ea-event" data-id="${k}" data-price="${k}" data-ea="e-${k}"><span><b>${t}</b><small>${d}</small></span>${tag(k)}</button>`).join('')}</div>
        <h3 class="h3">This world</h3><p data-ea="wstat"></p><p class="dim">A person ages one year every 10 days.</p>`,
      tick: () => {
        let n = 0, m = 0, ill = 0; for (const p of S.people) if (!p.dead && !p.away && p.city === city) { n++; m += p.mood; if (p.sick) ill++; }
        $('cstat').textContent = `${fmt(n)} people, average mood ${Math.round(m / n)}, fear ${Math.round(S.cities[city].fear)}${G() ? ', belief ' + Math.round(G().belief[city]) : ''}${ill ? ', ' + ill + ' sick' : ''}.`;
        const s = S.stats; $('wstat').textContent = `${fmt(S.alive)} souls. So far: ${fmt(s.births)} births, ${fmt(s.deaths)} deaths, ${fmt(s.weddings)} weddings and ${fmt(s.battles)} battles.`; gate();
      },
    },
    news: {
      sig: () => '', html: () => '<h2 class="h2">News</h2><p class="dim">World events, plus everything that happens to people you follow.</p><div class="list" data-ea="feed" data-n="0"></div>',
      tick: () => { const f = $('feed'), n = +f.dataset.n; for (const x of S.news.filter(q => q.n > n).reverse()) { const b = document.createElement('button'), s = document.createElement('small'), t = document.createElement('span'); b.className = 'item'; b.dataset.do = 'ea-news'; b.dataset.id = x.n; t.textContent = x.text; s.textContent = `Day ${Math.floor(x.t / DAY) - 99}`; t.append(s); b.append(t); f.prepend(b); f.dataset.n = x.n; } while (f.children.length > 60) f.lastChild.remove(); },
    },
  };
  function render() {
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', !shut && b.dataset.id === ({ person: 'people', char: 'roster' }[tab] || tab));
    if (shut) { view.innerHTML = ''; sigNow = ''; return; }
    const v = views[tab], focus = document.activeElement?.dataset?.ea, top = view.scrollTop; view.innerHTML = v.html(); sigNow = v.sig(); v.tick?.(); gate(); UI.paint(view); view.scrollTop = top;
    if (focus) view.querySelector('[data-ea="' + focus + '"]')?.focus({ preventScroll: true });
  }
  function update() {
    const m = Sim.localMin(0) - DAY - Math.round(CITIES[0].lon * 4), lead = sel?.type === 'p' && follow?.type === 'p' ? S.people[sel.id].city : null, l = lead == null ? m : Sim.localMin(lead);
    const clock = `Day ${Math.floor(m / DAY) - 99}, ${String(Math.floor(l / 60) % 24).padStart(2, '0')}:${String(l % 60).padStart(2, '0')} ${lead == null ? 'London' : 'in ' + CITIES[lead].name}`;
    if ($('clock').textContent !== clock) $('clock').textContent = clock;
    const b = G()?.breach, soon = b && b.city != null && b.left > 0 && b.left <= MIN;
    $('warn').hidden = !(soon || S.battles.some(q => q.breach));
    if (!$('warn').hidden) $('warn').textContent = soon ? `Rift over ${CITIES[b.city].name} in ${Math.ceil(b.left / 1000)} s. Jump there` : 'A rift is open. Jump there';
    if (shut) return;
    if (views[tab].sig() !== sigNow) render(); else views[tab].tick?.();
  }

  // ---- battle bar ----
  function hud() {
    const box = $('hud'); let b = S.battles.find(q => q.id === watching);
    if (watching && !b) {
      b = S.lastBattle?.id === watching ? S.lastBattle : null;
      if (!hudEnd) hudEnd = performance.now() + 6000;
      if (!b || performance.now() > hudEnd) { watching = 0; hudEnd = 0; hudSig = ''; box.hidden = true; if (speed() === 1) setSpeed(before); return; }
    }
    if (!b) { box.hidden = true; return; }
    const s = b.id + b.f.map(f => f.key).join() + !!b.end; box.hidden = false;
    const col = c => `<div class="${c}">${b.f.filter(f => f.side === c).map(f => `<div class="f">${esc(f.name)}<div class="bar"><i data-f="${f.key}"></i></div></div>`).join('') || '<div class="f">No heroes yet</div>'}</div>`;
    if (s !== hudSig || !box.firstChild) { hudSig = s; box.innerHTML = `<div class="sides">${col('h')}${col('v')}</div><p></p>`; }
    for (const e of box.querySelectorAll('[data-f]')) { const f = b.f.find(q => q.key === e.dataset.f); if (f) e.style.width = 100 * f.hp / f.max + '%'; }
    const text = b.end ? { h: 'The heroes win.', v: 'The villains win.', draw: 'Nobody could finish it.', escape: 'No hero came. The villains left on their own.' }[b.end.res] + ` ${b.hurt} hurt, ${b.killed} killed.` + (b.end.reward ? ` +${b.end.reward} stardust.` : b.end.capped ? ' No stardust: one battle pays every ten minutes.' : '') : b.log[0] || '';
    const p = box.lastElementChild; if (p.textContent !== text) p.textContent = text;
  }
  function alerts() {
    for (const b of S.battles) {
      if (known.has(b.id)) continue; known.add(b.id);
      if (b.staged) continue;
      if (b.breach && speed() > 10) setSpeed(10); // or the whole fight is over in seconds
      const close = S.follows.map(i => S.people[i]).find(p => !p.dead && !p.away && p.city === b.city) || (follow?.type === 'c' && S.roster[follow.id]?.st === 'earth' && S.roster[follow.id].city === b.city);
      const legend = b.f.some(f => f.side === 'h' && f.pid == null);
      if ((close || legend && follow?.type === 'c' && b.f.some(f => f.key === follow.id)) && !watching) { watch(b.id); UI.toast(close?.name ? `${close.name} is in ${CITIES[b.city].name}, which is under attack.` : `${CITIES[b.city].name} is under attack.`); }
      else UI.toast(b.breach ? 'A rift is open over ' + CITIES[b.city].name + '.' : CITIES[b.city].name + ' is under attack.', { label: 'Watch', act: () => { if (!root?.isConnected) jump(); else if (!watch(b.id)) goCity(b.city); } });
    }
  }
  function jumpBreach() {
    const open = S.battles.find(b => b.breach);
    if (open) watch(open.id); else if (G()?.breach?.city != null) goCity(G().breach.city);
  }

  // ---- breaches: Meta counts them down and opens them; this only raises the alarm ----
  const jump = () => UI.go('earth', { breach: true });
  setTimeout(() => globalThis.Meta?.listeners?.push((type, d) => {
    if (type === 'breachSoon') UI.toast(`The sky is tearing over ${CITIES[d.city].name}.`, { label: 'Jump', act: jump });
  }), 0);

  // ---- actions ----
  const best = score => S.people.reduce((m, p) => !p.dead && !p.away && (!m || score(p) > score(m)) ? p : m, null);
  const FIND = { any: () => { let p; do p = S.people[Math.floor(Math.random() * S.people.length)]; while (p.dead || p.away); return p; }, happy: () => best(p => p.mood), sad: () => best(p => -p.mood), old: () => best(p => -p.born), young: () => best(p => p.born), rich: () => best(p => p.money) };
  async function callByName() {
    const p = S.people[sel.id];
    const left = kinOf(p).filter(([i, r]) => r !== 'Friend' && !S.people[i].dead && !S.people[i].away).map(([i, r]) => `${S.people[i].name} (${r.toLowerCase()}, ${Math.floor(Sim.age(S.people[i]))})`);
    const yes = await UI.confirm({ title: `Call ${first(p)}?`, text: left.length ? `${first(p)} goes up the Stair and leaves behind ${left.join(', ')}. If they fall there, they do not come back.` : `${first(p)} has no family on Earth to leave behind. If they fall on the Stair, they do not come back.`, yes: 'Call them' });
    if (!yes) return;
    const got = Champs.callNamed(p.id, Date.now());
    if (!got) { UI.toast(`${first(p)} could not be Called just now.`); return; }
    UI.save(); UI.refresh(); UI.toast(`${p.name} answered.`, { label: 'Meet them', act: () => UI.go('champ', { id: got[0].id }) });
  }
  const spent = () => { UI.refresh(); UI.save(); };
  const DO = {
    tab: id => { if (id === tab && !shut) { shut = true; $('side').classList.add('shut'); render(); } else show(id); },
    speed: id => { watching = +id === 1 ? watching : 0; setSpeed(+id); }, zin: () => zoomAt(1.6), zout: () => zoomAt(1 / 1.6), globe: () => { follow = { type: 'at', x: 2000, y: 760 }; cam.tz = minZ(); },
    belief: (id, b) => { beliefMap = !beliefMap; b.setAttribute('aria-pressed', beliefMap); },
    jump: jumpBreach, go: id => UI.go(id), champ: id => UI.go('champ', { id }),
    person: id => open('p', +id), char: id => open('c', id), find: id => open('p', FIND[id]().id), watch: id => watch(+id), gocity: () => goCity(city),
    locate: () => look({ type: sel.type, id: sel.id }, 22),
    follow: () => { const i = S.follows.indexOf(sel.id); if (i < 0) S.follows.push(sel.id); else S.follows.splice(i, 1); render(); },
    talk: id => { said = Sim.talk(sel.id, id); update(); },
    act: id => { const arg = id === 'job' ? $('job').value : id === 'move' ? $('move').value : null; did = Sim.interfere(sel.id, id, arg); spent(); update(); },
    call: callByName,
    deploy: () => { const c = +$('dest').value; if (Sim.deploy(sel.id, c)) { city = c; look({ type: 'c', id: sel.id }, cityZ()); UI.save(); render(); } },
    recall: () => { Sim.recall(sel.id); follow = null; render(); },
    team: (id, b) => { team.has(id) ? team.delete(id) : team.add(id); b.setAttribute('aria-pressed', team.has(id)); },
    stage: () => {
      const c = +$('arena').value, b = Sim.stage(c, [...team].filter(k => S.roster[k]));
      if (!b) { did = S.battles.some(q => q.city === c) ? CITIES[c].name + ' already has a battle going on. Pick another city.' : 'Pick at least one hero and one villain first.'; update(); return; }
      did = ''; city = c; team.clear(); known.add(b.id); shut = W < 700 || shut; $('side').classList.toggle('shut', shut); watch(b.id); render();
    },
    event: id => { if (Sim.event(id, city) === false) return UI.toast('Not enough faith for that.'); goCity(city); UI.toast(S.news[0].text); if (speed() > 10) setSpeed(10); else if (!speed()) setSpeed(1); spent(); update(); },
    news: id => { const r = S.news.find(n => n.n === +id); if (!r) return; const f = r.ref || {}; if (f.p != null) open('p', f.p); else if (f.c && S.roster[f.c]) open('c', f.c); else if (f.b && S.battles.some(b => b.id === f.b)) watch(f.b); else if (r.city != null) goCity(r.city); },
  };
  for (const k in DO) UI.on('ea-' + k, b => { if (root?.isConnected) DO[k](b.dataset.id, b); });

  // ---- map input ----
  function tap(sx, sy) {
    const x = cam.x + (sx - W / 2) / cam.z, y = cam.y + (sy - H / 2) / cam.z, z = cam.z; let hit = null, d = 24 / z;
    const size = Math.max(2, 30 / z), St = Draw.STAIR;
    for (const k in S.roster) { const r = S.roster[k]; if (r.st !== 'earth') continue; const a = fighter(k) || Sim.charPos(r, now()), q = Math.hypot(a.x - x, a.y - size / 2 - y); if (q < d) { d = q; hit = k; } }
    if (hit) return open('c', hit);
    if (Math.abs(x - St.x) < Math.max(Draw.stairWidth(z), 24 / z) && y > St.top - 20 && y < St.base + 30 / z) return UI.go('stair');
    const c = CITIES.findIndex(q => Math.abs(q.x - x) < Sim.SIZE / 2 + 12 / z && Math.abs(q.y - y) < Sim.SIZE / 2 + 12 / z);
    if (z < 1.5) { if (c >= 0) { city = c; goCity(c); } return; }
    d = 22 / z; hit = null;
    for (const p of S.people) { if (p.dead || p.away) continue; const a = Sim.pos(p, now()), q = Math.hypot(a.x - x, a.y - 0.45 - y); if (q < d) { d = q; hit = p.id; } }
    if (hit != null) open('p', hit);
  }
  function input() {
    const ptr = new Map(); let moved = 0, pinch = 0;
    const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } ptr.set(e.pointerId, local(e)); if (ptr.size === 1) moved = 0; pinch = 0; });
    canvas.addEventListener('pointermove', e => {
      const a = ptr.get(e.pointerId); if (!a) return; const b = local(e), dx = b[0] - a[0], dy = b[1] - a[1];
      if (ptr.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { follow = null; cam.tz = cam.z; cam.x -= dx / cam.z; cam.y -= dy / cam.z; bound(); } }
      ptr.set(e.pointerId, b);
      if (ptr.size === 2) { moved = 99; const [p, q] = [...ptr.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoomAt(d / pinch, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); pinch = d; }
    });
    const lift = e => { if (ptr.delete(e.pointerId) && e.type === 'pointerup' && !ptr.size && moved <= 6) tap(...local(e)); pinch = 0; };
    canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), ...local(e)); }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const d = 60 / cam.z, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (m) { follow = null; cam.x += m[0]; cam.y += m[1]; bound(); } else if (e.key === '+' || e.key === '=') zoomAt(1.3); else if (e.key === '-') zoomAt(1 / 1.3); else if (e.key === ' ') setSpeed(speed() ? 0 : before); else return; e.preventDefault();
    });
    root.addEventListener('change', e => { if (e.target.matches('select[data-city]')) { city = +e.target.value; if (e.target.dataset.ea === 'evcity') render(); } });
    view.addEventListener('input', e => {
      if (e.target.dataset.ea !== 'q') return; const q = e.target.value.trim().toLowerCase(), out = [];
      if (q.length > 1) for (const p of S.people) { if (!p.dead && (p.name + ' ' + CITIES[p.city].name).toLowerCase().includes(q)) { out.push(p); if (out.length === 25) break; } }
      $('found').innerHTML = q.length > 1 ? out.map(who).join('') || '<p>Nobody by that name is alive.</p>' : ''; live();
    });
  }

  function chatter() { // relatives of the Called talk about it in the street
    const out = [];
    for (const c of Object.values(G()?.champs || {})) {
      const p = c.pid != null && S.people[c.pid]; if (!p || !p.away) continue;
      for (const [i] of kinOf(p)) { const q = S.people[i]; if (!q.dead && !q.away && q.act !== 'sleep' && out.length < 8 && Sim.age(q) > 4) out.push({ id: i, text: globalThis.Story?.bark?.(i) || '' }); }
    }
    return out.filter(m => m.text);
  }

  function begin() {
    S = Sim.S; sel = follow = null; watching = 0; known.clear(); team.clear(); S.battles.forEach(b => known.add(b.id)); tab = 'people';
    if (!S.follows.length && S.t < 101 * DAY) { const p = S.people.find(q => q.city === 7 && !q.dead && !q.away && Sim.age(q) > 25 && Sim.age(q) < 40 && q.kids.length); if (p) S.follows.push(p.id); } // someone to watch from the first minute
    cam.tz = cam.z = 0.01; cam.x = 2200; cam.y = 760;
  }

  UI.screen('earth', {
    title: 'Earth',
    mount(el, args = {}) {
      el.innerHTML = `<div class="ea-root"><canvas class="ea-map" tabindex="0" role="application" aria-label="World map. Drag or use arrow keys to move, plus and minus to zoom, space to pause. The People panel finds anyone by name."></canvas>
        <div class="ea-top"><div class="ea-speed" role="group" aria-label="Speed of time">${SPEEDS.map(([v, s, t]) => `<button data-do="ea-speed" data-id="${v}" title="${t}" aria-label="${t}">${s}</button>`).join('')}</div><span class="ea-clock num" data-ea="clock"></span></div>
        <div class="ea-tools"><button class="btn sm" data-do="ea-zin" aria-label="Zoom in">+</button><button class="btn sm" data-do="ea-zout" aria-label="Zoom out">−</button><button class="btn sm" data-do="ea-globe">World</button><button class="btn sm" data-do="ea-belief" aria-pressed="${beliefMap}">Belief</button></div>
        <div class="ea-alert"><button class="btn sm danger" data-do="ea-jump" data-ea="warn" hidden></button><div class="ea-hud" data-ea="hud" hidden></div></div>
        <aside class="ea-side${shut ? ' shut' : ''}" data-ea="side" aria-label="Earth panels"><div class="ea-tabs" data-ea="tabs">${TABS.map(([k, s]) => `<button data-do="ea-tab" data-id="${k}">${s}</button>`).join('')}</div><div class="ea-view" data-ea="view"></div></aside></div>`;
      root = el.firstElementChild; canvas = root.querySelector('canvas'); g = canvas.getContext('2d'); view = $('view'); hudSig = ''; watching = 0;
      if (S !== Sim.S) begin();
      S.battles.forEach(b => { if (!b.breach) known.add(b.id); });
      input(); size(); resized = new ResizeObserver(size); resized.observe(canvas);
      setSpeed(speed()); render();
      if (args.person != null) open('p', +args.person);
      else if (args.legend && S.roster[args.legend]) open('c', args.legend);
      else if (args.city != null) goCity(+args.city);
      else if (args.breach) jumpBreach();
      update();
    },
    tick() {
      if (!root?.isConnected) return;
      if (S !== Sim.S) { begin(); size(); render(); }
      const at = performance.now();
      if (S.battles.length) alerts();
      if (at - talked > 4000) { talked = at; bubbles = chatter(); }
      track(Math.min(0.1, (at - (this.at || at)) / 1000)); this.at = at;
      const gb = G()?.breach;
      Draw.world(g, cam, W, H, dpr, now(), at, sel, { belief: G()?.belief, map: beliefMap, warn: gb && gb.left <= MIN ? gb.city : null, bubbles });
      hud();
      if (at - ticked > 250) { ticked = at; update(); }
    },
    refresh() { if (root?.isConnected) update(); },
    leave() { resized?.disconnect(); if (watching && speed() === 1) setSpeed(before); watching = 0; root = null; this.at = 0; },
  });
}
