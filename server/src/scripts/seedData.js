import bcrypt from 'bcryptjs';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { recalculateServiceStatus } from '../utils/serviceStatus.js';

export const DEMO_CREDENTIALS = {
  name: 'Alex Rivera',
  email: 'alex@pulseboard.dev',
  password: 'Password123!',
};

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000);
}

export async function seedDatabase({ clearExisting = true } = {}) {
  if (clearExisting) {
    await Promise.all([Incident.deleteMany({}), Service.deleteMany({}), User.deleteMany({})]);
  }

  let demoUser = await User.findOne({ email: DEMO_CREDENTIALS.email });
  if (!demoUser) {
    const passwordHash = await bcrypt.hash(DEMO_CREDENTIALS.password, 10);
    demoUser = await User.create({
      name: DEMO_CREDENTIALS.name,
      email: DEMO_CREDENTIALS.email,
      passwordHash,
      role: 'admin',
    });
  }

  const serviceSpecs = [
    {
      name: 'Auth API',
      environment: 'production',
      owner: 'Identity Team',
      description: 'OAuth token issuance, session checks, and API key verification.',
      repoUrl: 'https://github.com/pulseboard-demo/auth-api',
      healthUrl: 'https://auth.example.com/healthz',
      status: 'operational',
    },
    {
      name: 'Billing Worker',
      environment: 'production',
      owner: 'Payments Team',
      description: 'Async queue worker handling invoices, usage metering, and retries.',
      repoUrl: 'https://github.com/pulseboard-demo/billing-worker',
      healthUrl: 'https://billing.example.com/health',
      status: 'operational',
    },
    {
      name: 'Web Dashboard',
      environment: 'production',
      owner: 'Frontend Team',
      description: 'Customer-facing React console served behind CDN edge nodes.',
      repoUrl: 'https://github.com/pulseboard-demo/web-dashboard',
      healthUrl: 'https://app.example.com/status',
      status: 'operational',
    },
    {
      name: 'Webhook Dispatcher',
      environment: 'production',
      owner: 'Integrations Team',
      description: 'Delivers signed outbound event payloads with exponential backoff.',
      repoUrl: 'https://github.com/pulseboard-demo/webhook-dispatcher',
      healthUrl: 'https://hooks.example.com/health',
      status: 'operational',
    },
    {
      name: 'Analytics Pipeline',
      environment: 'production',
      owner: 'Data Team',
      description: 'Aggregates hourly usage metrics into reporting collections.',
      repoUrl: 'https://github.com/pulseboard-demo/analytics-pipeline',
      healthUrl: 'https://metrics.example.com/health',
      status: 'maintenance',
      maintenanceNote: 'Re-indexing monthly usage rollup collection.',
    },
    {
      name: 'Search Indexer',
      environment: 'staging',
      owner: 'Platform Team',
      description: 'Staging indexer for testing schema migrations before prod rollout.',
      repoUrl: 'https://github.com/pulseboard-demo/search-indexer',
      healthUrl: 'https://staging-search.example.com/health',
      status: 'operational',
    },
  ];

  const services = {};
  for (const spec of serviceSpecs) {
    const doc = await Service.findOneAndUpdate(
      { name: spec.name, environment: spec.environment },
      { $setOnInsert: { ...spec, createdBy: demoUser._id } },
      { upsert: true, new: true }
    );
    services[spec.name] = doc;
  }

  const incidentCount = await Incident.countDocuments();
  if (incidentCount === 0) {
    const seedIncidents = [
      {
        title: 'Elevated latency on webhook deliveries',
        summary:
          'Outbound webhook requests to US-East endpoints are averaging 4.8s instead of 350ms after queue concurrency change.',
        service: services['Webhook Dispatcher']._id,
        environment: 'production',
        severity: 'sev2',
        status: 'identified',
        assignee: 'Priya Nair',
        createdBy: demoUser._id,
        createdAt: minutesAgo(95),
        updatedAt: minutesAgo(18),
        updates: [
          {
            status: 'investigating',
            message: 'Alert triggered for p95 delivery latency exceeding 3s.',
            authorName: 'Alex Rivera',
            authorId: demoUser._id,
            createdAt: minutesAgo(95),
          },
          {
            status: 'identified',
            message: 'Connection pool exhaustion traced to the retry worker batch size increase. Preparing rollback config.',
            authorName: 'Priya Nair',
            authorId: demoUser._id,
            createdAt: minutesAgo(18),
          },
        ],
      },
      {
        title: 'Intermittent 502 errors on token refresh',
        summary:
          'Around 2% of refresh calls return 502 from upstream pod restarts during peak traffic.',
        service: services['Auth API']._id,
        environment: 'production',
        severity: 'sev3',
        status: 'monitoring',
        assignee: 'Rohan Mehta',
        createdBy: demoUser._id,
        createdAt: hoursAgo(4),
        updatedAt: minutesAgo(42),
        updates: [
          {
            status: 'investigating',
            message: 'Noticed elevated 5xx ratio in ingress metrics.',
            authorName: 'Rohan Mehta',
            authorId: demoUser._id,
            createdAt: hoursAgo(4),
          },
          {
            status: 'identified',
            message: 'Memory leak on legacy JWT cache path caused OOM kills every ~25 minutes.',
            authorName: 'Rohan Mehta',
            authorId: demoUser._id,
            createdAt: hoursAgo(2.5),
          },
          {
            status: 'monitoring',
            message: 'Patched cache eviction limit and rolled out to all replicas. Watching error rate for 1 hour.',
            authorName: 'Rohan Mehta',
            authorId: demoUser._id,
            createdAt: minutesAgo(42),
          },
        ],
      },
      {
        title: 'Invoice PDF export queue delayed by 12 minutes',
        summary:
          'Batch export jobs backed up after a malformed tax identifier caused repeated synchronous retries.',
        service: services['Billing Worker']._id,
        environment: 'production',
        severity: 'sev2',
        status: 'resolved',
        assignee: 'Maya Chen',
        rootCause:
          'Missing dead-letter guard for permanent 4xx PDF template validation errors allowed poison jobs to block worker slots.',
        createdBy: demoUser._id,
        createdAt: hoursAgo(22),
        resolvedAt: hoursAgo(20.5),
        resolutionMinutes: 90,
        updatedAt: hoursAgo(20.5),
        updates: [
          {
            status: 'investigating',
            message: 'Queue depth jumped past 1,200 pending jobs.',
            authorName: 'Maya Chen',
            authorId: demoUser._id,
            createdAt: hoursAgo(22),
          },
          {
            status: 'identified',
            message: 'Isolated three failing invoice payloads looping in retry queue.',
            authorName: 'Maya Chen',
            authorId: demoUser._id,
            createdAt: hoursAgo(21.4),
          },
          {
            status: 'resolved',
            message: 'Moved poison jobs to DLQ, added schema check before enqueue, queue drained back to zero.',
            authorName: 'Maya Chen',
            authorId: demoUser._id,
            createdAt: hoursAgo(20.5),
          },
        ],
      },
      {
        title: 'Asset cache purge delay on dashboard release',
        summary:
          'Users saw stale sidebar bundle for roughly 18 minutes after v2.14 deploy.',
        service: services['Web Dashboard']._id,
        environment: 'production',
        severity: 'sev4',
        status: 'resolved',
        assignee: 'Alex Rivera',
        rootCause:
          'Release script invalidated /index.html without waiting for edge propagation before announcing rollout.',
        createdBy: demoUser._id,
        createdAt: hoursAgo(50),
        resolvedAt: hoursAgo(49.5),
        resolutionMinutes: 30,
        updatedAt: hoursAgo(49.5),
        updates: [
          {
            status: 'investigating',
            message: 'Support flagged mismatched chunk hash errors from two browsers.',
            authorName: 'Alex Rivera',
            authorId: demoUser._id,
            createdAt: hoursAgo(50),
          },
          {
            status: 'resolved',
            message: 'Triggered full edge invalidation and verified clean asset loads across regions.',
            authorName: 'Alex Rivera',
            authorId: demoUser._id,
            createdAt: hoursAgo(49.5),
          },
        ],
      },
      {
        title: 'Staging reindex timeout on large JSON payloads',
        summary:
          'Bulk import job aborted at 60s default socket timeout while testing v3 index mappings.',
        service: services['Search Indexer']._id,
        environment: 'staging',
        severity: 'sev4',
        status: 'investigating',
        assignee: 'Devika Rao',
        createdBy: demoUser._id,
        createdAt: hoursAgo(6),
        updatedAt: hoursAgo(6),
        updates: [
          {
            status: 'investigating',
            message: 'Reproducing with smaller batch size in staging cluster.',
            authorName: 'Devika Rao',
            authorId: demoUser._id,
            createdAt: hoursAgo(6),
          },
        ],
      },
    ];

    await Incident.insertMany(seedIncidents);
  }

  for (const service of Object.values(services)) {
    await recalculateServiceStatus(service._id);
  }

  return {
    userEmail: DEMO_CREDENTIALS.email,
    userPassword: DEMO_CREDENTIALS.password,
    servicesCount: Object.keys(services).length,
  };
}
