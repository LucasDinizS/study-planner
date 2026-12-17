import { addDays, daysBetween, todayIn, type PlanSummary } from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { CalendarDemo } from '../components/CalendarDemo.tsx';
import { EXAMPLE_AVAILABILITY, EXAMPLE_DAYS, EXAMPLE_TOPICS } from '../example.ts';
import { formatDate, formatMinutes } from '../format.ts';
import { createPlan, useUser } from '../session.ts';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function HomePage() {
  const user = useUser();
  const { data: plans, error, isPending } = useQuery({ queryKey: ['plans'], queryFn: api.listPlans, enabled: !!user });
  if (user === undefined || (user && isPending)) return null;

  return (
    <div className="home">
      {error && <p role="alert" className="notice">{error.message}</p>}
      {plans && plans.length > 0 && <PlanList plans={plans} />}
      <Intro />
      <ReviewRhythm />
      <Closing />
    </div>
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
            <Link to={`/plans/${plan.id}`} className="leaf">
              <span className="leaf-date">
                <span>{plan.name}</span>
                <strong>{Math.max(0, daysBetween(today, plan.examDate))}</strong>
                <span>days until {formatDate(plan.examDate)}</span>
              </span>
              <span className="plan-progress">
                <progress aria-label={`${plan.name} progress`} value={plan.doneMinutes} max={plan.totalMinutes} />
                <small>{formatMinutes(plan.doneMinutes)} of {formatMinutes(plan.totalMinutes)} studied</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ExampleButton() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const example = useMutation({
    mutationFn: () =>
      createPlan(queryClient, {
        name: 'ENEM',
        examDate: addDays(todayIn(timeZone), EXAMPLE_DAYS),
        timeZone,
        availability: EXAMPLE_AVAILABILITY,
        topics: EXAMPLE_TOPICS,
      }),
    onSuccess: (created) => navigate(`/plans/${created.id}`),
  });
  return (
    <>
      <button onClick={() => example.mutate()} disabled={example.isPending}>Open an example</button>
      {example.error && <span role="alert" className="notice">{example.error.message}</span>}
    </>
  );
}

function Intro() {
  return (
    <section className="intro">
      <h1>The calendar that forgives a missed day</h1>
      <div className="intro-copy">
        <p>Tell it when the exam is and what you need to learn. It plans every day until then, and replans when you don’t follow it.</p>
        <div className="actions">
          <Link className="button primary" to="/new">Plan my exam</Link>
          <ExampleButton />
        </div>
      </div>
      <CalendarDemo />
    </section>
  );
}

const REVIEWS = [
  { day: 0, label: 'Study' },
  { day: 1, label: '+1 day' },
  { day: 4, label: '+3 days' },
  { day: 11, label: '+7 days' },
  { day: 25, label: '+14 days' },
  { day: 55, label: '+30 days' },
];

function ReviewRhythm() {
  return (
    <section className="rhythm">
      <h2>You forget on a curve, so it reviews on one</h2>
      <p>
        A finished topic comes back the next day, then after longer and longer gaps. Tell it you forgot, and the
        topic starts again from tomorrow. Reviews never take more than half a day while there is something new to learn.
      </p>
      <ol>
        {REVIEWS.map(({ day, label }) => (
          <li key={day} style={{ '--at': Math.sqrt(day / 55) } as CSSProperties}>
            <strong>{day === 0 ? 'Day 0' : day}</strong>
            <span>{label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Closing() {
  return (
    <section className="closing">
      <h2>When is your exam?</h2>
      <Link className="button primary" to="/new">Plan my exam</Link>
      <p>No account needed to start. Create one later to keep your plans.</p>
      <footer>
        Designed and built by Lucas Diniz. <a href="https://github.com/LucasDinizS/study-planner">Read the code on GitHub</a>
      </footer>
    </section>
  );
}
