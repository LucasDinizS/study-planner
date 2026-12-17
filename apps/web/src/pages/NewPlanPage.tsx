import {
  addDays,
  buildSchedule,
  createPlanSchema,
  daysBetween,
  todayIn,
  topicInputSchema,
  type TopicInput,
} from '@study-planner/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api.ts';
import { Timeline } from '../components/Timeline.tsx';
import { WeekSliders } from '../components/WeekSliders.tsx';
import { EXAMPLE_AVAILABILITY, EXAMPLE_DAYS, EXAMPLE_TOPICS } from '../example.ts';
import { formatMinutes } from '../format.ts';
import { subjectColors } from '../subjects.ts';

type TopicRow = TopicInput & { id: string };

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const newRow = (topic: Partial<TopicInput> = {}): TopicRow => ({
  id: crypto.randomUUID(),
  subject: '',
  name: '',
  difficulty: 2,
  estimatedMinutes: 120,
  ...topic,
});

export function NewPlanPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = todayIn(timeZone);
  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState(addDays(today, 30));
  const [availability, setAvailability] = useState([0, 60, 60, 60, 60, 60, 120]);
  const [topics, setTopics] = useState<TopicRow[]>([newRow()]);
  const colors = subjectColors(topics);

  const create = useMutation({
    mutationFn: api.createPlan,
    onSuccess: (plan) => {
      queryClient.setQueryData(['plan', plan.id], plan);
      void queryClient.invalidateQueries({ queryKey: ['plans'] });
      navigate(`/plans/${plan.id}`);
    },
  });

  const updateTopic = (id: string, change: Partial<TopicInput>) =>
    setTopics((rows) => rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  const fillExample = () => {
    setName('ENEM');
    setExamDate(addDays(today, EXAMPLE_DAYS));
    setAvailability(EXAMPLE_AVAILABILITY);
    setTopics(EXAMPLE_TOPICS.map(newRow));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate({ name, examDate, timeZone, availability, topics: topics.map(({ id: _id, ...topic }) => topic) });
  };

  const validDate = createPlanSchema.shape.examDate.safeParse(examDate).success;
  const daysLeft = validDate ? daysBetween(today, examDate) : 0;
  const canPreview = daysLeft > 0 && daysLeft <= 730;
  const ready = useMemo(() => topics.filter((topic) => topicInputSchema.safeParse(topic).success), [topics]);
  const preview = useMemo(
    () =>
      canPreview
        ? buildSchedule({
            today,
            examDate,
            availability,
            topics: ready.map((topic) => ({ ...topic, remainingMinutes: topic.estimatedMinutes, review: null })),
          })
        : [],
    [canPreview, today, examDate, availability, ready],
  );
  const missing =
    ready.reduce((sum, topic) => sum + topic.estimatedMinutes, 0) -
    preview.reduce((sum, session) => sum + (session.kind === 'study' ? session.minutes : 0), 0);

  return (
    <form onSubmit={submit} className="new-plan">
      <div className="section-head page-head">
        <h1>New plan</h1>
        <button type="button" onClick={fillExample}>Fill with an example</button>
      </div>

      <div className="new-plan-form">
        <div className="exam-fields">
          <label>
            <span>Exam</span>
            <input required maxLength={120} placeholder="ENEM" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            <span>Exam date</span>
            <input
              type="date"
              required
              min={addDays(today, 1)}
              max={addDays(today, 730)}
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
            />
          </label>
        </div>

        <h2>Topics</h2>
        <div className="topic-rows">
          {topics.map((topic) => (
            <div className="topic-row" key={topic.id} style={{ '--color': colors.get(topic.subject) } as CSSProperties}>
              <label>
                <span>Subject</span>
                <input required maxLength={120} value={topic.subject} onChange={(e) => updateTopic(topic.id, { subject: e.target.value })} />
              </label>
              <label>
                <span>Topic</span>
                <input required maxLength={120} value={topic.name} onChange={(e) => updateTopic(topic.id, { name: e.target.value })} />
              </label>
              <label>
                <span>Difficulty</span>
                <select value={topic.difficulty} onChange={(e) => updateTopic(topic.id, { difficulty: Number(e.target.value) })}>
                  <option value={1}>Easy</option>
                  <option value={2}>Medium</option>
                  <option value={3}>Hard</option>
                </select>
              </label>
              <label>
                <span>Minutes</span>
                <input
                  type="number"
                  required
                  min={15}
                  max={6000}
                  step={5}
                  value={Number.isNaN(topic.estimatedMinutes) ? '' : topic.estimatedMinutes}
                  onChange={(e) => updateTopic(topic.id, { estimatedMinutes: e.target.valueAsNumber })}
                />
              </label>
              <button
                type="button"
                className="quiet"
                disabled={topics.length === 1}
                aria-label={`Remove ${topic.name || 'topic'}`}
                onClick={() => setTopics((rows) => rows.filter((row) => row.id !== topic.id))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setTopics((rows) => [...rows, newRow({ subject: rows.at(-1)?.subject })])}>
          Add topic
        </button>
      </div>

      <aside className="preview">
        <WeekSliders value={availability} onChange={setAvailability} />
        {canPreview && (
          <Timeline label="Preview of your schedule" today={today} examDate={examDate} topics={ready} sessions={preview} />
        )}
        <p aria-live="polite" className={missing > 0 ? 'notice' : 'muted'}>
          {ready.length === 0
            ? 'Name a topic to see your schedule take shape.'
            : missing > 0
              ? `${formatMinutes(missing)} won't fit before the exam. Add study time or move the date.`
              : 'Everything fits before the exam.'}
        </p>
        {create.error && <p role="alert" className="notice">{create.error.message}</p>}
        <button className="primary wide" disabled={create.isPending}>{create.isPending ? 'Creating…' : 'Create plan'}</button>
      </aside>
    </form>
  );
}
