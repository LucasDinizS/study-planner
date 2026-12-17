export interface SubjectStyle {
  color: string;
  /** Index into the shapes drawn by Shape.tsx. */
  shape: number;
}

/** Categorical slots defined in styles.css, in a colorblind-safe order. */
const SLOTS = 8;

/** Gives each subject a stable color and shape, in syllabus order. Extra subjects share a neutral. */
export function subjectStyles(topics: { subject: string }[]): Map<string, SubjectStyle> {
  const subjects = [...new Set(topics.map((topic) => topic.subject))];
  return new Map(
    subjects.map((subject, i) => [
      subject,
      i < SLOTS ? { color: `var(--subject-${i + 1})`, shape: i } : { color: 'var(--subject-other)', shape: 0 },
    ]),
  );
}
