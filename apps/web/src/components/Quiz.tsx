import type { PlanView, QuizResult, TopicView } from '@study-planner/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api.ts';
import { errorText, useI18n } from '../i18n.tsx';

interface Props {
  plan: PlanView;
  topic: TopicView;
  /** The review this quiz settles. Without it, the quiz is practice. */
  sessionId?: string;
  onClose: () => void;
}

const LETTERS = 'ABCDE';

export function Quiz({ plan, topic, sessionId, onClose }: Props) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [round, setRound] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const resultRef = useRef<HTMLDivElement>(null);

  const quiz = useQuery({
    queryKey: ['quiz', topic.id, round],
    queryFn: () => api.drawQuiz(plan.id, topic.id),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const submit = useMutation({
    mutationFn: () =>
      api.submitQuiz(plan.id, topic.id, {
        sessionId,
        answers: quiz.data!.map(({ id }) => ({ questionId: id, option: answers[id]! })),
      }),
    onSuccess: ({ plan: updated }) => {
      if (!updated) return;
      queryClient.setQueryData(['plan', plan.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
  });
  const result = submit.data;

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  const again = () => {
    submit.reset();
    setAnswers({});
    setRound((n) => n + 1);
  };

  const questions = quiz.data ?? [];
  const left = questions.filter(({ id }) => answers[id] === undefined).length;

  return (
    <form
      className="quiz"
      aria-label={t.quizTitle(topic.name)}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!left) submit.mutate();
      }}
    >
      {quiz.isPending && <p className="muted">{t.loadingQuiz}</p>}
      {quiz.error && <p role="alert" className="notice">{errorText(t, quiz.error)}</p>}

      <ol className="quiz-questions">
        {questions.map((question, index) => {
          const graded = result?.answers.find((answer) => answer.id === question.id);
          return (
            <li key={question.id}>
              <fieldset disabled={!!result}>
                <legend>
                  <small>{t.questionOf(index + 1, questions.length)}</small>
                  <span className="quiz-prompt">{question.prompt}</span>
                </legend>
                {question.options.map((option, i) => {
                  const state = graded && (i === graded.answer ? 'right' : i === answers[question.id] ? 'wrong' : '');
                  return (
                    <label key={i} className={`option ${state || ''}`}>
                      <input
                        type="radio"
                        name={question.id}
                        checked={answers[question.id] === i}
                        onChange={() => setAnswers((current) => ({ ...current, [question.id]: i }))}
                      />
                      <b aria-hidden>{LETTERS[i]}</b>
                      <span>{option}</span>
                      {state === 'right' && <small className="sr-only">{t.correctAnswer}</small>}
                      {state === 'wrong' && <small className="sr-only">{t.yourAnswer}</small>}
                    </label>
                  );
                })}
                {graded?.why && <p className="quiz-why">{graded.why}</p>}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {submit.error && <p role="alert" className="notice">{errorText(t, submit.error)}</p>}
      {result ? (
        <div className="quiz-result" ref={resultRef} tabIndex={-1}>
          <p className="quiz-score">{t.score(result.correct, result.answers.length)}</p>
          <p>{summary(t, result, topic.id)}</p>
          <div className="actions">
            {!sessionId && <button type="button" className="primary" onClick={again}>{t.tryAgain}</button>}
            <button type="button" onClick={onClose}>{t.close}</button>
          </div>
        </div>
      ) : (
        questions.length > 0 && (
          <div className="quiz-submit">
            <button className="primary" disabled={left > 0 || submit.isPending}>{t.checkAnswers}</button>
            <button type="button" className="quiet" onClick={onClose}>{t.close}</button>
            {left > 0 && <span className="muted">{t.answerAll(left)}</span>}
          </div>
        )
      )}
    </form>
  );
}

function summary(t: ReturnType<typeof useI18n>['t'], result: QuizResult, topicId: string) {
  if (!result.plan) return t.practiceOnly;
  const rated = t.ratedAs(t.recall[result.confidence - 1]!);
  const next = result.plan.sessions.find(
    (session) => session.topicId === topicId && session.kind === 'review' && session.status === 'planned',
  );
  return `${rated} ${next ? t.nextReviewOn(next.date) : t.noMoreReviews}`;
}
