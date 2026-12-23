import { ClimateModality, ClimateRegion } from '@/shared/types/common';
import {
  TelemetryRecord,
  TelemetrySortKey,
  TelemetryStatus,
  TelemetrySummaryStats,
} from './telemetryTypes';

export interface TelemetryFilterParams {
  search: string;
  region: ClimateRegion | 'all';
  modality: ClimateModality | 'all';
  status: TelemetryStatus | 'all';
  sortKey: TelemetrySortKey;
  sortDir: 'asc' | 'desc';
}

export function filterAndSortTelemetry(
  records: TelemetryRecord[],
  params: TelemetryFilterParams
): TelemetryRecord[] {
  const q = params.search.trim().toLowerCase();

  const filtered = records.filter((rec) => {
    if (params.region !== 'all' && rec.region !== params.region) return false;
    if (params.modality !== 'all' && rec.modality !== params.modality) return false;
    if (params.status !== 'all' && rec.status !== params.status) return false;
    if (q) {
      return (
        rec.id.toLowerCase().includes(q) ||
        rec.stationName.toLowerCase().includes(q) ||
        rec.stationCode.toLowerCase().includes(q) ||
        rec.modality.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const dir = params.sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    const { sortKey } = params;
    if (sortKey === 'timestamp' || sortKey === 'stationName') {
      return a[sortKey].localeCompare(b[sortKey]) * dir;
    }
    return (a[sortKey] - b[sortKey]) * dir;
  });
}

/**
 * Intentionally non-trivial statistical aggregation over the filtered telemetry
 * records (mean, std dev, p95 anomaly, histogram binning, composite risk index)
 * to simulate realistic client-side analytical processing.
 */
export function computeTelemetryStats(records: TelemetryRecord[]): TelemetrySummaryStats {
  const n = records.length;
  const regionCounts: Record<ClimateRegion, number> = {
    central_asia: 0,
    global: 0,
    arctic: 0,
    eurasia: 0,
  };

  if (n === 0) {
    return {
      totalFiltered: 0,
      meanTempC: 0,
      meanAnomalyC: 0,
      stdAnomalyC: 0,
      p95AnomalyC: 0,
      meanRmse: 0,
      meanCo2Ppm: 0,
      criticalCount: 0,
      warningCount: 0,
      avgQuality: 0,
      regionCounts,
      anomalyHistogram: [],
      compositeRiskScore: 0,
    };
  }

  let sumTemp = 0;
  let sumAnom = 0;
  let sumRmse = 0;
  let sumCo2 = 0;
  let sumQuality = 0;
  let criticalCount = 0;
  let warningCount = 0;
  const anomalies = new Array<number>(n);

  const binLabels = ['< -1°C', '-1..0°C', '0..1°C', '1..2°C', '2..3°C', '≥ 3°C'];
  const binCounts = [0, 0, 0, 0, 0, 0];

  for (let i = 0; i < n; i++) {
    const r = records[i];
    sumTemp += r.temperatureC;
    sumAnom += r.anomalyC;
    sumRmse += r.rmseError;
    sumCo2 += r.co2Ppm;
    sumQuality += r.qualityScore;
    regionCounts[r.region] += 1;
    anomalies[i] = r.anomalyC;

    if (r.status === 'critical') criticalCount += 1;
    if (r.status === 'warning') warningCount += 1;

    if (r.anomalyC < -1) binCounts[0] += 1;
    else if (r.anomalyC < 0) binCounts[1] += 1;
    else if (r.anomalyC < 1) binCounts[2] += 1;
    else if (r.anomalyC < 2) binCounts[3] += 1;
    else if (r.anomalyC < 3) binCounts[4] += 1;
    else binCounts[5] += 1;
  }

  const meanAnomalyC = sumAnom / n;
  let varSum = 0;
  let nonlinearRisk = 0;

  for (let i = 0; i < n; i++) {
    const diff = anomalies[i] - meanAnomalyC;
    varSum += diff * diff;
    nonlinearRisk += Math.log1p(Math.abs(anomalies[i])) * records[i].attentionWeight * (1 + records[i].rmseError);
  }

  const stdAnomalyC = Math.sqrt(varSum / n);
  anomalies.sort((a, b) => a - b);
  const p95Index = Math.min(n - 1, Math.floor(n * 0.95));
  const p95AnomalyC = anomalies[p95Index];

  const anomalyHistogram = binLabels.map((bin, idx) => ({
    bin,
    count: binCounts[idx],
  }));

  return {
    totalFiltered: n,
    meanTempC: Number((sumTemp / n).toFixed(2)),
    meanAnomalyC: Number(meanAnomalyC.toFixed(2)),
    stdAnomalyC: Number(stdAnomalyC.toFixed(2)),
    p95AnomalyC: Number(p95AnomalyC.toFixed(2)),
    meanRmse: Number((sumRmse / n).toFixed(3)),
    meanCo2Ppm: Number((sumCo2 / n).toFixed(1)),
    criticalCount,
    warningCount,
    avgQuality: Number((sumQuality / n).toFixed(1)),
    regionCounts,
    anomalyHistogram,
    compositeRiskScore: Number(((nonlinearRisk / n) * 42).toFixed(1)),
  };
}
