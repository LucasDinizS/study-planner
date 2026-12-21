import { addDays, daysBetween, todayIn, weekdayOf, type IsoDate } from '@study-planner/shared';
import { useMemo, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { demoSchedule, demoTopics, startDemo, tearOff, type NamedSession, type Outcome } from '../demo.ts';
import { useI18n } from '../i18n.tsx';
import { subjectStyles } from '../subjects.ts';
import { Leaf } from './Leaf.tsx';
import { Shape } from './Shape.tsx';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function useDemoTopics() {
  const { t, language } = useI18n();
  return useMemo(() => {
    const topics = demoTopics(language);
    const styles = subjectStyles(topics);
    const topicById = new Map(topics.map((topic) => [topic.id, topic]));
    const styleOf = (session: NamedSession) => styles.get(topicById.get(session.topicId)!.subject);
    return { t, styles, topicById, styleOf };
  }, [t, language]);
}

const lastNewTopic = (sessions: NamedSession[]) => sessions.findLast((session) => session.kind === 'study')?.date;

/** Lets shapes glide to their new day where the browser supports it. */
function animate(change: () => void) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !document.startViewTransition) change();
  else document.startViewTransition(() => flushSync(change));
}

export function CalendarDemo() {
  const { t, topicById, styleOf } = useDemoTopics();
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
      ? t.examDayLeft(unfinished)
      : t.examDayCovered
    : missed === 0
      ? t.trySkipping
      : unfinished > 0
        ? t.noLongerFits(unfinished)
        : !finish
          ? t.allStudied
          : t.skippedSummary(missed, finish, original!);

  return (
    <div className="calendar-demo">
      <div className="block">
        {torn && (
          <Leaf key={torn.date} date={torn.date} className={`torn ${torn.outcome}`} />
        )}
        <Leaf date={today} className="today-leaf">
          {isExam ? (
            <div className="leaf-body">
              <p className="leaf-note">{t.breathe}</p>
              <button className="primary" onClick={reset}>{t.startOver}</button>
            </div>
          ) : (
            <div className="leaf-body">
              <ul>
                {todays.map((session) => (
                  <li key={session.name}>
                    <Shape subject={styleOf(session)} review={session.kind === 'review'} />
                    {topicById.get(session.topicId)!.name}
                    <small>{session.kind === 'review' ? t.review.toLowerCase() : t.minutes(session.minutes)}</small>
                  </li>
                ))}
              </ul>
              {todays.length === 0 && <p className="leaf-note">{t.nothingToday}</p>}
              <div className="leaf-actions">
                {todays.length > 0 && <button onClick={() => tear('missed')}>{t.skipIt}</button>}
                <button className="primary" onClick={() => tear('done')}>{todays.length > 0 ? t.studied : t.nextDay}</button>
              </div>
            </div>
          )}
        </Leaf>
        <p className="demo-status" aria-live="polite">
          {status}
          {state.past.length > 0 && !isExam && <> <button className="link" onClick={reset}>{t.startOver}</button></>}
        </p>
      </div>
      <Wall state={state} sessions={sessions} />
    </div>
  );
}

function Wall({ state, sessions }: { state: ReturnType<typeof startDemo>; sessions: NamedSession[] }) {
  const { t, styles, topicById, styleOf } = useDemoTopics();
  const { start, today, examDate, past } = state;
  const planned = Map.groupBy(sessions, (session) => session.date);
  const pastByDate = new Map(past.map((day) => [day.date, day]));
  const days = Array.from({ length: daysBetween(start, examDate) + 1 }, (_, i) => addDays(start, i));

  return (
    <div className="wall-wrap">
      <div className="wall-weekdays" aria-hidden>{t.weekdays.map((day) => <span key={day}>{day}</span>)}</div>
      <ol className="wall" aria-label={t.exampleWall}>
        {days.map((date, index) => {
          const before = pastByDate.get(date);
          const isExam = date === examDate;
          const items = (before ? (before.outcome === 'done' ? before.sessions : []) : planned.get(date)) ?? [];
          const day = Number(date.slice(8));
          const summary = items.map((s) => t.sessionLine(topicById.get(s.topicId)!.name, s.kind, s.minutes)).join('; ');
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
              <span className="cell-date" aria-hidden>{day}{(day === 1 || index === 0) && <small>{t.month(date)}</small>}</span>
              <span className="sr-only">
                {t.date(date)}: {isExam ? t.exam : before?.outcome === 'missed' ? t.skipped : `${summary || t.noStudy}${before?.outcome === 'done' ? ` (${t.done.toLowerCase()})` : ''}`}
              </span>
              {isExam && <strong aria-hidden>{t.exam}</strong>}
              {before?.outcome === 'missed' && <em aria-hidden>{t.skipped}</em>}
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
        <span><Shape review />{t.review}</span>
      </p>
    </div>
  );
}
