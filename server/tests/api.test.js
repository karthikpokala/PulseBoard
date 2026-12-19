import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'pulseboard-test-secret-key';

const { createApp } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { User } = await import('../src/models/User.js');
const { Service } = await import('../src/models/Service.js');
const { Incident } = await import('../src/models/Incident.js');

const app = createApp();
let mongod;
let authToken;

async function registerAndLogin(overrides = {}) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: overrides.name || 'Test Engineer',
      email: overrides.email || 'engineer@pulseboard.dev',
      password: overrides.password || 'StrongPass123!',
    });
  return res;
}

describe('PulseBoard API integration tests', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());
  });

  after(async () => {
    await disconnectDB();
    await mongod.stop();
  });

  beforeEach(async () => {
    await Promise.all([Incident.deleteMany({}), Service.deleteMany({}), User.deleteMany({})]);
    const res = await registerAndLogin();
    assert.equal(res.status, 201);
    authToken = res.body.token;
  });

  it('GET /api/health returns service status without auth', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.service, 'pulseboard-api');
  });

  it('registers, prevents duplicate emails, logs in, and rejects invalid passwords', async () => {
    const dup = await registerAndLogin();
    assert.equal(dup.status, 409);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'engineer@pulseboard.dev', password: 'wrong' });
    assert.equal(badLogin.status, 401);

    const okLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'engineer@pulseboard.dev', password: 'StrongPass123!' });
    assert.equal(okLogin.status, 200);
    assert.ok(okLogin.body.token);
    assert.equal(okLogin.body.user.passwordHash, undefined);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${okLogin.body.token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'engineer@pulseboard.dev');
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const res = await request(app).get('/api/services');
    assert.equal(res.status, 401);

    const dash = await request(app).get('/api/dashboard/summary');
    assert.equal(dash.status, 401);
  });

  it('validates payloads and handles malformed ObjectIds cleanly', async () => {
    const badService = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'A', repoUrl: 'not-a-url' });
    assert.equal(badService.status, 400);
    assert.ok(Array.isArray(badService.body.errors));

    const badId = await request(app)
      .get('/api/incidents/not-a-valid-id')
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(badId.status, 400);
  });

  it('manages service CRUD, enforces unique (name, environment), and blocks deleting referenced services', async () => {
    const createRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Payments API',
        environment: 'production',
        owner: 'Billing Team',
        healthUrl: 'https://payments.example.com/health',
      });
    assert.equal(createRes.status, 201);
    const serviceId = createRes.body.service.id;

    const dupRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Payments API', environment: 'production', owner: 'Other' });
    assert.equal(dupRes.status, 409);

    const caseDupRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'payments api', environment: 'production', owner: 'Other' });
    assert.equal(caseDupRes.status, 409);

    // Partial update must not wipe omitted URLs.
    const patchRes = await request(app)
      .patch(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ owner: 'Core Billing' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.service.owner, 'Core Billing');
    assert.equal(patchRes.body.service.healthUrl, 'https://payments.example.com/health');

    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Webhook timeouts on checkout',
        summary: 'Checkout webhook responses are timing out across all regions.',
        serviceId,
        severity: 'sev1',
      });
    assert.equal(incRes.status, 201);

    const blockedDelete = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(blockedDelete.status, 409);

    await request(app)
      .delete(`/api/incidents/${incRes.body.incident.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(204);

    await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(204);
  });

  it('automatically updates service status from open incidents and computes MTTR on resolution', async () => {
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Auth Gateway', environment: 'production' });
    const serviceId = svcRes.body.service.id;

    // Opening a sev1 incident marks the service as outage.
    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Auth Gateway unreachable',
        summary: 'All login calls fail with 503 after DNS change.',
        serviceId,
        severity: 'sev1',
      });
    const incidentId = incRes.body.incident.id;

    let svcCheck = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(svcCheck.body.service.status, 'outage');

    // Resolving via timeline update computes MTTR and restores service to operational.
    const resolveRes = await request(app)
      .post(`/api/incidents/${incidentId}/updates`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        status: 'resolved',
        message: 'Reverted DNS TTL change and confirmed login recovery.',
        rootCause: 'Bad TTL propagation rule.',
      });
    assert.equal(resolveRes.status, 201);
    assert.equal(resolveRes.body.incident.status, 'resolved');
    assert.ok(resolveRes.body.incident.resolvedAt);
    assert.ok(resolveRes.body.incident.resolutionMinutes >= 1);
    assert.equal(resolveRes.body.incident.updates.length, 2);

    svcCheck = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(svcCheck.body.service.status, 'operational');

    // Dashboard and public status reflect resolved metrics accurately.
    const dash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.kpis.operationalServices, 1);
    assert.equal(dash.body.kpis.activeIncidents, 0);
    assert.equal(dash.body.kpis.resolvedCount, 1);

    const pub = await request(app).get('/api/public/status');
    assert.equal(pub.status, 200);
    assert.equal(pub.body.overallStatus, 'operational');
    assert.equal(pub.body.recentResolved.length, 1);
  });

  it('supports filtering, severity sorting, and pagination on /api/incidents', async () => {
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Worker Node', environment: 'production' });
    const serviceId = svcRes.body.service.id;

    const specs = [
      { title: 'Minor log format warning', severity: 'sev4', assignee: 'Sam' },
      { title: 'Primary queue stall outage', severity: 'sev1', assignee: 'Priya' },
      { title: 'Slow job dispatch latency', severity: 'sev2', assignee: 'Sam' },
    ];

    for (const item of specs) {
      await request(app)
        .post('/api/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          ...item,
          summary: `${item.title} affecting background processing workers.`,
          serviceId,
        })
        .expect(201);
    }

    const sorted = await request(app)
      .get('/api/incidents?sort=severity&limit=2&page=1')
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(sorted.status, 200);
    assert.equal(sorted.body.incidents.length, 2);
    assert.equal(sorted.body.incidents[0].severity, 'sev1');
    assert.equal(sorted.body.incidents[1].severity, 'sev2');
    assert.equal(sorted.body.pagination.total, 3);
    assert.equal(sorted.body.pagination.totalPages, 2);

    const filtered = await request(app)
      .get(`/api/incidents?sort=severity&serviceId=${serviceId}&search=Minor`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.incidents.length, 1);
    assert.equal(filtered.body.incidents[0].severity, 'sev4');
  });

  it('preserves maintenance with sev4, overrides with sev1, prevents manual operational override, and recalculates both services on reassignment', async () => {
    const svcARes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Analytics Job',
        environment: 'production',
        status: 'maintenance',
        maintenanceNote: 'Re-indexing metrics collection',
      });
    const serviceAId = svcARes.body.service.id;

    const svcBRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Notifications API', environment: 'production' });
    const serviceBId = svcBRes.body.service.id;

    // Opening a sev4 incident must preserve maintenance and its note.
    const sev4Res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Minor metric delay during maintenance',
        summary: 'Dashboard counts lag by a few minutes during index rebuild.',
        serviceId: serviceAId,
        severity: 'sev4',
      });
    assert.equal(sev4Res.status, 201);

    let checkA = await request(app)
      .get(`/api/services/${serviceAId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(checkA.body.service.status, 'maintenance');
    assert.equal(checkA.body.service.maintenanceNote, 'Re-indexing metrics collection');

    // Escalating to sev1 must override maintenance and clear maintenanceNote.
    await request(app)
      .patch(`/api/incidents/${sev4Res.body.incident.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ severity: 'sev1' })
      .expect(200);

    checkA = await request(app)
      .get(`/api/services/${serviceAId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(checkA.body.service.status, 'outage');
    assert.equal(checkA.body.service.maintenanceNote, '');

    // Manual operational override must not stick while an active incident exists.
    const manualPatch = await request(app)
      .patch(`/api/services/${serviceAId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'operational' });
    assert.equal(manualPatch.status, 200);
    assert.equal(manualPatch.body.service.status, 'outage');

    // Reassigning the incident to Service B must restore A to operational and mark B outage.
    await request(app)
      .patch(`/api/incidents/${sev4Res.body.incident.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ serviceId: serviceBId })
      .expect(200);

    const [afterA, afterB] = await Promise.all([
      request(app)
        .get(`/api/services/${serviceAId}`)
        .set('Authorization', `Bearer ${authToken}`),
      request(app)
        .get(`/api/services/${serviceBId}`)
        .set('Authorization', `Bearer ${authToken}`),
    ]);
    assert.equal(afterA.body.service.status, 'operational');
    assert.equal(afterB.body.service.status, 'outage');
  });

  it('clears resolution metadata and flips service back to outage when reopening a resolved sev1 incident', async () => {
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Gateway API', environment: 'production' });
    const serviceId = svcRes.body.service.id;

    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Gateway TLS handshake failures',
        summary: 'TLS negotiation failed across edge proxies after cert rotation.',
        serviceId,
        severity: 'sev1',
        status: 'resolved',
      })
      .expect(201);

    assert.ok(incRes.body.incident.resolvedAt);
    assert.ok(incRes.body.incident.resolutionMinutes >= 1);

    let svcCheck = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(svcCheck.body.service.status, 'operational');

    const reopenRes = await request(app)
      .patch(`/api/incidents/${incRes.body.incident.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'investigating' })
      .expect(200);

    assert.equal(reopenRes.body.incident.status, 'investigating');
    assert.equal(reopenRes.body.incident.resolvedAt, null);
    assert.equal(reopenRes.body.incident.resolutionMinutes, null);
    assert.equal(reopenRes.body.incident.updates.length, 2);

    svcCheck = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(svcCheck.body.service.status, 'outage');
  });

  it('rejects invalid serviceId, malformed JSON, invalid JWT, and unknown routes cleanly', async () => {
    const badSvcId = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Invalid service ID check',
        summary: 'Valid summary string longer than eight characters.',
        serviceId: 'not-a-valid-id',
        severity: 'sev2',
      })
      .expect(400);

    assert.ok(Array.isArray(badSvcId.body.errors));
    assert.equal(badSvcId.body.errors.length, 1);
    assert.equal(badSvcId.body.errors[0].field, 'serviceId');

    const badJson = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .set('Content-Type', 'application/json')
      .send('{ invalid json: here }')
      .expect(400);

    assert.equal(badJson.body.message, 'Malformed JSON in request body.');
    assert.equal(badJson.body.errors, undefined);

    const badJwt = await request(app)
      .get('/api/services')
      .set('Authorization', 'Bearer not.a.valid.jwt')
      .expect(401);

    assert.match(badJwt.body.message, /expired or is invalid/i);

    const missingRoute = await request(app).get('/api/does-not-exist').expect(404);
    assert.match(missingRoute.body.message, /Route not found/i);
  });

  it('appends timeline note without changing status and preserves degraded state for open sev3', async () => {
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Meta Worker', environment: 'production' });
    const serviceId = svcRes.body.service.id;

    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Slow metadata sync jobs',
        summary: 'Sync queue processing is delayed by about five minutes.',
        serviceId,
        severity: 'sev3',
      })
      .expect(201);

    const updateRes = await request(app)
      .post(`/api/incidents/${incRes.body.incident.id}/updates`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'investigating', message: 'Checked worker CPU; investigating DB wait time.' })
      .expect(201);

    assert.equal(updateRes.body.incident.status, 'investigating');
    assert.equal(updateRes.body.incident.updates.length, 2);

    const svcCheck = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${authToken}`);
    assert.equal(svcCheck.body.service.status, 'degraded');
  });
});
