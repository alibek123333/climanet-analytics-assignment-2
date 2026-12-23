import { ClimateModality, ClimateRegion } from '@/shared/types/common';

export type TelemetryStatus = 'nominal' | 'warning' | 'critical' | 'calibrating';

export type TelemetrySortKey =
  | 'timestamp'
  | 'stationName'
  | 'anomalyC'
  | 'temperatureC'
  | 'co2Ppm'
  | 'rmseError'
  | 'attentionWeight'
  | 'qualityScore';

export interface TelemetryRecord {
  id: string;
  index: number;
  stationCode: string;
  stationName: string;
  region: ClimateRegion;
  modality: ClimateModality;
  timestamp: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  anomalyC: number;
  humidityPct: number;
  co2Ppm: number;
  rmseError: number;
  attentionWeight: number;
  qualityScore: number;
  status: TelemetryStatus;
}

export interface TelemetrySummaryStats {
  totalFiltered: number;
  meanTempC: number;
  meanAnomalyC: number;
  stdAnomalyC: number;
  p95AnomalyC: number;
  meanRmse: number;
  meanCo2Ppm: number;
  criticalCount: number;
  warningCount: number;
  avgQuality: number;
  regionCounts: Record<ClimateRegion, number>;
  anomalyHistogram: Array<{ bin: string; count: number }>;
  compositeRiskScore: number;
}
