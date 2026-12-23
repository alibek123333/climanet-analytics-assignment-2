import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, Database, Gauge } from 'lucide-react';
import { TelemetrySummaryStats } from './telemetryTypes';
import { MetricCard } from '@/shared/components/MetricCard';
import { Card } from '@/shared/components/Card';

interface TelemetrySummaryPanelProps {
  stats: TelemetrySummaryStats;
  totalDatasetCount: number;
}

/**
 * OPTIMIZED SUMMARY PANEL: Wrapped in React.memo.
 * Skips re-rendering the heavy Recharts BarChart and KPI cards whenever
 * unrelated UI state changes (selection, pin, note overlay, scrolling).
 */
export const TelemetrySummaryPanel = React.memo<TelemetrySummaryPanelProps>(
  ({ stats, totalDatasetCount }) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="grid-4">
          <MetricCard
            label="Matching Records"
            value={stats.totalFiltered.toLocaleString()}
            sublabel={`of ${totalDatasetCount.toLocaleString()} total sensor rows`}
            delta={`${Math.round((stats.totalFiltered / Math.max(1, totalDatasetCount)) * 100)}% visible`}
            deltaTone="info"
            icon={<Database size={17} />}
          />
          <MetricCard
            label="Mean Anomaly (σ)"
            value={`${stats.meanAnomalyC >= 0 ? '+' : ''}${stats.meanAnomalyC.toFixed(2)} °C`}
            sublabel={`σ = ${stats.stdAnomalyC.toFixed(2)}°C · p95 = +${stats.p95AnomalyC.toFixed(2)}°C`}
            delta={stats.meanAnomalyC >= 1.5 ? 'High Drift' : 'Moderate'}
            deltaTone={stats.meanAnomalyC >= 1.5 ? 'danger' : 'warning'}
            icon={<Activity size={17} />}
          />
          <MetricCard
            label="Critical / Warning"
            value={`${stats.criticalCount} / ${stats.warningCount}`}
            sublabel={`Composite risk index: ${stats.compositeRiskScore}`}
            delta={`RMSE ${stats.meanRmse.toFixed(3)}`}
            deltaTone="danger"
            icon={<AlertTriangle size={17} />}
          />
          <MetricCard
            label="Mean Quality & CO₂"
            value={`${stats.avgQuality.toFixed(1)}%`}
            sublabel={`Avg CO₂: ${stats.meanCo2Ppm.toFixed(1)} ppm`}
            delta="5 Modalities"
            deltaTone="success"
            icon={<Gauge size={17} />}
          />
        </div>

        <Card
          title="Temperature Anomaly Distribution Histogram"
          subtitle="Memoized via useMemo + React.memo — skipped on unrelated state updates"
        >
          <div style={{ width: '100%', height: 170 }}>
            <ResponsiveContainer>
              <BarChart data={stats.anomalyHistogram} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="bin" stroke="var(--text-secondary)" fontSize={11.5} />
                <YAxis stroke="var(--text-secondary)" fontSize={11.5} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Observations" fill="#10b981" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    );
  }
);

TelemetrySummaryPanel.displayName = 'TelemetrySummaryPanel';
