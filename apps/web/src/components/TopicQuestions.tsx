import { parseQuestions, type PlanView, type QuestionView, type TopicView } from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.ts';
import { errorText, useI18n } from '../i18n.tsx';
import { Quiz } from './Quiz.tsx';

const MAX_AT_ONCE = 50;
const LETTERS = 'ABCDE';

/** A topic's question bank: practice it, read it, and add questions written elsewhere. */
export function TopicQuestions({ plan, topic, onClose }: { plan: PlanView; topic: TopicView; onClose: () => void }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const root = useRef<HTMLElement>(null);
  const [practicing, setPracticing] = useState(false);
  const key = ['questions', topic.id];
  const questions = useQuery({ queryKey: key, queryFn: () => api.listQuestions(plan.id, topic.id) });

  useEffect(() => {
    root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    root.current?.focus({ preventScroll: true });
  }, [topic.id]);

  const changed = (list: QuestionView[]) => {
    queryClient.setQueryData(key, list);
    // The plan shows how many questions each topic has.
    void queryClient.invalidateQueries({ queryKey: ['plan', plan.id] });
  };
  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.deleteQuestion(plan.id, topic.id, id);
      return (questions.data ?? []).filter((question) => question.id !== id);
    },
    onSuccess: changed,
  });

  const count = questions.data?.length ?? topic.questionCount;

  return (
    <section className="topic-questions" ref={root} tabIndex={-1} aria-labelledby="topic-questions-title">
      <div className="section-head">
        <h3 id="topic-questions-title">{topic.name} <span className="muted">{t.questionCount(count)}</span></h3>
        <div className="actions">
          {count > 0 && !practicing && (
            <button className="primary" onClick={() => setPracticing(true)}>{t.practice}</button>
          )}
          <button className="quiet" onClick={onClose}>{t.close}</button>
        </div>
      </div>

      {practicing && <Quiz key={topic.id} plan={plan} topic={topic} onClose={() => setPracticing(false)} />}

      {questions.error && <p role="alert" className="notice">{errorText(t, questions.error)}</p>}
      {remove.error && <p role="alert" className="notice">{errorText(t, remove.error)}</p>}
      {questions.data?.length === 0 && <p className="muted">{t.noQuestionsYet}</p>}
      {!practicing && questions.data && questions.data.length > 0 && (
        <ol className="question-bank">
          {questions.data.map((question) => (
            <li key={question.id}>
              <p className="quiz-prompt">{question.prompt}</p>
              <ul>
                {question.options.map((option, i) => (
                  <li key={i} className={i === question.answer ? 'right' : undefined}>
                    <b>{LETTERS[i]}</b> {option}
                    {i === question.answer && <span className="sr-only"> ({t.correctAnswer})</span>}
                  </li>
                ))}
              </ul>
              {question.why && <p className="muted">{question.why}</p>}
              <button
                className="quiet"
                aria-label={t.deleteQuestion}
                title={t.deleteQuestion}
                disabled={remove.isPending}
                onClick={() => remove.mutate(question.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ol>
      )}

      <AddQuestions plan={plan} topic={topic} onAdded={changed} />
    </section>
  );
}

function AddQuestions({ plan, topic, onAdded }: { plan: PlanView; topic: TopicView; onAdded: (list: QuestionView[]) => void }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseQuestions(text), [text]);
  const prompt = t.aiPrompt(topic.name, topic.subject);
  const add = useMutation({
    mutationFn: () => api.addQuestions(plan.id, topic.id, parsed.questions),
    onSuccess: (list) => {
      setText('');
      onAdded(list);
    },
  });

  const copy = async () => {
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const tooMany = parsed.questions.length > MAX_AT_ONCE;

  return (
    <div className="add-questions">
      <div className="ai-prompt">
        <h4>{t.promptTitle}</h4>
        <p className="muted">{t.promptText}</p>
        <pre>{prompt}</pre>
        <button type="button" onClick={copy}>{copied ? t.copied : t.copyPrompt}</button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed.questions.length && !tooMany) add.mutate();
        }}
      >
        <h4>{t.addQuestions}</h4>
        <p className="muted" id="paste-hint">{t.pasteHint}</p>
        <pre className="format-example" aria-hidden>{t.formatExample}</pre>
        <label>
          <span className="sr-only">{t.pasteLabel}</span>
          <textarea
            rows={8}
            value={text}
            aria-describedby="paste-hint paste-status"
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <p id="paste-status" aria-live="polite" className={tooMany || parsed.skipped ? 'notice' : 'muted'}>
          {text.trim() && (tooMany ? t.tooManyAtOnce : t.found(parsed.questions.length, parsed.skipped))}
        </p>
        {add.error && <p role="alert" className="notice">{errorText(t, add.error)}</p>}
        <button className="primary" disabled={!parsed.questions.length || tooMany || add.isPending}>
          {t.addFound(parsed.questions.length)}
        </button>
      </form>
    </div>
  );
}
