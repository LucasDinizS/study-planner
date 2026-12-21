import { describe, expect, it } from 'vitest';
import { confidenceFromScore, parseQuestions } from '../src/index.ts';

describe('parseQuestions', () => {
  it('reads plain text in English and Portuguese', () => {
    const { questions, skipped } = parseQuestions(`
Q: Two plus two?
A) 3
B) 4
ANSWER: B
WHY: Count it.

P: Capital do Brasil?
A) Rio de Janeiro
B) Brasília
C) Salvador
RESPOSTA: b
PORQUÊ: Desde 1960.`);
    expect(skipped).toBe(0);
    expect(questions).toEqual([
      { prompt: 'Two plus two?', options: ['3', '4'], answer: 1, why: 'Count it.' },
      { prompt: 'Capital do Brasil?', options: ['Rio de Janeiro', 'Brasília', 'Salvador'], answer: 1, why: 'Desde 1960.' },
    ]);
  });

  it('copes with Markdown, numbering, citations and chatter', () => {
    const { questions } = parseQuestions(`Here are your questions!\r
**Q1: What do plants absorb?** [1]\r
- A) Carbon dioxide [2, 3]\r
- B) Helium\r
**Answer: A) Carbon dioxide**\r
* **Why:** They need it for photosynthesis [1-3].\r
Let me know if you want more.`);
    expect(questions).toEqual([
      { prompt: 'What do plants absorb?', options: ['Carbon dioxide', 'Helium'], answer: 0, why: 'They need it for photosynthesis.' },
    ]);
  });

  it('keeps questions that span several lines', () => {
    const { questions } = parseQuestions('Q: Read:\n"To be"\nWho wrote it?\nA) Shakespeare\nB) Camões\nANSWER: A');
    expect(questions[0]!.prompt).toBe('Read:\n"To be"\nWho wrote it?');
  });

  it('counts broken questions instead of guessing', () => {
    const { questions, skipped } = parseQuestions(`
Q: No answer?
A) x
B) y
Q: Answer out of range?
A) x
B) y
ANSWER: D
Q: Repeated options?
A) x
B) x
ANSWER: A
Q: One option?
A) x
ANSWER: A`);
    expect(questions).toEqual([]);
    expect(skipped).toBe(4);
  });

  it('returns nothing for unrelated text', () => {
    expect(parseQuestions('Dear diary, today I studied.')).toEqual({ questions: [], skipped: 0 });
  });
});

it.each([[0, 1], [1, 1], [2, 2], [3, 2], [4, 3], [5, 4]])('%i of 5 correct rates as %i', (correct, confidence) => {
  expect(confidenceFromScore(correct, 5)).toBe(confidence);
});
