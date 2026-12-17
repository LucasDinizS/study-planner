import { addDays, daysBetween, todayIn, weekdayOf, type IsoDate } from '@study-planner/shared';
import { useMemo, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { demoSchedule, demoTopics, startDemo, tearOff, type NamedSession, type Outcome } from '../demo.ts';
import { formatDate, formatMinutes, formatShortDate, WEEKDAYS } from '../format.ts';
import { subjectStyles } from '../subjects.ts';
import { Leaf } from './Leaf.tsx';
import { Shape } from './Shape.tsx';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const styles = subjectStyles(demoTopics);
const topicById = new Map(demoTopics.map((topic) => [topic.id, topic]));
const styleOf = (session: NamedSession) => styles.get(topicById.get(session.topicId)!.subject);

const lastNewTopic = (sessions: NamedSession[]) => sessions.findLast((session) => session.kind === 'study')?.date;

/** Lets shapes glide to their new day where the browser supports it. */
function animate(change: () => void) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !document.startViewTransition) change();
  else document.startViewTransition(() => flushSync(change));
}

export function CalendarDemo() {
  const [state, setState] = useState(() => startDemo(todayIn(timeZone)));
  const [torn, setTorn] = useState<{ date: IsoDate; outcome: Outcome } | null>(null);
  const sessions = useMemo(() => demoSchedule(state), [state]);
  const original = useMemo(() => lastNewTopic(demoSchedule(startDemo(state.start))), [state.start]);

  const { today, examDate } = state;
  const isExam = today >= examDate;
  const todays = sessions.filter((session) => session.date === today);
  const missed = state.past.filter((day) => day.outcome === 'missed').length;
  const finish = lastNewTopic(sessions);
  const unfinished = state.topics.reduce((sum, topic) => sum + topic.remainingMinutes, 0) -
    sessions.reduce((sum, session) => sum + (session.kind === 'study' ? session.minutes : 0), 0);

  const tear = (outcome: Outcome) =>
    animate(() => {
      setTorn({ date: today, outcome });
      setState(tearOff(state, todays, outcome));
    });
  const reset = () =>
    animate(() => {
      setTorn(null);
      setState(startDemo(state.start));
    });

  const status = isExam
    ? unfinished > 0
      ? `Exam day, with ${formatMinutes(unfinished)} left unstudied.`
      : 'Exam day, and everything is covered.'
    : missed === 0
      ? 'Try skipping today. Watch the wall.'
      : unfinished > 0
        ? `${formatMinutes(unfinished)} no longer fits before the exam. Even a good plan has limits.`
        : !finish
          ? 'Every topic is studied. Only reviews from here.'
          : `${missed} ${missed === 1 ? 'day' : 'days'} skipped. New topics now end ${formatShortDate(finish)}${finish === original ? ', same as before' : `, not ${formatShortDate(original!)}`}.`;

  return (
    <div className="calendar-demo">
      <div className="block">
        {torn && (
          <Leaf key={torn.date} date={torn.date} className={`torn ${torn.outcome}`} />
        )}
        <Leaf date={today} className="today-leaf">
          {isExam ? (
            <div className="leaf-body">
              <p className="leaf-note">Exam day. Breathe.</p>
              <button className="primary" onClick={reset}>Start over</button>
            </div>
          ) : (
            <div className="leaf-body">
              <ul>
                {todays.map((session) => (
                  <li key={session.name}>
                    <Shape subject={styleOf(session)} review={session.kind === 'review'} />
                    {topicById.get(session.topicId)!.name}
                    <small>{session.kind === 'review' ? 'review' : formatMinutes(session.minutes)}</small>
                  </li>
                ))}
              </ul>
              {todays.length === 0 && <p className="leaf-note">Nothing today.</p>}
              <div className="leaf-actions">
                {todays.length > 0 && <button onClick={() => tear('missed')}>Skip it</button>}
                <button className="primary" onClick={() => tear('done')}>{todays.length > 0 ? 'Studied' : 'Next day'}</button>
              </div>
            </div>
          )}
        </Leaf>
        <p className="demo-status" aria-live="polite">
          {status}
          {state.past.length > 0 && !isExam && <> <button className="link" onClick={reset}>Start over</button></>}
        </p>
      </div>
      <Wall state={state} sessions={sessions} />
    </div>
  );
}

function Wall({ state, sessions }: { state: ReturnType<typeof startDemo>; sessions: NamedSession[] }) {
  const { start, today, examDate, past } = state;
  const planned = Map.groupBy(sessions, (session) => session.date);
  const pastByDate = new Map(past.map((day) => [day.date, day]));
  const days = Array.from({ length: daysBetween(start, examDate) + 1 }, (_, i) => addDays(start, i));

  return (
    <div className="wall-wrap">
      <div className="wall-weekdays" aria-hidden>{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
      <ol className="wall" aria-label="Example schedule until the exam">
        {days.map((date, index) => {
          const before = pastByDate.get(date);
          const isExam = date === examDate;
          const items = (before ? (before.outcome === 'done' ? before.sessions : []) : planned.get(date)) ?? [];
          const day = Number(date.slice(8));
          const summary = items.map((s) => `${topicById.get(s.topicId)!.name} ${s.kind} ${formatMinutes(s.minutes)}`).join(', ');
          return (
            <li
              key={date}
              className={[
                'cell',
                isExam && 'exam',
                date === today && 'now',
                before?.outcome,
                weekdayOf(date) === 0 && 'sunday',
              ].filter(Boolean).join(' ')}
              style={index === 0 ? { gridColumnStart: weekdayOf(date) + 1 } : undefined}
            >
              <span className="cell-date" aria-hidden>{day}{(day === 1 || index === 0) && <small>{formatShortDate(date).split(' ')[0]}</small>}</span>
              <span className="sr-only">
                {formatDate(date)}: {isExam ? 'exam' : before?.outcome === 'missed' ? 'skipped' : `${summary || 'no study'}${before?.outcome === 'done' ? ', done' : ''}`}
              </span>
              {isExam && <strong aria-hidden>Exam</strong>}
              {before?.outcome === 'missed' && <em aria-hidden>skipped</em>}
              <span className="cell-shapes">
                {items.map((session) => (
                  <Shape
                    key={session.name}
                    subject={styleOf(session)}
                    review={session.kind === 'review'}
                    style={{ '--size': Math.sqrt(session.minutes / 60), viewTransitionName: session.name } as CSSProperties}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="legend">
        {[...styles].map(([subject, style]) => <span key={subject}><Shape subject={style} />{subject}</span>)}
        <span><Shape review />Review</span>
      </p>
    </div>
  );
}
