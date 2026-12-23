import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function analyzeDist(label, distDir) {
  const assetsDir = path.join(distDir, 'assets');
  const files = fs.readdirSync(assetsDir);
  const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

  const jsChunks = [];
  const cssAssets = [];

  for (const file of files) {
    const full = path.join(assetsDir, file);
    const buf = fs.readFileSync(full);
    const gzipBytes = zlib.gzipSync(buf, { level: 9 }).length;
    const item = {
      file,
      bytes: buf.length,
      kb: Number((buf.length / 1024).toFixed(2)),
      gzipBytes,
      gzipKb: Number((gzipBytes / 1024).toFixed(2)),
      isInitial: indexHtml.includes(file),
    };
    if (file.endsWith('.js')) jsChunks.push(item);
    else if (file.endsWith('.css')) cssAssets.push(item);
  }

  jsChunks.sort((a, b) => b.bytes - a.bytes);

  const totalJsBytes = jsChunks.reduce((s, c) => s + c.bytes, 0);
  const totalJsGzip = jsChunks.reduce((s, c) => s + c.gzipBytes, 0);
  const initialJsChunks = jsChunks.filter((c) => c.isInitial);
  const initialJsBytes = initialJsChunks.reduce((s, c) => s + c.bytes, 0);
  const initialJsGzip = initialJsChunks.reduce((s, c) => s + c.gzipBytes, 0);
  const totalCssBytes = cssAssets.reduce((s, c) => s + c.bytes, 0);

  return {
    label,
    jsChunkCount: jsChunks.length,
    initialJsChunkCount: initialJsChunks.length,
    totalJsKb: Number((totalJsBytes / 1024).toFixed(2)),
    totalJsGzipKb: Number((totalJsGzip / 1024).toFixed(2)),
    initialJsKb: Number((initialJsBytes / 1024).toFixed(2)),
    initialJsGzipKb: Number((initialJsGzip / 1024).toFixed(2)),
    largestChunkKb: jsChunks[0]?.kb ?? 0,
    largestChunkFile: jsChunks[0]?.file ?? '',
    totalCssKb: Number((totalCssBytes / 1024).toFixed(2)),
    chunks: jsChunks,
    css: cssAssets,
  };
}

const root = path.resolve(import.meta.dirname, '..');
const initial = analyzeDist('initial', path.join(root, 'initial', 'dist'));
const optimizedDist = path.join(root, 'optimized', 'dist');
const report = { generatedAt: new Date().toISOString(), initial };

if (fs.existsSync(optimizedDist)) {
  report.optimized = analyzeDist('optimized', optimizedDist);
}

const outPath = path.join(root, 'benchmarks', 'bundle-report.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
