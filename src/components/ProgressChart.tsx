import { useState } from 'react';
import { formatWeight, toDisplay, type ChartPoint, type WeightUnit } from '../lib';

interface ProgressChartProps {
  sessions: readonly ChartPoint[];
  metric: 'weight' | 'e1rm';
  unit: WeightUnit;
  exerciseName: string;
  isSample?: boolean;
}

export function ProgressChart({
  sessions,
  metric,
  unit,
  exerciseName,
  isSample = false,
}: ProgressChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (sessions.length === 0) {
    return (
      <div className="chart-empty" role="status">
        <p className="chart-empty__title">No sessions logged for {exerciseName} yet</p>
        <p className="chart-empty__sub">
          Log your first set to establish your starting point and track every personal record.
        </p>
      </div>
    );
  }

  if (sessions.length === 1) {
    const first = sessions[0];
    const valueKg = metric === 'weight' ? first.bestWeightKg : first.bestE1rmKg;
    return (
      <div className="chart-starting-point" role="region" aria-label={`${exerciseName} starting point`}>
        <p className="starting-point__label">
          {first.label ? `${first.label} starting point` : 'Your starting point'}
        </p>
        <div className="starting-point__value">{formatWeight(valueKg, unit)}</div>
        <p className="starting-point__meta">
          Logged on{' '}
          {new Date(first.timestamp).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}{' '}
          · {first.totalSets} {first.totalSets === 1 ? 'set' : 'sets'}
        </p>
        <div className="starting-point__track" aria-hidden="true">
          <span className="starting-point__dot" />
          <span className="starting-point__line" />
          <span className="starting-point__next">Next update</span>
        </div>
        <p className="starting-point__hint">
          Update this lift&apos;s weight in Daily Records or log next week to see your progression
          curve take shape.
        </p>
      </div>
    );
  }

  const values = sessions.map((s) =>
    toDisplay(metric === 'weight' ? s.bestWeightKg : s.bestE1rmKg, unit)
  );
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const pad = Math.max((maxVal - minVal) * 0.18, unit === 'kg' ? 2.5 : 5);
  const yMin = Math.max(0, Math.floor((minVal - pad) / 5) * 5);
  const yMax = Math.ceil((maxVal + pad) / 5) * 5 || maxVal + 10;
  const ySpan = Math.max(1, yMax - yMin);

  const width = 680;
  const height = 260;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 36;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = sessions.map((s, i) => {
    const x =
      sessions.length === 1
        ? padLeft + plotW / 2
        : padLeft + (i / (sessions.length - 1)) * plotW;
    const val = values[i];
    const y = padTop + plotH - ((val - yMin) / ySpan) * plotH;
    const isPr = metric === 'weight' ? s.isWeightPr : s.isE1rmPr;
    return { x, y, val, session: s, isPr };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const yTicks = [yMin, Math.round((yMin + yMax) / 2), yMax];
  const focused = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  const getPointLabel = (s: ChartPoint) =>
    s.label ??
    new Date(s.timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });

  return (
    <div className="chart-wrap">
      <div className="chart-readout" aria-live="polite">
        <div>
          <span className="chart-readout__label">
            {isSample ? 'Sample session' : getPointLabel(focused.session)} ·{' '}
            {new Date(focused.session.timestamp).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}
          </span>
          <strong className="chart-readout__val">
            {focused.val} {unit}
          </strong>
        </div>
        {focused.isPr && (
          <span className="tag tag--accent">★ Personal record</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="progress-svg"
        role="img"
        aria-label={`${exerciseName} ${metric === 'weight' ? 'best weight' : 'estimated 1RM'} progression chart across ${sessions.length} sessions`}
      >
        <defs>
          <linearGradient id={`spottr-area-${metric}-${isSample ? 's' : 'r'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = padTop + plotH - ((tick - yMin) / ySpan) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                className="chart-grid-line"
              />
              <text x={padLeft - 10} y={y + 4} textAnchor="end" className="chart-axis-text">
                {tick}
              </text>
            </g>
          );
        })}

        <path
          d={areaPath}
          fill={`url(#spottr-area-${metric}-${isSample ? 's' : 'r'})`}
          className="chart-area-path"
        />
        <path d={linePath} fill="none" className="chart-line-path" />

        {coords.map((pt, idx) => {
          const showXLabel =
            idx === 0 ||
            idx === coords.length - 1 ||
            (coords.length <= 7) ||
            idx % Math.ceil(coords.length / 5) === 0;
          const isSelected = activeIdx === idx;
          return (
            <g
              key={pt.session.dateKey}
              className="chart-point-group"
              tabIndex={0}
              role="button"
              aria-label={`${getPointLabel(pt.session)}: ${pt.val} ${unit}${pt.isPr ? ', Personal Record' : ''}`}
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onBlur={() => setActiveIdx(null)}
            >
              <circle cx={pt.x} cy={pt.y} r={16} fill="transparent" />
              {pt.isPr ? (
                <g transform={`translate(${pt.x}, ${pt.y})`}>
                  <circle r={isSelected ? 9 : 7} className="chart-pr-halo" />
                  <path
                    d="M0 -6 L1.7 -1.8 L6 -1.8 L2.5 0.9 L3.8 5.2 L0 2.6 L-3.8 5.2 L-2.5 0.9 L-6 -1.8 L-1.7 -1.8 Z"
                    className="chart-pr-star"
                  />
                </g>
              ) : (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 6 : 4.2}
                  className="chart-dot"
                />
              )}
              {showXLabel && (
                <text
                  x={pt.x}
                  y={height - 10}
                  textAnchor="middle"
                  className="chart-axis-text"
                >
                  {getPointLabel(pt.session)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="chart-legend">
        <span className="chart-legend__item">
          <span className="legend-dot legend-dot--line" aria-hidden="true" />
          {metric === 'weight' ? 'Best weight per session' : 'Estimated 1RM (Epley)'}
        </span>
        <span className="chart-legend__item">
          <span className="legend-star" aria-hidden="true">★</span>
          New personal record
        </span>
      </div>
    </div>
  );
}
