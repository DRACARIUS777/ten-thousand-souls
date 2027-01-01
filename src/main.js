// Start-up, the one main loop, the two clocks and saving.
{
  const $ = id => document.getElementById(id), Meta = () => globalThis.Meta, AWAY = 5 * 60000;
  let S = null, acc = 0, last = 0, ticked = 0, pulsed = 0, saved = 0, real = 0;

  // ---- saving: IndexedDB, because 10,000 people do not fit in localStorage ----
  const db = new Promise((ok, no) => { const r = indexedDB.open('pocket-earth', 1); r.onupgradeneeded = () => r.result.createObjectStore('w'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).catch(() => null);
  const store = async (mode, f) => { const d = await db; if (!d) return null; return new Promise(ok => { try { const r = f(d.transaction('w', mode).objectStore('w')); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } }); };
  const save = () => { if (!S) return; saved = performance.now(); return store('readwrite', s => s.put(S, 'world')); };
  UI.save = save;
  UI.newWorld = async () => { S = null; await store('readwrite', s => s.delete('world')); location.reload(); }; // S first, so leaving the page cannot write the old world back

  // Genesis hands over a new world: store it, then start the page again so no screen holds on to the old one
  UI.adopt = async state => { S = state; Sim.load(state); await save(); if (await db) { S = null; location.reload(); } else UI.go('earth'); };

  // Earth minutes per real second; the Earth screen changes S.g.set.speed
  const speed = () => { const v = S.g?.set?.speed; return [0, 1, 10, 60].includes(v) ? v : 10; };

  function welcome(now, lost, playing) {
    let r = null; try { r = Meta()?.offline?.(now); } catch (e) { console.error(e); }
    if (!r || !(r.faith || r.xp?.length || r.exped?.length || r.news?.length)) return;
    const h = Math.floor(r.ms / 3600000), m = Math.floor(r.ms / 60000) % 60, text = x => UI.esc(typeof x === 'string' ? x : x.text || x.title || '');
    const lines = [...[[x => x.n > 0 && !x.arena, 'trained in the yard'], [x => x.alone, 'practised in the yard by themselves'], [x => x.arena, 'had lessons in the arena']].map(([f, did]) => { const k = (r.xp || []).filter(f).length; return k && `${k} champion${k > 1 ? 's' : ''} ${did}.`; }), r.exped?.length && `${r.exped.length} expedition${r.exped.length > 1 ? 's are' : ' is'} home and waiting.`].filter(Boolean).concat((r.news || []).slice(0, 6).map(text)).filter(Boolean);
    const news = `<p class="dim">Gone for ${h ? h + ' h ' : ''}${m} min.${lost ? '' : ' Nobody died waiting for you.'}</p>
      ${r.faith ? `<p class="gain">${UI.icon('faith')}<b class="num">+${UI.num(r.faith)}</b> faith from Earth</p>` : ''}${lines.length ? `<ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}`;
    if (playing) UI.note(`<h3 class="h3">While you were away</h3>${news}`); // a box would cut in
    else {
      const box = UI.modal({ title: 'While you were away', html: news + '<button class="btn go big">Carry on</button>' });
      const b = box.el.querySelector('.go'); b.focus(); b.onclick = () => { if (r.faith) UI.fly(b, { faith: r.faith }); box.close(); };
    }
    UI.refresh(); save();
  }

  // about once a second, in real time: everything that pays or threatens
  function second() {
    const now = Date.now(), gap = now - real; real = now;
    if (gap > AWAY) welcome(now, null, true); // the machine slept or the tab sat hidden
    else try { Meta()?.tick?.(now, gap / 60000, { battle: UI.current === 'battle' }); } catch (e) { console.error(e); }
    try { globalThis.Story?.tick?.(now); if (UI.current !== 'battle') globalThis.Story?.lesson?.(now); } catch (e) { console.error(e); } // both only leave notes
    if (S.g) S.g.seen = Math.max(S.g.seen, now); // never backwards, so a rewound clock earns nothing twice
    // the floor 5 gift is claimed on the Call screen; say so once
    const g = S.g, flags = g?.story?.flags;
    if (flags && g.floor.best >= 5 && !flags.freeTen && !flags.freeTenTold && UI.current !== 'battle') { flags.freeTenTold = 1; UI.toast('Ten people will answer for free.', { label: 'Call', act: () => UI.go('summon'), icon: 'summon' }); }
  }

  function frame(at) {
    requestAnimationFrame(frame); // first, so one bad frame cannot stop the game
    if (!S) return;
    const dt = Math.min(0.25, (at - last) / 1000); last = at;
    if (UI.earthOn) {
      acc += dt * speed(); const stop = performance.now() + 14; // never let fast-forward freeze the page
      while (acc >= 1) { Sim.step(); acc--; if (performance.now() > stop) { acc = Math.min(acc, 0.99); break; } }
    }
    UI.frac = Math.min(0.999, acc);
    if (at - ticked >= 1000) { ticked = at; second(); }
    UI.tick(dt, Date.now());
    if (at - pulsed >= 250) { pulsed = at; UI.pulse(); }
    if (at - saved >= 30000 && !document.hidden && UI.current !== 'battle') save(); // copying an old world takes over 100 ms, a visible hitch in a fight; a settled fight saves itself
  }

  // browsers only allow sound after a touch or key press
  const wake = () => {
    removeEventListener('pointerdown', wake, true); removeEventListener('keydown', wake, true);
    const s = globalThis.Sound, set = S?.g?.set; if (!s) return;
    s.init?.(); if (set) s.volume?.(set.sfx, set.music); s.music?.(UI.track);
  };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  addEventListener('pagehide', save);

  (async () => {
    try {
      const old = await store('readonly', s => s.get('world')), state = old && old.v === 1 ? old : Sim.create(Date.now()), now = Date.now();
      Sim.load(state); Meta()?.attach?.(state, now); S = state; globalThis.Champs?.syncLegends?.(now); globalThis.Story?.hook?.(); // listening before a cut-off fight is settled below: people may die in it
      const gone = S.g ? now - S.g.seen : 0;
      UI.start(); $('loading').remove();
      const lost = globalThis.ArenaView?.recover?.(now); // a Stair fight cut off by a reload is settled as a retreat
      real = now; if (gone > AWAY) welcome(now, lost);
      last = saved = performance.now(); requestAnimationFrame(frame);
      const g = S.g;
      if (g && !g.quests?.main && !g.calls) window.Opening?.start(); // an old world's legends do not count: it still gets the opening
    } catch (e) {
      console.error(e); if ($('loading')) $('loadmsg').textContent = 'The world could not wake up. Reload the page to try again.';
    }
  })();
}
