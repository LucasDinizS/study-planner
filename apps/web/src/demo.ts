import {
  addDays,
  buildSchedule,
  EXAMPLE_AVAILABILITY,
  EXAMPLE_DAYS,
  exampleTopics,
  firstReview,
  nextReview,
  type IsoDate,
  type Language,
  type SchedulableTopic,
  type ScheduledSession,
} from '@study-planner/shared';

/** A session with a name that survives replanning, so its shape can travel between days. */
export type NamedSession = ScheduledSession & { name: string };
export type Outcome = 'done' | 'missed';

export interface DemoState {
  start: IsoDate;
  today: IsoDate;
  examDate: IsoDate;
  topics: SchedulableTopic[];
  lastSubject: string | null;
  past: { date: IsoDate; outcome: Outcome | 'off'; sessions: NamedSession[] }[];
}

/** Ids match across languages, so switching language keeps the demo where it was. */
export const demoTopics = (language: Language) =>
  exampleTopics(language).map((topic, index) => ({ ...topic, id: `t${index}` }));

export const startDemo = (today: IsoDate): DemoState => ({
  start: today,
  today,
  examDate: addDays(today, EXAMPLE_DAYS),
  topics: demoTopics('en').map((topic) => ({ ...topic, remainingMinutes: topic.estimatedMinutes, review: null })),
  lastSubject: null,
  past: [],
});

/** Runs the same scheduler as the API, in the browser. */
export function demoSchedule(state: DemoState): NamedSession[] {
  const count = new Map<string, number>();
  const next = ({ topicId, kind }: ScheduledSession) => {
    const key = `${topicId}-${kind}`;
    count.set(key, (count.get(key) ?? 0) + 1);
    return `${key}-${count.get(key)}`;
  };
  state.past.filter((day) => day.outcome === 'done').forEach((day) => day.sessions.forEach(next));
  return buildSchedule({ ...state, availability: EXAMPLE_AVAILABILITY }).map((session) => ({
    ...session,
    name: next(session),
  }));
}

/** Tears off today's page. Skipped sessions stay in the plan, so the scheduler finds them a new day. */
export function tearOff(state: DemoState, sessions: NamedSession[], outcome: Outcome): DemoState {
  const { today } = state;
  const studied = outcome === 'done' ? sessions : [];
  return {
    ...state,
    today: addDays(today, 1),
    past: [...state.past, { date: today, outcome: sessions.length ? outcome : 'off', sessions }],
    lastSubject: state.topics.find((topic) => topic.id === studied.at(-1)?.topicId)?.subject ?? state.lastSubject,
    topics: state.topics.map((topic) => {
      let { remainingMinutes, review } = topic;
      for (const session of studied.filter((s) => s.topicId === topic.id)) {
        if (session.kind === 'review') {
          review = nextReview(review!, today, 3);
        } else {
          remainingMinutes -= session.minutes;
          if (remainingMinutes === 0) review = firstReview(today);
        }
      }
      return { ...topic, remainingMinutes, review };
    }),
  };
}
