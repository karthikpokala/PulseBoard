import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { recalculateServiceStatus } from '../utils/serviceStatus.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listServices(req, res, next) {
  try {
    const { search, environment, status } = req.query;
    const filter = {};

    if (environment) filter.environment = environment;
    if (status) filter.status = status;
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: pattern }, { owner: pattern }, { description: pattern }];
    }

    const services = await Service.find(filter).sort({ environment: 1, name: 1 }).lean();

    // Attach open incident counts in one aggregation query instead of N+1 reads.
    const counts = await Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$service', openCount: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.openCount]));

    const data = services.map((service) => ({
      id: service._id.toString(),
      name: service.name,
      environment: service.environment,
      owner: service.owner,
      description: service.description,
      repoUrl: service.repoUrl,
      healthUrl: service.healthUrl,
      status: service.status,
      maintenanceNote: service.maintenanceNote,
      openIncidents: countMap.get(service._id.toString()) || 0,
      createdAt: service.createdAt,
      updatedAt: service.updatedAt,
    }));

    res.json({ services: data });
  } catch (err) {
    next(err);
  }
}

export async function getService(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    const incidents = await Incident.find({ service: service._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({
      service: service.toJSON(),
      recentIncidents: incidents.map((inc) => ({
        id: inc._id.toString(),
        title: inc.title,
        severity: inc.severity,
        status: inc.status,
        assignee: inc.assignee,
        createdAt: inc.createdAt,
        resolvedAt: inc.resolvedAt,
        resolutionMinutes: inc.resolutionMinutes,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createService(req, res, next) {
  try {
    const service = await Service.create({
      ...req.body,
      createdBy: req.user._id,
    });

    res.status(201).json({
      service: {
        ...service.toJSON(),
        openIncidents: 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    Object.assign(service, req.body);
    await service.save();

    // If environment changed, keep existing incidents aligned with the service.
    if (req.body.environment) {
      await Incident.updateMany(
        { service: service._id },
        { $set: { environment: req.body.environment } }
      );
    }

    // Re-evaluate status so manual status edits cannot hide an open sev1-sev3 incident.
    const refreshed = req.body.status
      ? await recalculateServiceStatus(service._id)
      : service;

    const openIncidents = await Incident.countDocuments({
      service: service._id,
      status: { $ne: 'resolved' },
    });

    res.json({
      service: {
        ...(refreshed || service).toJSON(),
        openIncidents,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteService(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      throw new AppError('Service not found.', 404);
    }

    const linkedCount = await Incident.countDocuments({ service: service._id });
    if (linkedCount > 0) {
      throw new AppError(
        `Cannot delete "${service.name}" while ${linkedCount} incident(s) reference it. Delete or reassign those incidents first.`,
        409
      );
    }

    await service.deleteOne();
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
