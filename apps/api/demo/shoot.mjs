// Phone-size screenshots of HTML lessons (demo/artifacts), in both themes, through the Chrome
// DevTools Protocol. Headless Chrome's --screenshot flag can't go below about 500 px wide on some
// systems; this emulates a real phone viewport instead.
//
//   node demo/shoot.mjs <outDir> <page.html>... [--width=390] [--themes=light,dark] [--reveal] [--scale=1]
//
// --reveal taps through a board's worked steps and answers its check (wrongly, to show both marks).
// Writes <outDir>/<name>-<theme>.png at the page's full height and prints one JSON line per shot:
// the height and how far anything overflows sideways (must be 0). CHROME overrides the browser path.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opts = Object.fromEntries(
  args
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const s = a.slice(2);
      const i = s.indexOf('=');
      return i < 0 ? [s, 'true'] : [s.slice(0, i), s.slice(i + 1)];
    }),
);
const [outDir, ...files] = args.filter((a) => !a.startsWith('--'));
if (!outDir || !files.length) {
  console.error('usage: node demo/shoot.mjs <outDir> <page.html>... [--width=390] [--themes=light,dark] [--reveal]');
  process.exit(1);
}
const width = Number(opts.width ?? 390);
const themes = (opts.themes ?? 'light,dark').split(',');
mkdirSync(outDir, { recursive: true });

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const CHROME = CANDIDATES.find((p) => existsSync(p));
if (!CHROME) throw new Error('No Chrome found. Set CHROME to the browser executable.');

const REVEAL = `(async () => {
  let b;
  while ((b = document.querySelector('.next'))) { b.click(); await new Promise((r) => setTimeout(r, 60)); }
  const wrong = document.querySelector('.check .opt:not([data-right])');
  if (wrong) wrong.click();
  await new Promise((r) => setTimeout(r, 450));
})()`;

const profile = path.join(os.tmpdir(), `shoot-${process.pid}`);
const port = 9300 + (process.pid % 500);
const chrome = spawn(
  CHROME,
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', 'about:blank'],
  { stdio: 'ignore' },
);

// Chrome's profile is about 35 MB. On Windows, killing the parent leaves its child processes holding
// the profile open, so kill the whole tree, wait for it to go, then remove the profile.
async function stopChrome() {
  const exited = chrome.exitCode !== null ? Promise.resolve() : new Promise((r) => chrome.once('exit', r));
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  else chrome.kill();
  await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]);
  try {
    rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 200,
    });
  } catch {}
}

async function pageSocket() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Chrome did not start');
}

let ws;
try {
  ws = new WebSocket(await pageSocket());
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method) {
      for (const l of listeners.splice(0)) l(msg);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) =>
    (
      await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })
    ).result.value;
  const viewport = (height) =>
    send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: true,
    });

  await send('Page.enable');
  await send('Runtime.enable');
  await viewport(800);

  for (const file of files) {
    const name = path.basename(file, '.html');
    for (const theme of themes) {
      // As the app does: the theme as the first attribute of <html>.
      const html = readFileSync(path.resolve(file), 'utf8').replace(/<html/i, `<html data-theme="${theme}"`);
      const tmp = path.join(os.tmpdir(), `shoot-${process.pid}-${name}-${theme}.html`);
      writeFileSync(tmp, html);
      const loaded = new Promise((resolve) => {
        const wait = (m) => (m.method === 'Page.loadEventFired' ? resolve() : listeners.push(wait));
        listeners.push(wait);
      });
      await send('Page.navigate', {
        url: 'file:///' + tmp.replace(/\\/g, '/'),
      });
      await loaded;
      await new Promise((r) => setTimeout(r, 350));
      if (opts.reveal) await run(REVEAL);
      const m = await run(
        `(() => { const d = document.documentElement; return { h: Math.ceil(d.getBoundingClientRect().height), sw: d.scrollWidth, cw: d.clientWidth }; })()`,
      );
      const h = Math.min(Math.max(m.h, 200), 9000);
      await viewport(h);
      await new Promise((r) => setTimeout(r, 150));
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width, height: h, scale: Number(opts.scale ?? 1) },
        captureBeyondViewport: true,
      });
      writeFileSync(path.join(outDir, `${name}-${theme}.png`), Buffer.from(shot.data, 'base64'));
      await viewport(800);
      rmSync(tmp, { force: true });
      console.log(
        JSON.stringify({
          name,
          theme,
          height: m.h,
          overflowX: Math.max(0, m.sw - m.cw),
        }),
      );
    }
  }
} finally {
  ws?.close();
  await stopChrome();
}
process.exit(0);
