// The Undercroft screen. Under keeps the run in S.g.under, so what shows here is worked out from that alone.
{
  const G = () => Sim.S.g, U = () => globalThis.Under, D = () => globalThis.UnderData, esc = s => UI.esc(s), sound = n => globalThis.Sound?.play?.(n);
  const INK = '#2a2233', ROMAN = ['', 'I', 'II', 'III'];
  const KIND = { fight: 'Fight', elite: 'Big one', story: 'Strange room', rest: 'Rest', forge: 'Forge', shrine: 'Shrine', boss: 'Bottom' };
  const COIN = { faith: 'faith', essence: 'essence', ore: 'ore', dust: 'stardust' };
  let root = null, note = null, last = null, party = null, view = '';

  // ---- drawings ----
  const svg = (box, body, cls = '') => `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false" stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  // a filled shape is a piece of paper with a light cut edge; only a shape without a fill is a drawn line
  const cut = (fill, w) => fill === 'none' || !w ? `fill="${fill}" stroke-width="${w}"` : `class="cut" fill="${fill}" stroke="rgba(255,255,255,.32)" stroke-width="1.5"`;
  const P = (d, fill = 'none', w = 4) => `<path d="${d}" ${cut(fill, w)}/>`;
  const C = (x, y, r, fill, w = 4) => `<circle cx="${x}" cy="${y}" r="${r}" ${cut(fill, w)}/>`;
  const R = (x, y, w, h, fill, r = 3, sw = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${cut(fill, sw)}/>`;
  const EMBLEM = {
    // Oru: an oven with its door open
    oru: R(30, 12, 16, 22, '#8d5a44', 2) + R(12, 30, 76, 62, '#e8a27c', 10, 5) + P('M26 82V60a24 22 0 0 1 48 0v22z', INK) + P('M50 80c-22 0-20-20-8-28 0 9 4 10 6 11-4-18 6-28 14-36-2 14 13 22 12 36-1 11-9 17-24 17z', '#e3a72f') + P('M50 80c-9 0-9-10-2-16 0 6 4 6 5 6 0-6 2-9 6-12 0 8 6 10 6 13 0 6-6 9-15 9z', '#b8392b', 3),
    // Mell: a folded blanket with a heart patch
    mell: R(10, 58, 80, 30, '#e2e8dc', 13, 5) + R(14, 32, 72, 30, '#8fd3c4', 13, 5) + P('M22 68v12M78 68v12', 'none', 3) + P('M50 56C30 42 34 22 46 26q4 2 4 7 0-5 4-7c12-4 16 16-4 30z', '#b8392b') + P('M20 40h8M72 40h8', 'none', 3),
    // Vint: a coin and a die
    vint: C(40, 44, 32, '#e3a72f', 5) + C(40, 44, 22, 'none', 3) + P('M31 34l9 22 9-22', 'none', 6) + `<g transform="rotate(14 68 70)">${R(50, 52, 36, 36, '#f3f5ec', 7, 5)}${[[59, 61], [68, 70], [77, 79]].map(([x, y]) => C(x, y, 3.5, INK, 0)).join('')}</g>`,
    // The Quiet One: a hood with nothing in it but one eye
    quiet: P('M50 6C22 16 14 46 14 92q18-8 36 0 18-8 36 0C86 46 78 16 50 6z', '#8b79ad', 5) + P('M50 24c-16 8-21 26-20 48q20-10 40 0c1-22-4-40-20-48z', INK) + P('M36 48q14-12 28 0-14 11-28 0z', '#f3f5ec', 2) + P('M50 41v14', 'none', 5),
    // Hask: a squat stone in a ring of thorns
    hask: P('M20 62L6 56l14-6M26 36l-10-13 17 3M50 24l2-16 9 15M74 34l15-11-6 17M82 60l13 1-12 9', '#7d9a52') + P('M20 90l4-48 18-18h22l14 16 4 50z', '#a9b0a0', 5) + P('M24 66q26 12 54-4M28 46q22 10 46-2', 'none', 6) + P('M42 90l4-14h10l6 14', INK, 3),
  };
  const emblem = (god, cls = 'un-emblem') => svg('0 0 100 100', EMBLEM[god], cls);
  const boonMark = d => d.duo ? `<span class="un-pair">${d.gods.map(g => emblem(g)).join('')}</span>` : emblem(d.god);

  const ROOM = {
    fight: P('M22 16l48 56M78 16L30 72', 'none', 9) + P('M54 80l24-22M22 58l24 22M70 70l12 14M30 70L18 84', 'none', 8),
    elite: P('M22 14q-10 30 14 36M78 14q10 30-14 36', 'none', 10) + C(50, 58, 28, '#b8392b', 5) + P('M36 50l10 6M64 50l-10 6M38 74q12-10 24 0', 'none', 5),
    story: P('M14 26q18-10 36 2 18-12 36-2v50q-18-10-36 2-18-12-36-2z', '#f3f5ec', 5) + P('M50 28v50', 'none', 4) + P('M23 40l17 4M23 54l17 4M60 44l17-4M60 58l17-4', 'none', 3),
    rest: P('M50 12c2 18 22 24 20 44-1 14-10 22-20 22s-20-8-20-22c0-10 7-16 10-22 2 8 6 9 8 10-4-12-2-22 2-32z', '#e3a72f', 5) + P('M20 88l60-12M20 76l60 12', 'none', 8),
    forge: P('M16 40h58q14 0 14-8v14q-6 14-26 14l4 12h10v14H26V72h10l4-12Q20 58 16 40z', '#a9b0a0', 5) + P('M34 14l24 20M50 12l-18 18', 'none', 8),
    shrine: P('M20 88V40L50 12l30 28v48z', '#8a3f75', 5) + C(50, 50, 13, '#e3a72f', 4) + P('M14 90h72M50 63v24', 'none', 6),
    boss: P('M50 12c-24 0-34 16-34 34 0 12 6 18 12 22v18h44V68c6-4 12-10 12-22 0-18-10-34-34-34z', '#e2e8dc', 5) + C(36, 46, 9, INK, 0) + C(64, 46, 9, INK, 0) + P('M42 86V74M58 86V74M50 56l-5 9h10z', 'none', 4),
  };
  const room = (k, cls = 'un-ico') => svg('0 0 100 100', ROOM[k], cls);

  function doorArt() {
    const stair = Array.from({ length: 6 }, (_, i) => P(`M${112 + i * 14} ${150 + i * 16}h${176 - i * 28}v16h-${176 - i * 28}z`, ['#a9b5ac', '#b3a283', '#9a8a6e', '#7f715c', '#65594a', '#4c4339'][i], 3)).join('');
    const arch = Object.keys(EMBLEM).map((g, i) => { const a = Math.PI * (0.93 - i * 0.215), x = 200 + Math.cos(a) * 116, y = 120 - Math.sin(a) * 90; return C(x, y, 21, '#e2e8dc', 4) + `<g transform="translate(${x - 16} ${y - 16}) scale(.32)">${EMBLEM[g]}</g>`; }).join('');
    return svg('0 0 400 250', R(0, 0, 400, 250, '#7a5a45', 0, 0) + P('M0 60q100-18 200 0t200-6M0 130q120 16 210-4t190 8', 'none', 3) + P('M66 250V112C66 44 126 14 200 14s134 30 134 98v138z', '#a9b5ac', 5) + P('M100 250V124c0-48 44-66 100-66s100 18 100 66v126z', INK) + stair +
      P('M74 158h20M306 178h22M82 210l18 8M318 220l-20 10', 'none', 4) + arch + P('M28 250l12-70 14 70z', '#7d9a52', 3) + P('M372 250l-14-52-12 52z', '#7d9a52', 3), 'un-doorart');
  }

  // a small picture for the left page of the storybook
  function vignette(kind) {
    const lamp = P('M36 40q0-26 14-26t14 26', 'none', 5) + R(32, 40, 36, 40, '#e3a72f', 8, 5) + P('M28 40h44M28 80h44M50 48v24', 'none', 5);
    return svg('0 0 200 220', R(4, 4, 192, 212, '#2a7f86', 6, 4) + P('M30 216V96q0-64 70-64t70 64v120z', '#1d5f70', 4) + P('M4 176h60v18h30v18h102v4H4z', '#a9b5ac', 4) + `<g transform="translate(46 70) scale(1.1)">${ROOM[kind] || lamp}</g>` + C(34, 40, 3, '#f3f5ec', 0) + C(168, 60, 4, '#f3f5ec', 0) + C(150, 30, 2, '#f3f5ec', 0), 'un-vignette');
  }

  // ---- the strip that never leaves ----
  const health = hp => hp ? Math.max(1, Math.round(hp * 100)) + '% health' : 'down';
  function strip(r) {
    const faces = r.party.map(id => { const c = Champs.get(id), hp = r.hp[id] || 0; return c ? `<button class="un-face${hp ? '' : ' down'}" data-do="un-party" data-id="${id}" aria-label="${esc(c.name)}, ${health(hp)}"><canvas width="96" height="108" data-art="champ:${id}"></canvas><span class="bar"><i style="width:${Math.round(hp * 100)}%"></i></span></button>` : ''; }).join('');
    const boons = r.boons.map(b => { const d = D().BOONS[b.id]; return `<button class="un-chip g-${d.duo ? 'duo' : d.god}" data-do="un-boon" data-id="${b.id}" aria-label="${esc(d.name)}, ${d.duo ? 'duo' : 'tier ' + b.tier}">${boonMark(d)}${d.duo ? '' : `<b>${ROMAN[b.tier]}</b>`}</button>`; }).join('');
    const curses = r.curses.map(id => `<button class="un-curse" data-do="un-curse" data-id="${id}">${esc(D().CURSES[id].name)}</button>`).join('');
    return `<header class="un-strip"><div class="un-bar"><span class="un-where">Room <b class="num">${Math.max(1, r.step + 1)}</b> of 9${r.depth ? `, depth ${r.depth}` : ''}</span><button class="btn sm ghost" data-do="un-leave">Climb out</button></div>
      <div class="un-bar un-scroll">${faces}<span class="un-sep"></span>${boons || '<span class="dim">No boons yet.</span>'}${curses}</div></header>`;
  }

  // ---- door ----
  function today() {
    const u = G().under, full = Balance.under.fullRuns, done = u?.day === new Date().toISOString().slice(0, 10) ? u.done : 0;
    return { left: Math.max(0, full - done), full };
  }
  function door() {
    const why = U().open(), u = G().under || { depth: 0, best: 0, met: {} }, now = Date.now(), max = Champs.partyMax();
    if (why) return `<div class="un-page">${doorArt()}<h1 class="h1">The Undercroft</h1><section class="panel"><p>Under the Stair is what fell off it. ${esc(why)}</p><button class="btn" data-do="ui-go" data-id="stair">To the Stair</button></section></div>`;
    if (!party) party = G().party.slice();
    party = party.filter(id => Champs.get(id) && !Champs.ready(id, now)).slice(0, max);
    const hard = D().HARDSHIPS, top = Math.min(u.best, hard.length - 1), depth = Math.min(u.depth, top), t = today(), met = Object.keys(u.met).length;
    const roster = Champs.list().sort((a, b) => !!Champs.ready(a.id, now) - !!Champs.ready(b.id, now) || Champs.power(b.id) - Champs.power(a.id));
    return `<div class="un-page">${doorArt()}
      <h1 class="h1">The Undercroft</h1>
      <p class="un-lead">Under the Stair is what fell off it. Nine rooms, never the same twice. <b>Nobody dies down here</b>: the fallen wake at the door.</p>
      <div class="un-cols">
      <section class="panel"><h2 class="h3">Today</h2><p class="un-pips">${Array.from({ length: t.full }, (_, i) => `<i class="${i < t.left ? 'on' : ''}"></i>`).join('')}</p>
        <p>${t.left ? `<b>${t.left} of ${t.full}</b> descents left at full reward.` : `Full rewards are spent for today. Descents now pay <b>${Math.round(Balance.under.repeat * 100)}%</b>.`}</p></section>
      <section class="panel"><h2 class="h3">How deep</h2><div class="row un-depth"><button class="btn" data-do="un-depth" data-id="-1" aria-label="Shallower"${depth <= 0 ? ' disabled' : ''}>−</button><span><b class="num">${depth}</b><small>${esc(hard[depth].name)}</small></span><button class="btn" data-do="un-depth" data-id="1" aria-label="Deeper"${depth >= top ? ' disabled' : ''}>+</button></div>
        <p>${esc(hard[depth].text)}</p>${depth > 1 ? `<details><summary>Also carried down (${depth - 1})</summary><ul>${hard.slice(1, depth).map(h => `<li><b>${esc(h.name)}.</b> ${esc(h.text)}</li>`).join('')}</ul></details>` : ''}
        <p class="dim">${depth >= u.best ? `First clear of depth ${depth} pays <b>${Balance.under.dust * (depth + 1)}</b> stardust and opens the next.` : 'Already cleared. Stardust is paid once.'}</p></section>
      </div>
      <section class="panel"><h2 class="h3">Who goes <small>${party.length} of ${max}</small></h2><div class="un-roster">${roster.map(c => UI.champCard(c, { do: 'un-pick', sel: party.includes(c.id), small: true })).join('') || '<p class="empty">Nobody to send yet.</p>'}</div></section>
      <div class="un-go"><button class="btn go big" data-do="un-start"${party.length ? '' : ' disabled'}>Go down</button></div>
      <section class="panel"><h2 class="h3">Who fell <small>${met} of ${Object.keys(D().BOONS).length} boons seen</small></h2><div class="un-gods">${Object.entries(D().GODS).map(([k, g]) => `<button class="un-god g-${k}" data-do="un-god" data-id="${k}">${emblem(k)}<span><b>${esc(g.name)}</b><small>${esc(g.title)}: ${esc(g.theme)}.</small></span></button>`).join('')}</div></section></div>`;
  }

  // ---- the map, cut open ----
  const MW = 360, ROW = 116, TOP = 100, MH = TOP + ROW * 9 + 4, SPOT = [[180], [100, 260], [62, 180, 298]];
  function place(r) {
    const at = {};
    r.map.forEach((row, s) => row.forEach((n, i) => { at[n.id] = { x: SPOT[row.length - 1][i] + (row.length < 3 && s < 8 ? (s * 37 + i * 11) % 25 - 12 : 0), y: TOP + s * ROW + (i % 2) * 14 }; }));
    return at;
  }
  // a broken flight of stairs from one landing to the next
  function flight(a, b) {
    const n = 6, h = ((b.x - a.x) / n).toFixed(1), v = ((b.y - a.y) / n).toFixed(1);
    return `M${a.x} ${a.y}` + `h${h}v${v}`.repeat(n);
  }
  function map(r) {
    const at = place(r), reach = U().choices(), next = reach.map(n => n.id), path = r.path || [], nodes = r.map.flat();
    const bands = ['#b98a5e', '#a5764f', '#8f6344', '#7a533c', '#684636', '#573a31', '#47302c', '#392827', '#2b2023'];
    let back = `<rect width="${MW}" height="${MH}" fill="#8ccfe0" stroke="none"/>`;
    back += bands.map((c, i) => P(`M-4 ${TOP - 60 + i * ROW}q90 ${i % 2 ? 14 : -12} 180 ${i % 3 - 1}t188 ${i % 2 ? -4 : 6}V${MH + 4}H-4z`, c, 3)).join('');
    // the old Stair's ruins: ledges, fallen blocks, roots
    back += bands.map((_, i) => { const y = TOP + i * ROW, l = i % 2; return P(`M${l ? 0 : MW} ${y - 40}h${l ? 26 : -26}v12h${l ? -12 : 12}v12h${l ? -8 : 8}v10H${l ? 0 : MW}z`, '#a9b5ac', 3) + C(l ? MW - 16 : 18, y + 34, 5 + i % 3, '#a9b5ac', 2) + P(`M${l ? MW - 60 : 60} ${y - 52}q6 14-4 24t2 22`, 'none', 3); }).join('');
    back += P(`M20 ${TOP - 58}v-26h30v26M${MW - 60} ${TOP - 58}v-18h24v18`, '#a9b5ac', 3) + P(`M140 ${TOP - 58}v-6q40-48 80 0v6z`, INK, 4);
    const way = (d, lit, cls = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9"/><path d="${d}" class="${cls}" fill="none" stroke="${lit ? '#e3a72f' : '#a9b5ac'}" stroke-width="${lit ? 5 : 3}"/>`;
    const lines = nodes.flatMap(n => n.links.map(id => {
      const walked = path.includes(n.id) && path.includes(id), open = r.at === n.id && next.includes(id);
      return way(flight(at[n.id], at[id]), walked || open, open ? 'un-open' : '');
    })).join('') + (r.at ? '' : r.map[0].map(n => way(flight({ x: 180, y: TOP - 64 }, at[n.id]), true, 'un-open')).join(''));
    const ledges = nodes.map(n => P(`M${at[n.id].x - 44} ${at[n.id].y + 20}h88l-10 14h-18l-6 9-10-9h-34z`, '#a9b5ac', 3)).join('');
    const spots = nodes.map(n => {
      const p = at[n.id], can = next.includes(n.id), been = path.includes(n.id), state = can ? 'next' : been ? 'been' : n.step > r.step ? 'far' : 'gone';
      return `<button class="un-node ${state} k-${n.kind}" style="left:${p.x / MW * 100}%;top:${p.y / MH * 100}%" ${can ? `data-do="un-enter" data-id="${n.id}"` : 'disabled'} aria-label="${KIND[n.kind]}${can ? ': ' + esc(n.label) : been ? ', done' : ''}">${room(n.kind)}<span>${KIND[n.kind]}</span></button>`;
    }).join('');
    // the same rooms again, along the bottom: big targets and the flavour line
    const choices = reach.map(n => `<button class="btn un-choice" data-do="un-enter" data-id="${n.id}">${room(n.kind)}<span><b>${KIND[n.kind]}</b><small>${esc(n.label)}</small></span></button>`).join('');
    return `${strip(r)}<div class="un-mapwrap"><div class="un-map">${svg(`0 0 ${MW} ${MH}`, back + lines + ledges)}${spots}</div></div>
      <nav class="un-choices" aria-label="Ways down">${choices}</nav>`;
  }

  // ---- boons ----
  // why this one matters next to what is already held
  function combines(r, o) {
    const d = D().BOONS[o.id], mine = r.boons.find(b => b.id === o.id), owned = new Set(r.boons.filter(b => !D().BOONS[b.id].duo).map(b => D().BOONS[b.id].god));
    if (d.duo) return `Combines ${d.gods.map(g => D().GODS[g].name).join(' and ')}`;
    if (mine) return `Raises your tier ${ROMAN[mine.tier]}`;
    if (owned.has(d.god)) return '';
    const duo = Object.values(D().DUOS).find(x => x.gods.includes(d.god) && x.gods.some(g => g !== d.god && owned.has(g)));
    return duo ? `Opens the duo ${duo.name}` : '';
  }
  function tablet(o, mark, attrs = '') {
    const d = D().BOONS[o.id], tag = attrs ? 'button' : 'div';
    return `<${tag} class="un-tablet g-${d.duo ? 'duo' : d.god}"${d.duo ? ` style="--a:${D().GODS[d.gods[0]].color};--b:${D().GODS[d.gods[1]].color}"` : ''} ${attrs}>${boonMark(d)}
      <span class="un-from">${esc(d.duo ? d.gods.map(x => D().GODS[x].name).join(' + ') : D().GODS[d.god].name)}</span><span class="un-name">${esc(d.name)}</span>
      <span class="un-tier">${d.duo ? 'Duo' : 'Tier ' + ROMAN[o.tier]}</span><span class="un-text">${esc(U().boonText(o))}</span>${mark ? `<span class="un-mark">${esc(mark)}</span>` : ''}</${tag}>`;
  }
  function offer(r) {
    const sealed = U().toll().noReroll, rr = !sealed && r.rerolls > 0, god = D().GODS[D().BOONS[r.offer[0].id].god];
    return `${strip(r)}<div class="un-page un-offer"><h1 class="h1">Take one</h1><p class="un-lead">${esc(god.name)}: “${esc(god.offers[(r.seed + r.fights) % god.offers.length])}”</p>
      <div class="un-tablets">${r.offer.map((o, i) => tablet(o, combines(r, o), `data-do="un-take" data-id="${i}"`)).join('')}</div>
      <p class="row un-center"><button class="btn" data-do="un-reroll"${rr ? '' : ' disabled'}>${sealed ? 'No rerolls this deep' : rr ? `Ask again (${r.rerolls} left)` : 'No rerolls left'}</button></p></div>`;
  }

  // ---- storybook ----
  const book = (art, body) => `<div class="un-book"><div class="un-leaf">${art}</div><div class="un-leaf un-words">${body}</div></div>`;
  function event(r) {
    const e = U().eventInfo(), kind = ['rest', 'forge', 'shrine'].includes(r.event.id) ? r.event.id : 'story', boon = kind === 'shrine' && r.event.boon;
    const choices = e.choices.map((c, i) => `<button class="un-option" data-do="un-choose" data-id="${i}"${c.disabled ? ' disabled' : ''}><b>${esc(c.label)}</b>${c.hint && !(boon && i === 0) ? `<small>${esc(c.hint)}</small>` : ''}</button>`).join('');
    const curse = boon && D().CURSES[r.event.curse];
    return `${strip(r)}<div class="un-page">${book(vignette(kind), `<h1 class="h2">${esc(e.title)}</h1><p>${esc(e.text)}</p>${boon ? tablet(boon, combines(r, boon)) : ''}${curse ? `<p class="un-price"><b>The price: ${esc(curse.name)}.</b> ${esc(curse.text)}</p>` : ''}<div class="un-options">${choices}</div>`)}</div>`;
  }
  const after = r => `${strip(r)}<div class="un-page">${book(vignette('after'), `<h1 class="h2">${esc(note.title)}</h1><p>${esc(note.text)}</p>${note.gained.length ? `<ul class="un-gained">${note.gained.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<button class="btn go" data-do="un-on">Go on down</button>`)}</div>`;
  const waiting = r => { const n = r.map.flat().find(x => x.id === r.at); return `${strip(r)}<div class="un-page">${book(vignette(n.kind), `<h1 class="h2">${esc(n.label)}</h1><p>Whatever it is, it is still in there, and your people are still at the doorway.</p><button class="btn go big" data-do="un-fight">${n.kind === 'boss' ? 'Face it' : 'Fight'}</button>`)}</div>`; };

  // ---- the end ----
  // finish() throws the run away, so the build is copied first
  function end(pay) {
    const r = G().under.run, snap = { boons: r.boons.map(b => ({ ...b })), curses: [...r.curses], step: r.step, fights: r.fights };
    const res = pay(); if (!res) return;
    last = { ...snap, ...res }; note = null; party = null; UI.save(); UI.refresh();
  }
  function summary() {
    const s = last, win = s.result === 'win';
    const title = win ? 'You reached the bottom' : s.lost ? 'Nobody came back' : s.result === 'loss' ? 'Put out at the door' : 'You climbed out';
    const pay = Object.entries(s.reward).filter(([, v]) => v > 0).map(([k, v]) => `<li>${k === 'dust' ? '' : UI.icon(k)}<b class="num">${UI.num(v)}</b> ${COIN[k] || k}</li>`).join('');
    return `<div class="un-page un-sum"><h1 class="h1">${title}</h1>
      <p class="un-lead">${win ? `Depth ${s.depth} is yours.` : s.lost ? 'They fell on the Stair. What they had found is still down there.' : s.result === 'loss' ? (s.dead ? 'Those who are left woke at the door, sore but alive.' : 'Your champions woke at the door, sore and very much alive.') : 'You kept what you had found.'} ${s.step + 1} of 9 rooms, ${s.fights} fight${s.fights === 1 ? '' : 's'}.</p>
      <section class="panel"><h2 class="h3">Brought up <small>${s.lost ? '' : s.share < 1 ? Math.round(s.share * 100) + '% pay' : 'full pay'}</small></h2><ul class="un-loot">${pay || '<li>Nothing this time.</li>'}</ul>${s.first ? '<p class="tag">First clear of this depth</p>' : ''}</section>
      <section class="panel"><h2 class="h3">The build you made</h2><div class="un-tablets un-small">${s.boons.map(b => tablet(b, '')).join('') || '<p class="empty">No boons this time.</p>'}</div>
        ${s.curses.length ? `<p class="dim">Curses carried: ${s.curses.map(id => esc(D().CURSES[id].name)).join(', ')}.</p>` : ''}</section>
      <p class="row un-center"><button class="btn go big" data-do="un-again">Back to the door</button></p></div>`;
  }

  // ---- show ----
  function current() {
    if (U().ended()) end(() => U().finish(Date.now()));
    const r = G().under?.run;
    if (!r) return last ? ['sum', summary()] : ['door', door()];
    if (r.offer) return ['offer' + r.fights, offer(r)];
    if (r.event) return ['event' + r.at, event(r)];
    if (note) return ['after' + r.at, after(r)];
    if (!r.cleared) return ['wait', waiting(r)];
    return ['map' + r.step, map(r)];
  }
  function render() {
    if (!root?.isConnected) return;
    const [name, markup] = current(), moved = name !== view; view = name;
    UI.html(root, markup);
    if (!moved) return;
    root.scrollTop = 0;
    // bring the rooms you can reach into view
    const n = name.startsWith('map') && root.querySelector('.un-node.next');
    if (n) root.scrollTop = Math.max(0, n.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientHeight * 0.42);
  }

  function fight(battle) {
    UI.save();
    if (!battle) return render();
    UI.go('battle', { battle, done: b => { U().settleFight(b, Date.now()); UI.save(); UI.go('under'); } });
  }
  const changed = s => { sound(s || 'tap'); UI.save(); render(); };

  UI.on('un-depth', b => { const u = G().under ||= { depth: 0, best: 0, day: '', done: 0, met: {}, run: null }; u.depth = Math.max(0, Math.min(u.best, D().HARDSHIPS.length - 1, u.depth + +b.dataset.id)); changed(); });
  UI.on('un-pick', b => {
    const id = +b.dataset.id, why = Champs.ready(id, Date.now());
    if (party.includes(id)) party = party.filter(x => x !== id);
    else if (why) return UI.toast(why);
    else if (party.length >= Champs.partyMax()) return UI.toast(`${Champs.partyMax()} at most.`);
    else party.push(id);
    sound('tap'); render();
  });
  UI.on('un-start', () => { const why = U().start(party, Date.now()); if (why) return UI.toast(why); last = note = null; changed('call'); });
  UI.on('un-enter', b => {
    const id = b.dataset.id, res = U().enter(id, Date.now()); if (!res) return;
    (G().under.run.path ||= []).push(id); sound('tap');
    fight(res.battle);
  });
  UI.on('un-fight', () => fight(U().fight()));
  UI.on('un-take', b => { if (U().pick(+b.dataset.id)) changed('levelup'); });
  UI.on('un-reroll', () => { if (U().reroll()) changed(); });
  UI.on('un-choose', b => { const title = U().eventInfo()?.title, res = U().choose(+b.dataset.id); if (res) { note = { title, ...res }; changed(); } });
  UI.on('un-on', () => { note = null; sound('tap'); render(); });
  UI.on('un-again', () => { last = null; render(); });
  UI.on('un-leave', async () => {
    if (!await UI.confirm({ title: 'Climb out?', text: 'The descent ends here. You keep what you have found so far.', yes: 'Climb out' })) return;
    if (G().under?.run) { end(() => U().leave(Date.now())); render(); }
  });
  UI.on('un-boon', b => {
    const o = G().under.run?.boons.find(x => x.id === b.dataset.id); if (!o) return;
    UI.modal({ title: D().BOONS[o.id].name, cls: 'un-detail', html: tablet(o, '') });
  });
  UI.on('un-curse', b => { const c = D().CURSES[b.dataset.id]; UI.modal({ title: c.name, html: `<p>${esc(c.text)}</p><p class="dim">Lasts until the descent ends, unless something lifts it.</p>` }); });
  UI.on('un-party', () => {
    const r = G().under.run; if (!r) return;
    const m = UI.modal({ title: 'Your people', html: `<div class="list">${r.party.map(id => { const c = Champs.get(id), hp = r.hp[id] || 0; return c ? `<div class="item"><canvas class="un-thumb" width="96" height="108" data-art="champ:${id}"></canvas><span class="un-grow"><b>${esc(c.name)}</b><br><small>${health(hp)}</small><span class="bar"><i style="width:${Math.round(hp * 100)}%"></i></span></span></div>` : ''; }).join('')}</div>` });
    UI.paint(m.el);
  });
  UI.on('un-god', b => {
    const k = b.dataset.id, g = D().GODS[k], met = G().under?.met || {};
    const list = Object.entries(D().BOONS).filter(([, d]) => d.duo ? d.gods.includes(k) : d.god === k).map(([id, d]) => `<li class="${met[id] ? '' : 'dim'}">${met[id] ? `<b>${esc(d.name)}${d.duo ? ' (duo)' : ''}.</b> ${esc(U().boonText({ id, tier: 1 }))}` : d.duo ? 'A duo not yet seen' : 'Not yet seen'}</li>`).join('');
    UI.modal({ title: `${g.name}, ${g.title}`, html: `<div class="un-godhead">${emblem(k)}<p>${esc(g.theme)}. “${esc(g.offers[0])}”</p></div><ul class="un-codex">${list}</ul>` });
  });

  UI.screen('under', {
    title: 'Undercroft',
    mount(el) { root = el; view = ''; note = null; render(); },
    leave() { root = null; party = null; },
  });
}
