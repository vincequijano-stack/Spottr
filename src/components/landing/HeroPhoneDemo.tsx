import { useEffect, useState } from 'react';
import { IconCheck, IconDumbbell, IconPaw, IconStar, IconZap } from '../Icons';
import { useInView, useReducedMotion } from './useInView';

/**
 * 5-stage (~7s) self-playing browser log preview:
 * 0 (0.0s): "Bench Press · 60 kg × 8" pre-filled state
 * 1 (1.4s): Weight ticks up to 62.5 kg (+2.5 kg)
 * 2 (2.5s): "Log set" button presses
 * 3 (3.4s): "New PR" badge & "Set logged · New PR" confirmation
 * 4 (4.6s): Animal tier bar fills → "Cheetah unlocked"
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
  const e1rmText = stage >= 1 ? '79.2' : '76.0';
  const isTicking = stage === 1;
  const isPressing = stage === 2;
  const showPr = stage >= 3;
  const cheetahUnlocked = stage >= 4;
  const animalProgress = cheetahUnlocked ? 100 : stage >= 1 ? 90 : 78;

  return (
    <div ref={wrapRef} className="hero-demo-stage">
      <p className="sr-only">
        Interactive browser preview showing Bench Press pre-filled at 60 kg for 8 reps, stepping up
        to 62.5 kg, logging the set to earn a New personal record star, filling the animal tier bar
        to unlock Cheetah, and completing 3 of 3 weekly goal days.
      </p>

      <span className="hero-demo-corner hero-demo-corner--tr" aria-hidden="true" />
      <span className="hero-demo-corner hero-demo-corner--bl" aria-hidden="true" />

      {/* Tactical HUD browser preview card (decorative) */}
      <div className={`hero-hud-card ${showPr ? 'is-celebrating' : ''}`} aria-hidden="true">
        <div className="hero-hud-card__bar">
          <span className="hero-hud-card__lights">
            <span />
            <span />
            <span />
          </span>
          <span className="hero-hud-card__url">
            <span className="hero-hud-card__live-dot" />
            spottr.fit/#log
          </span>
          <span className="hero-hud-card__set-tag">SET 3</span>
        </div>

        <div className="hero-hud-card__body">
          <div className="hero-hud-card__head">
            <div className="hero-hud-card__lift-wrap">
              <span className="hero-hud-card__icon-box">
                <IconDumbbell size={18} />
              </span>
              <div className="hero-hud-card__lift-meta">
                <strong className="hero-hud-card__lift">Bench Press</strong>
                <span className="hero-hud-card__sub tnum">
                  Last: 60 kg × 8 · Est. 1RM {e1rmText} kg
                </span>
              </div>
            </div>
            <span
              className={`hero-hud-card__pill ${
                showPr ? 'is-pr' : isTicking ? 'is-tick' : ''
              }`}
            >
              {showPr ? (
                <>
                  <IconStar size={13} />
                  New PR
                </>
              ) : stage >= 1 ? (
                '+2.5 kg'
              ) : (
                'Pre-filled'
              )}
            </span>
          </div>

          <div className="hero-hud-card__inputs">
            <div className={`hero-hud-tile ${isTicking ? 'is-active' : ''}`}>
              <span className="hero-hud-tile__label">WEIGHT (KG)</span>
              <div className="hero-hud-tile__control">
                <span className="hero-hud-tile__step">−</span>
                <strong className="hero-hud-tile__val tnum">{weightText}</strong>
                <span className={`hero-hud-tile__step ${isTicking ? 'is-lit' : ''}`}>+</span>
              </div>
            </div>

            <div className="hero-hud-tile">
              <span className="hero-hud-tile__label">REPS</span>
              <div className="hero-hud-tile__control">
                <span className="hero-hud-tile__step">−</span>
                <strong className="hero-hud-tile__val tnum">8</strong>
                <span className="hero-hud-tile__step">+</span>
              </div>
            </div>
          </div>

          <div
            className={`hero-hud-card__btn ${isPressing ? 'is-pressed' : ''} ${
              cheetahUnlocked ? 'is-unlocked' : ''
            }`}
          >
            {cheetahUnlocked ? (
              <>
                <IconPaw size={17} />
                Cheetah unlocked
              </>
            ) : showPr ? (
              <>
                <IconCheck size={17} />
                Set logged · New PR
              </>
            ) : (
              <>
                <IconZap size={16} />
                Log set
              </>
            )}
          </div>

          <div className={`hero-hud-card__animal ${cheetahUnlocked ? 'is-unlocked' : ''}`}>
            <div className="hero-hud-card__animal-head">
              <span className="hero-hud-card__animal-title">
                <IconPaw size={14} />
                {cheetahUnlocked ? 'Cheetah · 62.5 kg' : 'Grey Wolf → Cheetah'}
              </span>
              <span className="hero-hud-card__animal-meta tnum">
                {cheetahUnlocked ? 'Tier 6 unlocked' : '2.5 kg to Cheetah'}
              </span>
            </div>
            <div className="hero-hud-card__meter">
              <div
                className="hero-hud-card__meter-fill"
                style={{ width: `${animalProgress}%` }}
              />
            </div>
          </div>

          <div className="hero-hud-card__week">
            <div className="hero-hud-card__week-head">
              <span className="hero-hud-card__week-label">Weekly goal</span>
              <span className="hero-hud-card__week-badge">3 / 3 days · Goal met</span>
            </div>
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
