import { sql } from 'drizzle-orm';
import { check, date, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const sessionKind = pgEnum('session_kind', ['study', 'review']);
export const sessionStatus = pgEnum('session_status', ['planned', 'done', 'missed']);

export const plans = pgTable('plans', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  examDate: date('exam_date').notNull(),
  timeZone: text('time_zone').notNull(),
  availability: jsonb().$type<number[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const topics = pgTable(
  'topics',
  {
    id: uuid().primaryKey().defaultRandom(),
    planId: uuid('plan_id').notNull().references(() => plans.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    subject: text().notNull(),
    name: text().notNull(),
    difficulty: integer().notNull(),
    estimatedMinutes: integer('estimated_minutes').notNull(),
  },
  (t) => [index().on(t.planId), check('topics_difficulty', sql`${t.difficulty} between 1 and 3`)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    planId: uuid('plan_id').notNull().references(() => plans.id, { onDelete: 'cascade' }),
    topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
    date: date().notNull(),
    position: integer().notNull(),
    minutes: integer().notNull(),
    kind: sessionKind().notNull(),
    status: sessionStatus().notNull().default('planned'),
    confidence: integer(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index().on(t.planId, t.date), check('sessions_confidence', sql`${t.confidence} between 1 and 4`)],
);
