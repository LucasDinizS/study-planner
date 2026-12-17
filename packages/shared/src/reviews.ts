import { addDays, type IsoDate } from './dates.ts';

/** Days until the next review. Each successful review moves one step forward. */
const INTERVALS = [1, 3, 7, 14, 30] as const;

export interface ReviewState {
  step: number;
  dueOn: IsoDate;
}

const stateAt = (step: number, from: IsoDate): ReviewState => {
  const clamped = Math.min(step, INTERVALS.length - 1);
  return { step: clamped, dueOn: addDays(from, INTERVALS[clamped]!) };
};

export const firstReview = (studiedOn: IsoDate): ReviewState => stateAt(0, studiedOn);

/** 1 forgot: start over · 2 hard: same interval · 3 good: next · 4 easy: skip one. */
export function nextReview(current: ReviewState, reviewedOn: IsoDate, confidence: number): ReviewState {
  const step = confidence === 1 ? 0 : current.step + (confidence - 2);
  return stateAt(step, reviewedOn);
}
