import { weekdayOf, type IsoDate } from '@study-planner/shared';
import type { ReactNode } from 'react';

const part = (date: IsoDate, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

interface Props {
  date: IsoDate;
  className?: string;
  children?: ReactNode;
}

/** One page of a tear-off wall calendar. Sundays are printed in red, as tradition has it. */
export function Leaf({ date, className = '', children }: Props) {
  return (
    <div className={`leaf ${className}`}>
      <p className={`leaf-date${weekdayOf(date) === 0 ? ' sunday' : ''}`}>
        <span>{part(date, { month: 'long' })}</span>
        <strong>{part(date, { day: 'numeric' })}</strong>
        <span>{part(date, { weekday: 'long' })}</span>
      </p>
      {children}
    </div>
  );
}
