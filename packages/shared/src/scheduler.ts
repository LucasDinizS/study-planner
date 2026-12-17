import { addDays, weekdayOf, type IsoDate } from './dates.ts';
import type { SessionKind } from './index.ts';
import { firstReview, nextReview, type ReviewState } from './reviews.ts';

export const REVIEW_MINUTES = 20;
export const STUDY_BLOCK_MINUTES = 50;
export const MIN_BLOCK_MINUTES = 15;

export interface SchedulableTopic {
  id: string;
  subject: string;
  difficulty: number;
  remainingMinutes: number;
  review: ReviewState | null;
}

export interface ScheduleInput {
  today: IsoDate;
  examDate: IsoDate;
  /** Minutes per weekday, starting on Sunday. */
  availability: number[];
  /** In syllabus order, which breaks ties. */
  topics: SchedulableTopic[];
  /** Dates with no study at all, whatever the weekday allows. */
  daysOff?: ReadonlySet<IsoDate>;
  minutesUsedToday?: number;
  /** Subject of the latest completed session, so the next one can differ. */
  lastSubject?: string | null;
}

export interface ScheduledSession {
  topicId: string;
  date: IsoDate;
  minutes: number;
  kind: SessionKind;
}

/**
 * A standard block, stretched or trimmed so it leaves no scrap too short to use.
 * Returns 0 when no such block fits.
 */
function blockLength(remaining: number, capacity: number): number {
  const longest = Math.min(remaining, capacity);
  if (longest >= STUDY_BLOCK_MINUTES + MIN_BLOCK_MINUTES) return STUDY_BLOCK_MINUTES;
  const leftInTopic = remaining - longest;
  if (leftInTopic === 0) return longest;
  const minutes = longest - Math.max(0, MIN_BLOCK_MINUTES - leftInTopic);
  return minutes >= MIN_BLOCK_MINUTES ? minutes : 0;
}

/**
 * Greedy day-by-day scheduler. Pure and deterministic: same input, same plan.
 *
 * 1. Due reviews go first, most overdue first. While there is still new material,
 *    they may take at most half the day, so reviews never starve the syllabus.
 * 2. The rest of the day gets study blocks: harder topics first (leaving them more
 *    time for reviews), alternating subjects whenever possible, also across days.
 * 3. Future reviews are forecast assuming "good" recall. Real answers trigger a replan.
 *
 * The exam day itself is left free.
 */
export function buildSchedule(input: ScheduleInput): ScheduledSession[] {
  const topics = input.topics.map((topic) => ({ ...topic }));
  const sessions: ScheduledSession[] = [];
  let lastSubject = input.lastSubject ?? null;

  for (let date = input.today; date < input.examDate; date = addDays(date, 1)) {
    if (input.daysOff?.has(date)) continue;
    const isToday = date === input.today;
    let capacity = (input.availability[weekdayOf(date)] ?? 0) - (isToday ? (input.minutesUsedToday ?? 0) : 0);

    const hasNewMaterial = topics.some((topic) => topic.remainingMinutes > 0);
    let reviewBudget = hasNewMaterial ? Math.max(REVIEW_MINUTES, Math.floor(capacity / 2)) : capacity;

    const due = topics
      .filter((topic) => topic.remainingMinutes === 0 && topic.review && topic.review.dueOn <= date)
      .sort((a, b) => a.review!.dueOn.localeCompare(b.review!.dueOn) || b.difficulty - a.difficulty);

    for (const topic of due) {
      if (Math.min(capacity, reviewBudget) < REVIEW_MINUTES) break;
      sessions.push({ topicId: topic.id, date, minutes: REVIEW_MINUTES, kind: 'review' });
      capacity -= REVIEW_MINUTES;
      reviewBudget -= REVIEW_MINUTES;
      topic.review = nextReview(topic.review!, date, 3);
      lastSubject = topic.subject;
    }

    while (capacity > 0) {
      let candidates = topics.filter((topic) => blockLength(topic.remainingMinutes, capacity) > 0);
      // Very short days may only fit scraps. Use them rather than never finishing the topic.
      if (candidates.length === 0 && sessions.at(-1)?.date !== date && capacity >= MIN_BLOCK_MINUTES) {
        candidates = topics.filter((topic) => topic.remainingMinutes > 0);
      }
      const [topic] = candidates.sort(
        (a, b) =>
          Number(a.subject === lastSubject) - Number(b.subject === lastSubject) || b.difficulty - a.difficulty,
      );
      if (!topic) break;

      const minutes =
        blockLength(topic.remainingMinutes, capacity) || Math.min(topic.remainingMinutes, capacity);
      sessions.push({ topicId: topic.id, date, minutes, kind: 'study' });
      topic.remainingMinutes -= minutes;
      capacity -= minutes;
      lastSubject = topic.subject;
      if (topic.remainingMinutes === 0) topic.review = firstReview(date);
    }
  }
  return sessions;
}
