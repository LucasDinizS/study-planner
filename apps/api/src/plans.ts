import { and, asc, desc, eq, lt, sql } from 'drizzle-orm';
import {
  buildSchedule,
  daysBetween,
  todayIn,
  type CompleteSessionInput,
  type CreatePlanInput,
  type IsoDate,
  type PlanSummary,
  type PlanView,
  type UpdatePlanInput,
} from '@study-planner/shared';
import type { Db } from './db/client.ts';
import { plans, sessions, topics } from './db/schema.ts';
import { HttpError } from './errors.ts';
import { topicProgress } from './progress.ts';

const MAX_HORIZON_DAYS = 730;
const MAX_PLANS = 50;

type Plan = typeof plans.$inferSelect;

export function createPlanService(db: Db, now: () => Date = () => new Date()) {
  const assertExamDate = (examDate: IsoDate, today: IsoDate) => {
    const days = daysBetween(today, examDate);
    if (days < 1) throw new HttpError(422, 'The exam date must be in the future');
    if (days > MAX_HORIZON_DAYS) throw new HttpError(422, 'The exam date must be within two years');
  };

  /**
   * Locks the plan so concurrent requests cannot interleave their replans.
   * Someone else's plan looks the same as a missing one.
   */
  async function lockPlan(tx: Db, userId: string, id: string): Promise<Plan> {
    const [plan] = await tx.select().from(plans).where(and(eq(plans.id, id), eq(plans.userId, userId))).for('update');
    if (!plan) throw new HttpError(404, 'Plan not found');
    return plan;
  }

  const loadTopics = (tx: Db, planId: string) =>
    tx.select().from(topics).where(eq(topics.planId, planId)).orderBy(asc(topics.position));

  const loadDone = (tx: Db, planId: string) =>
    tx
      .select()
      .from(sessions)
      .where(and(eq(sessions.planId, planId), eq(sessions.status, 'done')))
      .orderBy(asc(sessions.completedAt));

  /** Marks overdue sessions as missed, then rebuilds everything still ahead. */
  async function replan(tx: Db, plan: Plan): Promise<void> {
    const today = todayIn(plan.timeZone, now());
    const planned = and(eq(sessions.planId, plan.id), eq(sessions.status, 'planned'));
    await tx.update(sessions).set({ status: 'missed' }).where(and(planned, lt(sessions.date, today)));
    await tx.delete(sessions).where(planned);

    const topicRows = await loadTopics(tx, plan.id);
    const done = await loadDone(tx, plan.id);
    const doneToday = done.filter((session) => session.date === today);
    const lastTopicId = done.at(-1)?.topicId;

    const schedule = buildSchedule({
      today,
      examDate: plan.examDate,
      availability: plan.availability,
      topics: topicRows.map((topic) => ({
        ...topic,
        ...topicProgress(topic.estimatedMinutes, done.filter((session) => session.topicId === topic.id)),
      })),
      minutesUsedToday: doneToday.reduce((total, session) => total + session.minutes, 0),
      lastSubject: topicRows.find((topic) => topic.id === lastTopicId)?.subject ?? null,
    });

    const rows = schedule.map((session, position) => ({ ...session, position, planId: plan.id }));
    // Postgres allows 65,535 parameters per statement, so insert in chunks.
    for (let i = 0; i < rows.length; i += 1000) {
      await tx.insert(sessions).values(rows.slice(i, i + 1000));
    }
  }

  async function view(tx: Db, plan: Plan): Promise<PlanView> {
    const topicRows = await loadTopics(tx, plan.id);
    const sessionRows = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.planId, plan.id))
      .orderBy(asc(sessions.date), asc(sessions.position));
    const studyMinutes = (topicId: string, status: 'done' | 'planned') =>
      sessionRows
        .filter((s) => s.topicId === topicId && s.kind === 'study' && s.status === status)
        .reduce((total, s) => total + s.minutes, 0);

    const topicViews = topicRows.map(({ id, subject, name, difficulty, estimatedMinutes }) => {
      const doneMinutes = studyMinutes(id, 'done');
      const unscheduledMinutes = Math.max(0, estimatedMinutes - doneMinutes - studyMinutes(id, 'planned'));
      return { id, subject, name, difficulty, estimatedMinutes, doneMinutes, unscheduledMinutes };
    });

    return {
      id: plan.id,
      name: plan.name,
      examDate: plan.examDate,
      timeZone: plan.timeZone,
      availability: plan.availability,
      today: todayIn(plan.timeZone, now()),
      doneMinutes: topicViews.reduce((total, topic) => total + topic.doneMinutes, 0),
      totalMinutes: topicViews.reduce((total, topic) => total + topic.estimatedMinutes, 0),
      topics: topicViews,
      sessions: sessionRows.map(({ id, topicId, date, minutes, kind, status, confidence }) => ({
        id, topicId, date, minutes, kind, status, confidence,
      })),
    };
  }

  return {
    list: (userId: string): Promise<PlanSummary[]> =>
      db
        .select({
          id: plans.id,
          name: plans.name,
          examDate: plans.examDate,
          doneMinutes: sql<number>`(select coalesce(sum(s.minutes), 0)::int from sessions s
            where s.plan_id = plans.id and s.kind = 'study' and s.status = 'done')`,
          totalMinutes: sql<number>`(select coalesce(sum(t.estimated_minutes), 0)::int from topics t
            where t.plan_id = plans.id)`,
        })
        .from(plans)
        .where(eq(plans.userId, userId))
        .orderBy(desc(plans.createdAt)),

    create: (userId: string, { topics: topicInputs, ...input }: CreatePlanInput): Promise<PlanView> =>
      db.transaction(async (tx) => {
        assertExamDate(input.examDate, todayIn(input.timeZone, now()));
        if ((await tx.$count(plans, eq(plans.userId, userId))) >= MAX_PLANS) {
          throw new HttpError(422, `You can have up to ${MAX_PLANS} plans. Delete one to add another.`);
        }
        const [plan] = await tx.insert(plans).values({ ...input, userId }).returning();
        await tx.insert(topics).values(topicInputs.map((topic, position) => ({ ...topic, position, planId: plan!.id })));
        await replan(tx, plan!);
        return view(tx, plan!);
      }),

    /** Reading a plan also catches up on days that went by since it was last opened. */
    get: (userId: string, id: string): Promise<PlanView> =>
      db.transaction(async (tx) => {
        const plan = await lockPlan(tx, userId, id);
        const [overdue] = await tx
          .select({ id: sessions.id })
          .from(sessions)
          .where(
            and(
              eq(sessions.planId, id),
              eq(sessions.status, 'planned'),
              lt(sessions.date, todayIn(plan.timeZone, now())),
            ),
          )
          .limit(1);
        if (overdue) await replan(tx, plan);
        return view(tx, plan);
      }),

    update: (userId: string, id: string, input: UpdatePlanInput): Promise<PlanView> =>
      db.transaction(async (tx) => {
        const current = await lockPlan(tx, userId, id);
        if (input.examDate) assertExamDate(input.examDate, todayIn(current.timeZone, now()));
        const plan = { ...current, ...input };
        const { name, examDate, availability } = plan;
        await tx.update(plans).set({ name, examDate, availability }).where(eq(plans.id, id));
        await replan(tx, plan);
        return view(tx, plan);
      }),

    remove: async (userId: string, id: string): Promise<void> => {
      const deleted = await db.delete(plans).where(and(eq(plans.id, id), eq(plans.userId, userId))).returning({ id: plans.id });
      if (deleted.length === 0) throw new HttpError(404, 'Plan not found');
    },

    completeSession: (userId: string, planId: string, sessionId: string, input: CompleteSessionInput): Promise<PlanView> =>
      db.transaction(async (tx) => {
        const plan = await lockPlan(tx, userId, planId);
        const [session] = await tx
          .select()
          .from(sessions)
          .where(and(eq(sessions.id, sessionId), eq(sessions.planId, planId)));
        // Replanning replaces planned rows, so a stale tab may hold an id that is gone.
        if (!session) throw new HttpError(404, 'This session is no longer in the plan');
        if (session.status !== 'planned') throw new HttpError(409, `This session is already ${session.status}`);
        if (session.kind === 'review' && !input.confidence) {
          throw new HttpError(422, 'Reviews need a confidence from 1 to 4');
        }
        await tx
          .update(sessions)
          .set({
            status: 'done',
            date: todayIn(plan.timeZone, now()),
            completedAt: now(),
            confidence: session.kind === 'review' ? input.confidence : null,
          })
          .where(eq(sessions.id, sessionId));
        await replan(tx, plan);
        return view(tx, plan);
      }),
  };
}
