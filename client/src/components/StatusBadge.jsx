import {
  INCIDENT_STATUS_META,
  SERVICE_STATUS_META,
  SEVERITY_META,
} from '../utils/format.js';

export function ServiceStatusBadge({ status }) {
  const meta = SERVICE_STATUS_META[status] || SERVICE_STATUS_META.operational;
  return (
    <span className={`badge tone-${meta.tone}`}>
      <span className="badge-dot" />
      {meta.label}
    </span>
  );
}

export function IncidentStatusBadge({ status }) {
  const meta = INCIDENT_STATUS_META[status] || INCIDENT_STATUS_META.investigating;
  return (
    <span className={`badge tone-${meta.tone}`}>
      <span className="badge-dot" />
      {meta.label}
    </span>
  );
}

export function SeverityBadge({ severity, full = false }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.sev3;
  return (
    <span className={`sev-badge tone-${meta.tone}`}>
      {full ? meta.fullLabel : meta.label}
    </span>
  );
}
