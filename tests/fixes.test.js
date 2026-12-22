const request = require('supertest');
const app = require('../src/app');
const ServiceRequest = require('../src/models/ServiceRequest');
const { canTransition } = require('../src/utils/workflow');
const { connectTestDb, clearDb, disconnectTestDb, createUser, tokenFor } = require('./helpers');

beforeAll(connectTestDb);
beforeEach(clearDb);
afterAll(disconnectTestDb);

async function setup() {
  const admin = await createUser({ email: 'admin@test.edu', role: 'admin' });
  const ali = await createUser({ email: 'ali@test.edu' });
  const sara = await createUser({ email: 'sara@test.edu' });
  const req = await ServiceRequest.create({
    createdBy: ali._id,
    category: 'IT Support',
    description: 'Wi-Fi is down in Block C',
  });
  return { admin: tokenFor(admin), ali: tokenFor(ali), sara: tokenFor(sara), id: String(req._id) };
}

const auth = (t) => ({ Authorization: `Bearer ${t}` });

describe('fixes', () => {
  test('students cannot use admin-only routes', async () => {
    const t = await setup();
    const stats = await request(app).get('/api/requests/stats/unresolved-by-category').set(auth(t.ali));
    expect(stats.status).toBe(403);
    const status = await request(app).patch(`/api/requests/${t.id}/status`).set(auth(t.ali)).send({ status: 'Assigned' });
    expect(status.status).toBe(403);
  });

  test('a student cannot view another student\'s request', async () => {
    const t = await setup();
    expect((await request(app).get(`/api/requests/${t.id}`).set(auth(t.sara))).status).toBe(403);
    expect((await request(app).get(`/api/requests/${t.id}`).set(auth(t.ali))).status).toBe(200);
    expect((await request(app).get(`/api/requests/${t.id}`).set(auth(t.admin))).status).toBe(200);
  });

  test('status moves forward exactly one step', async () => {
    expect(canTransition('Submitted', 'Assigned')).toBe(true);
    expect(canTransition('Submitted', 'Resolved')).toBe(false);
    expect(canTransition('Resolved', 'Assigned')).toBe(false);
    expect(canTransition('Assigned', 'Assigned')).toBe(false);
    const t = await setup();
    const res = await request(app).patch(`/api/requests/${t.id}/status`).set(auth(t.admin)).send({ status: 'Closed' });
    expect(res.status).toBe(400);
  });

  test('stats count only open requests', async () => {
    const t = await setup();
    const owner = (await ServiceRequest.findById(t.id)).createdBy;
    await ServiceRequest.create([
      { createdBy: owner, category: 'IT Support', description: 'Closed one here', status: 'Closed' },
      { createdBy: owner, category: 'IT Support', description: 'Resolved one here', status: 'Resolved' },
      { createdBy: owner, category: 'Library', description: 'Open library one', status: 'In Progress' },
    ]);
    const res = await request(app).get('/api/requests/stats/unresolved-by-category').set(auth(t.admin));
    expect(res.body).toEqual({ data: [{ category: 'IT Support', count: 1 }, { category: 'Library', count: 1 }] });
  });

  test('user responses never include the password', async () => {
    const reg = await request(app).post('/api/auth/register').send({ name: 'New', email: 'new@test.edu', password: 'secret123' });
    expect(reg.body.user.password).toBeUndefined();
    const login = await request(app).post('/api/auth/login').send({ email: 'new@test.edu', password: 'secret123' });
    expect(login.body.user.password).toBeUndefined();
    const me = await request(app).get('/api/auth/me').set(auth(login.body.token));
    expect(me.body.user.password).toBeUndefined();
  });

  test('invalid ids give 400 without a stack trace', async () => {
    const t = await setup();
    const res = await request(app).get('/api/requests/not-an-id').set(auth(t.admin));
    expect(res.status).toBe(400);
    expect(res.body.stack).toBeUndefined();
  });
});
