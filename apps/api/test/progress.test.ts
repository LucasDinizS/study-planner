import { addDays } from '@study-planner/shared';
import { describe, expect, it } from 'vitest';
import { topicProgress } from '../src/progress.ts';

const today = '2027-01-04';

describe('topicProgress', () => {
  const study = { date: today, minutes: 60, kind: 'study', confidence: null } as const;
  const review = (date: string, confidence: number) => ({ date, minutes: 20, kind: 'review', confidence }) as const;

  it('has no review until the topic is fully studied', () => {
    expect(topicProgress(100, [study])).toEqual({ doneMinutes: 60, remainingMinutes: 40, review: null });
  });

  it.each([
    [1, 1],
    [2, 1],
    [3, 3],
    [4, 7],
  ])('confidence %i brings the next review in %i day(s)', (confidence, days) => {
    const reviewedOn = addDays(today, 1);
    const { review: next } = topicProgress(60, [study, review(reviewedOn, confidence)]);
    expect(next!.dueOn).toBe(addDays(reviewedOn, days));
  });

  it('starts over when a topic is forgotten', () => {
    const { review: next } = topicProgress(60, [study, review('2027-01-05', 4), review('2027-01-12', 1)]);
    expect(next).toEqual({ step: 0, dueOn: '2027-01-13' });
  });
});
