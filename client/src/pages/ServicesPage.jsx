import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Pencil, Plus, Search, Server, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { ErrorBanner } from '../components/ErrorBanner.jsx';
import { ServiceModal } from '../components/ServiceModal.jsx';
import { ServiceStatusBadge } from '../components/StatusBadge.jsx';

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [environment, setEnvironment] = useState('');
  const [status, setStatus] = useState('');

  const [editingService, setEditingService] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [deletingService, setDeletingService] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const loadServices = useCallback(async () => {
    try {
      setError('');
      const data = await apiRequest('/services', {
        query: { search: search.trim(), environment, status },
      });
      setServices(data.services);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, environment, status]);

  useEffect(() => {
    const timer = setTimeout(loadServices, 180);
    return () => clearTimeout(timer);
  }, [loadServices]);

  const handleDelete = async () => {
    if (!deletingService) return;
    setBusyDelete(true);
    setError('');
    try {
      await apiRequest(`/services/${deletingService.id}`, { method: 'DELETE' });
      setDeletingService(null);
      await loadServices();
    } catch (err) {
      setError(err.message);
      setDeletingService(null);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Services</h1>
          <p className="page-subtitle">
            Register APIs, workers, and web apps. Status updates automatically from open incidents.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingService(null);
            setShowModal(true);
          }}
        >
          <Plus size={16} />
          <span>Add service</span>
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="toolbar">
        <div className="search-box">
          <Search size={15} />
          <input
            className="input"
            placeholder="Search services..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="select"
          value={environment}
          onChange={(e) => setEnvironment(e.target.value)}
          aria-label="Filter by environment"
        >
          <option value="">All environments</option>
          <option value="production">Production</option>
          <option value="staging">Staging</option>
          <option value="development">Development</option>
        </select>

        <select
          className="select"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="operational">Operational</option>
          <option value="degraded">Degraded</option>
          <option value="outage">Major Outage</option>
          <option value="maintenance">Maintenance</option>
        </select>
      </div>

      {loading ? (
        <div className="loading-state">Loading services...</div>
      ) : services.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Server}
            title="No matching services"
            description="Try adjusting your filters or add a new service to track."
            action={
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setEditingService(null);
                  setShowModal(true);
                }}
              >
                Add service
              </button>
            }
          />
        </div>
      ) : (
        <div className="services-grid">
          {services.map((svc) => (
            <div className="card card-body" key={svc.id}>
              <div className="service-card-head">
                <div>
                  <h3 className="service-card-name">{svc.name}</h3>
                  <span className="muted mono" style={{ fontSize: 11.5 }}>
                    {svc.environment} · {svc.owner}
                  </span>
                </div>
                <ServiceStatusBadge status={svc.status} />
              </div>

              <p className="service-card-desc">
                {svc.description || 'No description provided.'}
              </p>

              {svc.maintenanceNote ? (
                <div className="banner banner-warn" style={{ padding: '7px 10px', fontSize: 12 }}>
                  <span>{svc.maintenanceNote}</span>
                </div>
              ) : null}

              <div className="service-card-meta">
                <span>
                  {svc.openIncidents} open incident{svc.openIncidents === 1 ? '' : 's'}
                </span>
                <div className="service-card-actions">
                  {svc.healthUrl ? (
                    <a
                      href={svc.healthUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-icon"
                      title="Open health URL"
                    >
                      <ExternalLink size={15} />
                    </a>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Edit service"
                    onClick={() => {
                      setEditingService(svc);
                      setShowModal(true);
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Delete service"
                    onClick={() => setDeletingService(svc)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal ? (
        <ServiceModal
          service={editingService}
          onClose={() => setShowModal(false)}
          onSaved={async () => {
            setShowModal(false);
            await loadServices();
          }}
        />
      ) : null}

      {deletingService ? (
        <ConfirmDialog
          title="Delete service"
          message={`Remove "${deletingService.name}" (${deletingService.environment})? Services with linked incidents cannot be deleted.`}
          busy={busyDelete}
          onCancel={() => setDeletingService(null)}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
