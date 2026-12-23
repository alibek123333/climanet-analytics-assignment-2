import { ClimateModality, ClimateRegion } from '@/shared/types/common';
import { TelemetryRecord, TelemetryStatus } from './telemetryTypes';

export const TELEMETRY_RECORD_COUNT = 3000;

const STATIONS: Array<{ code: string; name: string; region: ClimateRegion; lat: number; lon: number; baseTemp: number }> = [
  { code: 'WMO-36870', name: 'Almaty Foothills', region: 'central_asia', lat: 43.24, lon: 76.93, baseTemp: 11.4 },
  { code: 'WMO-35188', name: 'Astana Steppe', region: 'central_asia', lat: 51.16, lon: 71.47, baseTemp: 4.9 },
  { code: 'WMO-38328', name: 'Shymkent Basin', region: 'central_asia', lat: 42.34, lon: 69.59, baseTemp: 13.8 },
  { code: 'WMO-35746', name: 'Aral Sea North', region: 'central_asia', lat: 46.79, lon: 61.67, baseTemp: 9.7 },
  { code: 'WMO-35229', name: 'Aktobe Plateau', region: 'central_asia', lat: 50.28, lon: 57.17, baseTemp: 6.2 },
  { code: 'WMO-38457', name: 'Tashkent Valley', region: 'central_asia', lat: 41.31, lon: 69.28, baseTemp: 15.1 },
  { code: 'WMO-38353', name: 'Bishkek Tien-Shan', region: 'central_asia', lat: 42.87, lon: 74.59, baseTemp: 11.9 },
  { code: 'WMO-35796', name: 'Balkhash Shore', region: 'central_asia', lat: 46.84, lon: 74.98, baseTemp: 7.4 },
  { code: 'WMO-36428', name: 'Oskemen Altai', region: 'central_asia', lat: 49.95, lon: 82.61, baseTemp: 4.5 },
  { code: 'WMO-38111', name: 'Aktau Caspian', region: 'central_asia', lat: 43.65, lon: 51.16, baseTemp: 12.6 },
  { code: 'WMO-20069', name: 'Franz Josef Ice', region: 'arctic', lat: 80.62, lon: 58.05, baseTemp: -11.2 },
  { code: 'WMO-21824', name: 'Tiksi Laptev', region: 'arctic', lat: 71.59, lon: 128.92, baseTemp: -12.8 },
  { code: 'WMO-01008', name: 'Svalbard Longyear', region: 'arctic', lat: 78.25, lon: 15.46, baseTemp: -4.6 },
  { code: 'WMO-70026', name: 'Utqiagvik Slope', region: 'arctic', lat: 71.29, lon: -156.79, baseTemp: -10.9 },
  { code: 'WMO-04320', name: 'Danmarkshavn Grid', region: 'arctic', lat: 76.77, lon: -18.67, baseTemp: -9.8 },
  { code: 'WMO-27612', name: 'Moscow East Plain', region: 'eurasia', lat: 55.76, lon: 37.62, baseTemp: 6.4 },
  { code: 'WMO-29634', name: 'Novosibirsk Ob', region: 'eurasia', lat: 55.01, lon: 82.93, baseTemp: 2.3 },
  { code: 'WMO-10384', name: 'Berlin Tempelhof', region: 'eurasia', lat: 52.47, lon: 13.40, baseTemp: 10.1 },
  { code: 'WMO-16239', name: 'Rome Ciampino', region: 'eurasia', lat: 41.80, lon: 12.59, baseTemp: 16.4 },
  { code: 'WMO-54511', name: 'Beijing Plain', region: 'eurasia', lat: 39.90, lon: 116.41, baseTemp: 13.2 },
  { code: 'WMO-47662', name: 'Tokyo Bay Array', region: 'global', lat: 35.68, lon: 139.65, baseTemp: 16.2 },
  { code: 'WMO-72503', name: 'New York JFK', region: 'global', lat: 40.64, lon: -73.78, baseTemp: 12.9 },
  { code: 'WMO-83743', name: 'Rio Atlantic Buoy', region: 'global', lat: -22.91, lon: -43.17, baseTemp: 24.3 },
  { code: 'WMO-94767', name: 'Sydney Harbor', region: 'global', lat: -33.87, lon: 151.21, baseTemp: 18.6 },
  { code: 'WMO-68816', name: 'Cape Town Point', region: 'global', lat: -33.92, lon: 18.42, baseTemp: 17.1 },
];

const MODALITIES: ClimateModality[] = [
  'satellite_imagery',
  'era5_reanalysis',
  'ground_stations',
  'ghg_concentrations',
  'ocean_sst',
];

/**
 * Deterministic PRNG (Mulberry32) so both initial and optimized builds
 * evaluate the exact same 3,000-record dataset.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateTelemetryDataset(count: number): TelemetryRecord[] {
  const rng = createSeededRng(20261221);
  const startEpoch = Date.UTC(2024, 0, 1, 0, 0, 0);
  const stepMs = 6 * 3600 * 1000; // 6-hour synoptic interval
  const records: TelemetryRecord[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const station = STATIONS[i % STATIONS.length];
    const modality = MODALITIES[(i + Math.floor(rng() * 3)) % MODALITIES.length];
    const timestampMs = startEpoch + i * stepMs;
    const date = new Date(timestampMs);
    const seasonal = Math.sin((date.getUTCMonth() / 12) * Math.PI * 2 - Math.PI / 2) * 11.5;

    const regionalAmplification =
      station.region === 'arctic' ? 2.15 : station.region === 'central_asia' ? 1.32 : 1.0;

    const anomalyRaw = ((rng() - 0.36) * 3.6 + 0.55) * regionalAmplification;
    const anomalyC = Number(anomalyRaw.toFixed(2));
    const temperatureC = Number((station.baseTemp + seasonal + anomalyC + (rng() - 0.5) * 2.2).toFixed(2));
    const humidityPct = Number(Math.max(12, Math.min(99, 58 + (rng() - 0.5) * 44)).toFixed(1));
    const co2Ppm = Number((418 + (i / count) * 11.5 + (rng() - 0.5) * 6.8).toFixed(2));

    const modalityBaseRmse =
      modality === 'satellite_imagery'
        ? 0.24
        : modality === 'era5_reanalysis'
          ? 0.29
          : modality === 'ground_stations'
            ? 0.21
            : modality === 'ghg_concentrations'
              ? 0.34
              : 0.38;

    const rmseError = Number(Math.max(0.08, modalityBaseRmse + Math.abs(anomalyC) * 0.06 + (rng() - 0.4) * 0.14).toFixed(3));
    const attentionWeight = Number(Math.max(0.05, Math.min(0.98, 0.28 + rng() * 0.62)).toFixed(3));
    const qualityScore = Number(Math.max(72, Math.min(100, 93.5 + (rng() - 0.35) * 14)).toFixed(1));

    let status: TelemetryStatus = 'nominal';
    if (anomalyC >= 3.2 || rmseError >= 0.58) {
      status = 'critical';
    } else if (anomalyC >= 1.9 || rmseError >= 0.42) {
      status = 'warning';
    } else if (qualityScore < 85) {
      status = 'calibrating';
    }

    records[i] = {
      id: `OBS-${String(i + 1).padStart(4, '0')}`,
      index: i,
      stationCode: station.code,
      stationName: station.name,
      region: station.region,
      modality,
      timestamp: date.toISOString(),
      latitude: Number((station.lat + (rng() - 0.5) * 0.3).toFixed(2)),
      longitude: Number((station.lon + (rng() - 0.5) * 0.3).toFixed(2)),
      temperatureC,
      anomalyC,
      humidityPct,
      co2Ppm,
      rmseError,
      attentionWeight,
      qualityScore,
      status,
    };
  }

  return records;
}

export const TELEMETRY_DATASET: TelemetryRecord[] = generateTelemetryDataset(TELEMETRY_RECORD_COUNT);
