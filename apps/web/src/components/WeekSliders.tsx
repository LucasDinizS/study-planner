import type { CSSProperties } from 'react';
import { useI18n } from '../i18n.tsx';

interface Props {
  value: number[];
  onChange: (value: number[]) => void;
}

/** The API accepts a day off or at least 20 minutes, so jump over the gap in the direction of travel. */
const snap = (minutes: number, previous: number) => {
  if (minutes >= 20) return minutes;
  return minutes < previous ? 0 : 20;
};

export function WeekSliders({ value, onChange }: Props) {
  const { t } = useI18n();
  const max = Math.max(240, ...value);
  return (
    <fieldset className="week">
      <legend>{t.studyTime}</legend>
      {t.weekdays.map((day, index) => (
        <label key={day} style={{ '--level': value[index]! / max } as CSSProperties}>
          <span className="week-value">{value[index] ? t.minutes(value[index]!).replace('min', 'm') : t.off}</span>
          <span className="week-track">
            <input
              type="range"
              min={0}
              max={max}
              step={5}
              value={value[index]}
              aria-label={t.weekdayTime(day)}
              aria-valuetext={value[index] ? t.minutes(value[index]!) : t.dayOff}
              onChange={(event) => onChange(value.with(index, snap(event.target.valueAsNumber, value[index]!)))}
            />
          </span>
          <span aria-hidden>{day}</span>
        </label>
      ))}
    </fieldset>
  );
}
