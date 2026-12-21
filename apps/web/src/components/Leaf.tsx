import { weekdayOf, type IsoDate } from '@study-planner/shared';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n.tsx';


interface Props {
  date: IsoDate;
  className?: string;
  children?: ReactNode;
}

/** One page of a tear-off wall calendar. Sundays are printed in red, as tradition has it. */
export function Leaf({ date, className = '', children }: Props) {
  const { t } = useI18n();
  return (
    <div className={`leaf ${className}`}>
      <p className={`leaf-date${weekdayOf(date) === 0 ? ' sunday' : ''}`}>
        <span>{t.longMonth(date)}</span>
        <strong>{Number(date.slice(8))}</strong>
        <span>{t.longWeekday(date)}</span>
      </p>
      {children}
    </div>
  );
}
