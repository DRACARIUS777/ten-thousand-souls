// The floating island: tap a building for its sheet, or a wandering champion for a word.
{
  const G = () => Sim.S.g, Meta = () => globalThis.Meta, Data = () => globalThis.MetaData, esc = s => UI.esc(s), sound = (n, o) => globalThis.Sound?.play?.(n, o);
  const KEYS = ['circle', 'barracks', 'yard', 'infirmary', 'forge', 'tavern', 'library', 'memorial', 'altar'];
  const nameOf = k => Data()?.BUILDINGS[k]?.name || k[0].toUpperCase() + k.slice(1), lvlOf = k => G().build[k] || 0, eff = n => Meta()?.effect?.(n) || 0, first = n => n.split(' ')[0];
  let root = null, cv = null, W = 0, H = 0, spots = {}, walkers = [], sheet = null, fx = null, t = 0, second = 0, bubble = null, ro = null, trip = null, hiring = null;
  const crew = new Set();

  const mins = ms => ms <= 0 ? 'done' : ms < 3600000 ? Math.ceil(ms / 60000) + ' min' : Math.floor(ms / 3600000) + ' h ' + Math.floor(ms % 3600000 / 60000) + ' min';
  const left = end => `<b data-left="${end}">${mins(end - Date.now())}</b>`;
  const face = c => `<canvas class="sc-thumb" width="48" height="54" data-art="champ:${c.id}"></canvas>`;
  const bar = v => `<span class="bar"><i style="width:${Math.min(100, v)}%"></i></span>`;
  const champRow = (c, text) => `<div class="item">${face(c)}<span class="sc-grow"><b>${esc(c.name)}</b><br><small>${text}</small></span></div>`;
  const spare = () => Champs.list(c => !G().party.includes(c.id) && !c.busy);

  // ---- what each building does, beyond its numbers ----
  const BODY = {
    circle: () => '<p><button class="btn go" data-sa="go" data-id="summon">Make a Call</button></p>',
    barracks: () => `<p>${Champs.beds()} of ${Champs.cap()} beds taken.</p><p><button class="btn" data-sa="go" data-id="champs">See who sleeps here</button></p>`,
    yard: () => `<p>Resting champions earn <b>${eff('yardXp')}</b> XP a minute.</p><div class="list">${spare().slice(0, 12).map(c => champRow(c, `Level ${c.lvl} ${bar(100 * c.xp / Champs.xpNeed(c.lvl))}`)).join('') || '<p class="empty">Everyone is busy.</p>'}</div>`,
    infirmary: () => { const now = Date.now(), sick = Champs.list(c => c.wound > now || c.away > now); const F = globalThis.Feel, t = F.today(now), b = F.beds();
      const ill = [...t.bed.map(c => champRow(c, `Sick, in bed. Well in ${left(c.sick)} <button class="btn sm ghost" data-sa="unbed" data-id="${c.id}">Get them up early</button>`)), ...t.sick.map(c => champRow(c, `Sick, and walking about. Well in ${left(c.sick)} <button class="btn sm" data-sa="bed" data-id="${c.id}"${b.used < b.all && c.busy !== 'exped' ? '' : ' disabled'}>Put to bed</button>`))];
      return `<p>${b.used} of ${b.all} sick beds taken. In bed they get well sooner and nobody catches it.</p><div class="list">${[...ill, ...sick.map(c => champRow(c, `Back in ${left(Math.max(c.wound, c.away))}`))].join('') || '<p class="empty">Every bed is made. Lovely.</p>'}</div>`; },
    forge: () => {
      const items = Object.values(G().gear).sort((a, b) => b.rar - a.rar || b.lvl - a.lvl), top = Math.min(HeroData.GEAR.maxLevel, eff('forgeMax') || HeroData.GEAR.maxLevel);
      const junk = items.filter(i => i.who == null && !i.lock && i.rar === 0);
      return `${junk.length ? `<p><button class="btn sm" data-sa="junk">Salvage ${junk.length} plain spare${junk.length > 1 ? 's' : ''}</button></p>` : ''}<div class="list">${items.map(it => { const c = HeroData.GEAR.cost(it.lvl, it.rar), who = it.who != null && Champs.get(it.who);
        return `<div class="item sc-gearrow r${it.rar}"><canvas class="sc-thumb" width="56" height="56" data-art="gear:${it.id}"></canvas><span class="sc-grow"><b>${esc(it.name)}</b> <small>+${it.lvl}${who ? ', ' + esc(first(who.name)) : ''}</small><br><small>${esc(globalThis.GearText?.(it) || '')}</small></span>
          <span class="row">${it.lvl < top ? `<button class="btn sm" data-sa="up" data-id="${it.id}">Improve: ${c.ore} ore, ${UI.num(c.faith)} faith</button>` : '<small>As fine as this forge can make it</small>'}${it.who == null ? `<button class="btn sm ghost" data-sa="salvage" data-id="${it.id}">Salvage</button>` : ''}</span></div>`; }).join('') || '<p class="empty">No gear yet. Floors drop it.</p>'}</div>`;
    },
    tavern: () => {
      const list = Champs.list().sort((a, b) => a.morale - b.morale), pairs = [];
      for (const a of list) for (const [id, v] of Object.entries(a.bonds)) { const b = Champs.get(+id); if (b && a.id < b.id && v > 0) pairs.push([a, b, v]); }
      return `<p>Morale comes back on its own, faster with a bigger tavern.</p><div class="list">${list.slice(0, 12).map(c => champRow(c, `Morale ${Math.round(c.morale)} ${bar(c.morale)}`)).join('')}</div>${pairs.length ? `<h3 class="h3">Friends</h3>${pairs.sort((a, b) => b[2] - a[2]).slice(0, 6).map(([a, b, v]) => `<p>${esc(first(a.name))} and ${esc(first(b.name))}${bar(v)}</p>`).join('')}` : ''}`;
    },
    library: () => `<p>Trade a learnt skill for a different one.</p><div class="list">${Champs.list().map(c => { const own = c.skills.filter(id => HeroData.SKILLS[id]?.kind === 'any'); return own.length ? champRow(c, own.map(id => `${esc(HeroData.SKILLS[id].name)} <button class="btn sm" data-sa="reroll" data-id="${c.id}" data-skill="${id}">Restudy: ${40 * c.star} essence</button>`).join(' ')) : ''; }).join('') || '<p class="empty">Nobody has a learnt skill yet. They come at 3 stars.</p>'}</div>`,
    memorial: () => `<p>${G().dead.length ? `${G().dead.length} name${G().dead.length > 1 ? 's' : ''} cut in the stone.` : 'The stone is blank.'} You hold ${G().res.echo} echo.</p><p><button class="btn" data-sa="names">Read the names</button></p>
      ${Meta()?.perkList ? `<h3 class="h3">What they left you</h3><div class="list">${Meta().perkList().map(p => `<div class="item"><span class="sc-grow"><b>${esc(p.name)}</b> <small>${p.lvl} of ${p.max}</small><br><small>${esc(p.text || p.blurb || '')}</small></span>${p.cost == null ? '<small>Complete</small>' : `<button class="btn sm" data-sa="perk" data-id="${p.id}"${p.can ? '' : ' disabled'}>${p.cost} echo</button>`}</div>`).join('')}</div>` : ''}`,
    altar: () => `<p class="gain">${UI.icon('faith')}<b>${(Meta()?.faithRate?.() || 0).toFixed(1)}</b> faith a minute while you play.</p><p>Gathers for up to <b>${8 + eff('offlineHours')} hours</b> while you are away.</p>`,
  };

  function sheetBody(k) {
    if (k === 'errands') return errands();
    if (k === 'staff') return staff();
    const lvl = lvlOf(k), b = Data()?.BUILDINGS[k], cost = lvl < 10 ? Balance.building(k, lvl) : null, no = Meta()?.canBuild ? Meta().canBuild(k) : 'The builders are not here yet.';
    return `<p class="dim">${esc(b?.blurb || '')}</p><section class="panel"><p><span class="tag">${lvl ? 'Level ' + lvl : 'Not built'}</span> ${esc(lvl ? b?.levels[lvl - 1] || '' : '')}</p>
      ${cost ? `<p><b>${lvl ? 'Next' : 'Once built'}:</b> ${esc(b?.levels[lvl] || '')}</p><p class="row">${UI.icon('faith')}<b>${UI.num(cost.faith)}</b>${UI.icon('ore')}<b>${UI.num(cost.ore)}</b><span class="sc-grow"></span><button class="btn go" data-sa="build"${no ? ' disabled' : ''}>${lvl ? 'Upgrade' : 'Build'}</button></p>${no ? `<p class="dim">${esc(no)}</p>` : ''}` : '<p>As grand as it gets.</p>'}</section>
      ${lvl ? BODY[k]() : ''}`;
  }
  // ---- staff ----
  function staff() {
    const M = Meta(), list = M.posts(), p = list.find(q => q.id === hiring);
    if (!p) return `<p class="dim">Whoever takes a post stays off the Stair. More stars do it better, and the right person half as well again.</p><div class="list">${list.map(q => `<div class="item">${q.who ? face(q.who) : `<canvas class="sc-thumb" width="56" height="56" data-art="building:${q.at}"></canvas>`}<span class="sc-grow"><b>${esc(q.name)}</b>${q.who ? ` <small>${esc(q.who.name)}</small>` : ''}<br><small>${esc(q.who ? q.text : q.open ? q.blurb : `Needs the ${nameOf(q.at)}.`)}</small></span>
      <span class="row">${q.who ? `<button class="btn sm ghost" data-sa="dismiss" data-id="${q.id}">Relieve</button>` : ''}<button class="btn sm${q.who ? '' : ' go'}" data-sa="hire" data-id="${q.id}"${q.open ? '' : ' disabled'}>${q.who ? 'Change' : 'Appoint'}</button></span></div>`).join('')}</div>`;
    // best first; between equals, whoever the Stair will miss least
    const can = Champs.list(c => c.kind === 'soul' && c.busy !== 'exped' && c.busy !== 'visit' && c !== p.who && !Champs.descending(c.id)).map(c => ({ c, v: Math.abs(M.postPower(c, p)), pw: Champs.power(c.id) })).sort((a, b) => b.v - a.v || a.pw - b.pw);
    return `<p class="dim">${esc(p.blurb)}</p><div class="list">${can.map(({ c }) => `<button class="item" data-sa="appoint" data-id="${c.id}">${face(c)}<span class="sc-grow"><b>${esc(c.name)}</b> ${UI.stars(c.star)}<br><small>${M.suits(c).includes(p.id) ? `<b>${p.jobs.includes(c.from.job) ? `Was a ${esc(c.from.job.toLowerCase())}.` : 'A natural.'}</b> ` : ''}${esc(p.say(M.postPower(c, p)))}${G().party.includes(c.id) ? ' Leaves the party.' : c.busy === 'post' ? ` Now the ${esc(M.postHeld(c.id).name.toLowerCase())}.` : ''}</small></span></button>`).join('') || '<p class="empty">Nobody is free. Call someone.</p>'}</div>
      <div class="row end"><button class="btn" data-sa="hire">Back</button></div>`;
  }
  // ---- expeditions ----
  function errands() {
    const M = Meta(); if (!M?.expedKinds) return '<p class="empty">The errand board is being nailed up. Come back shortly.</p>';
    const kinds = M.expedKinds(), out = G().exped, free = Champs.list(c => !c.busy && !c.sick && !(c.wound > Date.now()) && !(c.away > Date.now()) && !Champs.descending(c.id));
    return `<p class="dim">Safe work, real hours. Nobody is ever hurt on an errand.</p><div class="list">${out.map((e, i) => `<div class="item"><span class="sc-grow"><b>${esc(kinds.find(k => k.id === e.kind)?.name || e.kind)}</b><br><small>${e.champs.map(id => esc(first(Champs.get(id)?.name || ''))).join(', ')}. ${left(e.end)}</small></span><button class="btn sm go" data-sa="claim" data-id="${i}"${e.end > Date.now() ? ' disabled' : ''}>Collect</button></div>`).join('')}</div>
      <h3 class="h3">Send someone</h3><div class="list">${kinds.filter(k => k.unlocked).map(k => `<button class="item" aria-pressed="${trip === k.id}" data-sa="trip" data-id="${k.id}"><span><b>${esc(k.name)}</b> <small>${k.hours} h</small><br><small>${esc(k.text)}</small></span></button>`).join('')}</div>
      ${trip ? `<p>Choose up to three.</p><div class="list">${free.map(c => `<button class="item" aria-pressed="${crew.has(c.id)}" data-sa="crew" data-id="${c.id}">${face(c)}<span><b>${esc(c.name)}</b><br><small>${HeroData.CLASSES[c.cls].name}${G().party.includes(c.id) ? ', will leave the party' : ''}</small></span></button>`).join('') || '<p class="empty">Nobody is free.</p>'}</div><div class="row end"><button class="btn go" data-sa="send"${crew.size ? '' : ' disabled'}>Send ${crew.size || ''}</button></div>` : ''}`;
  }

  function redraw() { if (sheet) UI.html(sheet.body, sheetBody(sheet.k)); labels(); }
  function open(k) {
    sheet?.m.close(); hiring = null;
    const m = UI.modal({ title: k === 'errands' ? 'Errands' : k === 'staff' ? 'Staff' : nameOf(k), cls: 'sc-sheet', onClose: () => { if (sheet?.m === m) sheet = null; } });
    sheet = { k, m, body: m.el.querySelector('.body') }; redraw();
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-sa]'); if (b && !b.disabled && sheet) act(b); });
  }
  const spent = () => { sound('coin'); UI.save(); UI.refresh(); redraw(); };
  function act(b) {
    const id = b.dataset.id, a = b.dataset.sa, k = sheet.k;
    if (a === 'go') { sheet.m.close(); UI.go(id); }
    else if (a === 'names') { sheet.m.close(); UI.go('champs', { tab: 'fallen' }); }
    else if (a === 'build') {
      if (!Meta().build(k)) return;
      sheet.m.close(); sound('build'); fx = { k, at: t }; UI.save(); UI.refresh();
      UI.toast(`${nameOf(k)} is level ${lvlOf(k)}.`, { label: 'Open', act: () => open(k), icon: 'sanctum' });
    } else if (a === 'up') { const r = Champs.upgradeGear(+id); if (!r.ok) return UI.toast('Not enough ore or faith.', { icon: 'ore' }); sound('forge'); spent(); }
    else if (a === 'salvage' || a === 'junk') { const got = Champs.salvage(a === 'junk' ? Object.values(G().gear).filter(i => i.rar === 0).map(i => i.id) : [+id]); UI.fly(b, { ore: got }); sound('salvage'); spent(); }
    else if (a === 'reroll') {
      // shortcut: the swap lives here because Champs has no reroll of its own; move it there if anything else needs it
      const c = Champs.get(+id), cost = { essence: 40 * c.star }, pool = Champs.lessons(c);
      if (!pool.length || !Meta()?.pay?.(cost)) return UI.toast('Not enough essence.', { icon: 'essence' });
      const next = pool[Math.floor(Sim.rand() * pool.length)]; c.skills[c.skills.indexOf(b.dataset.skill)] = next;
      UI.toast(`${first(c.name)} now knows ${HeroData.SKILLS[next].name}.`); spent();
    } else if (a === 'perk') { if (Meta().buyPerk(id)) spent(); }
    else if (a === 'bed' || a === 'unbed') { if (a === 'bed') UI.toBed([+id]); else Feel.leaveBed(+id, Date.now()); sound('tap'); UI.save(); UI.refresh(); redraw(); }
    else if (a === 'hire') { hiring = id || null; redraw(); sheet.m.el.scrollTop = 0; }
    else if (a === 'appoint' || a === 'dismiss') { const no = Meta().appoint(a === 'dismiss' ? id : hiring, a === 'dismiss' ? null : +id); if (no) return UI.toast(no); hiring = null; sound('tap'); UI.save(); UI.refresh(); redraw(); sheet.m.el.scrollTop = 0; }
    else if (a === 'trip') { trip = id; redraw(); }
    else if (a === 'crew') { const n = +id; if (crew.has(n)) crew.delete(n); else if (crew.size < 3) crew.add(n); else UI.toast('Three at most.'); redraw(); }
    else if (a === 'send') { const no = Meta().sendExped(trip, [...crew], Date.now()); if (no) return UI.toast(no); trip = null; crew.clear(); sound('tap'); UI.save(); UI.refresh(); redraw(); }
    else if (a === 'claim') {
      const r = Meta().claimExped(+id, Date.now()); if (!r) return;
      UI.save(); UI.refresh(); redraw(); UI.reward(r.reward, r.name); UI.toast(r.story);
    }
  }

  // ---- the scene ----
  function layout() {
    if (!cv) return;
    const box = cv.parentElement; W = box.clientWidth; H = box.clientHeight; if (!W || !H) return;
    const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; cv.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    spots = globalThis.Art?.sanctumSpots?.(W, H) || Object.fromEntries(KEYS.map((k, i) => [k, { x: (i % 3) * W / 3, y: Math.floor(i / 3) * H / 3, w: W / 3, h: H / 3 }]));
    for (const b of box.querySelectorAll('.sc-spot')) { const s = spots[b.dataset.id]; if (s) Object.assign(b.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' }); }
    paint();
  }
  function labels() {
    if (!root) return;
    for (const b of root.querySelectorAll('.sc-spot')) {
      const k = b.dataset.id, lvl = lvlOf(k), can = Meta()?.canBuild?.(k) === '';
      UI.html(b, `<span>${esc(nameOf(k).replace('Calling ', '').replace('Training ', ''))} <b>${lvl || 'new'}</b>${can ? '<i class="badge" aria-label="can upgrade">+</i>' : ''}</span>`);
    }
  }
  function paint() {
    if (!cv || !W) return;
    const g = cv.getContext('2d'), A = globalThis.Art;
    A?.sanctum?.(g, G().build, W, H, t);
    const size = Math.max(38, Math.min(W, H) * 0.095);
    walkers.forEach((w, i) => {
      const c = Champs.get(w.id); if (!c) return;
      // each paces a short stretch of their own, so nobody needs a path finder
      const sp = 0.25 + (i % 3) * 0.08, a = t * sp + i * 2, x = W * w.x + Math.sin(a) * W * 0.06, y = H * w.y;
      const pose = { state: Math.abs(Math.cos(a)) > 0.35 ? 'walk' : 'idle', t: t + i, face: Math.cos(a) > 0 ? 1 : -1 };
      if (c.kind === 'legend') A?.legend?.(g, c.key, x, y, size, pose); else A?.soul?.(g, c.look, c.cls, c.star, x, y, size, pose);
      const s = w.el.style; s.transform = `translate(${x - 24}px,${y - size}px)`; s.height = size + 'px';
      // whoever strolls past the middle of a building or its name must not catch the tap meant for it
      s.pointerEvents = Object.values(spots).some(b => Math.abs(x - b.x - b.w / 2) < 24 + b.w * 0.15 && y > b.y + b.h * 0.35 && y - size < b.y + b.h + 12) ? 'none' : '';
      if (bubble?.id === w.id) bubble.el.style.transform = `translate(${Math.max(4, Math.min(W - 224, x - 110))}px,${Math.max(4, y - size - 12)}px) translateY(-100%)`;
    });
    if (fx && A?.fx) { const k = (t - fx.at) / 0.9, s = spots[fx.k]; if (k >= 1 || !s) fx = null; else { A.fx(g, 'levelup', s.x + s.w / 2, s.y + s.h * 0.6, k, s.w * 0.8); A.fx(g, 'burst', s.x + s.w / 2, s.y + s.h * 0.4, k, s.w * 0.6); } }
  }
  function say(id) {
    const c = Champs.get(id); if (!c) return;
    bubble?.el.remove(); const el = document.createElement('div'); el.className = 'sc-bubble'; el.setAttribute('role', 'status');
    el.innerHTML = `<b>${esc(first(c.name))}</b> ${esc(Champs.line(id, 'idle'))}`; cv.parentElement.append(el); sound('tap');
    bubble = { id, el, until: t + 4.5 }; paint();
  }

  function under() {
    const U = globalThis.Under; if (!U) return '';
    const why = U.open();
    return `<button class="btn" data-do="ui-go" data-id="under"${why ? ' disabled' : ''}>The Undercroft</button>${why ? `<small class="dim">${esc(why)}</small>` : ''}`;
  }
  UI.screen('sanctum', {
    title: 'Sanctum',
    mount(el, args) {
      root = el; t = 0; bubble = fx = null;
      const places = [[0.3, 0.52], [0.7, 0.5], [0.45, 0.68], [0.62, 0.72], [0.36, 0.34], [0.66, 0.33], [0.5, 0.45], [0.28, 0.72]];
      const out = spare().slice(0, 8);
      el.innerHTML = `<div class="sc-island"><canvas aria-hidden="true"></canvas>${KEYS.map(k => `<button class="sc-spot" data-do="sa-open" data-id="${k}"></button>`).join('')}${out.map(c => `<button class="sc-walker" data-do="sa-say" data-id="${c.id}" aria-label="Talk to ${esc(c.name)}"></button>`).join('')}</div>
        <div class="row sc-dock"><button class="btn go" data-do="sa-open" data-id="staff">Staff</button><button class="btn go" data-do="sa-open" data-id="errands">Errands</button><button class="btn" data-do="sa-list">All buildings</button>${under()}</div>`;
      cv = el.querySelector('canvas');
      walkers = out.map((c, i) => ({ id: c.id, x: places[i][0], y: places[i][1] + 0.08, el: el.querySelectorAll('.sc-walker')[i] }));
      labels(); ro = new ResizeObserver(layout); ro.observe(cv.parentElement); layout(); if (args?.sheet) open(args.sheet);
    },
    tick(dt) {
      t += dt; if (bubble && t > bubble.until) { bubble.el.remove(); bubble = null; }
      paint();
      if ((second += dt) < 1) return;
      second = 0; for (const e of document.querySelectorAll('[data-left]')) e.textContent = mins(e.dataset.left - Date.now());
    },
    refresh: redraw,
    leave() { ro?.disconnect(); sheet?.m.close(); root = cv = null; walkers = []; },
  });
  UI.on('sa-open', b => open(b.dataset.id));
  UI.on('sa-say', b => say(+b.dataset.id));
  UI.on('sa-list', () => {
    const m = UI.modal({ title: 'All buildings', html: `<div class="list">${KEYS.map(k => `<button class="item" data-k="${k}"><canvas class="sc-thumb" width="56" height="56" data-art="building:${k}"></canvas><span><b>${esc(nameOf(k))}</b><br><small>${lvlOf(k) ? 'Level ' + lvlOf(k) : 'Not built'}</small></span></button>`).join('')}</div>` });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { m.close(); open(b.dataset.k); } });
  });
}
