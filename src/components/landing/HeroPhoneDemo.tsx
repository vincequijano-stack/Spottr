import { useEffect, useState } from 'react';
import { useInView, useReducedMotion } from './useInView';

/**
 * 5-stage (~7s) self-playing browser log preview:
 * 0 (0.0s): "Bench Press · 60 kg × 8" resting state
 * 1 (1.4s): Weight ticks to 62.5 kg
 * 2 (2.5s): "Log set" button presses
 * 3 (3.4s): "New personal record ⭐" badge pops in
 * 4 (4.6s): Animal progress bar fills → "Cheetah unlocked 🐆"
 */
const STAGE_TIMINGS_MS = [1400, 1100, 900, 1200, 2400] as const;

export function HeroPhoneDemo() {
  const reducedMotion = useReducedMotion();
  const [wrapRef, isOnScreen] = useInView<HTMLDivElement>({
    threshold: 0.1,
    rootMargin: '0px',
    once: false,
  });
  const [tabHidden, setTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  // With reduced motion, show final unlocked state statically
  const [stage, setStage] = useState<number>(() => (reducedMotion ? 4 : 0));

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setStage(4);
      return;
    }
    if (!isOnScreen || tabHidden) return;

    const delay = STAGE_TIMINGS_MS[stage] ?? 1400;
    const timer = window.setTimeout(() => {
      setStage((s) => (s + 1) % STAGE_TIMINGS_MS.length);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [stage, isOnScreen, tabHidden, reducedMotion]);

  const weightText = stage >= 1 ? '62.5' : '60';
  const isPressing = stage === 2;
  const showPr = stage >= 3;
  const cheetahUnlocked = stage >= 4;

  return (
    <div ref={wrapRef} className="hero-demo-stage">
      <p className="sr-only">
        Interactive browser preview showing a Bench Press set moving from 60 kg to 62.5 kg for 8
        reps, logging the set to earn a New personal record star, and unlocking the Cheetah animal
        tier with 3 of 3 weekly goal days completed.
      </p>

      {/* Compact frosted-glass browser HUD card (decorative) */}
      <div className="hero-hud-card" aria-hidden="true">
        <div className="hero-hud-card__bar">
          <span className="hero-hud-card__lights">
            <span />
            <span />
            <span />
          </span>
          <span className="hero-hud-card__url">spottr.fit/#log</span>
          <span className="hero-hud-card__spacer" />
        </div>

        <div className="hero-hud-card__body">
          <div className="hero-hud-card__lift-row">
            <strong className="hero-hud-card__lift">Bench Press</strong>
            <span className="hero-hud-card__sep">·</span>
            <span className={`hero-hud-card__metrics tnum ${stage === 1 ? 'is-tick' : ''}`}>
              {weightText} kg × 8
            </span>
          </div>

          <div className={`hero-hud-card__btn ${isPressing ? 'is-pressed' : ''}`}>
            {cheetahUnlocked ? 'Cheetah unlocked 🐆' : showPr ? 'New personal record ⭐' : 'Log set'}
          </div>

          <div className="hero-hud-card__week">
            <span className="hero-hud-card__week-label">Weekly goal</span>
            <div className="hero-hud-card__dots">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
                const done = i === 0 || i === 2 || i === 4;
                return (
                  <span key={i} className={`hero-hud-dot ${done ? 'is-done' : ''}`}>
                    {d}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
