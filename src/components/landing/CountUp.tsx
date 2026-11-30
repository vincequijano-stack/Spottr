import { useEffect, useState } from 'react';
import { useReducedMotion } from './useInView';

interface CountUpProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  active: boolean;
  durationMs?: number;
  className?: string;
}

function formatNum(val: number, decimals: number): string {
  return decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
}

/**
 * Counts up a numeric stat in under 1s while keeping the final value in the DOM
 * for screen readers at all times.
 */
export function CountUp({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  active,
  durationMs = 780,
  className = '',
}: CountUpProps) {
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState<number>(() => (reducedMotion ? value : 0));

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      return;
    }
    if (!active) return;

    let rafId = 0;
    const start = performance.now();
    const duration = Math.min(durationMs, 950);

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, value, durationMs, reducedMotion]);

  const finalText = `${prefix}${formatNum(value, decimals)}${suffix}`;
  const currentText = `${prefix}${formatNum(display, decimals)}${suffix}`;

  return (
    <span className={`count-up ${className}`.trim()}>
      <span className="sr-only">{finalText}</span>
      <span aria-hidden="true" className="tnum">
        {currentText}
      </span>
    </span>
  );
}
