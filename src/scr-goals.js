// Goals: decrees, the main path, achievements, the welcome gift, Titan rewards, commandments, the codex and Genesis.
{
  const M = () => globalThis.Meta, C = () => globalThis.Champs, TD = () => globalThis.TowerData;
  const G = () => Sim.S.g, esc = s => UI.esc(s), now = () => Date.now();
  const TABS = [['decrees', 'Decrees'], ['main', 'Path'], ['ach', 'Deeds'], ['gift', 'Gift'], ['titan', 'Titan'], ['laws', 'Commandments'], ['codex', 'Codex'], ['genesis', 'Genesis']];
  const NAMES = { faith: 'Faith', essence: 'Essence', ore: 'Ore', sigil: 'Sigils', echo: 'Echo', dust: 'Stardust' };
  const GROUPS = { climb: 'The climb', souls: 'Souls', earth: 'Earth', collection: 'Collection', mercy: 'Mercy', dread: 'Dread', craft: 'Craft', oddities: 'Oddities' };
  let root = null, tab = 'decrees', chosen = null, armed = false;

  const loot = r => `<span class="st-pay">${Object.entries(r || {}).map(([k, v]) => `<span title="${NAMES[k] || k}">${UI.icon(k)}<b class="num">${UI.num(v)}</b><span class="sr">${NAMES[k] || k}</span></span>`).join('')}</span>`;
  const bar = (have, need) => `<span class="bar"><i style="width:${Math.min(100, 100 * have / (need || 1))}%"></i></span><small class="num">${UI.num(Math.min(have, need))}/${UI.num(need)}</small>`;
  // one line of anything that can be claimed
  const row = ({ title, text, have, need, reward, done, claimed, act, id, go }) => `<li class="st-row${done && !claimed ? ' st-ready' : ''}${claimed ? ' st-claimed' : ''}">
    <div class="st-what"><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}${need > 1 && !claimed ? `<span class="st-prog">${bar(have, need)}</span>` : ''}</div>
    ${loot(reward)}${claimed ? '<em class="tag">Claimed</em>' : done ? `<button class="btn go sm" data-do="${act}" data-id="${esc(id)}">Claim</button>` : go ? `<button class="btn sm" data-do="ui-go" data-id="${esc(go)}">Go</button>` : ''}</li>`;

  const view = {
    decrees() {
      const d = M().daily(now()), n = d.list.filter(q => q.done).length;
      return `<p class="dim">Three decrees a day. Miss a day and you lose nothing: finished ones are paid on their own.</p>
        <ul class="st-rows">${d.list.map((q, i) => row({ ...q, act: 'st-decree', id: i })).join('') || '<li class="empty">No decrees today.</li>'}</ul>
        <div class="st-chest panel${d.chestReady ? ' st-ready' : ''}"><b class="h3">Decree chest</b><span class="st-prog">${bar(n, d.list.length || 3)}</span>${loot(d.chestReward)}
        ${d.chest ? '<em class="tag">Opened</em>' : `<button class="btn go" data-do="st-chest"${d.chestReady ? '' : ' disabled'}>Open the chest</button>`}</div>`;
    },
    main() {
      const q = M().nextGoal();
      return `<div class="st-path panel"><small>Step ${q.step}</small><h2 class="h2">${esc(q.title)}</h2><p>${esc(q.text)}</p><span class="st-prog">${bar(q.have, q.need)}</span>${loot(q.reward)}
        ${q.done ? '<button class="btn big go" data-do="st-main">Claim</button>' : `<button class="btn big" data-do="ui-go" data-id="${esc(q.go)}">Take me there</button>`}</div>
        <p class="dim">${q.step - 1} steps behind you.</p>`;
    },
    ach() {
      const all = M().achievements(), ready = all.filter(a => a.done && !a.claimed), got = all.filter(a => a.done).length;
      const groups = [...new Set(all.map(a => a.group))].map(g => {
        const list = all.filter(a => a.group === g).sort((a, b) => (a.claimed - b.claimed) || (b.done - a.done) || (b.have / b.need - a.have / a.need));
        return `<h3 class="h3">${esc(GROUPS[g] || g)} <small class="num">${list.filter(a => a.done).length}/${list.length}</small></h3><ul class="st-rows">${list.map(a => row({ ...a, act: 'st-ach' })).join('')}</ul>`;
      }).join('');
      return `<div class="st-head"><b>${got} of ${all.length} done</b><button class="btn go" data-do="st-all"${ready.length ? '' : ' disabled'}>Claim all${ready.length ? ` (${ready.length})` : ''}</button></div>${groups}`;
    },
    gift() {
      const q = M().gift(now()), L = globalThis.MetaData.GIFTS, week = Math.floor(q.i / 7);
      return `<p class="dim">One parcel for each day you visit. They wait as long as you like.</p>
        <ol class="st-gifts">${L.slice(week * 7, week * 7 + 7).map((p, j) => { const i = week * 7 + j, state = i < q.i ? 'st-claimed' : i === q.i && q.available ? 'st-ready' : ''; return `<li class="${state}"><small>Day ${i + 1}</small><b>${esc(p.name)}</b>${loot(p.reward)}${i < q.i ? '<em class="tag">Yours</em>' : ''}</li>`; }).join('')}</ol>
        <div class="st-chest panel${q.available ? ' st-ready' : ''}"><b class="h3">${esc(q.available ? q.name : 'Next: ' + q.name)}</b>${loot(q.reward)}${q.available ? '<button class="btn big go" data-do="st-gift">Unwrap</button>' : '<p>Come back tomorrow, or whenever.</p>'}</div>`;
    },
    titan() {
      if (G().floor.best < 5) return '<p class="empty">Clear floor 5 and something very large will take an interest.</p>';
      const t = M().titan(now());
      return `<div class="st-path panel"><h2 class="h2">${esc(t.name)}</h2><p>Score by damage. Nobody dies. A new one comes every week, and unclaimed rewards are paid then.</p>
        <p>Best this week <b class="num">${UI.num(t.best)}</b>, attempts <b class="num">${t.tries}</b></p><button class="btn big go" data-do="st-titan">Attempt</button></div>
        <ul class="st-rows">${t.tiers.map(q => row({ title: q.name, text: `${UI.num(q.score)} damage`, have: t.best, need: q.score, reward: q.reward, done: q.reached, claimed: q.claimed, act: 'st-tier', id: q.i })).join('')}</ul>`;
    },
    laws() {
      const laws = M().laws(), on = laws.filter(l => l.on).length;
      return `<p class="dim">Up to ${globalThis.MetaData.MAX_LAWS} commandments at once. Each gives something and costs something. <b>${on} in force.</b></p>
        <ul class="st-laws">${laws.map(l => `<li class="${l.on ? 'st-on' : ''}"><b>${esc(l.name)}</b><small class="st-gain">${esc(l.gain)}</small><small class="st-price">${esc(l.price)}</small>${l.lean ? `<small class="dim">Leans ${l.lean > 0 ? 'Grace' : 'Dread'}</small>` : ''}
          <button class="btn sm${l.on ? ' on' : ''}" data-do="st-law" data-id="${esc(l.id)}" aria-pressed="${l.on}"${!l.on && l.full ? ' disabled' : ''}>${l.on ? 'Repeal' : 'Declare'}</button></li>`).join('')}</ul>`;
    },
    codex() {
      const cx = G().codex, D = TD(), met = Object.keys(cx.enemies), foes = Object.keys(D.ENEMIES);
      const tile = (art, name, text) => `<li title="${esc(text || '')}"><canvas width="100" height="100" data-art="${esc(art)}" aria-hidden="true"></canvas><b>${esc(name)}</b></li>`;
      const places = D.ACTS.map((a, i) => cx.places[i + 1] ? `<li class="st-place" style="--sky:${a.palette.sky};--gnd:${a.palette.ground}"><b>${esc(a.name)}</b><small>${esc(a.blurb)}</small></li>` : '').join('');
      const fallen = D.ACTS.map((a, i) => G().floor.best >= (i + 1) * 10 ? [a.boss, D.BOSSES[a.boss]] : null).filter(Boolean);
      return `<h3 class="h3">Enemies met <small>${met.filter(id => D.ENEMIES[id]).length}/${foes.length}</small></h3><ul class="st-tiles">${met.map(id => D.ENEMIES[id] ? tile('enemy:' + id, D.ENEMIES[id].name, D.ENEMIES[id].text) : '').join('') || '<li class="empty">Nothing yet. Climb.</li>'}</ul>
        <h3 class="h3">Legends</h3><ul class="st-tiles">${Object.keys(cx.legends).map(k => tile('legend:' + k, Sim.CHAR[k]?.name || k)).join('') || '<li class="empty">None has answered yet.</li>'}</ul>
        <h3 class="h3">Places</h3><ul class="st-places">${places || '<li class="empty">You have not seen any of the Stair.</li>'}</ul>
        <h3 class="h3">Champions of dead gods</h3><ul class="st-places">${fallen.map(([id, b]) => `<li class="st-fav"><canvas width="100" height="100" data-art="enemy:${esc(id)}" aria-hidden="true"></canvas><div><b>${esc(b.name)}</b><small>${esc(b.title)}</small><small><i>“${esc(b.lines[0])}”</i></small></div></li>`).join('') || '<li class="empty">Each tenth floor holds one.</li>'}</ul>
        ${G().ascended.length ? `<h3 class="h3">Your Legends from earlier worlds</h3><ul class="st-places">${G().ascended.map(a => `<li><div><b>${esc(a.name)}</b><small>World ${a.world}. ${esc(a.epitaph)}</small></div></li>`).join('')}</ul>` : ''}`;
    },
    genesis() {
      const why = M().canGenesis(), perks = M().perkList();
      const shop = `<h3 class="h3">Echo perks <small>you have <b class="num">${UI.num(G().res.echo)}</b> echo</small></h3><ul class="st-laws">${perks.map(p => `<li><b>${esc(p.name)} <span class="num">${p.lvl}/${p.max}</span></b><small>${esc(p.text)}</small>${p.cost == null ? '<em class="tag">Complete</em>' : `<button class="btn sm" data-do="st-perk" data-id="${esc(p.id)}"${p.can ? '' : ' disabled'}>${UI.icon('echo')}<span class="num">${UI.num(p.cost)}</span></button>`}</li>`).join('')}</ul>`;
      if (G().floor.best < 30) return `<div class="st-path panel"><h2 class="h2">Genesis</h2><p>${esc(why)}</p><span class="st-prog">${bar(G().floor.best, 30)}</span><p class="dim">Begin the world again with new people. You keep your perks, codex and achievements, and one champion becomes a Legend of the next world.</p></div>${shop}`;
      const list = C().list(c => c.kind === 'soul').sort((a, b) => C().power(b.id) - C().power(a.id)).slice(0, 12);
      return `<div class="st-path panel"><h2 class="h2">Genesis</h2><p>This Earth ends. Ten thousand new people wake up. Your Stair starts again at floor 1.</p><p><b>Kept:</b> perks, codex, achievements, relics, Legends and echo. <b>Gone:</b> everyone else, buildings, gear and resources.</p>
        ${why ? `<p class="st-warn">${esc(why)}</p>` : `<p>Choose who is remembered:</p><div class="st-pick">${list.map(c => UI.champCard(c, { do: 'st-pick', sel: chosen === c.id, small: true })).join('')}</div>
        <button class="btn big ${armed ? 'danger' : 'go'}" data-do="st-genesis"${chosen ? '' : ' disabled'}>${armed ? 'Yes, end this world' : 'Begin again'}</button>`}</div>${shop}`;
    },
  };

  function render() {
    if (!root) return;
    let body; try { body = view[tab](); } catch (e) { console.error(e); body = '<p class="empty">This page is not ready.</p>'; }
    UI.html(root.querySelector('.st-body'), body);
  }
  function show(t) {
    tab = view[t] ? t : 'decrees'; armed = false;
    for (const b of root.querySelectorAll('[role=tab]')) { b.setAttribute('aria-selected', b.dataset.tab === tab); if (b.dataset.tab === tab) b.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }
    render(); root.scrollTop = 0;
  }
  // the engine has already paid; this only makes it feel like it
  function paid(button, reward, big) {
    if (!reward) return;
    if (big) UI.reward(reward, big); else { globalThis.Sound?.play?.('claim'); UI.fly(button, reward); }
    UI.save(); UI.refresh(); render();
  }

  UI.on('st-tab', b => show(b.dataset.tab));
  UI.on('st-decree', b => paid(b, M().claimDaily(+b.dataset.id)));
  UI.on('st-chest', b => paid(b, M().claimChest(), 'The decree chest'));
  UI.on('st-main', b => paid(b, M().claimMain(), 'One step further'));
  UI.on('st-ach', b => paid(b, M().claimAch(b.dataset.id)));
  UI.on('st-all', b => {
    const sum = {};
    for (const a of M().achievements()) if (a.done && !a.claimed) for (const [k, v] of Object.entries(M().claimAch(a.id) || {})) sum[k] = (sum[k] || 0) + v;
    paid(b, sum, 'All your deeds');
  });
  UI.on('st-gift', b => { const q = M().gift(now()); paid(b, M().claimGift(now()), q.name); });
  UI.on('st-tier', b => paid(b, M().claimTitan(+b.dataset.id)));
  UI.on('st-law', b => {
    const id = b.dataset.id, on = !G().laws.includes(id);
    if (M().setLaw(id, on)) { globalThis.Sound?.play?.(on ? 'goal' : 'tap'); UI.save(); render(); }
  });
  UI.on('st-perk', b => { if (M().buyPerk(b.dataset.id)) { globalThis.Sound?.play?.('levelup'); UI.save(); UI.refresh(); render(); } });
  UI.on('st-pick', b => { chosen = +b.dataset.id; armed = false; render(); });
  UI.on('st-genesis', async () => {
    if (!armed) { armed = true; return render(); }
    armed = false;
    const world = M().genesis(chosen, now(), now() % 2147483647);
    chosen = null;
    if (!world) return render();
    globalThis.Sound?.play?.('charge');
    await UI.scene(globalThis.Story?.scene?.('first-genesis'));
    UI.adopt?.(world);
  });

  UI.screen('goals', {
    title: 'Goals',
    mount(el, args) {
      root = el;
      el.innerHTML = `<div class="st-goals"><div class="tabs" role="tablist">${TABS.map(([k, label]) => `<button role="tab" data-do="st-tab" data-tab="${k}">${label}</button>`).join('')}</div><div class="st-body"></div></div>`;
      if (!M()) return;
      show(args?.tab || tab);
    },
    refresh: () => { if (M() && root) render(); },
    leave() { root = null; armed = false; },
  });
}
