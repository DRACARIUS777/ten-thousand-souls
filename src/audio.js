// All sound is synthesised: short effects and six looping pieces. Silent, never broken, without WebAudio.
const Sound = (() => {
  let ctx = null, sfxBus = null, musBus = null, noise = null, track = null, live = null, timer = 0, vol = { sfx: 0.7, music: 0.4 };
  const last = {}, SFX_GAIN = 1.2, MUSIC_GAIN = 0.8;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI note to frequency

  // one enveloped oscillator, optionally sliding and filtered
  function tone(c, out, t, { f = 440, to, type = 'sine', a = 0.005, d = 0.2, v = 0.3, lp, det = 0, hold = 0 }) {
    const o = c.createOscillator(), g = c.createGain(), end = t + a + hold + d;
    o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, end);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, end);
    let tail = g; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; g.connect(q); tail = q; }
    o.connect(g); tail.connect(out); o.start(t); o.stop(end + 0.02);
  }
  const buffers = new WeakMap();
  function hiss(c, out, t, { f = 1200, to, type = 'bandpass', q = 1, a = 0.002, d = 0.2, v = 0.3 }) { // filtered noise
    let buf = buffers.get(c);
    if (!buf) { buf = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = buf.getChannelData(0); let s = 1234567; for (let i = 0; i < x.length; i++) { s = (s * 16807) % 2147483647; x[i] = s / 1073741823 - 1; } buffers.set(c, buf); }
    const src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain(), end = t + a + d;
    src.buffer = buf; src.loop = true; flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t); if (to) flt.frequency.exponentialRampToValueAtTime(to, end);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(flt); flt.connect(g); g.connect(out); src.start(t, (t * 7.3) % 0.5); src.stop(end + 0.02);
  }
  // notes: MIDI numbers, `gap` seconds apart
  const run = (c, out, t, notes, gap, o) => notes.forEach((n, i) => [].concat(n).forEach(m => tone(c, out, t + i * gap, { f: hz(m), ...o })));
  const bell = (c, out, t, n, v = 0.2, d = 1.2) => [[1, 1], [2.76, 0.45], [5.4, 0.2], [0.5, 0.35]].forEach(([m, k]) => tone(c, out, t, { f: hz(n) * m, d: d / Math.sqrt(m), v: v * k }));
  const thud = (c, out, t, v = 0.5, f = 130) => tone(c, out, t, { f, to: 40, d: 0.22, v });

  // every effect is (ctx, out, t, pitch) so it can also be rendered offline
  const SFX = {
    tap: (c, o, t, p) => tone(c, o, t, { f: 620 * p, to: 430 * p, type: 'triangle', d: 0.07, v: 0.22 }),
    back: (c, o, t, p) => tone(c, o, t, { f: 420 * p, to: 300 * p, type: 'triangle', d: 0.09, v: 0.2 }),
    error: (c, o, t, p) => { for (const k of [0, 0.11]) tone(c, o, t + k, { f: 170 * p, type: 'square', d: 0.09, v: 0.14, lp: 900 }); },
    page: (c, o, t, p) => { hiss(c, o, t, { f: 2400 * p, to: 5200, q: 0.8, a: 0.04, d: 0.14, v: 0.16 }); hiss(c, o, t + 0.09, { f: 3800, to: 1800, q: 1.4, d: 0.08, v: 0.1 }); },
    coin: (c, o, t, p) => { run(c, o, t, [83], 0, { type: 'square', d: 0.07, v: 0.09, lp: 5000 }); tone(c, o, t + 0.07, { f: hz(88) * p, type: 'square', d: 0.28, v: 0.09, lp: 5000 }); },
    claim: (c, o, t) => { run(c, o, t, [76, 79, 84, 88], 0.055, { type: 'triangle', d: 0.25, v: 0.18 }); hiss(c, o, t + 0.2, { f: 8000, type: 'highpass', d: 0.3, v: 0.06 }); },
    build: (c, o, t, p) => { [0, 0.16, 0.32].forEach((k, i) => { thud(c, o, t + k, 0.35, 190 * p); hiss(c, o, t + k, { f: 1500 + i * 300, q: 2, d: 0.06, v: 0.22 }); }); run(c, o, t + 0.5, [[67, 72, 76]], 0, { type: 'triangle', d: 0.6, v: 0.11 }); },
    forge: (c, o, t, p) => { for (const k of [0, 0.19]) { hiss(c, o, t + k, { f: 3200, q: 3, d: 0.05, v: 0.3 }); bell(c, o, t + k, 86 + 12 * Math.log2(p), 0.13, 0.5); } },
    salvage: (c, o, t) => { hiss(c, o, t, { f: 900, to: 300, q: 1.5, d: 0.28, v: 0.3 }); run(c, o, t + 0.1, [79, 74], 0.07, { d: 0.12, v: 0.14 }); },
    equip: (c, o, t) => { hiss(c, o, t, { f: 2600, q: 4, d: 0.05, v: 0.25 }); tone(c, o, t + 0.05, { f: 330, to: 660, type: 'triangle', d: 0.1, v: 0.18 }); },
    swing: (c, o, t, p) => hiss(c, o, t, { f: 500 * p, to: 2600 * p, q: 1.2, a: 0.05, d: 0.11, v: 0.3 }),
    thrust: (c, o, t, p) => { hiss(c, o, t, { f: 900 * p, to: 4200, q: 2, a: 0.03, d: 0.08, v: 0.26 }); tone(c, o, t, { f: 300 * p, to: 120, type: 'triangle', d: 0.09, v: 0.16 }); },
    bow: (c, o, t, p) => { tone(c, o, t, { f: 240 * p, to: 110, type: 'sawtooth', d: 0.14, v: 0.15, lp: 1600 }); hiss(c, o, t + 0.03, { f: 3000, to: 1200, q: 3, d: 0.16, v: 0.14 }); },
    fire: (c, o, t, p) => { hiss(c, o, t, { f: 380 * p, to: 1500, type: 'lowpass', a: 0.07, d: 0.3, v: 0.45 }); thud(c, o, t + 0.07, 0.22, 110); },
    stab: (c, o, t, p) => { hiss(c, o, t, { f: 4200 * p, q: 3, d: 0.05, v: 0.24 }); hiss(c, o, t + 0.07, { f: 3200 * p, q: 3, d: 0.06, v: 0.24 }); },
    magic: (c, o, t, p) => { run(c, o, t, [74, 81, 86], 0.035, { d: 0.22, v: 0.11 }); tone(c, o, t, { f: 330 * p, to: 880 * p, type: 'triangle', d: 0.2, v: 0.08 }); },
    hit: (c, o, t, p) => { thud(c, o, t, 0.3, 160 * p); hiss(c, o, t, { f: 1700 * p, q: 0.7, d: 0.06, v: 0.22 }); },
    crit: (c, o, t, p) => { thud(c, o, t, 0.5, 220 * p); hiss(c, o, t, { f: 3000, q: 0.6, d: 0.13, v: 0.35 }); bell(c, o, t + 0.02, 91, 0.1, 0.45); },
    miss: (c, o, t) => hiss(c, o, t, { f: 1400, to: 500, q: 1.5, a: 0.04, d: 0.12, v: 0.14 }),
    block: (c, o, t, p) => { thud(c, o, t, 0.25, 260 * p); bell(c, o, t, 72, 0.09, 0.3); },
    heal: (c, o, t) => run(c, o, t, [72, 76, 79, 84], 0.07, { a: 0.02, d: 0.45, v: 0.11 }),
    down: (c, o, t) => { for (const [k, v] of [[0, 0.55], [0.17, 0.35], [0.8, 0.45], [0.97, 0.28]]) tone(c, o, t + k, { f: 72, to: 46, a: 0.01, d: 0.15, v }); tone(c, o, t, { f: hz(63), to: hz(62), type: 'triangle', a: 0.05, d: 1, v: 0.08 }); },
    death: (c, o, t) => { bell(c, o, t, 50, 0.3, 2.6); bell(c, o, t + 1.1, 46, 0.22, 2.8); hiss(c, o, t, { f: 260, type: 'lowpass', a: 0.3, d: 1.6, v: 0.12 }); },
    rescue: (c, o, t) => { hiss(c, o, t, { f: 600, to: 6000, q: 1, a: 0.25, d: 0.25, v: 0.14 }); run(c, o, t + 0.16, [67, 71, 74, [79, 83, 86]], 0.09, { type: 'triangle', d: 0.7, v: 0.13 }); },
    revive: (c, o, t) => SFX.rescue(c, o, t),
    levelup: (c, o, t) => run(c, o, t, [67, 72, 76, [72, 79, 84]], 0.09, { type: 'square', d: 0.35, v: 0.075, lp: 3200 }),
    starup: (c, o, t) => { run(c, o, t, [60, 64, 67, 72, 76, 79, 84], 0.08, { type: 'triangle', d: 0.5, v: 0.12 }); run(c, o, t + 0.6, [[72, 76, 79, 88]], 0, { a: 0.05, d: 1.6, v: 0.1 }); hiss(c, o, t + 0.55, { f: 7000, type: 'highpass', a: 0.1, d: 1, v: 0.07 }); },
    charge: (c, o, t) => { tone(c, o, t, { f: 90, to: 720, type: 'sawtooth', a: 1.1, d: 0.25, v: 0.12, lp: 1400 }); hiss(c, o, t, { f: 300, to: 7000, q: 2, a: 1.2, d: 0.15, v: 0.16 }); },
    call1: (c, o, t) => run(c, o, t, [67, 72], 0.1, { type: 'triangle', d: 0.35, v: 0.18 }),
    call2: (c, o, t) => run(c, o, t, [67, 71, 76], 0.1, { type: 'triangle', d: 0.45, v: 0.18 }),
    call3: (c, o, t) => { run(c, o, t, [67, 72, 76, 79], 0.09, { type: 'triangle', d: 0.55, v: 0.17 }); bell(c, o, t + 0.36, 84, 0.08); },
    call4: (c, o, t) => { run(c, o, t, [62, 69, 74, 78, [81, 86]], 0.09, { type: 'triangle', d: 0.8, v: 0.14 }); bell(c, o, t + 0.45, 86, 0.11, 1.6); },
    call5: (c, o, t) => { thud(c, o, t, 0.7, 120); run(c, o, t, [60, 67, 72, 76, 79, 84], 0.07, { type: 'sawtooth', d: 0.5, v: 0.07, lp: 2600 }); run(c, o, t + 0.45, [[60, 67, 72, 76, 84]], 0, { type: 'sawtooth', a: 0.03, hold: 0.5, d: 1.2, v: 0.055, lp: 2800 }); bell(c, o, t + 0.45, 88, 0.12, 2); },
    call6: (c, o, t) => { SFX.call5(c, o, t); hiss(c, o, t, { f: 120, type: 'lowpass', d: 1.6, v: 0.6 }); run(c, o, t + 1, [[74, 79, 83]], 0, { type: 'square', hold: 0.3, d: 1.2, v: 0.04, lp: 3000 }); },
    call7: (c, o, t) => { SFX.call5(c, o, t); SFX.starup(c, o, t + 0.9); [96, 91, 88, 84].forEach((n, i) => bell(c, o, t + 1.5 + i * 0.14, n, 0.08, 1.4)); },
    card: (c, o, t, p) => { hiss(c, o, t, { f: 3000 * p, to: 1200, q: 1, d: 0.09, v: 0.2 }); thud(c, o, t + 0.06, 0.2, 180); },
    victory: (c, o, t) => { run(c, o, t, [67, 67, 67], 0.11, { type: 'square', d: 0.09, v: 0.08, lp: 2600 }); run(c, o, t + 0.33, [[72, 76, 79]], 0, { type: 'square', hold: 0.15, d: 0.5, v: 0.065, lp: 2600 }); run(c, o, t + 0.72, [[74, 77, 81], [76, 79, 84]], 0.22, { type: 'triangle', hold: 0.2, d: 0.9, v: 0.11 }); thud(c, o, t + 0.33, 0.4); },
    defeat: (c, o, t) => run(c, o, t, [[57, 60], [55, 58], [53, 56], [48, 51, 55]], 0.34, { type: 'triangle', a: 0.03, d: 0.9, v: 0.13 }),
    withdraw: (c, o, t) => run(c, o, t, [72, 67, 64], 0.13, { type: 'triangle', d: 0.3, v: 0.15 }),
    heartbeat: (c, o, t) => { thud(c, o, t, 0.5, 80); thud(c, o, t + 0.17, 0.32, 70); },
    wave: (c, o, t) => { for (const k of [0, 0.18]) { thud(c, o, t + k, 0.45, 110); hiss(c, o, t + k, { f: 500, type: 'lowpass', d: 0.1, v: 0.2 }); } },
    boss: (c, o, t) => { for (const k of [0, 0.5, 1]) thud(c, o, t + k, 0.75, 95); run(c, o, t + 1, [[36, 43, 42]], 0, { type: 'sawtooth', a: 0.15, hold: 0.5, d: 1.2, v: 0.1, lp: 700 }); hiss(c, o, t + 1, { f: 200, to: 1800, q: 1, a: 0.4, d: 1.1, v: 0.18 }); },
    letter: (c, o, t) => { hiss(c, o, t, { f: 3200, to: 4800, q: 1, a: 0.03, d: 0.1, v: 0.12 }); run(c, o, t + 0.1, [79, 86], 0.14, { d: 0.6, v: 0.16 }); },
    goal: (c, o, t) => run(c, o, t, [76, 81, [85, 88]], 0.1, { type: 'triangle', d: 0.5, v: 0.14 }),
    miracle: (c, o, t) => { run(c, o, t, [[60, 67, 76]], 0, { a: 0.35, d: 1.4, v: 0.11 }); run(c, o, t + 0.2, [84, 88, 91], 0.12, { d: 0.6, v: 0.07 }); },
    disaster: (c, o, t) => { hiss(c, o, t, { f: 400, to: 60, type: 'lowpass', a: 0.1, d: 1.4, v: 0.7 }); tone(c, o, t, { f: 70, to: 34, type: 'sawtooth', a: 0.1, d: 1.2, v: 0.22, lp: 300 }); },
    breach: (c, o, t) => { for (let i = 0; i < 3; i++) tone(c, o, t + i * 0.36, { f: 440, to: 660, type: 'sawtooth', a: 0.05, d: 0.28, v: 0.11, lp: 1800 }); hiss(c, o, t, { f: 150, type: 'lowpass', a: 0.3, d: 1, v: 0.4 }); },
    smite: (c, o, t) => { hiss(c, o, t, { f: 6000, to: 400, q: 0.5, d: 0.22, v: 0.55 }); thud(c, o, t + 0.02, 0.8, 190); hiss(c, o, t + 0.12, { f: 220, type: 'lowpass', d: 0.8, v: 0.45 }); },
    mend: (c, o, t) => { SFX.heal(c, o, t); bell(c, o, t + 0.2, 84, 0.07, 1); },
    ward: (c, o, t) => { tone(c, o, t, { f: 180, to: 520, type: 'triangle', a: 0.15, d: 0.5, v: 0.2 }); bell(c, o, t + 0.14, 76, 0.13, 1.1); },
    slow: (c, o, t) => { tone(c, o, t, { f: 900, to: 90, type: 'sine', a: 0.05, d: 0.9, v: 0.2 }); for (const [k, i] of [[0, 0], [0.16, 1], [0.38, 2], [0.68, 3]]) hiss(c, o, t + k, { f: 2600 - i * 400, q: 8, d: 0.04, v: 0.3 }); },
    inspire: (c, o, t) => { run(c, o, t, [62, 69, [74, 78]], 0.12, { type: 'sawtooth', a: 0.03, d: 0.45, v: 0.085, lp: 2200 }); thud(c, o, t, 0.4); thud(c, o, t + 0.24, 0.5); },
    refuse: (c, o, t) => { thud(c, o, t, 0.6, 100); hiss(c, o, t, { f: 300, to: 8000, q: 1, a: 0.4, d: 0.1, v: 0.18 }); run(c, o, t + 0.42, [[62, 69, 74, 81]], 0, { type: 'triangle', hold: 0.2, d: 1.3, v: 0.12 }); bell(c, o, t + 0.42, 86, 0.14, 1.8); },
  };
  const ALIASES = { cast: 'magic', power: 'miracle', burst: 'fire', nope: 'error', click: 'tap', ui: 'tap', upgrade: 'build', gear: 'equip', lancer: 'thrust', warden: 'swing', blade: 'swing', hunter: 'bow', ember: 'fire', shade: 'stab', mender: 'magic', brawler: 'hit', digger: 'swing', trapper: 'bow', piper: 'magic', oracle: 'magic', arrow: 'bow', slash: 'swing', ice: 'magic', soul: 'death', dead: 'death', saved: 'rescue', rise: 'revive', level: 'levelup', promote: 'starup', win: 'victory', lose: 'defeat', mail: 'letter', power_smite: 'smite', power_mend: 'mend', power_ward: 'ward', power_slow: 'slow', power_inspire: 'inspire', power_refuse: 'refuse', slowtime: 'slow', slow_time: 'slow', refuseDeath: 'refuse', refuse_death: 'refuse' };
  const LIMIT = { hit: 0.06, swing: 0.06, thrust: 0.06, bow: 0.06, stab: 0.06, magic: 0.09, fire: 0.1, coin: 0.05, heal: 0.2 }; // battles repeat these many times a second

  // ---------- music: chords per bar; bass, pad, arpeggio and a sparse tune drawn from the chord ----------
  const CH = { C: [48, 52, 55], Dm: [50, 53, 57], Em: [52, 55, 59], F: [53, 57, 60], G: [43, 47, 50], Am: [45, 48, 52], Bb: [46, 50, 53], D: [50, 54, 57], E: [52, 56, 59], Gm: [43, 46, 50], A: [45, 49, 52], Fm: [41, 44, 48], Eb: [51, 55, 58], Bm: [47, 50, 54] };
  // arp/tune: one character per eighth note, digits pick a chord tone (0-2, 3-5 an octave up), '.' rests
  const TRACKS = {
    earth:    { bpm: 76, chords: 'C G Am F C Em F G F G Em Am Dm F C G', arp: '0.2.1.2.', tune: ['....3...', '..5.4...', '........', '3.4.5...'], pad: 0.035, lead: 'sine', bass: 0.09 },
    sanctum:  { bpm: 66, chords: 'F C Dm Bb F Am Bb C', arp: '01234.3.', tune: ['........', '5...4.3.', '........', '..4...5.'], pad: 0.04, lead: 'triangle', bass: 0.07 },
    battle:   { bpm: 126, chords: 'Am Am F G Am Am Dm E F G Em Am Dm F E E', arp: '03230323', tune: ['3..3.4..', '5.4.3...', '........', '4.4.5.4.'], pad: 0.022, lead: 'square', bass: 0.11, pulse: 'x.x.x.x.', drums: 'k.h.s.hk' },
    boss:     { bpm: 140, chords: 'Dm Dm Bb A Dm Dm Gm A Bb C Dm Dm Gm Bb A A', arp: '03130323', tune: ['3...4...', '5.....4.', '3.3.....', '4...5.3.'], pad: 0.028, lead: 'sawtooth', bass: 0.12, pulse: 'xxx.xxx.', drums: 'k.ksk.hs' },
    summon:   { bpm: 92, chords: 'D Bm G A D Em G A', arp: '01234543', tune: ['........', '........', '5.......', '........'], pad: 0.04, lead: 'triangle', bass: 0.07, shimmer: true },
    memorial: { bpm: 54, chords: 'Am F C G Am Dm E Am', arp: '0...2...', tune: ['....4...', '3.......', '....5.4.', '........'], pad: 0.045, lead: 'sine', bass: 0.06 },
  };
  function bar(c, out, t, T, i) { // schedules bar i, returns its length in seconds
    const chords = T.chords.split(' '), ch = CH[chords[i % chords.length]], beat = 60 / T.bpm, e = beat / 2, len = beat * 4, note = k => ch[k % 3] + 12 * Math.floor(k / 3);
    for (const n of ch) for (const det of [-6, 6]) tone(c, out, t, { f: hz(n + 12), type: 'triangle', det, a: len * 0.25, hold: len * 0.45, d: len * 0.45, v: T.pad, lp: 1500 });
    const bassline = T.pulse || 'x...x...', tune = T.tune[(i + Math.floor(i / chords.length)) % T.tune.length]; // the tune drifts against the chords on each pass
    for (let s = 0; s < 8; s++) {
      const at = t + s * e;
      if (bassline[s] === 'x') tone(c, out, at, { f: hz(ch[0] - 12 + (T.pulse && s % 4 === 3 ? 7 : 0)), type: 'triangle', a: 0.01, d: T.pulse ? e * 0.9 : beat * 1.6, v: T.bass, lp: 600 });
      if (T.arp[s] !== '.') tone(c, out, at, { f: hz(note(+T.arp[s]) + 12), type: 'sine', a: 0.008, d: e * 1.8, v: 0.045 });
      if (tune[s] !== '.') tone(c, out, at, { f: hz(note(+tune[s]) + 24), type: T.lead, a: 0.03, d: beat * 1.3, v: T.lead === 'square' || T.lead === 'sawtooth' ? 0.028 : 0.07, lp: 2400 });
      if (T.shimmer && s % 2) tone(c, out, at, { f: hz(note((s + i) % 6) + 36), d: 0.5, v: 0.016 });
      const dr = T.drums?.[s];
      if (dr === 'k') tone(c, out, at, { f: 120, to: 45, d: 0.14, v: 0.22 }); else if (dr === 's') hiss(c, out, at, { f: 1900, q: 0.8, d: 0.11, v: 0.09 }); else if (dr === 'h') hiss(c, out, at, { f: 8000, type: 'highpass', d: 0.035, v: 0.05 });
    }
    return len;
  }

  function fadeOut(m) { if (!m) return; const t = ctx.currentTime; m.gain.gain.cancelScheduledValues(t); m.gain.gain.setValueAtTime(m.gain.gain.value, t); m.gain.gain.linearRampToValueAtTime(0, t + 1.6); setTimeout(() => m.gain.disconnect(), 6000); }
  function startTrack() {
    if (!ctx || live?.name === track) return;
    fadeOut(live); live = null;
    if (!TRACKS[track]) return;
    const gain = ctx.createGain(); gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.6); gain.connect(musBus);
    live = { name: track, gain, i: 0, at: ctx.currentTime + 0.1 }; pump();
  }
  function pump() { // look ahead far enough to survive a slowed background timer
    if (!live || ctx.state !== 'running') return;
    if (live.at < ctx.currentTime) live.at = ctx.currentTime + 0.05;
    while (live.at < ctx.currentTime + 1.2) live.at += bar(ctx, live.gain, live.at, TRACKS[live.name], live.i++);
  }
  function wire(c) { // master chain: two buses into a gentle compressor
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
    const s = c.createGain(), m = c.createGain(); s.connect(comp); m.connect(comp); return [s, m];
  }
  const levels = () => { if (ctx) { sfxBus.gain.value = vol.sfx * SFX_GAIN; musBus.gain.value = vol.music * MUSIC_GAIN; } };
  const resume = () => { if (ctx?.state === 'suspended' && !globalThis.document?.hidden) ctx.resume()?.catch(() => {}); };
  function init() { // call from a user gesture; safe to call again
    if (ctx) return resume();
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    try {
      ctx = new AC(); [sfxBus, musBus] = wire(ctx); levels(); resume();
      globalThis.document?.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend()?.catch(() => {}) : resume());
      timer = setInterval(pump, 200); startTrack();
    } catch { ctx = null; }
  }
  function play(name, { pitch = 1, vol: v = 1 } = {}) {
    const key = SFX[name] ? name : ALIASES[name], fx = SFX[key];
    if (!fx || !ctx || ctx.state !== 'running' || !vol.sfx) return;
    const t = ctx.currentTime; if (t - (last[key] ?? -9) < (LIMIT[key] || 0.035)) return; last[key] = t;
    try { let out = sfxBus; if (v !== 1) { out = ctx.createGain(); out.gain.value = v; out.connect(sfxBus); setTimeout(() => out.disconnect(), 5000); } fx(ctx, out, t + 0.005, pitch); } catch { /* a sound is never worth a broken frame */ }
  }
  function music(name) { if (name === track) return; track = name; try { startTrack(); } catch { live = null; } }
  function volume(sfx, mus) { if (sfx != null) vol.sfx = Math.max(0, Math.min(1, sfx)); if (mus != null) vol.music = Math.max(0, Math.min(1, mus)); levels(); }

  async function check() { // renders every effect and four bars of each track offline; used by tools/try-art.js
    const OC = globalThis.OfflineAudioContext, fail = [], peaks = {};
    const render = async (label, secs, fn) => {
      const c = new OC(1, Math.ceil(22050 * secs), 22050), [s, m] = wire(c); s.gain.value = SFX_GAIN; m.gain.value = MUSIC_GAIN; /* full volume, the worst case */ fn(c, label.startsWith('music') ? m : s);
      const x = (await c.startRendering()).getChannelData(0); let peak = 0, bad = false;
      for (let i = 0; i < x.length; i++) { if (!Number.isFinite(x[i])) bad = true; const a = Math.abs(x[i]); if (a > peak) peak = a; }
      peaks[label] = +peak.toFixed(2); if (bad || peak < 0.005 || peak >= 1) fail.push(label);
    };
    try {
      for (const [k, f] of Object.entries(SFX)) await render(k, 5, (c, o) => f(c, o, 0.01, 1));
      for (const [k, T] of Object.entries(TRACKS)) await render('music-' + k, 4 * 240 / T.bpm + 2, (c, o) => { let t = 0.01; for (let i = 0; i < 4; i++) t += bar(c, o, t, T, i); });
      init(); music('earth'); for (const k of Object.keys(SFX)) play(k); music('battle'); volume(0.7, 0.4);
    } catch (e) { fail.push(String(e)); }
    return { sounds: Object.keys(SFX).length, tracks: Object.keys(TRACKS), state: ctx?.state, fail, peaks };
  }

  return { init, play, music, volume, check, names: Object.keys(SFX) };
})();
globalThis.Sound = Sound; if (typeof module !== 'undefined') module.exports = Sound;
