// The Call and the Legends banner, and the ceremony both share. Also gives Summon.reveal to the opening.
{
  const S = () => Sim.S, G = () => Sim.S.g, still = matchMedia('(prefers-reduced-motion:reduce)');
  const sound = (n, o) => globalThis.Sound?.play?.(n, o), esc = s => UI.esc(s);
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  let root = null, tab = 'call';

  // ---- who they were: the line that makes a card a person ----
  function who(c) {
    const p = c.pid != null && S().people[c.pid];
    if (!p) return 'A legend of this world.';
    const city = Sim.CITIES[c.from.city].name, job = c.from.job, out = [!job || job === 'Looking for work' ? `Out of work in ${city}.` : `${job} in ${city}.`];
    const mate = p.partner != null && S().people[p.partner], kids = p.kids.filter(k => !S().people[k].dead).length;
    if (mate) out.push(`${p.married ? 'Married to' : 'Together with'} ${mate.name.split(' ')[0]}.`);
    if (kids) out.push(`${WORDS[kids] || kids} ${kids === 1 ? 'child' : 'children'}.`);
    if (!mate && !kids) { const f = p.friends.map(i => S().people[i]).find(q => q && !q.dead); out.push(f ? `Best friends with ${f.name.split(' ')[0]}.` : 'Lives alone.'); }
    return out.join(' ');
  }

  const suited = c => c.kind === 'soul' ? 'Good at: ' + Meta.suits(c).map(k => MetaData.POSTS.find(p => p.id === k).name.toLowerCase()).join(', ') + '.' : '';

  // ---- the ceremony: a beam in the colour of the best star, then each person in turn ----
  function reveal(got, { title = 'Someone answered', order = 'best-last', again } = {}) {
    const cards = got.map(r => ({ ...r, c: Champs.get(r.id) })).filter(r => r.c);
    if (order === 'best-last') cards.sort((a, b) => a.c.star - b.c.star);
    if (!cards.length) return Promise.resolve();
    return new Promise(done => {
      let i = 0, raf = 0, k = still.matches ? 1 : 0, fast = 1, last = 0, stage = 'pillar', grace = 0;
      const top = Math.max(...cards.map(r => r.c.star));
      const m = UI.modal({ cls: 'sc-rite', wide: true, onClose: () => { cancelAnimationFrame(raf); done(); }, html: '<div class="sc-stage"></div>' });
      const box = m.el.querySelector('.sc-stage');
      m.el.setAttribute('aria-label', title);
      function person() {
        const { c, isNew } = cards[i], rare = c.star >= 4 || c.pot >= 6;
        stage = 'person'; grace = performance.now() + 250; m.el.classList.toggle('sc-rare', rare); sound('call' + Math.min(7, c.star));
        box.innerHTML = `<div class="sc-person r${Math.min(4, c.star - 1)}">
          ${rare || c.heir ? `<p class="sc-shout">${c.heir ? `${esc(c.heir.of)}’s child` : c.star >= 4 ? 'Somebody extraordinary' : 'A rare gift'}</p>` : ''}
          <canvas class="sc-face" width="240" height="270" data-art="champ:${c.id}"></canvas>
          <div class="sc-about"><p>${cards.length > 1 ? `${i + 1} of ${cards.length}` : esc(title)}</p><h2 class="h1">${esc(c.name)}</h2>${UI.stars(c.star)}
          <p><span class="tag">${esc(HeroData.CLASSES[c.cls].name)}</span>${UI.marks(c)}${isNew ? '' : ' <span class="tag">Seen before</span>'}</p>
          <p class="sc-pot">${UI.grade(c)}<span>Potential: up to <b class="num">${UI.num(Champs.ceiling(c.id))}</b> power at ${c.pot} star${c.pot > 1 ? 's' : ''}.<br><small>Now ${UI.num(Champs.power(c.id))}. ${suited(c)}</small></span></p>
          <p class="sc-who">${esc(who(c))}</p><p class="sc-line">“${esc(c.heir?.line || Champs.line(c.id, 'call'))}”</p></div></div>
          <div class="row end">${cards.length > 1 ? '<button class="btn" data-skip>Skip</button>' : ''}<button class="btn go big" data-next>${i < cards.length - 1 ? 'Next' : 'Continue'}</button></div>`;
        UI.paint(box); box.querySelector('[data-next]').focus({ preventScroll: true }); m.el.scrollTop = 0;
      }
      function summary() {
        stage = 'summary'; m.el.classList.toggle('sc-rare', top >= 4); sound('claim');
        box.innerHTML = `<h2 class="h2">${esc(title)}</h2><div class="sc-hand">${cards.map((r, n) => `<div style="--i:${n}">${UI.champCard(r.c, { do: 'su-open', small: true })}</div>`).join('')}</div>
          <div class="row end">${again ? '<button class="btn" data-again>Call again</button>' : ''}<button class="btn go big" data-done>Done</button></div>`;
        UI.paint(box); box.querySelector('[data-done]').focus({ preventScroll: true }); m.el.scrollTop = 0;
      }
      const next = () => { if (++i < cards.length) person(); else if (cards.length > 1) summary(); else m.close(); };
      m.el.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (stage === 'pillar') { if (b?.hasAttribute('data-skip')) { cancelAnimationFrame(raf); if (cards.length > 1) summary(); else person(); } else fast = 4; return; }
        if (b?.hasAttribute('data-next')) next(); else if (b?.hasAttribute('data-skip')) summary(); else if (b?.hasAttribute('data-done')) m.close();
        else if (b?.hasAttribute('data-again')) { m.close(); again(); }
        else if (b?.dataset.do === 'su-open') m.close();
        else if (stage === 'person' && !b && performance.now() > grace) next();
      });
      if (k >= 1 || !globalThis.Art?.pillar) return person();
      box.innerHTML = `<canvas class="sc-beam"></canvas><p class="sr" aria-live="polite">The Call is going out.</p><div class="row end">${cards.length > 1 ? '<button class="btn sm" data-skip>Skip</button>' : ''}<button class="btn sm">Hurry</button></div>`;
      const cv = box.querySelector('canvas'), g = cv.getContext('2d');
      sound('charge');
      raf = requestAnimationFrame(function beam(at) {
        const dt = last ? Math.min(0.05, (at - last) / 1000) : 0; last = at; k += dt * fast / (top >= 5 ? 3.6 : 2.4);
        const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
        if (cv.width !== Math.round(w * d)) { cv.width = w * d; cv.height = h * d; }
        g.setTransform(d, 0, 0, d, 0, 0); Art.pillar(g, w, h, Math.min(1, k), top);
        if (k < 1.12) raf = requestAnimationFrame(beam); else person();
      });
    });
  }
  globalThis.Summon = { reveal, who };

  // ---- the banners ----
  const price = n => Math.round((n === 10 ? Balance.call.ten : Balance.call.one) * (1 - Math.max(-0.5, Math.min(0.5, globalThis.Meta?.effect?.('callDiscount') || 0))));
  const freeTen = () => G().floor.best >= 5 && !G().story?.flags?.freeTen;
  function odds() { // as Champs rolls them: the circle shifts a little at levels 5 and 10
    const o = Balance.call.odds.slice(), up = (G().build.circle >= 5) + (G().build.circle >= 10);
    o[0] -= 0.015 * up; o[2] += 0.01 * up; o[3] += 0.005 * up; return o;
  }
  function potOdds() { // F to S: the stars they arrive with plus the extra they were born with
    const out = Array(7).fill(0); odds().forEach((p, i) => Balance.call.extra.forEach((q, j) => { out[Math.min(6, i + j)] += p * q; })); return out;
  }
  const bars = rows => `<div class="sc-odds">${rows.map(([label, p, cls]) => `<span>${label}</span><i class="${cls}" style="width:${Math.max(3, p * 100 / 0.62)}%"></i><b class="num">${Math.round(p * 1000) / 10}%</b>`).join('')}</div>`;

  const shown = async (got, n) => { await reveal(got, { title: n === 1 ? 'Someone answered' : `${got.length} answered`, again: () => call(n) }); UI.refresh(); };
  async function call(n) {
    const cost = price(n);
    if (Champs.beds() + n > Champs.cap()) return UI.toast(`No room. ${Champs.beds()} of ${Champs.cap()} beds are taken. ${bedTip()}`);
    if (G().res.faith < cost) return UI.toast(`You need ${UI.num(cost - G().res.faith)} more faith.`, { icon: 'faith' });
    const got = Champs.call(n, Date.now());
    if (!got) return UI.toast('Nobody answered.');
    UI.save(); UI.refresh(); sound('coin'); await shown(got, n);
  }
  async function gift() {
    if (!freeTen()) return;
    const got = Champs.callFree(10, Date.now()); if (!got.length) return UI.toast('Nobody answered.');
    ((G().story ||= { flags: {}, seen: {} }).flags ||= {}).freeTen = 1;
    UI.save(); UI.refresh(); await shown(got, 10); // saved with the flag already set, so a reload can neither repeat nor lose it
  }

  const sealed = () => G().floor.best < Balance.legendFloor;
  async function legends(n) {
    if (sealed()) return;
    const got = Sim.pull(n);
    if (!got) return UI.toast('Not enough stardust. Floors pay it, every tenth one well.', { icon: 'dust' });
    const now = Date.now(); for (const x of got) Champs.addLegend(x.key, now);
    UI.save(); UI.refresh();
    const sorted = got.slice().sort((a, b) => Sim.CHAR[a.key].rar - Sim.CHAR[b.key].rar), top = Sim.CHAR[sorted[sorted.length - 1].key].rar;
    sound('call' + (3 + top));
    const m = UI.modal({ title: top === 3 ? 'A mythic answered' : top === 2 ? 'An epic arrived' : 'Legends answer', wide: true, cls: 'sc-rite' + (top >= 2 ? ' sc-rare' : ''), onClose: () => UI.refresh(),
      html: `<div class="sc-hand">${sorted.map((x, i) => { const c = Sim.CHAR[x.key]; return `<div style="--i:${i}"><div class="card r${c.rar}"><canvas width="160" height="180" data-art="legend:${esc(x.key)}"></canvas><b>${esc(c.name)}</b>${UI.stars(3 + c.rar)}<small>${x.fresh ? 'New champion' : 'Now level ' + x.lvl}</small></div></div>`; }).join('')}</div><button class="btn go big">Continue</button>` });
    const b = m.el.querySelector('.go'); b.focus({ preventScroll: true }); m.el.scrollTop = 0; b.onclick = m.close;
  }

  function byName() {
    const m = UI.modal({ title: 'Call by name', html: `<p>One sigil calls exactly the person you choose.</p><input type="search" aria-label="Search by name or city" placeholder="Search by name or city"><div class="list sc-found"></div>` });
    const q = m.el.querySelector('input'), out = m.el.querySelector('.sc-found');
    const ok = p => p && !p.dead && !p.away && Sim.age(p) >= 18;
    const list = () => {
      const t = q.value.trim().toLowerCase(), P = S().people;
      let found = [];
      if (t.length > 1) { for (const p of P) if (ok(p) && (p.name + ' ' + Sim.CITIES[p.city].name).toLowerCase().includes(t)) { found.push(p); if (found.length === 12) break; } }
      else found = S().follows.map(i => P[i]).filter(ok);
      out.innerHTML = found.map(p => `<button class="item" data-pid="${p.id}"><span><b>${esc(p.name)}</b><br><small>${Math.floor(Sim.age(p))}, ${esc(Sim.jobName(p).toLowerCase())}, ${esc(Sim.CITIES[p.city].name)}</small></span></button>`).join('')
        || `<p class="empty">${t.length > 1 ? 'No grown-up by that name is on Earth.' : 'People you follow on Earth show up here. Or type a name.'}</p>`;
    };
    q.addEventListener('input', list); list();
    out.addEventListener('click', async e => {
      const b = e.target.closest('[data-pid]'); if (!b) return;
      if (G().res.sigil < 1) return UI.toast('You have no sigils. Bosses and long errands bring them.', { icon: 'sigil' });
      if (Champs.beds() >= Champs.cap()) return UI.toast(`Every bed is taken. ${bedTip()}`);
      const p = S().people[b.dataset.pid];
      if (!await UI.confirm({ title: `Call ${p.name}?`, text: 'They leave their life today. If they fall on the Stair, they stay fallen.', yes: 'Call them' })) return;
      const got = Champs.callNamed(p.id, Date.now()); if (!got) return;
      m.close(); UI.save(); UI.refresh(); await reveal(got, { title: 'They heard you' }); UI.refresh();
    });
  }

  const bedTip = () => { const more = ['houses', 'barracks'].find(k => (G().build[k] || 0) < 10); return `${more ? `Raise the ${more === 'houses' ? 'Houses' : 'Barracks'}, or send` : 'Send'} someone home.`; };

  function markup() {
    const g = G(), faith = g.res.faith, room = Champs.cap() - Champs.beds();
    const tabs = `<div class="tabs">${[['call', 'The Call'], ['legends', 'Legends']].map(([k, v]) => `<button aria-selected="${tab === k}" data-do="su-tab" data-id="${k}">${v}</button>`).join('')}</div>`;
    if (tab === 'call' && globalThis.Opening?.owed?.()) return `${tabs}<div class="sc-banner sc-call"><div class="sc-hero"><h2 class="h1">The Call</h2><p>Three people, free. Each one has a life on Earth that will notice.</p></div>
        <div class="row sc-buy"><button class="btn go big sc-free" data-do="ch-first">Call three, free</button></div></div>`; // nothing else on offer, so no faith is spent before the gift
    if (tab === 'call') {
      return `${tabs}<div class="sc-banner sc-call"><div class="sc-hero"><h2 class="h1">The Call</h2><p>Faith goes up. An ordinary person comes to you, with their job, their people and their habits.</p></div>
        ${freeTen() ? '<div class="row sc-buy"><button class="btn go big sc-free" data-do="su-gift">Call ten, free<small>Your floor 5 gift</small></button></div>' : ''}
        <div class="row sc-buy"><button class="btn go big" data-do="su-call" data-id="1"${room < 1 ? ' disabled' : ''}>Call one<small>${UI.icon('faith')}${UI.num(price(1))}</small></button>
        <button class="btn big" data-do="su-call" data-id="10"${room < 10 ? ' disabled' : ''}>Call ten<small>${UI.icon('faith')}${price(10).toLocaleString('en')}</small></button></div>
        <p class="sc-note">${room < 1 ? `Every bed is taken. ${bedTip()}` : room < 10 ? `Room for ${room} more. Ten need ten beds.` : faith < price(1) ? `${UI.num(price(1) - faith)} more faith for the next Call.` : `${room} beds free.`}</p></div>
        <div class="sc-pair"><section class="panel"><h3 class="h3">Odds, every Call</h3>${bars(odds().map((p, i) => [`${i + 1} star`, p, 'r' + i]))}<h4>Potential</h4>${bars(potOdds().map((p, i) => [`Grade ${'FEDCBAS'[i]}`, p, 'r' + Math.max(0, i - 2)]).reverse())}
          <p>3 stars or better within <b>${Balance.call.pityThree - g.pity.three}</b> calls.<br>4 stars within <b>${Balance.call.pityFour - g.pity.four}</b>.</p></section>
        <section class="panel"><h3 class="h3">Call by name</h3><p>Spend a sigil and choose who. You have ${g.res.sigil}.</p><button class="btn" data-do="su-name">${UI.icon('sigil')} Choose a person</button></section></div>`;
    }
    const n = Object.keys(S().roster).length;
    if (sealed()) {
      const best = [...Sim.CHARS].sort((a, b) => b.rar - a.rar).slice(0, 5), pulls = Math.floor(S().dust / 100);
      return `${tabs}<div class="sc-banner sc-legends sc-sealed"><div class="sc-hero"><h2 class="h1">Legends</h2><p>Twenty-four names older than this world. They never die. They will not look at a god who has not reached floor ${Balance.legendFloor}.</p></div>
        <div class="sc-shades">${best.map(c => `<canvas width="160" height="180" data-art="legend:${esc(c.key)}" aria-hidden="true"></canvas>`).join('')}</div>
        <p class="sc-note">Sealed. Opens when floor ${Balance.legendFloor} is cleared. You are on floor ${g.floor.best + 1}.</p>
        <p class="sc-note">${UI.num(S().dust)} stardust saved${pulls ? `: ${pulls} pull${pulls > 1 ? 's' : ''} waiting` : ''}.${n ? ` ${n} already known to you, resting on Earth until then.` : ''}</p>
        <div class="row sc-buy"><button class="btn go big" data-do="ui-go" data-id="stair">Climb toward it</button></div></div>`;
    }
    return `${tabs}<div class="sc-banner sc-legends"><div class="sc-hero"><h2 class="h1">Legends</h2><p>Twenty-four names older than this world. They never die; a beating sends them home for six hours.</p></div>
      <div class="row sc-buy"><button class="btn go big" data-do="su-legend" data-id="1">Pull one<small>${UI.icon('dust')}100</small></button><button class="btn big" data-do="su-legend" data-id="10">Pull ten<small>${UI.icon('dust')}1,000</small></button></div>
      <p class="sc-note">${UI.num(S().dust)} stardust. ${n} of ${Sim.CHARS.length} found.</p></div>
      <div class="sc-pair"><section class="panel"><h3 class="h3">Odds, every pull</h3>${bars(Sim.ODDS.map((p, i) => [Sim.RARITY[i], p, 'r' + i]))}<p>Epic or better within <b>${Sim.PITY_EPIC - S().pity.epic}</b> pulls.<br>Mythic within <b>${Sim.PITY_MYTHIC - S().pity.mythic}</b>.</p></section>
      <section class="panel"><h3 class="h3">How it works</h3><p>Ten pulls always hold a hero and a villain. Meeting one again raises their level on Earth. Stardust comes from floors and can never be bought.</p></section></div>`;
  }
  const render = () => { if (root) UI.html(root, `<div class="sc-page">${markup()}</div>`); };

  UI.on('su-tab', b => { tab = b.dataset.id; render(); });
  UI.on('su-call', b => call(+b.dataset.id));
  UI.on('su-gift', gift);
  UI.on('su-legend', b => legends(+b.dataset.id));
  UI.on('su-name', byName);
  UI.on('su-open', b => UI.go('champ', { id: b.dataset.id }));
  UI.screen('summon', { title: 'The Call', mount(el, args) { root = el; tab = args?.tab || 'call'; if (G()) render(); }, state: () => ({ tab }), refresh: render, leave() { root = null; } });
}
