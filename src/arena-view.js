// Draws a battle: the field, the sprites between ticks and everything that flies off them. The screen around it is below.
const ArenaView = (() => {
  const Art = () => globalThis.Art, FW = 1000, FH = 420, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const still = () => globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;

  function create(canvas) {
    const g = canvas.getContext('2d'), back = document.createElement('canvas'), bg = back.getContext('2d');
    let W = 0, H = 0, dpr = 1, ox = 0, oy = 0, sx = 1, sy = 1, size = 80, backAt = -1, safe = false, shake = 0, clock = 0, top = 0, bottom = 0, slide = 0;
    const prev = new Map(), kick = new Map(), flash = new Map(), gone = new Map(), bubbles = new Map(), bleedMax = new Map(), aside = new Map(), bits = [];
    let shown = [];

    function resize(t = top, b = bottom) {
      top = t; bottom = b; dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
      canvas.width = back.width = Math.round(W * dpr); canvas.height = back.height = Math.round(H * dpr); backAt = -1;
      // x and y stretch separately; the ground runs from the horizon, a little under half way, down to the party frames
      const pad = Math.min(56, W * 0.09), k = Math.max(W / 1000, H / FH);
      sx = (W - pad * 2) / FW; ox = pad;
      size = clamp(118 * Math.sqrt(sx * Math.max(sx, 0.95)), 66, 150);
      const horizon = H * 0.48, yBot = H - bottom - 10, yTop = Math.min(yBot - 130, Math.max(top + 90, horizon + 18));
      sy = (yBot - yTop) / 325; oy = yTop - 70 * sy;
      slide = clamp((H - FH * k) * 0.65 + 232 * k - horizon, 0, bottom); // scenery moves up behind the controls to meet it
    }
    const X = x => ox + x * sx, Y = y => oy + y * sy;
    // a tap on a body means that body, also when it is drawn a little aside from where it stands
    const toField = (px, py) => {
      let best = size * 0.4, o = [0, 0];
      for (const u of shown) { if (u.state === 'dead' || u.state === 'gone') continue; const [x, y] = at(u, 1), d = Math.hypot(px - x, py - clamp(py, y - height(u), y)); if (d < best) { best = d; o = aside.get(u.uid) || o; } }
      return [clamp((px - o[0] - ox) / sx, 0, FW), clamp((py - o[1] - oy) / sy, 0, FH)];
    };
    const snapshot = b => { for (const u of b.units) { const p = prev.get(u.uid); if (p) { p[0] = u.x; p[1] = u.y; } else prev.set(u.uid, [u.x, u.y]); } };
    const at = (u, a) => { const p = prev.get(u.uid); const o = aside.get(u.uid) || [0, 0];
      return !p || Math.abs(p[0] - u.x) > 200 ? [X(u.x) + o[0], Y(u.y) + o[1]] : [X(p[0] + (u.x - p[0]) * a) + o[0], Y(p[1] + (u.y - p[1]) * a) + o[1]]; };
    // bodies that share a spot are eased apart on screen, mostly up and down; the fight itself never hears of it
    function apart(units, a, dt) {
      const l = units.filter(u => u.state !== 'dead' && u.state !== 'gone'), at0 = l.map(u => at(u, a)), k = Math.min(1, dt * 6), max = size * 0.65;
      const push = l.map(() => [0, 0]);
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const dx = at0[j][0] - at0[i][0], dy = at0[j][1] - at0[i][1], near = 1 - Math.hypot(dx / (size * 0.62), dy / (size * 0.6)); if (near <= 0) continue;
        const up = (dy || l[j].uid - l[i].uid) < 0 ? -1 : 1, side = l[i].side === l[j].side ? (dx < 0 ? -1 : 1) : l[i].side === 'us' ? -1 : 1; // ours lean left, theirs right
        const py = near * size * 0.45 * up, px = near * size * 0.22 * (l[i].side === l[j].side ? side : -side);
        push[i][0] -= px; push[i][1] -= py; push[j][0] += px; push[j][1] += py;
      }
      l.forEach((u, i) => {
        const o = aside.get(u.uid) || [0, 0], y = at0[i][1] - o[1];
        o[0] = clamp(o[0] + (push[i][0] - o[0] * 0.35) * k, -max, max); o[1] = clamp(clamp(o[1] + (push[i][1] - o[1] * 0.35) * k, -max, max), Math.min(0, Y(70) - y), Math.max(0, Y(395) - y));
        aside.set(u.uid, o);
      });
    }
    const depth = y => 0.86 + 0.28 * clamp((y - 70) / 325, 0, 1);
    const height = u => { const k = u.scale || (u.boss ? 1.9 : 1); return Math.min(H * 0.36, size * (k > 1 ? 1 + (k - 1) * 0.7 : k)) * depth(u.y); };

    function add(o) { if (bits.length > 260) bits.shift(); bits.push({ t: 0, life: 0.6, vx: 0, vy: 0, ...o }); }
    function spray(x, y, color, n, power = 160) {
      if (still()) n = Math.min(n, 3);
      for (let i = 0; i < n; i++) { const a = i * 2.4 + clock * 7, v = power * (0.4 + (i % 5) / 5); add({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, color, r: 2 + (i % 3), life: 0.35 + (i % 4) * 0.08 }); }
    }
    const fx = (kind, x, y, life, r) => add({ k: 'fx', kind, x, y, life, r });
    const word = (x, y, text, color, px) => add({ k: 'num', x: x + ((bits.length % 5) - 2) * 7, y, text, color, px, life: 0.85, vy: -55 });

    // one event from the engine becomes what you see; returns how long the fight should freeze for
    function event(e, b) {
      const u = b.units.find(v => v.uid === e.uid), by = b.units.find(v => v.uid === e.by);
      const p = u && at(u, 1), x = u ? p[0] : X(e.x ?? 500), y = u ? p[1] - height(u) * 0.55 : Y(e.y ?? 210);
      const n = Math.round(e.n || 0);
      if (e.k === 'hit' || e.k === 'crit') {
        const crit = e.k === 'crit';
        if (u) { flash.set(u.uid, crit ? 0.16 : 0.09); kick.set(u.uid, (by ? Math.sign(u.x - by.x) || -u.face : -u.face) * (crit ? 16 : 7)); }
        if (n) word(x, y - 12, String(n), crit ? '#ffd23f' : u?.side === 'us' ? '#ff8a80' : '#ffffff', crit ? 30 : 18);
        fx(by?.cls === 'ember' ? 'fire' : by?.cls === 'hunter' ? 'arrow' : 'slash', x, y, 0.22, size * 0.55);
        spray(x, y, crit ? '#ffd23f' : '#ffffff', crit ? 12 : 4);
        if (crit) { shake = Math.max(shake, 7); return 0.06; }
      } else if (e.k === 'heal') { if (n) word(x, y - 12, '+' + n, '#9ccb5e', 18); fx('heal', x, y, 0.5, size * 0.6); spray(x, y, '#9ccb5e', 5, 60); }
      else if (e.k === 'miss') word(x, y - 12, 'miss', '#dfe6e9', 15);
      else if (e.k === 'shield') { fx('ward', x, y, 0.5, size * 0.7); }
      else if (e.k === 'burst') { fx('burst', X(e.x ?? 500), Y(e.y ?? 210) - size * 0.3, 0.4, size * 1.2); shake = Math.max(shake, 5); spray(X(e.x ?? 500), Y(e.y ?? 210), '#ff9a5c', 16, 240); }
      else if (e.k === 'cast') fx('soul', x, y, 0.45, size * 0.7);
      else if (e.k === 'power') {
        const px = X(e.x ?? 500), py = Y(e.y ?? 210), id = e.id;
        const kind = id === 'smite' ? 'smite' : id === 'mend' ? 'heal' : id === 'ward' ? 'ward' : id === 'slow' ? 'ice' : id === 'refuse' ? 'soul' : 'levelup';
        fx(kind, px, py - size * 0.4, 0.6, size * 1.6); add({ k: 'ring', x: px, y: py, color: id === 'smite' ? '#ffd23f' : id === 'slow' ? '#8fd3e6' : '#ffffff', r: size * 1.5, life: 0.45 });
        spray(px, py, id === 'mend' ? '#9ccb5e' : '#ffd23f', 18, 260); if (id === 'smite') { shake = 11; return 0.08; }
      } else if (e.k === 'down') { if (u) { bleedMax.set(u.uid, u.bleed || globalThis.Balance?.bleedTicks || 120); shake = Math.max(shake, 8); spray(x, y, '#d02622', 14); return 0.12; } }
      else if (e.k === 'guard') { fx('ward', x, y, 0.8, size); word(x, y - 34, 'Steps in!', '#ffd23f', 26); shake = Math.max(shake, 9); return 0.45; }
      else if (e.k === 'rise') { if (u) { bleedMax.delete(u.uid); fx('levelup', x, y, 0.8, size); word(x, y - 20, 'Back!', '#ffd23f', 24); spray(x, y, '#ffd23f', 20, 220); } }
      else if (e.k === 'dead') {
        fx('soul', x, y, 0.9, size); spray(x, y, u?.side === 'us' ? '#d02622' : '#ffd23f', 12);
        shake = Math.max(shake, u?.boss ? 16 : 4); return u?.boss ? 0.35 : 0.05;
      }
      return 0;
    }
    function say(uid, text) { if (text) bubbles.set(uid, { text, t: 2.6 }); }

    function star(x, y, r, color) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = color; g.fill(); }
    function sprite(u, x, y, h, pose) {
      const A = Art(); if (!A) return;
      if (u.side === 'them') A.enemy?.(g, u.enemy || u.id, x, y, h, pose);
      else if (u.legend && A.legend) A.legend(g, u.legend, x, y, h, pose);
      else A.soul?.(g, u.look, u.cls, u.star, x, y, h, pose);
    }
    function bar(x, y, w, k, color, shield = 0) {
      g.fillStyle = '#15212b'; g.fillRect(x - w / 2 - 2, y - 2, w + 4, 9);
      g.fillStyle = color; g.fillRect(x - w / 2, y, w * clamp(k, 0, 1), 5);
      if (shield > 0) { g.fillStyle = '#ffffff'; g.fillRect(x - w / 2, y, w * clamp(shield, 0, 1), 2); }
    }
    function lift(u, a) {
      const [bx, y] = at(u, a), x = bx + (kick.get(u.uid) || 0), h = height(u), st = u.state;
      let alpha = 1;
      if (st === 'gone') return;
      if (st === 'dead') { if (!gone.has(u.uid)) gone.set(u.uid, clock); alpha = 1 - (clock - gone.get(u.uid)) / 1.4; if (alpha <= 0) return; }
      let h0 = 0; for (const c of String(u.uid)) h0 = (h0 * 31 + c.charCodeAt(0)) % 97;
      const down = st === 'down' || st === 'dead', pose = { state: down ? 'down' : st, t: st === 'attack' || st === 'cast' ? ((u.st || 0) + a) / 10 : clock + h0 / 13, face: u.face || 1, hurt: (flash.get(u.uid) || 0) > 0 };
      g.globalAlpha = alpha;
      if (u.side === 'us' && st !== 'dead') { g.fillStyle = 'rgba(255,210,63,.45)'; g.beginPath(); g.ellipse(x, y, h * 0.34, h * 0.11, 0, 0, 7); g.fill(); }
      sprite(u, x, y, h, pose);
      if ((flash.get(u.uid) || 0) > 0 && !down) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x, y - h * 0.5, h * 0.25, h * 0.45, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = 1;
      let ix = x - ((u.buffs?.length || 0) - 1) * 5;
      for (const buff of u.buffs || []) { star(ix, y - h - 18, 5, /slow|stun|burn|poison|weak/.test(buff.k) ? '#8fd3e6' : '#ffd23f'); ix += 11; }
    }
    function hurtBars(units, a) {
      const taken = [];
      for (const u of units) {
        if (u.boss || u.state === 'down' || u.state === 'dead' || u.state === 'gone' || (u.hp >= u.max && !u.shield)) continue;
        const [x, feet] = at(u, a), w = Math.min(64, size * 0.55);
        let y = feet - height(u) - 9;
        while (taken.some(t => Math.abs(t[0] - x) < w + 4 && Math.abs(t[1] - y) < 10)) y -= 10;
        taken.push([x, y]); bar(x, y, w, u.hp / u.max, u.side === 'us' ? '#9ccb5e' : '#d02622', (u.shield || 0) / u.max);
      }
    }
    function bleedRing(u, a) {
      const [x, y] = at(u, a), max = bleedMax.get(u.uid) || Math.max(u.bleed, 1), k = clamp((u.bleed - a) / max, 0, 1), beat = still() ? 0 : Math.pow(Math.max(0, Math.sin(clock * 7)), 6), r = size * 0.42 * (1 + beat * 0.12), cy = y - size * 0.3;
      g.lineWidth = 9; g.strokeStyle = '#15212b'; g.beginPath(); g.arc(x, cy, r, 0, 7); g.stroke();
      g.lineWidth = 5; g.strokeStyle = k < 0.35 ? '#ff5a4e' : '#ffd23f'; g.beginPath(); g.arc(x, cy, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
      text(safe ? 'down' : String(Math.ceil(u.bleed / 10)), x, cy - r - 12, safe ? 16 : 22, '#ffffff');
    }
    function text(s, x, y, px, color) {
      g.font = `${px}px "Lilita One",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = Math.max(3, px / 5); g.strokeStyle = '#15212b'; g.lineJoin = 'round';
      g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
    }
    function prop(p) {
      const x = X(p.x), y = Y(p.y), s = size;
      g.lineWidth = 3; g.strokeStyle = '#15212b';
      if (p.kind === 'cart') {
        g.fillStyle = '#b9855a'; g.fillRect(x - s * 0.5, y - s * 0.55, s, s * 0.36); g.strokeRect(x - s * 0.5, y - s * 0.55, s, s * 0.36);
        g.fillStyle = '#ffd23f'; g.fillRect(x - s * 0.32, y - s * 0.75, s * 0.4, s * 0.2); g.strokeRect(x - s * 0.32, y - s * 0.75, s * 0.4, s * 0.2);
        g.fillStyle = '#4a3326'; for (const d of [-0.3, 0.3]) { g.beginPath(); g.arc(x + s * d, y - s * 0.14, s * 0.15, 0, 7); g.fill(); g.stroke(); }
      } else {
        const glow = g.createRadialGradient(x, y - s * 0.6, 4, x, y - s * 0.6, s * 0.9); glow.addColorStop(0, 'rgba(255,226,120,.75)'); glow.addColorStop(1, 'rgba(255,226,120,0)');
        g.fillStyle = glow; g.fillRect(x - s, y - s * 1.6, s * 2, s * 2);
        g.fillStyle = '#4a3326'; g.fillRect(x - 4, y - s * 0.45, 8, s * 0.45);
        g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(x - s * 0.18, y - s * 0.85, s * 0.36, s * 0.42, 6); g.fill(); g.stroke();
      }
    }
    function drawBit(p, k) {
      if (p.k === 'num') { const pop = k < 0.15 ? 0.6 + k / 0.15 * 0.8 : Math.max(1, 1.4 - (k - 0.15) * 2.5); g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; text(p.text, p.x, p.y, Math.round(p.px * pop), p.color); g.globalAlpha = 1; }
      else if (p.k === 'dot') { g.globalAlpha = 1 - k; g.fillStyle = p.color; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); g.globalAlpha = 1; }
      else if (p.k === 'ring') { g.globalAlpha = 1 - k; g.lineWidth = 8 * (1 - k) + 2; g.strokeStyle = p.color; g.beginPath(); g.ellipse(p.x, p.y, p.r * k + 8, (p.r * k + 8) * 0.4, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
      else { g.save(); Art()?.fx?.(g, p.kind, p.x, p.y, k, p.r); g.restore(); }
    }
    function bubble(x, y, s) {
      g.font = '800 14px "Nunito Sans",system-ui,sans-serif';
      const max = Math.min(190, W * 0.46), lines = [''];
      for (const w of s.split(' ')) { const l = lines[lines.length - 1], t = l ? l + ' ' + w : w; if (g.measureText(t).width > max && l) lines.push(w); else lines[lines.length - 1] = t; }
      const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 18, bh = lines.length * 17 + 10, bx = clamp(x - bw / 2, 4, W - bw - 4), by = Math.max(top + 4, y - bh - 8);
      g.fillStyle = '#ffffff'; g.strokeStyle = '#15212b'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x - 6, by + bh); g.lineTo(x, by + bh + 8); g.lineTo(x + 6, by + bh); g.fill(); g.stroke(); g.fillRect(x - 5, by + bh - 3, 10, 4);
      g.fillStyle = '#15212b'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, bx + bw / 2, by + 13 + i * 17));
    }

    // o: alpha between ticks, dt seconds of this frame, shake on/off, aim {x,y} in pixels while a power is armed
    function draw(b, o) {
      if (!W) return;
      safe = o.safe;
      const a = o.alpha, dt = o.dt, act = b.info?.act || 1; clock += dt;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (backAt < 0 || (!still() && clock - backAt > 0.12)) { // the scenery drifts slowly, so eight redraws a second is plenty
        backAt = clock; bg.setTransform(dpr, 0, 0, dpr, 0, 0); bg.clearRect(0, 0, W, H);
        if (Art()?.backdrop) {
          bg.fillStyle = globalThis.TowerData?.ACTS?.[(act - 1) % 10]?.palette.ground || '#2f5b4a'; bg.fillRect(0, 0, W, H);
          bg.save(); bg.translate(0, -slide); Art().backdrop(bg, act, W, H, still() ? 0 : clock); bg.restore();
        } else { bg.fillStyle = '#2f9fb8'; bg.fillRect(0, 0, W, H); bg.fillStyle = '#9ccb5e'; bg.fillRect(0, oy - 20, W, H); }
      }
      g.save();
      if (shake > 0.3 && o.shake && !still()) g.translate(Math.sin(clock * 91) * shake, Math.cos(clock * 77) * shake * 0.7);
      shake *= Math.pow(0.002, dt);
      g.drawImage(back, 0, 0, W, H);
      shown = b.units; apart(shown, a, dt);
      const bleeding = b.units.filter(u => u.side === 'us' && u.state === 'down');
      if (bleeding.length) {
        g.fillStyle = 'rgba(8,10,20,.35)'; g.fillRect(-20, -20, W + 40, H + 40);
        for (const u of bleeding) {
          const [x, y] = at(u, a), r = size * 0.9, light = g.createRadialGradient(x, y, 4, x, y, r);
          light.addColorStop(0, 'rgba(255,244,190,.75)'); light.addColorStop(1, 'rgba(255,244,190,0)');
          g.fillStyle = 'rgba(255,244,190,.14)'; g.beginPath(); g.moveTo(x - r * 0.25, 0); g.lineTo(x + r * 0.25, 0); g.lineTo(x + r * 0.6, y); g.lineTo(x - r * 0.6, y); g.fill();
          g.save(); g.translate(x, y); g.scale(1, 0.45); g.translate(-x, -y); g.fillStyle = light; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
        }
      }
      for (const z of b.zones || []) {
        const x = X(z.x), y = Y(z.y), k = z.max ? z.life / z.max : 1, warn = z.kind === 'bomb' || z.kind === 'flood';
        if (z.kind === 'freeze') { g.globalAlpha = 0.28 * k + 0.1; g.fillStyle = '#d6f4ff'; g.fillRect(-20, -20, W + 40, H + 40); g.globalAlpha = 1; continue; }
        g.globalAlpha = warn ? 0.3 + 0.35 * (1 - k) : 0.25 + 0.25 * k; g.fillStyle = warn ? '#ff3b2f' : /mend/.test(z.kind) ? '#9ccb5e' : /smite/.test(z.kind) ? '#ffd23f' : '#ff7a3d';
        g.beginPath(); if (z.kind === 'flood') g.rect(-20, y - z.r * sy, W + 40, z.r * sy * 2); else g.ellipse(x, y, z.r * sx, z.r * sx * 0.45, 0, 0, 7);
        g.fill(); g.globalAlpha = 1; g.lineWidth = warn ? 4 : 2.5; g.strokeStyle = '#15212b'; if (warn) g.setLineDash([14, 9]); g.stroke(); g.setLineDash([]);
      }
      const fallen = u => u.side === 'us' && u.state === 'down', feet = new Map(b.units.map(u => [u, at(u, a)[1]])), order = b.units.slice().sort((p, q) => fallen(p) - fallen(q) || feet.get(p) - feet.get(q)); // the fallen stay in sight
      let propDone = !b.prop;
      for (const u of order) { if (!propDone && feet.get(u) > Y(b.prop.y)) { prop(b.prop); propDone = true; } lift(u, a); }
      if (!propDone) prop(b.prop);
      hurtBars(order, a);
      if (b.prop) bar(X(b.prop.x), Y(b.prop.y) - size - 4, size * 0.8, b.prop.hp / b.prop.max, '#ffd23f'); // over the crowd around it
      for (const s of b.shots || []) {
        // s.x,s.y is where the shot left from; life counts down to the hit
        const k = s.max ? clamp(1 - (s.life - a) / s.max, 0, 1) : 1, up = size * 0.55, x = X(s.x + (s.tx - s.x) * k), y = Y(s.y + (s.ty - s.y) * k) - up - Math.sin(k * Math.PI) * size * 0.25;
        const ang = Math.atan2(Y(s.ty) - Y(s.y), X(s.tx) - X(s.x));
        const color = /fire|ember|bomb/.test(s.kind) ? '#ff7a3d' : /heal|mend/.test(s.kind) ? '#9ccb5e' : /arrow|bolt/.test(s.kind) ? '#fff0c2' : s.side === 'us' ? '#ffd23f' : '#d9a6ff';
        g.lineCap = 'round'; g.strokeStyle = '#15212b'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - Math.cos(ang) * size * 0.2, y - Math.sin(ang) * size * 0.2); g.lineTo(x, y); g.stroke(); g.strokeStyle = color; g.lineWidth = 3.5; g.stroke();
        g.fillStyle = color; g.beginPath(); g.arc(x, y, /arrow/.test(s.kind) ? 3 : 6, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#15212b'; g.stroke();
      }
      for (const u of bleeding) bleedRing(u, a);
      for (let i = bits.length - 1; i >= 0; i--) {
        const p = bits[i]; p.t += dt; const k = p.t / p.life; if (k >= 1) { bits.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'dot') p.vy += 420 * dt; drawBit(p, k);
      }
      for (const [uid, t] of flash) flash.set(uid, t - dt);
      for (const [uid, k] of kick) kick.set(uid, k * Math.pow(0.0005, dt));
      for (const [uid, s] of bubbles) {
        const u = b.units.find(v => v.uid === uid); s.t -= dt;
        if (!u || s.t <= 0 || u.state === 'gone') { bubbles.delete(uid); continue; }
        const [x, y] = at(u, a); bubble(x, y - (u.state === 'down' ? size * 0.9 : height(u) + 16), s.text);
      }
      if (o.aim) {
        const { x, y } = o.aim, r = Math.max(34, size * 0.8);
        g.strokeStyle = '#15212b'; g.lineWidth = 7; g.beginPath(); g.ellipse(x, y, r, r * 0.5, 0, 0, 7); g.stroke();
        g.strokeStyle = '#ffd23f'; g.lineWidth = 3.5; g.setLineDash([12, 8]); g.lineDashOffset = -clock * 40; g.stroke(); g.setLineDash([]);
      }
      g.restore();
    }
    return { resize, draw, event, say, snapshot, toField, toScreen: (x, y) => [X(x), Y(y)] };
  }
  return { create };
})();
globalThis.ArenaView = ArenaView;

// ---- the battle screen ----
// args: {floor} or {titan} makes and settles the fight here; {battle, done} plays one somebody else made and hands it back
if (globalThis.UI) {
  const Meta = () => globalThis.Meta, A = () => globalThis.Arena, C = () => globalThis.Champs, TD = () => globalThis.TowerData, Snd = () => globalThis.Sound, W = () => globalThis.Sim;
  const G = () => W().S.g, snd = (n, o) => Snd()?.play?.(n, o), esc = s => UI.esc(s), first = s => String(s).split(' ')[0], clamp01 = v => Math.max(0, Math.min(1, v || 0));
  const SFX = { hit: 'hit', crit: 'crit', heal: 'heal', down: 'down', rise: 'rescue', dead: 'death', cast: 'magic', wave: 'wave', shield: 'ward', burst: 'fire', miss: 'miss' };
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const WARN = { flood: 'The water is coming', bombs: 'Get clear!', freeze: 'Frozen still', enrage: 'Enraged!', summon: 'More of them', mirror: 'Mirror: blows come back', swap: 'Places swapped', devour: 'It is feeding' };
  let st = null;

  // Everything about a climber that a death would take away, read before the fight.
  function remember(id) {
    const c = C().get(id), S = W().S, p = c.pid != null ? S.people[c.pid] : null;
    const name = i => first(S.people[i].name), kids = p ? p.kids.filter(k => !S.people[k].dead).map(name) : [], partner = p?.partner != null && !S.people[p.partner].dead ? name(p.partner) : null;
    const city = c.kind === 'soul' ? W().CITIES[c.from.city]?.name || '' : '', job = c.from?.job && c.from.job !== 'Looking for work' ? c.from.job : '';
    const age = p && W().age ? Math.floor(W().age(p)) : c.from?.age;
    const fact = c.kind === 'legend' ? 'A Legend. They will be back, but not today.'
      : kids.length ? `${WORDS[kids.length] || kids.length} ${kids.length === 1 ? 'child' : 'children'} in ${city}.`
        : partner ? `${partner} is waiting up in ${city}.` : job ? `${/^[aeiou]/i.test(job) ? 'An' : 'A'} ${job.toLowerCase()} from ${city}.` : `From ${city}.`;
    return { id, name: c.name, kind: c.kind, lvl: c.lvl, xp: c.xp, job, city, age, kids, partner, joined: c.joined, climbs: c.climbs || 0, green: C().green(c), fact, fallen: C().line(id, 'down') };
  }

  // a scene the story has not shown yet, played once
  function tale(id) {
    return globalThis.Story?.scene && !G().story?.seen?.[id] ? UI.tell(id) : null;
  }

  // a fight that is already over: just the result page
  function show(el, r) {
    el.innerHTML = '<div class="st-battle st-over"><div class="st-result"></div></div>';
    st = { ...r, el, q: q => el.querySelector(q), watch: null, keys: null, settled: true, ended: true };
    results();
  }

  function mount(el, args = {}) {
    UI.earthOn = false;
    if (args.result) return show(el, args.result);
    const g = G(), lent = args.battle || null, titan = !!args.titan && !lent, floor = lent || titan ? null : args.floor || g.floor.best + 1;
    let party = lent ? lent.units.filter(u => u.side === 'us' && C().get(u.id)).map(u => u.id) : g.party.filter(id => C().get(id) && !C().ready(id, Date.now()));
    if (!lent && !party.length) party = C().autoParty(Date.now());
    if (!lent && (!party.length || !A()?.make)) { el.innerHTML = `<p class="empty">Nobody is fit to climb. Call someone, or let them rest.</p><p class="empty"><button class="btn go" data-do="ui-go" data-id="stair">Back to the Stair</button></p>`; st = null; return; }
    const have = lent && new Set(lent.powers.map(p => p.id));
    const powers = Object.entries(TD()?.POWERS || {}).filter(([id, p]) => lent ? have.has(id) : (p.floor || 0) <= g.floor.best + 1).map(([id, p]) => ({ id, ...p }));
    const snaps = Object.fromEntries(party.map(id => [id, remember(id)])), power = party.reduce((n, id) => n + C().power(id), 0); // before anyone is lost
    const b = lent || A().make({ floor: floor ?? undefined, titan: titan ? Meta().titan(Date.now()) : undefined, party: party.map(id => C().fighter(id)), seed: Math.floor(W().rand() * 1e9), powers: powers.map(p => p.id) });
    const info = b.info || {}, set = g.set;
    const place = titan ? 'Titan' : floor ? 'Floor ' + floor : info.name || 'Below';

    el.innerHTML = `<div class="st-battle">
      <canvas class="st-field" aria-label="The fight"></canvas>
      <div class="st-top">
        <div class="st-goal"><b class="st-floor">${esc(place)}</b><span class="st-obj"></span><span class="st-time num"></span></div>
        <div class="st-ctl"><button class="btn sm" data-do="st-speed" aria-label="Battle speed"></button><button class="btn sm" data-do="st-auto">Auto</button><button class="btn sm" data-do="st-pause">Pause</button><button class="btn sm" data-do="st-leave">Retreat</button></div>
        <div class="st-bossbar" hidden><b></b><span class="bar"><i></i></span></div>
      </div>
      <div class="st-banner" aria-live="polite"></div>
      <div class="st-fallen" hidden><div><b class="st-fname"></b><span class="st-ffact"></span></div><button class="btn big go" data-do="st-refuse">Refuse Death</button></div>
      <div class="st-bottom">
        <div class="st-party"></div>
        <div class="st-energy"><span class="bar"><i></i></span><b class="num">0</b></div>
        <div class="st-powers">${powers.map((p, i) => `<button class="st-power" data-power="${esc(p.id)}" aria-pressed="false" title="${esc(p.text || p.name)}"><i aria-hidden="true">${globalThis.Art?.icon?.(p.id) || ''}</i><span>${esc(p.name)}</span><small class="num">${p.cost}</small><em></em><kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}</div>
      </div>
      <div class="st-result" hidden></div>
    </div>`;
    const q = s => el.querySelector(s), canvas = q('canvas'), view = ArenaView.create(canvas);
    const ours = b.units.filter(u => u.side === 'us');
    q('.st-party').innerHTML = ours.map(u => `<button class="st-frame" data-uid="${esc(u.uid)}"><b>${esc(first(u.name))}</b><span class="bar st-hp"><i></i></span><span class="bar st-en"><i></i></span><small></small></button>`).join('');
    const s = st = { safe: titan || !!b.safe, done: null, hand: lent ? args.done || (() => UI.go('stair')) : null, power, el, q, b, view, titan, floor, snaps, party, powers, acc: 0, hold: 0, paused: false, armed: null, aim: null, beat: 0, settled: false, ended: false, boss: null, txt: new Map(), bosswait: false };
    const measure = () => view.resize(q('.st-top').offsetHeight, q('.st-bottom').offsetHeight);
    document.body.classList.add('st-fighting');
    st.watch = new ResizeObserver(measure); for (const sel of ['.st-field', '.st-bottom', '.st-top']) st.watch.observe(q(sel));
    measure(); view.snapshot(b);
    A().auto?.(b, !!set.auto); controls();

    const local = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const armAim = e => { if (s.armed) s.aim = local(e); };
    canvas.addEventListener('pointerdown', e => { if (s.bosswait) s.hold = 0.001; armAim(e); });
    canvas.addEventListener('pointermove', armAim);
    canvas.addEventListener('pointerup', e => { if (s.armed) { const p = local(e); cast(s.armed, ...view.toField(p.x, p.y)); } });
    // press a power and drag onto the field, or tap it and then tap the field
    q('.st-powers').addEventListener('pointerdown', e => {
      const btn = e.target.closest('.st-power'); if (!btn || btn.disabled) return;
      const id = btn.dataset.power;
      if (powers.find(x => x.id === id).target !== 'point') return;
      if (btn.hasPointerCapture?.(e.pointerId)) btn.releasePointerCapture(e.pointerId);
      const over = ev => document.elementFromPoint(ev.clientX, ev.clientY) === canvas;
      const move = ev => { if (over(ev)) { if (s.armed !== id) arm(id); s.aim = local(ev); } };
      const up = ev => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (st === s && s.armed === id && ev.type === 'pointerup' && over(ev)) { const r = local(ev); cast(id, ...view.toField(r.x, r.y)); } };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    q('.st-powers').addEventListener('click', e => { const btn = e.target.closest('.st-power'); if (btn && !btn.disabled) press(btn.dataset.power); });
    q('.st-party').addEventListener('click', e => {
      const f = e.target.closest('.st-frame'), u = f && s.b.units.find(v => String(v.uid) === f.dataset.uid); if (!u) return;
      if (s.armed) cast(s.armed, u.x, u.y); else view.say(u.uid, C().line(u.id, u.hp < u.max * 0.35 ? 'lowhp' : 'tap'));
    });
    s.keys = e => {
      if (st !== s || s.settled || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog')) return;
      const p = s.powers[+e.key - 1];
      if (p) { if (!q(`[data-power="${p.id}"]`).disabled) press(p.id, true); }
      else if (e.key === ' ' && !e.target.closest?.('button')) { s.paused = !s.paused; controls(); e.preventDefault(); }
      else if (e.key === 'Escape') arm(null);
    };
    addEventListener('keydown', s.keys);
    Snd()?.music?.(info.boss ? 'boss' : 'battle');
    const act = Math.ceil((floor || 1) / 10);
    const intro = floor && floor <= 100 && (floor % 10 === 1 ? tale(`act${act}-arrive`) : floor % 10 === 0 ? tale(`act${act}-boss`) : floor === g.floor.best + 1 && (floor === 2 ? tale('lesson-powers') : floor === 6 && tale('lesson-refuse')));
    // the opening events (a boss walking in) wait until any scene is over
    const open = () => { if (st !== s) return; banner(info.name || place, plainGoal(b)); drain(); };
    if (intro) intro.then(open); else open();
  }

  const plainGoal = b => st?.titan ? 'Hurt it as much as you can' : ({ slay: 'Defeat everyone', hold: 'Stay alive until the clock runs out', guard: 'Keep the lantern lit', escort: 'Get the cart across', boss: 'Bring it down' })[b.info?.objective?.type || b.info?.objective] || 'Defeat everyone';
  function banner(title, sub, cls = '') {
    const d = st.q('.st-banner'); d.className = 'st-banner'; d.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; void d.offsetWidth; d.className = 'st-banner show ' + cls;
  }
  // real time while somebody can still be saved; the chosen speed comes back by itself
  const pace = () => atStake(st) && dying() ? 1 : G().set.battle || 1;
  function controls() {
    const set = G().set;
    st.q('[data-do=st-auto]').setAttribute('aria-pressed', !!set.auto);
    const p = st.q('[data-do=st-pause]'); p.setAttribute('aria-pressed', st.paused); p.textContent = st.paused ? 'Resume' : 'Pause';
  }
  function arm(id) {
    st.armed = id; st.aim = null;
    for (const btn of st.el.querySelectorAll('.st-power')) btn.setAttribute('aria-pressed', btn.dataset.power === id);
    st.q('.st-battle').classList.toggle('st-aiming', !!id);
  }
  // keyboard has no pointer, so it aims for the player
  function bestPoint(id) {
    const alive = side => st.b.units.filter(u => u.side === side && u.state !== 'down' && u.state !== 'dead' && u.state !== 'gone');
    if (id === 'smite' || id === 'slow') { const foes = alive('them'), crowd = p => foes.filter(f => Math.abs(f.x - p.x) < 110).length; return foes.sort((p, q) => crowd(q) - crowd(p))[0]; }
    return alive('us').sort((p, q) => p.hp / p.max - q.hp / q.max)[0];
  }
  const dying = () => st.b.units.filter(u => u.side === 'us' && u.state === 'down').sort((p, q) => p.bleed - q.bleed)[0];
  function press(id, keyboard) {
    const p = st?.powers.find(x => x.id === id); if (!p) return;
    if (p.target === 'all') return void cast(id, 500, 210);
    if (p.target === 'downed') { const u = dying(); if (u) cast(id, u.x, u.y); else UI.toast('Nobody needs that yet.'); return; }
    if (keyboard) { const u = bestPoint(id); if (u) cast(id, u.x, u.y); return; }
    arm(st.armed === id ? null : id);
  }
  function cast(id, x, y) {
    if (!st || st.settled) return;
    if (A().cast(st.b, id, x, y)) drain(); else snd('error');
    arm(null);
  }

  function drain() {
    const { b, view } = st;
    for (const e of b.ev || []) {
      if (e.seen) continue; e.seen = true;
      st.hold = Math.max(st.hold, view.event(e, b));
      if (e.k === 'power') snd(e.id);
      if (SFX[e.k]) snd(SFX[e.k], { pitch: e.k === 'hit' ? 0.85 + (b.tick % 7) / 20 : 1, vol: e.k === 'hit' || e.k === 'miss' ? 0.35 : 0.8 });
      const u = b.units.find(v => v.uid === e.uid);
      if (e.k === 'say') view.say(e.uid, e.text && /\s|[.!?]$/.test(e.text) ? e.text : C().line(u?.id ?? e.id, e.text || 'tap', e.who));
      else if (e.k === 'wave' && b.waves > 1 && (e.n || b.wave) > 1) banner(`Wave ${e.n || b.wave} of ${b.waves}`, '', 'small');
      else if (e.k === 'cast' && WARN[e.text]) { banner(WARN[e.text], '', 'warn'); snd('wave'); }
      else if (e.k === 'boss') {
        const def = TD()?.BOSSES?.[u?.enemy || e.id];
        if (st.boss == null && u) {
          st.boss = u.uid; const name = def?.name || u.name, bar = st.q('.st-bossbar'); bar.hidden = false; bar.firstElementChild.textContent = name;
          banner(name, def?.title || 'Somebody’s favourite, once.', 'boss'); st.hold = 2.4; st.bosswait = true; snd('boss');
        }
        view.say(e.uid, e.text);
      }
    }
    record();
  }

  // Who is in danger right now, kept outside the save so a reload cannot undo it. b.downed also lists the rescued, so read the units.
  const KEY = 'tts-battle';
  const atStake = s => !!s && !s.settled && !s.safe && !s.hand && !!s.floor;
  function record() {
    if (!atStake(st)) return;
    const downed = st.b.units.filter(u => u.side === 'us' && !u.summon && u.state === 'down').map(u => u.id), dead = [...st.b.dead];
    const up = st.b.party.filter(id => !downed.includes(id) && !dead.includes(id)); // they hear the last words
    const json = JSON.stringify({ born: G().born, floor: st.floor, downed, dead, up, tried: st.b.units.filter(u => u.side === 'us' && u.tried).map(u => u.id) });
    if (json === st.stored) return;
    st.stored = json; store(json);
  }
  function store(json) { try { if (json) localStorage.setItem(KEY, json); else localStorage.removeItem(KEY); } catch {} }

  // start-up: a fight cut off by a reload counts as a retreat
  function recover(now) {
    try {
      let rec = null;
      try { rec = JSON.parse(localStorage.getItem(KEY)); } catch { store(''); } // a mangled record is just dropped
      if (!rec) return false;
      store('');
      if (rec.born !== G().born) return false;
      const known = ids => (ids || []).filter(id => C().get(id));
      const dead = known(rec.dead), downed = known(rec.downed), hurt = [...downed, ...dead], party = [...hurt, ...known(rec.up)];
      if (!party.length) return false;
      const snaps = Object.fromEntries(party.map(id => [id, remember(id)])), power = party.reduce((n, id) => n + C().power(id), 0);
      const fallen = [...dead, ...downed.filter(() => W().rand() >= 0.6)];
      // a stand-in for the lost battle, so Arena settles it exactly as it settles a retreat
      const b = { over: true, win: false, withdrew: true, floor: rec.floor, party, units: party.map(id => ({ side: 'us', id, uid: id, hp: 1, tried: !!rec.tried?.includes(id) })),
        downed: hurt, dead: fallen, kills: {}, damage: 0, t: 0, tick: 0, info: A().floorInfo(rec.floor) };
      const done = A().done(b), out = A().settle(b, now) || {}, scene = globalThis.Story?.onFloor?.(rec.floor, false);
      UI.save();
      UI.go('battle', { result: { b, done, out, scene, snaps, power, party, floor: rec.floor, recovered: true } });
      return true;
    } catch (e) { console.error(e); store(''); return false; }
  }
  ArenaView.recover = recover;
  ArenaView.calm = () => !st || !!st.shown && performance.now() - st.shown > 1500 && !st.titan && !st.done?.dead?.length; // the result has been counted up, and nobody died

  // write to the DOM only when a value changes
  const put = (key, node, value, apply) => { if (st.txt.get(key) !== value) { st.txt.set(key, value); apply(node, value); } };
  const text = (key, node, v) => put(key, node, v, (n, x) => { n.textContent = x; });
  const width = (key, node, k) => put(key, node, Math.round(clamp01(k) * 200), (n, x) => { n.style.width = x / 2 + '%'; });
  function panels() {
    const { b, q } = st;
    text('obj', q('.st-obj'), plainGoal(b) + (b.waves > 1 ? ` (wave ${Math.min(b.wave || 1, b.waves)}/${b.waves})` : ''));
    const left = b.timeLeft == null ? null : Math.max(0, Math.ceil(b.timeLeft));
    text('time', q('.st-time'), left == null ? '' : Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
    text('pace', q('[data-do=st-speed]'), 'x' + pace());
    text('en', q('.st-energy b'), Math.floor(b.energy)); width('enbar', q('.st-energy i'), b.energy / 100);
    const down = dying();
    for (const p of st.powers) {
      const btn = q(`[data-power="${p.id}"]`), cd = Math.ceil((b.powers.find(x => x.id === p.id)?.cd || 0) / 10);
      const off = cd > 0 || b.energy < p.cost || (p.target === 'downed' && !down);
      put('p' + p.id, btn, off, (n, v) => { n.disabled = v; });
      text('cd' + p.id, btn.querySelector('em'), cd > 0 ? cd : '');
      put('lit' + p.id, btn, p.target === 'downed' && !!down && !off, (n, v) => n.classList.toggle('st-urgent', v));
    }
    if (st.armed && q(`[data-power="${st.armed}"]`).disabled) arm(null);
    for (const f of q('.st-party').children) {
      const u = b.units.find(v => String(v.uid) === f.dataset.uid); if (!u) continue;
      const k = 'f' + u.uid;
      width(k + 'h', f.querySelector('.st-hp i'), u.hp / u.max); width(k + 'e', f.querySelector('.st-en i'), u.energy / 100);
      text(k + 's', f.querySelector('small'), u.state === 'down' ? (st.safe ? 'Down' : `${Math.ceil(u.bleed / 10)}s left`) : u.state === 'dead' ? 'Fallen' : Math.ceil(u.hp) + '');
      put(k + 'c', f, u.state === 'down' ? 'down' : u.state === 'dead' ? 'dead' : u.hp < u.max * 0.35 ? 'low' : '', (n, v) => { n.dataset.state = v; });
    }
    if (b.prop) { const bar = q('.st-bossbar'); bar.hidden = false; bar.classList.add('st-prop'); text('prop', bar.firstElementChild, b.prop.kind === 'cart' ? 'The cart' : 'The lantern'); width('propbar', bar.querySelector('i'), b.prop.hp / b.prop.max); }
    const boss = !b.prop && b.units.find(u => u.uid === st.boss) || !b.prop && b.units.find(u => u.boss && u.side === 'them');
    if (boss) { const bar = q('.st-bossbar'); if (bar.hidden) { bar.hidden = false; bar.firstElementChild.textContent = boss.name; } width('boss', bar.querySelector('i'), boss.hp / boss.max);
      if (st.titan) text('tdmg', bar.firstElementChild, `${b.info.name}: ${UI.num(b.damage)} damage`); } // a Titan cannot be killed, so count what was done
    put('fallen', q('.st-fallen'), down ? down.id : null, (n, id) => {
      n.hidden = id == null; if (id == null) return;
      n.querySelector('.st-fname').textContent = st.snaps[id]?.name || down.name; n.querySelector('.st-ffact').textContent = !st.safe ? st.snaps[id]?.fact || '' : st.titan ? 'Down. Nobody dies to a Titan.' : 'Down. Wakes at the door.';
    });
    const rb = q('[data-do=st-refuse]'), rp = st.powers.find(p => p.id === 'refuse');
    put('rv', rb, !!rp, (n, v) => { n.hidden = !v; });
    if (rp) { put('rd', rb, q('[data-power=refuse]').disabled, (n, v) => { n.disabled = v; }); text('rt', rb, b.energy < rp.cost ? `Refuse Death (${rp.cost} energy)` : 'Refuse Death'); }
  }

  function tick(dt) {
    if (!st || st.ended) return;
    const { b, view } = st, frozen = st.paused || !!document.querySelector('dialog');
    let simDt = 0;
    if (!frozen && !st.settled) {
      if (st.hold > 0) { st.hold -= dt; if (st.hold <= 0) { st.bosswait = false; } }
      else simDt = dt * pace();
    }
    st.acc += simDt;
    while (st.acc >= 0.1 && !b.over && !(st.hold > 0)) { view.snapshot(b); A().step(b); drain(); st.acc -= 0.1; }
    if (st.hold > 0) st.acc = Math.min(st.acc, 0.099);
    view.draw(b, { alpha: st.settled ? 1 : Math.min(1, st.acc / 0.1), dt: frozen ? 0 : dt, shake: G().set.shake !== false, safe: st.safe, aim: st.armed && st.aim });
    if (!st.settled) {
      panels();
      if (!frozen && !st.safe && dying()) { st.beat -= dt; if (st.beat <= 0) { st.beat = 0.9; snd('heartbeat'); } }
      // settle the moment it is decided, so nothing between here and the next save can undo it
      if (A().done(b)) finish();
    } else if (!frozen) { st.after -= dt; if (st.after <= 0) { st.ended = true; if (st.hand) st.hand(st.b); else results(); } }
  }

  function finish() {
    const s = st, b = s.b, d = A().done(b);
    s.settled = true; s.done = d; s.paused = false; // a retreat while paused: nothing left to hold still
    if (s.hand) { arm(null); s.q('.st-fallen').hidden = true; s.after = d.withdrew ? 0.2 : 1.4; if (!d.withdrew) banner(d.win ? 'Cleared' : 'Beaten', ''); snd(d.win ? 'victory' : 'defeat'); return; }
    s.titanBest = G().titan?.best || 0;
    store('');
    s.out = A().settle(b, Date.now()) || {};
    s.scene = s.titan ? null : globalThis.Story?.onFloor?.(s.floor, !!d.win);
    UI.save();
    arm(null); s.q('.st-fallen').hidden = true;
    s.after = d.withdrew ? 0.2 : 1.4;
    if (!d.withdrew) banner(s.titan ? 'It shrugs you off' : d.win ? 'Cleared' : 'Beaten', '', d.win || s.titan ? '' : 'small');
    snd(d.win ? 'victory' : 'defeat');
  }

  // what went wrong, and one thing to do about it
  function advice(s) {
    const b = s.b, d = s.done, foes = b.units.filter(u => u.side === 'them' && u.hp > 0 && u.state !== 'gone'), ours = b.units.filter(u => u.side === 'us');
    const power = s.power, need = b.info?.power || 0, obj = b.info?.objective?.type || b.info?.objective;
    const left = `${foes.length} ${foes.length === 1 ? 'enemy' : 'enemies'}`;
    const why = d.withdrew ? 'You pulled them out.' : b.prop && b.prop.hp <= 0 ? `The ${b.prop.kind} was destroyed.` : b.timeLeft != null && b.timeLeft <= 0 ? `Time ran out with ${left} still standing.` : `Everyone went down with ${left} still standing.`;
    const home = s.party.map(id => C().get(id)).filter(Boolean), who = home.length ? home : C().list(); // the dead can learn nothing more
    const more = Object.values(s.snaps).some(x => x.green >= 0.1) ? 'Some of them have the level but not the battles. Win easier floors with your people first.' : !who.length || who.some(c => c.lvl < Balance.cap(c.star)) ? 'Feed essence to your champions, or replay a floor you know.' : who.some(c => c.star < Math.min(7, c.pot)) ? 'Your champions are at their level cap. Promote them, or replay a floor you know.' : 'Your champions cannot level any further. Better gear and new skills are what is left.';
    const has = cls => ours.some(u => u.cls === cls), max = C().partyMax();
    const tip = !C().list().length ? 'Nobody is left. Call new people, and win the first floors with them before you send them back up here.'
      : b.prop && b.prop.hp <= 0 ? `Half of them run straight for the ${b.prop.kind}. Smite them when they reach it, or let a warden draw them off.`
      : s.party.length < max && C().list().length > s.party.length ? `You had room for ${max - s.party.length} more. Fill the party.`
      : need && power < need ? `Your party has ${UI.pair(power, need).join(' power and this floor wants about ')}. ${more}`
        : !has('mender') && C().list(c => c.cls === 'mender').length ? 'Take a mender. A touch gets the bleeding back up for free.'
          : !has('warden') && C().list(c => c.cls === 'warden').length ? 'Put a warden in front to take the hits.'
            : obj === 'guard' || obj === 'escort' ? 'Smite what reaches the thing you are protecting before anything else.'
              : 'Keep 50 energy back for Refuse Death, and use Smite where they bunch up.';
    return { why, tip };
  }

  const lost = s => (s.done.dead || []).filter(id => G().dead.some(d => d.id === id));
  function results() {
    const s = st;
    document.body.classList.remove('st-fighting');
    const box = s.q('.st-result'); box.hidden = false;
    s.q('.st-battle').classList.add('st-over');
    const graves = lost(s).map(id => s.snaps[id]).filter(Boolean);
    const next = () => { const g = graves.shift(); if (g) return grave(box, g, next, s.out.words?.[g.id]); Snd()?.music?.('sanctum'); summary(box, s); };
    if (graves.length) Snd()?.music?.('memorial');
    next();
  }
  function grave(box, c, next, words) { // words: the last ones, and who heard them
    const days = Math.max(0, Math.floor((Date.now() - c.joined) / 86400000));
    const served = `${days ? `${days} day${days > 1 ? 's' : ''}` : 'Less than a day'} in your service${c.climbs ? `, ${c.climbs} climb${c.climbs > 1 ? 's' : ''}` : ''}.`;
    const fam = [c.partner, ...c.kids].filter(Boolean), alike = new Set([first(c.name), ...fam]).size <= fam.length; // namesakes, also of the dead, read like a mistake, so say who they are instead
    const kin = [c.partner && 'a partner', c.kids.length && `${c.kids.length} ${c.kids.length > 1 ? 'children' : 'child'}`].filter(Boolean).join(' and ');
    const left = alike ? `They leave ${kin} in ${c.city}.` : fam.length ? `${fam.length > 1 ? fam.slice(0, -1).join(', ') + ' and ' + fam.at(-1) : fam[0]} ${fam.length > 1 ? 'are' : 'is'} still in ${c.city}.` : c.city ? `Somebody in ${c.city} will notice the empty chair.` : '';
    box.innerHTML = `<div class="st-grave" role="alertdialog" aria-label="${esc(c.name)} has died"><canvas width="160" height="180" data-art="champ:${esc(c.id)}"></canvas><h2 class="h1">${esc(c.name)}</h2>
      <p>${[c.age ? esc(c.age) + ' years old' : '', esc(c.job)].filter(Boolean).join('. ')}</p><p>${esc(left)}</p>${words?.text ? `<p>“${esc(words.text)}”</p><p class="st-served">${esc(words.who)} heard it, and promised.</p>` : ''}<p class="st-served">${esc(served)}</p><button class="btn big">Remember them</button></div>`;
    UI.paint(box); box.scrollTop = 0;
    const btn = box.querySelector('button'); btn.focus({ preventScroll: true }); btn.onclick = () => { snd('tap'); next(); };
  }

  async function summary(box, s) {
    const d = s.done, out = s.out, b = s.b, win = d.win, n = s.floor;
    const res = Object.entries(out.rewards || {}).filter(([k, v]) => typeof v === 'number' && v > 0 && k !== 'gear');
    const alive = s.party.filter(id => C().get(id));
    const speaker = alive[(b.tick || 0) % (alive.length || 1)];
    const given = out.lines?.[0], line = (typeof given === 'string' ? given : given?.text) || (speaker != null && (win || lost(s).length) ? C().line(speaker, win ? 'win' : 'allydeath') : '');
    const who = typeof given === 'string' || given?.text ? given.who || '' : speaker != null ? C().get(speaker).name : '';
    const settled = C().list(c => C().settled(c));
    const learned = id => { // what this floor taught them
      const g = out.grown?.[id], up = Object.entries(g?.up || {}).filter(([, v]) => v >= 0.05).map(([k, v]) => `${{ hp: 'Health', atk: 'Attack', def: 'Defence', crit: 'Crit' }[k]} +${v.toFixed(1)}%`);
      return `${up.length ? `<small class="st-up">${up.join(', ')}</small>` : ''}${g?.skill ? `<small class="st-up"><b>Learned ${esc(HeroData.SKILLS[g.skill].name)}</b></small>` : ''}${g?.risen ? `<small class="st-up"><b>Now ${esc(g.risen)}.</b> ${esc(HeroData.RANKS.find(r => r[0] === g.risen)[1])}</small>` : ''}`;
    };
    const rows = alive.map(id => {
      const c = C().get(id), was = s.snaps[id], up = c.lvl - was.lvl, k = c.lvl >= Balance.cap(c.star) ? 1 : c.xp / C().xpNeed(c.lvl), from = up ? 0 : was.xp / C().xpNeed(was.lvl);
      return `<li><canvas width="80" height="90" data-art="champ:${esc(id)}"></canvas><div><b>${esc(c.name)}</b><span class="bar"><i style="width:${clamp01(from) * 100}%" data-to="${clamp01(k) * 100}"></i></span>${learned(id)}</div>${up > 0 ? `<em class="tag">Level ${c.lvl}</em>` : `<small>Level ${c.lvl}</small>`}${c.away > Date.now() ? '<small class="st-hurt">Fell, away to recover</small>' : c.wound > Date.now() ? '<small class="st-hurt">Wounded</small>' : ''}</li>`;
    }).join('');
    const loot = (out.loot || []).map(gid => { const it = G().gear[gid]; return it ? `<div class="card r${it.rar}"><canvas width="80" height="80" data-art="gear:${esc(gid)}"></canvas><b>${esc(it.name)}</b></div>` : ''; }).join('');
    const quote = line ? `<p class="st-quote">“${esc(line)}”${who ? ` <small>${esc(who)}</small>` : ''}</p>` : '';
    let head, body = '', buttons;
    if (s.titan) {
      const score = Math.round(out.score ?? d.damage ?? 0);
      head = `<h2 class="h1">${UI.num(score)} damage</h2><p>${score > s.titanBest ? 'A new best for this week.' : 'This week’s best: ' + UI.num(s.titanBest) + '.'}</p>`;
      buttons = `<button class="btn big go" data-do="st-titan-loot">Titan rewards</button><button class="btn" data-do="ui-go" data-id="stair">Back to the Stair</button>`;
    } else if (win) {
      head = `<h2 class="h1">Floor ${n} cleared</h2><div class="st-stars" role="img" aria-label="${d.stars} of 3 stars">${[1, 2, 3].map(i => `<span class="${i <= d.stars ? 'on' : ''}" style="--i:${i}">★</span>`).join('')}</div>`;
      buttons = `<button class="btn big go" data-do="st-next">Floor ${n + 1}</button><button class="btn" data-do="ui-go" data-id="stair">The Stair</button><button class="btn" data-do="st-again">Again</button>`;
    } else {
      const a = s.recovered ? { why: 'The fight was cut off, so it counts as a retreat.', tip: s.b.downed.length ? 'Anyone who was down when you left had a 60% chance.' : 'Nobody was down, so everyone got out.' } : advice(s);
      head = `<h2 class="h1">${d.withdrew ? 'Pulled out' : `Floor ${n} holds`}</h2><p>${esc(a.why)}</p>`;
      body = `<p class="st-tip panel">${esc(a.tip)}</p>`;
      const hurt = alive.length < s.party.length || alive.some(id => C().ready(id, Date.now())) || s.power < (b.info?.power || 0); // the same people would only lose again
      buttons = `${!C().list().length ? '<button class="btn big go" data-do="ui-go" data-id="summon">Call someone</button>' : hurt ? '<button class="btn big go" data-do="ui-go" data-id="champs">See to your champions</button><button class="btn" data-do="st-again">Try again</button>' : '<button class="btn big go" data-do="st-again">Try again</button><button class="btn" data-do="ui-go" data-id="champs">Champions</button>'}<button class="btn" data-do="ui-go" data-id="stair">The Stair</button>`;
    }
    box.innerHTML = `<div class="st-summary ${win ? 'st-won' : 'st-lost'}">${head}
      ${out.first && win ? '<p><em class="tag">First clear</em></p>' : ''}${res.length ? `<div class="st-loot">${res.map(([k, v]) => `<div>${UI.icon(k)}<b class="num" data-count="${v}">+0</b><small>${k === 'dust' ? 'Stardust' : k[0].toUpperCase() + k.slice(1)}</small></div>`).join('')}</div>` : ''}
      ${win && out.first && n === Balance.train.stayFloor && settled.length ? `<p class="panel"><b>${esc(settled.map(c => first(c.name)).join(', '))} ${settled.length > 1 ? 'have' : 'has'} chosen to stay.</b> From here on, everybody who does not want to go home can train twice as far, and does it alone.</p>` : ''}
      ${loot ? `<div class="st-gear">${loot}</div>` : ''}${body}${out.feels?.length ? `<ul class="st-people">${out.feels.map(f => `<li>${esc(f.text)}</li>`).join('')}</ul>` : ''}${rows ? `<ul class="st-xp">${rows}</ul>` : ''}${quote}<div class="st-buttons">${buttons}</div></div>`;
    UI.paint(box); box.scrollTop = 0;
    box.querySelector('.go')?.focus({ preventScroll: true });
    const t0 = performance.now(), counts = box.querySelectorAll('[data-count]');
    const count = t => { const k = Math.max(0, Math.min(1, (t - t0) / 900)); for (const c of counts) c.textContent = '+' + UI.num(c.dataset.count * (1 - (1 - k) ** 3)); if (k < 1 && box.isConnected) requestAnimationFrame(count); };
    requestAnimationFrame(count);
    setTimeout(() => { if (!box.isConnected) return; for (const i of box.querySelectorAll('[data-to]')) i.style.width = i.dataset.to + '%'; if (res.length) UI.fly(box.querySelector('.st-loot'), Object.fromEntries(res)); }, 500);
    if (out.levels?.length) setTimeout(() => snd('levelup'), 700);
    s.shown = performance.now();
    const id = s.scene; s.scene = null; if (id) await UI.tell(id);
  }

  // go straight up if the same party can, otherwise show why not
  function climb(n) {
    const now = Date.now(), t = globalThis.Feel?.today(now), fit = st.party.every(id => C().get(id) && !C().ready(id, now));
    // straight on only when there is nothing the player would want to know first
    const calm = !t || !(t.away.length + t.sick.length + t.eager.length + t.unwilling.length);
    UI.go(fit && calm ? 'battle' : 'stair', { floor: n });
  }
  UI.on('st-speed', () => { const set = G().set; set.battle = (set.battle || 1) % 3 + 1; controls(); });
  UI.on('st-auto', () => { const set = G().set; set.auto = !set.auto; A().auto?.(st.b, set.auto); controls(); });
  UI.on('st-pause', () => { if (st.settled) return; st.paused = !st.paused; controls(); });
  async function retreat() {
    const s = st;
    if (await UI.confirm({ title: 'Retreat?', text: s.safe ? 'You leave this fight. Nobody dies.' : 'Everyone standing gets out. Each fallen champion has a 60% chance.', yes: 'Retreat', danger: true }) && st === s && !s.settled) { A().withdraw(s.b); drain(); }
  }
  UI.on('st-leave', retreat);
  // walking away from a Stair fight is a retreat, so ask first
  const go = UI.go;
  UI.go = (name, args) => {
    if (!atStake(st)) return go(name, args);
    if (!document.querySelector('dialog')) retreat();
    return false;
  };
  UI.on('st-refuse', () => press('refuse'));
  UI.on('st-next', () => climb(st.floor + 1));
  UI.on('st-again', () => climb(st.floor));
  UI.on('st-titan-loot', () => UI.go('goals', { tab: 'titan' }));

  // ui.js's own buttons skip the check above; settle there and then, and come back with the result
  function leave() {
    document.body.classList.remove('st-fighting');
    if (atStake(st)) {
      A().withdraw(st.b); finish();
      const r = { ...st }; setTimeout(() => go('battle', { result: r }), 0);
    }
    if (st?.scene) UI.play(st.scene); // left before the result page came to it
    if (st) { st.watch?.disconnect(); removeEventListener('keydown', st.keys); st = null; }
  }
  UI.screen('battle', { title: 'The Stair', mount, tick: dt => tick(dt), leave });
}
if (typeof module !== 'undefined') module.exports = ArenaView;
