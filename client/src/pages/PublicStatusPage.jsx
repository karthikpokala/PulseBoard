import { useEffect, useState } from 'react';
import { Activity, ArrowRight, CheckCircle2, AlertTriangle, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import {
  IncidentStatusBadge,
  ServiceStatusBadge,
  SeverityBadge,
} from '../components/StatusBadge.jsx';
import {
  formatDateTime,
  formatDuration,
  formatRelativeTime,
} from '../utils/format.js';

const OVERALL_CONFIG = {
  operational: {
    label: 'All production systems operational',
    className: 'banner-ok',
    Icon: CheckCircle2,
  },
  degraded: {
    label: 'Partial service degradation',
    className: 'banner-warn',
    Icon: AlertTriangle,
  },
  outage: {
    label: 'Major service outage in progress',
    className: 'banner-error',
    Icon: AlertTriangle,
  },
  maintenance: {
    label: 'Scheduled maintenance underway',
    className: 'banner-warn',
    Icon: Wrench,
  },
};

export function PublicStatusPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/public/status', { auth: false })
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const overall = OVERALL_CONFIG[data?.overallStatus || 'operational'];
  const OverallIcon = overall.Icon;

  return (
    <div className="status-page">
      <header className="status-topbar">
        <div className="status-container status-topbar-inner">
          <div className="brand" style={{ padding: 0 }}>
            <span className="brand-mark">
              <Activity size={16} strokeWidth={2.4} />
            </span>
            <span>PulseBoard Status</span>
          </div>
          <Link to="/" className="btn btn-secondary btn-sm">
            Team Console <ArrowRight size={14} />
          </Link>
        </div>
      </header>

      <main className="status-container status-main">
        <ErrorBanner message={error} onDismiss={() => setError('')} />

        {loading ? (
          <div className="loading-state">Checking production service health...</div>
        ) : (
          <>
            <div className={`overall-banner ${overall.className}`}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <OverallIcon size={20} />
                {overall.label}
              </span>
              <span className="mono" style={{ fontSize: 12, fontWeight: 400 }}>
                Updated {formatRelativeTime(data?.checkedAt)}
              </span>
            </div>

            {data?.activeIncidents?.length > 0 ? (
              <section style={{ marginBottom: 24 }}>
                <h2 style={{ fontSize: 15, margin: '0 0 12px' }}>Active incidents</h2>
                <div style={{ display: 'grid', gap: 12 }}>
                  {data.activeIncidents.map((inc) => (
                    <div className="card card-body" key={inc.id}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                        <SeverityBadge severity={inc.severity} />
                        <IncidentStatusBadge status={inc.status} />
                        <span className="muted" style={{ fontSize: 12.5 }}>
                          {inc.serviceName}
                        </span>
                      </div>
                      <h3 style={{ margin: '0 0 6px', fontSize: 15 }}>{inc.title}</h3>
                      <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
                        {inc.summary}
                      </p>
                      {inc.updates?.length > 0 ? (
                        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'grid', gap: 8 }}>
                          {inc.updates.map((upd, idx) => (
                            <div key={idx} style={{ fontSize: 13 }}>
                              <strong style={{ textTransform: 'capitalize' }}>{upd.status}:</strong>{' '}
                              <span className="secondary">{upd.message}</span>{' '}
                              <span
                                className="muted mono"
                                style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}
                              >
                                ({formatRelativeTime(upd.createdAt)})
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <section style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 15, margin: '0 0 12px' }}>Production services</h2>
              <div className="card card-body">
                {data?.services?.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>
                    No production services published yet.
                  </p>
                ) : (
                  <div className="health-list">
                    {data?.services?.map((svc) => (
                      <div className="health-row" key={svc.id}>
                        <div>
                          <div style={{ fontWeight: 500 }}>{svc.name}</div>
                          <div className="muted" style={{ fontSize: 12.5 }}>
                            {svc.maintenanceNote || svc.description}
                          </div>
                        </div>
                        <ServiceStatusBadge status={svc.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section>
              <h2 style={{ fontSize: 15, margin: '0 0 12px' }}>Recently resolved</h2>
              <div className="card">
                {data?.recentResolved?.length === 0 ? (
                  <div className="card-body muted">No recently resolved incidents.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Incident</th>
                          <th>Service</th>
                          <th>Severity</th>
                          <th>Duration</th>
                          <th>Resolved</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data?.recentResolved?.map((inc) => (
                          <tr key={inc.id}>
                            <td style={{ fontWeight: 500 }}>{inc.title}</td>
                            <td className="secondary">{inc.serviceName}</td>
                            <td>
                              <SeverityBadge severity={inc.severity} />
                            </td>
                            <td className="mono muted">{formatDuration(inc.resolutionMinutes)}</td>
                            <td className="muted" style={{ fontSize: 12.5 }}>
                              {formatDateTime(inc.resolvedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
