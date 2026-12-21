import { addDays, ERROR_CODES, type PlanView, type QuestionView, type QuizQuestion } from '@study-planner/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { connect } from '../src/db/client.ts';
import { exampleQuestions } from '../src/exampleQuestions.ts';

let app: ReturnType<typeof createApp>;
let agent: ReturnType<typeof request.agent>;
let plan: PlanView;

const language = 'pt';
const today = '2027-01-04';

beforeEach(async () => {
  app = createApp(await connect({}), { now: () => new Date(`${today}T12:00:00Z`) });
  agent = request.agent(app);
  await agent.post('/api/auth/guest').expect(200);
  plan = (await agent.post('/api/plans/example').send({ language, timeZone: 'America/Sao_Paulo' }).expect(201)).body;
});

const ecology = () => plan.topics.find((topic) => topic.name === 'Ecologia')!;
const url = (path: string, topicId = ecology().id) => `/api/plans/${plan.id}/topics/${topicId}/${path}`;
const answersFor = async (wrong: number) => {
  const all: QuestionView[] = (await agent.get(url('questions')).expect(200)).body;
  const asked: QuizQuestion[] = (await agent.get(url('quiz')).expect(200)).body;
  return asked.map(({ id }, i) => {
    const { answer } = all.find((question) => question.id === id)!;
    return { questionId: id, option: i < wrong ? (answer + 1) % 4 : answer };
  });
};

describe('example plan', () => {
  it('starts in motion, with a review due today and a missed day', () => {
    expect(plan.sessions.some((s) => s.status === 'missed')).toBe(true);
    expect(plan.sessions.find((s) => s.status === 'planned')).toMatchObject({
      date: today, kind: 'review', topicId: ecology().id,
    });
    expect(ecology().questionCount).toBe(5);
  });

  it('has complete questions in both languages', () => {
    for (const each of ['en', 'pt'] as const) {
      expect(exampleQuestions(each).map(({ questions }) => questions.length)).toEqual([3, 5]);
    }
  });
});

describe('quizzes', () => {
  it('never sends the answers with the questions', async () => {
    const { body } = await agent.get(url('quiz')).expect(200);
    expect(body).toHaveLength(5);
    for (const question of body) expect(Object.keys(question).sort()).toEqual(['id', 'options', 'prompt']);
  });

  it.each([
    [0, 4, 7],
    [1, 3, 3],
    [2, 2, 1],
    [4, 1, 1],
  ])('with %i wrong, rates the review %i and brings it back in %i day(s)', async (wrong, confidence, days) => {
    const sessionId = plan.sessions.find((s) => s.status === 'planned')!.id;
    const { body } = await agent.post(url('quiz')).send({ sessionId, answers: await answersFor(wrong) }).expect(200);
    expect(body).toMatchObject({ correct: 5 - wrong, confidence });
    const next = (body.plan as PlanView).sessions.find((s) => s.topicId === ecology().id && s.status === 'planned')!;
    // A day off may push it back, never forward.
    expect(next.date >= addDays(today, days)).toBe(true);
    expect(next.date <= addDays(today, days + 1)).toBe(true);
    await agent.post(url('quiz')).send({ sessionId, answers: await answersFor(0) }).expect(409, { error: 'already_settled' });
  });

  it('leaves the plan alone when practicing', async () => {
    const { body } = await agent.post(url('quiz')).send({ answers: await answersFor(0) }).expect(200);
    expect(body.plan).toBeNull();
    const { body: after } = await agent.get(`/api/plans/${plan.id}`);
    expect(after.sessions).toEqual(plan.sessions);
  });

  it('only settles a review of the same topic', async () => {
    const other = plan.sessions.find((s) => s.status === 'planned' && s.topicId !== ecology().id)!;
    await agent.post(url('quiz')).send({ sessionId: other.id, answers: await answersFor(0) }).expect(404);
  });

  it('adds and removes questions', async () => {
    const genetics = plan.topics.find((topic) => topic.name === 'Genética')!.id;
    const question = { prompt: 'DNA?', options: ['Sim', 'Não'], answer: 0 };
    const { body } = await agent.post(url('questions', genetics)).send({ questions: [question] }).expect(201);
    expect(body).toMatchObject([question]);
    await agent.delete(url(`questions/${body[0].id}`, genetics)).expect(204);
    await agent.get(url('questions', genetics)).expect(200, []);
    await agent.post(url('questions', genetics)).send({ questions: [{ ...question, answer: 2 }] }).expect(400);
    await agent.post(url('questions', genetics)).send({ questions: [] }).expect(400, /no_questions/);
  });

  it('limits questions per topic', async () => {
    const questions = Array.from({ length: 50 }, (_, i) => ({ prompt: `${i}?`, options: ['a', 'b'], answer: 0 }));
    for (let i = 0; i < 3; i++) await agent.post(url('questions')).send({ questions }).expect(201);
    await agent.post(url('questions')).send({ questions }).expect(422, { error: 'too_many_questions' });
  });

  it('is private to the owner', async () => {
    const answers = await answersFor(0);
    const other = request.agent(app);
    await other.post('/api/auth/guest').expect(200);
    await other.get(url('questions')).expect(404);
    await other.get(url('quiz')).expect(404);
    await other.post(url('questions')).send({ questions: [{ prompt: 'x', options: ['a', 'b'], answer: 0 }] }).expect(404);
    await other.post(url('quiz')).send({ answers }).expect(404);
    const { body } = await other.get('/api/plans/nope').expect(404);
    expect(ERROR_CODES).toContain(body.error);
  });
});
