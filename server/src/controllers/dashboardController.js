import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

export async function getDashboardSummary(_req, res, next) {
  try {
    const [
      serviceStatusAgg,
      incidentStatusAgg,
      openSeverityAgg,
      mttrAgg,
      recentIncidents,
      services,
      recentUpdatesAgg,
    ] = await Promise.all([
      Service.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Incident.aggregate([
        { $match: { status: { $ne: 'resolved' } } },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: { status: 'resolved', resolutionMinutes: { $ne: null } } },
        {
          $group: {
            _id: null,
            avgMinutes: { $avg: '$resolutionMinutes' },
            resolvedCount: { $sum: 1 },
          },
        },
      ]),
      Incident.find()
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate('service', 'name environment status')
        .lean(),
      Service.find().sort({ environment: 1, name: 1 }).lean(),
      Incident.aggregate([
        { $unwind: '$updates' },
        { $sort: { 'updates.createdAt': -1 } },
        { $limit: 8 },
        {
          $project: {
            incidentId: '$_id',
            incidentTitle: '$title',
            severity: '$severity',
            status: '$updates.status',
            message: '$updates.message',
            authorName: '$updates.authorName',
            createdAt: '$updates.createdAt',
          },
        },
      ]),
    ]);

    const servicesByStatus = { operational: 0, degraded: 0, outage: 0, maintenance: 0 };
    for (const row of serviceStatusAgg) {
      servicesByStatus[row._id] = row.count;
    }

    const incidentsByStatus = {
      investigating: 0,
      identified: 0,
      monitoring: 0,
      resolved: 0,
    };
    for (const row of incidentStatusAgg) {
      incidentsByStatus[row._id] = row.count;
    }

    const openBySeverity = { sev1: 0, sev2: 0, sev3: 0, sev4: 0 };
    for (const row of openSeverityAgg) {
      openBySeverity[row._id] = row.count;
    }

    const activeIncidents =
      incidentsByStatus.investigating +
      incidentsByStatus.identified +
      incidentsByStatus.monitoring;

    const avgResolutionMinutes =
      mttrAgg.length > 0 ? Math.round(mttrAgg[0].avgMinutes) : null;

    res.json({
      kpis: {
        totalServices: services.length,
        operationalServices: servicesByStatus.operational,
        activeIncidents,
        criticalOpen: openBySeverity.sev1 + openBySeverity.sev2,
        avgResolutionMinutes,
        resolvedCount: mttrAgg.length > 0 ? mttrAgg[0].resolvedCount : 0,
      },
      breakdowns: {
        servicesByStatus,
        incidentsByStatus,
        openBySeverity,
      },
      services: services.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        environment: s.environment,
        status: s.status,
        owner: s.owner,
        maintenanceNote: s.maintenanceNote,
      })),
      recentIncidents: recentIncidents.map((inc) => ({
        id: inc._id.toString(),
        title: inc.title,
        severity: inc.severity,
        status: inc.status,
        environment: inc.environment,
        assignee: inc.assignee,
        service: inc.service
          ? {
              id: inc.service._id.toString(),
              name: inc.service.name,
              environment: inc.service.environment,
            }
          : null,
        updatedAt: inc.updatedAt,
      })),
      recentUpdates: recentUpdatesAgg.map((entry) => ({
        incidentId: entry.incidentId.toString(),
        incidentTitle: entry.incidentTitle,
        severity: entry.severity,
        status: entry.status,
        message: entry.message,
        authorName: entry.authorName,
        createdAt: entry.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicStatus(_req, res, next) {
  try {
    const [services, activeIncidents, recentResolved] = await Promise.all([
      Service.find({ environment: 'production' })
        .sort({ name: 1 })
        .select('name description status maintenanceNote updatedAt')
        .lean(),
      Incident.find({ environment: 'production', status: { $ne: 'resolved' } })
        .sort({ createdAt: -1 })
        .populate('service', 'name')
        .select('title summary severity status service updates createdAt updatedAt')
        .lean(),
      Incident.find({ environment: 'production', status: 'resolved' })
        .sort({ resolvedAt: -1 })
        .limit(5)
        .populate('service', 'name')
        .select('title severity status service resolvedAt resolutionMinutes updates createdAt')
        .lean(),
    ]);

    let overallStatus = 'operational';
    if (services.some((s) => s.status === 'outage')) {
      overallStatus = 'outage';
    } else if (services.some((s) => s.status === 'degraded')) {
      overallStatus = 'degraded';
    } else if (services.some((s) => s.status === 'maintenance')) {
      overallStatus = 'maintenance';
    }

    res.json({
      overallStatus,
      checkedAt: new Date().toISOString(),
      services: services.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        description: s.description,
        status: s.status,
        maintenanceNote: s.maintenanceNote,
        updatedAt: s.updatedAt,
      })),
      activeIncidents: activeIncidents.map((inc) => ({
        id: inc._id.toString(),
        title: inc.title,
        summary: inc.summary,
        severity: inc.severity,
        status: inc.status,
        serviceName: inc.service?.name || 'Unknown Service',
        updates: (inc.updates || []).slice(-3).reverse().map((u) => ({
          status: u.status,
          message: u.message,
          createdAt: u.createdAt,
        })),
        createdAt: inc.createdAt,
      })),
      recentResolved: recentResolved.map((inc) => ({
        id: inc._id.toString(),
        title: inc.title,
        severity: inc.severity,
        serviceName: inc.service?.name || 'Unknown Service',
        resolvedAt: inc.resolvedAt,
        resolutionMinutes: inc.resolutionMinutes,
      })),
    });
  } catch (err) {
    next(err);
  }
}
