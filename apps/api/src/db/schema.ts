import { sql } from 'drizzle-orm';
import { check, date, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const sessionKind = pgEnum('session_kind', ['study', 'review']);
export const sessionStatus = pgEnum('session_status', ['planned', 'done', 'missed']);

/** Guests have neither email nor password until they register. */
export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey().defaultRandom(),
    email: text().unique(),
    passwordHash: text('password_hash'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('users_credentials', sql`(${t.email} is null) = (${t.passwordHash} is null)`)],
);

export const authSessions = pgTable(
  'auth_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index().on(t.userId)],
);

export const plans = pgTable('plans', {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  examDate: date('exam_date').notNull(),
  timeZone: text('time_zone').notNull(),
  availability: jsonb().$type<number[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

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

export const questions = pgTable(
  'questions',
  {
    id: uuid().primaryKey().defaultRandom(),
    topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
    prompt: text().notNull(),
    options: jsonb().$type<string[]>().notNull(),
    /** Index into options. */
    answer: integer().notNull(),
    why: text(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.topicId)],
);
