import { describe, expect, it } from 'vitest';
import { addDays, buildSchedule, weekdayOf, type SchedulableTopic, type ScheduleInput } from '../src/index.ts';

const today = '2027-01-04'; // Monday
const topic = (id: string, overrides: Partial<SchedulableTopic> = {}): SchedulableTopic => ({
  id, subject: id, difficulty: 2, remainingMinutes: 100, review: null, ...overrides,
});
const schedule = (overrides: Partial<ScheduleInput>) =>
  buildSchedule({ today, examDate: addDays(today, 30), availability: Array(7).fill(120), topics: [], ...overrides });

describe('buildSchedule', () => {
  it('never exceeds availability, uses days off or touches the exam day', () => {
    const availability = [0, 60, 45, 120, 0, 90, 20];
    const examDate = addDays(today, 21);
    const topics = Array.from({ length: 12 }, (_, i) =>
      topic(`t${i}`, { subject: `s${i % 3}`, difficulty: (i % 3) + 1, remainingMinutes: 40 + i * 17 }));
    const result = schedule({ availability, examDate, topics });
    const perDay = Map.groupBy(result, (s) => s.date);
    expect(perDay.size).toBeGreaterThan(0);
    for (const [date, sessions] of perDay) {
      expect(date >= today && date < examDate).toBe(true);
      const total = sessions.reduce((sum, s) => sum + s.minutes, 0);
      expect(total).toBeLessThanOrEqual(availability[weekdayOf(date)]!);
    }
  });

  it('schedules exactly the remaining study time when it fits', () => {
    const result = schedule({ topics: [topic('a', { remainingMinutes: 107 }), topic('b', { remainingMinutes: 230 })] });
    const total = (id: string) =>
      result.filter((s) => s.topicId === id && s.kind === 'study').reduce((sum, s) => sum + s.minutes, 0);
    expect([total('a'), total('b')]).toEqual([107, 230]);
  });

  it('starts with harder topics and alternates subjects', () => {
    const result = schedule({ topics: [topic('easy', { difficulty: 1 }), topic('hard', { difficulty: 3 })] });
    expect(result.slice(0, 2).map((s) => s.topicId)).toEqual(['hard', 'easy']);
  });

  it('alternates subjects across days and uses the whole day', () => {
    const result = schedule({
      availability: Array(7).fill(60),
      topics: [topic('a', { remainingMinutes: 240 }), topic('b', { remainingMinutes: 240 })],
    });
    expect(result.slice(0, 4).map((s) => [s.topicId, s.minutes])).toEqual([['a', 60], ['b', 60], ['a', 60], ['b', 60]]);
  });

  it('never leaves study scraps shorter than 15 minutes', () => {
    for (let remainingMinutes = 15; remainingMinutes <= 300; remainingMinutes++) {
      for (const capacity of [45, 60, 64, 120]) {
        const study = schedule({ availability: Array(7).fill(capacity), topics: [topic('a', { remainingMinutes })] })
          .filter((s) => s.kind === 'study');
        expect(study.reduce((sum, s) => sum + s.minutes, 0)).toBe(remainingMinutes);
        expect(Math.min(...study.map((s) => s.minutes))).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it('still finishes topics when every day is very short', () => {
    const result = schedule({ availability: Array(7).fill(20), topics: [topic('a', { remainingMinutes: 21 })] });
    expect(result.filter((s) => s.kind === 'study').map((s) => s.minutes)).toEqual([20, 1]);
  });

  it('moves work off skipped days without losing any', () => {
    const topics = [topic('a', { remainingMinutes: 300 })];
    const result = schedule({ topics, daysOff: new Set([today, addDays(today, 2)]) });
    expect(result.some((s) => s.date === today || s.date === addDays(today, 2))).toBe(false);
    expect(result.filter((s) => s.kind === 'study').reduce((sum, s) => sum + s.minutes, 0)).toBe(300);
  });

  it('spaces reviews 1, 3, 7 and 14 days apart', () => {
    const result = schedule({ topics: [topic('a', { remainingMinutes: 50 })] });
    expect(result.filter((s) => s.kind === 'review').map((s) => s.date)).toEqual(
      [1, 4, 11, 25].map((days) => addDays(today, days)),
    );
  });

  it('keeps room for new material when many reviews are due', () => {
    const due = Array.from({ length: 10 }, (_, i) =>
      topic(`r${i}`, { remainingMinutes: 0, review: { step: 0, dueOn: today } }));
    const day = schedule({ topics: [...due, topic('new')] }).filter((s) => s.date === today);
    expect(day.filter((s) => s.kind === 'review')).toHaveLength(3);
    expect(day.some((s) => s.topicId === 'new')).toBe(true);
  });

  it('discounts time already used today', () => {
    const result = schedule({ topics: [topic('a')], minutesUsedToday: 120 });
    expect(result[0]!.date).toBe(addDays(today, 1));
  });
});
