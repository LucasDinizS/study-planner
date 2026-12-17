import { addDays, daysBetween, type IsoDate, type PlanView, type SessionView } from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError } from '../api.ts';
import { Timeline } from '../components/Timeline.tsx';
import { Leaf } from '../components/Leaf.tsx';
import { Shape } from '../components/Shape.tsx';
import { WeekSliders } from '../components/WeekSliders.tsx';
import { formatDate, formatMinutes } from '../format.ts';
import { subjectStyles } from '../subjects.ts';

const RECALL = ['Forgot', 'Hard', 'Good', 'Easy'];

export function PlanPage() {
  const id = useParams().id!;
  const { data: plan, error } = useQuery({ queryKey: ['plan', id], queryFn: () => api.getPlan(id) });

  if (error instanceof ApiError && error.status === 401) {
    return <p className="notice"><Link to="/login">Sign in</Link> to see this plan.</p>;
  }
  if (error && !plan) return <p role="alert" className="notice">{error.message}</p>;
  if (!plan) return <p className="muted">Loading your plan…</p>;
  return <Plan key={plan.id} plan={plan} />;
}

function Plan({ plan }: { plan: PlanView }) {
  const [picked, setPicked] = useState<IsoDate | null>(null);
  const selected = picked ?? plan.today;
  const daysLeft = Math.max(0, daysBetween(plan.today, plan.examDate));
  const shortfall = plan.topics.reduce((sum, topic) => sum + topic.unscheduledMinutes, 0);
  const missed = plan.sessions.filter((session) => session.status === 'missed').length;

  return (
    <div className="plan">
      <header className="plan-head">
        <Leaf date={plan.today} />
        <h1>{daysLeft} {daysLeft === 1 ? 'day' : 'days'} until {plan.name}</h1>
        <div className="plan-stats">
          <p><strong>{formatMinutes(plan.doneMinutes)}</strong> of {formatMinutes(plan.totalMinutes)} studied</p>
          <progress aria-label="Overall progress" value={plan.doneMinutes} max={plan.totalMinutes} />
          <p className="muted">
            {formatDate(plan.examDate)}
            {missed > 0 && ` · ${missed} missed ${missed === 1 ? 'session' : 'sessions'}, replanned`}
          </p>
        </div>
      </header>

      <Timeline
        label="Your schedule. Press a day to see its sessions."
        today={plan.today}
        examDate={plan.examDate}
        topics={plan.topics}
        sessions={plan.sessions}
        selected={selected}
        onSelect={setPicked}
      />
      {shortfall > 0 && daysLeft > 0 && (
        <p role="status" className="notice">
          {formatMinutes(shortfall)} of study won't fit before the exam. Raise your study time to cover everything.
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
  const queryClient = useQueryClient();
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
        <h2>{isToday ? 'Today' : formatDate(date)}</h2>
        <div className="day-nav">
          {!isToday && <button onClick={() => onChange(plan.today)}>Today</button>}
          <button aria-label="Previous day" disabled={date <= first} onClick={() => onChange(addDays(date, -1))}>←</button>
          <button aria-label="Next day" disabled={addDays(date, 1) >= plan.examDate} onClick={() => onChange(addDays(date, 1))}>→</button>
        </div>
      </div>
      {complete.error && <p role="alert" className="notice">{complete.error.message}</p>}
      {sessions.length === 0 && <p className="muted empty">Nothing scheduled. Enjoy the break.</p>}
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
                  {topic.subject} · {session.kind === 'review' ? 'review' : 'study'} · {formatMinutes(session.minutes)}
                </span>
              </div>
              {session.status === 'done' && (
                <span className="status">Done{session.confidence && ` · ${RECALL[session.confidence - 1]!.toLowerCase()}`}</span>
              )}
              {session.status === 'missed' && <span className="status">Missed</span>}
              {session.status === 'planned' && isToday && session.kind === 'study' && (
                <button className="primary" disabled={complete.isPending} onClick={() => complete.mutate({ session })}>
                  Mark done
                </button>
              )}
              {session.status === 'planned' && isToday && session.kind === 'review' && (
                <div className="recall" role="group" aria-label={`How well did you remember ${topic.name}?`}>
                  <span className="muted">How well did you remember it?</span>
                  {RECALL.map((label, index) => (
                    <button key={label} disabled={complete.isPending} onClick={() => complete.mutate({ session, confidence: index + 1 })}>
                      {label}
                    </button>
                  ))}
                </div>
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
      {update.error && <p role="alert" className="notice">{update.error.message}</p>}
      <p className="muted">{formatMinutes(value.reduce((a, b) => a + b, 0))} a week. Drag a day and the plan rebuilds.</p>
    </section>
  );
}

function Topics({ plan }: { plan: PlanView }) {
  const styles = subjectStyles(plan.topics);
  return (
    <section>
      <h2>Topics</h2>
      <div className="subjects">
        {[...Map.groupBy(plan.topics, (topic) => topic.subject)].map(([subject, topics]) => (
          <div key={subject} style={{ '--color': styles.get(subject)?.color } as CSSProperties}>
            <h3><Shape subject={styles.get(subject)} />{subject}</h3>
            <ul>
              {topics.map((topic) => (
                <li key={topic.id}>
                  <span>{topic.name}</span>
                  <span className="muted">{formatMinutes(topic.doneMinutes)} of {formatMinutes(topic.estimatedMinutes)}</span>
                  <progress aria-label={`${topic.name} progress`} value={topic.doneMinutes} max={topic.estimatedMinutes} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function FullSchedule({ plan }: { plan: PlanView }) {
  const topicById = new Map(plan.topics.map((topic) => [topic.id, topic]));
  return (
    <details>
      <summary>Full schedule as a table</summary>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Date</th><th>Topic</th><th>Subject</th><th>Type</th><th>Time</th><th>Status</th></tr></thead>
          <tbody>
            {plan.sessions.map((session) => {
              const topic = topicById.get(session.topicId)!;
              return (
                <tr key={session.id}>
                  <td>{formatDate(session.date)}</td>
                  <td>{topic.name}</td>
                  <td>{topic.subject}</td>
                  <td>{session.kind === 'review' ? 'Review' : 'Study'}</td>
                  <td>{formatMinutes(session.minutes)}</td>
                  <td>{{ planned: 'Planned', done: 'Done', missed: 'Missed' }[session.status]}</td>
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
      <summary>Plan settings</summary>
      <form className="settings" onSubmit={(event: FormEvent) => { event.preventDefault(); update.mutate(); }}>
        <label>
          <span>Exam</span>
          <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>Exam date</span>
          <input type="date" required value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        </label>
        <button className="primary" disabled={update.isPending}>Save changes</button>
        <button
          type="button"
          className="danger"
          disabled={remove.isPending}
          onClick={() => window.confirm(`Delete "${plan.name}" and its history?`) && remove.mutate()}
        >
          Delete plan
        </button>
      </form>
      {error && <p role="alert" className="notice">{error.message}</p>}
    </details>
  );
}
