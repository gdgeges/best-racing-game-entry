// probe.mjs - headless playtest + screenshot driver for Apex Festival GP.
// Plain Node + Chrome DevTools Protocol (built-in WebSocket), no deps.
// WebGL runs on SwiftShader: --use-angle=swiftshader + --enable-unsafe-swiftshader.
//   node tools/probe.mjs keys            menu -> Enter -> countdown -> held-key drive
//   node tools/probe.mjs auto [secs]     ?auto=1 full race, poll until the player finishes
//   node tools/probe.mjs shot <name> <outfile>   capture one ?shot= scene as JPEG (<= 250 KB)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'game');
const CHROME = join(homedir(), '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome');
const PORT = 8941, CDP = 8942;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let path = decodeURIComponent(url.pathname);
  if (path === '/') path = '/index.html';
  const file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, r));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--hide-scrollbars',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--in-process-gpu',
  '--window-size=1280,800', '--remote-debugging-port=' + CDP,
  '--user-data-dir=' + join(homedir(), 'workspace/tools/tmp/apex-probe-profile'), 'about:blank',
], { stdio: 'ignore' });

async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + CDP + '/json')).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('CDP never came up');
}

const ws = new WebSocket(await connect());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 1;
const pending = new Map();
const pageErrors = [];
const netRequests = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') pageErrors.push('exception: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') pageErrors.push('log: ' + msg.params.entry.text);
  if (msg.method === 'Network.requestWillBeSent') netRequests.push(msg.params.request.url);
});
function send(method, params = {}) {
  return new Promise((resolve) => { const id = nextId++; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
}
async function evaluate(expr) {
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 400));
  return res.result?.result?.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function state() { return evaluate('window.__APEX'); }
async function key(code, type) {
  const keyMap = { Enter: 'Enter', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', KeyW: 'w', KeyR: 'r', Space: ' ' };
  await send('Input.dispatchKeyEvent', { type, key: keyMap[code] || code, code, windowsVirtualKeyCode: 0 });
}
async function tap(code) { await key(code, 'keyDown'); await sleep(90); await key(code, 'keyUp'); }

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

const mode = process.argv[2];
const base = 'http://127.0.0.1:' + PORT + '/index.html';

try {
  if (mode === 'boot') {
    await send('Page.navigate', { url: base });
    await sleep(2500);
    const gl = await evaluate('(() => { const c = document.createElement("canvas"); const g = c.getContext("webgl2") || c.getContext("webgl"); return g ? g.getParameter(g.VERSION) : null; })()');
    console.log('webgl:', gl);
    console.log('menu state:', JSON.stringify(await state()));
  } else if (mode === 'keys') {
    await send('Page.navigate', { url: base });
    await sleep(1200);
    console.log('menu state:', JSON.stringify(await state()));
    await tap('Enter');
    await sleep(500);
    let s = await state();
    console.log('after Enter:', s.screen, 'raceTime', s.raceTime);
    await sleep(2600);
    s = await state();
    console.log('after countdown:', s.screen, 'player', JSON.stringify(s.player));
    await key('ArrowUp', 'keyDown');
    for (let i = 0; i < 10; i++) {
      if (i === 3) await key('ArrowRight', 'keyDown');
      if (i === 6) await key('ArrowRight', 'keyUp');
      await sleep(700);
      s = await state();
      console.log('drive t+' + (i + 1) + ':', 'screen', s.screen, 'speed', s.player?.speed, 'total', s.player?.total, 'lap', s.player?.lap, 'place', s.player?.place);
    }
    await key('ArrowUp', 'keyUp');
  } else if (mode === 'auto') {
    const budget = parseInt(process.argv[3] || '300', 10);
    await send('Page.navigate', { url: base + '?auto=1' });
    await sleep(900);
    const t0 = Date.now();
    let last = null;
    while ((Date.now() - t0) / 1000 < budget) {
      const s = await state();
      if (!s) { await sleep(1200); continue; }
      last = s;
      if (s.player?.finished || s.screen === 'finished') {
        console.log('FINISHED', JSON.stringify(s.player));
        console.log('field:', JSON.stringify(s.cars));
        break;
      }
      if ((Date.now() - t0) % 20000 < 2100) console.log('t=' + Math.round((Date.now() - t0) / 1000) + 's', 'screen', s.screen, 'lap', s.player?.lap, 'place', s.player?.place, 'speed', s.player?.speed, 'total', s.player?.total);
      await sleep(2000);
    }
    if (last && !last.player?.finished) console.log('TIMEOUT last:', JSON.stringify(last.player), 'field:', JSON.stringify(last.cars));
  } else if (mode === 'shot') {
    const name = process.argv[3];
    const outFile = process.argv[4];
    await send('Page.navigate', { url: base + '?shot=' + name });
    await sleep(2600);
    const s = await state();
    console.log('shot state:', JSON.stringify(s.player), 'screen', s.screen);
    let quality = 82, buf = null;
    for (;;) {
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality, fromSurface: true });
      buf = Buffer.from(shot.result.data, 'base64');
      if (buf.length <= 250 * 1024 || quality <= 45) break;
      quality -= 9;
    }
    writeFileSync(outFile, buf);
    console.log('wrote', outFile, buf.length, 'bytes at quality', quality);
  } else {
    console.log('usage: probe.mjs boot | keys | auto [secs] | shot <name> <outfile>');
  }
} finally {
  console.log('pageErrors:', JSON.stringify(pageErrors));
  const external = netRequests.filter(u => !u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:'));
  console.log('externalRequests:', JSON.stringify(external));
  ws.close(); chrome.kill(); server.close();
}
