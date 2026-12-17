import {
  addDays,
  daysBetween,
  weekdayOf,
  type IsoDate,
  type ScheduledSession,
  type SessionStatus,
} from '@study-planner/shared';
import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { formatDate, formatMinutes, formatShortDate } from '../format.ts';
import { subjectColors } from '../subjects.ts';

interface Props {
  label: string;
  today: IsoDate;
  examDate: IsoDate;
  topics: { id: string; subject: string; name: string }[];
  sessions: (ScheduledSession & { status?: SessionStatus })[];
  /** Days drawn as pressed: the selected day, or the skipped ones in the demo. */
  pressed?: ReadonlySet<IsoDate>;
  pressedStyle?: 'selected' | 'skipped';
  onPress?: (date: IsoDate) => void;
}

/** Every day until the exam as a column, with one colored segment per session. */
export function Timeline({ label, today, examDate, topics, sessions, pressed, pressedStyle = 'selected', onPress }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const columns = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState<{ date: IsoDate; left: number; share: number } | null>(null);
  const [focusDate, setFocusDate] = useState(today);

  const firstSession = sessions[0]?.date ?? today;
  const start = firstSession < today ? firstSession : today;
  const days = Array.from({ length: Math.max(1, daysBetween(start, examDate)) }, (_, i) => addDays(start, i));
  const byDate = Map.groupBy(sessions, (session) => session.date);
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));
  const colors = subjectColors(topics);
  const total = (date: IsoDate) => (byDate.get(date) ?? []).reduce((sum, session) => sum + session.minutes, 0);
  const hours = Math.max(1, Math.ceil(Math.max(0, ...days.map(total)) / 60));
  const gridStep = hours > 4 ? Math.ceil(hours / 4) : 1;
  const gridHours = Array.from({ length: Math.floor(hours / gridStep) }, (_, i) => (i + 1) * gridStep);
  const tabStop = days.includes(focusDate) ? focusDate : days.includes(today) ? today : days[0];

  // Long plans label months, shorter ones label weeks. Keep labels clear of "Today" and "Exam".
  const hasTick = (date: IsoDate, index: number) =>
    (days.length > 70 ? date.endsWith('-01') : weekdayOf(date) === 1) &&
    Math.abs(daysBetween(today, date)) > Math.max(6, days.length / 14) &&
    days.length - index > days.length / 14;

  const show = (date: IsoDate, element: HTMLElement) => {
    const bounds = root.current!.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const left = box.left + box.width / 2 - bounds.left;
    setActive({ date, left, share: Math.min(1, Math.max(0, left / bounds.width)) });
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: days.length - 1 }[event.key];
    if (target === undefined || !days[target]) return;
    event.preventDefault();
    columns.current[target]?.focus();
  };

  const describe = (date: IsoDate) => {
    const items = (byDate.get(date) ?? []).map(
      (s) => `${topicById.get(s.topicId)?.name} ${s.kind} ${formatMinutes(s.minutes)}${s.status === 'missed' ? ' missed' : ''}`,
    );
    return `${formatDate(date)}: ${items.join(', ') || 'no study'}`;
  };

  const activeSessions = active ? (byDate.get(active.date) ?? []) : [];

  return (
    <figure className={`timeline ${pressedStyle}`} ref={root} onMouseLeave={() => setActive(null)}>
      <div className="timeline-scroll" onScroll={() => setActive(null)}>
        <div
          className="timeline-plot"
          role="group"
          aria-label={label}
          style={{ '--days': days.length, '--hours': hours } as CSSProperties}
        >
          {gridHours.map((hour) => (
            <span key={hour} className="gridline" style={{ '--at': hour } as CSSProperties} aria-hidden>{hour}h</span>
          ))}
          <span aria-hidden />
          {days.map((date, index) => (
            <button
              key={date}
              type="button"
              ref={(element) => { columns.current[index] = element; }}
              className={`column${date === today ? ' today' : ''}`}
              tabIndex={date === tabStop ? 0 : -1}
              aria-label={describe(date)}
              aria-pressed={pressed?.has(date) ?? false}
              onClick={() => onPress?.(date)}
              onMouseEnter={(event) => show(date, event.currentTarget)}
              onFocus={(event) => { setFocusDate(date); show(date, event.currentTarget); }}
              onBlur={() => setActive(null)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <span className="stack">
                {byDate.get(date)?.map((session, position) => (
                  <span
                    key={position}
                    className={`segment ${session.kind} ${session.status ?? ''}`}
                    style={{
                      '--minutes': session.minutes,
                      '--color': colors.get(topicById.get(session.topicId)?.subject ?? ''),
                    } as CSSProperties}
                  />
                ))}
              </span>
              {date === today ? (
                <span className="tick strong">Today</span>
              ) : (
                hasTick(date, index) && (
                  <span className={`tick${Math.floor(index / 7) % 2 ? '' : ' alternate'}`}>{formatShortDate(date)}</span>
                )
              )}
            </button>
          ))}
          <span className="exam-flag" aria-hidden><span>Exam</span></span>
        </div>
      </div>

      {active && (
        <div
          className="tooltip"
          aria-hidden
          style={{ left: active.left, transform: `translateX(${-active.share * 100}%)` }}
        >
          <strong>{formatDate(active.date)}</strong>
          {activeSessions.length === 0 && <span>{pressedStyle === 'skipped' && pressed?.has(active.date) ? 'Skipped' : 'No study'}</span>}
          {activeSessions.map((session, i) => (
            <span key={i} className="tooltip-row">
              <i style={{ background: colors.get(topicById.get(session.topicId)?.subject ?? '') }} />
              <b>{formatMinutes(session.minutes)}</b> {topicById.get(session.topicId)?.name}
              {session.kind === 'review' && ' review'}
              {session.status === 'missed' && ' missed'}
            </span>
          ))}
        </div>
      )}

      <figcaption className="legend">
        {[...colors].map(([subject, color]) => (
          <span key={subject}><i style={{ '--color': color } as CSSProperties} />{subject || 'Untitled'}</span>
        ))}
        <span><i className="review" />Review</span>
        {sessions.some((session) => session.status === 'missed') && <span><i className="missed" />Missed</span>}
      </figcaption>
    </figure>
  );
}
