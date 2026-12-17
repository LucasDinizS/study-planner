import express, { type ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { completeSessionSchema, createPlanSchema, updatePlanSchema } from '@study-planner/shared';
import type { Db } from './db/client.ts';
import { HttpError } from './errors.ts';
import { createPlanService } from './plans.ts';

const uuid = z.uuid();
const parseId = (value: unknown) => {
  const result = uuid.safeParse(value);
  if (!result.success) throw new HttpError(404, 'Not found');
  return result.data;
};

export function createApp(db: Db, now?: () => Date) {
  const service = createPlanService(db, now);
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => void res.json({ ok: true }));
  app.get('/api/plans', async (_req, res) => void res.json(await service.list()));
  app.post('/api/plans', async (req, res) => {
    res.status(201).json(await service.create(createPlanSchema.parse(req.body)));
  });
  app.get('/api/plans/:id', async (req, res) => void res.json(await service.get(parseId(req.params.id))));
  app.patch('/api/plans/:id', async (req, res) => {
    res.json(await service.update(parseId(req.params.id), updatePlanSchema.parse(req.body)));
  });
  app.delete('/api/plans/:id', async (req, res) => {
    await service.remove(parseId(req.params.id));
    res.status(204).end();
  });
  app.post('/api/plans/:id/sessions/:sessionId/complete', async (req, res) => {
    const input = completeSessionSchema.parse(req.body ?? {});
    res.json(await service.completeSession(parseId(req.params.id), parseId(req.params.sessionId), input));
  });

  app.use((_req, _res) => {
    throw new HttpError(404, 'Not found');
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
      res.status(400).json({ error: 'Invalid request', issues });
    } else if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message });
    } else if (error?.expose && error.status < 500) {
      // Raised by express.json(): malformed or oversized bodies.
      res.status(error.status).json({ error: error.message });
    } else {
      console.error(error);
      res.status(500).json({ error: 'Something went wrong' });
    }
  };
  app.use(onError);
  return app;
}
