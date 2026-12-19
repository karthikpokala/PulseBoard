import mongoose from 'mongoose';

export const SERVICE_ENVIRONMENTS = ['production', 'staging', 'development'];
export const SERVICE_STATUSES = ['operational', 'degraded', 'outage', 'maintenance'];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    environment: {
      type: String,
      enum: SERVICE_ENVIRONMENTS,
      default: 'production',
      index: true,
    },
    owner: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Platform Team',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    repoUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    healthUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    status: {
      type: String,
      enum: SERVICE_STATUSES,
      default: 'operational',
      index: true,
    },
    maintenanceNote: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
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

// Prevent duplicate service names within the same environment (case-insensitive).
serviceSchema.index(
  { name: 1, environment: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export const Service = mongoose.model('Service', serviceSchema);
