import type { CSSProperties } from 'react';
import type { SubjectStyle } from '../subjects.ts';

const PATHS = [
  'M50 6a44 44 0 1 1 0 88a44 44 0 1 1 0-88z', // circle
  'M50 10L96 90H4z', // triangle
  'M10 10H90V90H10z', // square
  'M4 72a46 46 0 0 1 92 0z', // half circle
  'M50 4L96 50L50 96L4 50z', // diamond
  'M36 8H64V36H92V64H64V92H36V64H8V36H36z', // cross
  'M10 10H50a40 40 0 0 1 40 40V90H50a40 40 0 0 1-40-40z', // leaf
  'M28 8H72L94 50L72 92H28L6 50z', // hexagon
];

interface Props {
  subject?: SubjectStyle;
  /** Reviews are drawn in outline, new material is solid. */
  review?: boolean;
  style?: CSSProperties;
}

export function Shape({ subject, review = false, style }: Props) {
  return (
    <svg
      className={`shape${review ? ' review' : ''}`}
      viewBox="-5 -5 110 110"
      aria-hidden
      style={{ '--color': subject?.color, ...style } as CSSProperties}
    >
      <path d={PATHS[subject?.shape ?? 0]} />
    </svg>
  );
}
