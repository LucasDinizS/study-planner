import type { CSSProperties } from 'react';
import { formatMinutes, WEEKDAYS } from '../format.ts';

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
  const max = Math.max(240, ...value);
  return (
    <fieldset className="week">
      <legend>Study time per weekday</legend>
      {WEEKDAYS.map((day, index) => (
        <label key={day} style={{ '--level': value[index]! / max } as CSSProperties}>
          <span className="week-value">{value[index] ? formatMinutes(value[index]!).replace('min', 'm') : 'Off'}</span>
          <span className="week-track">
            <input
              type="range"
              min={0}
              max={max}
              step={5}
              value={value[index]}
              aria-label={`${day} study time`}
              aria-valuetext={value[index] ? formatMinutes(value[index]!) : 'Day off'}
              onChange={(event) => onChange(value.with(index, snap(event.target.valueAsNumber, value[index]!)))}
            />
          </span>
          <span aria-hidden>{day}</span>
        </label>
      ))}
    </fieldset>
  );
}
