// Everything painted on a canvas. Reads the world from Sim, never changes it.
const Draw = (() => {
  const FAR = 1.2; // zoom at which buildings appear; further out a city is a marker
  const MARK = 7; // radius on screen of a city seen from far away
  const INK = '#2a2233', { CELL, SIZE, GRID, CITIES, CHAR, ox, oy } = Sim;
  const SKINS = ['#f6d3b8', '#ecbd97', '#d79f73', '#b97b4e', '#8a5634', '#5f3a25'];
  const HAIR = ['#1d1a1a', '#2f211a', '#5b3a22', '#7a5136', '#c79a4b', '#a23d1f'];
  const SHIRT = ['#c2452f', '#2f5d86', '#e3a72f', '#3c7350', '#cf6d2e', '#7b4a78', '#ffffff', '#2c8583', '#b84a6e', '#5a5c68'];
  const FLOOR = { home: ['#f4b89a', '#f7cf9c', '#f2a7a0', '#efc7a8', '#f5d8b4'], work: ['#a9bccb', '#b9c7d3', '#9fb4c4'], shop: ['#ffc85a'], cafe: ['#d9a072'], school: ['#ffe07a'], hospital: ['#ffffff'], park: ['#7cc466'], plaza: ['#e3ddd0'] };

  const land = new Path2D(); // round off the hand-drawn corners
  for (const ring of LAND) {
    const q = ring.map(([x, y]) => [(x + 180) * 10, (90 - y) * 10]), n = q.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    land.moveTo(...mid(q[n - 1], q[0])); q.forEach((a, i) => land.quadraticCurveTo(...a, ...mid(a, q[(i + 1) % n]))); land.closePath();
  }
  const dark = document.createElement('canvas'); dark.width = 240; dark.height = 1; // one day of darkness, midnight to midnight
  { const g = dark.getContext('2d'); for (let i = 0; i < 240; i++) { const h = i / 10, d = Math.min(h, 24 - h); g.fillStyle = `rgba(13,24,66,${0.5 * Math.max(0, Math.min(1, (6.5 - d) / 2.5))})`; g.fillRect(i, 0, 1, 1); } }

  function hero(g, c, x, y, s, extra = {}) { // the same puppet as everywhere; drawn in screen pixels, or it would be blurred by the zoom
    const m = g.getTransform(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    Art.legend(g, c.key, m.a * x + m.e, m.d * y + m.f, s * m.a, { state: extra.down ? 'down' : 'idle', t: extra.t || 0 }); g.restore();
  }

  function person(g, p, x, y, t, pose, cape) { // world units
    const a = Sim.age(p), s = a < 5 ? 0.5 : a < 14 ? 0.72 : 0.95, skin = SKINS[p.skin], hair = a > 60 ? '#d9d9d9' : HAIR[p.look % 6], shirt = SHIRT[p.look % 10], w = s * 0.34;
    if (pose === 'lie') { g.fillStyle = shirt; g.fillRect(x - 0.1, y - 0.3, s * 0.7, 0.32); g.fillStyle = hair; g.beginPath(); g.arc(x - 0.2, y - 0.14, s * 0.19, 0, 7); g.fill(); g.fillStyle = skin; g.beginPath(); g.arc(x - 0.16, y - 0.13, s * 0.15, 0, 7); g.fill(); return; }
    g.fillStyle = 'rgba(28,18,40,.25)'; g.beginPath(); g.ellipse(x + 0.06, y, w * 0.75, w * 0.22, 0, 0, 7); g.fill();
    if (cape) { g.fillStyle = '#e3a72f'; g.beginPath(); g.moveTo(x - w / 2, y - s * 0.62); g.lineTo(x - w, y - 0.1); g.lineTo(x + w, y - 0.1); g.lineTo(x + w / 2, y - s * 0.62); g.fill(); }
    const sw = pose === 'walk' ? Math.sin(t * 7 + p.id) * w * 0.35 : 0;
    g.fillStyle = '#2b3a46'; g.fillRect(x - w * 0.42 + sw, y - s * 0.3, w * 0.34, s * 0.3); g.fillRect(x + w * 0.08 - sw, y - s * 0.3, w * 0.34, s * 0.3);
    g.fillStyle = shirt; g.fillRect(x - w / 2, y - s * 0.64, w, s * 0.37);
    g.fillStyle = skin; g.fillRect(x - w * 0.72, y - s * 0.6, w * 0.22, s * 0.28); g.fillRect(x + w * 0.5, y - s * 0.6, w * 0.22, s * 0.28);
    g.fillStyle = hair; g.beginPath(); g.arc(x, y - s * 0.8, s * 0.2, 0, 7); g.fill(); if (p.sex === 'f') g.fillRect(x - s * 0.2, y - s * 0.8, s * 0.4, s * 0.2);
    g.fillStyle = p.sick ? '#a9cf7a' : skin; g.beginPath(); g.arc(x, y - s * 0.76, s * 0.155, 0, 7); g.fill();
  }

  function building(g, b, i, X, Y, z) {
    const x = X + b.c * CELL, y = Y + b.r * CELL, W = 3.2, f = FLOOR[b.k], floor = f[i % f.length], R = (c, a, d, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + d, w, h); }, O = (c, a, d, r) => { g.fillStyle = c; g.beginPath(); g.arc(x + a, y + d, r, 0, 7); g.fill(); };
    if (b.hp <= 0) { R('#8b857c', 0, 0, W, W); for (let k = 0; k < 9; k++) R(k % 2 ? '#5f5a54' : '#b3aca1', (k * 37 % 26) / 10, (k * 53 % 26) / 10, 0.5, 0.35); return; }
    if (b.k === 'park') { R(floor, -0.1, -0.1, W + 0.2, W + 0.2); if (z > 4) { O('#5cb6cf', 1.9, 2.3, 0.6); for (const [a, d] of [[0.4, 0.5], [2.8, 0.5], [0.5, 2.7], [1.6, 0.35]]) { O('#3f7f3a', a + 0.1, d + 0.12, 0.42); O('#58a84a', a, d, 0.38); } } return; }
    if (b.k === 'plaza') { R(floor, -0.2, -0.2, W + 0.4, W + 0.4); O('#cfc7b5', 1.6, 1.6, 1.3); O('#b8392b', 1.6, 1.6, 0.6); if (z > 2) { g.fillStyle = '#e3a72f'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.2 : 0.48, an = k * 0.628 - 1.57; g.lineTo(x + 1.6 + Math.cos(an) * r, y + 1.6 + Math.sin(an) * r); } g.fill(); } return; }
    R('rgba(28,18,40,.16)', 0.3, 0.38, W, W); R('rgba(28,18,40,.2)', 0.12, 0.16, W, W); R(z > 4 ? '#f3f5ec' : floor, 0, 0, W, W); if (z <= 4) return;
    R(floor, 0.14, 0.14, W - 0.28, W - 0.28); R('rgba(28,18,40,.2)', 0.14, 0.14, W - 0.28, 0.16); R('rgba(28,18,40,.12)', 0.14, 0.14, 0.12, W - 0.28); R(floor, 1.25, W - 0.16, 0.7, 0.2);
    if (b.k === 'hospital') { R('#b8392b', 1.4, 0.25, 0.4, 1.1); R('#b8392b', 1.05, 0.6, 1.1, 0.4); }
    if (z > 9) {
      if (b.k === 'home') { R('#fff', 0.3, 0.55, 0.7, 1); R(SHIRT[i % 10], 0.3, 0.85, 0.7, 0.7); O('#93633f', 2.4, 1, 0.34); R('rgba(255,255,255,.4)', 1.3, 1.9, 1.4, 0.7); }
      if (b.k === 'work') for (const [a, d] of [[0.4, 0.7], [1.9, 0.7], [0.4, 1.8], [1.9, 1.8]]) { R('#6d5a46', a, d, 0.9, 0.36); R('#22313c', a + 0.3, d + 0.03, 0.3, 0.18); }
      if (b.k === 'shop') for (const d of [0.7, 1.7]) for (let k = 0; k < 6; k++) R(k % 2 ? '#fff' : '#b8392b', 0.4 + k * 0.4, d, 0.4, 0.4);
      if (b.k === 'cafe') for (const [a, d] of [[0.7, 0.9], [2.3, 0.9], [0.7, 2.1], [2.3, 2.1]]) { O('#fff', a, d, 0.33); O('#d9a072', a, d, 0.2); }
      if (b.k === 'school') { R('#2f6b4a', 0.7, 0.25, 1.8, 0.35); for (let k = 0; k < 9; k++) R('#b98b52', 0.4 + (k % 3) * 0.9, 1 + Math.floor(k / 3) * 0.65, 0.5, 0.22); }
      if (b.k === 'hospital') for (const a of [0.3, 1.25, 2.2]) { R('#9fd3e0', a, 1.7, 0.6, 0.95); R('#fff', a + 0.05, 1.73, 0.5, 0.25); }
    }
    if (b.hp < 100) { g.strokeStyle = 'rgba(28,18,40,.75)'; g.lineWidth = 0.09; g.beginPath(); for (let k = 0; k < (100 - b.hp) / 16; k++) { const a = (k * 71 % 28) / 10 + 0.2; g.moveTo(x + a, y + 0.2 + k * 0.4); g.lineTo(x + a + 0.35, y + 0.5 + k * 0.4); g.lineTo(x + a + 0.1, y + 0.9 + k * 0.3); } g.stroke(); }
  }

  // fx get wall-clock timing so a meteor looks the same at any game speed
  const started = new Map();
  function effects(g, S, z, now) {
    for (const f of S.fx) { const k = f.kind + f.t + '_' + f.x; if (!started.has(k)) started.set(k, { f, at: now }); }
    for (const [k, { f, at }] of started) {
      const a = (now - at) / 1000, px = 1 / z;
      if (a > 2.5) { if (!S.fx.includes(f)) started.delete(k); continue; }
      if (f.kind === 'soul') { if (z > 5) { g.globalAlpha = 1 - a / 2.5; g.fillStyle = '#fff'; g.beginPath(); g.arc(f.x, f.y - 0.5 - a, 0.25, 0, 7); g.fill(); } }
      else if (f.kind === 'bolt' && a < 0.6) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(0.3, 5 * px); g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(f.x + (i ? (i % 2 ? 0.9 : -0.9) : 0) * (i < 6 ? 1 : 0), f.y - i * 2.4); g.stroke(); g.strokeStyle = '#e3a72f'; g.lineWidth /= 2; g.stroke(); }
      else if (f.kind === 'meteor') {
        if (a < 0.7) { const d = (0.7 - a) * 45; g.strokeStyle = '#ff9a3c'; g.lineWidth = 2; g.beginPath(); g.moveTo(f.x + d, f.y - d); g.lineTo(f.x + d + 9, f.y - d - 9); g.stroke(); g.fillStyle = '#5a2b0d'; g.beginPath(); g.arc(f.x + d, f.y - d, 1.5, 0, 7); g.fill(); }
        else { const r = (a - 0.7) * 9; g.globalAlpha = Math.max(0, 1 - (a - 0.7) / 1.8); g.fillStyle = '#e3a72f'; g.beginPath(); g.arc(f.x, f.y, r, 0, 7); g.fill(); g.fillStyle = '#f0552b'; g.beginPath(); g.arc(f.x, f.y, r * 0.65, 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
    }
  }

  function fight(g, b, frac, z, now) {
    const at = {}, S = Sim.S, size = Math.max(3, 34 / z);
    for (const f of b.f) at[f.key] = { x: f.px + (f.x - f.px) * Math.min(1, frac * 2), y: f.py + (f.y - f.py) * Math.min(1, frac * 2) };
    for (const f of [...b.f].sort((m, n) => at[m.key].y - at[n.key].y)) {
      const q = at[f.key], hop = f.hp > 0 ? Math.abs(Math.sin(now / 160 + f.max)) * size * 0.05 : 0;
      if (f.pid != null) { g.save(); g.translate(q.x, q.y); g.scale(size / 1.5, size / 1.5); if (f.hp <= 0) g.rotate(-1.4); person(g, S.people[f.pid], 0, 0, now / 1000, 'walk', true); g.restore(); }
      else hero(g, CHAR[f.key], q.x, q.y - hop, size, { down: f.hp <= 0, t: now / 1000 });
      if (f.hp > 0) { const w = size * 0.7, h = size * 0.07; g.fillStyle = INK; g.fillRect(q.x - w / 2 - h / 3, q.y - size * 1.16 - h / 3, w + h * 0.66, h * 1.66); g.fillStyle = f.side === 'h' ? '#4ccb74' : '#ff4a45'; g.fillRect(q.x - w / 2, q.y - size * 1.16, w * f.hp / f.max, h); }
    }
    if (frac > 0.75) return;
    const col = { hit: '#fff', crit: '#e3a72f', storm: '#8ff0ff', stun: '#ff8adf', heal: '#7dff9b' };
    g.textAlign = 'center';
    b.hits.forEach(([from, to, kind, n], i) => {
      const a = at[from], c = at[to], x = c.x + (i % 3 - 1) * size * 0.25, y = c.y - size * 0.55;
      g.strokeStyle = col[kind]; g.lineWidth = size * (kind === 'storm' ? 0.07 : 0.045); g.beginPath(); g.moveTo(a.x, a.y - size * 0.5);
      if (kind === 'storm') { const mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2 - size * 0.5; g.lineTo(mx + size * 0.12, my - size * 0.15); g.lineTo(mx - size * 0.12, my + size * 0.1); } g.lineTo(x, y); g.stroke();
      const r = size * (kind === 'crit' ? 0.36 : 0.2) * (0.6 + frac); g.fillStyle = col[kind]; g.strokeStyle = INK; g.lineWidth = size * 0.02; g.beginPath(); for (let k = 0; k < 16; k++) { const q = k % 2 ? r * 0.55 : r; g.lineTo(x + Math.cos(k * 0.393) * q, y + Math.sin(k * 0.393) * q); } g.closePath(); g.fill();
      g.save(); g.translate(x, y - frac * size * 0.5); g.scale(size / 100, size / 100); g.font = '26px "Londrina Solid",sans-serif'; g.lineWidth = 6; g.strokeText((kind === 'heal' ? '+' : '') + n, 0, 8); g.fillStyle = '#fff'; g.fillText((kind === 'heal' ? '+' : '') + n, 0, 8); g.restore();
    });
  }

  // ---- belief, the Stair, rifts, street talk ----
  const STAIR = { x: 3430, base: 1130, top: 90 };
  const beliefColour = b => `hsl(${Math.round(200 - 165 * Math.min(1, b / 70))},${Math.round(25 + Math.min(70, b))}%,55%)`;
  function shrine(g, x, y, b) { // grows with what the city believes
    const k = 0.35 + Math.min(100, b) / 100 * 0.9;
    if (b > 35) { g.fillStyle = `rgba(255,210,63,${Math.min(0.45, b / 220)})`; g.beginPath(); g.ellipse(x, y, 4 * k, 2.4 * k, 0, 0, 7); g.fill(); }
    g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 0.22;
    const box = (c, a, d, w, h) => { g.fillStyle = 'rgba(28,18,40,.25)'; g.fillRect(a + 0.12, d + 0.16, w, h); g.fillStyle = c; g.fillRect(a, d, w, h); };
    box('#e3ddd0', -1.6, -0.5, 3.2, 0.7); box('#fff', -1.1, -2.3, 0.45, 1.8); box('#fff', 0.65, -2.3, 0.45, 1.8);
    g.fillStyle = b > 35 ? '#e3a72f' : '#9fb4c4'; g.beginPath(); g.moveTo(-1.7, -2.2); g.lineTo(0, -3.7); g.lineTo(1.7, -2.2); g.closePath(); g.fill();
    g.restore();
  }
  const stairWidth = z => Math.max(22, 13 / z);
  function stair(g, z, now) {
    const { x, base, top } = STAIR, w = stairWidth(z) / 2;
    g.fillStyle = 'rgba(28,18,40,.3)'; g.beginPath(); g.ellipse(x + w, base + 4, w * 3, w * 0.8, 0, 0, 7); g.fill();
    g.fillStyle = '#e9ecdf'; g.strokeStyle = '#a99f8d'; g.lineWidth = 2.5 / z; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - w, base); g.lineTo(x - w * 0.22, top); g.lineTo(x + w * 0.22, top); g.lineTo(x + w, base); g.closePath(); g.shadowColor = 'rgba(28,18,40,.5)'; g.shadowOffsetX = 3; g.shadowOffsetY = 3; g.shadowBlur = 5; g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 2 / z; g.beginPath();
    for (let i = 0, y = base - 24; y > top; i++, y -= 34) { const q = w * (0.22 + 0.78 * (y - top) / (base - top)); g.moveTo(x - q, y + (i % 2 ? -9 : 9)); g.lineTo(x + q, y + (i % 2 ? 9 : -9)); }
    g.stroke();
    for (let i = 0; i < 3; i++) { const k = ((now / 5000) + i / 3) % 1, y = base - k * (base - top); g.globalAlpha = 1 - k; g.fillStyle = '#e3a72f'; g.beginPath(); g.arc(x, y, 4 / z, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.75)'; for (const [dx, dy, r] of [[-1.6, 0, 1], [0, -4, 1.3], [1.7, 1, 0.9]]) { g.beginPath(); g.ellipse(x + dx * w, top + dy, r * w * 1.5, r * w * 0.5, 0, 0, 7); g.fill(); }
  }
  function rift(g, x, y, r, z, now, open) { // a torn oval in the sky; while it is only forming, cracks
    g.save(); g.translate(x, y); g.lineJoin = 'round';
    const pulse = 1 + Math.sin(now / 180) * 0.08, jag = (k, n) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + now / 2400, q = r * k * (i % 2 ? 0.66 : 1) * pulse; g.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.55); } g.closePath(); };
    g.globalAlpha = open ? 0.9 : 0.55; jag(1.25, 22); g.fillStyle = '#b8392b'; g.fill();
    if (open) { jag(1, 18); g.fillStyle = '#8a3f75'; g.fill(); jag(0.62, 14); g.fillStyle = '#12091a'; g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = '#ff4fa0'; g.lineWidth = 2.5 / z; g.beginPath();
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; g.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.5); g.lineTo(Math.cos(a + 0.18) * r * 1.35, Math.sin(a + 0.18) * r * 0.72); g.lineTo(Math.cos(a - 0.05) * r * 1.8, Math.sin(a - 0.05) * r * 0.95); }
    g.stroke(); g.restore();
  }

  const bust = (canvas, p) => Art.face(canvas, { skin: SKINS[p.skin], hair: Sim.age(p) > 60 ? '#cfd3d1' : HAIR[p.look % 6], style: p.look % 5, sex: p.sex, shirt: SHIRT[p.look % 10] });

  function world(g, cam, W, H, dpr, t, now, sel, o = {}) {
    const S = Sim.S, z = cam.z, L = cam.x - W / 2 / z, T = cam.y - H / 2 / z, Rr = L + W / z, B = T + H / z;
    const toWorld = () => g.setTransform(dpr * z, 0, 0, dpr * z, -L * z * dpr, -T * z * dpr), toScreen = () => g.setTransform(dpr, 0, 0, dpr, 0, 0);
    toScreen(); g.fillStyle = '#2a7f86'; g.fillRect(0, 0, W, H); toWorld();
    if (z < 6) { g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1 / z; g.beginPath(); for (let i = 0; i <= 3600; i += 300) { g.moveTo(i, 0); g.lineTo(i, 1800); } for (let i = 0; i <= 1800; i += 300) { g.moveTo(0, i); g.lineTo(3600, i); } g.stroke(); }
    g.save(); g.translate(6, 9); g.fillStyle = '#1f7f96'; g.fill(land); g.restore();
    g.lineJoin = 'round'; g.strokeStyle = '#d8f3ee'; g.lineWidth = Math.min(14, 6 / z); g.stroke(land); g.fillStyle = '#7d9a52'; g.fill(land);
    const seen = []; for (let c = 0; c < CITIES.length; c++) { const x = ox(c), y = oy(c); if (x < Rr && x + SIZE > L && y < B && y + SIZE > T) seen.push(c); }
    if (z > FAR) for (const c of seen) {
      const X = ox(c), Y = oy(c); g.fillStyle = 'rgba(28,18,40,.25)'; g.fillRect(X + 0.5, Y + 1, SIZE + 2, SIZE + 2); g.fillStyle = '#cbbfa8'; g.fillRect(X - 1.5, Y - 1.5, SIZE + 2, SIZE + 2);
      if (z > 5) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.06; g.setLineDash([0.5, 0.5]); g.beginPath(); for (let i = 0; i < GRID; i++) { g.moveTo(X, Y + i * CELL + 3.85); g.lineTo(X + SIZE, Y + i * CELL + 3.85); g.moveTo(X + i * CELL + 3.85, Y); g.lineTo(X + i * CELL + 3.85, Y + SIZE); } g.stroke(); g.setLineDash([]); }
      S.cities[c].b.forEach((b, i) => building(g, b, i, X, Y, z));
    }
    if (o.belief && z > 1.2) for (const c of seen) { const q = S.cities[c].b[0]; shrine(g, ox(c) + q.c * CELL + 1.6, oy(c) + q.r * CELL + 2.2, o.belief[c]); }

    g.imageSmoothingEnabled = true; // night sweeps west; two copies cover the wrap
    const mid = (((-t / 1440 + 0.5) % 1) + 1) % 1 * 3600; g.drawImage(dark, mid, 0, 3600, 1800); g.drawImage(dark, mid - 3600, 0, 3600, 1800);

    if (o.map && o.belief && z < 3) CITIES.forEach((c, i) => { g.globalAlpha = 0.55; g.fillStyle = beliefColour(o.belief[i]); g.beginPath(); g.arc(c.x, c.y, Math.max(42, 15 / z) * (0.7 + o.belief[i] / 160), 0, 7); g.fill(); g.globalAlpha = 1; });
    if (z <= FAR && !(o.map && o.belief)) for (const c of seen) { g.fillStyle = S.cities[c].fear > 40 ? '#b8392b' : '#e3a72f'; g.strokeStyle = '#f3f5ec'; g.lineWidth = 2.5 / z; g.beginPath(); g.arc(CITIES[c].x, CITIES[c].y, MARK / z, 0, 7); g.fill(); g.stroke(); }
    stair(g, z, now);

    const fighting = new Set(); for (const b of S.battles) for (const f of b.f) if (f.pid != null) fighting.add(f.pid);
    const far = z <= FAR, near = new Set(far ? [] : seen), px = Math.max(1.3 / z, 0.42), k = 2 / z;
    for (const p of S.people) {
      if (p.dead || p.away || (!near.has(p.city) && !p.fly) || fighting.has(p.id)) continue;
      const a = Sim.pos(p, t), x = a.x, y = a.y; if (x < L - 1 || x > Rr + 1 || y < T - 1 || y > B + 2) continue;
      const moving = t < p.t1;
      if (moving && p.fly) { g.save(); g.translate(x, y); g.scale(Math.max(1, 9 / z) * (a.dx < 0 ? -1 : 1), Math.max(1, 9 / z)); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 1, 0.2, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(0.3, 0); g.lineTo(-0.4, 0.8); g.lineTo(-0.1, 0); g.lineTo(-0.4, -0.8); g.fill(); g.restore(); }
      else if (z < 7) { g.fillStyle = z < 1.2 ? INK : p.sick ? '#5d8f2a' : SHIRT[p.look % 10]; g.fillRect(x - px / 2, y - px, px, px); }
      else person(g, p, x, y, moving ? now / 1000 : 0, moving ? 'walk' : p.act === 'sleep' || p.act === 'heal' || p.act === 'sick' ? 'lie' : 'stand', p.power);
    }
    const ring = (x, y, r) => { g.strokeStyle = 'rgba(28,18,40,.3)'; g.lineWidth = k * 2.4; g.beginPath(); g.ellipse(x, y, r, r * 0.5, 0, 0, 7); g.stroke(); g.strokeStyle = '#e3a72f'; g.lineWidth = k * 1.3; g.stroke(); };
    const size = Math.max(2, 30 / z);
    if (sel && sel.type === 'p' && !S.people[sel.id].dead && !S.people[sel.id].away) { const a = Sim.pos(S.people[sel.id], t); ring(a.x, a.y, Math.max(0.6, 9 / z)); }
    for (const key in S.roster) { const r = S.roster[key]; if (r.st !== 'earth' || r.battle) continue; const a = Sim.charPos(r, t); if (sel && sel.type === 'c' && sel.id === key) ring(a.x, a.y, size * 0.45); hero(g, CHAR[key], a.x, a.y, size, { t: now / 1000 }); }
    for (const b of S.battles) fight(g, b, t - S.t, z, now);
    for (const b of S.battles) if (b.breach) rift(g, b.x, b.y - 14, Math.max(9, 34 / z), z, now, true);
    if (o.warn != null) { const q = S.cities[o.warn].b[0]; rift(g, ox(o.warn) + q.c * CELL + 1.6, oy(o.warn) + q.r * CELL - 12, Math.max(9, 34 / z), z, now, false); }
    effects(g, S, z, now);

    toScreen(); g.textAlign = 'center'; g.lineJoin = 'round'; const used = [];
    const label = (s, x, y, f) => { g.font = f; const w = g.measureText(s).width / 2 + 3; if (used.some(u => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < 17)) return; used.push([x, y, w]); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeText(s, x, y); g.fillStyle = INK; g.fillText(s, x, y); };
    label('The Stair', (STAIR.x - L) * z, Math.max(16, (STAIR.base - T) * z + 24), '16px "Londrina Solid",sans-serif');
    if (z > 12) for (const m of o.bubbles || []) {
      const p = S.people[m.id]; if (p.dead || p.away) continue;
      const a = Sim.pos(p, t), x = (a.x - L) * z, y = (a.y - 1.25 - T) * z; if (x < 0 || x > W || y < 40 || y > H) continue;
      g.font = '14px "Alegreya Sans",sans-serif'; const lines = ['']; for (const word of m.text.split(' ')) { const l = lines[lines.length - 1]; if (l && g.measureText(l + ' ' + word).width > 190) lines.push(word); else lines[lines.length - 1] = l ? l + ' ' + word : word; }
      const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 18, bh = lines.length * 18 + 10;
      g.fillStyle = '#eef1e7'; g.beginPath(); g.moveTo(x - bw / 2 + 2, y - bh - 7); g.lineTo(x + bw / 2 - 1, y - bh - 9); g.lineTo(x + bw / 2 + 1, y - 9); g.lineTo(x + 6, y - 8); g.lineTo(x, y); g.lineTo(x - 6, y - 8); g.lineTo(x - bw / 2 - 1, y - 7); g.closePath(); g.shadowColor = 'rgba(28,18,40,.45)'; g.shadowOffsetY = 3; g.shadowBlur = 6; g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = INK; lines.forEach((l, i) => g.fillText(l, x, y - bh + 10 + i * 18));
    }
    const busy = c => S.battles.some(b => b.city === c) ? 0 : 1;
    for (const c of [...seen].sort((m, n) => busy(m) - busy(n))) { const under = !busy(c); label(CITIES[c].name + (o.map && o.belief ? ' ' + Math.round(o.belief[c]) : '') + (under ? ' under attack' : ''), (CITIES[c].x - L) * z, far ? (CITIES[c].y - T) * z - MARK - 6 : Math.max(-20, (oy(c) - 1.5 - T) * z - 5), (z < 0.6 ? 14 : 20) + 'px "Londrina Solid",sans-serif'); }
    if (sel && z > 5) { let x, y, s; if (sel.type === 'p') { const p = S.people[sel.id]; if (!p.dead && !p.away) { const a = Sim.pos(p, t); x = a.x; y = a.y - 1.15; s = p.name; } } else if (S.roster[sel.id]?.st === 'earth' && !S.roster[sel.id].battle) { const a = Sim.charPos(S.roster[sel.id], t); x = a.x; y = a.y - size * 1.1; s = CHAR[sel.id].name; } if (s) label(s, (x - L) * z, (y - T) * z, '16px "Londrina Solid",sans-serif'); }
  }
  return { world, hero, bust, STAIR, stairWidth };
})();
globalThis.Draw = Draw;
if (typeof module !== 'undefined') module.exports = Draw;
