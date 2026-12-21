import type { QuestionInput } from './schemas.ts';

export const QUIZ_LENGTH = 5;

/** Turns a quiz score into the recall rating that spaces the next review. */
export function confidenceFromScore(correct: number, total: number): number {
  const score = correct / total;
  if (score === 1) return 4;
  if (score >= 0.7) return 3;
  return score >= 0.4 ? 2 : 1;
}

const clean = (line: string) =>
  line
    .replace(/\*\*|__|`/g, '')
    .replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, '') // citation marks such as [1] or [2, 3]
    .replace(/^\s*(?:[-*•>]|#+)\s+/, '')
    .trim();

const QUESTION = /^(?:\d+\s*[.)]\s*)?(?:Q|P|Question|Pergunta)\s*\d*\s*[:.)]\s*(.+)$/i;
const OPTION = /^([A-E])\s*[).:]\s*(.+)$/;
const ANSWER = /^(?:Answer|Resposta)\s*:\s*\(?([A-E])\b/i;
const WHY = /^(?:Why|Porqu[eê]|Por qu[eê])\s*:\s*(.+)$/i;

/**
 * Reads questions written as plain text, by a person or by an AI assistant:
 *
 *     Q: What do producers do?
 *     A) Make their own food
 *     B) Eat other organisms
 *     ANSWER: A
 *     WHY: They use light to build organic matter.
 *
 * Forgiving about Markdown, citation marks and language. Incomplete questions are counted, not guessed.
 */
export function parseQuestions(text: string): { questions: QuestionInput[]; skipped: number } {
  const questions: QuestionInput[] = [];
  let skipped = 0;
  let draft: { prompt: string; options: string[]; answer: number; why: string } | null = null;

  const finish = () => {
    if (!draft) return;
    const { prompt, options, answer, why } = draft;
    const distinct = new Set(options).size === options.length;
    if (options.length >= 2 && distinct && answer >= 0 && answer < options.length) {
      questions.push({ prompt, options, answer, ...(why && { why }) });
    } else {
      skipped += 1;
    }
    draft = null;
  };

  for (const line of text.split('\n').map(clean)) {
    const option = OPTION.exec(line);
    const answer = ANSWER.exec(line);
    const why = WHY.exec(line);
    const question = QUESTION.exec(line);
    if (question) {
      finish();
      draft = { prompt: question[1]!, options: [], answer: -1, why: '' };
    } else if (!draft) {
      continue;
    } else if (answer) {
      draft.answer = answer[1]!.toUpperCase().charCodeAt(0) - 65;
    } else if (why) {
      draft.why = why[1]!;
    } else if (option && option[1]!.charCodeAt(0) - 65 === draft.options.length) {
      draft.options.push(option[2]!);
    } else if (line && draft.options.length === 0) {
      draft.prompt += `\n${line}`; // a question may span several lines
    }
  }
  finish();
  return { questions, skipped };
}
