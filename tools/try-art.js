// node tools/play.js tools/try-art.js 1400x1000 tools/gallery.html  (ONLY=souls,foes limits the sheets)
module.exports = async ({ page }) => {
  const only = (process.env.ONLY || 'souls,poses,legends,foes,scenes,sanctum,cards,fx,sound').split(',');
  for (const s of only) {
    const [name, query = ''] = s.split(':');
    await page.goto(`tools/gallery.html?s=${name}&${query}`);
    if (name === 'sound') {
      await page.tap(700, 500); // gesture, so the live context may start
      const bad = await page.eval('return await Sound.check()');
      console.log('sound', JSON.stringify(bad));
      if (bad.fail.length) throw new Error('sound check failed');
      continue;
    }
    await page.shot('art-' + s.replace(/\W+/g, '-'));
  }
  await page.goto('tools/gallery.html?s=none');
  // cards without a CSS size must not grow on each repaint on dense screens
  const sizes = await page.eval(`Object.defineProperty(window,'devicePixelRatio',{value:2,configurable:true});const c=document.createElement('canvas');c.width=200;c.height=260;document.body.append(c);
    const out=[];for(let i=0;i<3;i++){Art.portrait(c,{kind:'soul',cls:'blade',star:3,look:{skin:1,hair:2,sex:'f'}});out.push(c.clientWidth+'x'+c.clientHeight)}delete window.devicePixelRatio;c.remove();return out`);
  if (sizes.join() !== '200x260,200x260,200x260') throw new Error('card canvas grows: ' + sizes);
  console.log('dense card sizes ok');
  const ms = await page.eval(`const c=document.createElement('canvas');c.width=900;c.height=600;const g=c.getContext('2d'),o={};
    const time=(n,f)=>{f(0);g.getImageData(0,0,1,1);const s=performance.now();for(let i=1;i<=60;i++)f(i/60);g.getImageData(0,0,1,1);o[n]=+((performance.now()-s)/60).toFixed(2)};
    for(let a=1;a<=10;a++)time('act'+a,t=>Art.backdrop(g,a,900,600,t));time('sanctum',t=>Art.sanctum(g,{circle:10,barracks:10,yard:10,infirmary:10,forge:10,tavern:10,library:10,memorial:10,altar:10,houses:10,kitchen:10,storehouse:10},900,600,t));
    time('champions10',t=>{for(let i=0;i<10;i++)Art.soul(g,{skin:1,hair:i,sex:'f'},'blade',7,80*i+50,300,80,{t,state:'attack'})});return o`);
  console.log('ms per frame', JSON.stringify(ms));
  // in the real page: 20 mixed units, the sanctum, and no sprite cut off by its bitmap bounds
  await page.goto('index.html');
  const res = await page.eval(`
    const c = document.createElement('canvas'), o = {};
    const S = Object.keys(TowerData.ENEMIES);
    for (const dpr of [1.5, 2]) {
      c.width = 375 * dpr; c.height = 500 * dpr; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const unit = (i, t) => { const x = 30 + (i % 5) * 75, y = 90 + Math.floor(i / 5) * 110, st = ['idle', 'walk', 'attack', 'cast', 'down'][Math.floor(t / 1.3 + i) % 5], pose = { state: st, t: st === 'attack' || st === 'cast' ? t % 1.3 : t + i / 7, face: i < 10 ? 1 : -1, hurt: (i + Math.floor(t * 8)) % 9 === 0 };
        if (i < 7) Art.soul(g, { skin: i % 6, hair: i * 7, sex: 'f' }, ['warden', 'blade', 'lancer', 'hunter', 'ember', 'shade', 'mender'][i], 7, x, y, 70, pose); else if (i < 10) Art.legend(g, ['daybreak', 'hollow', 'winter'][i - 7], x, y, 70, pose); else Art.enemy(g, S[i * 3], x, y, 70, pose); };
      const frame = f => { g.clearRect(0, 0, 375, 500); for (let i = 0; i < 20; i++) unit(i, f / 60); };
      const time = (a, n) => { const s = performance.now(); for (let f = a; f < a + n; f++) frame(f); g.getImageData(0, 0, 1, 1); return +((performance.now() - s) / n).toFixed(2); };
      const cold = time(0, 390), warm = time(0, 390);
      o['dpr' + dpr] = { cold, warm, mb: Math.round(Art.cache.bytes / 1048576), sprites: Art.cache.count };
    }
    c.width = 900; c.height = 600; const g = c.getContext('2d'), b = { circle: 10, barracks: 10, yard: 10, infirmary: 10, forge: 10, tavern: 10, library: 10, memorial: 10, altar: 10, houses: 10, kitchen: 10, storehouse: 10 };
    const run = () => { const s = performance.now(); for (let f = 0; f < 240; f++) Art.sanctum(g, b, 900, 600, f / 60); g.getImageData(0, 0, 1, 1); return +((performance.now() - s) / 240).toFixed(2); };
    o.sanctum = { cold: run(), warm: run() };
    // clipping: any sprite with solid ink on its border was cut off by its box
    Art.cache.sprites.clear(); Art.cache.bytes = 0; const t = document.createElement('canvas').getContext('2d'), cut = new Set();
    const poses = []; for (const [state, ts] of [['idle', [0, .4, .8]], ['walk', [0, .2, .4]], ['attack', [0, .15, .25, .4, .6]], ['cast', [.3, .8]], ['down', [0]]]) for (const tt of ts) for (const face of [1, -1]) poses.push({ state, t: tt, face });
    const check = (name, draw) => { for (const p of poses) { Art.cache.sprites.clear(); Art.cache.bytes = 0; draw(p); for (const c of Art.cache.sprites.values()) { const q = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height; for (const [x, y, ww, hh] of [[0, 0, w, 1], [0, h - 1, w, 1], [0, 0, 1, h], [w - 1, 0, 1, h]]) { const d = q.getImageData(x, y, ww, hh).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) { cut.add(name + ':' + p.state); break; } } } } };
    for (const cls of ['warden', 'blade', 'lancer', 'hunter', 'ember', 'shade', 'mender', 'oracle', 'brawler', 'digger', 'trapper', 'piper']) for (const s of [1, 4, 5, 7]) check(cls + s, p => Art.soul(t, { skin: 1, hair: 10, sex: 'f' }, cls, s, 0, 0, 60, p));
    for (const c of Sim.CHARS) check(c.key, p => Art.legend(t, c.key, 0, 0, 60, p));
    for (const id of [...Object.keys(TowerData.ENEMIES), ...Object.keys(TowerData.BOSSES)]) check(id, p => Art.enemy(t, id, 0, 0, 60, p));
    o.clipped = [...cut];
    return o`);
  console.log(JSON.stringify(res));
  if (res.clipped.length) throw new Error('sprites clipped');
};
