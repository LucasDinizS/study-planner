import {
  addDays,
  buildSchedule,
  daysBetween,
  todayIn,
  type IsoDate,
  type PlanSummary,
  type ScheduledSession,
} from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { Timeline } from '../components/Timeline.tsx';
import { EXAMPLE_AVAILABILITY, EXAMPLE_DAYS, EXAMPLE_TOPICS } from '../example.ts';
import { formatDate, formatMinutes, formatShortDate } from '../format.ts';
import { createPlan, useUser } from '../session.ts';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function HomePage() {
  const user = useUser();
  const { data: plans, error, isPending } = useQuery({ queryKey: ['plans'], queryFn: api.listPlans, enabled: !!user });
  if (user === undefined || (user && isPending)) return null;

  return (
    <>
      {error && <p role="alert" className="notice">{error.message}</p>}
      {plans && plans.length > 0 && <PlanList plans={plans} />}
      <Intro />
    </>
  );
}

function PlanList({ plans }: { plans: PlanSummary[] }) {
  const today = todayIn(timeZone);
  return (
    <section className="plan-list">
      <div className="section-head">
        <h2>Your plans</h2>
        <Link className="button" to="/new">New plan</Link>
      </div>
      <ul>
        {plans.map((plan) => (
          <li key={plan.id}>
            <Link to={`/plans/${plan.id}`}>
              <span className="plan-days">{Math.max(0, daysBetween(today, plan.examDate))}</span>
              <span className="plan-name">{plan.name}<small>days until {formatDate(plan.examDate)}</small></span>
              <span className="plan-progress">
                <small>{formatMinutes(plan.doneMinutes)} of {formatMinutes(plan.totalMinutes)} studied</small>
                <progress aria-label={`${plan.name} progress`} value={plan.doneMinutes} max={plan.totalMinutes} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const demoTopics = EXAMPLE_TOPICS.map((topic, index) => ({
  ...topic,
  id: String(index),
  remainingMinutes: topic.estimatedMinutes,
  review: null,
}));

const lastStudyDay = (sessions: ScheduledSession[]) => sessions.findLast((session) => session.kind === 'study')?.date;

/** Runs the same scheduler as the API, in the browser, so every click replans instantly. */
function Intro() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = todayIn(timeZone);
  const examDate = addDays(today, EXAMPLE_DAYS);
  const [skipped, setSkipped] = useState<ReadonlySet<IsoDate>>(new Set());

  const plan = (daysOff: ReadonlySet<IsoDate>) =>
    buildSchedule({ today, examDate, availability: EXAMPLE_AVAILABILITY, topics: demoTopics, daysOff });
  const original = useMemo(() => lastStudyDay(plan(new Set())), [today]);
  const sessions = useMemo(() => plan(skipped), [today, skipped]);

  const finish = lastStudyDay(sessions);
  const scheduled = sessions.reduce((sum, s) => sum + (s.kind === 'study' ? s.minutes : 0), 0);
  const lost = EXAMPLE_TOPICS.reduce((sum, topic) => sum + topic.estimatedMinutes, 0) - scheduled;

  const example = useMutation({
    mutationFn: () =>
      createPlan(queryClient, { name: 'ENEM', examDate, timeZone, availability: EXAMPLE_AVAILABILITY, topics: EXAMPLE_TOPICS }),
    onSuccess: (created) => navigate(`/plans/${created.id}`),
  });

  const toggle = (date: IsoDate) => {
    const next = new Set(skipped);
    if (!next.delete(date)) next.add(date);
    setSkipped(next);
  };

  return (
    <section className="intro">
      <h1>Miss a day.<br />Your plan <mark>catches up.</mark></h1>
      <div className="intro-copy">
        <p>
          Add an exam date and your topics. You get a day-by-day schedule with spaced reviews, and it
          rearranges itself whenever life gets in the way.
        </p>
        <div className="actions">
          <Link className="button primary" to="/new">Create a plan</Link>
          <button onClick={() => example.mutate()} disabled={example.isPending}>Open an example</button>
        </div>
        {example.error && <p role="alert" className="notice">{example.error.message}</p>}
      </div>

      <div className="demo">
        <div className="section-head">
          <p aria-live="polite">
            {skipped.size === 0 || !finish ? (
              <><strong>Click any day to skip it.</strong> New topics finish on {finish && formatShortDate(finish)}.</>
            ) : (
              <>
                <strong>{skipped.size} {skipped.size === 1 ? 'day' : 'days'} skipped.</strong>{' '}
                {lost > 0
                  ? `${formatMinutes(lost)} of study no longer fits before the exam.`
                  : finish === original
                    ? `New topics still finish on ${formatShortDate(finish)}.`
                    : `New topics now finish on ${formatShortDate(finish)} instead of ${formatShortDate(original!)}.`}
              </>
            )}
          </p>
          {skipped.size > 0 && <button onClick={() => setSkipped(new Set())}>Reset</button>}
        </div>
        <Timeline
          label="Example schedule. Press a day to skip it."
          today={today}
          examDate={examDate}
          topics={demoTopics}
          sessions={sessions}
          pressed={skipped}
          pressedStyle="skipped"
          onPress={toggle}
        />
      </div>
    </section>
  );
}
