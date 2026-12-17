/** Categorical slots defined in styles.css, in a colorblind-safe order. */
const SLOTS = 8;

/** Gives each subject a stable color, in syllabus order. Extra subjects share a neutral. */
export function subjectColors(topics: { subject: string }[]): Map<string, string> {
  const subjects = [...new Set(topics.map((topic) => topic.subject))];
  return new Map(subjects.map((subject, i) => [subject, i < SLOTS ? `var(--subject-${i + 1})` : 'var(--subject-other)']));
}
