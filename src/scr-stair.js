// The Stair: the whole tower as one long climb, and the sheet you read before sending people up it.
{
  const A = () => globalThis.Arena, C = () => globalThis.Champs, TD = () => globalThis.TowerData, M = () => globalThis.Meta;
  const G = () => Sim.S.g, esc = s => UI.esc(s);
  const ROWS = ['Front', 'Middle', 'Back'];
  const GOAL = { slay: 'Defeat every enemy.', hold: 'Stay alive until the clock runs out.', guard: 'Keep the lantern from being broken. Half of them run straight for it.', escort: 'Get the cart across in one piece. Half of them run straight for it.', boss: 'Bring down the keeper of this landing.' };
  let root = null, drawn = '', sheet = null;

  const actOf = i => TD().ACTS[(i - 1) % TD().ACTS.length];
  const bossDef = act => TD().BOSSES?.[act.boss] || TD().ENEMIES?.[act.boss];
  const pal = p => `--sky:${p.sky};--far:${p.far};--mid:${p.mid};--gnd:${p.ground};--acc:${p.accent};--deep:${p.ink}`;
  const starRow = n => `<span class="st-pips" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;

  function node(n, best) {
    const boss = n % 10 === 0, elite = !boss && n % 5 === 0, state = n <= best ? 'done' : n === best + 1 ? 'now' : 'locked';
    const stars = G().floor.stars[n] || 0, act = actOf(Math.ceil(n / 10)), def = boss && bossDef(act);
    const label = `Floor ${n}${boss ? ', boss' : elite ? ', elite' : ''}, ${state === 'done' ? stars + ' stars' : state === 'now' ? 'next to climb' : 'locked'}`;
    const party = state === 'now' ? `<span class="st-here">${G().party.filter(id => C().get(id)).map(id => `<canvas width="80" height="90" data-art="champ:${esc(id)}"></canvas>`).join('')}</span>` : '';
    return `<li class="st-step" style="--x:${boss ? 0 : Math.round(Math.sin(n * 0.8) * 100)}">
      <button class="st-node st-${state}${boss ? ' st-boss' : elite ? ' st-elite' : ''}" data-do="st-floor" data-n="${n}" aria-label="${label}">
        ${boss ? `<canvas width="260" height="220" data-art="enemy:${esc(act.boss)}" aria-hidden="true"></canvas><b>${state === 'done' ? esc(def?.name || 'The keeper') : 'Floor ' + n}</b><small>${state === 'done' ? `Floor ${n}` : 'Something waits'}</small>` : `<b>${n}</b>${elite ? '<small>Elite</small>' : ''}`}
        ${state === 'done' ? starRow(stars) : ''}${state === 'now' ? '<em class="tag">Climb</em>' : ''}
      </button>${party}</li>`;
  }

  function actBlock(i, best) {
    const act = actOf(i), first = (i - 1) * 10 + 1;
    let steps = ''; for (let n = first + 9; n >= first; n--) steps += node(n, best);
    return `<section class="st-act" style="${pal(act.palette)}"><ol class="st-steps">${steps}</ol>
      <header class="st-gate"><canvas width="1000" height="260" data-act="${i}" aria-hidden="true"></canvas><div><h2 class="h2">${esc(act.name)}</h2><p>${esc(act.blurb)}</p><small>Act ${i}: floors ${first} to ${first + 9}</small></div></header></section>`;
  }

  function titanCard() {
    const best = G().floor.best;
    if (best < 5) return `<div class="st-titan panel st-shut"><h2 class="h3">The Titan</h2><p>Something very large visits once a week. It will not notice you until floor 5 is cleared.</p></div>`;
    let t = null; try { t = M()?.titan?.(Date.now()); } catch (e) { console.warn(e); }
    return `<div class="st-titan panel"><div><h2 class="h3">${esc(t?.name || 'The Titan')}</h2><p>Weekly Titan. Nobody dies. Best <b class="num">${UI.num(t?.best || 0)}</b></p></div>
      <div class="col"><button class="btn go" data-do="st-titan">Attempt</button><button class="btn sm" data-do="st-titan-loot">Rewards</button></div></div>`;
  }

  function underCard() {
    const U = globalThis.Under; if (!U) return '';
    const why = U.open?.() || '';
    return `<div class="st-under panel"><div><h2 class="h3">The Undercroft</h2><p>${esc(why || 'What fell off the Stair is still down there. Nobody dies in it.')}</p></div><button class="btn" data-do="ui-go" data-id="under"${why ? ' disabled' : ''}>Descend</button></div>`;
  }

  const signature = () => JSON.stringify([globalThis.Under?.open?.(), G().floor.best, Object.values(G().floor.stars).reduce((a, b) => a + b, 0), G().party, G().titan?.best]);

  function render() {
    drawn = signature();
    const best = G().floor.best, top = Math.ceil((best + 1) / 10);
    let html = '';
    for (let i = 10; i > top + 1; i--) { const act = actOf(i); html += `<div class="st-sealed" style="${pal(act.palette)}"><div><b>${esc(act.name)}</b><span>${esc(act.blurb.split(/(?<=[.!?]) /)[0])}</span></div></div>`; }
    if (top < 10 || best >= 100) {
      const next = actOf(top + 1), def = bossDef(next);
      html += `<section class="st-shroud" style="${pal(next.palette)}"><canvas width="360" height="300" data-art="enemy:${esc(next.boss)}" aria-hidden="true"></canvas><h2 class="h2">${best >= 100 ? 'Further still' : esc(next.name)}</h2>
        <p>Clear floor ${top * 10} to get in. ${def ? 'Somebody up there is already waiting.' : ''}</p></section>`;
    }
    for (let i = top; i >= 1; i--) html += actBlock(i, best);
    html += underCard() + titanCard();
    root.innerHTML = `<div class="st-stair">${html}</div>`;
    UI.paint(root);
    for (const c of root.querySelectorAll('canvas[data-act]')) globalThis.Art?.backdrop?.(c.getContext('2d'), +c.dataset.act > 10 ? (+c.dataset.act - 1) % 10 + 1 : +c.dataset.act, c.width, c.height, 0);
  }
  function toCurrent() {
    const n = root.querySelector('.st-now'); if (!n) return;
    root.scrollTop += n.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientHeight * 0.55;
  }

  // ---- floor sheet ----
  function verdict(mine, want) {
    const k = want ? mine / want : 1;
    return k >= 1.3 ? ['st-easy', 'Comfortable'] : k >= 1 ? ['st-even', 'Could go either way'] : k >= 0.77 ? ['st-hard', 'Risky'] : ['st-grim', 'They may not come back'];
  }
  // who is missing today and who wants something, above the party so it is seen
  function people(now) {
    const feud = globalThis.Life?.feuds().find(f => G().party.includes(f.a) && G().party.includes(f.b));
    const F = globalThis.Feel; if (!F) return '';
    const t = F.today(now), rows = [], some = (list, f) => list.slice(0, 4).map(f).join(', ') + (list.length > 4 ? ` and ${list.length - 4} more` : ''), name = c => `<b>${esc(c.name)}</b>`;
    const wait = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return m < 60 ? m + ' min' : Math.ceil(m / 60) + ' h'; };
    if (t.away.length) rows.push(`Recovering: ${some(t.away, c => `${name(c)} (${wait(Math.max(c.away, c.wound) - now)})`)}.`);
    if (t.bed.length) rows.push(`In the infirmary: ${some(t.bed, c => `${name(c)} (${wait(c.sick - now)})`)}.`);
    if (t.visit.length) rows.push(`At home for a while: ${some(t.visit, c => `${name(c)} (${wait(c.back - now)})`)}.`);
    if (t.sick.length) { const b = F.beds(), free = b.all - b.used; rows.push(`Sick: ${some(t.sick, c => name(c) + (c.wound > now ? ` (wounded too, ${wait(c.wound - now)})` : ''))}. ${t.sick.length > 1 ? 'Each has' : 'They have'} a ${Math.round(100 * Balance.feel.sick.spread)}% chance on every floor to pass it on.${free > 0 ? ' <button class="btn sm" data-do="st-bed">Send to the infirmary</button>' : ' The infirmary is full.'}`); }
    if (t.unwilling.length) rows.push(`In the party, but does not want to fight: ${some(t.unwilling, name)}.`);
    if (feud) rows.push(`${name(C().get(feud.a))} and ${name(C().get(feud.b))} are at odds, and both fight ${Math.round(Balance.life.feud.cost * 100)}% worse together. Winning side by side mends it.`);
    if (t.eager.length) rows.push(`Eager to fight, not chosen: ${some(t.eager, c => name(c) + (c.feel.missed ? ` (left out ${c.feel.missed} of ${Balance.feel.eager.floors})` : ''))}.`);
    return rows.length ? `<ul class="st-people">${rows.map(r => `<li>${r}</li>`).join('')}</ul>` : '';
  }
  // power says nothing about who is in the party, and without a mender it promises too much
  function noHealer(fit, now) {
    if (!fit.length || fit.some(c => c.cls === 'mender')) return '';
    const F = globalThis.Feel, free = C().bestParty(now).map(C().get).find(c => c.cls === 'mender' && !F?.is(c, 'sick') && !F?.is(c, 'unwilling'));
    return `<p class="st-warn st-noheal">You are sending no mender to heal them. The label above only counts power: the fight can be harder than that.${free ? ` ${esc(free.name)} is free to go. Best party always takes a mender.` : ''}</p>`;
  }
  function sheetHtml(n) {
    const g = G(), info = A().floorInfo(n), now = Date.now(), first = n > g.floor.best;
    const party = g.party.map(id => C().get(id)).filter(Boolean), fit = party.filter(c => !C().ready(c.id, now)), mine = fit.reduce((s, c) => s + C().power(c.id), 0);
    const [vc, vt] = verdict(mine, info.power), max = C().partyMax(), [have, want] = UI.pair(mine, info.power);
    const rewards = Object.entries(A().pays(n, first)).filter(([, v]) => v > 0);
    const member = c => {
      const bad = C().ready(c.id, now), warn = bad || (c.morale < 45 ? 'Spirits are low.' : c.loyalty < 35 ? 'Not sure about you. May panic.' : '');
      const row = g.formation[c.id] ?? 1, feels = globalThis.Feel?.of(c) || [], stays = globalThis.Life?.warn(c, info) || [];
      return `<li class="st-member${bad ? ' st-out' : ''}"><canvas width="80" height="90" data-art="champ:${esc(c.id)}"></canvas>
        <div><b>${esc(c.name)}</b><small>Level ${c.lvl} ${esc(globalThis.HeroData?.CLASSES?.[c.cls]?.name || c.cls)}, ${UI.num(C().power(c.id))} power</small>${warn ? `<small class="st-warn">${esc(warn)}${bad ? ' Stays behind.' : ''}</small>` : ''}${feels.map(f => `<small class="${f.bad ? 'st-warn' : 'st-glad'}">${esc(f.name)}. ${esc(f.text.split(/(?<=\.) /)[0])}</small>`).join('')}${stays.map(w => `<small class="${w.bad ? 'st-warn' : 'st-glad'}">${esc(w.text)}</small>`).join('')}</div>
        <button class="btn sm" data-do="st-row" data-id="${esc(c.id)}" aria-label="Position of ${esc(c.name)}: ${ROWS[row]}. Change">${ROWS[row]}</button><button class="btn sm ghost" data-do="st-drop" data-id="${esc(c.id)}" aria-label="Remove ${esc(c.name)}">×</button></li>`;
    };
    const bench = C().list(c => !g.party.includes(c.id)).sort((a, b) => C().power(b.id) - C().power(a.id)).slice(0, 12);
    const working = k => C().list(c => c.busy === k).length, posted = !fit.length && working('post'), lessons = !fit.length && working('arena'), idle = C().list(c => !C().ready(c.id, now)).length;
    const fallen = fit.length ? '' : `<p class="st-warn">${(posted || lessons) && !idle ? `Everybody fit to climb ${[posted && 'has a post in the Sanctum', lessons && 'is in the arena'].filter(Boolean).join(' or ')}.${lessons ? ' <button class="btn sm" data-do="ui-go" data-id="sanctum" data-sheet="yard">See the arena</button>' : ''}` : 'Nobody in the party can climb.'}${C().list(c => c.busy === 'bed').length && !idle ? ' <button class="btn sm" data-do="ui-go" data-id="sanctum" data-sheet="infirmary">See the infirmary</button>' : ''}</p>`;
    return `<p class="st-intro">${esc(info.intro)}</p>
      <p><b>${esc(GOAL[info.objective] || GOAL.slay)}</b> ${info.kind === 'elite' ? '<em class="tag">Elite floor</em>' : ''}</p>
      <ul class="st-foes">${info.enemies.map(id => { const e = TD().ENEMIES?.[id] || TD().BOSSES?.[id]; return `<li title="${esc(e?.text || '')}"><canvas width="100" height="100" data-art="enemy:${esc(id)}"></canvas><span>${esc(e?.name || id)}</span></li>`; }).join('')}</ul>
      ${info.mods.length ? `<ul class="st-mods">${info.mods.map(m => `<li><b>${esc(TD().MODS[m]?.name || m)}.</b> ${esc(TD().MODS[m]?.text || '')}</li>`).join('')}</ul>` : ''}
      ${people(now)}
      <div class="st-odds ${vc}"><span>Your party <b class="num">${have}</b></span><span>Advised <b class="num">${want}</b></span><em>${vt}</em></div>${noHealer(fit, now)}
      <div class="st-rewards">${rewards.map(([k, v]) => `<span>${UI.icon(k)}<b class="num">${UI.num(v)}</b><span class="sr">${k}</span></span>`).join('')}<small>${first ? 'About this much. First clear' + (info.rewards.gear >= 1 ? ', with gear' : '') : 'About this much, for a replay'}</small></div>
      <h3 class="h3">Party ${party.length} of ${max}${fit.length ? ` <small class="dim">Team morale ${Math.round(fit.reduce((s, c) => s + c.morale, 0) / fit.length)}</small>` : ''}</h3><ul class="st-team">${party.map(member).join('') || '<li class="empty">Nobody chosen yet.</li>'}</ul>
      ${party.length < max && bench.length ? `<div class="st-bench"><span class="dim">Add:</span>${bench.map(c => `<button class="btn sm" data-do="st-add" data-id="${esc(c.id)}"${C().ready(c.id, now) ? ' disabled' : ''}>${esc(c.name.split(' ')[0])} ${c.star}★${(globalThis.Feel?.of(c) || []).map(f => `, ${f.k === 'letdown' ? 'demoralised' : f.k}`).join('')}</button>`).join('')}</div>` : ''}
      ${[...new Set(bench.filter(c => c.kind === 'legend').map(c => C().ready(c.id, now)).filter(Boolean))].map(t => `<p class="dim">${esc(t)}</p>`).join('')}
      ${fallen}<div class="st-go">${C().list().length ? `${posted && !idle ? '<button class="btn go" data-do="ui-go" data-id="sanctum" data-sheet="staff">See the staff</button>' : '<button class="btn" data-do="st-fill">Best party</button>'}<button class="btn big go" data-do="st-climb"${fit.length ? '' : ' disabled'}>Climb</button>` : '<button class="btn big go" data-do="ui-go" data-id="summon">Call someone</button>'}</div>`;
  }
  function open(n) {
    if (!G().party.length && C().list().length) C().autoParty(Date.now());
    const m = UI.modal({ title: `Floor ${n}: ${actOf(Math.ceil(n / 10)).name}`, cls: 'st-sheet', html: sheetHtml(n), onClose: () => { sheet = null; } });
    sheet = { n, m }; m.el.querySelector('[data-do=st-climb]')?.focus({ preventScroll: true }); m.el.scrollTop = 0;
  }
  function redraw(focus) {
    if (!sheet) return;
    const body = sheet.m.el.querySelector('.body'), top = sheet.m.el.scrollTop;
    body.innerHTML = sheetHtml(sheet.n); UI.paint(body); sheet.m.el.scrollTop = top;
    body.querySelector(focus)?.focus({ preventScroll: true });
    UI.refresh();
  }

  UI.on('st-floor', b => {
    const n = +b.dataset.n;
    if (n > G().floor.best + 1) return UI.toast(`Clear floor ${n - 1} first.`);
    open(n);
  });
  UI.on('st-row', b => { const id = +b.dataset.id, f = G().formation; f[id] = ((f[id] ?? 1) + 1) % 3; redraw(`[data-do=st-row][data-id="${id}"]`); });
  UI.on('st-drop', b => { C().setParty(G().party.filter(x => String(x) !== b.dataset.id)); redraw('[data-do=st-fill]'); });
  UI.on('st-add', b => { C().setParty([...G().party, +b.dataset.id]); redraw('[data-do=st-climb]'); });
  UI.on('st-fill', () => { C().autoParty(Date.now()); redraw('[data-do=st-climb]'); });
  UI.on('st-bed', () => {
    UI.toBed(globalThis.Feel.today(Date.now()).sick.map(c => c.id)); redraw('[data-do=st-climb]');
  });
  UI.on('st-climb', () => { const n = sheet.n; sheet.m.close(); UI.save(); UI.go('battle', { floor: n }); });
  UI.on('st-titan', () => {
    if (!G().party.some(id => !C().ready(id, Date.now()))) C().autoParty(Date.now());
    UI.go('battle', { titan: true });
  });

  UI.screen('stair', {
    title: 'The Stair',
    mount(el, args) {
      root = el;
      if (!TD() || !A() || !C()) { el.innerHTML = '<p class="empty">The Stair is not here yet.</p>'; return; }
      render(); toCurrent();
      if (args?.floor && args.floor <= G().floor.best + 1) open(args.floor);
    },
    refresh() { if (root && TD() && signature() !== drawn) { const top = root.scrollTop; render(); root.scrollTop = top; } },
    state: () => ({ floor: sheet?.n }),
    leave() { sheet?.m.close(); root = null; },
  });
}
