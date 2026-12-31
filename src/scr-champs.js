// The roster, the party, one champion in full, and the names of the fallen.
{
  const S = () => Sim.S, G = () => Sim.S.g, D = () => HeroData, esc = s => UI.esc(s), sound = (n, o) => globalThis.Sound?.play?.(n, o);
  const ROWS = ['Front', 'Middle', 'Back'], STATS = { hp: 'Health', atk: 'Attack', def: 'Defence', spd: 'Speed', haste: 'Attack speed', crit: 'Crit chance', critDmg: 'Crit damage' };
  const SORTS = { power: 'Power', stars: 'Stars', cls: 'Class', morale: 'Morale', pot: 'Potential' };
  let root = null, tab = 'roster', sort = 'power', filter = 'all', picked = null, cur = null, said = '';

  const first = n => n.split(' ')[0], done = () => { UI.save(); UI.refresh(); };
  const person = c => c.pid != null ? S().people[c.pid] : null;
  const inParty = id => G().party.includes(id);
  const meter = (label, v, max = 100, text = Math.round(v)) => `<div class="sc-meter"><span>${label}</span><span class="bar"><i style="width:${Math.min(100, 100 * v / max)}%;background:${v / max < 0.25 ? 'var(--red)' : v / max < 0.55 ? 'var(--sun)' : 'var(--leaf)'}"></i></span><b class="num">${text}</b></div>`;
  const reason = id => Champs.ready(id, Date.now());
  // who is waiting for this soul, in words
  function waiting(c) {
    const p = person(c); if (!p) return 'Nobody waits for them on Earth.'; const why = Champs.stays(c);
    const P = S().people, out = [], name = i => first(P[i].name);
    if (p.partner != null) out.push(`${name(p.partner)}, their ${p.married ? 'spouse' : 'partner'}`);
    const kids = p.kids.filter(k => !P[k].dead); if (kids.length) out.push(`${kids.map(name).join(', ')}, their ${kids.length > 1 ? 'children' : 'child'}`);
    const folks = p.parents.filter(k => !P[k].dead); if (folks.length) out.push(`${folks.map(name).join(' and ')}, their ${folks.length > 1 ? 'parents' : 'parent'}`);
    return (out.length ? `Waiting at home: ${out.join('; ')}.` : 'Nobody waits for them at home.') + (why ? ` They do not want to go back. ${D().STAYS[why][0]}` : '');
  }
  const epitaph = d => `${d.from?.job ? d.from.job + ' from ' : 'From '}${Sim.CITIES[d.from?.city || 0].name}. ${d.died.how === 'an offering' ? 'Given up so another could be stronger' : `Fell on floor ${d.died.floor}`}. ${d.climbs || 0} climb${d.climbs === 1 ? '' : 's'}, ${d.kills || 0} foe${d.kills === 1 ? '' : 's'} put down.`;

  // where they are now, with a way to go and look
  function place(c) {
    const w = Champs.where(c, Date.now()), name = MetaData.BUILDINGS[w.at]?.name;
    return `<p class="sc-where"><b>Now:</b> ${esc(w.text)}.${w.at === 'gate' ? ' <button class="btn sm" data-do="ui-go" data-id="stair">The Stair</button>' : name ? ` <button class="btn sm" data-do="ui-go" data-id="sanctum" data-sheet="${w.at}">${esc(name)}</button>` : /errand/i.test(w.text) ? ' <button class="btn sm" data-do="ui-go" data-id="sanctum" data-sheet="errands">Errands</button>' : ''}</p>`;
  }

  // ---- roster and party ----
  function party() {
    const g = G(), max = Champs.partyMax(), members = g.party.map(Champs.get).filter(Boolean), sel = picked != null && members.find(c => c.id === picked);
    return `<section class="panel"><div class="row"><h2 class="h3">Party ${members.length} of ${max}</h2><span class="tag">Power ${UI.num(Champs.partyPower())}</span><span class="sc-grow"></span><button class="btn sm go" data-do="ch-auto">Best party</button></div>
      <div class="sc-rows">${ROWS.map((label, r) => `<div class="sc-row">${sel ? `<button class="btn sm" data-do="ch-row" data-id="${r}">${label}</button>` : `<b>${label}</b>`}<div>${members.filter(c => (g.formation[c.id] ?? 2) === r).map(c => `<button class="sc-token r${Math.min(4, c.star - 1)}" aria-pressed="${picked === c.id}" data-do="ch-token" data-id="${c.id}"><canvas width="64" height="72" data-art="champ:${c.id}"></canvas><span>${esc(first(c.name))}</span></button>`).join('')}</div></div>`).join('')}</div>
      <div class="row">${sel ? `<small>Tap a row to move ${esc(first(sel.name))}.</small><button class="btn sm" data-do="ch-drop">Take out</button><button class="btn sm ghost" data-do="ui-champ" data-id="${sel.id}">Details</button>` : `${members.length < max ? '<button class="btn sm" data-do="ch-add">Add someone</button>' : ''}<small class="dim">Tap a member to move or remove them.</small>`}</div></section>`;
  }
  function roster() {
    const all = Champs.list(), power = new Map(all.map(c => [c.id, Champs.power(c.id)]));
    if (!all.length) return `<div class="empty"><p>Nobody has been Called yet.</p>${!globalThis.Opening?.owed?.() ? '<button class="btn go" data-do="ui-go" data-id="summon">Call someone</button>' : '<button class="btn go big" data-do="ch-first">Call your first three, free</button>'}</div>`;
    const keep = { all: () => true, ready: c => !reason(c.id), resting: c => reason(c.id), legends: c => c.kind === 'legend' }[filter] || (c => c.cls === filter);
    const by = { power: (a, b) => power.get(b.id) - power.get(a.id), stars: (a, b) => b.star - a.star || b.lvl - a.lvl, cls: (a, b) => a.cls.localeCompare(b.cls), morale: (a, b) => a.morale - b.morale, pot: (a, b) => b.pot - a.pot || b.star - a.star }[sort];
    const shown = all.filter(keep).sort(by);
    const option = (v, label, now) => `<option value="${v}"${v === now ? ' selected' : ''}>${label}</option>`;
    return `${party()}<div class="row sc-filters"><label>Sort <select data-ch="sort">${Object.entries(SORTS).map(([k, v]) => option(k, v, sort)).join('')}</select></label>
      <label>Show <select data-ch="filter">${[['all', 'Everyone'], ['ready', 'Ready'], ['resting', 'Cannot go'], ['legends', 'Legends'], ...Object.entries(D().CLASSES).map(([k, v]) => [k, v.name])].map(([k, v]) => option(k, v, filter)).join('')}</select></label><span class="dim">${Champs.beds()} of ${Champs.cap()} beds</span></div>
      <div class="grid">${shown.map(c => { const no = c.kind === 'legend' && G().floor.best < Balance.legendFloor ? `From floor ${Balance.legendFloor}` : reason(c.id); return `<div class="sc-cell">${UI.champCard(c)}<p><b class="num">${UI.num(power.get(c.id))}</b> power${inParty(c.id) ? ' <span class="tag">In party</span>' : ''}${UI.feels(c)}</p>${meter('Morale', c.morale)}<small class="${no ? 'sc-no' : 'dim'}">${esc(no || Champs.where(c, Date.now()).text)}</small></div>`; }).join('') || '<p class="empty">Nobody matches.</p>'}</div>`;
  }
  const fallen = () => G().dead.length ? `<div class="sc-graves">${G().dead.slice().reverse().map(d => `<button class="sc-grave" data-do="ui-champ" data-id="${d.id}"><canvas width="96" height="108" data-art="champ:${d.id}"></canvas><span><b class="h3">${esc(d.name)}</b>${UI.stars(d.star)}<small>${esc(epitaph(d))}</small></span></button>`).join('')}</div>`
    : '<p class="empty">No names here yet. Keep it that way as long as you can.</p>';
  function renderList() {
    if (!root || !G()) return;
    UI.html(root, `<div class="sc-page"><div class="tabs">${[['roster', 'Champions'], ['fallen', `Fallen (${G().dead.length})`]].map(([k, v]) => `<button aria-selected="${tab === k}" data-do="ch-tab" data-id="${k}">${v}</button>`).join('')}</div>${tab === 'roster' ? roster() : fallen()}</div>`);
  }

  // a job for this person, chosen here: whatever suits them comes first
  function postPicker(c) {
    const now = Meta.postHeld(c.id), suits = Meta.suits(c), list = Meta.posts().map(p => ({ p, v: Math.abs(Meta.postPower(c, p)), fit: suits.includes(p.id) })).sort((a, b) => b.p.open - a.p.open || b.fit - a.fit);
    const m = UI.modal({ title: `A job for ${first(c.name)}`, html: `<p class="dim">Whoever has a job stays off the Stair.${inParty(c.id) ? ` ${esc(first(c.name))} would leave the party.` : ''}</p>${now ? `<p><button class="btn" data-post="">Take ${esc(first(c.name))} off the job of ${esc(now.name.toLowerCase())}</button></p>` : ''}
      <div class="list">${list.map(({ p, fit }) => { const mine = p.id === now?.id, who = !mine && p.who; return `<button class="item" data-post="${p.id}"${p.open && !mine ? '' : ' disabled'}><canvas class="sc-thumb" width="56" height="56" data-art="building:${p.at}"></canvas><span class="sc-grow"><b>${esc(p.name)}</b> <small>at the ${esc(MetaData.BUILDINGS[p.at].name)}</small>${fit ? ' <span class="tag">Good at this</span>' : ''}<br><small>${esc(mine ? 'Doing this now.' : !p.open ? 'Not built yet.' : p.say(Meta.postPower(c, p)))}${who ? ` Takes over from ${esc(first(who.name))}.` : ''}</small></span></button>`; }).join('')}</div>` });
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-post]'); if (!b || b.disabled) return;
      const no = b.dataset.post ? Meta.appoint(b.dataset.post, c.id) : Meta.appoint(now.id, null); if (no) return UI.toast(no);
      sound('tap'); m.close(); done();
    });
  }
  function makeRoom(c) {
    const m = UI.modal({ title: 'The party is full', html: `<p>Who makes room for ${esc(first(c.name))}?</p><div class="list">${G().party.map(Champs.get).filter(Boolean).map(x => `<button class="item" data-out="${x.id}"><canvas class="sc-thumb" width="48" height="54" data-art="champ:${x.id}"></canvas><span><b>${esc(x.name)}</b> ${UI.stars(x.star)}<br><small>${D().CLASSES[x.cls].name}, ${UI.num(Champs.power(x.id))} power</small></span></button>`).join('')}</div>` });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-out]'); if (!b) return; Champs.setParty([...G().party.filter(x => x !== +b.dataset.out), c.id]); sound('tap'); m.close(); done(); });
  }

  function addPicker() {
    const list = Champs.list(c => !inParty(c.id)).sort((a, b) => Champs.power(b.id) - Champs.power(a.id));
    const m = UI.modal({ title: 'Who goes?', html: `<div class="list">${list.map(c => { const no = reason(c.id); return `<button class="item" data-pick="${c.id}"${no ? ' disabled' : ''}><canvas class="sc-thumb" width="48" height="54" data-art="champ:${c.id}"></canvas><span><b>${esc(c.name)}</b> ${UI.stars(c.star)}<br><small>${esc(no || `${D().CLASSES[c.cls].name}, ${UI.num(Champs.power(c.id))} power`)}</small></span></button>`; }).join('') || '<p class="empty">Everyone is already in the party.</p>'}</div>` });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; Champs.setParty([...G().party, +b.dataset.pick]); sound('tap'); m.close(); done(); });
  }

  // ---- gear ----
  function gearStats(it) {
    const out = {}; if (!it) return out;
    const R = D().GEAR, scale = (1 + R.perRarity * it.rar) * (1 + R.perLevel * it.lvl), add = (k, v) => { out[k] = (out[k] || 0) + v; };
    for (const [k, v] of Object.entries(R[it.slot].find(b => b.id === it.base)?.stats || {})) add(k, v > 0 ? v * scale : v);
    for (const a of it.affix) add(a.k, a.v);
    const u = it.unique && D().UNIQUES[it.unique]; if (u?.fx.type === 'passive') add(u.fx.stat, u.fx.v);
    return out;
  }
  const pct = v => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
  const gearText = it => Object.entries(gearStats(it)).map(([k, v]) => `${STATS[k] || k} ${pct(v)}`).join(', ') + (it.unique && D().UNIQUES[it.unique].fx.type !== 'passive' ? '. ' + D().UNIQUES[it.unique].text : ''); // a plain stat is already in the sum
  globalThis.GearText = gearText; // the forge lists the same pieces
  function gearPicker(c, slot) {
    const worn = G().gear[c.gear[slot]], base = gearStats(worn);
    const items = Object.values(G().gear).filter(it => it.slot === slot && it.id !== worn?.id).sort((a, b) => b.rar - a.rar || b.lvl - a.lvl);
    const diff = it => { const n = gearStats(it); return [...new Set([...Object.keys(n), ...Object.keys(base)])].map(k => { const d = (n[k] || 0) - (base[k] || 0); return Math.abs(d) < 0.005 ? '' : `<span class="${d > 0 ? 'sc-up' : 'sc-down'}">${STATS[k] || k} ${pct(d)}</span>`; }).join(' '); };
    const row = (it, extra) => `<canvas class="sc-thumb" width="56" height="56" data-art="gear:${it.id}"></canvas><span><b>${esc(it.name)}</b> <small>level ${it.lvl}${it.who != null && it.who !== c.id ? ', worn by ' + esc(first(Champs.get(it.who)?.name || '')) : ''}</small><br><small>${extra}</small></span>`;
    const m = UI.modal({ title: slot === 'weapon' ? 'Weapon' : slot === 'armor' ? 'Armour' : 'Charm', html: `${worn ? `<div class="item r${worn.rar}">${row(worn, esc(gearText(worn)))}</div><p><button class="btn sm" data-off>Take it off</button></p><h3 class="h3">Instead</h3>` : ''}<div class="list">${items.map(it => `<button class="item r${it.rar}" data-wear="${it.id}">${row(it, diff(it) || 'No change')}</button>`).join('') || '<p class="empty">Nothing else for this slot. Floors and bosses drop gear.</p>'}</div>` });
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-wear],[data-off]'); if (!b) return;
      if (b.dataset.wear) Champs.equip(c.id, +b.dataset.wear); else Champs.unequip(c.id, slot);
      sound('equip'); m.close(); done();
    });
  }

  // ---- one champion ----
  function levelUp(c, levels) {
    const goal = c.lvl + levels, from = c.lvl; let spent = 0;
    while (c.lvl < goal && c.lvl < Balance.cap(c.star)) {
      const r = Champs.feed(c.id, Math.min(G().res.essence, Math.max(1, Math.ceil((Champs.xpNeed(c.lvl) - c.xp) / Balance.essenceXp))));
      if (!r.spent) break; spent += r.spent;
    }
    if (!spent) return UI.toast('No essence left. Floors pay it.', { icon: 'essence' });
    if (c.lvl > from) { sound('levelup'); said = Champs.line(c.id, 'promote'); UI.toast(`${first(c.name)} is level ${c.lvl}. ${UI.num(spent)} essence.`, { icon: 'essence' }); }
    else sound('coin');
    done(); root?.querySelector('.sc-face')?.classList.add('sc-bump');
  }
  function promote(c) {
    if (!Champs.promote(c.id)) return UI.toast(Champs.canPromote(c.id) || 'Not yet.');
    sound('starup'); done();
    const m = UI.modal({ title: `${first(c.name)} is ${c.star} stars`, cls: 'sc-rite sc-rare', html: `<canvas class="sc-face" width="240" height="270" data-art="champ:${c.id}"></canvas><div class="sc-about">${UI.stars(c.star)}<p class="sc-line">“${esc(Champs.line(c.id, 'promote'))}”</p></div><button class="btn go big">Well done</button>` });
    const b = m.el.querySelector('.go'); b.focus({ preventScroll: true }); b.onclick = m.close;
  }
  function offering(target) {
    const food = new Set(), list = Champs.list(c => c.id !== target.id && c.kind === 'soul' && !c.busy && !Champs.descending(c.id));
    const m = UI.modal({ title: `An offering to ${first(target.name)}`, html: `<p>Whoever you choose is gone. ${esc(first(target.name))} takes their strength, and everyone else watches. ${Champs.full(target.id) ? 'They have no room for another skill, so this gives experience only.' : 'Now and then a skill comes with it.'}</p>
      <div class="list">${list.map(c => `<button class="item" aria-pressed="false" data-food="${c.id}"><canvas class="sc-thumb" width="48" height="54" data-art="champ:${c.id}"></canvas><span><b>${esc(c.name)}</b> ${UI.stars(c.star)}<br><small>Level ${c.lvl}. ${esc(waiting(c))}</small></span></button>`).join('') || '<p class="empty">There is nobody to give up.</p>'}</div>
      <div class="row end"><button class="btn danger" data-go disabled>Choose someone</button></div>` });
    const go = m.el.querySelector('[data-go]');
    m.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-food]');
      if (b) { const id = +b.dataset.food; food.has(id) ? food.delete(id) : food.add(id); b.setAttribute('aria-pressed', food.has(id)); go.disabled = !food.size; go.textContent = food.size ? `Offer ${food.size}` : 'Choose someone'; return; }
      if (!e.target.closest('[data-go]')) return;
      const chosen = [...food].map(Champs.get), names = chosen.map(c => c.name).join(', ');
      if (!await UI.confirm({ title: `Give up ${names}?`, text: chosen.map(c => `${c.name}: ${waiting(c)}`).join(' '), yes: 'Yes, offer them', danger: true })) return;
      if (!await UI.confirm({ title: 'There is no undoing this', text: `${names} will not come home.`, yes: 'Do it', danger: true })) return;
      const r = Champs.offer(target.id, [...food], Date.now()); m.close(); done(); sound('death');
      UI.toast(`${first(target.name)} takes ${UI.num(r.xp)} XP${r.skill ? ' and learns ' + D().SKILLS[r.skill].name : ''}. Nobody cheers.`);
    });
  }
  async function release(c) {
    if (Champs.descending(c.id)) return UI.toast('In the Undercroft until the descent is over.');
    const why = Champs.stays(c);
    if (why) {
      await UI.scene([{ who: c.name, text: D().STAYS[why][1] }]);
      if (!await UI.confirm({ title: `${first(c.name)} does not want to go`, text: 'Send them back anyway? Grace falls, and the others will not like it.', yes: 'Send them anyway', danger: true })) return;
    } else if (!await UI.confirm({ title: `Send ${first(c.name)} home?`, text: `${waiting(c)} They go back to their life and you lose a champion. Grace rises.`, yes: 'Send them home' })) return;
    const bye = Champs.line(c.id, 'idle'), home = Sim.CITIES[c.from.city].name, name = c.name;
    if (!Champs.release(c.id, Date.now())) return UI.toast('They are away on an errand.');
    sound('page'); UI.save(); UI.back('champs');
    if (why) return UI.scene([{ who: 'Ledger', text: `${name} is back in ${home}, against their stated wishes. I have not filed it under good news.` }]);
    UI.scene([{ who: name, text: bye || 'Is that it? Right. Thank you.' }, { who: 'Ledger', text: `Returned to ${home}, in working order. I have filed it under good news. It is a thin file.`, mood: 'warm' }]);
  }

  // what fighting has taught them so far, against the most their level allows
  function training(c) {
    const t = Champs.trained(c), a = Champs.adept(c), how = { hp: 'every floor survived', atk: 'damage and healing', def: 'blows taken', crit: 'last blows' };
    return `<section class="panel"><h3 class="h3">Training</h3>${a ? `<p><b>Adept at ${D().ADEPT[a][0]}.</b> ${D().ADEPT[a][1]}</p>` : ''}
      <dl class="sc-stats">${Object.keys(how).map(k => `<dt>${a === k ? `<b>${STATS[k]}</b>` : STATS[k]} <small class="dim">${how[k]}</small></dt><dd>+${t[k].toFixed(1)}% <small class="dim">of ${Champs.limit(c, k).toFixed(1)}</small></dd>`).join('')}</dl>
      <small class="dim">Each level raises the limit, and harder floors teach faster.</small>${Champs.drives(c) ? `<p>${Champs.settled(c) ? 'They chose to stay, so they can train twice as far, and get there alone in the arena.' : `They practise alone in the arena whenever they are free, up to about half of this. ${Champs.stays(c) ? `Clear floor ${Balance.train.stayFloor} and they will go much further: this is their home now.` : 'The rest takes real floors.'}`}</p>` : ''}</section>`;
  }

  // what real floors have made of them; levels bought with essence do not count
  function battles(c) {
    const R = D().RANKS, at = Balance.exp.ranks, r = Champs.rank(c), has = Champs.fought(c), short = Math.round(Champs.green(c) * 100), T = TowerData, per = Math.round(Balance.exp.craft * 100 * r);
    const knows = Object.keys(c.knows || {}).filter(id => !globalThis.Life?.fears(c).includes(id)).map(id => [T.BOSSES[id]?.name || T.ENEMIES[id]?.name, Math.round(Champs.known(c, id) * 100)]).filter(k => k[0] && k[1]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return `<section class="panel"><h3 class="h3">Battle experience: ${R[r][0]}</h3>
      ${short ? `<p class="sc-no">Green for level ${c.lvl}: health, attack and defence are ${short}% lower. Essence cannot fix this, floors do.</p>` : ''}
      ${r ? R.slice(1, r + 1).map(x => `<p><b>${x[0]}.</b> <small>${x[1]}</small></p>`).join('') + `<p><small>They know their own moves: damage, healing and shields are ${per}% stronger.</small></p>` : `<p><small>${R[0][1]}</small></p>`}
      ${r < at.length ? `<small>Next rank, at ${at[r]}:</small>` + meter(R[r + 1][0], has, at[r], Math.floor(has * 2) / 2) : ''}<small class="dim">A won floor counts in full, a lost one half, a retreat not at all. Floors far below their level teach little, and low floors run out of things to teach.</small>
      ${knows.length ? `<h3 class="h3">Knows how to fight</h3><p><small>${knows.map(k => `${esc(k[0])} +${k[1]}%`).join(', ')}</small></p>` : ''}</section>`;
  }

  function feeling(c) { // how they are, why, and what can be done
    const F = globalThis.Feel, list = F?.of(c) || [], bed = c.busy === 'bed';
    return (list.map(f => `<p><b>${esc(f.name)}.</b> ${esc(f.why)}<br><small>${esc(bed && f.k === 'sick' ? 'In the infirmary, where nobody can catch it, and well again much sooner.' : f.text)}</small></p>`).join('') || '<p class="dim">Nothing out of the ordinary.</p>')
      + (c.sick && c.busy !== 'exped' && c.busy !== 'visit' ? `<button class="btn${bed ? '' : ' go'}" data-do="ch-bed">${bed ? 'Get them up early' : 'Send to the infirmary'}</button>` : '');
  }

  function carried(c) { // what stays with them
    const all = globalThis.Life?.carries(c) || []; if (!all.length) return '';
    return `<section class="panel"><h3 class="h3">What stays with them</h3>${all.map(x => `<p><b class="${x.bad ? 'sc-no' : ''}">${esc(x.name)}.</b><br><small>${esc(x.text)}</small>${x.vow === 'child' ? `<br><button class="btn sm go" data-do="ch-ward">See that the child is all right, ${Life.wardCost().faith} faith</button>` : ''}</p>`).join('')}</section>`;
  }

  function detail() {
    const c = Champs.get(cur), g = G();
    if (!c) {
      const d = g.dead.find(x => String(x.id) === String(cur));
      if (!d) return '<p class="empty">They are not here.</p>';
      return `<section class="panel sc-epitaph"><canvas class="sc-face sc-gone" width="240" height="270" data-art="champ:${d.id}"></canvas><h2 class="h1">${esc(d.name)}</h2>${UI.stars(d.star)}<p>${esc(epitaph(d))}</p>${d.words ? `<p class="sc-line">“${esc(d.words)}”</p>` : ''}<ul>${(d.log || []).map(l => `<li>${esc(l[1])}</li>`).join('')}</ul></section>`;
    }
    const p = person(c), cl = D().CLASSES[c.cls], st = Champs.stats(c.id), no = reason(c.id), cap = Balance.cap(c.star), capped = c.lvl >= cap, soul = c.kind === 'soul';
    const sources = [`${cl.name}, level ${c.lvl} and ${c.star} stars set the base.`];
    for (const slot in c.gear) { const it = g.gear[c.gear[slot]]; if (it) sources.push(`${it.name}: ${gearText(it)}`); }
    for (const t of c.traits) { const tr = D().TRAITS[t]; if (tr) sources.push(`${tr.name}: ${tr.effect}`); }
    if (inParty(c.id) && g.party.some(x => (c.bonds[x] || 0) > 0)) sources.push('Friends in the party add attack and defence.');
    if (Champs.rank(c)) sources.push(`${D().RANKS[Champs.rank(c)][0]}: counts as ${Math.round(Balance.exp.power * 100 * Champs.rank(c))}% more power.`);
    if (c.morale >= 75) sources.push('High spirits: attack +5%.'); else if (c.morale < 25) sources.push('Miserable: attack -15%, defence -10%.');
    const cost = c.star < 7 ? Champs.promoteCost(c.id) : null, cant = Champs.canPromote(c.id);
    const bonds = Object.entries(c.bonds).filter(([id]) => Champs.get(+id)).sort((a, b) => b[1] - a[1]);
    const rel = p ? [[p.partner, p.married ? 'Spouse' : 'Partner'], ...p.kids.map(i => [i, 'Child']), ...p.parents.map(i => [i, 'Parent'])].filter(r => r[0] != null) : [];
    const lvlBtn = (n, label) => `<button class="btn${n === 1 ? ' go' : ''}" data-do="ch-level" data-id="${n}"${capped || !g.res.essence ? ' disabled' : ''}>${label}</button>`;
    return `<div class="sc-cols">
    <section class="panel sc-id r${Math.min(4, c.star - 1)}"><canvas class="sc-face" width="240" height="270" data-art="champ:${c.id}"></canvas><h2 class="h1">${esc(c.name)}</h2>${UI.stars(c.star, c.pot)}
      <p><span class="tag">${cl.name}</span>${UI.marks(c)}${UI.feels(c)} <span class="tag">Power ${UI.num(st.power)}</span></p><p>${esc(soul ? `${c.from.job} from ${Sim.CITIES[c.from.city].name}, called at ${c.from.age}.` : Sim.CHAR[c.key].line)}</p>
      ${said ? `<p class="sc-line">“${esc(said)}”</p>` : ''}${soul ? `<p>Good at: ${Meta.suits(c).map(k => MetaData.POSTS.find(p => p.id === k).name.toLowerCase()).join(', ')}.</p>` : ''}${Champs.gift(c) ? `<p>In a fight: <b>${D().GIFTS[Champs.gift(c)][0]}</b>. ${D().GIFTS[Champs.gift(c)][1]}</p>` : ''}${place(c)}<div class="row sc-acts"><button class="btn${inParty(c.id) ? '' : ' go'}" data-do="ch-join">${inParty(c.id) ? 'Leave the party' : 'Join the party'}</button>${soul && c.busy !== 'exped' && c.busy !== 'visit' && G().floor.best >= 1 ? `<button class="btn" data-do="ch-post">${c.busy === 'post' ? 'Change job' : 'Give a job'}</button>` : ''}<button class="btn" data-do="ch-talk">Talk</button></div>${no ? `<p class="sc-no">${esc(no)}</p>` : ''}</section>
    <section class="panel"><h3 class="h3">Level ${c.lvl} of ${cap}</h3>${meter('XP', capped ? 1 : c.xp, capped ? 1 : Champs.xpNeed(c.lvl))}
      <div class="row">${lvlBtn(1, 'Level up')}${lvlBtn(10, 'Ten levels')}${lvlBtn(999, 'Max')}</div>
      <small class="dim">${capped ? 'At the level cap. Promote to go on.' : `Next level costs about ${UI.num(Math.max(1, Math.ceil((Champs.xpNeed(c.lvl) - c.xp) / Balance.essenceXp)))} essence. You have ${UI.num(g.res.essence)}. It buys levels, not battle experience.`}</small>
      <h3 class="h3">Promotion</h3><p class="sc-pot">${UI.grade(c)}<span>Potential: up to <b class="num">${UI.num(Champs.ceiling(c.id))}</b> power at ${c.pot} star${c.pot > 1 ? 's' : ''}, before gear.</span></p>
      ${cost ? `<p class="row">${UI.icon('essence')}<b>${UI.num(cost.essence)}</b>${UI.icon('faith')}<b>${UI.num(cost.faith)}</b></p><button class="btn${cant ? '' : ' go'}" data-do="ch-promote"${cant ? ' disabled' : ''}>Promote to ${c.star + 1} stars</button>${cant ? `<p class="dim">${esc(cant)}</p>` : ''}` : '<p>There is nowhere higher.</p>'}
      ${meter('Morale', c.morale)}${meter('Loyalty', c.loyalty)}
      <h3 class="h3">Today</h3>${feeling(c)}</section>
    <section class="panel"><h3 class="h3">Gear</h3><div class="sc-gear">${['weapon', 'armor', 'charm'].map(slot => { const it = g.gear[c.gear[slot]]; return `<button class="card r${it ? it.rar : 0}" data-do="ch-gear" data-id="${slot}">${it ? `<canvas width="72" height="72" data-art="gear:${it.id}"></canvas><small>${esc(it.name)} +${it.lvl}</small>` : `<span class="sc-hole">${UI.icon(slot)}</span><small>No ${slot === 'armor' ? 'armour' : slot}</small>`}</button>`; }).join('')}</div>
      <h3 class="h3">Skills</h3>${c.skills.map(id => { const s = D().SKILLS[id]; return `<p><b>${esc(s.name)}</b>${s.kind === 'ult' ? ' <span class="tag">Ultimate</span>' : ''}<br><small>${esc(s.text)}</small></p>`; }).join('')}${(w => w ? `<p class="dim">${w} more win${w > 1 ? 's' : ''} near your highest floor and they learn another.</p>` : '')(Champs.nextSkill(c))}${c.star < 5 ? `<p class="dim">${c.star < 3 ? 'Promotion to 3 stars teaches one more. ' : ''}An ultimate at 5.</p>` : ''}</section>
    ${carried(c)}
    ${battles(c)}
    ${training(c)}
    <section class="panel"><h3 class="h3">Numbers</h3><dl class="sc-stats">${Object.entries(STATS).map(([k, v]) => `<dt>${v}</dt><dd>${k === 'crit' ? Math.round(st[k] * 100) + '%' : k === 'critDmg' || k === 'haste' ? 'x' + st[k].toFixed(2) : Math.round(st[k])}</dd>`).join('')}</dl><ul>${sources.map(s => `<li><small>${esc(s)}</small></li>`).join('')}</ul></section>
    <section class="panel"><h3 class="h3">Bonds</h3>${bonds.map(([id, v]) => `<button class="sc-bond" data-do="ui-champ" data-id="${id}">${v < 0 ? `<b class="sc-no">${esc(first(Champs.get(+id).name))}: at odds</b>` : meter(esc(first(Champs.get(+id).name)), v)}</button>`).join('') || '<p class="dim">Fight together and they grow close.</p>'}
      ${soul && p ? `<h3 class="h3">At home</h3><p><small>${esc(waiting(c))}</small></p><div class="list">${rel.map(([i, r]) => { const q = S().people[i]; return `<button class="item" data-do="ch-kin" data-id="${i}"><span><b>${esc(q.name)}</b><br><small>${r}${q.dead ? ', died' : q.away ? ', on the Stair' : ''}${!q.dead && !q.away && globalThis.Story?.bark ? `: “${esc(Story.bark(i))}”` : ''}</small></span></button>`; }).join('')}</div><p><button class="btn sm" data-do="ch-kin" data-id="${c.pid}">Their life on Earth</button></p>` : ''}</section>
    <section class="panel"><h3 class="h3">On the Stair</h3><ul>${c.log.map(l => `<li>${esc(l[1])}</li>`).join('') || '<li>Nothing yet.</li>'}</ul>${p ? `<h3 class="h3">Before</h3><ul>${p.log.slice(0, 8).map(l => `<li>${esc(l[1])}</li>`).join('')}</ul>` : ''}</section>
    </div>
    <div class="row sc-end"><button class="btn" data-do="ch-offer">Make an offering to them</button>${soul ? '<button class="btn ghost" data-do="ch-release">Send them home</button>' : ''}</div>`;
  }
  const renderOne = () => { if (root && G()) UI.html(root, `<div class="sc-page">${detail()}</div>`); };
  const render = () => UI.current === 'champ' ? renderOne() : renderList();

  const acts = {
    'ch-tab': b => { tab = b.dataset.id; render(); }, 'ch-first': () => globalThis.Opening?.firstThree(),
    'ch-auto': () => { picked = null; Champs.autoParty(Date.now()); sound('tap'); done(); },
    'ch-token': b => { picked = picked === +b.dataset.id ? null : +b.dataset.id; render(); },
    'ch-row': b => { if (picked != null) G().formation[picked] = +b.dataset.id; picked = null; done(); },
    'ch-drop': () => { Champs.setParty(G().party.filter(id => id !== picked)); picked = null; done(); },
    'ch-add': addPicker,
    'ch-post': () => postPicker(Champs.get(cur)),
    'ch-level': b => levelUp(Champs.get(cur), +b.dataset.id), 'ch-promote': () => promote(Champs.get(cur)), 'ch-gear': b => gearPicker(Champs.get(cur), b.dataset.id),
    'ch-talk': () => { const c = Champs.get(cur), no = reason(c.id), f = globalThis.Feel?.of(c) || []; said = Champs.line(c.id, no.startsWith('Refuses') ? 'refuse' : f.length && Math.random() < 0.7 ? f[0].k : 'tap'); sound('tap'); render(); },
    'ch-bed': () => { if (Champs.get(cur).busy === 'bed') Feel.leaveBed(cur, Date.now()); else UI.toBed([cur]); done(); render(); },
    'ch-ward': () => { const no = Life.helpChild(cur, Date.now()); if (no) return UI.toast(no, { icon: 'faith' }); sound('claim'); UI.toast('It is done. They will sleep better tonight, both of them.'); done(); render(); },
    'ch-join': () => {
      const c = Champs.get(cur);
      if (inParty(c.id)) Champs.setParty(G().party.filter(x => x !== c.id));
      else { const no = reason(c.id); if (no) return UI.toast(no); if (G().party.length >= Champs.partyMax()) return makeRoom(c); Champs.setParty([...G().party, c.id]); }
      sound('tap'); done();
    },
    'ch-offer': () => offering(Champs.get(cur)), 'ch-release': () => release(Champs.get(cur)),
    'ch-kin': b => { const pid = +b.dataset.id; if (!S().follows.includes(pid)) S().follows.push(pid); UI.go('earth', { person: pid }); },
  };
  for (const k in acts) UI.on(k, acts[k]);
  document.addEventListener('change', e => { const k = e.target.dataset?.ch; if (!k) return; if (k === 'sort') sort = e.target.value; else filter = e.target.value; render(); });

  UI.screen('champs', { title: 'Champions', mount(el, args) { root = el; picked = null; tab = args?.tab || 'roster'; renderList(); }, state: () => ({ tab }), refresh: renderList, leave() { root = null; } });
  UI.screen('champ', { title: 'Champion', mount(el, args) { root = el; cur = +args?.id; /* a tapped button hands over text, and ids are compared as numbers */ const c = G() && Champs.get(cur); said = c?.heir && !c.climbs ? c.heir.line : c ? Champs.line(c.id, 'idle') : ''; renderOne(); }, refresh: renderOne, leave() { root = null; } });
}
