import { daysBetween, todayIn, type PlanSummary } from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { CalendarDemo } from '../components/CalendarDemo.tsx';
import { errorText, useI18n } from '../i18n.tsx';
import { createPlan, useUser } from '../session.ts';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function HomePage() {
  const user = useUser();
  const { t } = useI18n();
  const { data: plans, error, isPending } = useQuery({ queryKey: ['plans'], queryFn: api.listPlans, enabled: !!user });
  if (user === undefined || (user && isPending)) return null;

  return (
    <div className="home">
      {error && <p role="alert" className="notice">{errorText(t, error)}</p>}
      {plans && plans.length > 0 && <PlanList plans={plans} />}
      <Intro />
      <ReviewRhythm />
      <Closing />
    </div>
  );
}

function PlanList({ plans }: { plans: PlanSummary[] }) {
  const { t } = useI18n();
  const today = todayIn(timeZone);
  return (
    <section className="plan-list">
      <div className="section-head">
        <h2>{t.yourPlans}</h2>
        <Link className="button" to="/new">{t.newPlan}</Link>
      </div>
      <ul>
        {plans.map((plan) => (
          <li key={plan.id}>
            <Link to={`/plans/${plan.id}`} className="leaf">
              <span className="leaf-date">
                <span>{plan.name}</span>
                <strong>{Math.max(0, daysBetween(today, plan.examDate))}</strong>
                <span>{t.daysUntil(plan.examDate)}</span>
              </span>
              <span className="plan-progress">
                <progress aria-label={t.progressOf(plan.name)} value={plan.doneMinutes} max={plan.totalMinutes} />
                <small>{t.studiedOf(plan.doneMinutes, plan.totalMinutes)}</small>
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
  const { t, language } = useI18n();
  const example = useMutation({
    mutationFn: () => createPlan(queryClient, () => api.createExample({ language, timeZone })),
    onSuccess: (created) => navigate(`/plans/${created.id}`),
  });
  return (
    <>
      <button onClick={() => example.mutate()} disabled={example.isPending}>{t.openExample}</button>
      {example.error && <span role="alert" className="notice">{errorText(t, example.error)}</span>}
    </>
  );
}

function Intro() {
  const { t } = useI18n();
  return (
    <section className="intro">
      <h1>{t.headline}</h1>
      <div className="intro-copy">
        <p>{t.pitch}</p>
        <div className="actions">
          <Link className="button primary" to="/new">{t.planMyExam}</Link>
          <ExampleButton />
        </div>
      </div>
      <CalendarDemo />
    </section>
  );
}

const REVIEW_DAYS = [0, 1, 4, 11, 25, 55];

function ReviewRhythm() {
  const { t } = useI18n();
  return (
    <section className="rhythm">
      <h2>{t.rhythmTitle}</h2>
      <p>{t.rhythmText}</p>
      <ol>
        {REVIEW_DAYS.map((day, i) => (
          <li key={day} style={{ '--at': Math.sqrt(day / 55) } as CSSProperties}>
            <strong>{day === 0 ? t.dayZero : day}</strong>
            <span>{day === 0 ? t.studyStep : t.afterDays(day - REVIEW_DAYS[i - 1]!)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Closing() {
  const { t } = useI18n();
  return (
    <section className="closing">
      <h2>{t.closingTitle}</h2>
      <Link className="button primary" to="/new">{t.planMyExam}</Link>
      <p>{t.closingText}</p>
      <footer>
        {t.builtBy} <a href="https://github.com/LucasDinizS/study-planner">{t.readCode}</a>
      </footer>
    </section>
  );
}
