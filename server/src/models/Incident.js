import mongoose from 'mongoose';
import { SERVICE_ENVIRONMENTS } from './Service.js';

export const INCIDENT_SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'];
export const INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'];

const timelineUpdateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 4,
      maxlength: 140,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 2000,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    environment: {
      type: String,
      enum: SERVICE_ENVIRONMENTS,
      required: true,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'sev3',
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'investigating',
      index: true,
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Unassigned',
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    updates: {
      type: [timelineUpdateSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionMinutes: {
      type: Number,
      default: null,
      min: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ status: 1, severity: 1 });

export const Incident = mongoose.model('Incident', incidentSchema);
