import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  Server,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { IncidentModal } from '../components/IncidentModal.jsx';
import {
  IncidentStatusBadge,
  ServiceStatusBadge,
  SeverityBadge,
} from '../components/StatusBadge.jsx';
import {
  INCIDENT_STATUS_META,
  SEVERITY_META,
  formatDuration,
  formatRelativeTime,
} from '../utils/format.js';

export function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateIncident, setShowCreateIncident] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      setError('');
      const data = await apiRequest('/dashboard/summary');
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  if (loading) {
    return <div className="loading-state">Loading workspace overview...</div>;
  }

  const kpis = summary?.kpis || {};
  const openBySeverity = summary?.breakdowns?.openBySeverity || {};
  const totalOpen = Math.max(
    1,
    Object.values(openBySeverity).reduce((sum, n) => sum + n, 0)
  );
  const services = summary?.services || [];
  const recentIncidents = summary?.recentIncidents || [];
  const recentUpdates = summary?.recentUpdates || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">
            Live service health, open incidents, and recent response updates.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreateIncident(true)}
          disabled={services.length === 0}
        >
          <Plus size={16} />
          <span>Declare incident</span>
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Services healthy</span>
            <CheckCircle2 size={16} color="#0f6b58" />
          </div>
          <div className="kpi-value">
            {kpis.operationalServices}/{kpis.totalServices}
          </div>
          <div className="kpi-hint">Operational across all environments</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Active incidents</span>
            <AlertTriangle size={16} color="#d97706" />
          </div>
          <div className="kpi-value">{kpis.activeIncidents}</div>
          <div className="kpi-hint">Investigating, identified, or monitoring</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-label">
            <span>High priority open</span>
            <Server size={16} color="#dc2626" />
          </div>
          <div className="kpi-value">{kpis.criticalOpen}</div>
          <div className="kpi-hint">SEV1 and SEV2 not yet resolved</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Avg. resolution (MTTR)</span>
            <Clock size={16} color="#1f4b99" />
          </div>
          <div className="kpi-value">{formatDuration(kpis.avgResolutionMinutes)}</div>
          <div className="kpi-hint">
            Based on {kpis.resolvedCount} resolved incident{kpis.resolvedCount === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Service health</h2>
            <Link
              to="/services"
              className="muted"
              style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              Manage <ArrowRight size={13} />
            </Link>
          </div>
          <div className="card-body">
            {services.length === 0 ? (
              <EmptyState
                icon={Server}
                title="No services tracked yet"
                description="Register your APIs and workers to monitor their status."
                action={
                  <Link to="/services" className="btn btn-primary btn-sm">
                    Add first service
                  </Link>
                }
              />
            ) : (
              <div className="health-list">
                {services.map((svc) => (
                  <div className="health-row" key={svc.id}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 500 }}>
                        {svc.name}{' '}
                        <span className="muted mono" style={{ fontSize: 11.5 }}>
                          {svc.environment}
                        </span>
                      </div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {svc.maintenanceNote || svc.owner}
                      </div>
                    </div>
                    <ServiceStatusBadge status={svc.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Open incidents by severity</h2>
            <span className="muted" style={{ fontSize: 12 }}>
              {kpis.activeIncidents} open
            </span>
          </div>
          <div className="card-body">
            <div className="bar-list">
              {['sev1', 'sev2', 'sev3', 'sev4'].map((sev) => {
                const count = openBySeverity[sev] || 0;
                const pct = kpis.activeIncidents > 0 ? Math.round((count / totalOpen) * 100) : 0;
                return (
                  <div key={sev}>
                    <div className="bar-item-head">
                      <span>{SEVERITY_META[sev].fullLabel}</span>
                      <span className="mono" style={{ fontWeight: 600 }}>
                        {count}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${pct}%`,
                          background: SEVERITY_META[sev].color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="two-col-grid" style={{ marginBottom: 0 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent incidents</h2>
            <Link
              to="/incidents"
              className="muted"
              style={{ fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              View all <ArrowRight size={13} />
            </Link>
          </div>
          {recentIncidents.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No incidents logged"
              description="When something breaks, declare an incident to track status updates."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {recentIncidents.map((inc) => (
                    <tr
                      key={inc.id}
                      className="clickable-row"
                      onClick={() => navigate(`/incidents/${inc.id}`)}
                    >
                      <td>
                        <div style={{ fontWeight: 500 }}>{inc.title}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {inc.service?.name || 'Unknown service'} · {inc.assignee}
                        </div>
                      </td>
                      <td>
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td>
                        <IncidentStatusBadge status={inc.status} />
                      </td>
                      <td className="muted" style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                        {formatRelativeTime(inc.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Activity feed</h2>
          </div>
          <div className="card-body">
            {recentUpdates.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No timeline activity yet.
              </p>
            ) : (
              <div className="timeline">
                {recentUpdates.map((item, idx) => (
                  <div className="timeline-item" key={`${item.incidentId}-${idx}`}>
                    <div className="timeline-rail">
                      <span
                        className="timeline-node"
                        style={{
                          background:
                            INCIDENT_STATUS_META[item.status]?.dot || 'var(--slate-dot)',
                        }}
                      />
                      <span className="timeline-line" />
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-head">
                        <Link
                          to={`/incidents/${item.incidentId}`}
                          style={{ fontWeight: 600, fontSize: 13 }}
                        >
                          {item.incidentTitle}
                        </Link>
                        <span className="muted" style={{ fontSize: 12 }}>
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="timeline-message">{item.message}</p>
                      <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                        {item.authorName} · {INCIDENT_STATUS_META[item.status]?.label || item.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showCreateIncident ? (
        <IncidentModal
          services={services}
          onClose={() => setShowCreateIncident(false)}
          onSaved={(created) => {
            setShowCreateIncident(false);
            navigate(`/incidents/${created.id}`);
          }}
        />
      ) : null}
    </div>
  );
}
