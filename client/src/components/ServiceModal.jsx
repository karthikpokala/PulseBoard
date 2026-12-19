import { useState } from 'react';
import { apiRequest } from '../api/client.js';
import { fieldErrorMap } from '../utils/format.js';
import { ErrorBanner } from './ErrorBanner.jsx';
import { Modal } from './Modal.jsx';

export function ServiceModal({ service, onClose, onSaved }) {
  const isEdit = Boolean(service);
  const [form, setForm] = useState({
    name: service?.name || '',
    environment: service?.environment || 'production',
    owner: service?.owner || 'Platform Team',
    description: service?.description || '',
    repoUrl: service?.repoUrl || '',
    healthUrl: service?.healthUrl || '',
    status: service?.status === 'maintenance' ? 'maintenance' : 'operational',
    maintenanceNote: service?.maintenanceNote || '',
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
        maintenanceNote: form.status === 'maintenance' ? form.maintenanceNote : '',
      };

      const data = isEdit
        ? await apiRequest(`/services/${service.id}`, { method: 'PATCH', body: payload })
        : await apiRequest('/services', { method: 'POST', body: payload });

      onSaved(data.service);
    } catch (err) {
      setError(err.message);
      setFieldErrors(fieldErrorMap(err.errors));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit service' : 'Add service'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="service-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create service'}
          </button>
        </>
      }
    >
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form id="service-form" className="form-grid" onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="svc-name">Service name</label>
            <input
              id="svc-name"
              className="input"
              required
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Auth API"
            />
            {fieldErrors.name ? <span className="field-error">{fieldErrors.name}</span> : null}
          </div>

          <div className="field">
            <label htmlFor="svc-env">Environment</label>
            <select
              id="svc-env"
              className="select"
              value={form.environment}
              onChange={(e) => updateField('environment', e.target.value)}
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="svc-owner">Owning team</label>
            <input
              id="svc-owner"
              className="input"
              required
              value={form.owner}
              onChange={(e) => updateField('owner', e.target.value)}
              placeholder="Platform Team"
            />
            {fieldErrors.owner ? <span className="field-error">{fieldErrors.owner}</span> : null}
          </div>

          <div className="field">
            <label htmlFor="svc-status">Planned status</label>
            <select
              id="svc-status"
              className="select"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
            >
              <option value="operational">Automatic (from incidents)</option>
              <option value="maintenance">Scheduled Maintenance</option>
            </select>
          </div>
        </div>

        {form.status === 'maintenance' ? (
          <div className="field">
            <label htmlFor="svc-maint">Maintenance note</label>
            <input
              id="svc-maint"
              className="input"
              value={form.maintenanceNote}
              onChange={(e) => updateField('maintenanceNote', e.target.value)}
              placeholder="e.g. Upgrading primary database indices"
            />
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="svc-desc">Description</label>
          <textarea
            id="svc-desc"
            className="textarea"
            rows={2}
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Brief note on what this service handles."
          />
          {fieldErrors.description ? (
            <span className="field-error">{fieldErrors.description}</span>
          ) : null}
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="svc-repo">Repository URL</label>
            <input
              id="svc-repo"
              className="input"
              type="url"
              value={form.repoUrl}
              onChange={(e) => updateField('repoUrl', e.target.value)}
              placeholder="https://github.com/..."
            />
            {fieldErrors.repoUrl ? <span className="field-error">{fieldErrors.repoUrl}</span> : null}
          </div>

          <div className="field">
            <label htmlFor="svc-health">Health URL</label>
            <input
              id="svc-health"
              className="input"
              type="url"
              value={form.healthUrl}
              onChange={(e) => updateField('healthUrl', e.target.value)}
              placeholder="https://api.example.com/health"
            />
            {fieldErrors.healthUrl ? (
              <span className="field-error">{fieldErrors.healthUrl}</span>
            ) : null}
          </div>
        </div>
      </form>
    </Modal>
  );
}
