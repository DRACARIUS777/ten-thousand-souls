// The floating island: tap a building for its sheet, or a wandering champion for a word.
{
  const G = () => Sim.S.g, Meta = () => globalThis.Meta, Data = () => globalThis.MetaData, esc = s => UI.esc(s), sound = (n, o) => globalThis.Sound?.play?.(n, o);
  const KEYS = Object.keys(globalThis.MetaData.BUILDINGS), GATE = 'gate', TITLES = { errands: 'Errands', staff: 'Staff', people: 'Who is where' };
  const nameOf = k => Data()?.BUILDINGS[k]?.name || k[0].toUpperCase() + k.slice(1), lvlOf = k => G().build[k] || 0, eff = n => Meta()?.effect?.(n) || 0, first = n => n.split(' ')[0];
  let root = null, cv = null, W = 0, H = 0, spots = {}, walkers = [], crowd = '', sheet = null, fx = null, t = 0, second = 0, bubble = null, ro = null, trip = null, hiring = null;
  const crew = new Set();

  const mins = ms => ms <= 0 ? 'done' : ms < 3600000 ? Math.ceil(ms / 60000) + ' min' : Math.floor(ms / 3600000) + ' h ' + Math.floor(ms % 3600000 / 60000) + ' min';
  const left = end => `<b data-left="${end}">${mins(end - Date.now())}</b>`;
  const face = c => `<canvas class="sc-thumb" width="48" height="54" data-art="champ:${c.id}"></canvas>`;
  const bar = v => `<span class="bar"><i style="width:${Math.min(100, v)}%"></i></span>`;
  const champRow = (c, text) => `<div class="item"><button class="sc-link" data-do="ui-champ" data-id="${c.id}">${face(c)}<b>${esc(c.name)}</b></button><span class="sc-grow"><small>${text}</small></span></div>`;
  const at = k => Champs.list(c => Champs.where(c, Date.now()).at === k);
  const spare = () => Champs.list(c => !G().party.includes(c.id) && !c.busy);

  // ---- what each building does, beyond its numbers ----
  const BODY = {
    circle: () => '<p><button class="btn go" data-sa="go" data-id="summon">Make a Call</button></p>',
    barracks: () => `<p><b>${Champs.beds()} of ${Champs.cap()}</b> beds taken in the whole Sanctum. The Houses add more, for less.</p>`,
    houses: () => `<p><b>${Champs.beds()} of ${Champs.cap()}</b> beds taken in the whole Sanctum: 12 to begin with, ${Data().BUILDINGS.barracks.fx(lvlOf('barracks')).rosterCap} in the Barracks, ${Data().BUILDINGS.houses.fx(lvlOf('houses')).rosterCap} here.</p>`,
    kitchen: () => '', storehouse: () => '',
    yard: () => `${arena()}<h3 class="h3">The yard</h3><p>Resting champions earn <b>${eff('yardXp')}</b> XP a minute.</p><div class="list">${spare().slice(0, 12).map(c => champRow(c, `Level ${c.lvl} ${bar(100 * c.xp / Champs.xpNeed(c.lvl))}`)).join('') || '<p class="empty">Everyone is busy.</p>'}</div>`,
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
    if (k === 'staff' || hiring) return staff();
    if (k === 'people') return people();
    const lvl = lvlOf(k), b = Data()?.BUILDINGS[k], cost = lvl < 10 ? Balance.building(k, lvl) : null, no = Meta()?.canBuild ? Meta().canBuild(k) : 'The builders are not here yet.';
    return `<p class="dim">${esc(b?.blurb || '')}</p><section class="panel"><p><span class="tag">${lvl ? 'Level ' + lvl : 'Not built'}</span> ${esc(lvl ? b?.levels[lvl - 1] || '' : '')}</p>
      ${cost ? `<p><b>${lvl ? 'Next' : 'Once built'}:</b> ${esc(b?.levels[lvl] || '')}</p><p class="row">${UI.icon('faith')}<b>${UI.num(cost.faith)}</b>${UI.icon('ore')}<b>${UI.num(cost.ore)}</b><span class="sc-grow"></span><button class="btn go" data-sa="build"${no ? ' disabled' : ''}>${lvl ? 'Upgrade' : 'Build'}</button></p>${no ? `<p class="dim">${esc(no)}</p>` : ''}` : '<p>As grand as it gets.</p>'}</section>
      ${lvl ? work(k) + BODY[k]() + here(k) : ''}`;
  }
  // the job that belongs to a building, and who is there now
  const work = k => Meta().posts().filter(q => q.at === k).map(q => `<h3 class="h3">${esc(q.name)}</h3><div class="list">${post(q)}</div>`).join('');
  const here = k => { const list = k === 'infirmary' ? [] : at(k); return list.length ? `<h3 class="h3">Here now</h3><div class="list">${list.slice(0, 12).map(c => champRow(c, esc(Champs.where(c, Date.now()).text))).join('')}</div>${list.length > 12 ? `<p class="dim">And ${list.length - 12} more.</p>` : ''}` : ''; };
  function people() {
    const groups = new Map([[GATE, []], ...KEYS.map(k => [k, []]), ['', []]]);
    for (const c of Champs.list()) groups.get(Champs.where(c, Date.now()).at).push(c);
    return [...groups].filter(([, l]) => l.length).map(([k, l]) => `<h3 class="h3">${esc(k === GATE ? 'Foot of the Stair' : k ? nameOf(k) : 'Away')} <small class="dim">${l.length}</small></h3><div class="list">${l.map(c => champRow(c, esc(Champs.where(c, Date.now()).text))).join('')}</div>`).join('') || '<p class="empty">Nobody lives here yet.</p>';
  }
  // ---- staff ----
  const post = q => `<div class="item">${q.who ? face(q.who) : `<canvas class="sc-thumb" width="56" height="56" data-art="building:${q.at}"></canvas>`}<span class="sc-grow"><b>${esc(q.name)}</b>${q.who ? ` <small>${esc(q.who.name)}</small>` : sheet?.k === 'staff' ? ` <small>at the ${esc(nameOf(q.at))}</small>` : ''}<br><small>${esc(q.who ? q.text : q.open ? q.blurb : `Needs the ${nameOf(q.at)}.`)}</small></span>
      <span class="row">${q.who ? `<button class="btn sm ghost" data-sa="dismiss" data-id="${q.id}">Relieve</button>` : ''}<button class="btn sm${q.who ? '' : ' go'}" data-sa="hire" data-id="${q.id}"${q.open ? '' : ' disabled'}>${q.who ? 'Change' : 'Appoint'}</button></span></div>`;
  function staff() {
    const M = Meta(), list = M.posts(), p = list.find(q => q.id === hiring);
    if (!p) return `<p class="dim">Whoever takes a post stays off the Stair. More stars do it better, and the right person half as well again.</p><div class="list">${list.map(post).join('')}</div>`;
    // best first; between equals, whoever the Stair will miss least
    const can = Champs.list(c => c.kind === 'soul' && c.busy !== 'exped' && c.busy !== 'visit' && c !== p.who && !Champs.descending(c.id)).map(c => ({ c, v: Math.abs(M.postPower(c, p)), pw: Champs.power(c.id) })).sort((a, b) => b.v - a.v || a.pw - b.pw);
    return `<h3 class="h3">Who will be the ${esc(p.name.toLowerCase())}?</h3><p class="dim">${esc(p.blurb)}</p><div class="list">${can.map(({ c }) => `<button class="item" data-sa="appoint" data-id="${c.id}">${face(c)}<span class="sc-grow"><b>${esc(c.name)}</b> ${UI.stars(c.star)}<br><small>${M.suits(c).includes(p.id) ? `<b>${p.jobs.includes(c.from.job) ? `Was a ${esc(c.from.job.toLowerCase())}.` : 'A natural.'}</b> ` : ''}${esc(p.say(M.postPower(c, p)))}${G().party.includes(c.id) ? ' Leaves the party.' : c.busy === 'post' ? ` Now the ${esc(M.postHeld(c.id).name.toLowerCase())}.` : goes(c)}</small></span></button>`).join('') || '<p class="empty">Nobody is free. Call someone.</p>'}</div>
      <div class="row end"><button class="btn" data-sa="hire">Back</button></div>`;
  }
  // ---- the arena ----
  const goes = c => G().party.includes(c.id) ? ' Leaves the party.' : c.busy === 'post' ? ` Leaves the job of ${esc(Meta().postHeld(c.id).name.toLowerCase())}.` : c.busy === 'arena' ? c.spar != null ? ` Stops sparring with ${esc(first(Champs.get(c.spar).name))}.` : ' Gives up their place in the arena.' : '';
  const part = (k, v) => k === 'sense' ? (Math.floor(v * 10) / 10).toFixed(1) : v.toFixed(1) + '%';
  function arena() {
    const L = HeroData.LESSONS, A = Balance.train.arena, l = Champs.pupils(), all = Champs.places(), teachers = Champs.list(c => Champs.rank(c) >= 3 && c.busy !== 'arena' && !Champs.noArena(c));
    return `<h3 class="h3">The arena</h3><p class="dim">One lesson at a time, three times as fast as practising alone and no further: half of what they can reach, and the rest has to be fought for. Once floor ${Balance.train.stayFloor} is cleared, those with nowhere else to be, or here to stay, can learn all of it. Nobody in the arena climbs or works, and you can take them out at any time.</p>
      <div class="list">${l.map(c => { const x = Champs.lesson(c), mate = Champs.partner(c.id), to = (x.most - x.have) / x.rate, hurt = Math.max(c.wound, c.away) > Date.now();
        return `<div class="item sc-pupil"><button class="sc-link" data-do="ui-champ" data-id="${c.id}">${face(c)}<b>${esc(c.name)}</b></button><span class="sc-grow"><small>${L[c.lesson][0]} ${part(c.lesson, x.have)} of ${part(c.lesson, Math.max(x.most, x.have))}${hurt ? '. Starts once they are well.' : x.done ? '. <b>Nothing left to learn here at this level.</b>' : to > 0 ? `, about ${mins(to * 60000)} to go` : `. Hearing about ${x.tells.length} kind${x.tells.length > 1 ? 's' : ''} of enemy`}</small>${bar(x.most > 0 ? 100 * x.have / x.most : 100)}</span>
          <span class="row sc-lessons" role="group" aria-label="Lesson">${Object.entries(L).map(([k, [name]]) => `<button class="btn sm" aria-pressed="${k === c.lesson}" data-sa="lesson" data-id="${c.id}" data-k="${k}">${name}</button>`).join('')}</span>
          ${c.lesson === 'sense' ? `<span class="row"><small>${mate ? `Sparring partner: <b>${esc(mate.name)}</b>` : `A ${HeroData.RANKS[3][0]} as sparring partner ${Champs.settled(c) ? '' : `takes this to ${Math.round(A.spar * 100)}% of what their level asks for, and `}tells them about the enemies they know.${teachers.length ? '' : ' You have none free.'}`}</small>${mate ? `<button class="btn sm ghost" data-sa="out" data-id="${mate.id}">Send away</button>` : teachers.length ? `<button class="btn sm" data-sa="in" data-id="${c.id}">Find one</button>` : ''}</span>` : ''}
          <span class="row"><button class="btn sm ghost" data-sa="out" data-id="${c.id}">Take out</button></span></div>`; }).join('')}
      ${l.length < all ? `<button class="item" data-sa="in"><span><b>Send somebody in</b><br><small>${all - l.length} of ${all} place${all > 1 ? 's' : ''} free</small></span></button>` : ''}</div>`;
  }
  function arenaPicker(pupil) { // who goes in, or with `pupil` who teaches them
    const inside = c => c.busy === 'arena' && c.spar == null, list = Champs.list(c => !Champs.noArena(c) && (pupil ? c.id !== pupil.id && Champs.rank(c) >= 3 && Champs.partner(pupil.id) !== c : !inside(c)))
      .map(c => { const k = Champs.nextLesson(c); return { c, k, done: Champs.lesson(c, k).done, busy: goes(c) ? 1 : 0, pw: Champs.power(c.id) }; }).sort((a, b) => (pupil ? 0 : a.done - b.done) || a.busy - b.busy || b.pw - a.pw);
    const m = UI.modal({ title: pupil ? `Who spars with ${first(pupil.name)}?` : 'Who goes into the arena?', html: `<div class="list">${list.map(({ c, k, done }) => `<button class="item" data-go="${c.id}"><canvas class="sc-thumb" width="48" height="54" data-art="champ:${c.id}"></canvas><span><b>${esc(c.name)}</b> ${UI.stars(c.star)}<br><small>Level ${c.lvl} ${esc(HeroData.CLASSES[c.cls].name)}. ${pupil ? esc(HeroData.RANKS[Champs.rank(c)][0]) + '.' : done ? 'Nothing to learn here at this level.' : `Lacks ${HeroData.LESSONS[k][0].toLowerCase()} most.`}${goes(c)}</small></span></button>`).join('') || '<p class="empty">Nobody is free.</p>'}</div>` });
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      const no = pupil ? Champs.spar(pupil.id, +b.dataset.go) : Champs.enterArena(+b.dataset.go); if (no) return UI.toast(no);
      sound('tap'); m.close(); UI.save(); UI.refresh(); redraw();
    });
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
  function open(k, arrived) {
    sheet?.m.close(); hiring = null;
    const m = UI.modal({ title: TITLES[k] || nameOf(k), cls: 'sc-sheet', onClose: () => { if (sheet?.m === m) sheet = null; } });
    sheet = { k, m, body: m.el.querySelector('.body') }; redraw();
    if (arrived && UI.behind()) m.el.querySelector('.body').insertAdjacentHTML('beforebegin', `<button class="btn sm sc-back" data-do="ui-back"><i aria-hidden="true"></i>Back to ${esc(UI.behind())}</button>`); // the top bar's own Back is behind this sheet
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-sa]'); if (b && !b.disabled && sheet) act(b); });
  }
  const spent = () => { sound('coin'); UI.save(); UI.refresh(); redraw(); };
  function act(b) {
    const id = b.dataset.id, a = b.dataset.sa, k = sheet.k;
    if (a === 'go') UI.go(id);
    else if (a === 'names') UI.go('champs', { tab: 'fallen' });
    else if (a === 'build') {
      if (!Meta().build(k)) return;
      sound('build'); fx = { k, at: t }; UI.save(); UI.refresh(); redraw();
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
    else if (a === 'in') arenaPicker(id ? Champs.get(+id) : null);
    else if (a === 'out' || a === 'lesson') { const no = a === 'out' ? Champs.leaveArena(+id) && '' : Champs.enterArena(+id, b.dataset.k); if (no) return UI.toast(no); sound('tap'); UI.save(); UI.refresh(); redraw(); }
    else if (a === 'trip') { trip = id; redraw(); }
    else if (a === 'crew') { const n = +id; if (crew.has(n)) crew.delete(n); else if (crew.size < 3) crew.add(n); else UI.toast('Three at most.'); redraw(); }
    else if (a === 'send') { const no = Meta().sendExped(trip, [...crew], Date.now()); if (no) return UI.toast(no); trip = null; crew.clear(); sound('tap'); UI.save(); UI.refresh(); redraw(); }
    else if (a === 'claim') {
      const r = Meta().claimExped(+id, Date.now()); if (!r) return;
      sound('claim'); UI.fly(b, r.reward); UI.save(); UI.refresh(); redraw(); UI.toast(`${r.name}: ${r.story}`);
    }
  }

  // ---- the scene ----
  function layout() {
    if (!cv) return;
    const box = cv.parentElement; W = box.clientWidth; H = box.clientHeight; if (!W || !H) return;
    const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; cv.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    spots = globalThis.Art?.sanctumSpots?.(W, H) || Object.fromEntries(KEYS.map((k, i) => [k, { x: (i % 3) * W / 3, y: Math.floor(i / 3) * H / 3, w: W / 3, h: H / 3 }]));
    for (const b of box.querySelectorAll('.sc-spot')) { const s = spots[b.classList.contains('sc-gate') ? GATE : b.dataset.id]; if (s) Object.assign(b.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' }); }
    gather(); paint();
  }
  function labels() {
    if (!root) return;
    for (const b of root.querySelectorAll('.sc-spot:not(.sc-gate)')) {
      const k = b.dataset.id, lvl = lvlOf(k), can = Meta()?.canBuild?.(k) === '';
      UI.html(b, `<span>${esc(nameOf(k).replace('Calling ', '').replace('Training ', ''))} <b>${lvl || 'new'}</b>${can ? '<i class="badge" aria-label="can upgrade">+</i>' : ''}</span>`);
    }
    gather();
  }
  // everybody who is in the Sanctum stands at the building they are in; three fit in front of one (two on a phone), the rest are a number
  const SIDE = [[-0.56, 0.02], [0.56, 0.05]];
  const tall = () => Math.max(36, (spots[KEYS[0]]?.w || 80) * 0.52); // how tall a person is drawn
  function gather() {
    if (!cv || !W) return;
    const by = {}; for (const c of Champs.list()) { const k = Champs.where(c, Date.now()).at; if (spots[k]) (by[k] ||= []).push(c); }
    const sig = W + JSON.stringify(Object.entries(by).map(([k, l]) => [k, l.map(c => c.id)])); if (sig === crowd) return; crowd = sig;
    const box = root.querySelector('.sc-people'), size = tall(), badged = new Set(); let markup;
    const badge = k => [Math.min(W - 48, spots[k].x + spots[k].w * 0.86), spots[k].y + spots[k].h * 0.28];
    const person = (x, y) => walkers.some(w => Math.abs(w.x - x) < 24 + size * 0.32 && Math.abs(w.y - y) < size * 0.6);
    const hidden = (x, y) => [...badged].some(k => { const [l, t] = badge(k); return Math.abs(l + 22 - x) < 24 + size * 0.16 && Math.abs(t + 22 - (y - size + Math.max(44, size) / 2)) < 30; });
    for (let before = -1; before < badged.size;) { // whoever does not fit adds a badge, and that badge may be in somebody's way: again, until no new one comes
      before = badged.size; markup = ''; walkers = [];
      for (const [k, l] of Object.entries(by)) {
        const s = spots[k], most = W < 1000 && l.length > 2 ? 1 : 2; let put = 0;
        for (const [i, [dx, dy]] of SIDE.entries()) {
          const x = Math.max(26, Math.min(W - 26, s.x + s.w * (0.5 + dx))), y = s.y + s.h * (0.88 + dy), c = l[put];
          if (put >= most || !c || person(x, y) || hidden(x, y)) continue;
          put++; walkers.push({ id: c.id, x, y, n: i }); markup += `<button class="sc-walker" data-do="sa-say" data-id="${c.id}" aria-label="Talk to ${esc(c.name)}"></button>`;
        }
        if (l.length > put) { const [x, y] = badge(k); badged.add(k); markup += `<button class="sc-more" data-do="sa-open" data-id="${k === GATE ? 'people' : k}" style="left:${x}px;top:${y}px" aria-label="${l.length - put} more at the ${k === GATE ? 'Stair' : esc(nameOf(k))}">+${l.length - put}</button>`; }
      }
    }
    box.innerHTML = markup; walkers.forEach((w, i) => { w.el = box.querySelectorAll('.sc-walker')[i]; });
  }
  function paint() {
    if (!cv || !W) return;
    const g = cv.getContext('2d'), A = globalThis.Art;
    A?.sanctum?.(g, G().build, W, H, t);
    const size = tall();
    walkers.forEach((w, i) => {
      const c = Champs.get(w.id); if (!c) return;
      // a few steps to and fro, so nobody needs a path finder
      const a = t * (0.25 + (i % 3) * 0.08) + i * 2, x = Math.max(26, Math.min(W - 26, w.x + Math.sin(a) * size * 0.16)), y = w.y, moving = Math.abs(Math.cos(a)) > 0.75;
      const pose = { state: moving ? 'walk' : 'idle', t: t + i, face: moving ? Math.sign(Math.cos(a)) : w.n === 1 ? -1 : 1 };
      if (c.kind === 'legend') A?.legend?.(g, c.key, x, y, size, pose); else A?.soul?.(g, c.look, c.cls, c.star, x, y, size, pose);
      const s = w.el.style; s.transform = `translate(${x - 22}px,${y - size}px)`; s.height = size + 'px';
      if (bubble?.id === w.id) bubble.el.style.transform = `translate(${Math.max(4, Math.min(W - 224, x - 110))}px,${Math.max(4, y - size - 12)}px) translateY(${y - size < 110 ? '0' : '-100%'})`;
    });
    if (fx && A?.fx) { const k = (t - fx.at) / 0.9, s = spots[fx.k]; if (k >= 1 || !s) fx = null; else { A.fx(g, 'levelup', s.x + s.w / 2, s.y + s.h * 0.6, k, s.w * 0.8); A.fx(g, 'burst', s.x + s.w / 2, s.y + s.h * 0.4, k, s.w * 0.6); } }
  }
  function say(id) {
    const c = Champs.get(id); if (!c) return;
    bubble?.el.remove(); const el = document.createElement('div'); el.className = 'sc-bubble'; el.setAttribute('role', 'status');
    el.innerHTML = `<b>${esc(first(c.name))}</b> <small>${esc(Champs.where(c, Date.now()).text)}</small><br>${esc(Champs.line(id, 'idle'))}`; cv.parentElement.append(el); sound('tap');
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
      root = el; t = 0; bubble = fx = null; crowd = '';
      el.innerHTML = `<div class="sc-island"><canvas aria-hidden="true"></canvas>${KEYS.map(k => `<button class="sc-spot" data-do="sa-open" data-id="${k}"></button>`).join('')}<button class="sc-spot sc-gate" data-do="ui-go" data-id="stair"><span>The Stair</span></button><div class="sc-people"></div></div>
        <div class="row sc-dock"><button class="btn go" data-do="sa-open" data-id="staff">Staff</button><button class="btn go" data-do="sa-open" data-id="errands">Errands</button><button class="btn" data-do="sa-open" data-id="people">People</button><button class="btn" data-do="sa-list">All buildings</button>${under()}</div>`;
      cv = el.querySelector('canvas');
      labels(); ro = new ResizeObserver(layout); ro.observe(cv.parentElement); layout(); if (args?.sheet) open(args.sheet, true);
    },
    tick(dt) {
      t += dt; if (bubble && t > bubble.until) { bubble.el.remove(); bubble = null; }
      paint();
      if ((second += dt) < 1) return;
      second = 0; gather(); for (const e of document.querySelectorAll('[data-left]')) e.textContent = mins(e.dataset.left - Date.now());
    },
    refresh: redraw,
    state: () => ({ sheet: sheet?.k }), // coming back opens the same sheet
    leave() { ro?.disconnect(); sheet?.m.close(); root = cv = null; walkers = []; },
  });
  UI.on('sa-open', b => open(b.dataset.id));
  UI.on('sa-say', b => say(+b.dataset.id));
  UI.on('sa-list', () => {
    const m = UI.modal({ title: 'All buildings', html: `<div class="list">${KEYS.map(k => `<button class="item" data-k="${k}"><canvas class="sc-thumb" width="56" height="56" data-art="building:${k}"></canvas><span><b>${esc(nameOf(k))}</b><br><small>${lvlOf(k) ? 'Level ' + lvlOf(k) : 'Not built'}</small></span></button>`).join('')}</div>` });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { m.close(); open(b.dataset.k); } });
  });
}
