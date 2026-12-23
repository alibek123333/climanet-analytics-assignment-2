import React, { useEffect, useState } from 'react';

export interface ProfilerMetricSnapshot {
  version: 'initial' | 'optimized';
  commits: number;
  lastActualMs: number;
  avgActualMs: number;
  maxActualMs: number;
  lastBaseMs: number;
  totalRenderMs: number;
  domNodes: number;
  mountedRows: number;
  history: Array<{
    phase: 'mount' | 'update' | 'nested-update';
    actualDuration: number;
    baseDuration: number;
    commitTime: number;
  }>;
}

declare global {
  interface Window {
    __CLIMANET_PERF__?: ProfilerMetricSnapshot;
  }
}

const initialSnapshot = (version: 'initial' | 'optimized'): ProfilerMetricSnapshot => ({
  version,
  commits: 0,
  lastActualMs: 0,
  avgActualMs: 0,
  maxActualMs: 0,
  lastBaseMs: 0,
  totalRenderMs: 0,
  domNodes: 0,
  mountedRows: 0,
  history: [],
});

export function recordProfilerCommit(
  version: 'initial' | 'optimized',
  phase: 'mount' | 'update' | 'nested-update',
  actualDuration: number,
  baseDuration: number,
  commitTime: number
): ProfilerMetricSnapshot {
  const prev = window.__CLIMANET_PERF__ ?? initialSnapshot(version);
  const commits = prev.commits + 1;
  const totalRenderMs = prev.totalRenderMs + actualDuration;
  const domNodes = typeof document !== 'undefined' ? document.querySelectorAll('*').length : 0;
  const mountedRows =
    typeof document !== 'undefined'
      ? document.querySelectorAll('[data-telemetry-row="true"]').length
      : 0;

  const next: ProfilerMetricSnapshot = {
    version,
    commits,
    lastActualMs: Number(actualDuration.toFixed(2)),
    avgActualMs: Number((totalRenderMs / commits).toFixed(2)),
    maxActualMs: Number(Math.max(prev.maxActualMs, actualDuration).toFixed(2)),
    lastBaseMs: Number(baseDuration.toFixed(2)),
    totalRenderMs: Number(totalRenderMs.toFixed(2)),
    domNodes,
    mountedRows,
    history: [
      ...prev.history.slice(-24),
      {
        phase,
        actualDuration: Number(actualDuration.toFixed(2)),
        baseDuration: Number(baseDuration.toFixed(2)),
        commitTime: Number(commitTime.toFixed(1)),
      },
    ],
  };

  window.__CLIMANET_PERF__ = next;
  return next;
}

interface ProfilerBarProps {
  version: 'initial' | 'optimized';
  pollMs?: number;
}

export const ProfilerBar: React.FC<ProfilerBarProps> = ({ version, pollMs = 500 }) => {
  const [snap, setSnap] = useState<ProfilerMetricSnapshot>(() =>
    window.__CLIMANET_PERF__ ?? initialSnapshot(version)
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = window.__CLIMANET_PERF__ ?? initialSnapshot(version);
      const domNodes = document.querySelectorAll('*').length;
      const mountedRows = document.querySelectorAll('[data-telemetry-row="true"]').length;
      setSnap({ ...current, domNodes, mountedRows });
    }, pollMs);
    return () => window.clearInterval(timer);
  }, [version, pollMs]);

  const isOptimized = version === 'optimized';

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: '8px 14px',
        marginBottom: 14,
        borderRadius: 10,
        background: isOptimized ? 'rgba(16, 185, 129, 0.1)' : 'rgba(248, 113, 113, 0.1)',
        border: `1px solid ${isOptimized ? 'rgba(16, 185, 129, 0.35)' : 'rgba(248, 113, 113, 0.35)'}`,
        fontSize: 12,
      }}
      data-profiler-bar={version}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
        <span
          style={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: isOptimized ? '#10b981' : '#f87171',
          }}
        />
        <span>{isOptimized ? 'OPTIMIZED BUILD' : 'BASELINE (UNOPTIMIZED)'}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }} className="mono">
        <span>Commits: <strong>{snap.commits}</strong></span>
        <span>Last: <strong>{snap.lastActualMs.toFixed(2)} ms</strong></span>
        <span>Avg: <strong>{snap.avgActualMs.toFixed(2)} ms</strong></span>
        <span>Max: <strong>{snap.maxActualMs.toFixed(2)} ms</strong></span>
        <span>DOM Nodes: <strong>{snap.domNodes.toLocaleString()}</strong></span>
        <span>Mounted Rows: <strong>{snap.mountedRows.toLocaleString()}</strong></span>
      </div>
    </div>
  );
};
