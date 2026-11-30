import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ANIMAL_LADDER,
  getAnimal,
  tierStatus,
  type AnimalTier,
} from '../../lib';
import { useReducedMotion } from './useInView';

interface AnimalClimbingSectionProps {
  onWeightChange?: (kg: number) => void;
}

const SLIDER_MIN = 0;
const SLIDER_MAX = 400;
const SLIDER_STEP = 2.5;
const SLIDER_DEFAULT = 50;

function LockIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

interface AnimalPortraitProps {
  tier: AnimalTier;
  size: 'node' | 'result';
  locked?: boolean;
  alt?: string;
}

function AnimalPortrait({ tier, size, locked = false, alt = '' }: AnimalPortraitProps) {
  // Every animal uses the same emoji badge style so all tiers look consistent.
  return (
    <span
      className={`animal-badge animal-badge--${size} ${locked ? 'is-locked' : ''}`}
      aria-hidden={alt === '' ? true : undefined}
      role={alt !== '' ? 'img' : undefined}
      aria-label={alt !== '' ? alt : undefined}
    >
      <span className="animal-badge__emoji" aria-hidden="true">
        {tier.emoji}
      </span>
    </span>
  );
}

function formatKg(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function AnimalClimbingSection({ onWeightChange }: AnimalClimbingSectionProps = {}) {
  const reducedMotion = useReducedMotion();
  const [weightKg, setWeightKg] = useState<number>(SLIDER_DEFAULT);
  const [tierAnnouncement, setTierAnnouncement] = useState<string>('');

  const updateWeight = (kg: number) => {
    setWeightKg(kg);
    onWeightChange?.(kg);
  };

  const match = getAnimal(weightKg, ANIMAL_LADDER);
  const prevTierIdRef = useRef<string>(match.current.id);
  const pathRef = useRef<HTMLOListElement>(null);
  const nodeRefs = useRef<Record<string, HTMLLIElement | null>>({});

  // Announce ONLY when the matched animal tier actually changes
  useEffect(() => {
    if (match.current.id !== prevTierIdRef.current) {
      prevTierIdRef.current = match.current.id;
      const nextPart = match.next
        ? `${formatKg(match.kgToNext)} kg to ${match.next.name}.`
        : 'Top tier reached!';
      setTierAnnouncement(
        `You're strong as a ${match.current.name}! ${nextPart}`
      );
    }
  }, [match.current.id, match.current.name, match.kgToNext, match.next]);

  // Auto-scroll horizontal climbing path on mobile to keep current node visible
  useEffect(() => {
    const track = pathRef.current;
    const node = nodeRefs.current[match.current.id];
    if (!track || !node) return;
    if (track.scrollWidth <= track.clientWidth + 4) return;

    const targetLeft =
      node.offsetLeft - track.clientWidth / 2 + node.clientWidth / 2;
    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [match.current.id, reducedMotion]);

  const weightText = formatKg(weightKg);

  return (
    <div className="animal-climb-stack">
      {/* 1. "How strong are you?" Slider + Live Result Card */}
      <div className="animal-slider-card">
        <div className="animal-slider__top">
          <div>
            <h3 className="animal-slider__title">How strong are you?</h3>
            <p className="animal-slider__sub">
              Drag the slider to climb all {ANIMAL_LADDER.length} tiers and see what you unlock.
            </p>
          </div>
          <div className="animal-slider__readout" aria-hidden="true">
            <span className="animal-slider__readout-label">Your heaviest lift</span>
            <strong className="animal-slider__readout-val tnum">{weightText} kg</strong>
          </div>
        </div>

        <div className="animal-slider__control">
          <div className="animal-slider__label-row">
            <label htmlFor="landing-strength-slider" className="animal-slider__label">
              Your heaviest lift
            </label>
            <span className="animal-slider__value-pill tnum" aria-hidden="true">
              {weightText} kg
            </span>
          </div>
          <div className="strength-range-wrap">
            <div className="strength-range__ticks" aria-hidden="true">
              {ANIMAL_LADDER.map((tier) => (
                <span
                  key={tier.id}
                  className={`strength-range__tick ${weightKg >= tier.minKg ? 'is-reached' : ''}`}
                  style={{ '--tick-pos': `${(tier.minKg / SLIDER_MAX) * 100}%` } as CSSProperties}
                />
              ))}
            </div>
            <input
              id="landing-strength-slider"
              type="range"
              min={SLIDER_MIN}
              max={SLIDER_MAX}
              step={SLIDER_STEP}
              value={weightKg}
              onChange={(e) => updateWeight(Number(e.target.value))}
              className="strength-range"
              aria-valuetext={`${weightText} kilograms, ${match.current.name}`}
            />
          </div>
          <div className="animal-slider__range-ends" aria-hidden="true">
            <span>0 kg · Start</span>
            <span>400 kg · Top tier</span>
          </div>

          <div className="tier-jump" role="group" aria-label="Jump to an animal">
            {ANIMAL_LADDER.map((tier) => {
              const isCurrent = tier.id === match.current.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  className={`tier-jump__btn ${isCurrent ? 'is-current' : ''}`}
                  onClick={() => updateWeight(tier.minKg)}
                  aria-pressed={isCurrent}
                  aria-label={`Jump to ${tier.name}, ${tier.minKg} kilograms`}
                >
                  <span aria-hidden="true">{tier.emoji}</span>
                  <span className="tier-jump__kg tnum" aria-hidden="true">
                    {tier.minKg === 0 ? 'Start' : `${tier.minKg}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div key={match.current.id} className="animal-slider__result">
          <div className="animal-slider__media">
            <AnimalPortrait
              tier={match.current}
              size="result"
              alt={`${match.current.name} strength tier`}
            />
          </div>

          <div className="animal-slider__result-body">
            <p className="animal-slider__headline">
              You&apos;re strong as a <span className="text-accent">{match.current.name}</span>!
            </p>
            <p className="animal-slider__detail">
              Heaviest set {weightText} kg, about what a {match.current.name.toLowerCase()} weighs.
            </p>

            <div className="animal-slider__progress">
              <div className="animal-slider__progress-meta">
                <span className="tnum">
                  {match.current.minKg === 0 ? 'Start' : `${match.current.minKg} kg+`}
                </span>
                <span className="tnum">
                  {match.next
                    ? `${formatKg(match.kgToNext)} kg to ${match.next.name}`
                    : 'Top tier reached!'}
                </span>
              </div>
              <div className="animal-slider__bar" aria-hidden="true">
                <div
                  className="animal-slider__bar-fill"
                  style={{ transform: `scaleX(${match.progressPct / 100})` }}
                />
              </div>
            </div>
          </div>
        </div>

        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {tierAnnouncement}
        </p>

        {/* 2. Connected 13-Tier Climbing Path */}
        <div className="climb-path-wrap">
          <div className="climb-path-head">
            <span className="climb-path-head__label">
              All {ANIMAL_LADDER.length} tiers · Tier {match.tierIndex + 1} of {ANIMAL_LADDER.length}
            </span>
            <span className="climb-path-head__hint">Scroll path to explore</span>
          </div>

          <ol ref={pathRef} className="climb-path" aria-label="Animal strength climbing path">
            {ANIMAL_LADDER.map((tier, idx) => {
              const status = tierStatus(weightKg, tier, ANIMAL_LADDER);
              const isLocked = status === 'locked';
              const isCurrent = status === 'current';
              const isTop = idx === ANIMAL_LADDER.length - 1;
              const isConnectorFilled = idx < match.tierIndex;
              const statusWord = isCurrent ? 'reached, current tier' : status;
              const thresholdText = tier.minKg === 0 ? 'Start' : `${tier.minKg} kg`;
              const ariaThreshold =
                tier.minKg === 0 ? 'starting tier' : `${tier.minKg} kilograms`;

              return (
                <li
                  key={tier.id}
                  ref={(el) => {
                    nodeRefs.current[tier.id] = el;
                  }}
                  className={`climb-node is-${status} ${isTop ? 'is-top-tier' : ''}`}
                  aria-label={`${tier.name}, ${ariaThreshold}, ${statusWord}`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {idx < ANIMAL_LADDER.length - 1 && (
                    <span
                      className={`climb-node__line ${isConnectorFilled ? 'is-filled' : ''}`}
                      aria-hidden="true"
                    />
                  )}

                  <div className="climb-node__markers" aria-hidden="true">
                    {isCurrent ? (
                      <span className="climb-marker climb-marker--you">You</span>
                    ) : isTop ? (
                      <span className="climb-marker climb-marker--top">Top tier</span>
                    ) : (
                      <span className="climb-marker climb-marker--spacer" />
                    )}
                  </div>

                  <div className="climb-node__badge-wrap" aria-hidden="true">
                    <AnimalPortrait tier={tier} size="node" locked={isLocked} />
                    {isLocked && (
                      <span className="climb-node__lock-pip">
                        <LockIcon />
                      </span>
                    )}
                  </div>

                  <span className="climb-node__name">{tier.name}</span>
                  <span className="climb-node__kg tnum">{thresholdText}</span>
                  <span className="climb-node__state">
                    {isLocked ? (
                      <>
                        <LockIcon />
                        <span>Locked</span>
                      </>
                    ) : isCurrent ? (
                      <span>Unlocked</span>
                    ) : (
                      <span>Reached</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <p className="disclaimer-note">
        Animal comparisons are for fun and use rough body-weight estimates.
      </p>
    </div>
  );
}
