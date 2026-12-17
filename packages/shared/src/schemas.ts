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
  .max(720, 'A day can have at most 12 hours')
  .refine((m) => m === 0 || m >= 20, 'Use 0 for a day off, or at least 20 minutes');

const name = z.string().trim().min(1, 'Required').max(120);

/** Minutes available per weekday, starting on Sunday. */
export const availabilitySchema = z
  .array(dayMinutes)
  .length(7)
  .refine((days) => days.some((m) => m > 0), 'Choose at least one study day');

export const topicInputSchema = z.object({
  subject: name,
  name,
  difficulty: z.int().min(1).max(3),
  estimatedMinutes: z.int().min(15).max(6000),
});

export const createPlanSchema = z.object({
  name,
  examDate: z.iso.date(),
  timeZone: z.string().refine(isTimeZone, 'Unknown time zone'),
  availability: availabilitySchema,
  topics: z.array(topicInputSchema).min(1, 'Add at least one topic').max(200),
});

export const updatePlanSchema = createPlanSchema
  .pick({ name: true, examDate: true, availability: true })
  .partial();

/** 1 forgot · 2 hard · 3 good · 4 easy */
export const confidenceSchema = z.int().min(1).max(4);

export const completeSessionSchema = z.object({ confidence: confidenceSchema.optional() });

export type TopicInput = z.infer<typeof topicInputSchema>;
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type CompleteSessionInput = z.infer<typeof completeSessionSchema>;

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email').max(254));

export const registerSchema = z.object({
  email,
  password: z.string().min(10, 'Use at least 10 characters').max(200),
});

export const loginSchema = z.object({ email, password: z.string().min(1, 'Required').max(200) });

export type Credentials = z.infer<typeof loginSchema>;
