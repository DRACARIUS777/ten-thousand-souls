// Every picture the game draws with code: champions, creatures, scenery, the Sanctum, icons. Light comes from the upper left.
const Art = (() => {
  const INK = '#2a2233', TAU = Math.PI * 2;
  const SKINS = ['#f6d3b8', '#ecbd97', '#d79f73', '#b97b4e', '#8a5634', '#5f3a25'];
  const HAIR = ['#1d1a1a', '#2f211a', '#5b3a22', '#7a5136', '#c79a4b', '#a23d1f'];
  const SHIRT = ['#c2452f', '#2f5d86', '#e3a72f', '#3c7350', '#cf6d2e', '#7b4a78', '#eee9db', '#2c8583', '#b84a6e', '#5a5c68'];
  const STAR = ['#9aa3a8', '#5a8a52', '#3a7396', '#7d5592', '#cf7a2c', '#b8392b', '#d8952a'];
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const hash = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  let calm; const still = () => (calm ??= globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }).matches;
  const amb = t => still() ? 0 : t || 0;
  const mixes = new Map();
  function mix(c, d, k) { // #rrggbb blend
    const key = c + d + k; let v = mixes.get(key); if (v) return v;
    const p = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const a = p(c), b = p(d); v = '#' + a.map((x, i) => Math.round(lerp(x, b[i], k)).toString(16).padStart(2, '0')).join(''); mixes.set(key, v); return v;
  }
  const dk = (c, k = 0.3) => mix(c, INK, k), lt = (c, k = 0.35) => mix(c, '#ffffff', k);

  // ---------- paper primitives ----------
  function path(g, pts, close = true) { g.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (!i) g.moveTo(p[0], p[1]); else if (p.length === 4) g.quadraticCurveTo(p[0], p[1], p[2], p[3]); else g.lineTo(p[0], p[1]); } if (close) g.closePath(); }
  // Everything is cut paper: a flat piece, a soft shadow on whatever lies under it, a light cut edge, and never an outline.
  let raised = true; // off while effects fly: dozens of blurred shadows a frame cost too much
  const lift = g => { if (!raised) return; const m = g.getTransform(), k = Math.hypot(m.a, m.b); g.shadowColor = k < 1.7 ? 'rgba(28,18,40,.3)' : 'rgba(28,18,40,.42)'; g.shadowOffsetX = 1.2 * k; g.shadowOffsetY = 2 * k; g.shadowBlur = k < 1.7 ? 0 : 3.2 * k; }; // on a figure this small nobody sees the blur, and a slow phone pays for it
  const lay = g => { g.shadowColor = 'transparent'; };
  const edge = g => { g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.7; g.stroke(); g.restore(); };
  const paint = (g, fill, ink = true) => { g.fillStyle = fill; if (!ink) return g.fill(); lift(g); g.fill(); lay(g); edge(g); };
  const shape = (g, fill, pts, ink) => { path(g, pts); paint(g, fill, ink); };
  // scissors do not cut true circles: a few straight snips, always the same ones, so nothing shivers when it moves
  const SNIP = [0.03, -0.025, 0.015, -0.035, 0.025, 0.005, -0.02, 0.035, -0.015, 0.02, -0.03, 0.01, 0.03, -0.01, -0.025, 0.02];
  function round(g, x, y, rx, ry, rot = 0) {
    const r = Math.max(rx, ry); g.beginPath(); if (r < 5) return g.ellipse(x, y, rx, ry, rot, 0, TAU);
    const n = clamp(Math.round(8 + r * 0.22), 9, 20), c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < n; i++) { const a = (i + SNIP[(i * 5) % 16] * 5) / n * TAU, q = 1.012 + SNIP[i % 16], u = Math.cos(a) * rx * q, v = Math.sin(a) * ry * q; g.lineTo(x + u * c - v * s, y + u * s + v * c); }
    g.closePath();
  }
  const disc = (g, fill, x, y, rx, ry = rx, rot = 0, ink = true) => { rx = Math.abs(rx); ry = Math.abs(ry); if (ink) round(g, x, y, rx, ry, rot); else { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); } paint(g, fill, ink); };
  const box = (g, fill, x, y, w, h, r = 0, ink = true) => {
    if (ink && Math.min(w, h) > 7) { const q = Math.min(1.3, Math.min(w, h) * 0.06), c = Math.min(r, w / 3, h / 3) * 0.7; path(g, [[x + c, y + q], [x + w - c, y - q * 0.4], [x + w, y + c], [x + w - q, y + h - c], [x + w - c - q, y + h], [x + c, y + h - q * 0.5], [x, y + h - c], [x + q * 0.6, y + c]]); }
    else { g.beginPath(); g.roundRect(x, y, w, h, r); }
    paint(g, fill, ink);
  };
  const line = (g, pts, col, w, inked = 3) => { path(g, pts, false); g.strokeStyle = col; g.lineWidth = w + inked * 0.7; if (inked) lift(g); g.stroke(); lay(g); g.strokeStyle = INK; g.lineWidth = 3; };
  function solid(g, col, draw) { draw(); paint(g, col); }
  const blob = (g, col, x, y, rx, ry, F, rot = 0) => { round(g, x, y, rx, ry, rot); paint(g, col); };
  const poly = (g, col, pts) => { path(g, pts); paint(g, col); };
  // the fibres in the paper, laid over whatever has been painted on a canvas already
  let fibre;
  function grain(g, a = 1) {
    if (!fibre) {
      fibre = document.createElement('canvas'); fibre.width = fibre.height = 160; const q = fibre.getContext('2d'), r = rng('fibre');
      for (let i = 0; i < 2600; i++) { q.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.13})` : `rgba(30,18,40,${0.04 + r() * 0.12})`; q.fillRect(r() * 160, r() * 160, 1 + r() * 1.5, 1); }
      for (let i = 0; i < 90; i++) { q.strokeStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(30,18,40,.1)'; q.beginPath(); const x = r() * 160, y = r() * 160, d = r() * TAU; q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(d) * 5, y + Math.sin(d) * 5, x + Math.cos(d + 0.6) * 10, y + Math.sin(d + 0.6) * 10); q.stroke(); }
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.globalCompositeOperation = 'source-atop'; g.fillStyle = g.createPattern(fibre, 'repeat'); g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore();
  }
  const shadow = (g, x, y, rx, a = 0.25) => disc(g, `rgba(42,34,51,${a})`, x + rx * 0.18, y, rx, rx * 0.22, 0, false);
  function spark(g, x, y, r, col, ink = true) { const lw = g.lineWidth; g.lineWidth = Math.min(lw, r * 0.2); shape(g, col, [[x, y - r], [x + r * 0.25, y - r * 0.25], [x + r, y], [x + r * 0.25, y + r * 0.25], [x, y + r], [x - r * 0.25, y + r * 0.25], [x - r, y], [x - r * 0.25, y - r * 0.25]], ink); g.lineWidth = lw; }
  const glows = new Map(); // one soft sprite per colour, far cheaper than a gradient per call
  function glow(g, x, y, r, col, a = 0.6) {
    let c = glows.get(col);
    if (!c) { c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, mix(col, col, 0) + '00'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); glows.set(col, c); }
    const o = g.globalAlpha; g.globalAlpha = o * a; g.drawImage(c, x - r, y - r, r * 2, r * 2); g.globalAlpha = o;
  }
  function starShape(g, x, y, r, col, n = 5, inner = 0.45, rot = 0, ink = true) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * inner : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } const lw = g.lineWidth; g.lineWidth = Math.min(lw, r * 0.2); shape(g, col, p, ink); g.lineWidth = lw; }
  function start(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round'; }

  // ---------- heads ----------
  function head(g, o) { // centred on 0,0, radius 17, facing +x; F = which local side is in shadow
    const { skin, hair, style = 0, sex = 'm', mood = 1, F = 1, shut = false } = o, f = sex === 'f', H = dk(hair, 0.25);
    if (!o.bare) { // hair behind the head
      if (f && style === 1) poly(g, hair, [[-18, -6], [-25, 14, -20, 30], [-8, 26], [0, 10], [14, 22], [20, -4]], F);
      if (f && style === 2) poly(g, hair, [[-10, -12], [-36, -14, -32, 16], [-22, 8], [-14, 4]], F);
      if (f && style === 3) for (const k of [-1, 1]) blob(g, hair, k * 15, -14, 9, 9, F);
      if (f && style === 4) for (let i = 0; i < 4; i++) blob(g, hair, -15 - i * 1.5, 6 + i * 8, 6.5 - i * 0.6, 6, F);
      if (f && style === 5 || !f && style === 5) for (let i = 0; i < 9; i++) { const a = Math.PI * 0.75 + i * 0.2 * Math.PI; disc(g, i % 2 ? hair : H, Math.cos(a) * 17, Math.sin(a) * 17 - 1, 8.5); }
    }
    poly(g, skin, [[-15, -9], [-9, -17, 2, -17], [13, -16, 16, -5], [17, 4], [12, 14, 3, 18], [-8, 17, -14, 8]], F);
    disc(g, dk(skin, 0.08), -13, 3, 3.2, 4.6);
    disc(g, 'rgba(184,57,43,.26)', -1, 7.5, 3.8, 3, 0, false); disc(g, 'rgba(184,57,43,.2)', 13, 7, 2.4, 2.6, 0, false);
    g.lineWidth = 2;
    if (shut) for (const k of [-1, 8]) { path(g, [[k - 1, 0], [k + 2, 2.6, k + 5, 0]], false); g.stroke(); }
    else {
      for (const k of [2, 11]) disc(g, INK, k, 0.4, 1.9, f ? 2.7 : 2.4, 0, false); // ink dots, the way a puppet looks at you
      if (f) { path(g, [[0.6, -1.4], [-1.8, -3]], false); g.stroke(); }
      const b = mood < 0 ? -2.2 : mood > 1 ? 2.2 : 0;
      if (mood !== 1) { path(g, [[-1.5, -6 - b * 0.4], [4.5, -6 + b]], false); g.stroke(); path(g, [[8.5, -6 + b], [14, -6 - b * 0.4]], false); g.stroke(); }
    }
    path(g, [[7, 0.5], [10.6, 6.2], [6, 6.6]]); g.fillStyle = dk(skin, 0.2); g.fill(); // a folded nose
    g.beginPath();
    if (mood < 0) { g.moveTo(3, 12); g.quadraticCurveTo(6.5, 9, 10, 12); } else if (mood === 0) { g.moveTo(4, 11); g.lineTo(9.5, 11); } else { g.moveTo(3, 10); g.quadraticCurveTo(6.5, mood > 1 ? 14.5 : 13, 10.5, 9.8); }
    g.stroke(); g.lineWidth = 3;
    if (o.beard) poly(g, hair, [[-11, 5], [-8, 22, 4, 21], [15, 18, 15, 4], [10, 9], [6, 7], [1, 10], [-4, 6]], F);
    if (o.bare) return;
    const top = pts => poly(g, hair, pts, F);
    if (f) {
      if (style === 0) top([[-19, 12], [-24, -20, 0, -21], [23, -20, 18, 8], [13, -4], [9, -11], [-2, -7, -9, -9], [-10, 2], [-11, 12]]);
      else if (style === 5) top([[-17, -2], [-18, -20, 2, -20], [20, -18, 17, -5], [8, -12, -2, -9], [-9, -6, -13, 2]]);
      else top([[-18, 4], [-22, -21, 1, -20], [22, -20, 17, -1], [13, -10], [2, -12, -3, -5], [-6, -11], [-12, -2], [-13, 8]]);
      if (style === 2) disc(g, o.tie || '#b8392b', -13, -11, 4, 5);
    } else if (style === 0) top([[-17, 0], [-20, -20, 1, -20], [20, -20, 17, -7], [6, -12, -8, -10], [-10, -2], [-13, 2]]);
    else if (style === 1) top([[-17, 2], [-24, -10], [-15, -11], [-19, -23], [-7, -18], [-3, -29], [5, -19], [15, -26], [13, -15], [23, -14], [16, -4], [8, -11], [-6, -9], [-12, 0]]);
    else if (style === 2) top([[-17, 3], [-22, -20, -2, -22], [18, -24, 22, -8], [12, -9], [2, -15], [-3, -8], [-10, -7], [-12, 3]]);
    else if (style === 3) top([[-12, -12], [-8, -30, 6, -28], [18, -26, 15, -10], [6, -15, -2, -14]]);
    else if (style === 4) { top([[-17, 6], [-18, -10, -11, -12], [-9, -2], [-13, 7]]); disc(g, 'rgba(255,255,255,.5)', -5, -11, 4, 2.5, -0.5, false); }
    else top([[-17, -1], [-18, -19, 2, -19], [19, -17, 17, -6], [6, -11, -6, -9], [-13, 1]]);
  }

  // ---------- weapons: drawn from the hand, pointing up ----------
  const METAL = ['#aab4bc', '#bfc8c8', '#dfe7ec', '#e8eef2', '#f1f6fa', '#fff3d0', '#ffe58a'];
  function weapon(g, kind, tier, col, F) {
    const m = METAL[tier - 1], gold = tier >= 5, trim = gold ? '#d8952a' : '#7a5136', wood = '#7a5136';
    const gem = (x, y) => tier >= 4 && disc(g, col, x, y, 3.2);
    const shaft = (a, b, w = 4, c = wood) => line(g, [[0, a], [0, b]], c, w);
    switch (kind) {
      case 'none': break;
      case 'fist': { const r = 6 + tier * 0.9; if (tier >= 6) glow(g, 0, 0, r * 2.4, col, 0.4); poly(g, tier >= 5 ? '#d8952a' : tier >= 3 ? m : '#eee9db', [[-r, -r * 0.7], [0, -r * 1.2, r, -r * 0.7], [r * 1.1, r * 0.5], [r * 0.5, r], [-r * 0.6, r], [-r * 1.1, r * 0.3]], F); for (let i = -1; i < 2; i++) disc(g, tier >= 4 ? col : dk(m, 0.25), i * r * 0.5, -r * 0.55, 1.7, 1.7, 0, false); break; }
      case 'shovel': { const top = -30 - tier * 3, w = 7 + tier; shaft(20, top, 4.5); box(g, wood, -6, 18, 12, 5, 2); poly(g, tier >= 6 ? '#d8952a' : m, [[-w, top + 2], [w, top + 2], [w * 0.95, top - w * 1.2], [0, top - w * 2.3], [-w * 0.95, top - w * 1.2]], F); if (tier >= 4) line(g, [[0, top - 2], [0, top - w * 1.4]], col, 2.5, 0); break; }
      case 'net': { const r = 9 + tier * 1.3; shaft(14, -14, 4); g.beginPath(); g.ellipse(0, -16 - r, r, r * 1.15, 0, 0, TAU); g.lineWidth = 3.5; g.strokeStyle = tier >= 5 ? '#d8952a' : wood; lift(g); g.stroke(); lay(g); g.strokeStyle = '#eee9db'; g.lineWidth = 1.3; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(i * r * 0.5, -16 - r * 1.95); g.lineTo(i * r * 0.5, -16 - r * 0.05); g.moveTo(-r * 0.9, -16 - r + i * r * 0.5); g.lineTo(r * 0.9, -16 - r + i * r * 0.5); g.stroke(); } g.strokeStyle = INK; g.lineWidth = 3; gem(0, -14); break; }
      case 'pipe': { const n = 3 + Math.min(3, tier >> 1); if (tier >= 6) glow(g, 0, -14, 28, col, 0.4); for (let i = 0; i < n; i++) box(g, tier >= 5 ? '#d8952a' : i % 2 ? '#c4975a' : '#b5854a', -n * 3.5 + i * 7, -26 + i * 3.5, 6.4, 28 - i * 3.5, 1); box(g, col, -n * 3.5 - 1, -12, n * 7 + 2, 4.5, 1); break; }
      case 'pin': box(g, '#d9a05e', -4.5, -30, 9, 32, 4.5); shaft(2, 9, 3); shaft(-31, -37, 3); break;
      case 'knife': box(g, wood, -3, -3, 6, 12, 2); poly(g, '#dfe7ec', [[-4, -3], [-4, -18, 1, -27], [7, -16, 5, -3]], F); break;
      case 'broom': shaft(16, -38); poly(g, '#e3b34a', [[-4, -38], [-12, -58], [-3, -54], [1, -62], [5, -54], [12, -58], [4, -38]], F); box(g, '#b8392b', -5, -42, 10, 5, 1); break;
      case 'sling': shaft(4, -12, 4); line(g, [[-9, -26], [0, -11], [9, -26]], wood, 4); line(g, [[-9, -26], [0, -19], [9, -26]], '#b8392b', 1.5, 0); break;
      case 'candle': box(g, '#d8a93c', -8, -4, 16, 5, 2); box(g, '#f7f0dc', -4, -22, 8, 18, 2); flame(g, 0, -28, 6); break;
      case 'spoon': shaft(8, -24, 4, '#c98f4e'); blob(g, '#d9a05e', 0, -30, 7, 9, F); break;
      case 'ladle': shaft(8, -30, 3.5, '#9aa3a8'); blob(g, '#bfc8c8', 3, -32, 9, 7, F); break;
      case 'sword': case 'glaive': {
        const len = 20 + tier * 4.5, w = 3.6 + tier * 0.55;
        if (tier >= 6) glow(g, 0, -len / 2, len * 0.75, col, 0.35);
        poly(g, m, [[-w, -6], [-w - (tier >= 5 ? 2 : 0), -len], [0, -len - 10], [w + (tier >= 5 ? 2 : 0), -len], [w, -6]], F);
        line(g, [[0, -10], [0, -len + 2]], tier >= 4 ? col : lt(m, 0.6), 2, 0);
        const gw = 7 + tier; poly(g, trim, tier >= 4 ? [[-gw, -11], [-gw + 3, -4], [0, -7], [gw - 3, -4], [gw, -11], [0, -10]] : [[-gw, -8], [gw, -8], [gw, -4], [-gw, -4]], F);
        shaft(-4, 8, 4, dk(col, 0.4)); disc(g, trim, 0, 10, 3.5); gem(0, -7); break;
      }
      case 'spear': {
        const top = -44 - tier * 3.5, w = 4 + tier * 0.9;
        shaft(22, top, 4, tier >= 6 ? '#d8952a' : wood);
        if (tier >= 4) poly(g, col, [[1, top + 6], [-18 - tier * 2, top + 9, -16 - tier, top + 20], [-9, top + 15], [1, top + 20]], F);
        if (tier >= 6) glow(g, 0, top - 8, 22, col, 0.4);
        poly(g, m, [[0, top - 16 - tier * 1.5], [w, top - 3], [0, top + 2], [-w, top - 3]], F);
        if (tier >= 5) for (const k of [-1, 1]) poly(g, trim, [[k * 2, top + 1], [k * 13, top - 8], [k * 8, top + 3]], F);
        gem(0, top + 3); break;
      }
      case 'bow': {
        const r = 19 + tier * 2.4;
        if (tier >= 6) glow(g, 6, 0, r, col, 0.3);
        line(g, [[0, -r], [0, r]], '#eee9db', 1.2, 0.6);
        line(g, [[0, -r], [r * 0.85, -r * 0.55, 6, -5], [3, 0, 6, 5], [r * 0.85, r * 0.55, 0, r]], tier >= 5 ? '#d8952a' : tier >= 3 ? dk(col, 0.15) : wood, 3 + tier * 0.4, 2.2);
        if (tier >= 4) for (const k of [-1, 1]) poly(g, tier >= 6 ? lt(col) : trim, [[0, k * r], [-7, k * (r + 8)], [6, k * (r + 3)]], F);
        box(g, dk(col, 0.4), 2, -5, 7, 10, 2); gem(6, 0); break;
      }
      case 'staff': case 'rod': case 'moon': {
        const top = -40 - tier * 2.2, r = 5 + tier * 0.9;
        shaft(20, top + 6, 4.5, tier >= 6 ? '#d8952a' : tier >= 3 ? dk(col, 0.45) : wood);
        glow(g, 0, top - 2, r * 2.4, col, 0.22 + tier * 0.04);
        if (kind === 'rod') { disc(g, '#eee9db', 0, top - 2, r + 2); box(g, col, -2, top - 2 - r, 4, r * 2, 1, false); box(g, col, -r, top - 4, r * 2, 4, 1, false); if (tier >= 5) for (const k of [-1, 1]) poly(g, '#ffffff', [[k * (r + 2), top - 2], [k * (r + 16), top - 14], [k * (r + 8), top + 4]], F); }
        else if (kind === 'moon') { g.beginPath(); g.arc(0, top - 2, r + 3, 0.6, TAU - 0.6 - Math.PI * 0.5); g.quadraticCurveTo(-r * 0.2, top - 2, Math.cos(0.6) * (r + 3), top - 2 + Math.sin(0.6) * (r + 3)); paint(g, tier >= 5 ? '#d8952a' : '#eee9db'); disc(g, col, 3, top - 2, 3.5 + tier * 0.3); }
        else { if (tier >= 4) for (const k of [-1, 1]) poly(g, trim, [[k * 2, top + 8], [k * (r + 5), top - r], [k * (r - 2), top + 3]], F); blob(g, col, 0, top - 2, r, r, F); flame(g, 0, top - 4 - r, r * 0.9); }
        break;
      }
      case 'dagger': {
        const len = 13 + tier * 2.6;
        if (tier >= 6) glow(g, 0, -len / 2, len, col, 0.35);
        poly(g, tier >= 3 ? mix(m, col, 0.25) : m, [[-3.5, -4], [-4 - tier * 0.4, -len * 0.7], [3, -len - 8], [4 + (tier >= 4 ? 3 : 0), -len * 0.5], [3.5, -4]], F);
        box(g, trim, -7, -6, 14, 4, 2); shaft(-2, 7, 3.5, dk(col, 0.45)); break;
      }
    }
  }
  function flame(g, x, y, r) { shape(g, '#dd7a2c', [[x, y - r * 1.9], [x + r * 1.3, y - r * 0.2, x, y + r], [x - r * 1.3, y - r * 0.2, x, y - r * 1.9]]); shape(g, '#e3a72f', [[x, y - r * 0.8], [x + r * 0.7, y + r * 0.3, x, y + r * 0.7], [x - r * 0.7, y + r * 0.3, x, y - r * 0.8]], false); }
  function shield(g, tier, col, F) {
    if (tier === 1) { blob(g, '#aab4bc', 0, 0, 12, 14, F); disc(g, '#5a5c68', 0, 0, 4); return; }
    const w = 11 + tier * 1.6, h = 14 + tier * 2.2;
    if (tier >= 6) glow(g, 0, 0, h * 1.4, col, 0.3);
    poly(g, tier >= 5 ? '#d8952a' : tier >= 3 ? '#aab4bc' : '#7a5136', [[-w, -h * 0.75], [0, -h, w, -h * 0.75], [w, h * 0.3, 0, h], [-w, h * 0.3, -w, -h * 0.75]], F);
    poly(g, col, [[-w + 4, -h * 0.75 + 4], [0, -h + 4, w - 4, -h * 0.75 + 4], [w - 4, h * 0.25, 0, h - 6], [-w + 4, h * 0.25, -w + 4, -h * 0.75 + 4]], F);
    if (tier >= 4) starShape(g, 0, -1, 6 + tier * 0.4, '#e3a72f'); else disc(g, '#eee9db', 0, 0, 4);
  }

  // ---------- the jointed figure ----------
  // t = seconds since the state began; attacks play once and settle
  function rig(p, style) {
    const t = p.t || 0, st = p.state === 'dead' ? 'down' : p.state || 'idle';
    const r = { bob: still() && st === 'idle' ? 0 : Math.sin(t * 2.8) * 1.3, lean: 0, dx: 0, front: 0.55, back: -0.3, weap: 0.3, legs: 0, wave: still() ? 0 : Math.sin(t * 2.2) * 2.5, orb: 0, smear: 0, draw: 0, loose: -1 };
    if (style === 'bow') { r.front = 0.9; r.weap = 0; }
    if (style === 'thrust') { r.weap = 0.35; r.front = 0.7; }
    if (p.flat && st === 'idle') r.bob = 0;
    if (st === 'walk') { const s = Math.sin(t * 9); r.legs = s * 0.55; r.front = 0.55 + s * 0.35; r.back = -0.3 - s * 0.5; r.bob = -Math.abs(Math.cos(t * 9)) * 3; r.lean = 0.07; r.wave = 7 + s * 2; }
    if (st === 'attack') {
      const k = clamp(t / 0.6), wind = clamp(k / 0.35), hit = clamp((k - 0.35) / 0.18), rest = clamp((k - 0.7) / 0.3);
      r.bob = 0;
      if (style === 'swing') { r.front = lerp(lerp(lerp(0.55, 2.9, wind), 1.15, hit), 0.55, rest); r.weap = lerp(lerp(lerp(0.3, -0.9, wind), 2.15, hit), 0.3, rest); r.lean = lerp(-0.14 * wind, 0.22, hit) * (1 - rest); r.dx = 10 * hit * (1 - rest); r.smear = hit > 0 && rest < 0.5 ? 1 - rest * 2 : 0; }
      else if (style === 'thrust') { r.front = lerp(lerp(lerp(0.7, -0.3, wind), 1.45, hit), 0.7, rest); r.weap = lerp(lerp(0.35, 1.57, wind), 0.35, rest); r.lean = lerp(-0.1 * wind, 0.25, hit) * (1 - rest); r.dx = lerp(-6 * wind, 20, hit) * (1 - rest); r.smear = hit > 0.3 && rest < 0.5 ? 1 : 0; }
      else if (style === 'bow') { const rel = k > 0.55; r.front = 1.57 * (1 - rest) + 0.9 * rest; r.weap = 0; r.draw = rel ? 0 : wind; r.back = rel ? -0.5 : 1.2; r.loose = rel ? clamp((k - 0.55) / 0.3) : -1; r.lean = -0.08 * (1 - rest); }
      else if (style === 'stab') { r.front = lerp(lerp(lerp(0.55, -0.6, wind), 1.7, hit), 0.55, rest); r.back = lerp(lerp(lerp(-0.3, 2, wind), 1.3, hit), -0.3, rest); r.weap = lerp(0.3, 1.7, wind) * (1 - rest) + 0.3 * rest; r.lean = 0.3 * hit * (1 - rest); r.dx = 18 * hit * (1 - rest); r.smear = hit > 0 && rest < 0.5 ? 1 : 0; }
      else { r.front = lerp(0.55, 2, wind) * (1 - rest) + 0.55 * rest; r.weap = lerp(0.3, -0.15, wind) * (1 - rest) + lerp(0, 0.9, hit) * (1 - rest) + 0.3 * rest; r.orb = k < 0.75 ? wind : 0; r.lean = 0.12 * hit * (1 - rest); }
    }
    if (st === 'cast') { const k = clamp(t / 0.35); r.front = lerp(0.55, 2.5, k); r.back = lerp(-0.3, -2.4, k); r.weap = lerp(0.3, 0.05, k); r.lean = -0.08 * k; r.bob = -3 * k + (still() ? 0 : Math.sin(t * 9) * k); r.orb = k; r.wave = 8; }
    if (st === 'bust') { r.bob = 0; r.front = 0.25; r.back = -0.25; r.weap = 0.42; r.wave = 0; }
    if (st === 'down') { r.bob = 0; r.front = 1; r.back = -0.9; r.weap = 3.05; r.wave = 0; }
    return r;
  }
  const hand = (sx, sy, a, len = 22) => [sx + Math.sin(a) * len, sy + Math.cos(a) * len];

  // look of a figure: {body, trim, legs, boots, cape, capeSize, weapon, off, style, headgear, ...}
  function figure(g, fit, x, y, size, pose = {}) {
    const st = pose.state === 'dead' ? 'down' : pose.state || 'idle', F = pose.face < 0 ? -1 : 1, T = amb(pose.t), r = rig(pose, fit.style), tier = fit.tier || 3, col = fit.col;
    start(g, x, y, size / 100);
    g.scale(F * (fit.wide || 1), 1);
    shadow(g, 0, 0, st === 'down' ? 40 : 24);
    if (fit.aura && st !== 'down') { // ground ring and rays of the great ones
      const pulse = 1 + Math.sin(T * 2) * 0.06;
      glow(g, 0, -48, 66 * pulse, fit.aura, tier >= 7 ? 0.85 : 0.6);
      if (tier >= 6) { g.save(); g.translate(0, -52); g.rotate(T * 0.25); g.globalAlpha *= 0.5; for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); shape(g, lt(fit.aura, 0.4), [[-4, -34], [0, -68 - (i % 2) * 10], [4, -34]], false); } g.restore(); }
      g.lineWidth = 2; g.strokeStyle = fit.aura; g.beginPath(); g.ellipse(0, 0, 30 * pulse, 7 * pulse, 0, 0, TAU); g.stroke(); g.strokeStyle = INK; g.lineWidth = 3;
    }
    if (st === 'down') { g.translate(36, -13); g.rotate(-1.5); g.globalAlpha *= 0.82; }
    g.translate(r.dx + (pose.hurt && !still() ? Math.sin(T * 60) * 3 : 0), 0);
    g.rotate(r.lean * 0.6);
    const hipY = -29 + r.bob * 0.4, shY = -53 + r.bob, hy = -75 + r.bob, pin = (x, y) => { disc(g, '#d8952a', x, y, 1.9, 1.9, 0, false); disc(g, '#f3dc9c', x - 0.5, y - 0.6, 0.7, 0.7, 0, false); }; // brass pins hold a puppet together
    if (fit.back) fit.back(g, { F, T, hy, shY, r });
    if (fit.cape) { // hangs from the shoulders, lifts when moving
      const c = fit.cape, s = fit.capeSize || 1, w = r.wave;
      poly(g, c, [[-10, shY - 4], [-24 * s - w, shY + 18, -26 * s - w * 1.6, -5 * (2 - s)], [-16 * s - w, -12], [-9 * s - w, -3], [-1 - w * 0.6, -11], [7 - w * 0.3, -5], [10, shY - 2]], F);
      if (fit.capeTrim) line(g, [[-24 * s - w * 1.5, -6 * (2 - s)], [-16 * s - w, -12], [-9 * s - w, -3], [-1 - w * 0.6, -11], [7 - w * 0.3, -5]], fit.capeTrim, 2.5, 1);
    }
    const [bhx, bhy] = hand(-9, shY, r.back), [fhx, fhy] = hand(9, shY, r.front);
    // back arm
    line(g, [[-9, shY], [bhx, bhy]], dk(fit.sleeve || fit.body, 0.22), 8);
    // legs
    for (const k of [-1, 1]) {
      const a = r.legs * k, fx = k * 7 + Math.sin(a) * 18, fy = -Math.max(0, Math.sin(a * k * 2)) * 5 - 3;
      line(g, [[k * 6, hipY], [fx, fy]], k < 0 ? dk(fit.legs, 0.22) : fit.legs, 9);
      poly(g, k < 0 ? dk(fit.boots, 0.15) : fit.boots, [[fx - 6, fy - (tier >= 4 ? 8 : 3)], [fx + 5, fy - (tier >= 4 ? 8 : 3)], [fx + 6, fy - 2], [fx + 11, fy, fx + 10, fy + 3], [fx - 6, fy + 3]], F);
    }
    disc(g, fit.skin, bhx, bhy, 4.5);
    if (fit.off) { g.save(); g.translate(bhx, bhy); fit.off(g, F, r); g.restore(); }
    for (const k of [-1, 1]) pin(k * 6, hipY + 4);
    // torso
    const sh = fit.shoulder || 12, hem = fit.robe ? -8 : hipY + 3, hw = fit.robe ? 19 : 12;
    poly(g, fit.body, [[-sh, shY - 6], [0, shY - 10, sh, shY - 6], [hw + 2, hem + 1], [hw * 0.3, hem + 3], [-hw * 0.4, hem + 1.5], [-hw - 2, hem + 2]], F);
    if (fit.chest) fit.chest(g, { F, shY, hipY, sh, hem });
    if (fit.belt) { box(g, fit.belt, -12.5, hipY - 6, 25, 6, 2); disc(g, fit.buckle || '#e3a72f', 3, hipY - 3, 3.2); }
    if (fit.pauldron) for (const k of [-1, 1]) fit.pauldron(g, k * (sh - 1), shY - 3, k, F);
    // head
    g.save(); g.translate(1, hy); g.scale(0.94, 0.94); if (st === 'down') g.rotate(-0.15);
    if (fit.behindHead) fit.behindHead(g, { F, T });
    head(g, { skin: fit.skin, hair: fit.hair, style: fit.hairStyle, sex: fit.sex, F, shut: st === 'down', bare: fit.bare, beard: fit.beard, tie: col, mood: st === 'down' || pose.hurt ? -1 : st === 'attack' || st === 'cast' ? 2 : fit.mood ?? 1 });
    if (fit.hat) fit.hat(g, { F, T });
    g.restore();
    // weapon arm, drawn last so it reads in front
    if (r.smear && fit.style === 'swing') { g.save(); g.globalAlpha *= 0.75 * r.smear; g.beginPath(); g.arc(9, shY, 52, -1.9, 0.75); g.arc(3, shY + 4, 36, 0.65, -1.7, true); paint(g, lt(col, 0.7), false); g.restore(); }
    if (r.smear && fit.style !== 'swing') for (let i = 0; i < 3; i++) line(g, [[fhx - 34 - i * 6, fhy - 7 + i * 7], [fhx - 2, fhy - 7 + i * 7]], lt(col, 0.7), 2.5, 0);
    g.save(); g.translate(fhx, fhy); g.rotate(r.weap);
    if (fit.weapon) fit.weapon(g, F, r);
    g.restore();
    if (r.draw > 0) { line(g, [[fhx, fhy - 24 - tier * 2], [fhx - 4 - 18 * r.draw, fhy], [fhx, fhy + 24 + tier * 2]], '#eee9db', 1.2, 0.5); arrow(g, fhx + 14 - 18 * r.draw, fhy, col); }
    if (r.loose >= 0 && r.loose < 1) arrow(g, fhx + 20 + r.loose * 60, fhy, col);
    line(g, [[9, shY], [fhx, fhy]], fit.sleeve || fit.body, 8);
    disc(g, fit.glove || fit.skin, fhx, fhy, 5); pin(9, shY + 1);
    if (r.orb) {
      const [ox, oy] = st === 'cast' ? [2, hy - 38] : [fhx + Math.sin(r.weap) * 48, fhy - Math.cos(r.weap) * 48];
      glow(g, ox, oy, 26 * r.orb + 6, col, 0.9); disc(g, lt(col, 0.55), ox, oy, 7 * r.orb);
      for (let i = 0; i < 4; i++) { const a = T * 6 + i * TAU / 4; spark(g, ox + Math.cos(a) * 16 * r.orb, oy + Math.sin(a) * 16 * r.orb, 4, lt(col, 0.3)); }
    }
    if (tier >= 5 && st !== 'down' && fit.aura) for (let i = 0; i < tier - 3; i++) { const k = (T * 0.35 + i / (tier - 3)) % 1, a = i * 2.4; g.save(); g.globalAlpha *= 1 - k; spark(g, Math.cos(a) * 34, -8 - k * 80 + Math.sin(a) * 6, 3.5 + (i % 2), lt(fit.aura, 0.4), false); g.restore(); }
    g.restore();
  }
  const arrow = (g, x, y, col) => { line(g, [[x - 16, y], [x + 14, y]], '#7a5136', 2, 1.5); shape(g, '#dfe7ec', [[x + 22, y], [x + 12, y - 4], [x + 12, y + 4]]); shape(g, col, [[x - 12, y], [x - 20, y - 5], [x - 17, y], [x - 20, y + 5]]); };

  // ---------- souls: class outfit that grows with the stars ----------
  const CLS = {
    warden: { col: '#2f5d86', style: 'swing', arms: ['pin', 'sword', 'sword', 'sword', 'sword', 'sword', 'sword'] },
    blade:  { col: '#b8392b', style: 'swing', arms: ['knife', 'sword', 'sword', 'sword', 'sword', 'sword', 'sword'] },
    lancer: { col: '#2c8583', style: 'thrust', arms: ['broom', 'spear', 'spear', 'spear', 'spear', 'spear', 'spear'] },
    hunter: { col: '#477a44', style: 'bow', arms: ['sling', 'bow', 'bow', 'bow', 'bow', 'bow', 'bow'] },
    ember:  { col: '#cc5a2a', style: 'cast', arms: ['candle', 'staff', 'staff', 'staff', 'staff', 'staff', 'staff'] },
    shade:  { col: '#5d4a7d', style: 'stab', arms: ['knife', 'dagger', 'dagger', 'dagger', 'dagger', 'dagger', 'dagger'] },
    mender: { col: '#c65a74', style: 'cast', arms: ['spoon', 'rod', 'rod', 'rod', 'rod', 'rod', 'rod'] },
    brawler: { col: '#a8472f', style: 'stab', arms: ['none', 'fist', 'fist', 'fist', 'fist', 'fist', 'fist'] },
    digger: { col: '#66704c', style: 'swing', arms: ['shovel', 'shovel', 'shovel', 'shovel', 'shovel', 'shovel', 'shovel'] },
    trapper: { col: '#8a6630', style: 'stab', arms: ['net', 'net', 'net', 'net', 'net', 'net', 'net'] },
    piper: { col: '#2f7f7a', style: 'cast', arms: ['pipe', 'pipe', 'pipe', 'pipe', 'pipe', 'pipe', 'pipe'] },
    oracle: { col: '#c08a22', style: 'cast', arms: ['ladle', 'moon', 'moon', 'moon', 'moon', 'moon', 'moon'] },
  };
  const HAT = { // drawn around the head; T = tier 3..7
    brawler(g, T, col, F) { poly(g, col, [[-18, -5], [-17, -13], [0, -15, 18, -12], [17, -5], [0, -9]], F); poly(g, dk(col, 0.2), [[-16, -8], [-29 - T, -2], [-20, 0], [-25 - T, 9], [-13, -4]], F); if (T >= 4) for (let i = 0; i < T - 2; i++) poly(g, T >= 6 ? '#e3a72f' : '#eee9db', [[-9 + i * 5, -15], [-6 + i * 5, -26 - (i % 2) * 5 - T], [-3 + i * 5, -15]], F); },
    digger(g, T, col, F) { poly(g, dk(col, 0.35), [[-13, -12], [-12, -33 - T], [13, -35 - T], [14, -12]], F); poly(g, T >= 5 ? '#e3a72f' : '#b8392b', [[-13, -17], [14, -17], [14, -12], [-13, -12]], F); poly(g, dk(col, 0.35), [[-24, -10], [0, -16, 26, -10], [25, -6], [0, -10, -23, -6]], F); if (T >= 6) poly(g, '#eee9db', [[-12, -26], [-24, -46], [-6, -32]], F); },
    trapper(g, T, col, F) { poly(g, dk(col, 0.15), [[-20, 3], [-22, -24, 1, -25], [22, -24, 19, -4], [8, -11, -8, -10], [-12, 2]], F); poly(g, '#dcc48e', [[-20, -6], [0, -14, 20, -8], [19, -3], [0, -8, -19, 0]], F); poly(g, '#93633f', [[-17, -14], [-36 - T, -20], [-38 - T, -10], [-26, -6], [-18, -6]], F); if (T >= 5) for (const k of [-1, 1]) poly(g, dk(col, 0.1), [[k * 8, -21], [k * 13, -33], [k * 18, -18]], F); },
    piper(g, T, col, F) { poly(g, col, [[-18, -7], [-15, -24, 4, -23], [22, -21, 20, -8], [2, -12]], F); poly(g, '#b8392b', [[-4, -21], [-16, -44 - T, -32 - T, -40], [-22, -34], [-26, -28], [-12, -20]], F); if (T >= 5) disc(g, '#e3a72f', -4, -20, 4); if (T >= 6) poly(g, '#eee9db', [[-1, -21], [-4, -46 - T, -16, -50 - T], [-8, -34], [-7, -21]], F); },
    warden(g, T, col, F) { const m = T >= 5 ? '#d8952a' : '#aab4bc'; if (T >= 4) poly(g, col, [[-4, -18], [-30 - T * 2, -34 - T, -20, -8], [-16, -18, -2, -16]], F); poly(g, m, [[-19, -2], [-21, -25, 1, -23], [22, -24, 19, -6], [6, -10], [-7, -9], [-11, 2]], F); line(g, [[1, -23], [1, -9]], col, 3, 1); if (T >= 6) for (const k of [-1, 1]) poly(g, '#eee9db', [[k * 17, -12], [k * 32, -30], [k * 19, -22]], F); },
    blade(g, T, col, F) { line(g, [[-17, -9], [0, -13, 17, -9]], col, 4, 2); poly(g, col, [[-15, -9], [-26 - T * 2, -16, -30 - T * 2, -4], [-24, -8], [-26 - T, 4], [-14, -5]], F); if (T >= 5) starShape(g, 6, -12, 5, '#d8952a', 4, 0.4); },
    lancer(g, T, col, F) { const m = T >= 5 ? '#d8952a' : '#bfc8c8'; poly(g, m, [[-18, -4], [-18, -23, 2, -22], [20, -21, 18, -8], [2, -12], [-10, -6]], F); poly(g, col, [[0, -21], [-6, -34 - T, -24 - T, -20], [-12, -22]], F); if (T >= 4) poly(g, '#eee9db', [[-10, -10], [-34 - T, -24], [-24, -15], [-30, -8], [-12, -3]], F); },
    hunter(g, T, col, F) { poly(g, dk(col, 0.1), [[-19, -5], [-20, -26, 2, -24], [14, -22, 26, -7], [6, -11], [-8, -10]], F); poly(g, T >= 5 ? '#d8952a' : '#c2452f', [[-6, -18], [-20 - T * 2, -38 - T, -32, -24], [-22, -26], [-18, -18]], F); },
    ember(g, T, col, F) { const h = 26 + T * 4, c = T >= 6 ? '#b3241f' : '#bb4524'; poly(g, c, [[-15, -11], [-7, -h * 0.9, -6, -h], [-20, -h - 4, -28, -h + 8], [-6, -h - 14, 4, -h + 4], [16, -13]], F); blob(g, c, 1, -11, 26, 6, F); line(g, [[-13, -15], [2, -18, 15, -16]], '#e3a72f', 4, 1); if (T >= 5) starShape(g, 2, -17, 5, '#eee9db'); if (T >= 6) flame(g, -27, -h + 6, 5); },
    shade(g, T, col, F) { poly(g, dk(col, 0.35), [[-16, 14], [-30, -4, -20, -20], [-4, -34, 14, -22], [24, -12, 18, -2], [9, -13, -3, -10], [-10, -6, -8, 10]], F); if (T >= 4) poly(g, T >= 6 ? '#b3241f' : dk(col, 0.5), [[-9, 5], [6, 3, 17, 4], [14, 17, 2, 18], [-8, 16]], F); if (T >= 6) for (const k of [-1, 1]) poly(g, '#d9d2ea', [[k * 9, -22], [k * 20, -38], [k * 17, -19]], F); },
    mender(g, T, col, F) { poly(g, '#eee9db', [[-18, 12], [-28, -12, -12, -22], [4, -30, 18, -17], [22, -10, 17, -6], [6, -13, -6, -10], [-11, -3, -10, 10]], F); box(g, col, -1, -23, 4, 11, 1, false); box(g, col, -4.5, -19.5, 11, 4, 1, false); if (T >= 5) { g.beginPath(); g.ellipse(0, -33, 14, 4, -0.1, 0, TAU); g.lineWidth = 3; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; } },
    oracle(g, T, col, F) { line(g, [[-17, -9], [0, -16, 17, -9]], T >= 5 ? '#d8952a' : col, 4, 2); poly(g, lt(col, 0.45), [[-15, -10], [-30, 4, -24, 22], [-16, 12], [-13, -2]], F); blob(g, '#eee9db', 4, -15, 6, 4.5, F); disc(g, dk(col, 0.4), 4.5, -15, 2.2, 2.2, 0, false); if (T >= 4) for (let i = 0; i < T - 2; i++) { const a = Math.PI * (1.1 + 0.8 * i / (T - 3)); starShape(g, Math.cos(a) * 29, Math.sin(a) * 29, 4, '#e3a72f', 4, 0.4); } },
  };
  function soulFit(look = {}, cls, star) {
    const tier = clamp(Math.round(star) || 1, 1, 7), c = CLS[cls] || CLS.blade, col = c.col, hn = Math.abs(Math.floor(look.hair || 0));
    const shirt = SHIRT[(hn * 7 + (look.skin || 0)) % 10], mail = tier >= 5, robe = (cls === 'mender' || cls === 'ember' || cls === 'oracle' || cls === 'piper') && tier >= 3;
    const body = tier === 1 ? shirt : tier === 2 ? mix(shirt, col, 0.6) : cls === 'mender' ? '#eee9db' : tier >= 6 ? dk(col, 0.12) : col;
    const fit = {
      tier, col, sex: look.sex || 'm', skin: SKINS[Math.abs(look.skin || 0) % 6], hair: HAIR[hn % 6], hairStyle: Math.floor(hn / 6) % 6, beard: look.sex !== 'f' && hn % 7 === 3,
      body, legs: tier >= 4 ? dk(col, 0.5) : '#3b4a58', boots: mail ? '#d8952a' : tier >= 3 ? '#5e3d2b' : '#5a5c68', robe, style: c.style,
      cape: tier >= 4 ? (tier >= 7 ? '#eee9db' : tier >= 6 ? col : dk(col, 0.25)) : null, capeSize: 0.75 + (tier - 4) * 0.17, capeTrim: tier >= 5 ? '#d8952a' : null,
      shoulder: (cls === 'warden' || cls === 'brawler' ? 15 : 12) + (tier >= 6 ? 2 : 0), belt: tier >= 2 ? (tier >= 5 ? '#d8952a' : '#5e3d2b') : null, buckle: tier >= 5 ? col : '#e3a72f',
      aura: tier >= 7 ? '#d8952a' : tier >= 5 ? STAR[tier - 1] : null, sleeve: tier >= 5 && !robe ? dk(body, 0.2) : null, glove: tier >= 4 && cls !== 'mender' ? '#5e3d2b' : null,
      weapon: (g, F) => weapon(g, c.arms[tier - 1], tier, cls === 'mender' ? '#c65a74' : tier >= 7 ? '#d8952a' : col, F),
      chest(g, { F, shY, hipY }) {
        if (tier === 1) { box(g, '#eee9db', -7, shY + 6, 15, hipY - shY, 3); line(g, [[-6, shY + 6], [-9, shY - 6]], '#eee9db', 2, 1); line(g, [[7, shY + 6], [10, shY - 6]], '#eee9db', 2, 1); }
        else if (tier === 2) { poly(g, '#7a5136', [[-11, shY - 5], [-3, shY - 7], [0, hipY], [-11, hipY]], F); poly(g, '#7a5136', [[11, shY - 5], [5, shY - 7], [3, hipY], [11, hipY]], F); }
        else if (tier === 3) line(g, [[-10, shY - 4], [10, hipY - 6]], '#7a5136', 4, 1.5);
        else {
          const plate = mail ? '#d8952a' : '#bfc8c8';
          if (robe) { poly(g, mail ? '#d8952a' : col, [[-5, shY - 8], [5, shY - 8], [7, -6], [-5, -6]], F); }
          else poly(g, plate, [[-11, shY - 5], [1, shY - 2, 12, shY - 5], [10, shY + 10, 1, shY + 15], [-10, shY + 10, -11, shY - 5]], F);
          if (tier >= 5) disc(g, tier >= 7 ? '#b8392b' : STAR[tier - 1], 1, shY + 3, 4.5);
        }
      },
      pauldron: tier >= 4 ? (g, x, y, k, F) => {
        const m = mail ? '#d8952a' : cls === 'shade' ? dk(col, 0.4) : '#bfc8c8', r = 6 + (tier - 4) * 1.6 + (cls === 'warden' ? 2 : 0);
        if (tier >= 6) poly(g, mail && tier >= 7 ? '#eee9db' : m, [[x - 3, y - 2], [x + k * (r + 7), y - r - 7], [x + 5, y + 1]], F);
        blob(g, m, x, y, r, r * 0.8, F); disc(g, col, x, y, 2.2);
      } : null,
      hat: tier >= 3 ? (g, { F }) => HAT[cls in HAT ? cls : 'blade'](g, tier, col, F) : null,
      off: cls === 'warden' ? (g, F) => shield(g, tier, col, F) : cls === 'brawler' && tier >= 2 ? (g, F) => weapon(g, 'fist', tier, col, F) : cls === 'shade' && tier >= 2 ? (g, F) => { g.rotate(-0.9); weapon(g, 'dagger', tier, col, F); }
        : cls === 'mender' && tier <= 2 ? (g) => { box(g, '#eee9db', -9, -2, 18, 14, 3); box(g, '#b8392b', -2, 1, 4, 8, 0, false); box(g, '#b8392b', -5, 3, 10, 4, 0, false); } : null,
      back: cls === 'hunter' && tier >= 2 ? (g, { F, shY }) => { g.save(); g.translate(-12, shY); g.rotate(-0.5); for (let i = -1; i < 2; i++) { line(g, [[i * 3, 0], [i * 4, -22]], '#7a5136', 1.5, 1); shape(g, tier >= 5 ? '#d8952a' : '#c2452f', [[i * 4 - 3, -20], [i * 4, -27], [i * 4 + 3, -20]]); } box(g, '#5e3d2b', -6, -12, 12, 28, 4); g.restore(); }
        : tier >= 7 ? (g, { T, shY, F }) => { for (const k of [-1, 1]) { g.save(); g.translate(k * 8, shY - 6); g.scale(k, 1); g.rotate(Math.sin(T * 2) * 0.07); poly(g, '#fff3c4', [[0, 0], [14, -28, 46, -34], [38, -24], [42, -18], [31, -13], [34, -6], [22, -4], [24, 3], [2, 8]], F); g.restore(); } } : null,
    };
    return fit;
  }

  // ---------- legends ----------
  const propHat = (fill, F) => { poly(g_, fill, [[-13, -12], [-11, -34], [12, -34], [14, -12]], F); blob(g_, fill, 1, -12, 23, 5, F); };
  let g_; // canvas of the legend being drawn, for the small hat helpers
  const HEADS = {
    hat(g, c, F) { propHat(c[1], F); g.fillStyle = c[2]; g.fillRect(-11, -21, 24, 5); },
    helmet(g, c, F) { poly(g, c[0], [[-19, -2], [-21, -27, 1, -25], [22, -26, 19, -6], [2, -11], [-10, -6]], F); poly(g, c[2], [[-3, -23], [0, -40], [5, -24]], F); },
    leaf(g, c, F) { poly(g, '#5aa845', [[-18, -4], [-18, -22, 1, -21], [21, -22, 18, -7], [0, -12]], F); for (const k of [-1, 0, 1]) { g.save(); g.translate(0, -19); g.rotate(k * 0.75); blob(g, c[2], 0, -9, 4.5, 10, F); g.restore(); } },
    wings(g, c, F) { for (const k of [-1, 1]) poly(g, '#eee9db', [[k * 13, -11], [k * 36, -30], [k * 25, -16], [k * 32, -8], [k * 15, -2]], F); poly(g, '#eee9db', [[-17, -6], [-16, -22, 1, -20], [19, -21, 17, -8], [0, -12]], F); },
    bun(g, c, F) { poly(g, '#8c8c94', [[-18, 0], [-21, -23, 1, -21], [22, -22, 18, -5], [2, -13], [-11, -3]], F); blob(g, '#8c8c94', -2, -25, 8, 7, F); line(g, [[-14, -30], [9, -21]], c[1], 2.5, 1.2); },
    ears(g, c, F) { poly(g, c[0], [[-18, -2], [-20, -23, 1, -21], [21, -22, 18, -7], [2, -12], [-11, -4]], F); for (const k of [-1, 1]) { poly(g, c[0], [[k * 5, -18], [k * 19, -37], [k * 19, -9]], F); shape(g, c[2], [[k * 10, -19], [k * 16, -29], [k * 16, -16]], false); } },
    halo(g, c, F) { poly(g, c[1], [[-18, 0], [-20, -23, 1, -21], [21, -22, 18, -6], [2, -12], [-11, -2]], F); g.beginPath(); g.ellipse(0, -31, 17, 5, 0, 0, TAU); g.lineWidth = 3.5; g.strokeStyle = c[2]; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; },
    hood(g, c, F) { poly(g, c[1], [[-17, 15], [-31, -6, -19, -22], [-2, -35, 16, -22], [25, -12, 18, -1], [8, -14, -4, -11], [-11, -6, -9, 12]], F); },
    crown(g, c, F) { poly(g, c[2], [[-15, -11], [-18, -33], [-8, -22], [0, -37], [8, -22], [18, -33], [15, -11]], F); disc(g, c[1], 0, -18, 3.5); },
    spikes(g, c, F) { poly(g, c[1], [[-18, -1], [-27, -18], [-16, -15], [-19, -32], [-7, -21], [-2, -38], [5, -21], [16, -33], [13, -16], [25, -20], [17, -5], [2, -13], [-11, -3]], F); },
    beak(g, c, F) { poly(g, c[0], [[-19, 2], [-21, -24, 1, -22], [22, -23, 19, -5], [2, -12], [-11, 0]], F); poly(g, '#f3b51b', [[2, -14], [22, -16, 30, -4], [17, -7], [6, -5]], F); disc(g, c[2], -5, -14, 3.5); disc(g, INK, -5, -14, 1.5, 1.5, 0, false); },
    horns(g, c, F) { for (const k of [-1, 1]) poly(g, c[2], [[k * 7, -15], [k * 30, -17, k * 25, -41], [k * 16, -25, k * 3, -20]], F); poly(g, lt(c[0], 0.5), [[-17, -4], [-18, -20, 1, -19], [19, -20, 17, -7], [8, -10], [3, -5], [-3, -12], [-11, -2]], F); },
  };
  // signature item in the weapon hand; [attack style, draw(g, col, F)]
  const PROP = {
    lamp: ['cast', (g, c, F) => { line(g, [[0, 20], [0, -46], [11, -50]], '#5a5c68', 4); glow(g, 13, -38, 24, '#e3a72f', 0.9); box(g, '#fff4b8', 6, -47, 14, 17, 3); box(g, '#5a5c68', 4, -51, 18, 5, 2); }],
    kettle: ['swing', (g, c, F) => { blob(g, '#bfc8c8', 1, -20, 16, 13, F); line(g, [[-10, -29], [0, -44, 12, -29]], '#5a5c68', 4, 2); poly(g, '#bfc8c8', [[13, -24], [28, -34], [30, -29], [15, -15]], F); disc(g, '#c2452f', 1, -33, 4); for (let i = 0; i < 3; i++) disc(g, 'rgba(245,241,230,.85)', 32 + i * 4, -40 - i * 7, 3 + i, 3 + i, 0, false); }],
    umbrella: ['swing', (g, c, F) => { line(g, [[0, 10], [0, -44]], '#7a5136', 3.5); poly(g, c[0], [[-34, -34], [-28, -66, 0, -68], [28, -66, 34, -34], [22, -42, 11, -34], [0, -43, -11, -34], [-22, -42, -34, -34]], F); poly(g, c[2], [[-11, -35], [-9, -62, 0, -68], [9, -62, 11, -35], [0, -43, -11, -35]], F); disc(g, c[2], 0, -70, 3); }],
    dandelion: ['cast', (g, c, F) => { line(g, [[0, 18], [3, -20, 0, -44]], '#5aa845', 4); glow(g, 0, -50, 22, '#ffffff', 0.7); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; line(g, [[0, -50], [Math.cos(a) * 13, -50 + Math.sin(a) * 13]], '#eee9db', 1.5, 0.8); disc(g, '#eee9db', Math.cos(a) * 13, -50 + Math.sin(a) * 13, 3); } disc(g, '#e3a72f', 0, -50, 4); }],
    saltwing: ['thrust', (g, c, F) => weapon(g, 'spear', 4, c[2], F)],
    auntie: ['swing', (g, c, F) => { line(g, [[0, 8], [0, -16]], '#3b3b3b', 5); blob(g, '#3b4a58', 0, -30, 16, 16, F); disc(g, '#5a5c68', 0, -30, 10); }],
    echo: ['stab', (g, c, F) => { line(g, [[0, 4], [0, -12]], '#5a2b0d', 4); poly(g, '#e3a72f', [[-11, -14], [-9, -34, 0, -34], [9, -34, 11, -14]], F); disc(g, '#7a5136', 0, -12, 3); for (const r of [18, 25]) { g.beginPath(); g.arc(4, -26, r, -0.7, 0.5); g.stroke(); } }],
    harvest: ['swing', (g, c, F) => { line(g, [[0, 16], [0, -28]], '#7a5136', 4); poly(g, '#fff1b0', [[-2, -26], [-4, -54, 24, -52], [34, -46, 34, -34], [20, -50, 7, -40], [4, -34, 5, -26]], F); }],
    monsoon: ['cast', (g, c, F) => weapon(g, 'staff', 5, '#4bb7c6', F)],
    paper: ['swing', (g, c, F) => { const p = [[0, 0]]; for (let i = 0; i <= 6; i++) { const a = -2.5 + i * 0.32; p.push([Math.cos(a) * 36, Math.sin(a) * 36]); } poly(g, '#efe9d6', p, F); for (let i = 1; i < 7; i += 2) line(g, [[0, 0], p[i + 1]], c[1], 2.5, 0); disc(g, c[2], 0, 0, 3.5); }],
    granite: ['swing', (g, c, F) => { line(g, [[0, 14], [0, -34]], '#7a5136', 5); poly(g, '#8d8a80', [[-18, -50], [-10, -56], [17, -53], [20, -38], [12, -32], [-16, -35]], F); line(g, [[-4, -52], [1, -44], [-3, -37]], '#5a5c68', 1.5, 0); box(g, c[1], -4, -55, 9, 24, 1); }],
    daybreak: ['cast', (g, c, F) => { line(g, [[0, 20], [0, -38]], '#eee9db', 4); glow(g, 0, -50, 34, '#e3a72f', 1); starShape(g, 0, -50, 17, '#ff5a36', 10, 0.6); disc(g, '#e3a72f', 0, -50, 9); }],
    rust: ['swing', (g, c, F) => { line(g, [[0, 6], [0, -30]], '#8d8a80', 6); poly(g, '#aab4bc', [[-10, -28], [-13, -46], [-5, -50], [-4, -38], [4, -38], [5, -50], [13, -46], [10, -28]], F); }],
    mildew: ['cast', (g, c, F) => { line(g, [[0, 24], [0, -20], [2, -32, 10, -28]], '#5a4a2a', 4); disc(g, c[2], 11, -26, 5); glow(g, 11, -26, 18, c[2], 0.8); }],
    jill: ['stab', (g, c, F) => { blob(g, '#c7a268', 2, 8, 13, 14, F); line(g, [[0, -3], [0, -26]], '#e3a72f', 4); g.beginPath(); g.arc(0, -33, 7, 0, TAU); g.lineWidth = 3; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; line(g, [[0, -15], [8, -15]], '#e3a72f', 3, 2); }],
    boiler: ['swing', (g, c, F) => { line(g, [[0, 10], [0, -30]], '#5a5c68', 5); disc(g, c[2], 0, -40, 14); disc(g, '#5a5c68', 0, -40, 8); for (let i = 0; i < 4; i++) line(g, [[0, -40], [Math.cos(i * 1.57 + 0.7) * 13, -40 + Math.sin(i * 1.57 + 0.7) * 13]], c[2], 3, 0); disc(g, c[0], 0, -40, 4); }],
    landlord: ['cast', (g, c, F) => { box(g, '#eee9db', -12, -46, 24, 34, 2); box(g, c[2], -15, -49, 30, 6, 3); box(g, c[2], -15, -15, 30, 6, 3); for (let i = 0; i < 4; i++) line(g, [[-7, -38 + i * 5], [7, -38 + i * 5]], INK, 1.3, 0); disc(g, '#b8392b', 5, -20, 4); }],
    widow: ['cast', (g, c, F) => { line(g, [[0, 12], [0, -30]], '#5a5c68', 3.5); for (const k of [-1, 1]) { line(g, [[0, -28], [k * 12, -50]], '#bfc8c8', 2, 1.5); disc(g, c[2], k * 12, -50, 3.5); } line(g, [[-8, -40], [-3, -34], [3, -44], [9, -38]], c[2], 2.5, 0); }],
    compost: ['thrust', (g, c, F) => { line(g, [[0, 24], [0, -30]], '#7a5136', 4); for (const k of [-10, 0, 10]) line(g, [[0, -28], [k, -34], [k, -50]], '#aab4bc', 3, 2); blob(g, c[2], -7, -36, 7, 3.5, F, 0.6); }],
    needle: ['thrust', (g, c, F) => { poly(g, '#dfe7ec', [[-4, 14], [-4, -40], [0, -64], [4, -40], [4, 14]], F); box(g, INK, -1.3, 0, 2.6, 9, 1, false); line(g, [[0, 8], [-20, 14, -14, 30], [-6, 40, -24, 40]], c[0], 2, 0.8); }],
    tide: ['swing', (g, c, F) => { line(g, [[0, 6], [0, -46]], '#5a5c68', 5); line(g, [[-9, -38], [9, -38]], '#5a5c68', 4); line(g, [[-20, -20], [-16, -2, 0, 0], [16, -2, 20, -20]], '#5a5c68', 5); for (const k of [-1, 1]) shape(g, '#5a5c68', [[k * 25, -17], [k * 18, -30], [k * 14, -16]]); g.beginPath(); g.arc(0, -52, 6, 0, TAU); g.stroke(); }],
    hollow: ['cast', (g, c, F) => { line(g, [[0, 20], [0, -40]], '#e3c14a', 4); glow(g, 0, -50, 26, c[2], 0.8); g.beginPath(); g.arc(0, -50, 11, 0, TAU); g.lineWidth = 4; g.strokeStyle = c[1]; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; disc(g, c[2], 0, -63, 4); }],
    magpie: ['swing', (g, c, F) => weapon(g, 'sword', 5, c[2], F)],
    winter: ['cast', (g, c, F) => { line(g, [[0, 20], [0, -38]], '#5d8fb5', 4.5); glow(g, 0, -52, 30, '#cfeaf5', 1); for (const [a, b, h] of [[-9, -40, 15], [9, -40, 15], [0, -42, 27]]) poly(g, '#dff5ff', [[a - 5, b], [a, b - h], [a + 5, b], [a, b + 5]], F); }],
  };
  const LEGEND_EXTRA = {
    saltwing: { back: (g, { T, shY, F }) => { for (const k of [-1, 1]) { g.save(); g.translate(k * 8, shY - 4); g.scale(k, 1); g.rotate(Math.sin(T * 3) * 0.1); poly(g, '#eee9db', [[0, 0], [16, -30, 44, -26], [34, -18], [40, -10], [28, -8], [30, 0], [4, 8]], F); g.restore(); } } },
    echo: { back: (g, { F, r }) => { poly(g, '#cf6d2e', [[-8, -20], [-46 - r.wave, -16, -40 - r.wave, -52], [-30, -38, -10, -32]], F); shape(g, '#ffffff', [[-40 - r.wave, -52], [-43 - r.wave, -37], [-33, -40]]); } },
    paper: { back: (g, { F, r }) => line(g, [[-8, -22], [-40, -6, -36 - r.wave, -40]], '#dd7a2c', 7) },
    widow: { back: (g, { F }) => { for (const k of [-1, 1]) for (let i = 0; i < 2; i++) line(g, [[k * 8, -40 + i * 10], [k * 30, -54 + i * 18], [k * 36, -28 + i * 20]], '#2b2b33', 3, 1.5); } },
    granite: { wide: 1.14, shoulder: 16 }, boiler: { shoulder: 15, wide: 1.08 }, kettle: { wide: 0.94 }, tide: { wide: 1.1 }, winter: { robe: true }, hollow: { robe: true }, monsoon: { robe: true }, harvest: { robe: true }, dandelion: { robe: true }, landlord: { wide: 1.08 },
  };
  function legendDef(key) { return (typeof Sim !== 'undefined' && Sim.CHAR[key]) || { key, side: 'h', rar: 1, col: ['#2a7f86', '#16325f', '#e3a72f'], head: 'hat' }; }
  function legendFit(key) {
    const c = legendDef(key), [body, cape, acc] = c.col, hx = hash(key), prop = PROP[key] || ['swing', (g, col, F) => weapon(g, 'sword', 4, col[2], F)], villain = c.side === 'v';
    return {
      tier: 3 + c.rar, col: acc === '#ffffff' ? body : acc, sex: /auntie|jill|widow|hollow|harvest|saltwing|needle|monsoon/.test(key) ? 'f' : 'm', skin: SKINS[(key.charCodeAt(0) + key.length) % 6], hair: HAIR[hx % 6], hairStyle: hx % 3, bare: c.head !== 'crown',
      body, legs: dk(cape, 0.25), boots: acc, cape, capeSize: 0.8 + c.rar * 0.12, capeTrim: c.rar >= 2 ? acc : null, belt: acc, buckle: body, style: prop[0], mood: villain ? 2 : 1,
      aura: c.rar >= 2 ? (acc === '#ffffff' || acc === '#1a1a1a' || acc === '#111111' ? STAR[2 + c.rar] : acc) : null,
      weapon: (g, F) => { g.scale(1.05, 1.05); prop[1](g, c.col, F); },
      chest: (g, { shY }) => { villain ? shape(g, acc, [[1, shY - 4], [8, shY + 5], [1, shY + 13], [-6, shY + 5]]) : disc(g, acc, 1, shY + 4, 6.5); },
      pauldron: c.rar >= 1 ? (g, x, y, k, F) => blob(g, acc, x, y, 6 + c.rar, 5 + c.rar * 0.6, F) : null,
      hat: (g, { F }) => { g_ = g; (HEADS[c.head] || HEADS.hat)(g, c.col, F); },
      ...LEGEND_EXTRA[key],
    };
  }

  // ---------- creatures: eleven body plans, varied by colour and feature words ----------
  const SHAPES = ['blob', 'beast', 'humanoid', 'bird', 'insect', 'plant', 'machine', 'ghost', 'fish', 'book', 'giant'];
  const ANCHOR = { // crown of the head (x, y, half width), face centre, middle of the back
    blob: { h: [2, -62, 24], f: [10, -40], b: [-12, -40] }, beast: { h: [27, -66, 16], f: [32, -52], b: [-8, -44] }, humanoid: { h: [2, -84, 17], f: [6, -69], b: [-10, -46] },
    bird: { h: [16, -78, 14], f: [21, -66], b: [-8, -46] }, insect: { h: [27, -56, 14], f: [31, -42], b: [-10, -46] }, plant: { h: [6, -84, 22], f: [10, -62], b: [-6, -36] },
    machine: { h: [3, -82, 22], f: [8, -64], b: [-20, -46] }, ghost: { h: [4, -86, 20], f: [9, -66], b: [-12, -52] }, fish: { h: [14, -72, 18], f: [24, -50], b: [-10, -60] },
    book: { h: [0, -78, 28], f: [2, -50], b: [-14, -50] }, giant: { h: [6, -92, 17], f: [11, -78], b: [-18, -56] },
  };
  function eye(g, x, y, r, iris, F, angry = true) {
    disc(g, '#fff8e0', x, y, r, r * 1.1); disc(g, iris, x + r * 0.25, y + r * 0.1, r * 0.55, r * 0.62, 0, false); disc(g, INK, x + r * 0.3, y + r * 0.12, r * 0.28, r * 0.34, 0, false); disc(g, '#fff', x, y - r * 0.3, r * 0.2, r * 0.2, 0, false);
    if (angry) line(g, [[x - r * 1.2, y - r * 1.35], [x + r * 1.1, y - r * 0.55]], INK, Math.max(2, r * 0.4), 0);
  }
  const fangs = (g, x, y, w, n, h) => { for (let i = 0; i < n; i++) { const a = x + i * w / n; shape(g, '#fff8e0', [[a, y], [a + w / n / 2, y + h], [a + w / n, y]]); } };
  function mouth(g, x, y, w, open) { shape(g, '#3a0d18', [[x - w / 2, y], [x, y - 2, x + w / 2, y - 3], [x + w * 0.25, y + 5 + open * 12, x, y + 5 + open * 10], [x - w * 0.3, y + 6 + open * 8, x - w / 2, y]]); fangs(g, x - w / 2 + 2, y - 0.5, w - 4, 4, 4); }
  const BODY = {
    blob(g, c, a, E) {
      const s = Math.sin(E.t * 3) * 3 * E.live, F = E.F;
      poly(g, c, [[-36 - s, 0], [-40 - s, -34 + s, -16, -52 + s], [-4, -70 + s, 6, -63 + s], [4, -56 + s], [34 + s, -52 + s, 36 + s, -22], [42 + s, 0, 28, 0], [20, 6, 10, 0], [-10, 5, -18, 0]], F);
      for (const [x, y, r] of [[-22, -22, 6], [-12, -38, 3.5], [24, -12, 4]]) disc(g, lt(c, 0.4), x, y, r, r, 0, false);
      eye(g, 2, -40, 7, a, F); eye(g, 22, -39, 6, a, F); mouth(g, 14, -25, 22, E.atk);
    },
    beast(g, c, a, E) {
      const F = E.F, s = Math.sin(E.t * 2.5) * 2 * E.live, w = E.walk * Math.sin(E.t * 10) * 10;
      line(g, [[-26, -34], [-50, -40, -44 + s, -66 + s]], c, 7); poly(g, a, [[-44 + s, -76 + s], [-37 + s, -66 + s], [-45 + s, -60 + s], [-52 + s, -67 + s]], F);
      for (const [x, k] of [[-16, -1], [20, 1]]) line(g, [[x, -28], [x - 4 - w * k, -3], [x + 3 - w * k, -2]], dk(c, 0.3), 9);
      blob(g, c, -4, -35 + s * 0.3, 32, 21, F, -0.08);
      poly(g, lt(c, 0.3), [[-18, -20], [0, -14, 20, -26], [4, -26]], F);
      for (const [x, k] of [[-24, 1], [13, -1]]) { line(g, [[x, -30], [x + w * k - 2, -14], [x + w * k + 1, -3]], c, 10); poly(g, dk(c, 0.15), [[x + w * k - 5, -5], [x + w * k + 9, -5], [x + w * k + 11, 1], [x + w * k - 5, 1]], F); }
      for (const [x, k] of [[16, 0], [33, 1]]) { poly(g, c, [[x, -60], [x + k * 4 - 2, -80], [x + 12, -62]], F); shape(g, a, [[x + 3, -62], [x + 2 + k * 3, -73], [x + 8, -63]], false); }
      blob(g, c, 27, -51 + s, 19, 17, F);
      poly(g, lt(c, 0.3), [[30, -50 + s], [52, -52 + s, 52, -43 + s], [50, -36 + s], [34, -34 + s]], F); disc(g, INK, 50, -49 + s, 4, 3.5);
      mouth(g, 40, -39 + s, 20, E.atk); eye(g, 27, -56 + s, 5, a, F); eye(g, 40, -56 + s, 4, a, F);
    },
    humanoid() {},
    bird(g, c, a, E) {
      const F = E.F, fl = Math.sin(E.t * 4) * E.live, lift = -6 - fl * 4;
      for (const x of [-6, 10]) { line(g, [[x, -22], [x + 2, -3]], '#e39a2a', 4); line(g, [[x - 5, 0], [x + 2, -3], [x + 10, 0]], '#e39a2a', 3, 2); }
      g.save(); g.translate(0, lift + 6);
      poly(g, dk(c, 0.2), [[-18, -36], [-52, -38, -50, -20], [-38, -24], [-40, -12], [-18, -22]], F);
      blob(g, c, -2, -40, 26, 23, F, -0.4);
      poly(g, lt(c, 0.4), [[6, -52], [24, -34, 4, -20], [-6, -34, 6, -52]], F);
      blob(g, c, 16, -65, 16, 15, F);
      poly(g, c, [[7, -76], [2, -92], [13, -80], [16, -95], [22, -78]], F);
      poly(g, '#f3b51b', [[26, -70], [50, -66, 52, -58 - E.atk * 6], [40, -62], [27, -60]], F);
      poly(g, '#d98a12', [[27, -59], [44, -56 + E.atk * 9], [28, -52]], F);
      eye(g, 20, -68, 5.5, a, F);
      g.save(); g.translate(-6, -46); g.rotate(fl * 0.35 - E.atk * 1.1); poly(g, mix(c, a, 0.35), [[6, -6], [-24, -16, -40, 6], [-28, 6], [-31, 17], [-18, 12], [-16, 22], [6, 12]], F); line(g, [[-2, 2], [-24, 6]], dk(c, 0.35), 2, 0); g.restore(); g.restore();
    },
    insect(g, c, a, E) {
      const F = E.F, w = Math.sin(E.t * (E.walk ? 14 : 2)) * 5 * E.live;
      for (const [x, k] of [[-14, 1], [2, -1], [16, 1]]) { line(g, [[x, -24], [x - 14, -34 + w * k], [x - 20 - w * k, 0]], dk(c, 0.35), 4.5); }
      blob(g, a, -22, -38, 23, 20, F, -0.35);
      for (const k of [0, 1]) line(g, [[-36 + k * 13, -54 + k * 1], [-26 + k * 13, -30, -34 + k * 13, -19]], dk(a, 0.35), 4, 0);
      shape(g, dk(c, 0.3), [[-42, -30], [-56, -22], [-40, -40]]);
      blob(g, c, 6, -34, 18, 16, F);
      for (const [x, k] of [[-6, -1], [10, 1], [22, -1]]) line(g, [[x, -26], [x + 12, -34 - w * k], [x + 20 + w * k, 0]], c, 5);
      blob(g, c, 27, -42, 17, 15, F);
      for (const k of [0, 1]) { line(g, [[24 + k * 8, -54], [28 + k * 14, -74, 40 + k * 14, -72 + w]], dk(c, 0.3), 2.5, 2); disc(g, a, 40 + k * 14, -72 + w, 3.5); }
      eye(g, 29, -45, 7, a, F, false); eye(g, 42, -43, 5, a, F, false);
      for (const k of [-1, 1]) line(g, [[38, -32], [50 - E.atk * 6 * k, -30 + k * 7, 45, -23 + k * (6 - E.atk * 6)]], '#eee9db', 3.5, 2);
    },
    plant(g, c, a, E) {
      const F = E.F, s = Math.sin(E.t * 1.8) * 4 * E.live;
      for (const [x, k] of [[-20, -1], [16, 1], [-2, -1]]) line(g, [[x * 0.3, -14], [x + k * 8, -16, x + k * 16, 1]], '#5e3d2b', 6);
      line(g, [[0, -8], [-18 + s, -30, 4 + s, -56]], '#4f8a35', 9);
      for (const k of [-1, 1]) poly(g, '#64894b', [[-4, -26], [k * 26, -48 - k * 4, k * 44, -28 + s * k], [k * 22, -18, -4, -26]], F);
      g.save(); g.translate(s + E.atk * 10, E.atk * 6);
      for (let i = 0; i < 9; i++) { const an = i * TAU / 9 + 0.2; blob(g, i % 2 ? c : lt(c, 0.18), 6 + Math.cos(an) * 25, -61 + Math.sin(an) * 23, 13, 10, F, an); }
      blob(g, a, 6, -61, 24, 22, F);
      eye(g, 0, -68, 6, c, F); eye(g, 18, -68, 5, c, F); mouth(g, 9, -55, 28, E.atk); g.restore();
    },
    machine(g, c, a, E) {
      const F = E.F, w = E.walk * Math.sin(E.t * 10) * 7, jud = Math.sin(E.t * 12) * 0.6 * E.live;
      for (const k of [-1, 1]) { line(g, [[k * 12, -26], [k * 20 + w * k, -14], [k * 18 + w * k, -3]], '#5a5c68', 7); box(g, dk(c, 0.3), k * 18 + w * k - 10, -6, 22, 8, 3); disc(g, a, k * 20 + w * k, -14, 4); }
      g.save(); g.translate(0, jud);
      line(g, [[-24, -54], [-40, -46], [-38, -30]], '#5a5c68', 7); disc(g, a, -40, -46, 5);
      solid(g, c, () => { g.beginPath(); g.roundRect(-27, -74, 56, 50, 12); }, 1, -49, 28, 25, F);
      for (const [x, y] of [[-21, -68], [23, -68], [-21, -30], [23, -30]]) disc(g, a, x, y, 2.5);
      box(g, '#22313c', -11, -68, 38, 20, 8); for (const x of [0, 17]) { glow(g, x, -58, 12, a, 0.9); disc(g, a, x, -58, 5, 5, 0, false); disc(g, '#fff', x - 1.5, -59.5, 1.6, 1.6, 0, false); }
      for (let i = 0; i < 5; i++) line(g, [[-6 + i * 7, -40], [-6 + i * 7, -31]], INK, 2.5, 0);
      disc(g, a, -17, -42, 7); line(g, [[-17, -42], [-17 + Math.cos(E.t * 2) * 6, -42 + Math.sin(E.t * 2) * 6]], INK, 2, 0);
      box(g, dk(c, 0.2), -12, -82, 26, 9, 3); line(g, [[1, -82], [1, -94]], '#5a5c68', 3, 2); disc(g, '#c2452f', 1, -96, 4);
      const ex = 38 + E.atk * 20; line(g, [[28, -52], [44, -40 - E.atk * 14], [ex, -44]], '#5a5c68', 7); for (const k of [-1, 1]) line(g, [[ex, -44 + k * 3], [ex + 9, -44 + k * 10], [ex + 16, -44 + k * 4 * (1 - E.atk)]], a, 4);
      g.restore();
    },
    ghost(g, c, a, E) {
      const F = E.F, s = Math.sin(E.t * 2.4) * E.live, y = s * 3;
      g.save(); g.globalAlpha *= 0.94; glow(g, 4, -55, 54, c, 0.45);
      poly(g, c, [[-22, -62 + y], [-22, -90 + y, 6, -88 + y], [32, -86 + y, 30, -58 + y], [28, -34, 36, -16 + y], [22, -22], [18, -6 - s * 4], [6, -18], [-6, -4 + s * 3], [-10, -20], [-32 - s * 4, -10], [-24, -30, -22, -62 + y]], F);
      for (const k of [-1, 1]) poly(g, lt(c, 0.2), [[k * 14 + 4, -48 + y], [k * 30 + 8, -52 + y - E.atk * 16, k * 34 + 10 + E.atk * 12, -34 + y - E.atk * 14], [k * 22 + 6, -38 + y]], F);
      for (const [x, r] of [[2, 5.5], [19, 4.5]]) { disc(g, INK, x, -67 + y, r, r * 1.3); glow(g, x + 1, -66 + y, r * 2.4, a, 0.9); disc(g, a, x + 1, -66 + y, r * 0.5, r * 0.5, 0, false); }
      disc(g, INK, 12, -52 + y + E.atk * 2, 4.5 + E.atk * 2, 5 + E.atk * 7); g.restore();
    },
    fish(g, c, a, E) {
      const F = E.F, s = Math.sin(E.t * 3) * E.live, y = s * 3 - 4;
      g.save(); g.translate(0, y);
      poly(g, a, [[-28, -48], [-52, -70 - s * 6], [-44, -48], [-52, -26 + s * 6], [-28, -42]], F);
      poly(g, a, [[-14, -62], [-6, -86, 16, -74], [16, -64]], F);
      poly(g, dk(a, 0.15), [[-6, -28], [-16, -8, 8, -16], [10, -28]], F);
      poly(g, c, [[-34, -45], [-20, -72, 12, -70], [44, -66, 46, -46 - E.atk * 4], [30, -46], [44, -36 + E.atk * 8], [32, -20, 4, -22], [-22, -26, -34, -45]], F);
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-20 + (i % 3) * 9 + (i > 2 ? 4 : 0), -50 + (i > 2 ? 10 : 0), 6, -1, 1); g.strokeStyle = dk(c, 0.3); g.lineWidth = 2; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; }
      shape(g, '#3a0d18', [[46, -46 - E.atk * 4], [26, -44], [44, -36 + E.atk * 8]]); fangs(g, 28, -45, 16, 4, 5);
      eye(g, 24, -56, 8, a, F); line(g, [[-2, -58], [6, -46, -2, -32]], dk(c, 0.35), 2.5, 0);
      g.restore(); for (let i = 0; i < 3; i++) { const k = (E.t * 0.5 + i / 3) % 1; g.beginPath(); g.arc(44 + i * 4, -60 - k * 28, 2.5 + i, 0, TAU); g.lineWidth = 1.5; g.stroke(); g.lineWidth = 3; }
    },
    book(g, c, a, E) {
      const F = E.F, s = Math.sin(E.t * 2.6) * E.live, o = 6 + E.atk * 16 + s * 3, y = s * 3;
      g.save(); g.translate(0, y);
      for (const k of [-1, 1]) {
        poly(g, c, [[0, -18], [k * 24, -26 - o, k * 46, -28 - o], [k * 46, -80 - o * 0.3], [k * 24, -78, 0, -68]], F);
        poly(g, '#efe9d6', [[0, -23], [k * 22, -30 - o, k * 41, -33 - o], [k * 41, -73 - o * 0.3], [k * 22, -72, 0, -63]], F);
        for (let i = 0; i < 3; i++) line(g, [[k * 10, -64 + i * 8], [k * 34, -68 + i * 8 - o * 0.4]], '#a99c82', 1.8, 0);
      }
      line(g, [[0, -16], [0, -68]], a, 5);
      shape(g, '#3a0d18', [[-30, -42 - o * 0.4], [0, -30, 30, -42 - o * 0.4], [0, -8 + E.atk * 8, -30, -42 - o * 0.4]]);
      fangs(g, -26, -39 - o * 0.3, 52, 7, 7); shape(g, '#e5484f', [[-6, -30], [-2, -6 + s * 3, 12, -10], [8, -28]]);
      eye(g, -16, -58, 8, a, F); eye(g, 16, -58, 8, a, F);
      poly(g, a, [[7, -20], [17, -22], [19 + s * 3, 2], [13 + s * 3, -3], [8 + s * 3, 3]], F); g.restore();
    },
    giant(g, c, a, E) {
      const F = E.F, w = E.walk * Math.sin(E.t * 7) * 7, br = Math.sin(E.t * 1.7) * 2 * E.live, sw = E.atk;
      line(g, [[-24, -58], [-40, -36], [-38, -14]], dk(c, 0.2), 15); blob(g, dk(c, 0.2), -38, -13, 12, 12, F);
      for (const k of [-1, 1]) { line(g, [[k * 11, -30], [k * 17 + w * k, -6]], k < 0 ? dk(c, 0.2) : c, 17); box(g, dk(c, 0.35), k * 17 + w * k - 12, -8, 27, 10, 4); }
      poly(g, c, [[-32, -70 - br], [-4, -82 - br, 30, -68 - br], [22, -30], [0, -24, -18, -30]], F);
      poly(g, a, [[-19, -36], [23, -36], [27, -24], [-22, -24]], F); line(g, [[-24, -66], [18, -34]], dk(a, 0.3), 6, 1.5);
      blob(g, c, 6, -76 - br, 17, 17, F);
      poly(g, dk(c, 0.15), [[-10, -84 - br], [8, -90 - br, 26, -83 - br], [22, -78 - br], [-8, -79 - br]], F);
      eye(g, 7, -76 - br, 4.5, a, F); eye(g, 19, -76 - br, 4, a, F); mouth(g, 13, -68 - br, 16, sw * 0.6);
      for (const k of [-1, 1]) blob(g, mix(c, a, 0.4), k * 27 - 1, -67 - br, 12, 11, F);
      const hx = lerp(34, 52, sw), hy = lerp(-20, -40, sw); line(g, [[26, -64 - br], [42, -46], [hx, hy]], c, 15); blob(g, c, hx, hy, 14, 13, F);
      for (const k of [-4, 4]) line(g, [[hx + 6, hy + k], [hx + 13, hy + k + 1]], INK, 2, 0);
    },
  };
  // feature words add parts; those listed in BEHIND are drawn before the body
  const BEHIND = ['wings', 'shell', 'spikes', 'flames', 'gear', 'vines'];
  const FEATURE = {
    wings(g, A, c, a, E) { const [x, y] = A.b, fl = Math.sin(E.t * 5) * 0.14 * E.live; for (const k of [-1, 1]) { g.save(); g.translate(x + k * 6, y - 6); g.scale(k, 1); g.rotate(fl - 0.15); poly(g, lt(a, 0.15), [[0, 0], [16, -36, 50, -38], [40, -24], [48, -14], [32, -12], [36, 0], [20, -2], [22, 10], [2, 8]], E.F); line(g, [[2, 2], [38, -28]], dk(a, 0.3), 2, 0); g.restore(); } },
    shell(g, A, c, a, E) { const [x, y] = A.b; blob(g, a, x - 10, y - 2, 27, 27, E.F); for (let r = 19; r > 4; r -= 7) { g.beginPath(); g.arc(x - 10, y - 2, r, 2, 6); g.strokeStyle = dk(a, 0.35); g.stroke(); g.strokeStyle = INK; } },
    spikes(g, A, c, a, E) { const [x, y] = A.b; for (let i = 0; i < 7; i++) { const an = Math.PI * (0.62 + i * 0.15); poly(g, a, [[x + Math.cos(an - 0.14) * 24, y + Math.sin(an - 0.14) * 24], [x + Math.cos(an) * (43 + (i % 2) * 7), y + Math.sin(an) * (43 + (i % 2) * 7)], [x + Math.cos(an + 0.14) * 24, y + Math.sin(an + 0.14) * 24]], E.F); } },
    flames(g, A, c, a, E) { const [x, y] = A.b; glow(g, x, y, 46, '#dd7a2c', 0.8); for (let i = 0; i < 6; i++) { const an = Math.PI * (0.75 + i * 0.26); flame(g, x + Math.cos(an) * 28, y - 4 + Math.sin(an) * 30 + Math.sin(E.t * 9 + i * 2) * 3 * E.live, 8 + (i % 2) * 3); } },
    gear(g, A, c, a, E) { const [x, y] = A.b; cog(g, x - 12, y - 16, 19, '#d9a12a', E.t * 0.8, E.F); cog(g, x - 26, y + 8, 11, a, -E.t * 1.4, E.F); },
    vines(g, A, c, a, E) { const [x, y] = A.b; for (let i = 0; i < 3; i++) { const s = Math.sin(E.t * 2 + i * 2) * 6 * E.live, tx = x - 36 + i * 9 + s, ty = y - 30 + i * 22; line(g, [[x, y + 14], [x - 42 + i * 4, y + 20 - i * 10, tx, ty]], '#4f8a35', 5); blob(g, '#8fca52', tx, ty, 8, 4.5, E.F, -0.7 + i); } },
    horns(g, A, c, a, E) { const [x, y, w] = A.h; for (const k of [-1, 1]) poly(g, '#f1e3c2', [[x + k * w * 0.35, y + 4], [x + k * (w + 14), y + 2, x + k * (w + 7), y - 24], [x + k * w * 0.85, y - 6, x + k * w * 0.2, y - 3]], E.F); },
    crown(g, A, c, a, E) { const [x, y] = A.h; poly(g, '#d8952a', [[x - 14, y + 4], [x - 18, y - 17], [x - 7, y - 7], [x, y - 22], [x + 7, y - 7], [x + 18, y - 17], [x + 14, y + 4]], E.F); disc(g, '#b8392b', x, y - 4, 3.5); },
    hood(g, A, c, a, E) { const [x, y, w] = A.h, q = w * 1.15; poly(g, dk(a, 0.15), [[x - q, y + 30], [x - q - 14, y + 4, x - q + 4, y - 6], [x - 4, y - 18, x + q - 2, y - 2], [x + q + 8, y + 9, x + q - 3, y + 18], [x + 6, y + 6, x - q * 0.4, y + 9], [x - q * 0.7, y + 16, x - q * 0.55, y + 28]], E.F); },
    mask(g, A, c, a, E) { const [x, y] = A.f; poly(g, '#eee9db', [[x - 15, y - 11], [x, y - 17, x + 17, y - 11], [x + 18, y + 8, x + 2, y + 17], [x - 14, y + 8, x - 15, y - 11]], E.F); for (const k of [-6, 9]) shape(g, INK, [[x + k - 5, y - 5], [x + k, y - 1, x + k + 5, y - 5], [x + k, y + 3, x + k - 5, y - 5]], false); line(g, [[x + 1, y - 15], [x + 1, y - 7]], a, 3, 0); line(g, [[x - 4, y + 9], [x + 2, y + 6, x + 8, y + 9]], INK, 2, 0); },
    teeth(g, A, c, a, E) { const [x, y] = A.f; for (const k of [-1, 1]) shape(g, '#fff8e0', [[x + k * 9 - 4, y + 10], [x + k * 13, y + 27 + E.atk * 5], [x + k * 9 + 4, y + 10]]); },
    eye(g, A, c, a, E) { const [x, y] = A.f; eye(g, x, y - 13, 10, a, E.F, false); },
    ice(g, A, c, a, E) { const [x, y, w] = A.h, [bx, by] = A.b; for (const [u, v, h, r] of [[x - w * 0.6, y + 3, 17, -0.4], [x + 2, y, 25, 0.05], [x + w * 0.6, y + 4, 15, 0.45], [bx - 14, by - 6, 24, -0.9], [bx - 18, by + 10, 16, -1.35]]) { g.save(); g.translate(u, v); g.rotate(r); poly(g, '#d3f2ff', [[-6, 2], [0, -h], [6, 2], [0, 7]], E.F); line(g, [[0, -h + 4], [0, 3]], '#ffffff', 1.5, 0); g.restore(); } },
    lantern(g, A, c, a, E) { const [x, y] = A.h, s = Math.sin(E.t * 2.2) * 3 * E.live, lx = x + 30 + s; line(g, [[x - 2, y + 4], [x + 14, y - 26, lx, y - 6]], '#5a5c68', 3, 2); glow(g, lx, y + 4, 27, '#e3a72f', 0.95); box(g, '#fff4b8', lx - 7, y - 4, 14, 16, 5); box(g, '#5a5c68', lx - 8, y - 8, 16, 5, 2); box(g, '#5a5c68', lx - 5, y + 11, 10, 4, 1); },
    bell(g, A, c, a, E) { const [x, y] = A.f, s = Math.sin(E.t * 3) * 0.18 * E.live; g.save(); g.translate(x - 4, y + 17); g.rotate(s); poly(g, '#e3b72a', [[-6, 0], [6, 0], [8, 12], [12, 19], [-12, 19], [-8, 12]], E.F); disc(g, '#8a6a12', 0, 22, 3.5); g.restore(); },
    chains(g, A, c, a, E) { const [bx, by] = A.b; for (const [x0, y0, x1, y1] of [[bx - 12, by - 8, bx + 40, by + 24], [bx + 34, by - 8, bx - 24, by + 28]]) for (let i = 0; i <= 7; i++) { const k = i / 7, x = lerp(x0, x1, k), y = lerp(y0, y1, k) + Math.sin(k * Math.PI) * 8; g.beginPath(); g.ellipse(x, y, i % 2 ? 5.5 : 3, 3.5, Math.atan2(y1 - y0, x1 - x0), 0, TAU); g.lineWidth = 4.5; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#aab4bc'; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; } },
    cap(g, A, c, a, E) { const [x, y] = A.h; poly(g, dk(a, 0.15), [[x - 16, y + 3], [x - 18, y - 15, x + 2, y - 14], [x + 19, y - 13, x + 18, y + 2], [x + 29, y + 4], [x + 2, y], [x - 11, y + 2]], E.F); line(g, [[x - 15, y - 1], [x + 17, y - 1]], '#e3a72f', 3, 1); },
    torch(g, A, c, a, E) { const [x, y] = A.f; line(g, [[x + 24, y + 30], [x + 30, y + 2]], '#7a5136', 5, 2); glow(g, x + 31, y - 10, 24, '#ffb03a', 0.9); flame(g, x + 31, y - 8 + Math.sin(E.t * 8) * E.live, 8); },
    halo(g, A, c, a, E) { const [x, y] = A.h; g.beginPath(); g.ellipse(x - 2, y - 14, 20, 5, -0.18, 0.5, TAU); g.lineWidth = 3; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; },
    scarf(g, A, c, a, E) { const [x, y] = A.f, s = Math.sin(E.t * 3) * 3 * E.live; poly(g, a, [[x - 6, y + 16], [x - 40, y + 14 + s, x - 44, y + 30 + s], [x - 30, y + 24], [x - 6, y + 25]], E.F); poly(g, a, [[x - 18, y + 14], [x, y + 21, x + 14, y + 13], [x + 13, y + 23], [x, y + 30, x - 18, y + 23]], E.F); },
    stem(g, A, c, a, E) { const [x, y] = A.h; line(g, [[x, y + 3], [x + 2, y - 10, x + 9, y - 13]], '#5e3d2b', 5, 2); blob(g, '#64894b', x - 9, y - 7, 11, 5, E.F, 0.4); },
    carrot(g, A, c, a, E) { const [x, y] = A.f; shape(g, '#cf6d2e', [[x + 6, y + 3], [x + 30, y + 8], [x + 6, y + 13]]); },
    flowers(g, A, c, a, E) { const [x, y, w] = A.h; for (const [u, v] of [[-w * 0.7, 4], [0, -5], [w * 0.7, 3]]) { for (let i = 0; i < 5; i++) disc(g, a, x + u + Math.cos(i * 1.26) * 6, y + v + Math.sin(i * 1.26) * 6, 4.5); disc(g, '#e3a72f', x + u, y + v, 3.5); } },
    glasses(g, A, c, a, E) { const [x, y] = A.f; for (const k of [-4, 12]) { g.beginPath(); g.arc(x + k, y - 3, 7.5, 0, TAU); g.lineWidth = 1.8; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; } line(g, [[x + 3, y - 4], [x + 5, y - 4]], '#e3a72f', 2, 1); },
    smoke(g, A, c, a, E) { const [x, y] = A.b; for (let i = 0; i < 4; i++) { const k = (E.t * 0.3 + i / 4) % 1; g.save(); g.globalAlpha *= (1 - k) * 0.8; disc(g, '#e9e4da', x - 14 - k * 18, y - 20 - k * 55, 5 + k * 10, 5 + k * 10, 0, false); g.restore(); } },
  };
  const ALIAS = { icicle: 'ice', frost: 'ice', frozen: 'ice', crystal: 'ice', crystals: 'ice', veil: 'hood', shawl: 'hood', crust: 'shell', plate: 'shell', shield: 'shell', spine: 'spikes', spines: 'spikes', sting: 'spikes', mane: 'spikes', sparking: 'flames', lit: 'lantern', clock: 'gear', brass: 'gear', halos: 'halo', cork: 'stem', blossoms: 'flowers', cup: 'flowers', flowerpot: 'flowers', spectacles: 'glasses', lens: 'glasses', ribbons: 'scarf', ribbon: 'scarf', sash: 'scarf' };
  function cog(g, x, y, r, col, a, F) { const p = [], n = 9; for (let i = 0; i < n * 4; i++) { const an = a + i * TAU / (n * 4), q = i % 4 < 2 ? r : r * 0.76; p.push([x + Math.cos(an) * q, y + Math.sin(an) * q]); } poly(g, col, p, F); disc(g, dk(col, 0.35), x, y, r * 0.3); }
  const FALLBACK_COLS = [['#6f8f5a', '#e3a72f'], ['#a4552a', '#ffb36b'], ['#3d7f94', '#8ff0ff'], ['#7b4a78', '#e3a72f'], ['#c4472c', '#eee9db'], ['#8d8a80', '#c2452f']];
  function enemyDef(id) {
    const D = globalThis.TowerData, B = D?.BOSSES;
    return D?.ENEMIES?.[id] || (Array.isArray(B) ? B.find(b => b.id === id) : B?.[id]) || (Array.isArray(B) ? null : Object.values(B || {}).find(b => b.id === id)) || null;
  }
  function paintEnemy(g, id, x, y, size, pose = {}) {
    const def = typeof id === 'object' ? id : enemyDef(id), h = hash(typeof id === 'object' ? id.name : id), L = def?.look || (def?.shape ? def : {});
    const shape_ = SHAPES.includes(L.shape) ? L.shape : SHAPES[h % 11], fc = FALLBACK_COLS[h % FALLBACK_COLS.length], raw = L.color || fc[0], c = parseInt(raw.slice(1, 3), 16) + parseInt(raw.slice(3, 5), 16) + parseInt(raw.slice(5), 16) < 170 ? mix(raw, '#8a9bd6', 0.3) : raw, a = L.accent || fc[1];
    const words = (Array.isArray(L.feature) ? L.feature.join(' ') : String(L.feature || '')).toLowerCase().split(/[^a-z]+/);
    const feats = [...new Set(words.map(w => ALIAS[w] || (FEATURE[w] ? w : FEATURE[w + 's'] ? w + 's' : FEATURE[w.replace(/s$/, '')] ? w.replace(/s$/, '') : null)).filter(Boolean))];
    const st = pose.state === 'dead' ? 'down' : pose.state || 'idle', k = st === 'attack' ? clamp((pose.t || 0) / 0.6) : 0, atk = k ? Math.sin(clamp((k - 0.2) / 0.6) * Math.PI) : 0;
    const boss = !!(def && (def.boss || globalThis.TowerData?.BOSSES?.[id]));
    if (shape_ === 'humanoid') return humanoidFoe(g, c, a, feats, words, h, x, y, size, pose, boss);
    const E = { t: amb(pose.t) + (h % 97) / 17, F: pose.face < 0 ? -1 : 1, atk, walk: st === 'walk' ? 1 : 0, live: still() && st === 'idle' ? 0 : 1 };
    const A = ANCHOR[shape_];
    start(g, x, y, size / 100); g.scale(E.F, 1);
    shadow(g, 0, 0, st === 'down' ? 44 : 34);
    if (st === 'down') { g.scale(1.08, 0.55); g.globalAlpha *= 0.6; }
    if (boss) glow(g, 0, -50, 66, a, 0.6);
    g.translate(atk * 17 + (pose.hurt && !still() ? Math.sin((pose.t || 0) * 60) * 3 : 0), E.walk ? -Math.abs(Math.sin(E.t * 9)) * 3 : 0);
    g.rotate(atk * 0.12);
    if (st === 'cast') glow(g, 0, -50, 60, a, 0.9);
    for (const f of feats) if (BEHIND.includes(f)) FEATURE[f](g, A, c, a, E);
    BODY[shape_](g, c, a, E);
    for (const f of feats) if (!BEHIND.includes(f)) FEATURE[f](g, A, c, a, E);
    if (st === 'cast') for (let i = 0; i < 5; i++) { const an = E.t * 4 + i * TAU / 5; spark(g, Math.cos(an) * 46, -52 + Math.sin(an) * 40, 5, lt(a, 0.3)); }
    g.restore();
  }
  // what a humanoid creature carries, picked by the first matching word in its description
  const HELD = {
    bow: ['bow', (g, a, F) => weapon(g, 'bow', 3, a, F)], bell: ['swing', (g, a, F) => { line(g, [[0, 4], [0, -18]], '#7a5136', 4); poly(g, '#e3b72a', [[-7, -36], [7, -36], [10, -24], [16, -15], [-16, -15], [-10, -24]], F); disc(g, '#8a6a12', 0, -12, 4); }],
    shears: ['stab', (g, a, F) => { for (const k of [-1, 1]) { poly(g, '#dfe7ec', [[k * 2, -8], [k * 14, -40], [-k * 3, -14]], F); g.beginPath(); g.arc(k * 7, 5, 5.5, 0, TAU); g.lineWidth = 3; g.strokeStyle = a; g.stroke(); g.strokeStyle = INK; } disc(g, INK, 0, -9, 2); }],
    oil: ['swing', (g, a, F) => { box(g, a, -11, -20, 22, 20, 4); line(g, [[9, -16], [27, -34]], '#5a5c68', 4); line(g, [[-10, -18], [-18, -30, -4, -20]], '#5a5c68', 3); }],
    abacus: ['swing', (g, a, F) => { box(g, '#7a5136', -14, -38, 28, 34, 3); box(g, '#eee9db', -10, -34, 20, 26, 1); for (let i = 0; i < 3; i++) { line(g, [[-10, -29 + i * 8], [10, -29 + i * 8]], INK, 1.5, 0); for (let k = 0; k < 3; k++) disc(g, a, -6 + k * 5 + (i % 2) * 3, -29 + i * 8, 2.6); } }],
    trays: ['swing', (g, a, F) => { for (let i = 0; i < 4; i++) { box(g, '#efe9d6', -15 + (i % 2) * 4, -20 - i * 11, 26, 6, 1); box(g, a, -18, -14 - i * 11, 34, 6, 2); } }],
    suitcase: ['swing', (g, a, F) => { box(g, '#7a5136', -17, -2, 34, 26, 5); line(g, [[-7, -2], [-7, -10], [7, -10], [7, -2]], '#5a5c68', 3); box(g, a, -13, 6, 10, 8, 1); }],
    blowpipe: ['thrust', (g, a, F) => { line(g, [[0, 14], [0, -42]], '#bfc8c8', 6); glow(g, 0, -52, 22, '#ffb86b', 1); disc(g, a, 0, -52, 11); disc(g, '#fff1c9', -3, -55, 3.5, 3.5, 0, false); }],
    mirror: ['bow', (g, a, F) => { weapon(g, 'bow', 3, a, F); disc(g, '#dff5ff', 9, 0, 9, 14); line(g, [[5, -6], [12, 4]], '#ffffff', 2, 0); }],
    torch: ['cast', (g, a, F) => { line(g, [[0, 16], [0, -34]], '#7a5136', 5); glow(g, 0, -46, 26, '#ffb03a', 1); flame(g, 0, -44, 9); }],
  };
  function humanoidFoe(g, c, a, feats, words, h, x, y, size, pose, boss) { // the shared rig in the creature's colours; features hang on the same anchors
    const A = ANCHOR.humanoid, E = () => ({ t: amb(pose.t), F: pose.face < 0 ? -1 : 1, atk: 0, live: still() ? 0 : 1 });
    feats = feats.filter(f => f !== 'torch'); const held = words.map(w => HELD[w]).find(Boolean), arm = ['sword', 'spear', 'staff', 'dagger'][h % 4], acc = dk(a, 0.3);
    figure(g, {
      tier: boss ? 6 : 3 + (h % 2), col: a, skin: mix(c, '#e8e0d0', 0.35), hair: dk(c, 0.5), bare: true, sex: 'm', body: c, legs: dk(c, 0.4), boots: dk(a, 0.4), belt: a, mood: 2,
      cape: boss || h % 3 === 0 ? dk(a, 0.25) : null, capeSize: boss ? 1.2 : 1, capeTrim: boss ? a : null, robe: /coat|cloak|veil|thousand/.test(words.join(' ')) || (!boss && h % 7 === 0), aura: boss ? a : null,
      wide: [0.92, 1, 1.12][h % 3], shoulder: boss ? 15 : 12,
      style: held ? held[0] : ['swing', 'thrust', 'cast', 'stab'][h % 4], weapon: (g2, F) => held ? held[1](g2, a, F) : weapon(g2, arm, boss ? 6 : 3, a, F),
      pauldron: boss || h % 2 ? (g2, px, py, k, F) => blob(g2, a, px, py, boss ? 9 : 7, boss ? 8 : 6, F) : null,
      back: g2 => { for (const f of feats) if (BEHIND.includes(f)) FEATURE[f](g2, A, c, a, E()); },
      hat: (g2, { F }) => {
        g2.save(); g2.translate(-1, 70);
        const kind = (h >> 3) % 4;
        if (!boss && !feats.some(f => /cap|hood|crown|horns|flowers|mask/.test(f))) {
          if (kind === 0) poly(g2, acc, [[-17, -76], [-18, -96, 2, -95], [20, -94, 20, -81], [31, -79], [4, -82], [-12, -79]], F);
          else if (kind === 1) for (let i = 0; i < 3; i++) poly(g2, acc, [[-13 + i * 10, -86], [-12 + i * 11, -103 + Math.abs(i - 1) * 5], [-3 + i * 10, -87]], F);
          else if (kind === 2) { box(g2, acc, -11, -107, 25, 20, 5); blob(g2, acc, 2, -87, 22, 5, F); }
        }
        disc(g2, 'rgba(42,34,51,.35)', 6, -72, 13, 7, 0, false); for (const [u, r] of [[3, 3], [13, 2.6]]) { disc(g2, a, u, -71, r, r + 0.5, 0, false); disc(g2, '#fff', u - 0.8, -72, 1, 1, 0, false); }
        line(g2, [[-2, -78], [7, -74]], INK, 2.5, 0); line(g2, [[10, -74], [17, -77]], INK, 2.5, 0);
        for (const f of feats) if (!BEHIND.includes(f)) FEATURE[f](g2, A, c, a, E());
        g2.restore();
      },
    }, x, y, size, pose);
  }

  // ---------- act scenery ----------
  // painted in a 1000 x 420 frame and stretched to cover; the walkable ground starts around y = 190
  const PAL = [
    ['#f6c7a0', '#6fa7a0', '#3f7f74', '#8fae6a', '#e5522d'], ['#ffd98a', '#c98a4b', '#7a5040', '#c7a77a', '#2c8583'],
    ['#cfe6ee', '#a9c4d4', '#e9eef0', '#d5cfc0', '#3a7396'], ['#4a2f52', '#7a5136', '#c4861f', '#6d4a32', '#e3a72f'],
    ['#8fd8e0', '#f2c27a', '#e39a52', '#f4d08a', '#b84a6e'], ['#3c1f2b', '#6b2f36', '#94503a', '#7a5a46', '#f5e9c9'],
    ['#ffb08a', '#8a6a9a', '#56476e', '#7d8894', '#e3a72f'], ['#b8d4ea', '#8fa9c9', '#5d7f9f', '#eef5fa', '#b8392b'],
    ['#bfe8b0', '#5fae8a', '#2f7a68', '#7cbc5c', '#f2a0c8'], ['#1f4a78', '#4f8fc0', '#f0e0b0', '#d8cfc0', '#e3a72f'],
  ];
  const actIndex = act => (((Math.floor(act) || 1) - 1) % 10 + 10) % 10; // acts count from 1
  function palette(i) { const p = globalThis.TowerData?.ACTS?.[i]?.palette || {}, [sky, far, mid, ground, accent] = PAL[i]; return { sky: p.sky || sky, far: p.far || far, mid: p.mid || mid, ground: p.ground || ground, accent: p.accent || accent }; }
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function hills(g, col, y, amp, r, ink = true) { const p = [[-60, 440], [-60, y]]; for (let x = -60; x < 1060; x += 140) p.push([x + 70, y - amp * (0.3 + r()), x + 140, y + amp * 0.2 * (r() - 0.5)]); p.push([1060, 440]); shape(g, col, p, ink); }
  const cloud = (g, x, y, s, col = '#ffffff') => { g.fillStyle = col; for (const [a, b, r] of [[0, 0, 22], [24, -8, 27], [52, 0, 20], [26, 6, 26]]) { g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, TAU); g.fill(); } };
  const column = (g, col, x, y, w, h) => { poly(g, col, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], 1); box(g, col, x - w * 0.2, y - 10, w * 1.4, 14, 3); box(g, col, x - w * 0.2, y + h - 6, w * 1.4, 14, 3); };
  function tree(g, x, y, s, trunk, leaf, fruit, r) { line(g, [[x, y], [x - 6 * s, y - 40 * s, x + 2 * s, y - 70 * s]], trunk, 10 * s, 2.5); line(g, [[x - 2 * s, y - 45 * s], [x - 26 * s, y - 70 * s]], trunk, 5 * s, 2); for (const [a, b, q] of [[-28, -78, 24], [24, -80, 26], [-2, -98, 30], [6, -66, 20]]) blob(g, leaf, x + a * s, y + b * s, q * s, q * 0.85 * s, 1); for (let i = 0; i < 5; i++) disc(g, fruit, x + (r() - 0.5) * 80 * s, y - (66 + r() * 40) * s, 5 * s); }
  function pine(g, x, y, s, col, snow) { line(g, [[x, y], [x, y - 20 * s]], '#5e3d2b', 7 * s, 2); for (let i = 0; i < 3; i++) { const b = y - (14 + i * 24) * s, w = (34 - i * 8) * s; shape(g, col, [[x - w, b], [x, b - 40 * s], [x + w, b]]); shape(g, snow, [[x - w * 0.4, b - 24 * s], [x, b - 40 * s], [x + w * 0.4, b - 24 * s], [x, b - 20 * s]], false); } }
  function floor(g, P, y, r, speck) { shape(g, P.ground, [[-60, 440], [-60, y], [250, y - 14, 500, y], [780, y + 14, 1060, y - 4], [1060, 440]]); g.fillStyle = speck; for (let i = 0; i < 80; i++) { const yy = y + 14 + r() * (420 - y - 14); g.beginPath(); g.ellipse(r() * 1000, yy, 2 + (yy - y) / 14 * r(), 1 + r() * 2.5, 0, 0, TAU); g.fill(); } }
  const SCENE = [
    { // 1 Drowned Orchard
      far(g, P, r) { disc(g, '#fff1c0', 760, 92, 46, 46, 0, false); for (let i = 0; i < 4; i++) cloud(g, 60 + i * 260 + r() * 80, 40 + r() * 60, 0.8 + r() * 0.5, lt(P.sky, 0.6)); hills(g, P.far, 165, 50, r); hills(g, mix(P.far, P.mid, 0.6), 190, 26, r); },
      near(g, P, r) { rect(g, mix(P.far, '#2a7f86', 0.5), -60, 176, 1120, 90); for (const [x, s] of [[70, 1.05], [215, 0.7], [380, 0.55], [640, 0.6], [790, 0.75], [935, 1.15]]) { const y = 190 + s * 22; disc(g, 'rgba(42,34,51,.22)', x, y + 8, 42 * s, 7 * s, 0, false); tree(g, x, y, s, '#5a3a28', P.mid, P.accent, r); } floor(g, P, 232, r, dk(P.ground, 0.18)); for (const [x, y, w] of [[140, 290, 90], [720, 350, 130], [470, 395, 80], [900, 270, 60]]) { disc(g, mix(P.far, '#2a7f86', 0.5), x, y, w, w * 0.16); line(g, [[x - w * 0.5, y - 2], [x, y - 2]], lt(P.far, 0.6), 3, 0); disc(g, P.accent, x + w * 0.4, y + 2, 6, 5); } },
      live(g, P, t) { for (let i = 0; i < 9; i++) { const x = (i * 131 + t * 9) % 1060 - 30, y = 196 + (i * 17) % 34; line(g, [[x, y], [x + 24 + Math.sin(t * 2 + i) * 8, y]], 'rgba(255,255,255,.55)', 2.5, 0); } motes(g, t, 14, '#e5a02d', 1, 'leaf'); },
    },
    { // 2 Clockwork Market
      far(g, P, r) { for (let x = -20; x < 1020; x += 90) { const h = 60 + r() * 80; box(g, P.far, x, 200 - h, 70, h + 40, 4); shape(g, dk(P.far, 0.2), [[x - 4, 200 - h], [x + 35, 200 - h - 30 - r() * 20], [x + 74, 200 - h]]); if (r() > 0.55) { disc(g, '#eee9db', x + 35, 220 - h, 15); line(g, [[x + 35, 209 - h], [x + 35, 220 - h], [x + 44, 224 - h]], INK, 2, 0); } else for (let i = 0; i < 3; i++) box(g, '#ffe9a8', x + 12 + i * 18, 214 - h, 10, 14, 2); } },
      near(g, P, r) { floor(g, P, 214, r, dk(P.ground, 0.16)); g.strokeStyle = dk(P.ground, 0.2); g.lineWidth = 2; for (let y = 250, s = 24; y < 420; y += s, s += 6) { path(g, [[-10, y], [1010, y]], false); g.stroke(); } g.strokeStyle = INK; g.lineWidth = 3;
        for (const [x, c] of [[40, '#b8392b'], [235, P.accent], [640, '#e3a72f'], [830, '#b8392b']]) { line(g, [[x + 8, 226], [x + 8, 140]], '#5e3d2b', 6); line(g, [[x + 122, 226], [x + 122, 140]], '#5e3d2b', 6); box(g, '#7a5040', x, 190, 130, 40, 4); for (let i = 0; i < 5; i++) disc(g, ['#e3a72a', '#bfc8c8', P.accent][i % 3], x + 18 + i * 23, 186, 9); poly(g, c, [[x - 10, 142], [x + 10, 108], [x + 120, 108], [x + 140, 142]], 1); for (let i = 0; i < 6; i++) shape(g, i % 2 ? c : '#eee9db', [[x - 10 + i * 25, 142], [x - 10 + i * 25 + 12.5, 162], [x + 15 + i * 25, 142]]); } },
      live(g, P, t) { for (const [x, y, rr, s] of [[470, 62, 62, 0.25], [553, 112, 38, -0.41], [120, 40, 30, 0.5], [900, 58, 44, -0.3]]) cog(g, x, y, rr, mix(P.accent, '#e3a72a', x > 300 && x < 600 ? 0.8 : 0.45), t * s, 1); for (let i = 0; i < 8; i++) { const k = (t * 0.22 + i / 8) % 1; g.save(); g.globalAlpha *= (1 - k) * 0.7; disc(g, '#ffffff', 190 + (i % 2) * 600 + Math.sin(i * 3 + t) * 8, 120 - k * 100, 7 + k * 17, 7 + k * 17, 0, false); g.restore(); } },
    },
    { // 3 Salt Cathedral
      far(g, P, r) { for (let i = 0; i < 6; i++) { const x = i * 200 - 60; shape(g, P.far, [[x, 240], [x, 95], [x + 10, 30, x + 70, 6], [x + 130, 30, x + 140, 95], [x + 140, 240]]); shape(g, lt(P.sky, 0.55), [[x + 30, 240], [x + 30, 105], [x + 36, 62, x + 70, 44], [x + 104, 62, x + 110, 105], [x + 110, 240]]); line(g, [[x + 70, 48], [x + 70, 200]], P.far, 4, 0); } disc(g, P.accent, 500, 92, 46); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; disc(g, ['#e3a72f', '#b84a6e', '#eee9db', '#2c8583'][i % 4], 500 + Math.cos(a) * 27, 92 + Math.sin(a) * 27, 10); } disc(g, '#eee9db', 500, 92, 11); },
      near(g, P, r) { floor(g, P, 212, r, lt(P.ground, 0.5)); for (const [x, h] of [[30, 215], [180, 170], [800, 170], [945, 215]]) column(g, P.mid, x, 232 - h, 40, h); for (let i = 0; i < 16; i++) { const x = r() < 0.5 ? r() * 270 : 730 + r() * 270, y = 228 + r() * 40, s = 10 + r() * 24; poly(g, lt(P.mid, 0.4), [[x - s * 0.45, y], [x - s * 0.1, y - s * 1.5], [x + s * 0.3, y - s * 0.6], [x + s * 0.6, y]], 1); } shape(g, mix(P.accent, P.ground, 0.45), [[430, 222], [570, 222], [700, 440], [300, 440]]); line(g, [[440, 226], [320, 440]], '#e3a72f', 4, 0); line(g, [[560, 226], [680, 440]], '#e3a72f', 4, 0); },
      live(g, P, t) { for (let i = 0; i < 3; i++) { g.save(); g.globalAlpha *= 0.13 + Math.sin(t * 0.7 + i * 2) * 0.05; shape(g, '#ffffff', [[250 + i * 220, 0], [320 + i * 220, 0], [260 + i * 220, 420], [110 + i * 220, 420]], false); g.restore(); } motes(g, t, 26, '#ffffff', 0.35, 'dot'); },
    },
    { // 4 Hive of Lanterns
      far(g, P, r) { for (let row = 0; row < 8; row++) for (let col = 0; col < 17; col++) { const x = col * 64 + (row % 2) * 32 - 20, y = row * 55 - 30, p = []; for (let i = 0; i < 6; i++) p.push([x + Math.cos(i * TAU / 6 + 0.52) * 36, y + Math.sin(i * TAU / 6 + 0.52) * 36]); const v = r(); shape(g, v > 0.86 ? '#e3a72f' : v > 0.7 ? P.mid : mix(P.far, P.sky, r() * 0.7), p); } },
      near(g, P, r) { for (const x of [-20, 940]) for (let i = 0; i < 4; i++) blob(g, P.mid, x + 40 + (i % 2) * 24, 60 + i * 60, 62, 46, 1); floor(g, P, 218, r, dk(P.ground, 0.22)); for (let i = 0; i < 9; i++) disc(g, '#e3a72a', r() * 1000, 260 + r() * 150, 20 + r() * 40, 6 + r() * 7); },
      live(g, P, t) { for (const [x, len, s] of [[120, 70, 1.1], [270, 40, 0.8], [430, 90, 0.7], [590, 50, 0.9], [740, 100, 0.75], [880, 60, 1.15]]) { const a = Math.sin(t * 1.1 + x) * 0.09; g.save(); g.translate(x, -4); g.rotate(a); line(g, [[0, 0], [0, len]], '#2f211a', 2.5, 0); glow(g, 0, len + 24 * s, 60 * s, '#e3a72f', 0.7 + Math.sin(t * 3 + x) * 0.12); blob(g, x % 3 ? '#cf6d2e' : '#c2452f', 0, len + 24 * s, 22 * s, 26 * s, 1); for (const k of [-1, 0, 1]) line(g, [[k * 11 * s, len + 4 * s], [k * 15 * s, len + 24 * s, k * 11 * s, len + 44 * s]], '#8a2a12', 1.5, 0); box(g, '#5a5c68', -10 * s, len - 3, 20 * s, 8, 2); box(g, '#5a5c68', -10 * s, len + 46 * s, 20 * s, 7, 2); g.restore(); } motes(g, t, 22, '#fff4a0', -0.3, 'fire'); },
    },
    { // 5 Glass Desert
      far(g, P, r) { glow(g, 690, 90, 190, '#fff4c0', 1); disc(g, '#fff4c0', 690, 90, 58, 58, 0, false); hills(g, P.far, 178, 70, r); hills(g, P.mid, 205, 45, r); },
      near(g, P, r) { floor(g, P, 224, r, dk(P.ground, 0.14)); for (const [x, y, s] of [[60, 250, 1.3], [150, 232, 0.7], [330, 224, 0.45], [610, 222, 0.4], [820, 236, 0.85], [930, 262, 1.4]]) { disc(g, 'rgba(42,34,51,.2)', x + 14, y, 50 * s, 8 * s, 0, false); for (const [dx, h, lean] of [[-22, 60, -16], [4, 110, 4], [26, 74, 22]]) { g.save(); g.globalAlpha *= 0.92; shape(g, '#a8e8ee', [[x + (dx - 13) * s, y], [x + (dx + lean) * s, y - h * s], [x + (dx + 13) * s, y]]); shape(g, '#e8fbff', [[x + (dx - 8) * s, y - 3], [x + (dx + lean) * s, y - h * s + 8], [x + dx * s, y - 3]], false); g.restore(); } } for (let i = 0; i < 7; i++) { const y = 270 + i * 22; line(g, [[r() * 700, y], [r() * 700 + 90, y - 8, r() * 200 + 760, y]], dk(P.ground, 0.12), 3, 0); } },
      live(g, P, t) { for (let i = 0; i < 9; i++) { const k = Math.sin(t * 1.6 + i * 2.3); if (k > 0.4) spark(g, [62, 80, 40, 152, 332, 824, 850, 934, 955][i], [140, 190, 210, 178, 180, 182, 205, 122, 180][i], (k - 0.4) * 24, '#ffffff', false); } motes(g, t * 1.8, 16, '#fff1c8', 0.05, 'dash'); },
    },
    { // 6 Library of Teeth
      far(g, P, r) { for (let y = 20; y < 220; y += 52) { let x = -20; while (x < 1010) { const w = 9 + r() * 15, h = 26 + r() * 18; box(g, ['#8a2f35', '#3f6b56', '#c9a227', '#34506b', '#f5e9c9'][Math.floor(r() * 5)], x, y + 44 - h, w, h, 2); x += w + (r() > 0.93 ? 24 : 1); } box(g, dk(P.mid, 0.2), -30, y + 44, 1060, 9, 2); } for (const x of [160, 500, 840]) { shape(g, dk(P.sky, 0.2), [[x - 70, 230], [x - 70, 80], [x, 10, x + 70, 80], [x + 70, 230]]); for (let i = 0; i < 6; i++) shape(g, '#f5e9c9', [[x - 66 + i * 22, 62 - Math.sin((i + 0.5) / 6 * Math.PI) * 24], [x - 55 + i * 22, 98 - Math.sin((i + 0.5) / 6 * Math.PI) * 24 + (i % 2) * 16], [x - 44 + i * 22, 62 - Math.sin((i + 1) / 6 * Math.PI) * 24]]); } },
      near(g, P, r) { floor(g, P, 220, r, dk(P.ground, 0.2)); for (let x = -40; x < 1020; x += 90) line(g, [[500 + (x - 500) * 0.5, 228], [x, 440]], dk(P.ground, 0.22), 2.5, 0); for (let x = 0; x < 1010; x += 46) { const h = x > 180 && x < 820 ? 12 : 34; shape(g, '#f5e9c9', [[x, 420], [x + 8, 420 - h, x + 23, 420 - h - 10], [x + 38, 420 - h, x + 46, 420]]); } for (let x = 0; x < 1010; x += 52) { const h = x > 200 && x < 800 ? 10 : 46; shape(g, '#f5e9c9', [[x, -4], [x + 22, h + 8], [x + 52, -4]]); } for (const [x, n] of [[40, 6], [110, 3], [880, 4], [945, 7]]) for (let i = 0; i < n; i++) box(g, ['#8a2f35', '#3f6b56', '#34506b'][i % 3], x + (i % 2) * 7 - 28, 260 - i * 14, 58, 14, 3); },
      live(g, P, t) { for (let i = 0; i < 9; i++) { const x = (i * 137 + t * (14 + i % 3 * 6)) % 1100 - 50, y = 60 + (i * 47) % 150 + Math.sin(t * 1.4 + i) * 14, a = Math.sin(t * 2 + i * 2) * 0.5; g.save(); g.translate(x, y); g.rotate(a); shape(g, '#efe9d6', [[-11, -7], [11, -9], [9, 8], [-12, 7]]); line(g, [[-6, -2], [5, -3]], '#a99c82', 1.5, 0); g.restore(); } motes(g, t, 12, '#ffd98a', -0.2, 'dot'); },
    },
    { // 7 Upside-Down City
      far(g, P, r) { for (let i = 0; i < 3; i++) cloud(g, 120 + i * 320, 170, 1.4, lt(P.sky, 0.3)); for (let x = -30; x < 1010; x += 62) { const h = 30 + r() * 120; box(g, P.far, x, -10, 52, h, 3); for (let y = 8; y < h - 16; y += 18) for (let k = 0; k < 2; k++) if (r() > 0.4) box(g, '#ffe39a', x + 11 + k * 20, y, 10, 10, 1, false); if (r() > 0.6) line(g, [[x + 26, h - 10], [x + 26, h + 16]], INK, 2.5, 0); } },
      near(g, P, r) { for (const [x, h] of [[20, 205], [110, 120], [860, 150], [940, 225]]) { poly(g, P.mid, [[x - 8, -10], [x + 70, -10], [x + 64, h], [x, h]], 1); shape(g, P.accent, [[x - 4, h], [x + 32, h + 34], [x + 68, h]]); for (let y = 16; y < h - 24; y += 30) for (let k = 0; k < 2; k++) box(g, '#ffe39a', x + 12 + k * 27, y, 14, 17, 2); } floor(g, P, 222, r, dk(P.ground, 0.2)); for (let x = 20; x < 1000; x += 130) { shape(g, '#e9eef0', [[x, 320], [x + 60, 320], [x + 56, 330], [x - 4, 330]], false); } for (let x = 250; x < 760; x += 80) { const h = 16 + r() * 26; box(g, dk(P.ground, 0.25), x, 224 - h, 56, h, 3); } },
      live(g, P, t) { for (let i = 0; i < 6; i++) { const x = 190 + i * 128, y = 110 + Math.sin(t * 0.8 + i * 1.7) * 16 + (i % 3) * 26; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.4 + i) * 0.4 + i); if (i % 3 === 0) { box(g, '#c2452f', -18, -9, 36, 18, 7); disc(g, INK, -10, 10, 5); disc(g, INK, 10, 10, 5); box(g, '#cfeaf5', -8, -6, 16, 8, 2); } else if (i % 3 === 1) { line(g, [[0, -18], [0, 16]], '#5e3d2b', 3.5); blob(g, '#5aa845', 0, -20, 13, 12, 1); } else poly(g, '#d5cfc0', [[-15, -8], [8, -14], [16, 6], [-6, 13]], 1); g.restore(); } motes(g, t, 14, '#ffffff', -0.6, 'dot'); },
    },
    { // 8 Winter That Stayed
      far(g, P, r) { disc(g, '#f5f9fc', 220, 76, 34, 34, 0, false); for (const [x, y, w] of [[60, 60, 230], [330, 100, 190], [720, 45, 260], [930, 95, 180]]) { poly(g, P.far, [[x - w, 230], [x, y], [x + w, 230]], 1); shape(g, '#f5f9fc', [[x - w * 0.32, y + 55], [x, y], [x + w * 0.32, y + 55], [x + w * 0.14, y + 44], [x, y + 66], [x - w * 0.15, y + 45]]); } hills(g, mix(P.far, P.ground, 0.55), 196, 30, r); },
      near(g, P, r) { for (const [x, s] of [[40, 1.2], [115, 0.8], [190, 0.55], [800, 0.6], [880, 0.9], [965, 1.25]]) pine(g, x, 224 + s * 14, s, P.mid, '#f5f9fc'); floor(g, P, 228, r, dk(P.ground, 0.1)); box(g, '#7a5040', 610, 172, 100, 58, 3); shape(g, '#f5f9fc', [[594, 178], [660, 126], [726, 178], [700, 184], [660, 152], [622, 184]]); box(g, '#e3a72f', 628, 190, 22, 20, 2); box(g, '#4a2a1a', 672, 190, 22, 40, 2); box(g, '#5a5c68', 686, 128, 14, 26, 2); for (let i = 0; i < 12; i++) blob(g, '#f5f9fc', r() * 1000, 250 + r() * 170, 16 + r() * 34, 5 + r() * 8, 1); },
      live(g, P, t) { glow(g, 639, 200, 46, '#e3a72f', 0.55 + Math.sin(t * 2.6) * 0.1); for (let i = 0; i < 4; i++) { const k = (t * 0.18 + i / 4) % 1; g.save(); g.globalAlpha *= (1 - k) * 0.6; disc(g, '#dfe7ec', 693 + k * 40, 122 - k * 70, 6 + k * 13, 6 + k * 13, 0, false); g.restore(); } motes(g, t, 60, '#ffffff', 1, 'snow'); },
    },
    { // 9 Garden of Other Gods
      far(g, P, r) { for (let i = 0; i < 4; i++) cloud(g, i * 270 + 30, 45 + r() * 45, 1, lt(P.sky, 0.55)); hills(g, P.far, 190, 60, r); const stone = mix(P.far, '#d5cfc0', 0.6); for (const [x, s] of [[220, 1], [720, 1.35]]) { blob(g, stone, x, 205 - 66 * s, 44 * s, 58 * s, 1); for (const k of [-1, 1]) { line(g, [[x + k * 8 * s, 205 - 76 * s], [x + k * 18 * s, 205 - 72 * s, x + k * 28 * s, 205 - 76 * s]], INK, 3, 0); } line(g, [[x, 205 - 76 * s], [x - 4 * s, 205 - 48 * s], [x + 4 * s, 205 - 46 * s]], INK, 2.5, 0); line(g, [[x - 12 * s, 205 - 30 * s], [x, 205 - 36 * s, x + 12 * s, 205 - 30 * s]], INK, 3, 0); line(g, [[x + 14 * s, 205 - 118 * s], [x + 4 * s, 205 - 95 * s], [x + 16 * s, 205 - 84 * s]], dk(stone, 0.3), 2, 0); g.beginPath(); g.ellipse(x, 205 - 140 * s, 40 * s, 9 * s, 0, 0, TAU); g.lineWidth = 4; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; } },
      near(g, P, r) { hills(g, P.mid, 215, 30, r); floor(g, P, 226, r, lt(P.ground, 0.3)); for (const [x, y, s, c] of [[55, 262, 1.5, P.accent], [150, 236, 0.9, '#e3a72f'], [320, 224, 0.55, '#eee9db'], [660, 224, 0.5, P.accent], [850, 240, 1, '#cf6d2e'], [945, 268, 1.6, '#c65a74'], [100, 370, 0.5, '#eee9db'], [900, 385, 0.6, '#e3a72f']]) { line(g, [[x, y], [x - 12 * s, y - 30 * s, x, y - 58 * s]], '#3f7f3a', 6 * s, 2); blob(g, '#5aa845', x + 16 * s, y - 20 * s, 17 * s, 7 * s, 1, -0.5); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; blob(g, c, x + Math.cos(a) * 20 * s, y - 58 * s + Math.sin(a) * 18 * s, 14 * s, 12 * s, 1, a); } disc(g, '#e3a72f', x, y - 58 * s, 10 * s); } },
      live(g, P, t) { motes(g, t, 24, '#ffc4de', 0.45, 'leaf'); motes(g, t * 0.6, 10, '#ffffff', -0.3, 'fire'); },
    },
    { // 10 The Landing
      far(g, P, r) { for (let i = 0; i < 70; i++) spark(g, r() * 1000, r() * 120, 1.5 + r() * 3, '#fff7d0', false); glow(g, 500, 100, 260, P.mid, 1); for (let i = 0; i < 9; i++) cloud(g, i * 125 - 30, 190 + r() * 25, 1.1 + r(), mix(P.far, '#ffffff', 0.45)); },
      near(g, P, r) { box(g, '#eee9db', 420, 26, 160, 170, 4); shape(g, '#fff7d0', [[440, 196], [440, 90], [446, 46, 500, 42], [554, 46, 560, 90], [560, 196]]); line(g, [[500, 46], [500, 192]], '#e3c14a', 3, 0); for (const x of [390, 575]) column(g, '#eee9db', x, 40, 34, 160); poly(g, '#eee9db', [[370, 40], [500, -14], [630, 40]], 1); disc(g, P.accent, 500, 18, 11); floor(g, P, 250, r, lt(P.ground, 0.4)); for (let i = 0; i < 5; i++) { const w = 130 + i * 62; box(g, i % 2 ? P.ground : lt(P.ground, 0.35), 500 - w / 2, 196 + i * 13, w, 15, 3); } for (const x of [90, 230, 736, 876]) { column(g, lt(P.ground, 0.3), x, 120, 36, 130); flame(g, x + 18, 98, 12); } shape(g, '#b3241f', [[455, 258], [545, 258], [640, 440], [360, 440]]); line(g, [[462, 262], [378, 440]], '#e3a72f', 4, 0); line(g, [[538, 262], [622, 440]], '#e3a72f', 4, 0); },
      live(g, P, t) { g.save(); g.translate(500, 112); g.rotate(t * 0.05); g.globalAlpha *= 0.16; for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); shape(g, '#fff7d0', [[-12, -55], [-40, -300], [40, -300], [12, -55]], false); } g.restore(); for (const x of [108, 248, 754, 894]) glow(g, x, 98, 44, '#ffb03a', 0.6 + Math.sin(t * 6 + x) * 0.12); motes(g, t, 20, '#ffe68a', -0.4, 'fire'); },
    },
  ];
  function motes(g, t, n, col, fall, kind) { // drifting particles, stateless: position is a function of time
    for (let i = 0; i < n; i++) {
      const a = (i * 0.61803) % 1, b = (i * 0.41421) % 1, x = ((a * 1100 + t * (8 + b * 14) * (kind === 'dash' ? 6 : 1) + Math.sin(t + i) * 14) % 1100 + 1100) % 1100 - 50, y = ((b * 460 + t * fall * (18 + a * 22)) % 460 + 460) % 460 - 20;
      g.fillStyle = col;
      if (kind === 'fire') { g.globalAlpha = 0.45 + 0.45 * Math.sin(t * 3 + i * 5); g.beginPath(); g.arc(x, y, 6, 0, TAU); g.globalAlpha *= 0.35; g.fill(); g.globalAlpha = 0.7; g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); g.globalAlpha = 1; continue; }
      g.beginPath();
      if (kind === 'leaf') g.ellipse(x, y, 6, 3, t * 1.7 + i, 0, TAU); else if (kind === 'dash') g.ellipse(x, y, 14, 1.2, 0, 0, TAU); else g.arc(x, y, kind === 'snow' ? 1.5 + a * 3 : 1.2 + a * 2, 0, TAU);
      g.fill();
    }
  }
  const layers = new Map();
  function cached(key, w, h, scale, draw) { // static art painted once per size; only a few sizes stay alive
    const full = `${key}|${w}|${h}|${scale}`; let c = layers.get(full);
    if (!c) {
      c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
      const g = c.getContext('2d'); g.scale(scale, scale); g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round'; draw(g); grain(g, 0.8);
      layers.set(full, c); if (layers.size > 8) layers.delete(layers.keys().next().value);
    }
    return c;
  }
  const deviceScale = g => { const m = g.getTransform(); return Math.min(2.5, Math.round((Math.hypot(m.a, m.b) || 1) * 20) / 20); };
  function backdrop(g, act, W, H, t) {
    const i = actIndex(act), P = palette(i), S = SCENE[i], T = amb(t), k = Math.max(W / 1000, H / 420), ox = (W - 1000 * k) / 2, oy = (H - 420 * k) * 0.65, ds = deviceScale(g) * k;
    const layer = name => cached(`${name}${i}${globalThis.TowerData ? 'd' : ''}`, 1120, 440, ds, c => { c.translate(60, 10); if (name === 'far') { rect(c, P.sky, -60, -10, 1120, 440); const gr = c.createLinearGradient(0, -10, 0, 230); gr.addColorStop(0, 'rgba(42,34,51,.18)'); gr.addColorStop(1, 'rgba(255,255,255,.3)'); rect(c, gr, -60, -10, 1120, 250); } S[name](c, P, rng(name + i)); });
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.translate(ox, oy); g.scale(k, k);
    g.drawImage(layer('far'), -60 + Math.sin(T * 0.11) * 14, -10, 1120, 440);
    g.drawImage(layer('near'), -60, -10, 1120, 440);
    g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
    raised = false; S.live(g, P, T); raised = true;
    g.restore();
  }

  // ---------- the Sanctum: twelve buildings and the foot of the Stair, on terraces of cut paper ----------
  const PLOTS = { // centre x and base y of each building, as fractions of the canvas; nothing lines up, because nobody planned it
    wide: { library: [0.3, 0.375], altar: [0.475, 0.31], memorial: [0.645, 0.365], gate: [0.84, 0.4], forge: [0.145, 0.545], circle: [0.42, 0.565], kitchen: [0.605, 0.595], houses: [0.765, 0.625], storehouse: [0.27, 0.665], yard: [0.135, 0.835], tavern: [0.395, 0.855], infirmary: [0.555, 0.875], barracks: [0.72, 0.89] },
    tall: { library: [0.19, 0.225], altar: [0.5, 0.2], gate: [0.82, 0.235], memorial: [0.17, 0.39], circle: [0.5, 0.375], kitchen: [0.83, 0.4], forge: [0.2, 0.555], houses: [0.51, 0.55], storehouse: [0.82, 0.565], infirmary: [0.18, 0.72], barracks: [0.5, 0.725], tavern: [0.82, 0.73], yard: [0.5, 0.895] },
  };
  const PATHS = { wide: 'altar-circle library-circle memorial-kitchen gate-memorial forge-storehouse circle-kitchen kitchen-houses storehouse-circle yard-storehouse tavern-circle tavern-infirmary infirmary-barracks barracks-houses', tall: 'library-altar altar-gate altar-circle memorial-circle circle-kitchen circle-houses forge-houses houses-storehouse houses-barracks infirmary-barracks barracks-tavern barracks-yard' };
  function sanctumLayout(W, H) {
    const tall = W / H < 1.15, s = tall ? Math.min(W / 3.5, H / 5.6) : Math.min(W / 6.6, H / 4.3), w = Math.max(44, s), h = Math.max(44, s * 0.95);
    const at = {}; for (const [k, [u, v]] of Object.entries(PLOTS[tall ? 'tall' : 'wide'])) at[k] = { x: u * W, y: v * H, size: s };
    return { tall, s, w, h, at };
  }
  function sanctumSpots(W, H) { const L = sanctumLayout(W, H); return Object.fromEntries(Object.entries(L.at).map(([k, p]) => [k, { x: p.x - L.w / 2, y: p.y - L.h * 0.86, w: L.w, h: L.h }])); }

  const house = (g, x, w, h, wall, roof, rise, y = 0) => { poly(g, wall, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]], 1); poly(g, roof, [[x - w / 2 - 6, y - h + 2], [x, y - h - rise], [x + w / 2 + 6, y - h + 2]], 1); };
  const door = (g, x, w = 13, h = 20, col = '#5e3d2b') => { shape(g, col, [[x - w / 2, 0], [x - w / 2, -h + 5], [x, -h - 3, x + w / 2, -h + 5], [x + w / 2, 0]]); disc(g, '#e3a72f', x + w / 4, -h / 2.4, 1.6, 1.6, 0, false); };
  const win = (g, x, y, w = 10, h = 11) => { box(g, '#f0cf7a', x - w / 2, y, w, h, 2); line(g, [[x, y], [x, y + h]], INK, 1.5, 0); };
  const flag = (g, x, y, col, T, h = 20) => { line(g, [[x, y], [x, y - h]], '#7a5136', 2.5, 1.5); const s = Math.sin(T * 3 + x) * 2.5; shape(g, col, [[x, y - h], [x + 10, y - h - 2 + s, x + 20, y - h + 3 + s], [x + 10, y - h + 6 + s, x, y - h + 12]]); };
  const smoke = (g, x, y, T, col = '#e9e4da') => { for (let i = 0; i < 3; i++) { const k = (T * 0.25 + i / 3) % 1; g.save(); g.globalAlpha *= (1 - k) * 0.85; disc(g, col, x + k * 12, y - k * 30, 4 + k * 7, 4 + k * 7, 0, false); g.restore(); } };
  // m = tier 1..4 (levels 1, 4, 7, 10); drawn in a 100 wide box, base at 0
  const BUILD = {
    houses(g, m, T) { // one more roof each time
      const plan = [[-6, 30, 24, '#d5cfc0', '#b8392b', 17], [27, 24, 20, '#dcc48e', '#2c8583', 15], [-35, 22, 27, '#c98f6a', '#5d4a7d', 15], [6, 26, 47, '#eee9db', '#cf6d2e', 16], [36, 17, 38, '#d5cfc0', '#3c7350', 13]].slice(0, m + 1);
      for (const [x, w, h, wall, roof, rise] of [...plan].sort((a, b) => b[2] - a[2])) { house(g, x, w, h, wall, roof, rise); win(g, x + w * 0.2, -h + 6, 8, 9); if (h > 30) win(g, x - w * 0.24, -h + 6, 7, 9); if (h < 30) { g.save(); g.translate(x - w * 0.2, 0); door(g, 0, 9, 14, '#5e3d2b'); g.restore(); } }
      box(g, '#7a5136', -13, -46, 6, 13, 1); smoke(g, -10, -50, T);
      if (m >= 2) { line(g, [[-44, -30], [-24, -25, -6, -34]], '#eee9db', 1.2, 0); for (let i = 0; i < 3; i++) poly(g, ['#b8392b', '#2f5d86', '#e3a72f'][i], [[-40 + i * 10, -28], [-34 + i * 10, -28], [-35 + i * 10, -19 + Math.sin(T * 2 + i)], [-40 + i * 10, -20]]); }
    },
    kitchen(g, m, T) {
      box(g, '#93633f', 17, -58 - m * 5, 13, 36 + m * 5, 1); smoke(g, 24, -62 - m * 5, T, '#eee9db');
      house(g, 0, 56, 24 + m * 2, '#c98f6a', '#3c7350', 17 + m * 2); door(g, 14, 14, 20); win(g, -14, -21, 16, 11); if (m >= 2) win(g, 0, -23 - m * 2, 8, 9);
      line(g, [[-46, 0], [-39, -22], [-32, 0]], '#5e3d2b', 2.4, 1); blob(g, '#5a5c68', -39, -8, 7, 6, 1); flame(g, -39, 1, 3 + Math.sin(T * 8) * 0.5);
      if (m >= 3) { box(g, '#7a5136', 30, -10, 20, 4, 1); for (const k of [33, 46]) line(g, [[k, -6], [k, 0]], '#5e3d2b', 2, 0); disc(g, '#eee9db', 40, -11, 4, 1.6); }
      if (m >= 4) for (let i = 0; i < 4; i++) disc(g, ['#b8392b', '#e3a72f'][i % 2], -21 + i * 4, -30 + (i % 2) * 2, 2.4);
    },
    storehouse(g, m, T) {
      const h = 34 + m * 4; poly(g, '#8a5443', [[-34, 0], [-34, -h * 0.72], [-22, -h - 8], [0, -h - 17], [22, -h - 8], [34, -h * 0.72], [34, 0]]); poly(g, '#34506b', [[-39, -h * 0.68], [-25, -h - 9], [0, -h - 20], [25, -h - 9], [39, -h * 0.68], [33, -h * 0.66], [21, -h - 3], [0, -h - 12], [-21, -h - 3], [-33, -h * 0.66]]);
      box(g, '#5e3d2b', -15, -28, 14, 28, 1); box(g, '#5e3d2b', 1, -28, 14, 28, 1); line(g, [[-14, -27], [-2, -2]], '#93633f', 2, 0); line(g, [[14, -27], [2, -2]], '#93633f', 2, 0); box(g, '#2a2233', -5, -h - 5, 10, 9, 1);
      const crate = (x, y, c = '#c4975a') => { box(g, c, x, y - 12, 13, 12, 1); line(g, [[x + 2, y - 10], [x + 11, y - 2]], '#7a5136', 1.4, 0); }; crate(33, 0); if (m >= 2) { crate(-47, 0); crate(36, -11, '#b5854a'); } if (m >= 3) for (const x of [-30, -23]) blob(g, '#dcc48e', x, -6, 6, 7, 1);
      if (m >= 4) { line(g, [[0, -h - 12], [24, -h - 14]], '#5e3d2b', 2.5, 1); line(g, [[22, -h - 13], [22, -h + 4 + Math.sin(T) * 2]], '#eee9db', 1, 0); crate(16, -h + 15 + Math.sin(T) * 2); }
    },
    gate(g, m, T) { // the first steps of a very long way up
      for (let i = 9; i >= 0; i--) { const w = 52 - i * 3.6; box(g, i % 2 ? '#d5cfc0' : '#bfc8c8', -w / 2 + i * 1.6, -9 - i * 10.5, w, 11, 1); }
      for (const k of [-1, 1]) { line(g, [[k * 31, 0], [k * 31, -30]], '#5e3d2b', 4); glow(g, k * 31, -36, 15 + Math.sin(T * 5 + k) * 1.5, '#e3a72f', 0.8); flame(g, k * 31, -35, 4.5 + Math.sin(T * 7 + k) * 0.5); }
      for (const [x, y, r] of [[-8, -102, 13], [12, -107, 15], [29, -101, 11]]) disc(g, '#eee9db', x + Math.sin(T * 0.6) * 2, y, r, r * 0.72);
    },
    circle(g, m, T) {
      disc(g, '#c4beae', 0, -12, 46, 17); disc(g, ['#9fd9e6', '#8fe0d0', '#b9a0f0', '#ffe58a'][m - 1], 0, -13, 34, 12);
      starShape(g, 0, -13, 20, 'rgba(255,255,255,.75)', 3 + m, 0.45, T * 0.3, false);
      glow(g, 0, -30, 26 + m * 7, ['#7fd8ff', '#6fffd0', '#c49aff', '#e3a72f'][m - 1], 0.55 + Math.sin(T * 2) * 0.1);
      const n = 2 + m * 2; for (let i = 0; i < n; i++) { const a = Math.PI * (0.92 + 1.16 * i / (n - 1)), x = Math.cos(a) * 42, y = -12 + Math.sin(a) * 17; poly(g, '#8d8a80', [[x - 5, y], [x - 4, y - 16 - m * 4], [x, y - 21 - m * 4], [x + 4, y - 16 - m * 4], [x + 5, y]], 1); disc(g, '#e3a72f', x, y - 12 - m * 2, 2); }
      if (m >= 3) { const y = -52 - Math.sin(T * 1.7) * 4; starShape(g, 0, y, 8 + m, '#e3a72f', 4, 0.4); }
      if (m >= 4) for (let i = 0; i < 3; i++) starShape(g, Math.cos(T + i * 2.1) * 27, -52 + Math.sin(T + i * 2.1) * 8, 5, '#eee9db', 4, 0.4);
    },
    barracks(g, m, T) {
      const wall = m >= 3 ? '#c4beae' : '#d8a266';
      if (m >= 3) for (const k of [-1, 1]) { house(g, k * 36, 20, 46 + m * 3, '#c4beae', '#b8392b', 20); win(g, k * 36, -40); flag(g, k * 36, -66 - m * 3, '#e3a72f', T, 14); }
      house(g, 0, 50 + m * 6, 26 + m * 4, wall, '#b8392b', 20 + m * 2); door(g, 0, 16, 23);
      for (let i = 0; i < m && i < 2; i++) for (const k of [-1, 1]) win(g, k * (17 + i * 2), -24 - i * 17);
      if (m >= 2) flag(g, 0, -46 - m * 6, '#2f5d86', T);
      if (m >= 4) { disc(g, '#d8952a', 0, -34, 7); starShape(g, 0, -34, 4, '#b8392b'); }
    },
    yard(g, m, T) {
      disc(g, '#d9b77c', 0, -10, 46, 14); for (let x = -40; x <= 40; x += 16) box(g, '#7a5136', x - 2, -26 - (m >= 3 ? 6 : 0), 4, 16, 1);
      line(g, [[-40, -22], [40, -22]], '#7a5136', 3, 1.5);
      const dummy = x => { line(g, [[x, -6], [x, -40]], '#7a5136', 5, 2); line(g, [[x - 13, -30], [x + 13, -30]], '#7a5136', 4, 2); blob(g, '#e3c98a', x, -44, 7, 8, 1); box(g, '#b8392b', x - 6, -33, 12, 13, 3); };
      dummy(-14); if (m >= 2) { disc(g, '#eee9db', 22, -32, 14, 15); disc(g, '#b8392b', 22, -32, 9, 10); disc(g, '#e3a72f', 22, -32, 4, 4); line(g, [[14, -12], [22, -26], [30, -12]], '#7a5136', 3, 1.5); arrow(g, 14 + Math.sin(T) * 0.6, -32, '#2f5d86'); }
      if (m >= 3) { line(g, [[-38, -10], [-34, -46]], '#7a5136', 3); shape(g, '#dfe7ec', [[-38, -46], [-33, -57], [-29, -45]]); flag(g, 40, -26, '#b8392b', T, 34); }
      if (m >= 4) { dummy(2); flag(g, -42, -26, '#d8952a', T, 44); box(g, '#d8952a', -5, -63, 14, 10, 3); }
    },
    infirmary(g, m, T) {
      if (m >= 3) { house(g, 30, 28, 30, '#eee9db', '#2c8583', 16); win(g, 30, -23); }
      house(g, m >= 3 ? -12 : 0, 46 + m * 5, 28 + m * 5, '#eee9db', '#2c8583', 18 + m * 2); const x = m >= 3 ? -12 : 0;
      door(g, x, 14, 21, '#7a5040'); for (const k of [-1, 1]) win(g, x + k * 17, -23);
      const cy = -40 - m * 6; disc(g, '#eee9db', x, cy, 9); box(g, '#b8392b', x - 2, cy - 6, 4, 12, 0, false); box(g, '#b8392b', x - 6, cy - 2, 12, 4, 0, false);
      if (m >= 2) for (const k of [-38, -30, 40]) { line(g, [[k, -2], [k, -13]], '#3f7f3a', 2, 1); disc(g, k > 0 ? '#e3a72f' : '#c65a74', k, -15, 4); }
      if (m >= 4) { g.beginPath(); g.ellipse(x, -82, 16, 4, 0, 0, TAU); g.lineWidth = 3; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; glow(g, x, -48, 46, '#9fffd0', 0.3); }
    },
    forge(g, m, T) {
      const stone = '#8d8a80'; box(g, stone, 18, -52 - m * 8, 16, 40 + m * 8, 2); box(g, dk(stone), 15, -55 - m * 8, 22, 8, 2); smoke(g, 26, -60 - m * 8, T, '#b9b3aa');
      house(g, -8, 48 + m * 5, 28 + m * 3, stone, m >= 3 ? '#3b4a58' : '#7a5040', 17);
      shape(g, '#3a1a10', [[-24, 0], [-24, -18], [-12, -30, 0, -18], [0, 0]]); glow(g, -12, -9, 20 + m * 3, '#dd7a2c', 0.85 + Math.sin(T * 7) * 0.1); flame(g, -12, -8, 5 + m + Math.sin(T * 9));
      poly(g, '#5a5c68', [[8, -15], [34, -15], [42, -20], [34, -11], [26, -9], [30, 0], [12, 0], [16, -9]], 1);
      if (m >= 2) { line(g, [[24, -16], [34, -28]], '#7a5136', 3, 1.5); box(g, '#aab4bc', 28, -35, 13, 9, 2); }
      if (m >= 3) { cog(g, -36, -34 - m * 2, 10, '#d9a12a', T, 1); box(g, stone, -44, -20, 12, 20, 2); }
      if (m >= 4) { glow(g, 26, -62 - m * 8, 18, '#ffb03a', 1); flame(g, 26, -62 - m * 8, 7); starShape(g, -8, -38, 7, '#d8952a'); }
    },
    tavern(g, m, T) {
      if (m >= 3) { house(g, -30, 30, 44, '#dcc48e', '#5d4a7d', 20); win(g, -30, -36); win(g, -30, -18); }
      house(g, 4, 50 + m * 4, 28 + m * 4, '#dcc48e', '#7b4a78', 20 + m * 2);
      for (const k of [-19, 27]) line(g, [[k, -2], [k + (k < 0 ? 12 : -12), -26 - m * 3]], '#5e3d2b', 3, 0);
      door(g, 4, 17, 23); win(g, -12, -24); win(g, 22, -24); if (m >= 2) win(g, 4, -44);
      line(g, [[32, -34], [46, -34]], '#5a5c68', 2.5, 1.5); const sw = Math.sin(T * 1.6) * 0.12; g.save(); g.translate(42, -33); g.rotate(sw); box(g, '#e3a72f', -8, 3, 16, 16, 3); box(g, '#eee9db', -4, 8, 7, 8, 1); g.restore();
      smoke(g, 20, -52 - m * 4, T); if (m >= 2) for (const k of [-44, -35]) { blob(g, '#93633f', k, -8, 6, 8, 1); line(g, [[k - 6, -8], [k + 6, -8]], '#5a5c68', 1.5, 0); }
      if (m >= 4) { for (let i = 0; i < 7; i++) disc(g, ['#b8392b', '#e3a72f', '#2a7f86'][i % 3], -38 + i * 13, -30 + Math.sin(i / 6 * Math.PI) * 7, 3.5, 4.5); flag(g, -30, -64, '#d8952a', T, 16); }
    },
    library(g, m, T) {
      const h = 34 + m * 9; if (m >= 3) for (const k of [-1, 1]) { house(g, k * 30, 22, 30, '#d5cfc0', '#34506b', 14); win(g, k * 30, -24, 8, 14); }
      house(g, 0, 36 + m * 2, h, '#d5cfc0', '#34506b', 22 + m * 2); door(g, 0, 14, 22, '#34506b');
      for (let i = 0; i < Math.min(3, m); i++) for (const k of [-9, 9]) win(g, k, -h + 5 + i * 15, 8, 10);
      shape(g, '#efe9d6', [[-11, -h - 8], [0, -h - 5, 0, -h - 1], [0, -h - 5, 11, -h - 8], [11, -h - 1], [0, -h + 4], [-11, -h - 1]]);
      if (m >= 2) for (let i = 0; i < m; i++) { const a = T * 0.7 + i * TAU / m, x = Math.cos(a) * 36, y = -h - 8 + Math.sin(a) * 9; box(g, ['#b8392b', '#3c7350', '#cf6d2e', '#7b4a78'][i], x - 6, y - 4, 12, 9, 1.5); }
      if (m >= 4) { glow(g, 0, -h - 28, 22, '#9fd9ff', 1); starShape(g, 0, -h - 28, 8, '#9fd9ff', 4, 0.4, T * 0.5); }
    },
    memorial(g, m, T) {
      disc(g, '#8fae6a', 0, -8, 46, 13);
      const stone = (x, h, w = 14) => { shape(g, '#b9c0c4', [[x - w / 2, -4], [x - w / 2, -h], [x, -h - w * 0.75, x + w / 2, -h], [x + w / 2, -4]]); line(g, [[x - w / 4, -h + 3], [x + w / 4, -h + 3]], '#5a5c68', 2, 0); line(g, [[x - w / 4, -h + 9], [x + w / 8, -h + 9]], '#5a5c68', 2, 0); };
      if (m >= 3) { for (const k of [-32, 32]) column(g, '#d5cfc0', k - 5, -56, 10, 50); poly(g, '#d5cfc0', [[-42, -62], [0, -82 - m], [42, -62]], 1); }
      stone(0, 26 + m * 4, 20); if (m >= 2) { stone(-22, 18); stone(22, 21); }
      const candles = m >= 4 ? [-38, -12, 12, 38] : [-12, 12].slice(0, m); for (const x of candles) { box(g, '#f7f0dc', x - 2.5, -12, 5, 10, 1); glow(g, x, -16, 12, '#e3a72f', 0.9); flame(g, x, -16, 2.6 + Math.sin(T * 8 + x) * 0.4); }
      if (m >= 4) for (let i = 0; i < 4; i++) { const k = (T * 0.2 + i / 4) % 1; g.save(); g.globalAlpha *= (1 - k) * 0.9; glow(g, -30 + i * 20, -20 - k * 60, 10, '#cfeaff', 1); g.restore(); }
    },
    altar(g, m, T) {
      for (let i = 0; i < Math.min(3, m); i++) box(g, i % 2 ? '#eee9db' : '#d5cfc0', -42 + i * 8, -12 - i * 9, 84 - i * 16, 11, 3);
      const top = -3 - Math.min(3, m) * 9;
      if (m >= 2) for (const k of [-34, 34]) { column(g, '#eee9db', k - 4, top - 30, 8, 30); flame(g, k, top - 42 - Math.sin(T * 6 + k), 5); }
      poly(g, '#e3a72f', [[-13, top], [-9, top - 14], [9, top - 14], [13, top]], 1);
      const y = top - 30 - m * 2 + Math.sin(T * 1.5) * 3; glow(g, 0, y, 22 + m * 6, '#ffe58a', 0.9);
      starShape(g, 0, y, 9 + m * 2, '#d8952a', 4 + (m >= 3 ? 4 : 0), 0.45);
      if (m >= 3) { g.beginPath(); g.ellipse(0, y, 22 + m, 7, Math.sin(T * 0.6) * 0.3, 0, TAU); g.lineWidth = 2; g.strokeStyle = '#e3a72f'; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; }
      if (m >= 4) for (const k of [-1, 1]) poly(g, '#eee9db', [[k * 10, y], [k * 40, y - 22], [k * 32, y - 8], [k * 38, y - 4], [k * 24, y + 4]], 1);
    },
  };
  const tierOf = lvl => lvl >= 10 ? 4 : lvl >= 7 ? 3 : lvl >= 4 ? 2 : 1;
  function paintBuilding(g, key, lvl, x, y, size, t) {
    const T = t || 0;
    start(g, x, y, size / 108);
    if (!lvl || !BUILD[key]) {
      disc(g, '#c7a77a', 0, -12, 44, 15); g.setLineDash([7, 7]); g.strokeStyle = '#eee9db'; g.beginPath(); g.ellipse(0, -12, 36, 11, 0, 0, TAU); g.stroke(); g.setLineDash([]); g.strokeStyle = INK;
      for (const [a, b] of [[-38, -12], [38, -12], [0, -24], [0, 0]]) box(g, '#7a5136', a - 2.5, b - 10, 5, 11, 1);
      line(g, [[0, -12], [0, -42]], '#7a5136', 4); box(g, '#e3a72f', -16, -58, 32, 22, 4);
      line(g, [[-7, -47], [7, -47]], INK, 4, 0); line(g, [[0, -54], [0, -40]], INK, 4, 0);
    } else { shadow(g, 0, -3, 42, 0.22); BUILD[key](g, tierOf(lvl), T + hash(key) % 9); }
    g.restore();
  }
  // ---------- sprite cache: each pose frame is painted once, then blitted ----------
  const sprites = new Map(), LIMIT = 96 * 1024 * 1024, cache = { on: true, bytes: 0, count: 0, sprites };
  function blit(g, key, x, y, unit, box, paintAt, sy = 1, flash = false) { // unit = drawn units per art unit; box = [x0, x1, y0, y1] in art units
    const ds = deviceScale(g), px = Math.ceil(unit * ds * 100 / 8) * 8 / 100, id = key + '|' + px; // bitmap pixels per art unit, rounded up so blits only ever shrink
    let c = sprites.get(id);
    if (c) sprites.delete(id); // re-inserted below: the map order is the eviction order
    else {
      c = document.createElement('canvas'); c.width = Math.ceil((box[1] - box[0]) * px); c.height = Math.ceil((box[3] - box[2]) * px);
      const q = c.getContext('2d'); q.setTransform(px, 0, 0, px, -box[0] * px, -box[2] * px); paintAt(q); grain(q, 0.6);
      cache.bytes += c.width * c.height * 4;
    }
    sprites.set(id, c);
    for (const [old, v] of sprites) { if (cache.bytes <= LIMIT || v === c) break; sprites.delete(old); cache.bytes -= v.width * v.height * 4; v.width = 0; }
    cache.count = sprites.size;
    const w = c.width / px * unit, h = c.height / px * unit, dx = x + box[0] * unit, dy = y + box[2] * unit * sy;
    g.drawImage(c, dx, dy, w, h * sy);
    if (flash) { const op = g.globalCompositeOperation, a = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.55; g.drawImage(c, dx, dy, w, h * sy); g.globalCompositeOperation = op; g.globalAlpha = a; }
  }
  const pingpong = (i, n) => { const k = i % (2 * n - 2); return k < n ? k : 2 * n - 2 - k; }; // idle motion runs there and back, so it never jumps
  // which frame a pose shows, and the time that frame is painted at
  function frameOf(pose, walkPeriod) {
    const st = pose.state === 'dead' ? 'down' : pose.state || 'idle', t = Math.max(0, pose.t || 0);
    if (st === 'down' || still() && (st === 'idle' || st === 'walk')) return { st, i: 0, t: st === 'down' ? 1 : 0 };
    if (st === 'walk') { const n = Math.round(walkPeriod * 14), i = Math.floor(t / walkPeriod * n) % n; return { st, i, t: i * walkPeriod / n }; }
    if (st === 'attack') { const i = Math.min(8, Math.round(t * 13)); return { st, i, t: i / 13 }; }
    if (st === 'cast') { const n = Math.round(t * 12), i = n < 12 ? n : 4 + (n - 4) % 8; return { st, i, t: i / 12 }; }
    const i = pingpong(Math.floor(t * 5), 6); return { st: 'idle', i, t: i / 5 };
  }
  // bitmap bounds per state in art units, facing +x; wider for auras, reaching weapons and creatures
  const boxes_ = (idle, walk, attack, cast, down) => ({ idle, walk, attack, cast, down });
  const FIG = boxes_([-60, 82, -122, 10], [-58, 90, -125, 12], [-66, 122, -150, 44], [-68, 78, -166, 12], [-98, 104, -92, 44]);
  const AURA = boxes_([-80, 80, -134, 28], [-82, 82, -137, 28], [-86, 124, -158, 36], [-86, 86, -178, 30], [-96, 100, -90, 42]);
  const FOE = boxes_([-68, 82, -120, 12], [-70, 82, -122, 12], [-74, 112, -142, 24], [-68, 84, -152, 12], [-86, 90, -68, 35]);
  const BOSS = boxes_(AURA.idle, AURA.walk, [-82, 140, -151, 30], AURA.cast, [-76, 92, -80, 24]);
  function sprite(g, key, x, y, size, pose, walkPeriod, boxes, paintAt, reach) {
    const f = frameOf(pose, walkPeriod), face = pose.face < 0 ? -1 : 1, base = boxes[f.st] || boxes.idle, b = reach && f.st === 'attack' ? [base[0], 156, base[2], base[3]] : base, hurt = !!pose.hurt && f.st !== 'down', T = amb(pose.t);
    const jit = hurt && !still() ? Math.sin((pose.t || 0) * 60) * size * 0.03 : 0;
    blit(g, `${key}|${face}|${f.st}${f.i}`, x + jit, y, size / 100, face < 0 ? [-b[1], -b[0], b[2], b[3]] : b,
      q => paintAt(q, { state: f.st, t: f.t, face, flat: true }), f.st === 'idle' && !still() ? 1 + Math.sin(T * 2.8) * 0.016 : 1, hurt);
  }
  function soul(g, look = {}, cls, star, x, y, size, pose = {}) {
    if (!cache.on) return figure(g, soulFit(look, cls, star), x, y, size, pose);
    const tier = clamp(Math.round(star) || 1, 1, 7);
    sprite(g, `s${cls}${tier}.${look.skin}.${look.hair}.${look.sex}`, x, y, size, pose, TAU / 9, tier >= 5 ? AURA : FIG, (q, p) => figure(q, soulFit(look, cls, star), 0, 0, 100, p), cls === 'lancer');
  }
  function legend(g, key, x, y, size, pose = {}) {
    const k = typeof key === 'string' ? key : key.key;
    if (!cache.on) return figure(g, legendFit(k), x, y, size, pose);
    sprite(g, 'l' + k, x, y, size, pose, TAU / 9, legendDef(k).rar >= 2 ? AURA : FIG, (q, p) => figure(q, legendFit(k), 0, 0, 100, p), PROP[k]?.[0] === 'thrust');
  }
  function enemy(g, id, x, y, size, pose = {}) {
    if (!cache.on) return paintEnemy(g, id, x, y, size, pose);
    const boss = typeof id !== 'object' && !!globalThis.TowerData?.BOSSES?.[id];
    sprite(g, `e${typeof id === 'object' ? id.name : id}${enemyDef(id) ? '' : '?'}`, x, y, size, pose, TAU / 9.5, boss ? BOSS : FOE, (q, p) => paintEnemy(q, id, 0, 0, 100, p), enemyDef(id)?.look?.shape === 'humanoid');
  }
  function building(g, key, lvl, x, y, size, t) { // base centre at x, y; level 0 is a marked plot
    const T = amb(t), i = lvl && !still() ? pingpong(Math.floor(T * 7 + hash(key) % 14), 8) : 0, tier = lvl ? tierOf(lvl) : 0;
    if (!cache.on) return paintBuilding(g, key, lvl, x, y, size, T);
    blit(g, `b${key}${tier}.${i}`, x, y, size / 108, [-62, 62, -126, 32], q => paintBuilding(q, key, lvl, 0, 0, 108, i / 7 + hash(key) % 9));
  }
  // terraces, back to front, each its own sheet: [left, right, top, bottom] as fractions of the canvas, then its colour
  const LAND = {
    wide: [[0.17, 0.93, 0.26, 0.6, '#4f7a5c'], [0.045, 0.9, 0.44, 0.8, '#6d9257'], [0.03, 0.86, 0.71, 0.93, '#8fab5f']],
    tall: [[0.02, 0.98, 0.14, 0.45, '#4f7a5c'], [-0.02, 1.02, 0.315, 0.63, '#5f875a'], [-0.02, 1.02, 0.485, 0.8, '#76985a'], [0.03, 0.97, 0.655, 0.945, '#8fab5f']],
  };
  function island(g, W, H, L) {
    const sheets = LAND[L.tall ? 'tall' : 'wide'], P = L.at, q = L.s / 110, r = rng('land'), low = sheets.at(-1), up = (x, y, col, w = 1) => { g.save(); g.translate(x, y); g.scale(q * w, q * w); g.lineWidth = 3; col(); g.restore(); };
    // what holds it up: three torn sheets of earth
    for (const [k, col] of [[0, '#4a3140'], [0.05, '#6b4540'], [0.1, '#8d5f45']]) {
      const a = low[0] + k * 0.7, b = low[1] - k * 0.6, y = H * (low[3] - 0.03), n = 9, d = H * (L.tall ? 0.085 : 0.15) * (1 - k * 5.5), pts = [[W * a, y - 8]]; for (let i = 1; i < n; i++) pts.push([W * (a + (b - a) * i / n), y + d * (0.35 + 0.65 * Math.sin(i / n * Math.PI)) * (i % 2 ? 1 : 0.55 + r() * 0.2)]); pts.push([W * b, y - 8]); shape(g, col, pts);
    }
    for (const [i, [a, b, t, d, col]] of sheets.entries()) {
      const x0 = W * a, x1 = W * b, y0 = H * t, y1 = H * d, n = 7, top = [];
      for (let j = 0; j <= n; j++) top.push([x0 + (x1 - x0) * (0.06 + 0.88 * j / n), y0 + (Math.sin(j * 1.9 + i * 2.2) * 0.5 + 0.5) * H * 0.045 * (j % n ? 1 : 1.6)]);
      const p = [[x0, (y0 + y1) / 2]]; top.forEach((c, j) => p.push(j ? [(top[j - 1][0] + c[0]) / 2, Math.min(top[j - 1][1], c[1]) - H * 0.012, c[0], c[1]] : [x0 + (x1 - x0) * 0.005, y0 + H * 0.05, c[0], c[1]]));
      p.push([x1, y0 + H * 0.05, x1, (y0 + y1) / 2], [x1 - 4, y1 - H * 0.02, x1 - (x1 - x0) * 0.08, y1], [(x0 + x1) / 2, y1 + H * 0.025, x0 + (x1 - x0) * 0.07, y1 - H * 0.008], [x0 + 2, y1 - H * 0.03, x0, (y0 + y1) / 2]);
      shape(g, col, p);
      // trees and grass that belong to this sheet, away from the buildings
      for (let j = 0; j < 46; j++) {
        const x = lerp(x0, x1, 0.05 + r() * 0.9), y = lerp(y0 + H * 0.06, y1 - H * 0.02, r()), hue = r(); if (y > H * (sheets[i + 1]?.[2] ?? 9) || Object.values(P).some(c => Math.abs(c.x - x) < L.w * 0.72 && y > c.y - L.h * 0.9 && y < c.y + L.s * 0.3)) continue;
        if (j % 4 === 0) up(x, y, () => { line(g, [[0, 0], [0, -14]], '#5e3d2b', 4); if (hue < 0.5) for (const [w, h] of [[15, -10], [12, -22], [8, -33]]) poly(g, hue < 0.25 ? '#2f5f55' : '#3c7350', [[-w, h], [0, h - 17], [w, h]]); else blob(g, hue < 0.8 ? '#4c7547' : '#c08a22', 0, -26, 13, 15); }, 0.9 + hue * 0.35);
        else if (j % 4 === 1) up(x, y, () => { for (const k of [-5, 0, 5]) { line(g, [[k, 0], [k, -5]], '#3c7350', 1.3, 0); disc(g, ['#b8392b', '#eee9db', '#e3a72f'][Math.floor(hue * 3)], k, -7, 2.6, 2.6, 0, false); } });
        else up(x, y, () => { for (const k of [-4, 0, 4]) line(g, [[k * 0.5, 0], [k, -7 + Math.abs(k) * 0.5]], dk(col, 0.22), 2, 0); });
      }
    }
    for (const e of PATHS[L.tall ? 'tall' : 'wide'].split(' ')) { const [a, b] = e.split('-').map(k => P[k]), up = L.s * 0.02, bend = (a.x < b.x ? 1 : -1) * L.s * 0.12; line(g, [[a.x, a.y + up], [(a.x + b.x) / 2 + bend, (a.y + b.y) / 2 + L.s * 0.1, b.x, b.y + up]], '#d9c391', Math.max(5, L.s * 0.085), 1); }
  }
  function sanctum(g, build = {}, W, H, t) {
    const L = sanctumLayout(W, H), T = amb(t), ds = deviceScale(g), u = Math.min(W, H) / 560;
    const sky = cached('sanctum-sky', W, H, ds, c => { rect(c, '#2f6f78', 0, 0, W, H); for (const [y, col] of [[0.3, '#3b7f85'], [0.52, '#4f9291'], [0.74, '#6ea69c']]) { const p = [[-9, H * y]]; for (let i = 0; i < 6; i++) p.push([W * (i + 0.5) / 6, H * (y + (i % 2 ? 0.06 : -0.06)), W * (i + 1) / 6 + (i === 5 ? 9 : 0), H * (y + (i % 3 - 1) * 0.012)]); shape(c, col, [...p, [W + 9, H + 9], [-9, H + 9]]); } });
    const land = cached('sanctum-land', W, H, ds, c => island(c, W, H, L));
    g.save(); g.drawImage(sky, 0, 0, W, H); g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
    // the sun and the clouds hang on threads, as they do in a paper theatre
    const hang = (key, x, y, s, draw, i) => { const dx = Math.sin(T * 0.5 + i * 1.7) * 4 * u; g.strokeStyle = 'rgba(238,233,219,.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, -4); g.lineTo(x + dx, y); g.stroke(); blit(g, 'hang-' + key, x + dx, y, s, [-60, 60, -42, 42], q => { start(q, 0, 0, 1); draw(q); q.restore(); }); g.strokeStyle = INK; g.lineWidth = 3; };
    const puff = q => { for (const [x, y, r] of [[-28, 5, 17], [27, 6, 19], [4, -6, 25]]) disc(q, '#e4e6da', x, y, r, r * 0.8); box(q, '#e4e6da', -36, 6, 74, 15, 6); };
    if (!L.tall) hang('sun', W * 0.085, H * 0.17, 1.15 * u, q => { starShape(q, 0, 0, 38, '#cf7a2c', 12, 0.74); disc(q, '#e3a72f', 0, 0, 26); for (const k of [-8, 8]) disc(q, INK, k, -3, 2.3, 3, 0, false); path(q, [[-7, 7], [0, 13, 7, 7]], false); q.lineWidth = 2.2; q.stroke(); }, 0);
    for (const [i, [x, y, s]] of (L.tall ? [[0.1, 0.05, 0.75], [0.66, 0.045, 0.85]] : [[0.21, 0.12, 0.95], [0.72, 0.1, 0.85], [0.955, 0.22, 1.05]]).entries()) hang('cloud', W * x, H * y, s * u, puff, i + 1);
    g.translate(0, Math.sin(T * 0.7) * 1.5);
    g.drawImage(land, 0, 0, W, H);
    for (const k of Object.keys(L.at).sort((a, b) => L.at[a].y - L.at[b].y)) building(g, k, k === 'gate' ? 1 : build[k] || 0, L.at[k].x, L.at[k].y, L.s * 0.98, t);
    g.restore();
  }

  // ---------- cards, gear, the clerk ----------
  const fit2d = canvas => { // draw at the element's on-screen size, sharp on dense displays
    const dpr = Math.min(2.5, globalThis.devicePixelRatio || 1), w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    if (canvas.clientWidth) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      if (canvas.clientWidth !== w) { canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; } // no CSS size: the attributes set the layout, so pin it
    }
    const g = canvas.getContext('2d'); g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0); g.clearRect(0, 0, w, h); g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
    return { g, w, h };
  };
  function frame(g, w, h, col, n) { // a card mount in the colour of the stars, with paper corners from five up
    const b = Math.max(3, w * 0.04), q = b * 0.25;
    g.beginPath(); g.rect(-9, -9, w + 18, h + 18); path2(g, [[b + q, b], [w - b, b + q], [w - b - q, h - b], [b, h - b - q]]); g.fillStyle = col; lift(g); g.fill('evenodd'); lay(g);
    if (n >= 5) for (const [x, y, u, v] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) poly(g, '#e3a72f', [[x, y], [x + u * b * 4, y], [x, y + v * b * 4]]);
  }
  const path2 = (g, pts) => { pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); };
  function face(canvas, o) { // somebody on Earth, for a letter: { skin, hair, style, sex, shirt } as colours
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height; g.clearRect(0, 0, w, h); g.fillStyle = '#8fb3ad'; g.fillRect(0, 0, w, h);
    start(g, w * 0.5, h * 0.52, w / 58); disc(g, '#dfe4d4', 9, -8, 23); poly(g, o.shirt, [[-24, 40], [-20, 20, -7, 15], [7, 15], [20, 20, 24, 40]]); head(g, { ...o, mood: 1 }); g.restore(); grain(g, 0.8);
  }
  function portrait(canvas, champ) {
    const { g, w, h } = fit2d(canvas), star = clamp(Math.round(champ.star) || 1, 1, 7), col = STAR[star - 1];
    const isLegend = champ.kind === 'legend' || champ.legend, key = champ.key || champ.legend, lg = isLegend ? legendFit(key) : null;
    // a little stage set: sky, a moon, two hills
    const u = w / 100; g.fillStyle = mix(col, '#e4ebe4', 0.62); g.fillRect(0, 0, w, h);
    start(g, 0, 0, u); disc(g, mix(col, '#f6f0dc', 0.82), 68, 34, 27); g.restore();
    start(g, 0, h, u); poly(g, mix(col, '#e4ebe4', 0.3), [[-9, -52], [18, -72, 44, -50], [78, -30, 109, -56], [109, 9], [-9, 9]]); poly(g, mix(col, INK, 0.18), [[-9, -22], [30, -46, 60, -26], [84, -14, 109, -30], [109, 9], [-9, 9]]); g.restore();
    const size = Math.min(w * 1.18, h * 0.98), fit = lg || soulFit(champ.look, champ.cls, star);
    const morale = champ.morale ?? 70, mood = morale < 25 ? -1 : morale < 50 ? 0 : morale >= 85 ? 2 : 1;
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    figure(g, { ...fit, mood }, w * 0.46, h * 0.47 + size * 0.745, size, { state: 'bust', t: 0 });
    g.restore();
    if (morale < 25) { g.fillStyle = 'rgba(30,50,90,.22)'; g.fillRect(0, 0, w, h); }
    frame(g, w, h, col, star); grain(g);
  }
  const RAR = ['#8d979d', '#5a8a52', '#3a7396', '#7d5592', '#cf7a2c'];
  function gear(canvas, item) {
    const { g, w, h } = fit2d(canvas), rar = clamp(item?.rar || 0, 0, 4), col = RAR[rar], s = Math.min(w, h) / 100;
    g.fillStyle = mix(col, '#e4ebe4', 0.6); g.fillRect(0, 0, w, h);
    start(g, w / 2, h / 2, s);
    disc(g, mix(col, '#f6f0dc', 0.8), 0, 0, 38);
    const name = `${item?.base || ''} ${item?.name || ''}`.toLowerCase(), tier = 2 + rar + (item?.unique ? 1 : 0), accent = item?.unique ? '#b8392b' : col;
    if (item?.slot === 'armor') {
      const robe = /robe|coat|cloak|vest|shirt|apron/.test(name), m = rar >= 4 ? '#d8952a' : rar >= 2 ? '#bfc8c8' : '#93633f';
      poly(g, robe ? mix(accent, '#eee9db', 0.2) : m, robe ? [[-14, -32], [14, -32], [34, -16], [26, -4], [18, -10], [26, 34], [-26, 34], [-18, -10], [-26, -4], [-34, -16]] : [[-30, -30], [-12, -32], [0, -20, 12, -32], [30, -30], [34, -8, 24, 4], [20, 28, 0, 34], [-20, 28, -24, 4], [-34, -8, -30, -30]], 1);
      line(g, [[0, -20], [0, 30]], robe ? accent : dk(m, 0.2), 3, 0); if (!robe) for (const k of [-1, 1]) blob(g, accent, k * 28, -24, 13, 10, 1);
      if (rar >= 1) disc(g, accent, 0, -6, 4 + rar);
    } else if (item?.slot === 'charm') {
      line(g, [[-26, -40], [-20, -8, 0, -6], [20, -8, 26, -40]], rar >= 3 ? '#d8952a' : '#7a5136', 3, 2);
      const m = rar >= 3 ? '#d8952a' : '#bfc8c8';
      if (/ring|band/.test(name)) { g.beginPath(); g.arc(0, 14, 18, 0, TAU); g.lineWidth = 6; g.strokeStyle = m; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; disc(g, accent, 0, -6, 8); }
      else if (/coin|medal|token|badge/.test(name)) { disc(g, m, 0, 14, 22); starShape(g, 0, 14, 13, accent); }
      else { poly(g, m, [[0, -8], [23, 11], [0, 36], [-23, 11]], 1); poly(g, accent, [[0, 0], [13, 12], [0, 27], [-13, 12]], 1); disc(g, '#ffffff', -4, 8, 3, 3, 0, false); }
    } else {
      const kind = /bow/.test(name) ? 'bow' : /spear|lance|pike|halberd|fork/.test(name) ? 'spear' : /dagger|knife|shiv|fang/.test(name) ? 'dagger' : /moon|oracle|orb|lens/.test(name) ? 'moon' : /rod|censer|mend/.test(name) ? 'rod' : /staff|wand|torch|ember/.test(name) ? 'staff' : /pin|hammer|mace|club/.test(name) ? 'pin' : 'sword';
      const off = { bow: [-7, 0, 1.15], spear: [-14, 17, 0.82], dagger: [-9, 12, 1.7], staff: [-13, 14, 0.95], rod: [-13, 14, 0.95], moon: [-13, 14, 0.95], pin: [-10, 12, 1.6], sword: [-14, 17, 1.05] }[kind];
      g.translate(off[0], off[1]); g.rotate(0.7); g.scale(off[2], off[2]); weapon(g, kind, clamp(tier, 2, 7), accent, 1);
    }
    g.restore();
    for (let i = 0; i < rar; i++) { start(g, w / 2 + (i - (rar - 1) / 2) * 13 * s, h - 11 * s, s); starShape(g, 0, 0, 7, '#e3a72f'); g.restore(); }
    frame(g, w, h, col, item?.unique ? 5 : 0); grain(g);
  }
  function ledger(canvas, mood = 'neutral') { // the celestial clerk: too much paper, not enough eternity
    const { g, w, h } = fit2d(canvas), s = Math.min(w, h) / 120;
    if (!['neutral', 'amused', 'tired', 'worried', 'proud', 'dry', 'sharp', 'warm'].includes(mood)) mood = 'neutral'; // 'plain' lands here
    g.fillStyle = '#6f9a98'; g.fillRect(0, 0, w, h); start(g, w / 2, h / 2, Math.min(w, h) / 120); disc(g, '#dfe4d4', 14, -14, 46); g.restore();
    start(g, w / 2, h / 2 + 60 * s, s);
    const paper = (x, y, a, pw = 30) => { g.save(); g.translate(x, y); g.rotate(a); box(g, '#efe9d6', -pw / 2, -4, pw, 7, 1); line(g, [[-pw / 2 + 4, -1], [pw / 2 - 8, -1]], '#a99c82', 1, 0); g.restore(); };
    for (const k of [-1, 1]) poly(g, '#eee9db', [[k * 22, -40], [k * 40, -74, k * 62, -66], [k * 52, -56], [k * 58, -48], [k * 44, -42], [k * 46, -32], [k * 24, -26]], 1);
    poly(g, '#5a5c68', [[-36, 4], [-30, -36, -12, -46], [12, -46], [30, -36, 36, 4]], 1);
    shape(g, '#eee9db', [[-11, -46], [0, -28], [11, -46]]); shape(g, '#b8392b', [[-4, -40], [4, -40], [6, -18], [0, -10], [-6, -18]]);
    const droop = { tired: 4, worried: -2, proud: -3 }[mood] || 0, ty = -72 + (mood === 'tired' ? 3 : 0);
    g.save(); g.translate(0, ty); g.rotate(mood === 'tired' ? 0.09 : mood === 'proud' ? -0.05 : 0);
    blob(g, '#f6d3b8', 0, 0, 27, 29, 1); for (const k of [-1, 1]) disc(g, '#f6d3b8', k * 27, 4, 5, 7);
    for (const [x, y, r] of [[-24, -16, 10], [-14, -28, 11], [3, -31, 12], [19, -24, 11], [26, -10, 8]]) disc(g, '#d9dde0', x, y, r);
    const ey = 0, shut = mood === 'amused' || mood === 'warm', lids = mood === 'tired' || mood === 'dry';
    for (const k of [-1, 1]) {
      disc(g, '#e8fbff', k * 11, ey + 1, 10.5, 10);
      if (shut) line(g, [[k * 11 - 5, ey + 2], [k * 11, ey - 4, k * 11 + 5, ey + 2]], INK, 2.5, 0);
      else { disc(g, INK, k * 11 + 1, ey + 2, 3, lids ? 2 : 3.5, 0, false); if (lids) line(g, [[k * 11 - 9, ey - 1], [k * 11 + 9, ey - 1]], INK, 2.5, 0); if (mood === 'tired') line(g, [[k * 11 - 5, ey + 9], [k * 11 + 5, ey + 9]], '#b98a78', 2, 0); }
      const lift = mood === 'dry' && k > 0 ? -6 : 0; line(g, [[k * 3, -13 + lift + (mood === 'worried' ? -4 : mood === 'amused' || mood === 'warm' ? -3 : mood === 'sharp' ? 4 : 0)], [k * 20, -13 + lift + (mood === 'sharp' ? -4 : droop)]], '#8d979d', 4, 0);
    }
    line(g, [[-1, 0], [1, 0]], INK, 2, 0);
    g.beginPath();
    if (mood === 'worried') { g.moveTo(-8, 20); g.quadraticCurveTo(-3, 14, 0, 18); g.quadraticCurveTo(4, 21, 8, 16); }
    else if (mood === 'amused' || mood === 'proud' || mood === 'warm') { g.moveTo(-10, 14); g.quadraticCurveTo(0, 26, 10, 14); }
    else if (mood === 'tired' || mood === 'sharp') { g.moveTo(-6, 18); g.lineTo(7, 17); } else if (mood === 'dry') { g.moveTo(-7, 18); g.lineTo(3, 18); g.lineTo(8, 15); } else { g.moveTo(-6, 17); g.quadraticCurveTo(0, 20, 7, 16); }
    g.stroke();
    if (mood === 'worried') shape(g, '#9fd9e6', [[24, -10], [30, 1, 25, 5], [19, 1, 24, -10]]);
    if (mood === 'warm') for (const k of [-1, 1]) disc(g, 'rgba(214,38,34,.3)', k * 18, 13, 5, 3.5, 0, false);
    g.restore();
    g.save(); g.translate(mood === 'tired' ? 13 : 4, -112 + (mood === 'proud' ? -4 : 0)); g.rotate(mood === 'proud' ? 0 : 0.22); g.beginPath(); g.ellipse(0, 0, 21, 5.5, 0, 0, TAU); g.lineWidth = 3.5; g.strokeStyle = '#e3a72f'; g.stroke(); g.restore(); g.strokeStyle = INK; g.lineWidth = 3;
    box(g, '#7a5136', -62, -6, 124, 14, 3);
    for (let i = 0; i < (mood === 'proud' ? 5 : 8); i++) paper(-39 + (i % 3) * 2 - 1, -9 - i * 6.5, (i % 3 - 1) * 0.05);
    for (let i = 0; i < 4; i++) paper(40 - (i % 2) * 3, -9 - i * 6.5, (i % 2 - 0.5) * 0.12, 26);
    line(g, [[14, -10], [27, -34]], '#5a5c68', 2, 1.5); shape(g, '#eee9db', [[19, -18], [22, -40, 34, -46], [36, -30, 22, -18]]);
    disc(g, '#f6d3b8', 14, -11, 6); disc(g, '#f6d3b8', -15, -7, 6);
    if (mood === 'tired') { box(g, '#eee9db', -6, -20, 11, 12, 2); line(g, [[5, -17], [10, -14, 5, -11]], '#eee9db', 2, 1.5); }
    if (mood === 'proud') starShape(g, -20, -30, 8, '#d8952a');
    g.restore();
  }

  // ---------- effects ----------
  function fx(...a) { raised = false; try { return burst(...a); } finally { raised = true; } }
  function burst(g, kind, x, y, k, size = 60) { // k 0..1 through the effect's life; size is roughly its radius
    k = clamp(k); const out = 1 - (1 - k) * (1 - k), fade = k > 0.6 ? (1 - k) / 0.4 : 1;
    start(g, x, y, size / 60); g.globalAlpha *= fade;
    const ring = (r, col, w = 5) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = w + 3; g.stroke(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; };
    const burstBits = (n, col, d, r, seed = 0) => { for (let i = 0; i < n; i++) { const a = i * TAU / n + seed + (i % 3) * 0.13; spark(g, Math.cos(a) * d * (0.7 + (i % 3) * 0.2), Math.sin(a) * d * (0.7 + (i % 3) * 0.2), r * (1 - k * 0.6), col); } };
    switch (kind) {
      case 'slash': { const a = -2.4 + out * 3.4; g.beginPath(); g.arc(0, 0, 55, a - 1.6, a); g.arc(-6, 8, 40, a - 0.15, a - 1.5, true); paint(g, '#f5f9fc'); if (k > 0.3) burstBits(5, '#e3a72f', out * 52, 8, 0.4); break; }
      case 'arrow': { line(g, [[-70 + out * 45, 0], [-20 + out * 20, 0]], '#f5f9fc', 3, 1.5); if (k < 0.45) arrow(g, -18 + k * 55, 0, '#b8392b'); else burstBits(7, '#ffe9a8', (k - 0.45) * 80, 10); break; }
      case 'fire': { glow(g, 0, 0, 70 * (0.5 + out), '#dd7a2c', 0.9); disc(g, '#e3a72f', 0, 0, 30 * (1 - k), 30 * (1 - k), 0, false); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; flame(g, Math.cos(a) * out * 36, Math.sin(a) * out * 24 - k * 26, 13 * (1 - k * 0.6)); } break; }
      case 'ice': { glow(g, 0, 0, 62, '#bfefff', 0.8); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6 + 0.2); poly(g, '#d3f2ff', [[-7, -10], [0, -18 - out * 40], [7, -10], [0, -3]], 1); g.restore(); } spark(g, 0, 0, 16 * (1 - k) + 4, '#ffffff'); break; }
      case 'heal': { glow(g, 0, 0, 58, '#7d9a52', 0.9); for (let i = 0; i < 6; i++) { const px = -32 + i * 13, py = 24 - out * (38 + (i % 3) * 18), q = 7 + (i % 2) * 3; shape(g, i % 2 ? '#7d9a52' : '#f5f9fc', [[px - 2.5, py - q], [px + 2.5, py - q], [px + 2.5, py - 2.5], [px + q, py - 2.5], [px + q, py + 2.5], [px + 2.5, py + 2.5], [px + 2.5, py + q], [px - 2.5, py + q], [px - 2.5, py + 2.5], [px - q, py + 2.5], [px - q, py - 2.5], [px - 2.5, py - 2.5]]); } break; }
      case 'smite': { const w = 26 * (1 - k) + 4; glow(g, 0, -40, 90, '#ffe58a', 0.9); if (k < 0.7) { poly(g, '#e3a72f', [[-w * 0.6, -400], [w * 0.6, -400], [w * 0.3, -120], [w, -110], [w * 0.2, 0], [-w * 0.6, -86], [-w * 0.1, -96]], 1); path(g, [[-w * 0.2, -400], [w * 0.2, -400], [w * 0.05, -110], [w * 0.4, -100], [0, -12], [-w * 0.2, -92]]); paint(g, '#ffffff', false); } g.save(); g.scale(1, 0.35); ring(out * 66, '#e3a72f', 7); g.restore(); burstBits(9, '#e3a72f', out * 60, 10); break; }
      case 'ward': { const r = 46 * Math.min(1, out * 1.6); g.save(); g.globalAlpha *= 0.4; disc(g, '#7fd8ff', 0, 0, r, r * 1.05, 0, false); g.restore(); ring(r, '#7fd8ff', 4); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + k * 2; starShape(g, Math.cos(a) * r, Math.sin(a) * r, 6, '#f5f9fc', 3); } line(g, [[-r * 0.55, -r * 0.2], [-r * 0.35, -r * 0.6, 0, -r * 0.68]], '#ffffff', 5, 0); break; }
      case 'burst': { ring(out * 58, '#e3a72f', 8 * (1 - k) + 2); if (k < 0.4) starShape(g, 0, 0, 34 * (1 - k), '#f5f9fc', 8, 0.5); burstBits(10, '#dd7a2c', out * 66, 11, 0.3); break; }
      case 'blood': { for (let i = 0; i < 11; i++) { const a = -Math.PI + i * 0.31, d = out * (26 + (i % 4) * 12); disc(g, i % 3 ? '#b8392b' : '#8f1512', Math.cos(a) * d, Math.sin(a) * d * 0.8 + k * k * 55, (3 + i % 3 * 2) * (1 - k * 0.5)); } break; }
      case 'levelup': { glow(g, 0, 0, 70, '#e3a72f', 0.9); for (let i = 0; i < 3; i++) { const py = 26 - out * 66 + i * 17; poly(g, '#e3a72f', [[-22, py], [0, py - 17], [22, py], [22, py + 9], [0, py - 8], [-22, py + 9]], 1); } burstBits(8, '#f5f9fc', out * 62, 8, k); break; }
      case 'soul': { const py = 10 - out * 85, sway = Math.sin(k * 9) * 12; glow(g, sway, py, 44, '#cfeaff', 1); shape(g, '#eaf7ff', [[sway - 13, py], [sway - 14, py - 18, sway, py - 17], [sway + 14, py - 18, sway + 13, py], [sway + 6, py + 12, sway - Math.sin(k * 9 + 1) * 14, py + 30], [sway - 8, py + 14, sway - 13, py]]); for (const e of [-5, 5]) disc(g, INK, sway + e, py - 3, 2.2, 3.2, 0, false); g.beginPath(); g.ellipse(sway, py - 26, 10, 3, 0, 0, TAU); g.strokeStyle = '#e3a72f'; g.stroke(); break; }
      default: burstBits(8, '#e3a72f', out * 48, 9);
    }
    g.restore();
  }

  // ---------- the Call: a beam from the sky ----------
  function pillar(g, W, H, k, star = 1) { // k 0..1; five stars and up hush before they break
    k = clamp(k); const n = clamp(Math.round(star) || 1, 1, 7), col = STAR[n - 1], big = n >= 5, T = still() ? 0 : k * 9;
    const cx = W / 2, fy = H * 0.8, R = Math.min(W, H), hit = big ? 0.78 : 0.7;
    const hush = big && k > 0.64 && k < hit ? clamp((k - 0.64) / 0.04) : 0, after = clamp((k - hit) / (1 - hit)), build = clamp(k / 0.62);
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = mix('#2a5a74', '#0d151c', clamp(build * 0.8 + hush * 0.5)); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) spark(g, ((i * 0.618) % 1) * W, ((i * 0.414) % 1) * fy * 0.9, 1 + (i % 3), 'rgba(255,255,255,.7)', false);
    if (big && !still() && k > 0.4 && k < hit) g.translate(Math.sin(k * 700) * R * 0.004 * build, Math.cos(k * 530) * R * 0.004 * build);
    g.fillStyle = '#2a2233'; g.beginPath(); g.ellipse(cx, fy + R * 0.34, W * 0.75, R * 0.34, 0, 0, TAU); g.fill();
    const ring = clamp(k / 0.25);
    g.save(); g.translate(cx, fy); g.scale(1, 0.3); g.rotate(T * (0.3 + build)); g.strokeStyle = col; g.lineWidth = R * 0.008 + 1;
    for (const q of [0.3, 0.24]) { g.beginPath(); g.arc(0, 0, R * q * ring, 0, TAU * ring); g.stroke(); }
    for (let i = 0; i < 3 + Math.min(n, 5); i++) { g.rotate(TAU / (3 + Math.min(n, 5))); starShape(g, 0, -R * 0.27 * ring, R * 0.022, col, 4, 0.4, 0, false); }
    g.restore();
    const bw = R * (0.012 + 0.11 * build * build) * (1 - hush * 0.93) * (1 + Math.sin(k * 90) * 0.06) + R * after * (big ? 0.5 : 0.22) * (1 - after);
    const head = fy * clamp(k / 0.18);
    for (const [q, c, a] of [[2.6, col, 0.22], [1.6, col, 0.55], [1, col, 1], [0.45, '#ffffff', 0.95]]) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(cx - bw * q * 0.45, 0); g.lineTo(cx + bw * q * 0.45, 0); g.lineTo(cx + bw * q, head); g.lineTo(cx - bw * q, head); g.fill(); }
    g.globalAlpha = 1;
    glow(g, cx, head, R * (0.12 + build * 0.22 + after * 0.3) * (1 - hush * 0.7), col, 1);
    if (!hush && k < hit) for (let i = 0; i < 18 + n * 6; i++) { // motes spiralling into the light
      const p = (k * 2.4 + i * 0.137) % 1, a = i * 2.4 + p * 5, d = R * 0.48 * (1 - p);
      g.globalAlpha = p * build; spark(g, cx + Math.cos(a) * d, fy - p * R * 0.18 + Math.sin(a) * d * 0.35, R * 0.006 + (i % 3) * R * 0.003, i % 4 ? col : '#ffffff', false);
    }
    g.globalAlpha = 1;
    if (hush) { // the sky cracks
      g.lineWidth = R * 0.006 + 1; g.strokeStyle = '#ffffff'; const r = rng('crack' + n), reach = clamp((k - 0.66) / (hit - 0.66));
      for (let i = 0; i < 6 + n; i++) { let a = i * TAU / (6 + n) + r() * 0.4, px = cx, py = fy * 0.55; g.beginPath(); g.moveTo(px, py); for (let j = 0; j < 4; j++) { const d = R * 0.11 * reach; a += (r() - 0.5) * 0.9; px += Math.cos(a) * d; py += Math.sin(a) * d; g.lineTo(px, py); } g.stroke(); }
      disc(g, '#ffffff', cx, fy * 0.55, R * 0.012 * (1 + reach * 2 + Math.sin(k * 300) * 0.3), undefined, 0, false);
    }
    if (after > 0) {
      const out = 1 - (1 - after) ** 3, oy = fy * 0.55;
      g.save(); g.translate(cx, oy); g.rotate(still() ? 0 : after * 0.5); g.globalAlpha = 0.6 * (1 - after * 0.6);
      for (let i = 0; i < 8 + n * 2; i++) { g.rotate(TAU / (8 + n * 2)); g.fillStyle = i % 2 && n >= 6 ? '#ffffff' : col; g.beginPath(); g.moveTo(0, 0); const far = Math.hypot(W, H) * 1.2 * out; g.lineTo(-far * 0.045, -far); g.lineTo(far * 0.045, -far); g.fill(); }
      g.restore(); g.globalAlpha = 1;
      for (const lag of big ? [0, 0.18, 0.36] : [0]) { const q = clamp((after - lag) / (1 - lag)); if (q <= 0) continue; g.globalAlpha = 1 - q; g.lineWidth = R * 0.03 * (1 - q) + 2; g.strokeStyle = lag ? col : '#ffffff'; g.beginPath(); g.arc(cx, oy, R * (0.08 + 0.75 * q), 0, TAU); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = INK; g.lineWidth = Math.max(2, R * 0.008);
      for (let i = 0; i < n * 9; i++) { const a = i * 2.39996, d = R * out * (0.15 + ((i * 0.7549) % 1) * 0.55); starShape(g, cx + Math.cos(a) * d, oy + Math.sin(a) * d + after * after * R * 0.18, R * 0.016 * (1.4 - after), i % 3 ? col : '#ffffff', 4 + (i % 2), 0.45, a + T); }
      if (n >= 3) { g.globalAlpha = clamp(after * 3); for (let i = 0; i < n; i++) starShape(g, cx + (i - (n - 1) / 2) * R * 0.085, fy * 0.55 - Math.sin((i + 0.5) / n * Math.PI) * R * 0.04, R * 0.042 * clamp(after * n * 1.2 - i * 0.6), '#e3a72f'); g.globalAlpha = 1; }
      g.fillStyle = `rgba(255,255,255,${clamp(1 - after * 6) * (big ? 1 : 0.7)})`; g.fillRect(-R, -R, W + 2 * R, H + 2 * R);
    }
    g.restore();
  }

  // ---------- icons ----------
  const P_ = (d, fill = 'none', w = 1.8) => `<path d="${d}" fill="${fill}" stroke="${fill === 'none' ? INK : 'rgba(255,255,255,.38)'}" stroke-width="${fill === 'none' ? w : Math.min(w, 0.9)}"/>`; // cut paper, like everything else
  const C_ = (x, y, r, fill, w = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${fill === INK ? 'none' : 'rgba(255,255,255,.38)'}" stroke-width="${Math.min(w, 0.9)}"/>`;
  const L_ = (d, col = INK, w = 2.2) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  const Y = '#e3a72f', R_ = '#b8392b', SEA = '#2a7f86', LF = '#7d9a52', PL = '#7d5592', OR = '#cf6d2e', ST_ = '#bfc8c8', CR = '#efe9d6', BR = '#93633f';
  const STAR_D = 'M12 2.5l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4-5.7-3.2-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z', HEART = 'M12 20.5C5 15.5 3 12 3 8.8 3 6 5.2 4 7.6 4c2 0 3.5 1.2 4.4 2.8C12.9 5.2 14.4 4 16.4 4 18.8 4 21 6 21 8.8c0 3.200-2 6.7-9 11.7z';
  const SHIELD = 'M4 4.5c3 .2 5.500-.7 8-2 2.5 1.3 5 2.2 8 2v7c0 5-3.500 8.300-8 10-4.500-1.700-8-5-8-10z', SWORD = 'M20.5 3.500l-1 5.200-8.300 8.3-4.200-4.2 8.3-8.300z';
  const ICONS = {
    faith: P_('M12 2c3 4 6.500 7 6.500 11.500a6.5 6.5 0 0 1-13 0C5.500 10 8 8.500 9 6c1.500 1 2 2 2 3.500C12.500 8 12.800 5 12 2z', Y) + P_('M12 12c1.500 2 3 3 3 4.800a3 3 0 0 1-6 0C9 15 11 14 12 12z', OR, 1.4),
    essence: P_('M9 2.500h6M10 2.500v6L4.500 18c-1 2 .3 3.500 2.300 3.500h10.4c2 0 3.300-1.500 2.300-3.500L14 8.500v-6', CR) + P_('M7.200 14h9.600l2.2 4c.6 1.300-.2 2.200-1.500 2.200h-11c-1.300 0-2.100-.9-1.500-2.200z', LF, 1.3),
    ore: P_('M3 17l3-8 6-5 7 4 2 8-6 5H8z', '#8d8a80') + P_('M6 9l6 3 7-4-7-4zM12 12l1 9', ST_, 1.4) + C_(16, 15, 2, OR, 1.2),
    sigil: C_(12, 12, 9.500, R_) + P_('M12 5.500l1.8 4.700 4.7 1.8-4.700 1.8-1.8 4.700-1.8-4.700-4.700-1.8 4.700-1.8z', Y, 1.3),
    echo: C_(12, 12, 3.5, PL) + L_('M6.500 6.500a7.800 7.8 0 0 0 0 11M17.500 6.500a7.800 7.8 0 0 1 0 11', PL, 2.4) + L_('M3.500 3.500a12 12 0 0 0 0 17M20.500 3.500a12 12 0 0 1 0 17', PL, 1.6),
    dust: P_('M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', '#9fe8ff') + P_('M18 13l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM18.500 2.500l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z', Y, 1.2),
    weapon: P_(SWORD, ST_) + P_('M4.500 11.500l8 8-2 1.500-8-8zM6.500 16l-3.500 3.500 1.500 1.500L8 17.500z', BR, 1.5),
    armor: P_('M4 4l5-1.500c1 2 5 2 6 0L20 4l1 6-2.500 1.500c0 5-3 9-6.500 10-3.500-1-6.500-5-6.500-10L3 10z', ST_) + C_(12, 11, 2.500, SEA, 1.3),
    charm: L_('M6 2.500C6 8 9 9.500 12 9.500S18 8 18 2.500', BR, 2) + P_('M12 9l6 6-6 7-6-7z', PL) + C_(10.500, 13.5, 1.1, '#fff', 0),
    warden: P_(SHIELD, '#2f5d86') + P_(STAR_D.replace(/[\d.]+/g, v => (+v * 0.55 + 5.4).toFixed(1)), Y, 1.3),
    blade: P_(SWORD, ST_) + L_('M4.500 12l7.500 7.500', R_, 3.5) + L_('M7 17l-3.500 3.500', INK, 3),
    lancer: L_('M3 21l12-12', BR, 3) + P_('M21.500 2.500l-2 9-3.5-3.500-3.500-3.500z', ST_) + P_('M11 13l-6-1 4 6z', '#2c8583', 1.3),
    hunter: L_('M6 3c10 1 15 6 15 15', BR, 3) + L_('M6 3l15 15', ST_, 1.2) + L_('M3 21L16 8', INK, 2) + P_('M18.500 5.500l-1 6-5-5z', LF, 1.4),
    ember: P_('M12 2c2 4 7 6.500 7 12.500a7 7 0 0 1-14 0c0-3 1.500-5 3-6.500.3 2 1 3 2 3.500C9.500 8 10 5 12 2z', OR) + P_('M12.500 12c1 2 3 3 3 5.500a3.500 3.500 0 0 1-7 0c0-2 2.500-3 4-5.500z', Y, 1.3),
    shade: P_('M12 2c6 2 9 7 9 13l-3 6-2-4H8l-2 4-3-6C3 9 6 4 12 2z', PL) + P_('M7 11c3-2 7-2 10 0l-1.500 5h-7z', INK) + C_(9.800, 12.800, 1, Y, 0) + C_(14.2, 12.800, 1, Y, 0),
    mender: P_('M8.500 3h7v5.500H21v7h-5.500V21h-7v-5.500H3v-7h5.500z', '#c65a74'),
    oracle: P_('M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z', CR) + C_(12, 12, 4.500, '#c08a22') + C_(12, 12, 1.8, INK, 0),
    brawler: P_('M4 9l3-4 4-1 3 1 4 0 3 4v6l-4 6H9l-5-5z', '#a8472f') + L_('M9 5v6M13 5v6M17 6v5', CR, 1.4) + P_('M5 14h9l1 3-3 1.500H7z', '#dcc48e'),
    digger: L_('M12 2v12', BR, 3) + L_('M8.500 2.500h7', BR, 2.600) + P_('M6 12h12l-1 6-5 5-5-5z', ST_),
    trapper: L_('M3 21l8-8', BR, 3) + C_(15, 9, 7.500, CR) + L_('M9.500 5l11 8M8.500 10l8 6M13 2.500l8 6M20 4l-8 11.500M16 2l-7 10M21.500 9l-6 7', BR, 1.1),
    piper: P_('M3 4h4v16H3z', '#c4975a') + P_('M7.500 4h4v13h-4z', BR) + P_('M12 4h4v10h-4z', '#c4975a') + P_('M16.500 4h4v7h-4z', BR) + P_('M2 8h20v3H2z', '#2f7f7a'),
    hp: P_(HEART, R_) + L_('M6.500 9c0-1.500 1-2.500 2.200-2.500', '#fff', 1.6),
    atk: P_('M20.500 3l-1 5-9 9-3.500-3.500 9-9zM5 12l7 7M6 17l-3 3 1.500 1.500 3-3z', ST_),
    def: P_(SHIELD, ST_) + L_('M12 6v12', SEA, 2.4),
    spd: P_('M13 2L5 13.500h5.500L9 22l10-12.500h-6z', Y),
    crit: C_(12, 12, 8, CR) + C_(12, 12, 3.500, R_) + L_('M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6', INK, 2),
    range: L_('M2 12h15', BR, 2.6) + P_('M22 12l-7-5v10z', ST_) + L_('M2 8l3 4-3 4M6 8l3 4-3 4', INK, 1.6),
    haste: C_(12, 13, 8.500, CR) + L_('M12 8v5l4 2M9.500 2h5', INK, 2) + L_('M1 8h3M1 17h3', SEA, 2),
    power: P_(STAR_D, OR) + P_('M13 7.500l-4 5.500h3l-1 4.500 4.500-6h-3z', Y, 1.1),
    earth: C_(12, 12, 9.500, SEA) + P_('M5 7c3 0 3-3 6-2s0 4 3 4 2 3-1 4-1 5-3 6-2-3-3-5-4 0-2-7zM17 14c2-1 3.500 0 3 1.5s-2 3-3.200 3-1.300-3.500.2-4.500z', LF, 1.3),
    sanctum: P_('M2.500 15h19l-4 3.500-3-.5-2.5 4-3-4.500-3.500 1z', BR, 1.5) + P_('M6 15V9l6-6 6 6v6z', CR) + P_('M4.500 10L12 2.500 19.500 10z', R_, 1.5) + P_('M10 15v-4h4v4z', BR, 1.2),
    stair: P_('M2.500 21v-4.500H7V12h4.500V7.500H16V3h5.500v18z', ST_) + P_('M18.500 3V1l4 1.5-4 1.5', R_, 1.2),
    champs: C_(7, 9, 3.3, '#ecbd97') + C_(17, 9, 3.3, '#b97b4e') + P_('M2 20c0-5 2-7 5-7s5 2 5 7z', SEA) + P_('M12 20c0-5 2-7 5-7s5 2 5 7z', LF) + C_(12, 7, 3.800, '#f6d3b8') + P_('M6.500 21.500c0-6 2.500-9 5.500-9s5.500 3 5.500 9z', R_) + P_('M9 3.5l1.500 1L12 2.500l1.500 2 1.5-1v2H9z', Y, 1),
    summon: P_('M9 2h6l2.500 16h-11z', Y, 1.4) + P_(STAR_D.replace(/[\d.]+/g, v => (+v * 0.6 + 4.8).toFixed(1)), CR, 1.3) + L_('M3 20.500c3 2 15 2 18 0', PL, 2.4),
    goals: C_(12, 12, 9.500, R_) + C_(12, 12, 6, CR, 1.2) + C_(12, 12, 2.500, R_, 1.2) + L_('M12 12l8-8M17 3.500V7h3.500', INK, 2),
    letters: P_('M2.500 5.500h19v13h-19z', CR) + L_('M3 6l9 7.500L21 6', INK, 1.8) + C_(12, 13.500, 3, R_, 1.3),
    close: L_('M5 5l14 14M19 5L5 19', 'currentColor', 3.4),
    back: L_('M14.500 4.500L7 12l7.500 7.5', 'currentColor', 3.4),
    lock: L_('M7.500 11V7.500a4.500 4.500 0 0 1 9 0V11', INK, 2.6) + P_('M4.500 10.500h15v11h-15z', Y) + L_('M12 14.5v3', INK, 2.4),
    star: P_(STAR_D, 'currentColor', 1.5),
    play: P_('M6 3.500L20 12 6 20.500z', 'currentColor'), pause: P_('M6 4h4.500v16H6zM13.500 4H18v16h-4.500z', 'currentColor', 1.4),
    fast: P_('M3 5l9 7-9 7zM12 5l9 7-9 7z', 'currentColor', 1.4),
    auto: L_('M19.500 9A8 8 0 0 0 5 9M4.500 15A8 8 0 0 0 19 15', 'currentColor', 2.8) + P_('M2.500 5.500l1.5 6 5.500-2.500zM21.500 18.500l-1.500-6-5.500 2.500z', 'currentColor', 1),
    smite: P_('M13 1.500L6 12h4.500l-2 10.500L19 10h-5l3-8.500z', Y),
    mend: P_(HEART, LF) + L_('M12 8v7M8.500 11.500h7', INK, 2.4),
    ward: P_(SHIELD, '#7fd8ff') + L_('M7.500 8c1.500 0 3-.6 4.5-1.400', '#fff', 1.8),
    slow: P_('M5 2.500h14M5 21.500h14M7 2.500c0 6 4 6.5 4 9.500s-4 3.500-4 9.500h10c0-6-4-6.500-4-9.500s4-3.5 4-9.500', CR) + P_('M9 19h6l-3-4z', Y, 1),
    inspire: P_('M4 9l11-6v15L4 13z', OR) + P_('M2.500 9h3v4h-3zM6 13.500l1.500 7H10l-1-6', Y, 1.4) + L_('M18 6l3-2M19 10.500h3.500M18 15l3 2', INK, 2),
    refuse: P_('M7 12.500V6a1.700 1.700 0 0 1 3.400 0v4V4a1.700 1.700 0 0 1 3.400 0v6-4.5a1.700 1.700 0 0 1 3.400 0V12l1.5-1.5c1.500-1.3 3.300.4 2 2L16 20c-1 1.5-2 2-4 2-3.500 0-5-3-5-9.500z', Y),
  };
  function icon(name) {
    const art = ICONS[name] || ICONS[{ slow_time: 'slow', slowtime: 'slow', refuseDeath: 'refuse', refuse_death: 'refuse', champions: 'champs', call: 'summon', tower: 'stair' }[name]] || C_(12, 12, 8, Y) + C_(12, 12, 2.5, INK, 0);
    return `<svg class="icn icn-${String(name).replace(/[^\w-]/g, '')}" viewBox="0 0 24 24" width="1.25em" height="1.25em" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false" style="vertical-align:-.28em">${art}</svg>`;
  }

  return { cache, grain, face, soul, legend, enemy, portrait, backdrop, sanctum, sanctumSpots, building, fx, icon, gear, ledger, pillar, STAR };
})();
globalThis.Art = Art; if (typeof module !== 'undefined') module.exports = Art;
