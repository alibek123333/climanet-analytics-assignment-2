import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

function startStaticServer(distDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/` });
    });
  });
}

async function waitForJson(url, retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || 'Eval error');
    return res.result?.value;
  }
  close() { this.ws.close(); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function measurePaint(label, distDir) {
  const { server, url } = await startStaticServer(distDir);
  const port = 9400 + Math.floor(Math.random() * 400);
  const userDataDir = path.join(path.resolve(import.meta.dirname, '..'), 'benchmarks', `.chrome-p-${label}-${Date.now()}`);
  fs.mkdirSync(userDataDir, { recursive: true });

  const chrome = spawn(CHROME_PATH, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp;
  try {
    const targets = await waitForJson(`http://127.0.0.1:${port}/json/list`);
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url });
    await sleep(1600);

    // Measure Telemetry tab mount (click -> double rAF paint)
    const telemetryMountMs = await cdp.eval(`new Promise(resolve => {
      const btn = [...document.querySelectorAll('button.nav-item')].find(b => b.textContent.includes('3,000') || b.textContent.includes('Telemetry'));
      const t0 = performance.now();
      btn.click();
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(2)))));
    })`);
    await sleep(1000);

    // Average 3 runs of each interaction
    const avgPaint = async (actionJs, runs = 3) => {
      const samples = [];
      for (let i = 0; i < runs; i++) {
        const ms = await cdp.eval(`new Promise(resolve => {
          const t0 = performance.now();
          ${actionJs}
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(2)))));
        })`);
        samples.push(ms);
        await sleep(250);
      }
      const avg = Number((samples.reduce((s, x) => s + x, 0) / samples.length).toFixed(2));
      return { avgMs: avg, samples };
    };

    const unrelatedToggle = await avgPaint(`document.querySelector('[data-testid="unrelated-toggle"]').click();`);
    const sortAnomaly = await avgPaint(`document.querySelector('[data-testid="sort-anomaly"]').click();`);
    const selectRow = await avgPaint(`document.querySelector('[data-telemetry-row="true"]').click();`);
    const filterSearch = await avgPaint(`
      const inp = document.querySelector('[data-testid="telemetry-search"]');
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(inp, inp.value === 'Almaty' ? '' : 'Almaty');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    `, 4);

    // Also take a screenshot of the Telemetry Explorer page!
    const ssPath = path.join(path.resolve(import.meta.dirname, '..'), 'docs', 'charts', `screenshot-${label}.png`);
    const ss = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(ssPath, Buffer.from(ss.data, 'base64'));

    return { label, telemetryMountMs, unrelatedToggle, sortAnomaly, filterSearch, selectRow, screenshot: ssPath };
  } finally {
    if (cdp) cdp.close();
    chrome.kill('SIGKILL');
    server.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

const root = path.resolve(import.meta.dirname, '..');
const initial = await measurePaint('initial', path.join(root, 'initial', 'dist'));
const optimized = await measurePaint('optimized', path.join(root, 'optimized', 'dist'));
const result = { generatedAt: new Date().toISOString(), initial, optimized };
fs.writeFileSync(path.join(root, 'benchmarks', 'paint-benchmark.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
