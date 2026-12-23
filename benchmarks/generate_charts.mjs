import fs from 'node:fs';
import path from 'node:path';

const chartsDir = path.resolve(import.meta.dirname, '..', 'docs', 'charts');
fs.mkdirSync(chartsDir, { recursive: true });

// 1. Render & Interaction Latency Bar Chart
const latencySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="440" viewBox="0 0 900 440">
  <rect width="900" height="440" rx="14" fill="#0f172a"/>
  <text x="40" y="46" font-family="Inter, Segoe UI, sans-serif" font-size="20" font-weight="700" fill="#f1f5f9">Interaction &amp; Mount Latency (Lower is Better, ms)</text>
  <text x="40" y="69" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#94a3b8">Measured in headless Chrome 1440×900 via double-rAF paint commit timing (3,000 sensor records)</text>
  <rect x="650" y="34" width="14" height="14" rx="3" fill="#f87171"/>
  <text x="670" y="46" font-family="Inter, Segoe UI, sans-serif" font-size="12.5" fill="#cbd5e1">Baseline (initial)</text>
  <rect x="780" y="34" width="14" height="14" rx="3" fill="#10b981"/>
  <text x="800" y="46" font-family="Inter, Segoe UI, sans-serif" font-size="12.5" fill="#cbd5e1">Optimized</text>

  <!-- Gridlines (0 to 1200ms) -->
  <g stroke="rgba(148,163,184,0.18)" stroke-dasharray="4 4">
    <line x1="220" y1="100" x2="860" y2="100"/>
    <line x1="220" y1="100" x2="220" y2="385"/>
    <line x1="380" y1="100" x2="380" y2="385"/>
    <line x1="540" y1="100" x2="540" y2="385"/>
    <line x1="700" y1="100" x2="700" y2="385"/>
    <line x1="860" y1="100" x2="860" y2="385"/>
  </g>
  <g font-family="JetBrains Mono, monospace" font-size="11" fill="#94a3b8" text-anchor="middle">
    <text x="220" y="405">0 ms</text>
    <text x="380" y="405">300 ms</text>
    <text x="540" y="405">600 ms</text>
    <text x="700" y="405">900 ms</text>
    <text x="860" y="405">1200 ms</text>
  </g>

  <!-- Row 1: Telemetry Mount (1177.5 vs 17.7) scale: 640px / 1200ms = 0.5333 -->
  <text x="208" y="132" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#e2e8f0" text-anchor="end">Tab Mount (3,000 rows)</text>
  <rect x="220" y="114" width="628" height="17" rx="4" fill="#f87171"/>
  <text x="854" y="127" font-family="JetBrains Mono, monospace" font-size="11" fill="#fca5a5" text-anchor="end">1177.5 ms</text>
  <rect x="220" y="134" width="9.4" height="17" rx="4" fill="#10b981"/>
  <text x="236" y="147" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">17.7 ms (-98.5%)</text>

  <!-- Row 2: Sort Anomaly (830.97 vs 17.4) -->
  <text x="208" y="188" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#e2e8f0" text-anchor="end">Sort by Anomaly</text>
  <rect x="220" y="170" width="443.2" height="17" rx="4" fill="#f87171"/>
  <text x="670" y="183" font-family="JetBrains Mono, monospace" font-size="11" fill="#fca5a5">831.0 ms</text>
  <rect x="220" y="190" width="9.3" height="17" rx="4" fill="#10b981"/>
  <text x="236" y="203" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">17.4 ms (-97.9%)</text>

  <!-- Row 3: Search Filter (387.68 vs 18.5) -->
  <text x="208" y="244" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#e2e8f0" text-anchor="end">Filter Search ("Almaty")</text>
  <rect x="220" y="226" width="206.8" height="17" rx="4" fill="#f87171"/>
  <text x="434" y="239" font-family="JetBrains Mono, monospace" font-size="11" fill="#fca5a5">387.7 ms</text>
  <rect x="220" y="246" width="9.9" height="17" rx="4" fill="#10b981"/>
  <text x="236" y="259" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">18.5 ms (-95.2%)</text>

  <!-- Row 4: Unrelated Toggle (100.9 vs 11.77) -->
  <text x="208" y="300" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#e2e8f0" text-anchor="end">Unrelated UI Toggle</text>
  <rect x="220" y="282" width="53.8" height="17" rx="4" fill="#f87171"/>
  <text x="281" y="295" font-family="JetBrains Mono, monospace" font-size="11" fill="#fca5a5">100.9 ms</text>
  <rect x="220" y="302" width="6.3" height="17" rx="4" fill="#10b981"/>
  <text x="233" y="315" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">11.8 ms (-88.3%)</text>

  <!-- Row 5: Select Row (39.07 vs 10.87) -->
  <text x="208" y="356" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#e2e8f0" text-anchor="end">Row Selection</text>
  <rect x="220" y="338" width="20.8" height="17" rx="4" fill="#f87171"/>
  <text x="248" y="351" font-family="JetBrains Mono, monospace" font-size="11" fill="#fca5a5">39.1 ms</text>
  <rect x="220" y="358" width="5.8" height="17" rx="4" fill="#10b981"/>
  <text x="233" y="371" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">10.9 ms (-72.2%)</text>
</svg>`;

// 2. DOM Nodes & JS Heap Comparison
const domHeapSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="360" viewBox="0 0 900 360">
  <rect width="900" height="360" rx="14" fill="#0f172a"/>
  <text x="40" y="44" font-family="Inter, Segoe UI, sans-serif" font-size="20" font-weight="700" fill="#f1f5f9">DOM Footprint &amp; Memory Consumption</text>
  <text x="40" y="66" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#94a3b8">Virtualization (FixedSizeList) eliminates 99.3% of mounted table rows and slashes peak JS heap by 82.4%</text>

  <!-- Panel A: DOM Nodes -->
  <rect x="40" y="92" width="390" height="232" rx="10" fill="#17233c" stroke="rgba(148,163,184,0.2)"/>
  <text x="64" y="122" font-family="Inter, Segoe UI, sans-serif" font-size="14.5" font-weight="600" fill="#e2e8f0">Total DOM Nodes on Telemetry Route</text>
  <text x="64" y="160" font-family="JetBrains Mono, monospace" font-size="12" fill="#fca5a5">Baseline: 54,353 nodes (3,000 rows)</text>
  <rect x="64" y="170" width="330" height="30" rx="5" fill="#f87171"/>
  <text x="64" y="232" font-family="JetBrains Mono, monospace" font-size="12" fill="#6ee7b7">Optimized: 721 nodes (20 rows) · -98.7%</text>
  <rect x="64" y="242" width="6" height="30" rx="3" fill="#10b981"/>
  <text x="64" y="302" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#94a3b8">75.4× smaller DOM tree for layout &amp; style recalculation</text>

  <!-- Panel B: JS Heap -->
  <rect x="460" y="92" width="400" height="232" rx="10" fill="#17233c" stroke="rgba(148,163,184,0.2)"/>
  <text x="484" y="122" font-family="Inter, Segoe UI, sans-serif" font-size="14.5" font-weight="600" fill="#e2e8f0">JS Heap Memory (MB, Chrome performance.memory)</text>
  <text x="484" y="156" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#cbd5e1">After Mount</text>
  <rect x="484" y="164" width="141" height="18" rx="4" fill="#f87171"/>
  <text x="633" y="177" font-family="JetBrains Mono, monospace" font-size="11" fill="#fca5a5">24.77 MB</text>
  <rect x="484" y="186" width="50" height="18" rx="4" fill="#10b981"/>
  <text x="542" y="199" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">8.74 MB (-64.7%)</text>

  <text x="484" y="232" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#cbd5e1">Peak During Filter / Sort</text>
  <rect x="484" y="240" width="330" height="18" rx="4" fill="#f87171"/>
  <text x="808" y="253" font-family="JetBrains Mono, monospace" font-size="11" fill="#0f172a" text-anchor="end">58.01 MB</text>
  <rect x="484" y="262" width="58" height="18" rx="4" fill="#10b981"/>
  <text x="550" y="275" font-family="JetBrains Mono, monospace" font-size="11" fill="#6ee7b7">10.22 MB (-82.4%)</text>
</svg>`;

// 3. Bundle Chunking Comparison
const bundleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="360" viewBox="0 0 900 360">
  <rect width="900" height="360" rx="14" fill="#0f172a"/>
  <text x="40" y="44" font-family="Inter, Segoe UI, sans-serif" font-size="20" font-weight="700" fill="#f1f5f9">Bundle Analysis: Monolithic Entry vs. Code Splitting (kB)</text>
  <text x="40" y="66" font-family="Inter, Segoe UI, sans-serif" font-size="13" fill="#94a3b8">React.lazy + Suspense splits 1 monolithic bundle (692.8 kB) into 14 fine-grained chunks</text>

  <!-- Baseline -->
  <text x="40" y="114" font-family="Inter, Segoe UI, sans-serif" font-size="13.5" font-weight="600" fill="#fca5a5">Baseline: 1 JS Chunk (index-Brbi9uts.js = 692.76 kB raw / 199.23 kB gzip)</text>
  <rect x="40" y="126" width="800" height="44" rx="6" fill="#f87171"/>
  <text x="440" y="153" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700" fill="#0f172a" text-anchor="middle">index-Brbi9uts.js — 692.76 kB (ALL 6 routes + React + Redux + Recharts + Icons)</text>

  <!-- Optimized -->
  <text x="40" y="210" font-family="Inter, Segoe UI, sans-serif" font-size="13.5" font-weight="600" fill="#6ee7b7">Optimized: 14 JS Chunks (Entry index-*.js = 37.96 kB raw / 13.37 kB gzip · -94.5%)</text>
  <!-- proportional bar totaling ~700.44 kB mapped to 808px -->
  <rect x="40" y="222" width="44" height="44" rx="4" fill="#38bdf8"/>
  <rect x="86" y="222" width="45" height="44" rx="4" fill="#818cf8"/>
  <rect x="133" y="222" width="18" height="44" rx="4" fill="#fbbf24"/>
  <rect x="153" y="222" width="632" height="44" rx="4" fill="#a78bfa"/>
  <rect x="787" y="222" width="61" height="44" rx="4" fill="#10b981"/>

  <text x="469" y="249" font-family="JetBrains Mono, monospace" font-size="12.5" font-weight="700" fill="#0f172a" text-anchor="middle">vendor-charts (recharts) — 553.2 kB (cached vendor chunk)</text>

  <!-- Legend -->
  <g font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#cbd5e1">
    <rect x="40" y="286" width="12" height="12" rx="3" fill="#38bdf8"/><text x="58" y="296">index entry: 37.96 kB</text>
    <rect x="200" y="286" width="12" height="12" rx="3" fill="#818cf8"/><text x="218" y="296">vendor-redux: 39.12 kB</text>
    <rect x="372" y="286" width="12" height="12" rx="3" fill="#fbbf24"/><text x="390" y="296">vendor-icons: 15.22 kB</text>
    <rect x="540" y="286" width="12" height="12" rx="3" fill="#a78bfa"/><text x="558" y="296">vendor-charts: 553.20 kB</text>
    <rect x="716" y="286" width="12" height="12" rx="3" fill="#10b981"/><text x="734" y="296">10 lazy routes: 54.94 kB</text>
  </g>
  <text x="40" y="328" font-family="Inter, Segoe UI, sans-serif" font-size="12" fill="#94a3b8">On-demand lazy chunks: TelemetryContainer (19.33 kB), Experiments (10.47 kB), Forecasting (7.98 kB), Dashboard (5.82 kB), Settings (4.68 kB), Notifications (3.31 kB)</text>
</svg>`;

fs.writeFileSync(path.join(chartsDir, 'render-latency-comparison.svg'), latencySvg);
fs.writeFileSync(path.join(chartsDir, 'dom-heap-comparison.svg'), domHeapSvg);
fs.writeFileSync(path.join(chartsDir, 'bundle-splitting-comparison.svg'), bundleSvg);
console.log('Generated 3 SVG charts in', chartsDir);
