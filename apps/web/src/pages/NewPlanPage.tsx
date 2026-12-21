import {
  addDays,
  buildSchedule,
  createPlanSchema,
  daysBetween,
  EXAMPLE_AVAILABILITY,
  EXAMPLE_DAYS,
  exampleTopics,
  todayIn,
  topicInputSchema,
  type CreatePlanInput,
  type TopicInput,
} from '@study-planner/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Timeline } from '../components/Timeline.tsx';
import { Shape } from '../components/Shape.tsx';
import { WeekSliders } from '../components/WeekSliders.tsx';
import { errorText, useI18n } from '../i18n.tsx';
import { api } from '../api.ts';
import { createPlan } from '../session.ts';
import { subjectStyles } from '../subjects.ts';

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
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = todayIn(timeZone);
  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState(addDays(today, 30));
  const [availability, setAvailability] = useState([0, 60, 60, 60, 60, 60, 120]);
  const [topics, setTopics] = useState<TopicRow[]>([newRow()]);
  const styles = subjectStyles(topics);

  const create = useMutation({
    mutationFn: (input: CreatePlanInput) => createPlan(queryClient, () => api.createPlan(input)),
    onSuccess: (plan) => navigate(`/plans/${plan.id}`),
  });

  const updateTopic = (id: string, change: Partial<TopicInput>) =>
    setTopics((rows) => rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  const fillExample = () => {
    setName('ENEM');
    setExamDate(addDays(today, EXAMPLE_DAYS));
    setAvailability(EXAMPLE_AVAILABILITY);
    setTopics(exampleTopics(language).map(newRow));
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
        <h1>{t.newPlan}</h1>
        <button type="button" onClick={fillExample}>{t.fillExample}</button>
      </div>

      <div className="new-plan-form">
        <div className="exam-fields">
          <label>
            <span>{t.examName}</span>
            <input required maxLength={120} placeholder="ENEM" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            <span>{t.examDate}</span>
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

        <h2>{t.topics}</h2>
        <div className="topic-rows">
          {topics.map((topic) => (
            <div className="topic-row" key={topic.id}>
              <Shape subject={topic.subject ? styles.get(topic.subject) : undefined} />
              <label>
                <span>{t.subject}</span>
                <input required maxLength={120} value={topic.subject} onChange={(e) => updateTopic(topic.id, { subject: e.target.value })} />
              </label>
              <label>
                <span>{t.topic}</span>
                <input required maxLength={120} value={topic.name} onChange={(e) => updateTopic(topic.id, { name: e.target.value })} />
              </label>
              <label>
                <span>{t.difficulty}</span>
                <select value={topic.difficulty} onChange={(e) => updateTopic(topic.id, { difficulty: Number(e.target.value) })}>
                  {t.difficulties.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
                </select>
              </label>
              <label>
                <span>{t.minutesLabel}</span>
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
                aria-label={t.removeTopic(topic.name)}
                onClick={() => setTopics((rows) => rows.filter((row) => row.id !== topic.id))}
              >
                {t.remove}
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setTopics((rows) => [...rows, newRow({ subject: rows.at(-1)?.subject })])}>
          {t.addTopic}
        </button>
      </div>

      <aside className="preview">
        <WeekSliders value={availability} onChange={setAvailability} />
        {canPreview && (
          <Timeline label={t.previewLabel} today={today} examDate={examDate} topics={ready} sessions={preview} />
        )}
        <p aria-live="polite" className={missing > 0 ? 'notice' : 'muted'}>
          {ready.length === 0
            ? t.nameATopic
            : missing > 0
              ? t.wontFit(missing)
              : t.everythingFits}
        </p>
        {create.error && <p role="alert" className="notice">{errorText(t, create.error)}</p>}
        <button className="primary wide" disabled={create.isPending}>{create.isPending ? t.creating : t.createPlan}</button>
      </aside>
    </form>
  );
}
