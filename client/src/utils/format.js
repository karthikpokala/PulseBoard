export const SERVICE_STATUS_META = {
  operational: { label: 'Operational', tone: 'ok', dot: '#10a37f' },
  degraded: { label: 'Degraded', tone: 'warn', dot: '#d97706' },
  outage: { label: 'Major Outage', tone: 'danger', dot: '#dc2626' },
  maintenance: { label: 'Maintenance', tone: 'slate', dot: '#64748b' },
};

export const INCIDENT_STATUS_META = {
  investigating: { label: 'Investigating', tone: 'danger', dot: '#dc2626' },
  identified: { label: 'Identified', tone: 'warn', dot: '#d97706' },
  monitoring: { label: 'Monitoring', tone: 'info', dot: '#2563eb' },
  resolved: { label: 'Resolved', tone: 'ok', dot: '#10a37f' },
};

export const SEVERITY_META = {
  sev1: { label: 'SEV1', fullLabel: 'SEV1 — Critical', tone: 'danger', color: '#dc2626' },
  sev2: { label: 'SEV2', fullLabel: 'SEV2 — High', tone: 'warn', color: '#d97706' },
  sev3: { label: 'SEV3', fullLabel: 'SEV3 — Medium', tone: 'info', color: '#2563eb' },
  sev4: { label: 'SEV4', fullLabel: 'SEV4 — Low', tone: 'slate', color: '#64748b' },
};

export const INCIDENT_STEPS = ['investigating', 'identified', 'monitoring', 'resolved'];

export function formatRelativeTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000);

  if (diffSeconds < 60) return 'just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(minutes) {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

export function fieldErrorMap(errors = []) {
  const map = {};
  for (const item of errors) {
    if (item.field && !map[item.field]) {
      map[item.field] = item.message;
    }
  }
  return map;
}
