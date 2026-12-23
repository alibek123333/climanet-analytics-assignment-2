import React from 'react';
import { TelemetryRecord } from './telemetryTypes';
import { StatusBadge } from '@/shared/components/StatusBadge';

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
 * UNOPTIMIZED ROW: Not wrapped in React.memo.
 * Re-renders all 3,000 rows whenever any parent state changes.
 */
export const TelemetryRow: React.FC<TelemetryRowProps> = ({
  record,
  isSelected,
  isPinned,
  onSelect,
  onTogglePin,
}) => {
  const tone =
    record.status === 'critical'
      ? 'danger'
      : record.status === 'warning'
        ? 'warning'
        : record.status === 'calibrating'
          ? 'info'
          : 'success';

  return (
    <tr
      data-telemetry-row="true"
      onClick={() => onSelect(record.id)}
      style={{
        cursor: 'pointer',
        background: isSelected
          ? 'rgba(56, 189, 248, 0.16)'
          : isPinned
            ? 'rgba(167, 139, 250, 0.1)'
            : undefined,
      }}
    >
      <td className="mono" style={{ fontSize: 11.5 }}>{record.id}</td>
      <td>
        <div style={{ fontWeight: 600, fontSize: 12.5 }}>{record.stationName}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {record.stationCode} · {REGION_LABEL[record.region]}
        </div>
      </td>
      <td><span className="mono" style={{ fontSize: 11.5 }}>{MODALITY_SHORT[record.modality]}</span></td>
      <td className="mono" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
        {record.timestamp.slice(0, 16).replace('T', ' ')}
      </td>
      <td className="mono">{record.temperatureC.toFixed(1)}°C</td>
      <td
        className="mono"
        style={{
          fontWeight: 600,
          color: record.anomalyC >= 2.5 ? 'var(--status-danger)' : record.anomalyC >= 1.2 ? 'var(--status-warning)' : 'var(--status-success)',
        }}
      >
        {record.anomalyC >= 0 ? `+${record.anomalyC.toFixed(2)}` : record.anomalyC.toFixed(2)}°C
      </td>
      <td className="mono">{record.co2Ppm.toFixed(1)}</td>
      <td className="mono">{record.rmseError.toFixed(3)}</td>
      <td className="mono">{record.attentionWeight.toFixed(2)}</td>
      <td className="mono">{record.qualityScore.toFixed(1)}%</td>
      <td><StatusBadge label={record.status.toUpperCase()} tone={tone} /></td>
      <td>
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
      </td>
    </tr>
  );
};
