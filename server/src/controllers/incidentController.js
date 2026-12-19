import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { recalculateServiceStatus } from '../utils/serviceStatus.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyResolutionState(incident, nextStatus) {
  if (nextStatus === 'resolved') {
    const resolvedAt = incident.resolvedAt || new Date();
    const startedAt = incident.createdAt || new Date();
    incident.resolvedAt = resolvedAt;
    incident.resolutionMinutes = Math.max(
      1,
      Math.round((resolvedAt.getTime() - startedAt.getTime()) / 60000)
    );
  } else {
    incident.resolvedAt = null;
    incident.resolutionMinutes = null;
  }
}

function serializeIncident(doc) {
  const json = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc, id: doc._id.toString() };
  if (doc.service && typeof doc.service === 'object' && doc.service.name) {
    json.service = {
      id: (doc.service._id || doc.service.id).toString(),
      name: doc.service.name,
      environment: doc.service.environment,
      status: doc.service.status,
      owner: doc.service.owner,
    };
  }
  return json;
}

export async function listIncidents(req, res, next) {
  try {
    const { search, status, severity, serviceId, environment, sort, page, limit } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    if (serviceId) filter.service = new mongoose.Types.ObjectId(serviceId);
    if (environment) filter.environment = environment;

    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: pattern }, { summary: pattern }, { assignee: pattern }];
    }

    const skip = (page - 1) * limit;

    let items;
    let total;

    if (sort === 'severity') {
      const severityPipeline = [
        { $match: filter },
        {
          $addFields: {
            severityRank: {
              $switch: {
                branches: [
                  { case: { $eq: ['$severity', 'sev1'] }, then: 1 },
                  { case: { $eq: ['$severity', 'sev2'] }, then: 2 },
                  { case: { $eq: ['$severity', 'sev3'] }, then: 3 },
                ],
                default: 4,
              },
            },
          },
        },
        { $sort: { severityRank: 1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
      ];

      const [rawItems, count] = await Promise.all([
        Incident.aggregate(severityPipeline),
        Incident.countDocuments(filter),
      ]);
      const populated = await Incident.populate(rawItems, {
        path: 'service',
        select: 'name environment status owner',
      });
      items = populated.map((doc) => ({
        id: doc._id.toString(),
        title: doc.title,
        summary: doc.summary,
        service:
          doc.service && doc.service.name
            ? {
                id: doc.service._id.toString(),
                name: doc.service.name,
                environment: doc.service.environment,
                status: doc.service.status,
                owner: doc.service.owner,
              }
            : null,
        environment: doc.environment,
        severity: doc.severity,
        status: doc.status,
        assignee: doc.assignee,
        rootCause: doc.rootCause,
        updateCount: Array.isArray(doc.updates) ? doc.updates.length : 0,
        resolvedAt: doc.resolvedAt,
        resolutionMinutes: doc.resolutionMinutes,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      }));
      total = count;
    } else {
      const sortMap = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        updated: { updatedAt: -1 },
      };

      const [rawItems, count] = await Promise.all([
        Incident.find(filter)
          .sort(sortMap[sort] || sortMap.newest)
          .skip(skip)
          .limit(limit)
          .populate('service', 'name environment status owner'),
        Incident.countDocuments(filter),
      ]);

      items = rawItems.map((doc) => {
        const json = serializeIncident(doc);
        json.updateCount = json.updates.length;
        delete json.updates;
        return json;
      });
      total = count;
    }

    res.json({
      incidents: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getIncident(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id).populate(
      'service',
      'name environment status owner healthUrl'
    );
    if (!incident) {
      throw new AppError('Incident not found.', 404);
    }

    res.json({ incident: serializeIncident(incident) });
  } catch (err) {
    next(err);
  }
}

export async function createIncident(req, res, next) {
  try {
    const { title, summary, serviceId, severity, status, assignee, rootCause } = req.body;

    const service = await Service.findById(serviceId);
    if (!service) {
      throw new AppError('Referenced service was not found.', 404);
    }

    const incident = new Incident({
      title,
      summary,
      service: service._id,
      environment: service.environment,
      severity,
      status,
      assignee: assignee || 'Unassigned',
      rootCause: rootCause || '',
      createdBy: req.user._id,
      updates: [
        {
          status,
          message: `Incident opened as ${severity.toUpperCase()} (${status}).`,
          authorName: req.user.name,
          authorId: req.user._id,
        },
      ],
    });

    if (status === 'resolved') {
      applyResolutionState(incident, 'resolved');
    }

    await incident.save();
    await recalculateServiceStatus(service._id);
    await incident.populate('service', 'name environment status owner healthUrl');

    res.status(201).json({ incident: serializeIncident(incident) });
  } catch (err) {
    next(err);
  }
}

export async function updateIncident(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      throw new AppError('Incident not found.', 404);
    }

    const previousServiceId = incident.service.toString();
    const previousStatus = incident.status;
    const previousSeverity = incident.severity;
    const serviceChanged = Boolean(req.body.serviceId && req.body.serviceId !== previousServiceId);

    if (serviceChanged) {
      const nextService = await Service.findById(req.body.serviceId);
      if (!nextService) {
        throw new AppError('Referenced service was not found.', 404);
      }
      incident.service = nextService._id;
      incident.environment = nextService.environment;
    }

    const updatableFields = ['title', 'summary', 'severity', 'status', 'assignee', 'rootCause'];
    for (const field of updatableFields) {
      if (req.body[field] !== undefined) {
        incident[field] = req.body[field];
      }
    }

    const statusChanged = Boolean(req.body.status && req.body.status !== previousStatus);
    const severityChanged = Boolean(req.body.severity && req.body.severity !== previousSeverity);

    if (statusChanged) {
      applyResolutionState(incident, req.body.status);
      incident.updates.push({
        status: req.body.status,
        message:
          req.body.status === 'resolved'
            ? 'Incident marked as resolved.'
            : `Status changed from ${previousStatus} to ${req.body.status}.`,
        authorName: req.user.name,
        authorId: req.user._id,
      });
    }

    await incident.save();

    if (statusChanged || severityChanged || serviceChanged) {
      const targets = [recalculateServiceStatus(previousServiceId)];
      if (serviceChanged) {
        targets.push(recalculateServiceStatus(incident.service));
      }
      await Promise.all(targets);
    }

    await incident.populate('service', 'name environment status owner healthUrl');
    res.json({ incident: serializeIncident(incident) });
  } catch (err) {
    next(err);
  }
}

export async function addIncidentUpdate(req, res, next) {
  try {
    const { status, message, rootCause } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      throw new AppError('Incident not found.', 404);
    }

    const previousStatus = incident.status;
    incident.status = status;

    if (rootCause !== undefined) {
      incident.rootCause = rootCause;
    }

    if (status !== previousStatus) {
      applyResolutionState(incident, status);
    }

    incident.updates.push({
      status,
      message,
      authorName: req.user.name,
      authorId: req.user._id,
    });

    await incident.save();
    await recalculateServiceStatus(incident.service);
    await incident.populate('service', 'name environment status owner healthUrl');

    res.status(201).json({ incident: serializeIncident(incident) });
  } catch (err) {
    next(err);
  }
}

export async function deleteIncident(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      throw new AppError('Incident not found.', 404);
    }

    const serviceId = incident.service;
    await incident.deleteOne();
    await recalculateServiceStatus(serviceId);

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
