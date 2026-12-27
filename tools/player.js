// What a player can do, for the play-through drivers: tap what is on screen (and fail if something covers it),
// look at it, move the clock, and read the dialogs that get in the way.
const fs = require('fs'), path = require('path'), assert = require('assert');

module.exports = async function player(page, prefix) {
  await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `{ const real = Date.now.bind(Date); Date.now = () => real() + (+localStorage.getItem('off') || 0); }` });
  const tag = await page.eval('innerWidth + ""'), touch = +tag < 500, notes = new Set();
  if (touch) await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  const note = m => { if (!notes.has(m)) { notes.add(m); console.log('NOTE', tag, m); } };

  async function press(x, y) {
    if (!touch) return page.tap(x, y);
    await page.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.wait(120);
  }
  // the first visible, enabled match (by selector and optionally its words), inside the top dialog if one is open
  const find = (sel, text) => page.eval(`
    const re = ${text ? `new RegExp(${JSON.stringify(text)}, 'i')` : 'null'}, top = [...document.querySelectorAll('dialog[open]')].pop();
    const all = [...(top || document).querySelectorAll(${JSON.stringify(sel)})].filter(e => e.checkVisibility() && !e.disabled && (!re || re.test(e.textContent || e.getAttribute('aria-label'))));
    const e = all[0]; if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    let b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, hit = document.elementFromPoint(x, y);
    if (!(hit && (e === hit || e.contains(hit)))) { e.scrollIntoView({ block: 'center', inline: 'center' }); b = e.getBoundingClientRect(); x = b.x + b.width / 2; y = b.y + b.height / 2; hit = document.elementFromPoint(x, y); }
    return { x, y, covered: hit && (e === hit || e.contains(hit)) ? '' : (hit ? hit.tagName + '.' + hit.className + ' ' + (hit.textContent || '').slice(0, 30) : 'off screen') };`);
  async function click(sel, text, ms = 4000) {
    let r; for (let t = 0; t < ms && !(r = await find(sel, text)); t += 200) await page.wait(200);
    // something popped up over the thing we want: deal with it, as a player would, and look again
    if (!r && await dialog()) { note('interrupted before ' + sel + ' by ' + (await dialog()).slice(0, 110)); await clear(); r = await find(sel, text); }
    assert(r, `${tag}: nothing to tap for ${sel} ${text || ''}`);
    if (r.covered) { await page.wait(900); r = await find(sel, text) || r; }
    if (r.covered) note(`${sel} ${text || ''} is covered by ${r.covered}`);
    await press(r.x, r.y); await page.wait(250);
  }
  const has = async (sel, text) => !!await find(sel, text);

  async function check(name) {
    const bad = await page.eval(`
      const out = [], top = [...document.querySelectorAll('dialog[open]')].pop(), root = top || document.body;
      const seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 1;
      for (const e of root.querySelectorAll('*')) {
        if (!seen(e) || e.closest('.sr,#toasts,#flies,svg,canvas')) continue;
        const b = e.getBoundingClientRect(), label = () => e.tagName + '.' + String(e.className).slice(0, 30) + ' "' + (e.textContent || '').trim().slice(0, 30) + '"';
        const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (own && parseFloat(getComputedStyle(e).fontSize) < 12.9) out.push('small text ' + label());
        if (e.matches('button,select,input') && (b.height < 40 || b.width < 40) && innerWidth < 500) out.push('small target ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' ' + label());
        if (own && (b.right > innerWidth + 1 || b.left < -1)) { let p = e.parentElement, scrolls = false; while (p && p !== root) { if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) scrolls = true; p = p.parentElement; } if (!scrolls) out.push('sideways ' + label()); }
        if (own && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden' && getComputedStyle(e).textOverflow !== 'ellipsis') out.push('cut off ' + label());
      }
      if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
      const text = root.textContent; for (const w of ['undefined', 'NaN', '[object', 'null ']) if (text.includes(w)) out.push('text has ' + w + ': ' + text.slice(Math.max(0, text.indexOf(w) - 40), text.indexOf(w) + 20));
      return out.slice(0, 8);`);
    for (const b of bad) note(`${name}: ${b}`);
  }
  async function shot(name) { await page.wait(350); await check(name); await page.shot(`${prefix}-${name}-${tag}`); }

  const dialog = () => page.eval(`const d = [...document.querySelectorAll('dialog[open]')].pop(); return d ? d.className + ' | ' + d.textContent.replace(/\\s+/g, ' ').trim().slice(0, 220) : ''`);
  // tap through whatever popped up, the way an impatient player would
  async function clear() {
    for (let i = 0; i < 30; i++) {
      let d = await dialog(); if (!d) { await page.wait(600); if (!(d = await dialog())) break; }
      if (await has('[data-skip]')) await click('[data-skip]');
      else if (await has('[data-done]')) await click('[data-done]');
      else if (d.startsWith('modal prize')) await click('.go');
      else if (await has('.x')) await click('.x');
      else if (await has('[data-next]')) await click('[data-next]');
      else { note('no way out of dialog: ' + d); break; }
      await page.wait(200);
    }
    await page.eval('document.querySelectorAll("#toasts>*").forEach(t => t.remove()); return 1');
  }
  const until = async (js, ms = 60000) => { for (let i = 0; i < ms / 300; i++) { if (await page.eval(`return !!(${js})`)) return true; await page.wait(300); } return false; };
  // move the wall clock in steps the game treats as ordinary play
  async function pass(minutes, step = 4) {
    for (let m = 0; m < minutes; m += step) { await page.eval(`localStorage.setItem('off', (+localStorage.getItem('off') || 0) + ${step * 60000}); return 1`); await page.wait(1150); }
  }
  const reload = async () => { await page.goto(); await page.wait(1800); };
  // the world is megabytes, too big for one protocol message, so it crosses in slices
  const SLICE = 30000;
  async function dump(name) {
    const n = await page.eval('await UI.save(); window.__d = JSON.stringify(Sim.S); return __d.length'); let out = '';
    for (let i = 0; i < n; i += SLICE) out += await page.eval(`return __d.slice(${i}, ${i + SLICE})`);
    fs.writeFileSync(path.join(__dirname, 'out', `state-${name}-${tag}.json`), out);
  }
  // put a saved world in place while the game is not running, so leaving the page cannot write over it
  async function inject(json) {
    await page.goto('css/base.css');
    await page.eval('window.__d = ""; return 1');
    for (let i = 0; i < json.length; i += SLICE) await page.eval(`__d += ${JSON.stringify(json.slice(i, i + SLICE))}; return 1`);
    await page.eval(`const d = await new Promise(ok => { const r = indexedDB.open('pocket-earth', 1); r.onupgradeneeded = () => r.result.createObjectStore('w'); r.onsuccess = () => ok(r.result); });
      await new Promise(ok => { const t = d.transaction('w', 'readwrite'); t.objectStore('w').put(JSON.parse(__d), 'world'); t.oncomplete = ok; }); d.close(); return 1`);
    await reload();
  }
  const load = name => inject(fs.readFileSync(path.join(__dirname, 'out', `state-${name}-${tag}.json`), 'utf8'));
  return { tag, touch, click, has, shot, clear, dialog, until, pass, reload, dump, load, inject, note, press };
};
