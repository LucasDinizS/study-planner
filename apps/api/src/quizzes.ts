import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import {
  confidenceFromScore,
  QUIZ_LENGTH,
  type QuestionInput,
  type QuestionView,
  type QuizQuestion,
  type QuizResult,
  type SubmitQuizInput,
} from '@study-planner/shared';
import type { Db } from './db/client.ts';
import { plans, questions, topics } from './db/schema.ts';
import { HttpError } from './errors.ts';
import type { PlanService } from './plans.ts';

const MAX_QUESTIONS = 200;

const { id, prompt, options, answer, why } = questions;

export function createQuizService(db: Db, planService: PlanService) {
  async function assertOwned(tx: Db, userId: string, planId: string, topicId: string) {
    const [topic] = await tx
      .select({ id: topics.id })
      .from(topics)
      .innerJoin(plans, eq(plans.id, topics.planId))
      .where(and(eq(topics.id, topicId), eq(plans.id, planId), eq(plans.userId, userId)));
    if (!topic) throw new HttpError(404, 'not_found');
  }

  const listAll = (tx: Db, topicId: string): Promise<QuestionView[]> =>
    tx
      .select({ id, prompt, options, answer, why })
      .from(questions)
      .where(eq(questions.topicId, topicId))
      .orderBy(asc(questions.createdAt), asc(id));

  return {
    async list(userId: string, planId: string, topicId: string): Promise<QuestionView[]> {
      await assertOwned(db, userId, planId, topicId);
      return listAll(db, topicId);
    },

    add: (userId: string, planId: string, topicId: string, items: QuestionInput[]): Promise<QuestionView[]> =>
      db.transaction(async (tx) => {
        await assertOwned(tx, userId, planId, topicId);
        if ((await tx.$count(questions, eq(questions.topicId, topicId))) + items.length > MAX_QUESTIONS) {
          throw new HttpError(422, 'too_many_questions');
        }
        await tx.insert(questions).values(items.map((item) => ({ ...item, topicId })));
        return listAll(tx, topicId);
      }),

    async remove(userId: string, planId: string, topicId: string, questionId: string): Promise<void> {
      await assertOwned(db, userId, planId, topicId);
      await db.delete(questions).where(and(eq(id, questionId), eq(questions.topicId, topicId)));
    },

    /** A few random questions, without their answers. */
    async draw(userId: string, planId: string, topicId: string): Promise<QuizQuestion[]> {
      await assertOwned(db, userId, planId, topicId);
      return db
        .select({ id, prompt, options })
        .from(questions)
        .where(eq(questions.topicId, topicId))
        .orderBy(sql`random()`)
        .limit(QUIZ_LENGTH);
    },

    submit: (userId: string, planId: string, topicId: string, input: SubmitQuizInput): Promise<QuizResult> =>
      db.transaction(async (tx) => {
        await assertOwned(tx, userId, planId, topicId);
        const asked = input.answers.map((given) => given.questionId);
        const found = await tx
          .select({ id, answer, why })
          .from(questions)
          .where(and(eq(questions.topicId, topicId), inArray(id, asked)));
        if (found.length !== asked.length) throw new HttpError(404, 'not_found');
        const byId = new Map(found.map((question) => [question.id, question]));
        const answers = asked.map((questionId) => byId.get(questionId)!);
        const correct = input.answers.filter((given, i) => given.option === answers[i]!.answer).length;
        const confidence = confidenceFromScore(correct, answers.length);
        const plan = input.sessionId
          ? await planService.settle(tx, userId, planId, input.sessionId, confidence, topicId)
          : null;
        return { correct, confidence, answers, plan };
      }),
  };
}
