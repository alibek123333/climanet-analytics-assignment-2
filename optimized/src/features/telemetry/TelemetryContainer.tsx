import React, { Profiler, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { ArrowUpDown, Filter, Search, Sparkles } from 'lucide-react';
import { ClimateModality, ClimateRegion } from '@/shared/types/common';
import { TELEMETRY_DATASET } from './telemetryDataset';
import { computeTelemetryStats, filterAndSortTelemetry } from './telemetryStats';
import { TelemetryRecord, TelemetrySortKey, TelemetryStatus } from './telemetryTypes';
import { TELEMETRY_GRID_TEMPLATE, TelemetryRow } from './TelemetryRow';
import { TelemetrySummaryPanel } from './TelemetrySummaryPanel';
import { Card } from '@/shared/components/Card';
import { ProfilerBar, recordProfilerCommit } from '@/shared/components/ProfilerBar';
import { VirtualList } from '@/shared/components/VirtualList';

const ROW_HEIGHT = 48;
const VIEWPORT_HEIGHT = 480;

const getRecordKey = (record: TelemetryRecord) => record.id;

/**
 * OPTIMIZED TELEMETRY EXPLORER:
 * - Virtualized windowing (mounts ~20 rows instead of 3,000)
 * - React.memo on TelemetryRow, TelemetrySummaryPanel, and VirtualList
 * - useMemo for expensive filtering, sorting, statistics, and O(1) Set lookup
 * - useCallback for stable event handler references
 * - useDeferredValue for non-blocking search input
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

  const deferredSearch = useDeferredValue(search);

  // Memoized expensive filtering & sorting
  const filteredRecords = useMemo(
    () =>
      filterAndSortTelemetry(TELEMETRY_DATASET, {
        search: deferredSearch,
        region,
        modality,
        status,
        sortKey,
        sortDir,
      }),
    [deferredSearch, region, modality, status, sortKey, sortDir]
  );

  // Memoized statistical aggregation (mean, std dev, p95, histogram, risk score)
  const stats = useMemo(() => computeTelemetryStats(filteredRecords), [filteredRecords]);

  // O(1) lookup set instead of O(n) Array.includes inside every row
  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const handleSort = useCallback((key: TelemetrySortKey) => {
    setSortKey((prevKey) => {
      if (prevKey === key) {
        setSortDir((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
        return prevKey;
      }
      setSortDir('desc');
      return key;
    });
  }, []);

  const handleSelectRow = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const handleTogglePin = useCallback((id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setRegion('all');
    setModality('all');
    setStatus('all');
  }, []);

  const handleToggleNote = useCallback(() => {
    setHighlightMode((prev) => !prev);
  }, []);

  const selectedRecord = useMemo(
    () => (selectedId ? filteredRecords.find((r) => r.id === selectedId) ?? null : null),
    [filteredRecords, selectedId]
  );

  const renderRow = useCallback(
    (record: TelemetryRecord) => (
      <TelemetryRow
        record={record}
        isSelected={record.id === selectedId}
        isPinned={pinnedSet.has(record.id)}
        onSelect={handleSelectRow}
        onTogglePin={handleTogglePin}
      />
    ),
    [selectedId, pinnedSet, handleSelectRow, handleTogglePin]
  );

  const handleProfilerRender = useCallback(
    (
      _id: string,
      phase: 'mount' | 'update' | 'nested-update',
      actualDuration: number,
      baseDuration: number,
      _startTime: number,
      commitTime: number
    ) => {
      recordProfilerCommit('optimized', phase, actualDuration, baseDuration, commitTime);
    },
    []
  );

  return (
    <Profiler id="TelemetryExplorer-Optimized" onRender={handleProfilerRender}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <ProfilerBar version="optimized" />

        <TelemetrySummaryPanel
          stats={stats}
          totalDatasetCount={TELEMETRY_DATASET.length}
        />

        <Card
          title={`Climate Sensor Observations (${filteredRecords.length.toLocaleString()} virtualized rows)`}
          subtitle="Optimized with React.memo, useMemo, useCallback, useDeferredValue & FixedSizeList windowing"
          actions={
            <button
              type="button"
              className={`btn btn-sm ${highlightMode ? 'btn-primary' : ''}`}
              data-testid="unrelated-toggle"
              onClick={handleToggleNote}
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
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                fontSize: 12.5,
              }}
            >
              Unrelated UI state toggled! Summary chart, stats, and unchanged virtual rows skipped re-rendering.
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

            <button type="button" className="btn btn-sm" onClick={handleResetFilters}>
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
            style={{
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              overflow: 'hidden',
            }}
          >
            {/* Fixed virtual header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: TELEMETRY_GRID_TEMPLATE,
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                fontSize: 11.5,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--text-secondary)',
                background: 'var(--bg-surface-elevated)',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div>ID</div>
              <div>
                <button
                  type="button"
                  className="btn-link"
                  data-testid="sort-station"
                  onClick={() => handleSort('stationName')}
                >
                  Station <ArrowUpDown size={11} />
                </button>
              </div>
              <div>Modality</div>
              <div>
                <button
                  type="button"
                  className="btn-link"
                  data-testid="sort-timestamp"
                  onClick={() => handleSort('timestamp')}
                >
                  Timestamp <ArrowUpDown size={11} />
                </button>
              </div>
              <div>Temp</div>
              <div>
                <button
                  type="button"
                  className="btn-link"
                  data-testid="sort-anomaly"
                  onClick={() => handleSort('anomalyC')}
                >
                  Anomaly <ArrowUpDown size={11} />
                </button>
              </div>
              <div>CO₂</div>
              <div>
                <button
                  type="button"
                  className="btn-link"
                  data-testid="sort-rmse"
                  onClick={() => handleSort('rmseError')}
                >
                  RMSE <ArrowUpDown size={11} />
                </button>
              </div>
              <div>Attn</div>
              <div>Quality</div>
              <div>Status</div>
              <div>Pin</div>
            </div>

            <VirtualList
              items={filteredRecords}
              height={VIEWPORT_HEIGHT}
              rowHeight={ROW_HEIGHT}
              overscan={5}
              getKey={getRecordKey}
              renderRow={renderRow}
            />
          </div>
        </Card>
      </div>
    </Profiler>
  );
};
