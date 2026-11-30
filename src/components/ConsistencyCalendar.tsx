import type { CalendarCell } from '../lib';

interface ConsistencyCalendarProps {
  cells: readonly CalendarCell[];
  compact?: boolean;
  selectedDateKey?: string | null;
  onSelectDate?: (dateKey: string) => void;
}

const DAY_ROWS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function ConsistencyCalendar({
  cells,
  compact = false,
  selectedDateKey = null,
  onSelectDate,
}: ConsistencyCalendarProps) {
  // Organize cells into columns of 7 (Monday -> Sunday)
  const columns: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    columns.push(cells.slice(i, i + 7));
  }

  const trainedDays = cells.filter((c) => c.setCount > 0).length;

  return (
    <div className={`calendar-block ${compact ? 'calendar-block--compact' : ''}`}>
      <div className="calendar-header">
        <span className="calendar-summary">
          <strong>{trainedDays}</strong> active {trainedDays === 1 ? 'day' : 'days'} in the last{' '}
          {columns.length} weeks
          {onSelectDate && trainedDays > 0 && ' · Click a lit day to inspect'}
        </span>
        <div className="calendar-scale" aria-hidden="true">
          <span>Rest</span>
          <span className="cal-cell cal-cell--0" />
          <span className="cal-cell cal-cell--1" />
          <span className="cal-cell cal-cell--2" />
          <span className="cal-cell cal-cell--3" />
          <span>Active</span>
        </div>
      </div>

      <div className="calendar-grid-wrap" role="region" aria-label="12-week workout consistency calendar">
        <div className="calendar-day-labels" aria-hidden="true">
          {DAY_ROWS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="calendar-columns">
          {columns.map((week, wIdx) => (
            <div className="calendar-col" key={wIdx}>
              {week.map((cell) => {
                const level =
                  cell.setCount === 0
                    ? 0
                    : cell.setCount <= 3
                      ? 1
                      : cell.setCount <= 7
                        ? 2
                        : 3;
                const isSelected = selectedDateKey === cell.key;
                const label = `${cell.dateLabel}: ${
                  cell.setCount === 0
                    ? 'Rest day'
                    : `${cell.setCount} ${cell.setCount === 1 ? 'set' : 'sets'}`
                }`;

                if (onSelectDate && cell.setCount > 0) {
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`cal-cell cal-cell--btn cal-cell--${level} ${
                        cell.isToday ? 'cal-cell--today' : ''
                      } ${isSelected ? 'cal-cell--selected' : ''}`}
                      title={label}
                      aria-label={label}
                      aria-pressed={isSelected}
                      onClick={() => onSelectDate(cell.key)}
                    />
                  );
                }

                return (
                  <div
                    key={cell.key}
                    className={`cal-cell cal-cell--${level} ${
                      cell.isToday ? 'cal-cell--today' : ''
                    } ${cell.isFuture ? 'cal-cell--future' : ''}`}
                    title={label}
                    aria-label={label}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
