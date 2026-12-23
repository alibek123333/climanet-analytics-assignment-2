# Assignment 2 — Performance Profiling & Optimization of a Data-Intensive Frontend Application

**Application:** ClimaNet Analytics v2.0 — Multimodal Neural Climate Forecasting Platform  
**Dataset:** 3,000 deterministic climate sensor observations (`OBS-0001` .. `OBS-3000`) across 25 WMO/Kazhydromet/ERA5/MODIS stations and 5 data modalities  
**Stack:** React 18 · TypeScript (strict) · Vite 6 · Redux Toolkit · Recharts

## Repository Structure

```text
assignment-2/
├── initial/        # Baseline (unoptimized) version: 3,000 DOM rows, no memoization, monolithic bundle
├── optimized/      # Optimized version: VirtualList, React.memo, useMemo, useCallback, useDeferredValue, React.lazy + Suspense, manualChunks
├── benchmarks/     # Reproducible bundle analyzer + headless Chrome CDP benchmark scripts & raw JSON results
└── docs/           # Technical reports (EN & RU), defense script, and generated SVG/PNG comparison charts
```

## Key Optimizations Applied (`initial/` → `optimized/`)

1. **List Virtualization (`src/shared/components/VirtualList.tsx`)** — `FixedSizeList`-equivalent windowing engine using `scrollTop`, `overscan`, `requestAnimationFrame` throttling, and GPU-composited `translateY` positioning. Mounts only **~20 visible rows** instead of **3,000 DOM rows**.
2. **`React.memo`** — Applied to `TelemetryRow`, `TelemetrySummaryPanel`, `MetricCard`, and `VirtualList` to eliminate wasted reconciliation on unrelated parent state updates.
3. **`useMemo`** — Memoizes expensive filtering, multi-field sorting, statistical aggregation (mean, σ, p95, anomaly histogram, composite risk score), selected row lookup, and converts `pinnedIds.includes(id)` (`O(n)`) into `pinnedSet.has(id)` (`O(1)`).
4. **`useCallback`** — Stabilizes event handlers (`handleSelectRow`, `handleTogglePin`, `handleSort`, `handleResetFilters`, `handleToggleNote`, `renderRow`, `handleProfilerRender`) to preserve referential equality for memoized children.
5. **`useDeferredValue`** — Keeps search input typing responsive during high-volume filtering.
6. **Code Splitting & Lazy Loading (`React.lazy` + `Suspense`)** — Every feature tab (`Dashboard`, `Telemetry`, `Forecasting`, `Experiments`, `Notifications`, `Settings`) is loaded on demand with route-level chunking and vendor `manualChunks`.
7. **Live `<React.Profiler>` Bar (`src/shared/components/ProfilerBar.tsx`)** — Displays commits, last/avg/max render duration, total DOM nodes, and mounted row count directly inside the UI.

## How to Run Locally

```bash
# Baseline (unoptimized)
cd initial
npm install
npm run dev

# Optimized
cd ../optimized
npm install
npm run dev
```

## Reproducible Benchmarks

```bash
# Build both versions
npm --prefix initial run build
npm --prefix optimized run build

# Analyze bundles (raw + gzip sizes)
node benchmarks/analyze_bundles.mjs

# Run live headless Chrome CDP profiling benchmark
node benchmarks/benchmark_chrome.mjs
```
