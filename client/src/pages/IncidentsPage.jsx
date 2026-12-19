import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { IncidentModal } from '../components/IncidentModal.jsx';
import { IncidentStatusBadge, SeverityBadge } from '../components/StatusBadge.jsx';
import { formatDuration, formatRelativeTime } from '../utils/format.js';

export function IncidentsPage() {
  const navigate = useNavigate();

  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    apiRequest('/services')
      .then((data) => setServices(data.services))
      .catch(() => {});
  }, []);

  const loadIncidents = useCallback(async () => {
    try {
      setError('');
      const data = await apiRequest('/incidents', {
        query: {
          search: search.trim(),
          status,
          severity,
          serviceId,
          sort,
          page,
          limit: 10,
        },
      });
      setIncidents(data.incidents);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, serviceId, sort, page]);

  useEffect(() => {
    const timer = setTimeout(loadIncidents, 180);
    return () => clearTimeout(timer);
  }, [loadIncidents]);

  const updateFilter = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">
            Search, triage, and follow resolution progress across all services.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreate(true)}
          disabled={services.length === 0}
        >
          <Plus size={16} />
          <span>Declare incident</span>
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            className="input"
            placeholder="Search incidents..."
            value={search}
            onChange={updateFilter(setSearch)}
          />
        </div>

        <select
          className="select"
          value={status}
          onChange={updateFilter(setStatus)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="investigating">Investigating</option>
          <option value="identified">Identified</option>
          <option value="monitoring">Monitoring</option>
          <option value="resolved">Resolved</option>
        </select>

        <select
          className="select"
          value={severity}
          onChange={updateFilter(setSeverity)}
          aria-label="Filter by severity"
        >
          <option value="">All severities</option>
          <option value="sev1">SEV1</option>
          <option value="sev2">SEV2</option>
          <option value="sev3">SEV3</option>
          <option value="sev4">SEV4</option>
        </select>

        <select
          className="select"
          value={serviceId}
          onChange={updateFilter(setServiceId)}
          aria-label="Filter by service"
        >
          <option value="">All services</option>
          {services.map((svc) => (
            <option key={svc.id} value={svc.id}>
              {svc.name} ({svc.environment})
            </option>
          ))}
        </select>

        <select
          className="select"
          value={sort}
          onChange={updateFilter(setSort)}
          aria-label="Sort incidents"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="severity">Highest severity</option>
          <option value="updated">Recently updated</option>
        </select>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-state">Loading incidents...</div>
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No incidents found"
            description="No incidents match the current filters."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Service</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Assignee</th>
                    <th>MTTR</th>
                    <th>Opened</th>
                  </tr>
                </thead>
                <tbody>
                  {incidents.map((inc) => (
                    <tr
                      key={inc.id}
                      className="clickable-row"
                      onClick={() => navigate(`/incidents/${inc.id}`)}
                    >
                      <td>
                        <div style={{ fontWeight: 500 }}>{inc.title}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {inc.updateCount} update{inc.updateCount === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td>
                        <div>{inc.service?.name || 'Unknown'}</div>
                        <div className="muted mono" style={{ fontSize: 11.5 }}>
                          {inc.environment}
                        </div>
                      </td>
                      <td>
                        <SeverityBadge severity={inc.severity} />
                      </td>
                      <td>
                        <IncidentStatusBadge status={inc.status} />
                      </td>
                      <td className="secondary">{inc.assignee}</td>
                      <td className="mono muted">{formatDuration(inc.resolutionMinutes)}</td>
                      <td className="muted" style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                        {formatRelativeTime(inc.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing {incidents.length} of {pagination.total} incident
                {pagination.total === 1 ? '' : 's'}
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="mono">
                  {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {showCreate ? (
        <IncidentModal
          services={services}
          onClose={() => setShowCreate(false)}
          onSaved={(created) => {
            setShowCreate(false);
            navigate(`/incidents/${created.id}`);
          }}
        />
      ) : null}
    </div>
  );
}
