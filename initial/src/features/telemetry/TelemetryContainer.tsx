import React, { Profiler, useState } from 'react';
import { ArrowUpDown, Filter, Search, Sparkles } from 'lucide-react';
import { ClimateModality, ClimateRegion } from '@/shared/types/common';
import { TELEMETRY_DATASET } from './telemetryDataset';
import { computeTelemetryStats, filterAndSortTelemetry } from './telemetryStats';
import { TelemetrySortKey, TelemetryStatus } from './telemetryTypes';
import { TelemetryRow } from './TelemetryRow';
import { TelemetrySummaryPanel } from './TelemetrySummaryPanel';
import { Card } from '@/shared/components/Card';
import { ProfilerBar, recordProfilerCommit } from '@/shared/components/ProfilerBar';

/**
 * BASELINE (UNOPTIMIZED) TELEMETRY EXPLORER:
 * - Renders all 3,000 rows directly into the DOM (no virtualization)
 * - No React.memo on TelemetryRow or TelemetrySummaryPanel
 * - No useMemo on expensive filtering/sorting/statistics
 * - No useCallback on row event handlers
 */
export const TelemetryContainer: React.FC = () => {
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<ClimateRegion | 'all'>('all');
  const [modality, setModality] = useState<ClimateModality | 'all'>('all');
  const [status, setStatus] = useState<TelemetryStatus | 'all'>('all');
  const [sortKey, setSortKey] = useState<TelemetrySortKey>('timestamp');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [highlightMode, setHighlightMode] = useState(false);

  // Deliberately unmemoized: recomputes filter, sort, and statistical aggregation on EVERY render
  const filteredRecords = filterAndSortTelemetry(TELEMETRY_DATASET, {
    search,
    region,
    modality,
    status,
    sortKey,
    sortDir,
  });

  const stats = computeTelemetryStats(filteredRecords);

  const handleSort = (key: TelemetrySortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const selectedRecord = selectedId
    ? filteredRecords.find((r) => r.id === selectedId) ?? null
    : null;

  return (
    <Profiler
      id="TelemetryExplorer-Baseline"
      onRender={(_id, phase, actualDuration, baseDuration, _startTime, commitTime) => {
        recordProfilerCommit('initial', phase, actualDuration, baseDuration, commitTime);
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <ProfilerBar version="initial" />

        <TelemetrySummaryPanel
          stats={stats}
          totalDatasetCount={TELEMETRY_DATASET.length}
        />

        <Card
          title={`Climate Sensor Observations (${filteredRecords.length.toLocaleString()} rows rendered in DOM)`}
          subtitle="Baseline unoptimized table: all rows mounted simultaneously without memoization or virtualization"
          actions={
            <button
              type="button"
              className={`btn btn-sm ${highlightMode ? 'btn-primary' : ''}`}
              data-testid="unrelated-toggle"
              onClick={() => setHighlightMode((prev) => !prev)}
            >
              <Sparkles size={14} />
              {highlightMode ? 'Note Overlay: ON' : 'Toggle Note Overlay'}
            </button>
          }
        >
          {highlightMode && (
            <div
              style={{
                marginBottom: 12,
                padding: '8px 12px',
                borderRadius: 8,
                background: 'rgba(251, 191, 36, 0.12)',
                border: '1px solid rgba(251, 191, 36, 0.3)',
                fontSize: 12.5,
              }}
            >
              Unrelated UI state toggled! Notice how all 3,000 rows and the histogram re-rendered.
              {pinnedIds.length > 0 && ` Pinned stations: ${pinnedIds.length}.`}
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(200px, 1.5fr) repeat(3, minmax(140px, 1fr)) auto',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                className="input"
                data-testid="telemetry-search"
                placeholder="Search ID, station, WMO code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%', paddingLeft: 32 }}
              />
            </div>

            <select
              className="input"
              data-testid="telemetry-region"
              value={region}
              onChange={(e) => setRegion(e.target.value as ClimateRegion | 'all')}
            >
              <option value="all">All Regions</option>
              <option value="central_asia">Central Asia</option>
              <option value="arctic">Arctic</option>
              <option value="eurasia">Eurasia</option>
              <option value="global">Global</option>
            </select>

            <select
              className="input"
              data-testid="telemetry-modality"
              value={modality}
              onChange={(e) => setModality(e.target.value as ClimateModality | 'all')}
            >
              <option value="all">All Modalities</option>
              <option value="satellite_imagery">MODIS / Sentinel-3</option>
              <option value="era5_reanalysis">ERA5 Reanalysis</option>
              <option value="ground_stations">WMO Stations</option>
              <option value="ghg_concentrations">TROPOMI GHG</option>
              <option value="ocean_sst">NOAA OISST</option>
            </select>

            <select
              className="input"
              data-testid="telemetry-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TelemetryStatus | 'all')}
            >
              <option value="all">All Statuses</option>
              <option value="nominal">Nominal</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
              <option value="calibrating">Calibrating</option>
            </select>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSearch('');
                setRegion('all');
                setModality('all');
                setStatus('all');
              }}
            >
              <Filter size={14} />
              Reset
            </button>
          </div>

          {selectedRecord && (
            <div
              style={{
                marginBottom: 12,
                padding: '10px 14px',
                borderRadius: 8,
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12.5,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <strong>Selected: {selectedRecord.id} ({selectedRecord.stationName})</strong>
              <span className="mono">Coords: {selectedRecord.latitude}°, {selectedRecord.longitude}°</span>
              <span className="mono">Humidity: {selectedRecord.humidityPct}%</span>
              <span className="mono">CO₂: {selectedRecord.co2Ppm} ppm</span>
              <span className="mono">Attention: {selectedRecord.attentionWeight}</span>
            </div>
          )}

          <div
            className="table-wrap"
            style={{
              maxHeight: 480,
              overflowY: 'auto',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
            }}
          >
            <table className="data-table">
              <thead style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--bg-surface)' }}>
                <tr>
                  <th>ID</th>
                  <th>
                    <button
                      type="button"
                      className="btn-link"
                      data-testid="sort-station"
                      onClick={() => handleSort('stationName')}
                    >
                      Station <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Modality</th>
                  <th>
                    <button
                      type="button"
                      className="btn-link"
                      data-testid="sort-timestamp"
                      onClick={() => handleSort('timestamp')}
                    >
                      Timestamp <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Temp</th>
                  <th>
                    <button
                      type="button"
                      className="btn-link"
                      data-testid="sort-anomaly"
                      onClick={() => handleSort('anomalyC')}
                    >
                      Anomaly <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>CO₂</th>
                  <th>
                    <button
                      type="button"
                      className="btn-link"
                      data-testid="sort-rmse"
                      onClick={() => handleSort('rmseError')}
                    >
                      RMSE <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Attn</th>
                  <th>Quality</th>
                  <th>Status</th>
                  <th>Pin</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <TelemetryRow
                    key={record.id}
                    record={record}
                    isSelected={record.id === selectedId}
                    isPinned={pinnedIds.includes(record.id)}
                    onSelect={(id) => setSelectedId(id)}
                    onTogglePin={(id) =>
                      setPinnedIds((prev) =>
                        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
                      )
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Profiler>
  );
};
