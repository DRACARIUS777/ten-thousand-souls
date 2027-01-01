// Screens, navigation, HUD, dialogs and the other pieces every screen shares.
const UI = (() => {
  const $ = id => document.getElementById(id), S = () => globalThis.Sim?.S, G = () => S()?.g, Art = () => globalThis.Art, Meta = () => globalThis.Meta, Snd = () => globalThis.Sound;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const screens = {}, actions = {};
  let cur = null, el = null, dirty = false, seen = null, args = null, trail = []; // trail: the places behind this one, for the Back button
  const boxes = new Set(); // open dialogs
  const NAV = [['earth', 'Earth'], ['sanctum', 'Sanctum'], ['stair', 'Stair'], ['champs', 'Champs'], ['summon', 'Call'], ['goals', 'Goals'], ['letters', 'Letters']];
  const NEEDS = { sanctum: 1, summon: 1, letters: 2, goals: 3 }; // best floor cleared before a place opens
  const TRACKS = { earth: 'earth', sanctum: 'sanctum', stair: 'sanctum', champs: 'sanctum', champ: 'sanctum', summon: 'summon', under: 'sanctum', goals: 'sanctum', letters: 'sanctum' };
  const CURRENCY = { faith: 'Faith', essence: 'Essence', ore: 'Ore', sigil: 'Sigils', echo: 'Echo', dust: 'Stardust' };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function num(n) {
    n = Math.floor(+n || 0); const a = Math.abs(n); if (a < 1000) return String(n);
    const [d, u] = a < 1e6 ? [1e3, 'k'] : a < 1e9 ? [1e6, 'M'] : [1e9, 'B'], v = n / d;
    return (Math.abs(v) < 100 ? Math.floor(v * 10) / 10 : Math.floor(v)) + u;
  }
  // two numbers to compare: written out in full when rounding would make different ones look the same
  const pair = (a, b) => num(a) === num(b) && Math.floor(a) !== Math.floor(b) ? [a, b].map(n => String(Math.floor(n))) : [num(a), num(b)];
  const icon = name => `<span class="ic ic-${name}" aria-hidden="true">${Art()?.icon?.(name) || ''}</span>`;
  // potential as a letter: F can never pass one star, S can reach seven
  const grade = c => c.pot ? `<span class="pot p${c.pot}" role="img" aria-label="Potential ${'FEDCBAS'[c.pot - 1]}" title="Potential: can reach ${c.pot} stars">${'FEDCBAS'[c.pot - 1]}</span>` : '';
  const stars = (n, max = n) => `<span class="stars s${n}" role="img" aria-label="${n} of ${max} stars">${'★'.repeat(n)}<i>${'★'.repeat(Math.max(0, max - n))}</i></span>`;

  const marks = c => { const a = globalThis.HeroData.ADEPT[globalThis.Champs.adept(c)]; return (a ? ` <span class="tag">Adept at ${a[0]}</span>` : '') + (s => s ? ` <span class="tag">${s === 'nowhere' ? 'Nowhere else to be' : 'Here to stay'}</span>` : '')(globalThis.Champs.stays(c)); };

  // how they are today, as tags
  const feels = c => (globalThis.Feel?.of(c) || []).map(f => ` <span class="tag feel${f.bad ? ' low' : ''}">${esc(f.name)}</span>`).join('');

  function toBed(ids) { // to the infirmary, and say what that leaves empty
    const g = G(), F = globalThis.Feel, was = g.party.length, posts = Object.keys(g.staff || {}); let no = '';
    for (const id of ids) no = F.toBed(id, Date.now()) || no;
    const gone = posts.filter(p => g.staff[p] == null).map(p => MetaData.POSTS.find(q => q.id === p).name.toLowerCase()), free = was - g.party.length;
    const said = [no, free && `The party has ${free} empty place${free > 1 ? 's' : ''} now.`, gone.length && `Nobody works as the ${gone.join(' or the ')} now.`].filter(Boolean).join(' ');
    if (said) toast(said);
    api.save();
  }

  function champCard(c, o = {}) {
    const cls = globalThis.HeroData?.CLASSES?.[c.cls]?.name || c.cls || '', state = c.died ? 'Fallen' : c.busy === 'exped' ? 'Away' : c.busy === 'bed' ? 'Infirmary' : c.busy === 'visit' ? 'At home' : c.busy === 'post' ? Meta().postHeld(c.id)?.name || '' : c.busy === 'arena' ? 'Arena' : c.wound > Date.now() ? 'Wounded' : c.away > Date.now() ? 'Away' : !G()?.party?.includes(c.id) && globalThis.Champs?.training?.(c) ? 'Yard' : '';
    return `<button type="button" class="card champ r${Math.max(0, Math.min(4, c.star - 1))}${o.small ? ' small' : ''}${c.died ? ' gone' : ''}" data-do="${esc(o.do || 'ui-champ')}" data-id="${esc(c.id)}"${o.sel === undefined ? '' : ` aria-pressed="${!!o.sel}"`}>
      <canvas width="160" height="180" data-art="champ:${esc(c.id)}"></canvas>${c.died ? '' : grade(c)}<b>${esc(c.name)}</b>${stars(c.star)}${o.small ? '' : `<small>Level ${c.lvl} ${esc(cls)}${!c.died && globalThis.Champs?.adept?.(c) ? ', adept' : ''}${c.died || !globalThis.Champs?.rank ? '' : Champs.green(c) >= 0.1 ? ', green' : Champs.rank(c) ? ', ' + HeroData.RANKS[Champs.rank(c)][0].toLowerCase() : ''}</small>`}${state ? `<em class="tag">${state}</em>` : ''}</button>`;
  }

  function paintOne(c) {
    const [kind, ...rest] = c.dataset.art.split(':'), id = rest.join(':'), g2 = () => c.getContext('2d'), A = Art(), w = c.width, h = c.height, pose = { state: 'idle', t: 0, face: 1 };
    if (kind === 'champ') { const champ = G()?.champs?.[id] || G()?.dead?.find(d => String(d.id) === id); if (champ) A?.portrait?.(c, champ); return; }
    if (kind === 'gear') { const item = G()?.gear?.[id]; if (item) A?.gear?.(c, item); return; }
    const x = g2(); x.clearRect(0, 0, w, h);
    if (kind === 'ledger') A?.ledger?.(c, id);
    else if (kind === 'enemy') A?.enemy?.(x, id, w / 2, h * 0.95, h * 0.8, pose);
    else if (kind === 'building') A?.building?.(x, id, G()?.build?.[id] || 0, w / 2, h * 0.95, h * 0.85, 0);
    else if (kind === 'legend') { if (A?.legend) A.legend(x, id, w / 2, h * 0.95, h * 0.84, pose); else if (globalThis.Sim?.CHAR[id]) globalThis.Draw?.hero(x, Sim.CHAR[id], w / 2, h * 0.95, h * 0.84); }
  }
  function paint(root) {
    if (!root) return;
    for (const c of root.matches?.('canvas[data-art]') ? [root] : root.querySelectorAll('canvas[data-art]')) try { paintOne(c); } catch (e) { console.warn('art', c.dataset.art, e); }
  }

  // Re-render only when the markup differs, and give focus back to the same control.
  function html(node, markup) {
    if (node._html === markup) return false;
    // every data attribute has to match: a near match could be a button that spends something else
    const at = node.contains(document.activeElement) && document.activeElement.dataset, mark = at && (at.do || at.sa || at.h) && JSON.stringify(at);
    node._html = markup; node.innerHTML = markup; paint(node);
    if (mark) [...node.querySelectorAll('[data-do],[data-sa],[data-h]')].find(n => JSON.stringify(n.dataset) === mark)?.focus({ preventScroll: true });
    return true;
  }

  // ---- screens and navigation ----
  const floor = () => G()?.floor?.best || 0;
  const unlocked = name => !G() || floor() >= (NEEDS[name] || 0) || (name === 'letters' && G().letters?.length > 0);
  // how: 'top' forgets the way here (the nav bar), 'swap' puts this in place of what is shown, a number is where to scroll to (coming back)
  function go(name, to, how) {
    const s = screens[name]; if (!s) { toast('That place is not open yet.'); return false; }
    if (how === 'top') trail = [];
    else if (cur && how === undefined && api.current !== 'battle') {
      const i = trail.findLastIndex(p => p.name === name), plain = !Object.keys(to || {}).some(k => k !== 'do' && k !== 'id');
      if (i >= 0 && name !== 'champ' && plain) { to = trail[i].args; how = trail[i].top; trail.length = i; } // on the way already: that is going back
      else if (name !== api.current || name === 'champ') { trail.push({ name: api.current, args: { ...args, ...cur.state?.() }, top: el.scrollTop }); if (trail.length > 20) trail.shift(); }
    }
    while (name !== 'champ' && trail.length && trail[trail.length - 1].name === name) trail.pop(); // out of a fight and into the place it began: Back must not lead here again
    try { cur?.leave?.(); } catch (e) { console.error(e); }
    for (const close of [...boxes]) close(); // a dialog belongs to the place it was opened in
    api.earthOn = true; api.current = name; cur = s; args = to;
    el = document.createElement('div'); el.className = 'screen s-' + name; $('screen').replaceChildren(el);
    s.mount(el, to); paint(el); if (how > 0) el.scrollTop = how;
    $('nav').querySelector(`[data-id="${name}"]`)?.classList.remove('fresh');
    $('title').textContent = s.title || 'Ten Thousand Souls'; document.body.dataset.screen = name;
    if (name !== 'earth') globalThis.Story?.unlock?.(name); // once per world: a note, never a pop-up
    api.track = TRACKS[name] || api.track; if (TRACKS[name]) Snd()?.music?.(api.track);
    hud(); return true;
  }
  function behind() { // what the Back button is called, or nothing
    const last = trail[trail.length - 1]; if (!last) return '';
    return last.name === 'champ' ? globalThis.Champs?.get(+last.args?.id)?.name.split(' ')[0] || 'Back' : NAV.find(n => n[0] === last.name)?.[1] || screens[last.name].title;
  }
  function back(otherwise = 'earth') {
    const p = trail.pop(); if (!p) return api.go(otherwise, undefined, 'top');
    return api.go(p.name, p.args, p.top || 0);
  }
  function refresh() { try { cur?.refresh?.(); } catch (e) { console.error(e); } paint(el); hud(); }

  // ---- HUD: built once, then only text and visibility change, so nothing is rebuilt under a finger ----
  function hud() {
    const g = G(), wallet = $('wallet');
    if (!wallet.firstChild) wallet.innerHTML = Object.entries(CURRENCY).map(([k, label]) => `<span class="cur" data-cur="${k}" title="${label}">${icon(k)}<b class="num">0</b><span class="sr">${label}</span></span>`).join('');
    for (const e of wallet.children) {
      const k = e.dataset.cur, v = k === 'dust' ? S()?.dust : g?.res?.[k], b = e.querySelector('b'), text = num(v);
      e.hidden = v == null || (!v && (k === 'sigil' || k === 'echo' || k === 'ore'));
      if (b.textContent !== text) b.textContent = text;
    }
    let goal = null; try { goal = Meta()?.nextGoal?.(); } catch (e) { console.warn(e); }
    $('goal').hidden = !goal;
    if (goal) $('goal').classList.toggle('done', !!goal.done);
    if (goal) { $('goal').firstElementChild.textContent = goal.done ? 'Claim reward' : 'Next goal'; $('goaltext').textContent = goal.title; $('goalnum').textContent = !goal.done && goal.need > 1 ? `${num(goal.have)}/${num(goal.need)}` : ''; $('goalbar').style.width = Math.min(100, 100 * goal.have / (goal.need || 1)) + '%'; $('goal').title = goal.text || ''; }
    const text = behind(), b = $('back'); b.hidden = !text || api.current === 'battle';
    if (text && b.lastElementChild.textContent !== text) b.lastElementChild.textContent = text;
    const n = notes().length + extra.length, nb = $('notes'); nb.hidden = !n || api.current === 'battle'; if (n) nb.lastElementChild.textContent = n;
    nav();
  }
  function nav() {
    const bar = $('nav');
    if (!bar.firstChild) bar.innerHTML = NAV.map(([k, label]) => `<button data-do="ui-go" data-id="${k}" hidden>${icon(k)}<span>${label}</span><i class="badge" hidden></i></button>`).join('');
    let badges = {}; try { badges = Meta()?.badges?.(Date.now()) || {}; } catch (e) { console.warn(e); }
    const open = new Set();
    for (const b of bar.children) {
      const k = b.dataset.id, n = badges[k] || 0, i = b.lastElementChild, show = !!screens[k] && unlocked(k);
      b.hidden = !show; if (show) open.add(k);
      i.hidden = !n; i.textContent = k === 'sanctum' || k === 'goals' ? '!' : n > 9 ? '9+' : n; // nine buildings or rewards are one errand, not nine
      const here = api.current === k || (k === 'champs' && api.current === 'champ') || (k === 'sanctum' && api.current === 'under') || (k === 'stair' && api.current === 'battle');
      if (here) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      if (show && seen && !seen.has(k)) { b.classList.add('fresh'); }
    }
    if (open.size) seen = open;
  }

  // ---- overlays ----
  const lift = e => { try { e.hidePopover(); e.showPopover(); } catch { /* no popover support: stays in the page flow */ } }; // above any open dialog
  function toast(text, o = {}) {
    const box = $('toasts'), d = document.createElement('div'); d.className = 'toast'; d.innerHTML = (o.icon ? icon(o.icon) : '') + `<span>${esc(text)}</span>`;
    if (o.label) { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = o.label; b.onclick = () => { d.remove(); o.act?.(); }; d.append(b); }
    box.append(d); while (box.children.length > 2) box.firstChild.remove(); lift(box); setTimeout(() => d.remove(), o.label ? 6000 : 3500);
  }
  function modal({ title, html = '', cls = '', onClose, wide } = {}) {
    const d = document.createElement('dialog'); d.className = `modal ${wide ? 'wide ' : ''}${cls}`;
    d.innerHTML = `${title ? `<h2 class="h2">${esc(title)}</h2>` : ''}<button class="x" aria-label="Close">×</button><div class="body">${html}</div>`;
    if (title) d.setAttribute('aria-label', title);
    let done = false;
    const close = () => { if (done) return; done = true; boxes.delete(close); d.close(); d.remove(); onClose?.(); };
    boxes.add(close);
    d.querySelector('.x').onclick = close;
    d.addEventListener('cancel', e => { e.preventDefault(); close(); }); d.addEventListener('close', close);
    d.addEventListener('pointerdown', e => { d.downOut = e.target === d; }); d.addEventListener('click', e => { if (e.target === d && d.downOut && !d.classList.contains('scene')) close(); }); // a scene can open under a finger: there a tap outside only moves the text on
    document.body.append(d); d.showModal(); paint(d);
    return { el: d, close };
  }
  function confirm({ title, text, yes = 'Yes', danger } = {}) {
    return new Promise(ok => {
      let answer = false;
      const m = modal({ title, html: `<p>${esc(text)}</p><div class="row end"><button class="btn" data-no>Not now</button><button class="btn ${danger ? 'danger' : 'go'}" data-yes>${esc(yes)}</button></div>`, onClose: () => ok(answer) });
      m.el.querySelector('[data-no]').onclick = m.close; m.el.querySelector('[data-yes]').onclick = () => { answer = true; m.close(); };
      m.el.querySelector('[data-no]').focus();
    });
  }

  // Visual-novel box. Lines are {who, text, mood?, art?}; art is any canvas[data-art] value.
  let talking = Promise.resolve();
  function scene(lines) {
    return talking = talking.then(() => new Promise(done => {
      if (!lines?.length) return done();
      let i = 0, shown = 0, timer = 0, text = '';
      const m = modal({ cls: 'scene', onClose: () => { clearInterval(timer); done(); }, html: `<div class="who"></div><div class="talk"><b class="name"></b><p class="line" aria-hidden="true"></p><p class="sr" aria-live="polite"></p><div class="row end"><button class="btn sm ghost" data-skip>Skip</button><button class="btn go" data-next>Next</button></div></div>` });
      const q = s => m.el.querySelector(s), line = q('.line'), next = q('[data-next]');
      const finish = () => { clearInterval(timer); timer = 0; line.textContent = text; };
      function say() {
        const l = lines[i], art = l.art || (!l.who || l.who === 'Ledger' ? `ledger:${l.mood || 'plain'}` : null);
        q('.who').innerHTML = art ? `<canvas width="200" height="220" data-art="${esc(art)}"></canvas>` : `<span class="initial">${esc(String(l.who)[0])}</span>`; paint(q('.who'));
        q('.name').textContent = l.who || 'Ledger'; text = l.text; q('.sr').textContent = `${l.who || 'Ledger'}: ${text}`;
        next.textContent = i === lines.length - 1 ? 'Done' : 'Next';
        clearInterval(timer); shown = 0; if (still.matches) return finish();
        line.textContent = ''; timer = setInterval(() => { line.textContent = text.slice(0, shown += 2); if (shown >= text.length) finish(); }, 30);
      }
      const advance = () => { if (timer) finish(); else if (++i < lines.length) say(); else m.close(); };
      q('.x').hidden = true; q('[data-skip]').onclick = m.close;
      m.el.addEventListener('click', e => { if (!e.target.closest('button:not([data-next])')) advance(); }); // tap anywhere in the box
      next.focus(); say();
    }));
  }

  function fly(from, res) {
    const layer = $('flies'), a = from?.getBoundingClientRect?.() || { x: innerWidth / 2, y: innerHeight / 2, width: 0, height: 0 };
    hud();
    for (const k in res || {}) {
      const to = document.querySelector(`#wallet [data-cur="${k}"]`); if (!to || !(res[k] > 0)) continue;
      to.hidden = false;
      const pop = () => { to.classList.remove('pop'); void to.offsetWidth; to.classList.add('pop'); Snd()?.play?.('coin', { vol: 0.5 }); };
      if (still.matches) { pop(); continue; }
      const b = to.getBoundingClientRect(), x0 = a.x + a.width / 2 - 12, y0 = a.y + a.height / 2 - 12, x1 = b.x + 2, y1 = b.y + 2;
      for (let i = 0, n = Math.min(8, Math.ceil(Math.sqrt(res[k]))); i < n; i++) {
        const c = document.createElement('span'); c.className = 'coin'; c.innerHTML = icon(k); layer.append(c);
        const sx = x0 + Math.cos(i * 2.4) * (30 + i * 7), sy = y0 + Math.sin(i * 2.4) * (30 + i * 7);
        c.animate([{ transform: `translate(${x0}px,${y0}px) scale(.4)` }, { transform: `translate(${sx}px,${sy}px) scale(1.4)`, offset: 0.3 }, { transform: `translate(${x1}px,${y1}px) scale(.8)` }], { duration: 650, delay: i * 55, easing: 'cubic-bezier(.45,0,.7,1)', fill: 'both' }).onfinish = () => { c.remove(); pop(); };
      }
    }
    lift(layer);
  }
  function reward(res, title = 'Yours now') {
    return new Promise(done => {
      const got = Object.entries(res || {}).filter(([k, v]) => CURRENCY[k] && v > 0);
      Snd()?.play?.('claim');
      const m = modal({ title, cls: 'prize', onClose: done, html: `<div class="loot">${got.map(([k, v], i) => `<div style="--i:${i}">${icon(k)}<b class="num">+${num(v)}</b><small>${CURRENCY[k]}</small></div>`).join('') || '<p>Nothing but the story.</p>'}</div><button class="btn go big">Take it</button>` });
      const take = m.el.querySelector('.go'); take.focus();
      take.onclick = () => { fly(take, Object.fromEntries(got)); m.close(); };
    });
  }

  // What Ledger has to say waits behind the Notes button, so nothing ever opens by itself under a finger.
  const notes = () => globalThis.Story?.waiting?.() || [];
  const extra = []; // notes that are not scenes, as ready markup; gone after a reload
  const note = html => { extra.push(html); hud(); };
  function read() {
    const ids = notes(), more = extra.splice(0); if (!ids.length && !more.length) return;
    modal({ title: 'Notes from Ledger', cls: 'notes', html: `<canvas class="noteface" width="200" height="220" data-art="ledger:plain"></canvas><div class="list">${more.map(h => `<div class="note">${h}</div>`).join('')}${ids.map(id => `<div class="note">${Story.scene(id).map(l => `<p>${l.who && l.who !== 'Ledger' ? `<b>${esc(l.who)}:</b> ` : ''}${esc(l.text)}</p>`).join('')}</div>`).join('')}</div>` });
    for (const id of ids) Story.heard(id, Date.now());
    api.save(); hud();
  }
  // 'sanctum:forge' is the Sanctum with the forge open
  const follow = (where, to) => { const [name, sheet] = where.split(':'); return api.go(name, sheet ? { ...to, sheet } : to); };
  // show a scene now; null if there is no such scene
  function tell(id) {
    const lines = globalThis.Story?.scene?.(id);
    return lines?.length ? scene(lines).then(() => { globalThis.Story.heard(id, Date.now()); api.save?.(); }) : null; // saved, or a reload would tell it again
  }

  // ---- settings ----
  function settings() {
    const set = G()?.set || {};
    const m = modal({ title: 'Settings', html: `<label class="field">Sound<input type="range" min="0" max="1" step="0.05" data-set="sfx" value="${set.sfx ?? 0.7}"></label>
      <label class="field">Music<input type="range" min="0" max="1" step="0.05" data-set="music" value="${set.music ?? 0.4}"></label>
      <label class="check"><input type="checkbox" data-set="shake"${set.shake === false ? '' : ' checked'}> Screen shake in battle</label>
      <p class="dim">Your world is saved in this browser only.</p><button class="btn" data-new>Start a new world</button>` });
    m.el.addEventListener('input', e => { const k = e.target.dataset.set, s = G()?.set; if (!k || !s) return; s[k] = k === 'shake' ? e.target.checked : +e.target.value; Snd()?.volume?.(s.sfx, s.music); });
    m.el.addEventListener('change', () => api.save());
    const b = m.el.querySelector('[data-new]'); let armed = false;
    b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Yes, erase this world for good'; b.classList.add('danger'); return; } m.close(); api.newWorld(); };
  }

  Object.assign(actions, { 'ui-settings': settings, 'ui-back': () => back(), 'ui-notes': read, 'ui-go': b => b.closest('#nav') ? api.go(b.dataset.id, undefined, 'top') : follow(b.dataset.id, { ...b.dataset }), 'ui-champ': b => api.go('champ', { id: b.dataset.id }), 'ui-goal': () => {
    const q = Meta()?.nextGoal?.(); if (!q) return;
    if (!q.done) return q.go && follow(q.go);
    const got = Meta().claimMain(); if (got) { api.save(); Snd()?.play?.('claim'); fly($('goal'), got); toast(`${q.title}: done.`); refresh(); }
  } });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-do]'); if (!b || b.disabled) return;
    const fn = actions[b.dataset.do]; if (!fn) return;
    if (b.closest('#nav,#hud,.modal')) Snd()?.play?.('tap'); b.classList.remove('fresh'); fn(b, e);
  });

  // main.js calls this once, after every screen file has registered
  function start() {
    Meta()?.listeners?.push(() => { dirty = true; });
    const first = ['earth', ...Object.keys(screens)].find(n => screens[n]);
    if (first) go(first); else { $('screen').innerHTML = '<p class="empty">The world is turning, but there is no window onto it yet.</p>'; hud(); }
  }
  // called a few times a second by the main loop
  function pulse() { if (dirty && api.current !== 'battle') { dirty = false; refresh(); } else hud(); }

  const api = { behind, note,
    earthOn: true, busy: false, tell, frac: 0, current: null, track: 'earth',
    screen: (name, def) => { screens[name] = def; }, on: (name, fn) => { actions[name] = fn; },
    tick: (dt, now) => cur?.tick?.(dt, now), go, back, follow, refresh, pulse, start, unlocked,
    esc, num, pair, stars, grade, marks, feels, toBed, icon, champCard, paint, html, toast, modal, confirm, scene, reward, fly,
    save: () => {}, newWorld: () => {}, adopt: () => {}, // filled in by main.js, which owns storage
  };
  return api;
})();
globalThis.UI = UI;
if (typeof module !== 'undefined') module.exports = UI;
