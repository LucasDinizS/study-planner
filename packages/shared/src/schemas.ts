import { z } from 'zod';

const isTimeZone = (value: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const dayMinutes = z
  .int()
  .max(720, 'invalid_study_time')
  .refine((m) => m === 0 || m >= 20, 'invalid_study_time');

const name = z.string().trim().min(1).max(120);

/** Minutes available per weekday, starting on Sunday. */
export const availabilitySchema = z
  .array(dayMinutes)
  .length(7)
  .refine((days) => days.some((m) => m > 0), 'no_study_day');

export const topicInputSchema = z.object({
  subject: name,
  name,
  difficulty: z.int().min(1).max(3),
  estimatedMinutes: z.int().min(15).max(6000),
});

export const createPlanSchema = z.object({
  name,
  examDate: z.iso.date(),
  timeZone: z.string().refine(isTimeZone),
  availability: availabilitySchema,
  topics: z.array(topicInputSchema).min(1, 'no_topics').max(200),
});

export const updatePlanSchema = createPlanSchema
  .pick({ name: true, examDate: true, availability: true })
  .partial();

/** 1 forgot · 2 hard · 3 good · 4 easy */
export const confidenceSchema = z.int().min(1).max(4);

export const completeSessionSchema = z.object({ confidence: confidenceSchema.optional() });

export const languageSchema = z.enum(['en', 'pt']);

export const createExampleSchema = z.object({
  language: languageSchema,
  timeZone: z.string().refine(isTimeZone),
});

export const questionInputSchema = z
  .object({
    prompt: z.string().trim().min(1).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(5),
    answer: z.int().min(0),
    why: z.string().trim().min(1).max(1000).optional(),
  })
  .refine(({ options, answer }) => answer < options.length);

export const addQuestionsSchema = z.object({ questions: z.array(questionInputSchema).min(1, 'no_questions').max(50) });

export const submitQuizSchema = z.object({
  /** The planned review this quiz settles. Without it, the quiz is only practice. */
  sessionId: z.uuid().optional(),
  answers: z
    .array(z.object({ questionId: z.uuid(), option: z.int().min(0).max(4) }))
    .min(1)
    .max(20)
    .refine((answers) => new Set(answers.map((a) => a.questionId)).size === answers.length),
});

export type Language = z.infer<typeof languageSchema>;
export type CreateExampleInput = z.infer<typeof createExampleSchema>;
export type QuestionInput = z.infer<typeof questionInputSchema>;
export type SubmitQuizInput = z.infer<typeof submitQuizSchema>;
export type TopicInput = z.infer<typeof topicInputSchema>;
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type CompleteSessionInput = z.infer<typeof completeSessionSchema>;

const email = z.string().trim().toLowerCase().pipe(z.email('invalid_email').max(254));

export const registerSchema = z.object({
  email,
  password: z.string().min(10, 'weak_password').max(200),
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(200) });

export type Credentials = z.infer<typeof loginSchema>;
