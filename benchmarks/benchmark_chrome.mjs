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
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function waitForJson(url, retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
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
      } else if (msg.method) {
        this.events.push(msg);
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
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Runtime eval error');
    }
    return res.result?.value;
  }
  close() {
    this.ws.close();
  }
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function profileApp(label, distDir) {
  const { server, url } = await startStaticServer(distDir);
  const port = 9222 + Math.floor(Math.random() * 500);
  const userDataDir = path.join(path.resolve(import.meta.dirname, '..'), 'benchmarks', `.chrome-${label}-${Date.now()}`);
  fs.mkdirSync(userDataDir, { recursive: true });

  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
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
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

    const navStart = Date.now();
    await cdp.send('Page.navigate', { url });
    await sleep(1800);

    // Measure initial dashboard load JS bytes & timing
    const initialLoad = await cdp.eval(`(() => {
      const resources = performance.getEntriesByType('resource')
        .filter(r => r.name.endsWith('.js') || r.name.endsWith('.css'));
      const jsResources = resources.filter(r => r.name.endsWith('.js'));
      const nav = performance.getEntriesByType('navigation')[0];
      return {
        initialJsRequests: jsResources.length,
        initialJsTransferBytes: jsResources.reduce((s, r) => s + (r.encodedBodySize || r.transferSize || 0), 0),
        initialJsDecodedBytes: jsResources.reduce((s, r) => s + (r.decodedBodySize || 0), 0),
        initialJsFiles: jsResources.map(r => r.name.split('/').pop()),
        domContentLoadedMs: nav ? Number(nav.domContentLoadedEventEnd.toFixed(1)) : 0,
        loadEventMs: nav ? Number(nav.loadEventEnd.toFixed(1)) : 0,
      };
    })()`);

    // Navigate to Telemetry (3,000) tab
    await cdp.eval(`(() => {
      const buttons = [...document.querySelectorAll('button.nav-item')];
      const telBtn = buttons.find(b => b.textContent && b.textContent.includes('3,000') || b.textContent.includes('Telemetry'));
      if (telBtn) telBtn.click();
    })()`);
    await sleep(1500);

    const afterMount = await cdp.eval(`(() => ({
      perf: window.__CLIMANET_PERF__,
      domNodes: document.querySelectorAll('*').length,
      mountedRows: document.querySelectorAll('[data-telemetry-row="true"]').length,
      heapUsedMb: performance.memory ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null,
      totalHeapMb: performance.memory ? Number((performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(2)) : null,
    }))()`);

    // Reset commit counters before measuring specific interactions cleanly
    const measureAction = async (name, jsAction) => {
      const before = await cdp.eval(`window.__CLIMANET_PERF__ ? window.__CLIMANET_PERF__.commits : 0`);
      const t0 = await cdp.eval(`performance.now()`);
      await cdp.eval(jsAction);
      await sleep(700);
      const after = await cdp.eval(`(() => {
        const p = window.__CLIMANET_PERF__;
        const newCommits = p ? p.history.slice(${before}) : [];
        return {
          commitsAdded: (p ? p.commits : 0) - ${before},
          lastActualMs: p ? p.lastActualMs : 0,
          avgOfAddedMs: newCommits.length
            ? Number((newCommits.reduce((s, c) => s + c.actualDuration, 0) / newCommits.length).toFixed(2))
            : 0,
          sumOfAddedMs: newCommits.length
            ? Number(newCommits.reduce((s, c) => s + c.actualDuration, 0).toFixed(2))
            : 0,
          domNodes: document.querySelectorAll('*').length,
          mountedRows: document.querySelectorAll('[data-telemetry-row="true"]').length,
          heapUsedMb: performance.memory ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null,
          elapsedMs: Number((performance.now() - ${t0}).toFixed(1)),
        };
      })()`);
      return { name, ...after };
    };

    // 1. Unrelated UI toggle (Note overlay) — tests React.memo + useMemo + useCallback
    const unrelatedToggle = await measureAction('unrelated_toggle', `(() => {
      const btn = document.querySelector('[data-testid="unrelated-toggle"]');
      if (btn) btn.click();
    })()`);

    // 2. Sort column change (Anomaly)
    const sortChange = await measureAction('sort_anomaly', `(() => {
      const btn = document.querySelector('[data-testid="sort-anomaly"]');
      if (btn) btn.click();
    })()`);

    // 3. Search input change ("Almaty")
    const filterSearch = await measureAction('filter_search', `(() => {
      const input = document.querySelector('[data-testid="telemetry-search"]');
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, 'Almaty');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()`);

    // 4. Reset search
    const resetSearch = await measureAction('reset_search', `(() => {
      const input = document.querySelector('[data-testid="telemetry-search"]');
      if (input) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, '');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()`);

    // 5. Select first row
    const selectRow = await measureAction('select_row', `(() => {
      const row = document.querySelector('[data-telemetry-row="true"]');
      if (row) row.click();
    })()`);

    // Run time after navigating to telemetry
    const totalWallMs = Date.now() - navStart;

    return {
      label,
      totalWallMs,
      initialLoad,
      afterMount,
      interactions: {
        unrelatedToggle,
        sortChange,
        filterSearch,
        resetSearch,
        selectRow,
      },
    };
  } finally {
    if (cdp) cdp.close();
    chrome.kill('SIGKILL');
    server.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

const root = path.resolve(import.meta.dirname, '..');
const initial = await profileApp('initial', path.join(root, 'initial', 'dist'));
const optimized = await profileApp('optimized', path.join(root, 'optimized', 'dist'));

const result = { generatedAt: new Date().toISOString(), initial, optimized };
const outPath = path.join(root, 'benchmarks', 'runtime-benchmark.json');
fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
