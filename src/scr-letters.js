// The post: an inbox on a desk. Story writes and applies the letters; this only shows them.
{
  const esc = s => UI.esc(s), G = () => globalThis.Sim?.S?.g, post = () => G()?.letters || [];
  let root = null, open = null, sig = '', shown = new Set();
  const q = s => root.querySelector(s);
  const ago = at => { const m = Math.max(0, Date.now() - at) / 60000; return m < 1 ? 'just now' : m < 60 ? Math.floor(m) + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago'; };
  const firstWords = l => l.body.replace(/\s+/g, ' ').slice(0, 60);

  function face(l) { // champions have portraits, residents a bust, offices a seal
    const { cid, pid } = l.from;
    if (cid != null && (G().champs[cid] || G().dead?.some(d => d.id === cid)) && l.family === 'request') return `<canvas class="ea-face" width="160" height="180" data-art="champ:${cid}"></canvas>`;
    if (pid != null && Sim.S.people[pid]?.look !== undefined) return `<canvas class="ea-face" width="120" height="120" data-bust="${pid}"></canvas>`;
    return `<span class="ea-face ea-seal" aria-hidden="true">${esc(l.from.name[0])}</span>`;
  }
  const busts = el => el.querySelectorAll('canvas[data-bust]').forEach(c => Draw.bust(c, Sim.S.people[c.dataset.bust]));

  // what a choice takes from you, said before you take it
  const stays = (l, fx) => fx.home && G().champs[l.from.cid] && Champs.stays(G().champs[l.from.cid]);
  function costs(fx, l) {
    const out = [];
    for (const k of ['faith', 'essence']) if (fx[k] < 0) out.push(`${UI.icon(k)}${-fx[k]} ${k}`);
    const c = G().champs[l.from.cid]; if (fx.news && !c) out.push('they are gone');
    else if (fx.news === 'visit') out.push(Life.canVisit(c.id) ? `away for ${Balance.life.visit} min` : Champs.stays(c) ? 'they do not want to go' : 'cannot go just now');
    else if (fx.news === 'hide') out.push('they may find out');
    if (fx.home) out.push(stays(l, fx) ? 'they do not want to go' : Champs.descending(l.from.cid) ? 'cannot go before the descent is over' : 'sends them home');
    return out.length ? `<span class="ea-cost">${out.join(' ')}</span>` : '';
  }
  const blocked = (l, fx) => fx.news === 'visit' && !Life.canVisit(l.from.cid) || ['faith', 'essence'].some(k => fx[k] < 0 && (G().res[k] || 0) < -fx[k]) || fx.home && (!G().champs[l.from.cid] || G().champs[l.from.cid].busy === 'exped' || Champs.descending(l.from.cid) || stays(l, fx));

  function paper() {
    const l = post().find(x => x.id === open), box = q('.ea-paper');
    root.classList.toggle('ea-reading', !!l);
    if (!l) { box.innerHTML = post().length ? '<p class="ea-blank">Pick a letter. They have been waiting politely.</p>' : ''; return; }
    box.innerHTML = `<button class="btn sm ea-back" data-do="ea-back">All letters</button><article class="ea-sheetpaper">
      <header>${face(l)}<div><h2 class="h2">${esc(l.title)}</h2><small>From ${esc(l.from.name)}${l.city != null && !l.from.name.includes(Sim.CITIES[l.city].name) ? ', ' + Sim.CITIES[l.city].name : ''}, ${ago(l.at)}</small>${l.about ? `<small class="ea-about">${esc(l.about)}</small>` : ''}</div></header>
      <div class="ea-body">${l.body.split('\n\n').map(t => `<p>${esc(t)}</p>`).join('')}</div>
      <p class="ea-sign">${esc(l.from.name)}</p></article>
      ${l.chosen == null ? `<div class="ea-answers">${l.choices.map((c, i) => `<button class="btn" data-do="ea-answer" data-id="${i}" ${blocked(l, c.fx) ? 'disabled' : ''}><span>${esc(c.label)}</span>${costs(c.fx, l)}</button>`).join('')}</div>`
        : `<p class="ea-answered">You answered: <b>${esc(l.choices[l.chosen].label)}</b></p>`}`;
    UI.paint(box); busts(box);
  }
  function list() {
    const box = q('.ea-inbox');
    const letters = post().slice().reverse();
    box.innerHTML = letters.length ? '<h2 class="h2">Letters</h2>' + letters.map(l => `<button class="ea-env${l.read ? '' : ' unread'}${shown.has(l.id) ? '' : ' arrive'}" data-do="ea-open" data-id="${l.id}"${l.id === open ? ' aria-current="true"' : ''}>
      ${face(l)}<span><b>${esc(l.from.name)}</b><strong>${esc(l.title)}</strong><small${l.about ? ' class="ea-about"' : ''}>${l.about ? esc(l.about) : esc(firstWords(l)) + '…'}</small></span>${l.read ? '' : '<i class="tag">New</i>'}</button>`).join('')
      : '<div class="ea-none"><h2 class="h2">No post yet</h2><p>They have not worked out where you live. Climb a little, Call somebody, and give it a few minutes. Somebody always has a husband, a mother, or a complaint.</p><button class="btn go" data-do="ui-go" data-id="stair">To the Stair</button></div>';
    letters.forEach(l => shown.add(l.id));
    UI.paint(box); busts(box);
  }
  function render(force) {
    const now = post().map(l => l.id + +l.read + l.chosen).join() + '|' + open + '|' + Math.floor(G()?.res.faith / 5) + '|' + Math.floor(G()?.res.essence / 5);
    if (!force && now === sig) return;
    const lettersChanged = force || now.split('|').slice(0, 2).join() !== sig.split('|').slice(0, 2).join(), was = document.activeElement?.dataset;
    sig = now;
    if (lettersChanged) { list(); paper(); if (was?.do) root.querySelector(`[data-do="${was.do}"][data-id="${was.id}"]`)?.focus({ preventScroll: true }); return; }
    const l = post().find(x => x.id === open); // only money moved: touch the buttons, do not rebuild them
    if (l && l.chosen == null) root.querySelectorAll('[data-do="ea-answer"]').forEach(b => { b.disabled = !!blocked(l, l.choices[b.dataset.id].fx); });
  }
  function read(id) {
    open = id; const l = post().find(x => x.id === id);
    if (l && !l.read) { l.read = true; UI.refresh(); UI.save(); }
    render(); q('.ea-paper').scrollTop = 0;
  }

  UI.on('ea-open', b => root && read(b.dataset.id));
  UI.on('ea-back', () => { if (root) { open = null; render(); } });
  UI.on('ea-answer', b => {
    if (!root) return;
    if (!Story.choose(open, +b.dataset.id, Date.now())) { UI.toast('You cannot afford that answer just now.'); return; }
    globalThis.Sound?.play?.('tap'); UI.save(); UI.refresh(); render();
  });
  UI.screen('letters', {
    title: 'Letters',
    mount(el, args = {}) {
      el.innerHTML = '<div class="ea-desk"><div class="ea-inbox"></div><div class="ea-paper"></div></div>';
      root = el.firstElementChild; open = null; sig = '';
      if (args.id) read(args.id); else render(true);
    },
    refresh() { if (root?.isConnected) render(); },
    leave() { root = null; },
  });

  // a new letter taps you on the shoulder wherever you are (except mid-battle)
  setTimeout(() => globalThis.Meta?.listeners?.push((type, d) => {
    if (type === 'found') { const c = Champs.get(d.id); return c && UI.toast(`${c.name.split(' ')[0]} has found out about ${d.name}, and that you knew.`, { label: 'See', act: () => UI.go('champ', { id: d.id }) }); }
    if (type !== 'letter' || UI.current === 'battle' || UI.current === 'letters') return;
    const l = post().find(x => x.id === d.id);
    if (l) UI.toast(`A letter from ${l.from.name}.`, { label: 'Read', icon: 'letters', act: () => UI.go('letters', { id: l.id }) });
  }), 0);
}
