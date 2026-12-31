// Draws every logo file from logo/delta.html in a windowless Chrome:
//   site/assets/logo.png      the logo in the menu and on the loading screen
//   site/assets/favicon.png   the browser tab icon
//   site/js/logo-mask.js      the logo's shape as dots, for the stars of the loading screen
//   logo/astron-*.png, .svg   the logo, the mark and a square icon, for Roblox, Discord and anywhere else
// It also writes the logo's size into site/index.html. Run it after changing logo/delta.html:  node make-logo.mjs
// It needs Google Chrome installed and an internet connection (the typeface comes from Google Fonts).
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = new URL('./', import.meta.url), drawing = new URL('logo/delta.html', here).href;
const file = path => new URL(path, here);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 400), profile = mkdtempSync(join(tmpdir(), 'astron-logo-'));
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });

try {
  for (let i = 0; ; i++) { try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch (e) { if (i > 60) throw e; await sleep(250); } }
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const waiting = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id) waiting.get(m.id)?.(m.result ?? m.error); };
  const send = (method, params = {}) => new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const run = async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value; };
  for (const d of ['Page', 'Runtime']) await send(d + '.enable');
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); // nothing behind the drawing

  // Opens the drawing with the given settings and waits until it has been laid out in its own typeface.
  async function open(query, scale) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1100, deviceScaleFactor: scale, mobile: false });
    await send('Page.navigate', { url: `${drawing}?${query}` });
    for (let i = 0; ; i++) {
      const box = await run('window.__box ? JSON.stringify(window.__box) : ""').catch(() => '');
      if (box) { await sleep(300); const got = JSON.parse(box); if (!got.fonts) throw new Error('The typeface did not load, so nothing was written. Check the internet connection.'); return got; }
      if (i > 80) throw new Error('The drawing did not finish loading.');
      await sleep(250);
    }
  }
  async function picture(query, scale, to) {
    const box = await open(query, scale);
    const png = Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.w, height: box.h, scale: 1 } })).data, 'base64');
    writeFileSync(file(to), png);
    console.log(`${to}: ${box.w * scale} x ${box.h * scale}`);
    return { png, w: box.w * scale, h: box.h * scale };
  }

  const logo = await picture('show=logo&ink=white&h=120', 3, 'site/assets/logo.png');
  await picture('show=icon&ink=white&size=128', 1, 'site/assets/favicon.png');
  await picture('show=logo&ink=white&h=120', 5, 'logo/astron-logo-white.png');
  await picture('show=logo&ink=black&h=120', 5, 'logo/astron-logo-black.png');
  await picture('show=mark&ink=white&h=252', 4, 'logo/astron-mark-white.png');
  await picture('show=icon&ink=white&size=512', 2, 'logo/astron-icon.png');
  for (const ink of ['white', 'black']) {
    await open(`show=mark&ink=${ink}`, 1);
    writeFileSync(file(`logo/astron-mark-${ink}.svg`), await run('window.__svg') + '\n');
    console.log(`logo/astron-mark-${ink}.svg`);
  }

  // The shape of the logo as on/off dots, read from the picture just made.
  const W = 480, H = Math.round(W * logo.h / logo.w);
  const bits = await run(`new Promise((done, fail) => { const im = new Image(); im.onerror = () => fail(new Error('picture')); im.onload = () => {
    const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H};
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, ${W}, ${H});
    const px = g.getImageData(0, 0, ${W}, ${H}).data, out = new Uint8Array(Math.ceil(${W * H} / 8));
    let on = 0; for (let i = 0; i < ${W * H}; i++) if (px[i * 4 + 3] > 96) { out[i >> 3] |= 128 >> (i & 7); on++; }
    done(JSON.stringify({ on, bits: btoa(String.fromCharCode(...out)) })); };
    im.src = 'data:image/png;base64,${logo.png.toString('base64')}'; })`).then(JSON.parse);
  writeFileSync(file('site/js/logo-mask.js'), `/* The shape of the logo as a grid of on/off dots, ${W} wide and ${H} tall, packed eight to a byte.
   The loading screen places its stars on the dots that are on, so it never has to read the picture itself.
   Written by make-logo.mjs: do not edit it by hand. */
window.ASTRON_MASK = { w: ${W}, h: ${H}, bits: '${bits.bits}' };
`);
  console.log(`site/js/logo-mask.js: ${W} x ${H}, ${bits.on} dots on`);

  // The page reserves the logo's space before the picture arrives, so it has to know its size.
  let page = readFileSync(file('site/index.html'), 'utf8'), sized = 0;
  page = page.replace(/(<img src="assets\/logo\.png") width="\d+" height="\d+"/g, (_, start) => { sized++; return `${start} width="${logo.w}" height="${logo.h}"`; });
  writeFileSync(file('site/index.html'), page);
  console.log(`site/index.html: logo size written in ${sized} places`);
  ws.close();
} finally { chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
