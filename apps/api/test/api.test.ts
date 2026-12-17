import type { PlanView } from '@study-planner/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { connect } from '../src/db/client.ts';

let app: ReturnType<typeof createApp>;
let agent: ReturnType<typeof request.agent>;
let clock: Date;

const input = {
  name: 'Certification',
  examDate: '2027-02-04',
  timeZone: 'America/Sao_Paulo',
  availability: [60, 60, 60, 60, 60, 60, 60],
  topics: [
    { subject: 'Networking', name: 'Subnets', difficulty: 3, estimatedMinutes: 50 },
    { subject: 'Security', name: 'IAM', difficulty: 2, estimatedMinutes: 100 },
  ],
};

beforeEach(async () => {
  clock = new Date('2027-01-04T12:00:00Z');
  app = createApp(await connect({}), { now: () => clock });
  agent = request.agent(app);
  await agent.post('/api/auth/guest').expect(200);
});

const create = async (overrides = {}): Promise<PlanView> =>
  (await agent.post('/api/plans').send({ ...input, ...overrides }).expect(201)).body;
const complete = (plan: PlanView, sessionId: string, body = {}) =>
  agent.post(`/api/plans/${plan.id}/sessions/${sessionId}/complete`).send(body);

describe('plans API', () => {
  it('creates a plan with a full schedule', async () => {
    const plan = await create();
    expect(plan.today).toBe('2027-01-04');
    expect(plan.sessions[0]).toMatchObject({ date: '2027-01-04', kind: 'study', status: 'planned' });
    expect(plan.topics.every((t) => t.unscheduledMinutes === 0)).toBe(true);
  });

  it('uses the calendar day of the plan time zone', async () => {
    clock = new Date('2027-01-05T01:00:00Z'); // still the 4th in São Paulo
    expect((await create()).today).toBe('2027-01-04');
  });

  it('reports study time that does not fit before the exam', async () => {
    const plan = await create({ examDate: '2027-01-05' });
    expect(plan.topics.reduce((sum, t) => sum + t.unscheduledMinutes, 0)).toBeGreaterThan(0);
  });

  it('marks overdue sessions as missed and reschedules their work', async () => {
    const plan = await create();
    clock = new Date('2027-01-07T12:00:00Z');
    const { body } = await agent.get(`/api/plans/${plan.id}`).expect(200);
    const caughtUp = body as PlanView;
    expect(caughtUp.sessions.some((s) => s.status === 'missed')).toBe(true);
    expect(caughtUp.sessions.filter((s) => s.status === 'planned').every((s) => s.date >= '2027-01-07')).toBe(true);
    expect(caughtUp.topics.every((t) => t.unscheduledMinutes === 0)).toBe(true);
  });

  it('completes a session once', async () => {
    const plan = await create();
    const first = plan.sessions[0]!;
    const { body } = await complete(plan, first.id).expect(200);
    expect(body.topics[0].doneMinutes).toBe(50);
    const { body: list } = await agent.get('/api/plans').expect(200);
    expect(list).toMatchObject([{ id: plan.id, doneMinutes: 50, totalMinutes: 150 }]);
    await complete(plan, first.id).expect(409);
  });

  it('brings a forgotten topic back the next day', async () => {
    let plan = await create();
    const topicId = plan.sessions[0]!.topicId;
    plan = (await complete(plan, plan.sessions[0]!.id)).body;
    clock = new Date('2027-01-05T12:00:00Z');
    plan = (await agent.get(`/api/plans/${plan.id}`)).body;
    const review = plan.sessions.find((s) => s.kind === 'review' && s.status === 'planned')!;
    await complete(plan, review.id).expect(422);
    plan = (await complete(plan, review.id, { confidence: 1 }).expect(200)).body;
    const next = plan.sessions.find((s) => s.topicId === topicId && s.status === 'planned')!;
    expect(next).toMatchObject({ kind: 'review', date: '2027-01-06' });
  });

  it('replans when availability changes', async () => {
    const plan = await create();
    const { body } = await agent
      .patch(`/api/plans/${plan.id}`)
      .send({ availability: [0, 0, 0, 0, 0, 0, 120] })
      .expect(200);
    expect((body as PlanView).sessions[0]!.date).toBe('2027-01-09'); // Saturday
  });

  it('rejects invalid input', async () => {
    await agent.post('/api/plans').send({ ...input, topics: [] }).expect(400);
    await agent.post('/api/plans').send({ ...input, examDate: '2027-01-04' }).expect(422);
    await agent.post('/api/plans').type('json').send('{oops').expect(400);
    await agent.get('/api/plans/not-a-uuid').expect(404);
  });

  it('deletes a plan', async () => {
    const plan = await create();
    await agent.delete(`/api/plans/${plan.id}`).expect(204);
    await agent.get(`/api/plans/${plan.id}`).expect(404);
  });
});
