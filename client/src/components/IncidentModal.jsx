import { useState } from 'react';
import { apiRequest } from '../api/client.js';
import { fieldErrorMap } from '../utils/format.js';
import { ErrorBanner } from './ErrorBanner.jsx';
import { Modal } from './Modal.jsx';

export function IncidentModal({ incident, services, onClose, onSaved }) {
  const isEdit = Boolean(incident);
  const defaultServiceId =
    incident?.service?.id || (services.length > 0 ? services[0].id : '');

  const [form, setForm] = useState({
    title: incident?.title || '',
    summary: incident?.summary || '',
    serviceId: defaultServiceId,
    severity: incident?.severity || 'sev2',
    status: incident?.status || 'investigating',
    assignee: incident?.assignee || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFieldErrors({});

    try {
      const payload = {
        ...form,
        assignee: form.assignee.trim() || 'Unassigned',
      };

      const data = isEdit
        ? await apiRequest(`/incidents/${incident.id}`, { method: 'PATCH', body: payload })
        : await apiRequest('/incidents', { method: 'POST', body: payload });

      onSaved(data.incident);
    } catch (err) {
      setError(err.message);
      setFieldErrors(fieldErrorMap(err.errors));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit incident' : 'Declare incident'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            form="incident-form"
            className="btn btn-primary"
            disabled={saving || services.length === 0}
          >
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create incident'}
          </button>
        </>
      }
    >
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {services.length === 0 ? (
        <div className="banner banner-warn">
          Add at least one service before declaring an incident.
        </div>
      ) : null}

      <form id="incident-form" className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="inc-title">Title</label>
          <input
            id="inc-title"
            className="input"
            required
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="e.g. Elevated error rate on checkout API"
          />
          {fieldErrors.title ? <span className="field-error">{fieldErrors.title}</span> : null}
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="inc-service">Affected service</label>
            <select
              id="inc-service"
              className="select"
              value={form.serviceId}
              onChange={(e) => updateField('serviceId', e.target.value)}
              required
            >
              {services.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name} ({svc.environment})
                </option>
              ))}
            </select>
            {fieldErrors.serviceId ? (
              <span className="field-error">{fieldErrors.serviceId}</span>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor="inc-severity">Severity</label>
            <select
              id="inc-severity"
              className="select"
              value={form.severity}
              onChange={(e) => updateField('severity', e.target.value)}
            >
              <option value="sev1">SEV1 — Critical outage</option>
              <option value="sev2">SEV2 — High impact</option>
              <option value="sev3">SEV3 — Medium / degraded</option>
              <option value="sev4">SEV4 — Low / minor</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="inc-status">Current status</label>
            <select
              id="inc-status"
              className="select"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
            >
              <option value="investigating">Investigating</option>
              <option value="identified">Identified</option>
              <option value="monitoring">Monitoring</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="inc-assignee">Assignee</label>
            <input
              id="inc-assignee"
              className="input"
              value={form.assignee}
              onChange={(e) => updateField('assignee', e.target.value)}
              placeholder="e.g. Priya Nair"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="inc-summary">Impact summary</label>
          <textarea
            id="inc-summary"
            className="textarea"
            rows={3}
            required
            value={form.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            placeholder="Describe what users are experiencing and any known scope."
          />
          {fieldErrors.summary ? <span className="field-error">{fieldErrors.summary}</span> : null}
        </div>
      </form>
    </Modal>
  );
}
