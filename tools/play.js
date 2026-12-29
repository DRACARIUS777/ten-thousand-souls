// Headless browser driver with no dependencies: node tools/play.js <script.js> [WxH] [page.html]
// The script exports async ({ page }) => {...}. Each run has its own server, port and browser profile, so runs can overlap.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = process.env.OUT || path.join(__dirname, 'out'), wait = ms => new Promise(r => setTimeout(r, ms));
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
(async () => {
  const [script, size = '1280x800', start = 'index.html'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  fs.mkdirSync(OUT, { recursive: true });
  const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); }); }).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'play-'));
  const edge = spawn(EDGE, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--window-size=${w},${h}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let code = 0, ws;
  try {
    const port = await new Promise((ok, no) => { let s = ''; edge.stderr.on('data', d => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); setTimeout(() => no(new Error('browser did not start: ' + s)), 20000); });
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
    let id = 0; const open = new Map(), errors = [], logs = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const p = open.get(d.id); open.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); }
      else if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; errors.push((x.exception?.description || x.text) + ` @${x.url}:${x.lineNumber + 1}`); }
      else if (d.method === 'Runtime.consoleAPICalled') { const s = d.params.args.map(a => a.value ?? a.description).join(' '); logs.push(s); if (d.params.type === 'error') errors.push(s); } };
    const cdp = (method, params = {}) => new Promise((ok, no) => { open.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
    await cdp('Runtime.enable'); await cdp('Page.enable');
    const page = {
      errors, logs, wait, cdp,
      goto: async (p = start) => { await cdp('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/${p}` }); await wait(1500);
        for (let i = 0; i < 150 && !await page.eval('return document.readyState === "complete" && !document.getElementById("loading")').catch(() => false); i++) await wait(200); }, // a busy computer can need far longer than a fixed wait
      size: (W, H, mobile = false) => cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile }),
      eval: async js => { const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${/\breturn\b|;/.test(js) ? js : 'return ' + js}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      click: async sel => { const r = await page.eval(`const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:'center'}); const b=e.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2]`); if (!r) throw new Error('nothing matches ' + sel); await page.tap(...r); },
      tap: async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await wait(80); },
      shot: async name => { const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 70 }), f = path.join(OUT, name + '.jpg'); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); console.log('shot', f); },
      fps: () => page.eval('let n=0,on=true;(function f(){n++;on&&requestAnimationFrame(f)})();await new Promise(r=>setTimeout(r,2000));on=false;return n/2'),
    };
    await page.size(w, h, w < 500); await page.goto();
    await require(path.resolve(script))({ page });
    console.log(errors.length ? 'PAGE ERRORS:\n' + [...new Set(errors)].join('\n') : 'no page errors'); if (errors.length) code = 1;
  } catch (e) { console.error(e); code = 1; }
  ws?.close(); edge.kill(); server.close(); await wait(400); try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* still locked: temp folder, the system clears it */ }
  process.exit(code);
})();
