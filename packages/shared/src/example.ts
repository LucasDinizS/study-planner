import type { Language, TopicInput } from './schemas.ts';

export const EXAMPLE_AVAILABILITY = [0, 60, 90, 60, 90, 60, 150];
export const EXAMPLE_DAYS = 41;

const NAMES: Record<Language, [subject: string, name: string][]> = {
  en: [
    ['Mathematics', 'Functions'],
    ['Mathematics', 'Probability'],
    ['Biology', 'Genetics'],
    ['Biology', 'Ecology'],
    ['History', 'Brazilian Republic'],
    ['Writing', 'Essay structure'],
  ],
  pt: [
    ['Matemática', 'Funções'],
    ['Matemática', 'Probabilidade'],
    ['Biologia', 'Genética'],
    ['Biologia', 'Ecologia'],
    ['História', 'Brasil República'],
    ['Redação', 'Estrutura do texto'],
  ],
};

const EFFORT = [
  { difficulty: 3, estimatedMinutes: 300 },
  { difficulty: 2, estimatedMinutes: 180 },
  { difficulty: 3, estimatedMinutes: 240 },
  { difficulty: 1, estimatedMinutes: 150 },
  { difficulty: 2, estimatedMinutes: 210 },
  { difficulty: 2, estimatedMinutes: 180 },
];

export const exampleTopics = (language: Language): TopicInput[] =>
  NAMES[language].map(([subject, name], i) => ({ subject, name, ...EFFORT[i]! }));
