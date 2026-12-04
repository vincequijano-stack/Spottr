import { formatWeight, toDisplay, type WeightUnit } from '../lib';

export interface ExerciseGraphSummaryItem {
  exerciseId: string;
  exerciseName: string;
  startWeightKg: number;
  currentWeightKg: number;
  weeksCount: number;
  changePct: number | null;
}

interface ExerciseSummaryChartProps {
  items: readonly ExerciseGraphSummaryItem[];
  unit: WeightUnit;
  onSelectExercise?: (exerciseId: string) => void;
}

export function ExerciseSummaryChart({
  items,
  unit,
  onSelectExercise,
}: ExerciseSummaryChartProps) {
  if (items.length === 0) {
    return (
      <div className="chart-empty" role="status">
        <p className="chart-empty__title">No exercise records to graph yet</p>
        <p className="chart-empty__sub">
          Log sets in Workout Log to see all your exercises compared here in graph form.
        </p>
      </div>
    );
  }

  const maxKg = Math.max(
    ...items.map((it) => Math.max(it.startWeightKg, it.currentWeightKg)),
    1
  );

  return (
    <div
      className="exercise-summary-chart"
      role="region"
      aria-label="All exercises strength summary graph"
    >
      <div className="exercise-summary-chart__legend" aria-hidden="true">
        <span className="chart-legend__item">
          <span className="legend-dot legend-dot--start" />
          Starting weight (Week 1)
        </span>
        <span className="chart-legend__item">
          <span className="legend-dot legend-dot--bar" />
          Current best weight
        </span>
      </div>

      <ul className="exercise-summary-chart__list">
        {items.map((item) => {
          const startPct = Math.max(4, Math.round((item.startWeightKg / maxKg) * 100));
          const currentPct = Math.max(4, Math.round((item.currentWeightKg / maxKg) * 100));
          const deltaKg = item.currentWeightKg - item.startWeightKg;
          const deltaVal = toDisplay(Math.abs(deltaKg), unit);
          const deltaFormatted = Number.isInteger(deltaVal)
            ? String(deltaVal)
            : deltaVal.toFixed(1);
          const hasGain = deltaKg > 0;

          return (
            <li key={item.exerciseId} className="exercise-summary-chart__item">
              <button
                type="button"
                className="exercise-summary-bar-btn"
                onClick={() => onSelectExercise?.(item.exerciseId)}
                aria-label={`${item.exerciseName}: started at ${formatWeight(item.startWeightKg, unit)}, current best ${formatWeight(item.currentWeightKg, unit)}${hasGain ? `, gained ${deltaFormatted} ${unit}` : ''}. Open weekly breakdown.`}
              >
                <div className="exercise-summary-bar-btn__top">
                  <strong className="exercise-summary-bar-btn__name">{item.exerciseName}</strong>
                  <div className="exercise-summary-bar-btn__values">
                    {hasGain ? (
                      <>
                        <span className="exercise-summary-bar-btn__from">
                          {formatWeight(item.startWeightKg, unit)} →{' '}
                          <strong>{formatWeight(item.currentWeightKg, unit)}</strong>
                        </span>
                        <span className="tag tag--accent">
                          +{deltaFormatted} {unit}
                          {item.changePct !== null && item.changePct > 0
                            ? ` (+${item.changePct}%)`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <span className="exercise-summary-bar-btn__from">
                        <strong>{formatWeight(item.currentWeightKg, unit)}</strong>
                        {item.weeksCount === 1 ? ' · Week 1' : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="exercise-summary-bar-track" aria-hidden="true">
                  <div
                    className="exercise-summary-bar-fill exercise-summary-bar-fill--current"
                    style={{ width: `${currentPct}%` }}
                  />
                  {hasGain && (
                    <div
                      className="exercise-summary-bar-fill exercise-summary-bar-fill--start"
                      style={{ width: `${startPct}%` }}
                    />
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
