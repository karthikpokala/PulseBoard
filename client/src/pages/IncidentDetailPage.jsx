import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Pencil, Send, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { IncidentModal } from '../components/IncidentModal.jsx';
import {
  IncidentStatusBadge,
  ServiceStatusBadge,
  SeverityBadge,
} from '../components/StatusBadge.jsx';
import {
  INCIDENT_STATUS_META,
  INCIDENT_STEPS,
  fieldErrorMap,
  formatDateTime,
  formatDuration,
} from '../utils/format.js';

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadStatus, setLoadStatus] = useState(null);

  const [updateStatus, setUpdateStatus] = useState('investigating');
  const [updateMessage, setUpdateMessage] = useState('');
  const [rootCauseDraft, setRootCauseDraft] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [posting, setPosting] = useState(false);

  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setIncident(null);
    setError('');
    setLoadStatus(null);
    setUpdateMessage('');
    setFieldErrors({});
    setDeleteError('');

    Promise.all([apiRequest(`/incidents/${id}`), apiRequest('/services')])
      .then(([incData, svcData]) => {
        if (cancelled) return;
        setIncident(incData.incident);
        setServices(svcData.services);
        setUpdateStatus(incData.incident.status);
        setRootCauseDraft(incData.incident.rootCause || '');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setLoadStatus(err.status || null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handlePostUpdate = async (e) => {
    e.preventDefault();
    const trimmed = updateMessage.trim();
    if (!trimmed) {
      setFieldErrors({ message: 'Update note is required.' });
      return;
    }

    setPosting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        status: updateStatus,
        message: trimmed,
      };
      if (rootCauseDraft !== (incident?.rootCause || '')) {
        payload.rootCause = rootCauseDraft;
      }

      const data = await apiRequest(`/incidents/${id}/updates`, {
        method: 'POST',
        body: payload,
      });
      setIncident(data.incident);
      setUpdateMessage('');
      setRootCauseDraft(data.incident.rootCause || '');
    } catch (err) {
      setError(err.message);
      setFieldErrors(fieldErrorMap(err.errors));
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await apiRequest(`/incidents/${id}`, { method: 'DELETE' });
      navigate('/incidents', { replace: true });
    } catch (err) {
      // Keep the confirmation dialog open so the user sees the error and can retry.
      setDeleteError(err.message);
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="loading-state">Loading incident details...</div>;
  }

  if (!incident) {
    const isAuthError = loadStatus === 401;
    return (
      <div>
        <ErrorBanner
          message={
            isAuthError
              ? 'Your session has expired. Please sign in again to view this incident.'
              : error || 'Incident not found.'
          }
        />
        {isAuthError ? (
          <Link to="/login" className="btn btn-primary">
            Sign in
          </Link>
        ) : (
          <Link to="/incidents" className="btn btn-secondary">
            <ArrowLeft size={15} /> Back to incidents
          </Link>
        )}
      </div>
    );
  }

  const currentStepIdx = INCIDENT_STEPS.indexOf(incident.status);
  const timeline = [...(incident.updates || [])].reverse();

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link
          to="/incidents"
          className="muted"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
        >
          <ArrowLeft size={14} /> Back to incidents
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <SeverityBadge severity={incident.severity} full />
            <IncidentStatusBadge status={incident.status} />
            <span className="mono muted">{incident.environment}</span>
          </div>
          <h1 className="page-title">{incident.title}</h1>
          <p className="page-subtitle">{incident.summary}</p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowEdit(true)}
          >
            <Pencil size={14} /> Edit
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setShowDelete(true)}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="stepper" aria-label="Incident lifecycle">
        {INCIDENT_STEPS.map((step, idx) => {
          const isDone = idx < currentStepIdx || incident.status === 'resolved';
          const isCurrent = idx === currentStepIdx && incident.status !== 'resolved';
          return (
            <div
              key={step}
              className={`step-item ${isDone ? 'done' : isCurrent ? 'current' : ''}`}
            >
              {isDone ? <Check size={14} /> : <span className="mono">{idx + 1}.</span>}
              <span>{INCIDENT_STATUS_META[step].label}</span>
            </div>
          );
        })}
      </div>

      <div className="detail-grid">
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Post status update</h2>
            </div>
            <div className="card-body">
              <form className="form-grid" onSubmit={handlePostUpdate}>
                <div className="field">
                  <label htmlFor="upd-status">Status</label>
                  <select
                    id="upd-status"
                    className="select"
                    value={updateStatus}
                    onChange={(e) => setUpdateStatus(e.target.value)}
                  >
                    <option value="investigating">Investigating</option>
                    <option value="identified">Identified</option>
                    <option value="monitoring">Monitoring</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="upd-msg">Update note</label>
                  <textarea
                    id="upd-msg"
                    className="textarea"
                    required
                    minLength={4}
                    aria-invalid={Boolean(fieldErrors.message)}
                    aria-describedby={fieldErrors.message ? 'upd-msg-error' : undefined}
                    placeholder="Share findings, mitigation steps, or confirmation of recovery..."
                    value={updateMessage}
                    onChange={(e) => {
                      setUpdateMessage(e.target.value);
                      if (fieldErrors.message) {
                        setFieldErrors((prev) => ({ ...prev, message: undefined }));
                      }
                    }}
                  />
                  {fieldErrors.message ? (
                    <span id="upd-msg-error" className="field-error">
                      {fieldErrors.message}
                    </span>
                  ) : null}
                </div>

                {updateStatus === 'resolved' || incident.rootCause || rootCauseDraft ? (
                  <div className="field">
                    <label htmlFor="upd-rca">Root cause / postmortem note (optional)</label>
                    <textarea
                      id="upd-rca"
                      className="textarea"
                      rows={2}
                      aria-invalid={Boolean(fieldErrors.rootCause)}
                      aria-describedby={fieldErrors.rootCause ? 'upd-rca-error' : undefined}
                      placeholder="Summarize what caused the issue and how to prevent recurrence."
                      value={rootCauseDraft}
                      onChange={(e) => setRootCauseDraft(e.target.value)}
                    />
                    {fieldErrors.rootCause ? (
                      <span id="upd-rca-error" className="field-error">
                        {fieldErrors.rootCause}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <button type="submit" className="btn btn-primary" disabled={posting}>
                    <Send size={14} />
                    <span>{posting ? 'Posting...' : 'Post update'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Timeline ({timeline.length})</h2>
            </div>
            <div className="card-body">
              {timeline.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>
                  No updates logged yet.
                </p>
              ) : (
                <div className="timeline">
                  {timeline.map((entry, idx) => (
                    <div className="timeline-item" key={entry.id || `${entry.createdAt}-${idx}`}>
                      <div className="timeline-rail">
                        <span
                          className="timeline-node"
                          style={{
                            background:
                              INCIDENT_STATUS_META[entry.status]?.dot || 'var(--slate-dot)',
                          }}
                        />
                        <span className="timeline-line" />
                      </div>
                      <div className="timeline-content">
                        <div className="timeline-head">
                          <IncidentStatusBadge status={entry.status} />
                          <span style={{ fontWeight: 500, fontSize: 13 }}>{entry.authorName}</span>
                          <span className="muted mono" style={{ fontSize: 11.5 }}>
                            {formatDateTime(entry.createdAt)}
                          </span>
                        </div>
                        <p className="timeline-message">{entry.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 18 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Details</h2>
            </div>
            <div className="card-body meta-list">
              <div className="meta-item">
                <span className="muted">Service</span>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 500 }}>{incident.service?.name || 'Unknown'}</div>
                  {incident.service?.status ? (
                    <div style={{ marginTop: 4 }}>
                      <ServiceStatusBadge status={incident.service.status} />
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="meta-item">
                <span className="muted">Assignee</span>
                <span style={{ fontWeight: 500 }}>{incident.assignee}</span>
              </div>
              <div className="meta-item">
                <span className="muted">Opened</span>
                <span className="mono">{formatDateTime(incident.createdAt)}</span>
              </div>
              <div className="meta-item">
                <span className="muted">Resolved</span>
                <span className="mono">{formatDateTime(incident.resolvedAt)}</span>
              </div>
              <div className="meta-item">
                <span className="muted">MTTR</span>
                <span className="mono" style={{ fontWeight: 600 }}>
                  {formatDuration(incident.resolutionMinutes)}
                </span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Root cause summary</h2>
            </div>
            <div className="card-body">
              <p style={{ margin: 0, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                {incident.rootCause ||
                  'No root cause recorded yet. Add one when resolving this incident.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {showEdit ? (
        <IncidentModal
          incident={incident}
          services={services}
          onClose={() => setShowEdit(false)}
          onSaved={(updated) => {
            setIncident(updated);
            setUpdateStatus(updated.status);
            setRootCauseDraft(updated.rootCause || '');
            setShowEdit(false);
          }}
        />
      ) : null}

      {showDelete ? (
        <ConfirmDialog
          title="Delete incident"
          message="This permanently removes the incident and its timeline updates. Linked service status will be recalculated."
          error={deleteError}
          busy={deleting}
          onCancel={() => {
            setShowDelete(false);
            setDeleteError('');
          }}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
