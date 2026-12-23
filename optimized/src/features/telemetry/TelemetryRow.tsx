import React from 'react';
import { TelemetryRecord } from './telemetryTypes';
import { StatusBadge } from '@/shared/components/StatusBadge';

export const TELEMETRY_GRID_TEMPLATE =
  '92px minmax(170px, 1.5fr) 92px 132px 72px 84px 72px 70px 64px 70px 96px 68px';

interface TelemetryRowProps {
  record: TelemetryRecord;
  isSelected: boolean;
  isPinned: boolean;
  onSelect: (id: string) => void;
  onTogglePin: (id: string) => void;
}

const MODALITY_SHORT: Record<TelemetryRecord['modality'], string> = {
  satellite_imagery: 'MODIS/S3',
  era5_reanalysis: 'ERA5',
  ground_stations: 'WMO/SYNOP',
  ghg_concentrations: 'TROPOMI',
  ocean_sst: 'OISST',
};

const REGION_LABEL: Record<TelemetryRecord['region'], string> = {
  central_asia: 'Central Asia',
  arctic: 'Arctic',
  eurasia: 'Eurasia',
  global: 'Global',
};

/**
 * OPTIMIZED ROW: Wrapped in React.memo.
 * Combined with useCallback handlers and O(1) Set lookup for pinnedIds,
 * unchanged rows skip reconciliation completely.
 */
export const TelemetryRow = React.memo<TelemetryRowProps>(
  ({ record, isSelected, isPinned, onSelect, onTogglePin }) => {
    const tone =
      record.status === 'critical'
        ? 'danger'
        : record.status === 'warning'
          ? 'warning'
          : record.status === 'calibrating'
            ? 'info'
            : 'success';

    return (
      <div
        data-telemetry-row="true"
        role="row"
        onClick={() => onSelect(record.id)}
        style={{
          display: 'grid',
          gridTemplateColumns: TELEMETRY_GRID_TEMPLATE,
          alignItems: 'center',
          gap: 8,
          height: '100%',
          padding: '0 12px',
          fontSize: 12.5,
          borderBottom: '1px solid var(--border-subtle)',
          cursor: 'pointer',
          background: isSelected
            ? 'rgba(56, 189, 248, 0.16)'
            : isPinned
              ? 'rgba(167, 139, 250, 0.1)'
              : 'transparent',
        }}
      >
        <div className="mono" style={{ fontSize: 11.5 }}>{record.id}</div>
        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <div style={{ fontWeight: 600, fontSize: 12.5, lineHeight: 1.2 }}>{record.stationName}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.2 }}>
            {record.stationCode} · {REGION_LABEL[record.region]}
          </div>
        </div>
        <div className="mono" style={{ fontSize: 11.5 }}>{MODALITY_SHORT[record.modality]}</div>
        <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
          {record.timestamp.slice(0, 16).replace('T', ' ')}
        </div>
        <div className="mono">{record.temperatureC.toFixed(1)}°C</div>
        <div
          className="mono"
          style={{
            fontWeight: 600,
            color:
              record.anomalyC >= 2.5
                ? 'var(--status-danger)'
                : record.anomalyC >= 1.2
                  ? 'var(--status-warning)'
                  : 'var(--status-success)',
          }}
        >
          {record.anomalyC >= 0 ? `+${record.anomalyC.toFixed(2)}` : record.anomalyC.toFixed(2)}°C
        </div>
        <div className="mono">{record.co2Ppm.toFixed(1)}</div>
        <div className="mono">{record.rmseError.toFixed(3)}</div>
        <div className="mono">{record.attentionWeight.toFixed(2)}</div>
        <div className="mono">{record.qualityScore.toFixed(1)}%</div>
        <div><StatusBadge label={record.status.toUpperCase()} tone={tone} /></div>
        <div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(record.id);
            }}
            style={{ fontSize: 11, padding: '2px 8px' }}
          >
            {isPinned ? 'Pinned' : 'Pin'}
          </button>
        </div>
      </div>
    );
  }
);

TelemetryRow.displayName = 'TelemetryRow';
