import type { IsoDate } from './dates.ts';

export * from './dates.ts';
export * from './reviews.ts';
export * from './scheduler.ts';
export * from './schemas.ts';

export type SessionKind = 'study' | 'review';
export type SessionStatus = 'planned' | 'done' | 'missed';

/** A null email means a guest. */
export interface UserView {
  email: string | null;
}

export interface SessionView {
  id: string;
  topicId: string;
  date: IsoDate;
  minutes: number;
  kind: SessionKind;
  status: SessionStatus;
  confidence: number | null;
}

export interface TopicView {
  id: string;
  subject: string;
  name: string;
  difficulty: number;
  estimatedMinutes: number;
  doneMinutes: number;
  /** Study time that does not fit before the exam. */
  unscheduledMinutes: number;
}

export interface PlanSummary {
  id: string;
  name: string;
  examDate: IsoDate;
  doneMinutes: number;
  totalMinutes: number;
}

export interface PlanView extends PlanSummary {
  today: IsoDate;
  timeZone: string;
  availability: number[];
  topics: TopicView[];
  sessions: SessionView[];
}
