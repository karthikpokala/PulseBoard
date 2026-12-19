import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

/**
 * Recomputes a service's status from its currently open incidents.
 * Manual "maintenance" status is preserved unless a sev1-sev3 incident is active.
 */
export async function recalculateServiceStatus(serviceId) {
  if (!serviceId) return null;

  const service = await Service.findById(serviceId);
  if (!service) return null;

  const openIncidents = await Incident.find(
    { service: service._id, status: { $ne: 'resolved' } },
    { severity: 1 }
  ).lean();

  let nextStatus = 'operational';
  if (openIncidents.some((inc) => inc.severity === 'sev1')) {
    nextStatus = 'outage';
  } else if (openIncidents.some((inc) => inc.severity === 'sev2' || inc.severity === 'sev3')) {
    nextStatus = 'degraded';
  } else if (service.status === 'maintenance') {
    nextStatus = 'maintenance';
  }

  if (service.status !== nextStatus) {
    service.status = nextStatus;
    if (nextStatus !== 'maintenance') {
      service.maintenanceNote = '';
    }
    await service.save();
  }

  return service;
}
