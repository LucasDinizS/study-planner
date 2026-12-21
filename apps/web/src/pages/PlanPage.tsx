import { addDays, daysBetween, QUIZ_LENGTH, type IsoDate, type PlanView, type SessionView } from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../api.ts';
import { Timeline } from '../components/Timeline.tsx';
import { Leaf } from '../components/Leaf.tsx';
import { Shape } from '../components/Shape.tsx';
import { WeekSliders } from '../components/WeekSliders.tsx';
import { Quiz } from '../components/Quiz.tsx';
import { TopicQuestions } from '../components/TopicQuestions.tsx';
import { errorText, useI18n } from '../i18n.tsx';
import { subjectStyles } from '../subjects.ts';

export function PlanPage() {
  const id = useParams().id!;
  const { t } = useI18n();
  const { data: plan, error } = useQuery({ queryKey: ['plan', id], queryFn: () => api.getPlan(id) });

  if (error instanceof ApiError && error.status === 401) {
    return <p className="notice"><Link to="/login">{t.signIn}</Link> {t.signInToSee}</p>;
  }
  if (error && !plan) return <p role="alert" className="notice">{errorText(t, error)}</p>;
  if (!plan) return <p className="muted">{t.loadingPlan}</p>;
  return <Plan key={plan.id} plan={plan} />;
}

function Plan({ plan }: { plan: PlanView }) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<IsoDate | null>(null);
  const selected = picked ?? plan.today;
  const daysLeft = Math.max(0, daysBetween(plan.today, plan.examDate));
  const shortfall = plan.topics.reduce((sum, topic) => sum + topic.unscheduledMinutes, 0);
  const missed = plan.sessions.filter((session) => session.status === 'missed').length;

  return (
    <div className="plan">
      <header className="plan-head">
        <Leaf date={plan.today} />
        <h1>{t.daysUntilExam(daysLeft, plan.name)}</h1>
        <div className="plan-stats">
          <p>{t.studiedOf(plan.doneMinutes, plan.totalMinutes)}</p>
          <progress aria-label={t.overallProgress} value={plan.doneMinutes} max={plan.totalMinutes} />
          <p className="muted">
            {t.date(plan.examDate)}
            {missed > 0 && ` · ${t.missedReplanned(missed)}`}
          </p>
        </div>
      </header>

      <Timeline
        label={t.scheduleLabel}
        today={plan.today}
        examDate={plan.examDate}
        topics={plan.topics}
        sessions={plan.sessions}
        selected={selected}
        onSelect={setPicked}
      />
      {shortfall > 0 && daysLeft > 0 && (
        <p role="status" className="notice">
          {t.shortfall(shortfall)}
        </p>
      )}

      <div className="plan-body">
        <DaySessions plan={plan} date={selected} onChange={setPicked} />
        <WeeklyTime plan={plan} />
      </div>
      <Topics plan={plan} />
      <FullSchedule plan={plan} />
      <PlanSettings plan={plan} />
    </div>
  );
}

function DaySessions({ plan, date, onChange }: { plan: PlanView; date: IsoDate; onChange: (date: IsoDate) => void }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [quizFor, setQuizFor] = useState<string | null>(null);
  const complete = useMutation({
    mutationFn: ({ session, confidence }: { session: SessionView; confidence?: number }) =>
      api.completeSession(plan.id, session.id, { confidence }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['plan', plan.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
    // The plan may have moved on in another tab.
    onError: () => queryClient.invalidateQueries({ queryKey: ['plan', plan.id] }),
  });

  const styles = subjectStyles(plan.topics);
  const topicById = new Map(plan.topics.map((topic) => [topic.id, topic]));
  const order = { done: 0, missed: 0, planned: 1 };
  const sessions = plan.sessions
    .filter((session) => session.date === date)
    .sort((a, b) => order[a.status] - order[b.status]);
  const isToday = date === plan.today;
  const first = plan.sessions[0] && plan.sessions[0].date < plan.today ? plan.sessions[0].date : plan.today;

  return (
    <section>
      <div className="section-head">
        <h2>{isToday ? t.today : t.date(date)}</h2>
        <div className="day-nav">
          {!isToday && <button onClick={() => onChange(plan.today)}>{t.today}</button>}
          <button aria-label={t.previousDay} disabled={date <= first} onClick={() => onChange(addDays(date, -1))}>←</button>
          <button aria-label={t.nextDayLabel} disabled={addDays(date, 1) >= plan.examDate} onClick={() => onChange(addDays(date, 1))}>→</button>
        </div>
      </div>
      {complete.error && <p role="alert" className="notice">{errorText(t, complete.error)}</p>}
      {sessions.length === 0 && <p className="muted empty">{t.enjoyBreak}</p>}
      <ul className="sessions">
        {sessions.map((session) => {
          const topic = topicById.get(session.topicId)!;
          return (
            <li
              key={session.id}
              className={session.status}
            >
              <Shape subject={styles.get(topic.subject)} review={session.kind === 'review'} />
              <div className="session-info">
                <strong>{topic.name}</strong>
                <span className="muted">
                  {topic.subject} · {(session.kind === 'review' ? t.review : t.study).toLowerCase()} · {t.minutes(session.minutes)}
                </span>
              </div>
              {session.status === 'done' && (
                <span className="status">{t.done}{session.confidence && ` · ${t.recall[session.confidence - 1]!.toLowerCase()}`}</span>
              )}
              {session.status === 'missed' && <span className="status">{t.missed}</span>}
              {session.status === 'planned' && isToday && session.kind === 'study' && (
                <button className="primary" disabled={complete.isPending} onClick={() => complete.mutate({ session })}>
                  {t.markDone}
                </button>
              )}
              {session.status === 'planned' && isToday && session.kind === 'review' && quizFor !== session.id && (
                <div className="recall" role="group" aria-label={t.howWellTopic(topic.name)}>
                  {topic.questionCount > 0 && (
                    <button className="primary take-quiz" onClick={() => setQuizFor(session.id)}>
                      {t.takeQuiz} <small>{t.questionCount(Math.min(topic.questionCount, QUIZ_LENGTH))}</small>
                    </button>
                  )}
                  <span className="muted">{topic.questionCount > 0 ? t.orRateIt : t.howWell}</span>
                  {t.recall.map((label, index) => (
                    <button key={label} disabled={complete.isPending} onClick={() => complete.mutate({ session, confidence: index + 1 })}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {quizFor === session.id && (
                <Quiz plan={plan} topic={topic} sessionId={session.id} onClose={() => setQuizFor(null)} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Saves shortly after the last change, so dragging a slider reshapes the timeline above. */
function WeeklyTime({ plan }: { plan: PlanView }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [value, setValue] = useState(plan.availability);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const update = useMutation({
    // One at a time, so a slow earlier save can never overwrite a later one.
    scope: { id: `availability-${plan.id}` },
    mutationFn: (availability: number[]) => api.updatePlan(plan.id, { availability }),
    onSuccess: (updated) => queryClient.setQueryData(['plan', plan.id], updated),
    onError: () => setValue(plan.availability),
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next: number[]) => {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update.mutate(next), 200);
  };

  return (
    <section>
      <WeekSliders value={value} onChange={change} />
      {update.error && <p role="alert" className="notice">{errorText(t, update.error)}</p>}
      <p className="muted">{t.weeklyTotal(value.reduce((a, b) => a + b, 0))}</p>
    </section>
  );
}

function Topics({ plan }: { plan: PlanView }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const styles = subjectStyles(plan.topics);
  const openTopic = plan.topics.find((topic) => topic.id === open);
  return (
    <section>
      <h2>{t.topics}</h2>
      <div className="subjects">
        {[...Map.groupBy(plan.topics, (topic) => topic.subject)].map(([subject, topics]) => (
          <div key={subject} style={{ '--color': styles.get(subject)?.color } as CSSProperties}>
            <h3><Shape subject={styles.get(subject)} />{subject}</h3>
            <ul>
              {topics.map((topic) => (
                <li key={topic.id}>
                  <span>{topic.name}</span>
                  <span className="muted">{t.minutesOf(topic.doneMinutes, topic.estimatedMinutes)}</span>
                  <progress aria-label={t.progressOf(topic.name)} value={topic.doneMinutes} max={topic.estimatedMinutes} />
                  <button
                    className="link topic-questions-link"
                    aria-expanded={open === topic.id}
                    aria-label={`${t.questions}: ${topic.name}, ${t.questionCount(topic.questionCount)}`}
                    onClick={() => setOpen(open === topic.id ? null : topic.id)}
                  >
                    {topic.questionCount ? t.questionCount(topic.questionCount) : t.addQuestions}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {openTopic && <TopicQuestions key={openTopic.id} plan={plan} topic={openTopic} onClose={() => setOpen(null)} />}
    </section>
  );
}

function FullSchedule({ plan }: { plan: PlanView }) {
  const { t } = useI18n();
  const topicById = new Map(plan.topics.map((topic) => [topic.id, topic]));
  return (
    <details>
      <summary>{t.fullSchedule}</summary>
      <div className="table-scroll">
        <table>
          <thead><tr><th>{t.dateColumn}</th><th>{t.topic}</th><th>{t.subject}</th><th>{t.typeColumn}</th><th>{t.timeColumn}</th><th>{t.statusColumn}</th></tr></thead>
          <tbody>
            {plan.sessions.map((session) => {
              const topic = topicById.get(session.topicId)!;
              return (
                <tr key={session.id}>
                  <td>{t.date(session.date)}</td>
                  <td>{topic.name}</td>
                  <td>{topic.subject}</td>
                  <td>{session.kind === 'review' ? t.review : t.study}</td>
                  <td>{t.minutes(session.minutes)}</td>
                  <td>{t[session.status]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function PlanSettings({ plan }: { plan: PlanView }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(plan.name);
  const [examDate, setExamDate] = useState(plan.examDate);

  const update = useMutation({
    mutationFn: () => api.updatePlan(plan.id, { name, examDate }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['plan', plan.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
  });
  const remove = useMutation({
    mutationFn: () => api.deletePlan(plan.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['plans'] });
      navigate('/');
    },
  });
  const error = update.error ?? remove.error;

  return (
    <details>
      <summary>{t.planSettings}</summary>
      <form className="settings" onSubmit={(event: FormEvent) => { event.preventDefault(); update.mutate(); }}>
        <label>
          <span>{t.examName}</span>
          <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>{t.examDate}</span>
          <input type="date" required value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        </label>
        <button className="primary" disabled={update.isPending}>{t.saveChanges}</button>
        <button
          type="button"
          className="danger"
          disabled={remove.isPending}
          onClick={() => window.confirm(t.confirmDelete(plan.name)) && remove.mutate()}
        >
          {t.deletePlan}
        </button>
      </form>
      {error && <p role="alert" className="notice">{errorText(t, error)}</p>}
    </details>
  );
}
