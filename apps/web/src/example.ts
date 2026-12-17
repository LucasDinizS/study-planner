import type { TopicInput } from '@study-planner/shared';

export const EXAMPLE_AVAILABILITY = [0, 60, 90, 60, 90, 60, 150];

export const EXAMPLE_TOPICS: TopicInput[] = [
  { subject: 'Mathematics', name: 'Functions', difficulty: 3, estimatedMinutes: 300 },
  { subject: 'Mathematics', name: 'Probability', difficulty: 2, estimatedMinutes: 180 },
  { subject: 'Biology', name: 'Genetics', difficulty: 3, estimatedMinutes: 240 },
  { subject: 'Biology', name: 'Ecology', difficulty: 1, estimatedMinutes: 150 },
  { subject: 'History', name: 'Brazilian Republic', difficulty: 2, estimatedMinutes: 210 },
  { subject: 'Writing', name: 'Essay structure', difficulty: 2, estimatedMinutes: 180 },
];

export const EXAMPLE_DAYS = 48;
