import { join } from 'node:path';
import express, { type ErrorRequestHandler, type Response } from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import {
  addQuestionsSchema,
  completeSessionSchema,
  createExampleSchema,
  createPlanSchema,
  isErrorCode,
  submitQuizSchema,
  updatePlanSchema,
} from '@study-planner/shared';
import { createAccountService } from './accounts.ts';
import { authRoutes, currentUser, loadUser, rejectCrossSite, requireUser } from './auth.ts';
import type { Db } from './db/client.ts';
import { HttpError } from './errors.ts';
import { createPlanService } from './plans.ts';
import { createQuizService } from './quizzes.ts';

const uuid = z.uuid();
const parseId = (value: unknown) => {
  const result = uuid.safeParse(value);
  if (!result.success) throw new HttpError(404, 'not_found');
  return result.data;
};

const userId = (res: Response) => currentUser(res)!.id;

interface AppOptions {
  now?: () => Date;
  /** Folder with the built web app, served alongside the API in production. */
  webRoot?: string;
}

export function createApp(db: Db, { now, webRoot }: AppOptions = {}) {
  const service = createPlanService(db, now);
  const quizzes = createQuizService(db, service);
  const accounts = createAccountService(db, now);
  const app = express();
  app.use(helmet());
  // Behind a proxy, set how many hops to trust so rate limits see the real client address.
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 0));
  app.use('/api', rejectCrossSite, express.json());

  app.get('/api/health', (_req, res) => void res.json({ ok: true }));

  app.use('/api', loadUser(accounts));
  app.use('/api/auth', authRoutes(accounts));
  app.use('/api/plans', requireUser);
  app.get('/api/plans', async (_req, res) => void res.json(await service.list(userId(res))));
  app.post('/api/plans', async (req, res) => {
    res.status(201).json(await service.create(userId(res), createPlanSchema.parse(req.body)));
  });
  app.get('/api/plans/:id', async (req, res) => void res.json(await service.get(userId(res), parseId(req.params.id))));
  app.patch('/api/plans/:id', async (req, res) => {
    res.json(await service.update(userId(res), parseId(req.params.id), updatePlanSchema.parse(req.body)));
  });
  app.delete('/api/plans/:id', async (req, res) => {
    await service.remove(userId(res), parseId(req.params.id));
    res.status(204).end();
  });
  app.post('/api/plans/:id/sessions/:sessionId/complete', async (req, res) => {
    const input = completeSessionSchema.parse(req.body ?? {});
    res.json(await service.completeSession(userId(res), parseId(req.params.id), parseId(req.params.sessionId), input));
  });

  app.post('/api/plans/example', async (req, res) => {
    res.status(201).json(await service.createExample(userId(res), createExampleSchema.parse(req.body)));
  });

  const topic = '/api/plans/:id/topics/:topicId';
  const ids = (res: Response, params: Record<string, unknown>) =>
    [userId(res), parseId(params.id), parseId(params.topicId)] as const;
  app.get(`${topic}/questions`, async (req, res) => void res.json(await quizzes.list(...ids(res, req.params))));
  app.post(`${topic}/questions`, async (req, res) => {
    const { questions } = addQuestionsSchema.parse(req.body);
    res.status(201).json(await quizzes.add(...ids(res, req.params), questions));
  });
  app.delete(`${topic}/questions/:questionId`, async (req, res) => {
    await quizzes.remove(...ids(res, req.params), parseId(req.params.questionId));
    res.status(204).end();
  });
  app.get(`${topic}/quiz`, async (req, res) => void res.json(await quizzes.draw(...ids(res, req.params))));
  app.post(`${topic}/quiz`, async (req, res) => {
    res.json(await quizzes.submit(...ids(res, req.params), submitQuizSchema.parse(req.body)));
  });

  if (webRoot) {
    // Built assets have a content hash in their name, so they can be cached forever.
    app.use('/assets', express.static(join(webRoot, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(webRoot));
    app.get(/^\/(?!api\/|assets\/)/, (_req, res) => res.sendFile(join(webRoot, 'index.html')));
  }

  app.use((_req, _res) => {
    throw new HttpError(404, 'not_found');
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
      res.status(400).json({ error: error.issues.map((issue) => issue.message).find(isErrorCode) ?? 'invalid_request', issues });
    } else if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.code });
    } else if (error?.expose && error.status < 500) {
      // Raised by express.json(): malformed or oversized bodies.
      res.status(error.status).json({ error: 'invalid_request' });
    } else {
      console.error(error);
      res.status(500).json({ error: 'unknown' });
    }
  };
  app.use(onError);
  return app;
}
