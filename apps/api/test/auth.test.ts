import type { PlanView } from '@study-planner/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createAccountService } from '../src/accounts.ts';
import { createApp } from '../src/app.ts';
import { connect, type Db } from '../src/db/client.ts';
import { plans, users } from '../src/db/schema.ts';

let db: Db;
let app: ReturnType<typeof createApp>;
let clock: Date;

const credentials = { email: 'ana@example.com', password: 'correct horse battery' };
const planInput = {
  name: 'Exam',
  examDate: '2027-02-04',
  timeZone: 'America/Sao_Paulo',
  availability: Array(7).fill(60),
  topics: [{ subject: 'S', name: 'T', difficulty: 1, estimatedMinutes: 60 }],
};

type Agent = ReturnType<typeof request.agent>;
const guest = async () => {
  const agent = request.agent(app);
  await agent.post('/api/auth/guest').expect(200, { email: null });
  return agent;
};
const registered = async (email = credentials.email) => {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ ...credentials, email }).expect(200);
  return agent;
};
const createPlan = async (agent: Agent): Promise<PlanView> =>
  (await agent.post('/api/plans').send(planInput).expect(201)).body;
const listIds = async (agent: Agent) => (await agent.get('/api/plans').expect(200)).body.map((p: PlanView) => p.id);

beforeEach(async () => {
  clock = new Date('2027-01-04T12:00:00Z');
  db = await connect({});
  app = createApp(db, { now: () => clock });
});

describe('authentication', () => {
  it('requires a user for plans', async () => {
    await request(app).get('/api/plans').expect(401);
    await request(app).post('/api/plans').send(planInput).expect(401);
    await request(app).get('/api/auth/me').expect(200, 'null');
  });

  it('registers, signs out and signs in, ignoring email case', async () => {
    const agent = await registered();
    await agent.get('/api/auth/me').expect(200, { email: credentials.email });
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/plans').expect(401);
    await agent.post('/api/auth/login').send({ ...credentials, email: ' ANA@Example.com' }).expect(200);
    await agent.get('/api/plans').expect(200);
  });

  it('sets a cookie that scripts cannot read, and ends the session on the server', async () => {
    const { headers } = await request(app).post('/api/auth/guest');
    const cookie = headers['set-cookie']![0]!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    await request(app).get('/api/plans').set('Cookie', cookie).expect(200);
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app).get('/api/plans').set('Cookie', cookie).expect(401);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await registered();
    const wrong = await request(app).post('/api/auth/login').send({ ...credentials, password: 'nope' }).expect(401);
    const unknown = await request(app).post('/api/auth/login').send({ ...credentials, email: 'x@example.com' }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('rejects taken emails and weak passwords', async () => {
    await registered();
    await request(app).post('/api/auth/register').send(credentials).expect(409);
    await request(app).post('/api/auth/register').send({ email: 'b@example.com', password: 'short' }).expect(400);
  });

  it('creates one account when two sign-ups race', async () => {
    const send = () => request(app).post('/api/auth/register').send(credentials);
    const statuses = (await Promise.all([send(), send()])).map((response) => response.status);
    expect(statuses.sort()).toEqual([200, 409]);
  });

  it('limits password guessing', async () => {
    const guess = () => request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'guess' });
    for (let i = 0; i < 10; i++) await guess().expect(401);
    await guess().expect(429);
    // Each wrong guess runs a deliberately slow password hash.
  }, 30_000);

  it('refuses cross-site writes', async () => {
    const agent = await guest();
    await agent.post('/api/plans').set('Sec-Fetch-Site', 'cross-site').send(planInput).expect(403);
    await agent.post('/api/plans').set('Sec-Fetch-Site', 'same-origin').send(planInput).expect(201);
  });

  it('expires idle sessions and extends active ones', async () => {
    const active = await guest();
    const idle = await guest();
    const advance = (days: number) => { clock = new Date(clock.getTime() + days * 86_400_000); };
    advance(20);
    const { headers } = await active.get('/api/plans').expect(200);
    expect(headers['set-cookie']).toBeDefined();
    advance(20);
    const service = createAccountService(db, () => clock);
    await service.cleanUp();
    expect(await db.$count(users)).toBe(1);
    await idle.get('/api/auth/me').expect(200, 'null');
  });
});

describe('plan ownership', () => {
  it('hides plans from everyone else', async () => {
    const owner = await registered();
    const other = await registered('other@example.com');
    const plan = await createPlan(owner);
    expect(await listIds(other)).toEqual([]);
    await other.get(`/api/plans/${plan.id}`).expect(404);
    await other.patch(`/api/plans/${plan.id}`).send({ name: 'Mine' }).expect(404);
    await other.post(`/api/plans/${plan.id}/sessions/${plan.sessions[0]!.id}/complete`).send({}).expect(404);
    await other.delete(`/api/plans/${plan.id}`).expect(404);
    expect(await listIds(owner)).toEqual([plan.id]);
  });

  it('keeps a guest plan after registering', async () => {
    const agent = await guest();
    const plan = await createPlan(agent);
    await agent.post('/api/auth/register').send(credentials).expect(200);
    expect(await listIds(agent)).toEqual([plan.id]);
  });

  it('moves guest plans into an existing account', async () => {
    const account = await registered();
    const existing = await createPlan(account);
    const agent = await guest();
    const plan = await createPlan(agent);
    await agent.post('/api/auth/login').send(credentials).expect(200);
    expect((await listIds(agent)).sort()).toEqual([existing.id, plan.id].sort());
    expect(await db.$count(users)).toBe(1);
    expect(await db.$count(plans)).toBe(2);
  });
});
