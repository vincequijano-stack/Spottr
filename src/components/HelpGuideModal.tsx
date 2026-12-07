import { useEffect, useRef } from 'react';
import type { TrackerTab } from '../App';
import {
  IconChart,
  IconClose,
  IconDumbbell,
  IconHelp,
  IconPaw,
  IconSettings,
} from './Icons';

interface HelpGuideModalProps {
  open: boolean;
  activeTab: TrackerTab;
  onClose: () => void;
  onNavigate: (tab: TrackerTab) => void;
}

const GUIDE_SECTIONS: ReadonlyArray<{
  tab: TrackerTab;
  title: string;
  icon: typeof IconDumbbell;
  summary: string;
  tips: ReadonlyArray<string>;
}> = [
  {
    tab: 'log',
    title: 'Workout Log',
    icon: IconDumbbell,
    summary: 'Record each set in seconds between lifts — no sign-up needed.',
    tips: [
      'Pick a workout program or type any exercise name to start logging.',
      'Weight and reps auto-fill from your last set of that lift, so repeating a set takes one tap.',
      'Spottr flags every New Personal Record automatically. Made a typo? Tap Undo right away.',
    ],
  },
  {
    tab: 'history',
    title: 'Progress & History',
    icon: IconChart,
    summary: 'See how far you have come and track your weekly consistency.',
    tips: [
      'Switch between Daily Log, By Exercise, and Dashboard views to review past sessions.',
      'Toggle between Best Weight and Est. 1RM (an estimate of the heaviest weight you could lift for 1 rep).',
      'Weekly goals count training days Monday–Sunday — rest days are normal and never break a streak.',
    ],
  },
  {
    tab: 'animals',
    title: 'Animal Strength',
    icon: IconPaw,
    summary: 'Compare your heaviest set on each lift to an animal of similar weight.',
    tips: [
      'Every exercise unlocks its own animal tier based on your heaviest logged set.',
      'Check how much more weight you need to unlock the next animal, or download a share card.',
      'Animal weights are rough estimates meant purely for fun and motivation.',
    ],
  },
  {
    tab: 'settings',
    title: 'Settings & Backup',
    icon: IconSettings,
    summary: 'Customize your units, weekly schedule, and keep your data safe.',
    tips: [
      'Switch between kg and lb anytime — all saved lifts convert automatically.',
      'Adjust your weekly workout days whenever your routine changes.',
      'All data stays privately on this device. Export a JSON backup occasionally so you never lose your log.',
    ],
  },
];

export function HelpGuideModal({
  open,
  activeTab,
  onClose,
  onNavigate,
}: HelpGuideModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus to the close button so keyboard & screen-reader users land inside the dialog
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="help-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="help-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-guide-title"
        aria-describedby="help-guide-subtitle"
      >
        <div className="help-modal__header">
          <div className="help-modal__title-wrap">
            <span className="help-modal__badge" aria-hidden="true">
              <IconHelp size={20} />
            </span>
            <div>
              <h2 id="help-guide-title" className="help-modal__title">
                How to Use Spottr
              </h2>
              <p id="help-guide-subtitle" className="help-modal__subtitle">
                Quick guide to logging lifts, tracking progress, and keeping your data safe.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="icon-btn icon-btn--subtle help-modal__close"
            onClick={onClose}
            aria-label="Close help guide"
          >
            <IconClose size={20} />
          </button>
        </div>

        <div className="help-modal__body">
          <div className="help-modal__quickstart">
            <strong>Quick start (under 20 seconds):</strong> Open{' '}
            <button
              type="button"
              className="help-modal__inline-link"
              onClick={() => onNavigate('log')}
            >
              Workout Log
            </button>
            , choose an exercise, enter your weight and reps, and tap <strong>Log Set</strong>.
            Your next set is pre-filled for 1-tap logging.
          </div>

          <div className="help-modal__grid">
            {GUIDE_SECTIONS.map((section) => {
              const Icon = section.icon;
              const isCurrent = section.tab === activeTab;
              return (
                <section
                  key={section.tab}
                  className={`help-guide-card ${isCurrent ? 'is-current' : ''}`}
                >
                  <div className="help-guide-card__head">
                    <div className="help-guide-card__title-row">
                      <Icon size={18} className="help-guide-card__icon" />
                      <h3 className="help-guide-card__title">{section.title}</h3>
                      {isCurrent && <span className="tag tag--accent">Current tab</span>}
                    </div>
                    {!isCurrent && (
                      <button
                        type="button"
                        className="help-guide-card__jump"
                        onClick={() => onNavigate(section.tab)}
                      >
                        Open
                      </button>
                    )}
                  </div>
                  <p className="help-guide-card__summary">{section.summary}</p>
                  <ul className="help-guide-card__list">
                    {section.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>

        <div className="help-modal__footer">
          <p className="help-modal__note">
            No account needed — everything is saved locally in your browser.
          </p>
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
