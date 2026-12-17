import { firstReview, nextReview, type IsoDate, type ReviewState, type SessionKind } from '@study-planner/shared';

export interface CompletedSession {
  date: IsoDate;
  minutes: number;
  kind: SessionKind;
  confidence: number | null;
}

export interface TopicProgress {
  doneMinutes: number;
  remainingMinutes: number;
  /** Null until the topic has been fully studied. */
  review: ReviewState | null;
}

/** Derives where a topic stands by replaying its completed sessions, oldest first. */
export function topicProgress(estimatedMinutes: number, history: CompletedSession[]): TopicProgress {
  let doneMinutes = 0;
  let review: ReviewState | null = null;
  for (const session of history) {
    if (session.kind === 'study') {
      doneMinutes += session.minutes;
      if (doneMinutes >= estimatedMinutes) review = firstReview(session.date);
    } else if (review) {
      review = nextReview(review, session.date, session.confidence ?? 3);
    }
  }
  return { doneMinutes, remainingMinutes: Math.max(0, estimatedMinutes - doneMinutes), review };
}
