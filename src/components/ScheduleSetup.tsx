import { useMemo, useState, type FormEvent } from 'react';
import { updateSettings } from '../db';
import {
  DAYS_OF_WEEK,
  formatDayList,
  getRestDays,
  normalizeWorkoutDays,
  type DayOfWeek,
} from '../lib';
import { IconArrowRight, IconCheck, SpottrMark } from './Icons';

interface ScheduleSetupProps {
  storageError?: string | null;
  onBackHome: () => void;
}

export function ScheduleSetup({ storageError, onBackHome }: ScheduleSetupProps) {
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const restDays = useMemo(() => getRestDays(selectedDays), [selectedDays]);
  const canProceed = selectedDays.length >= 1;

  const handleToggleDay = (day: DayOfWeek) => {
    setError(null);
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeWorkoutDays(selectedDays);
    if (normalized.length === 0) {
      setError('Pick at least one workout day to continue.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateSettings({
        weeklyGoal: normalized.length,
        workoutDays: normalized,
        scheduleConfigured: true,
      });
    } catch {
      setError('Could not save your schedule. Check that browser storage is available.');
      setSaving(false);
    }
  };

  return (
    <div className="schedule-gate">
      <header className="schedule-gate__header">
        <button
          type="button"
          className="brand-link brand-link--btn"
          onClick={onBackHome}
          title="Back to Spottr home page"
        >
          <SpottrMark size={28} className="brand-mark--neon" />
          <span className="brand-wordmark">
            SPO<span className="brand-wordmark__accent">TTR</span>
          </span>
        </button>

        <button type="button" className="btn btn--ghost btn--sm" onClick={onBackHome}>
          Home Page
        </button>
      </header>

      <main className="schedule-gate__main">
        <div className="schedule-gate__card">
          {storageError && (
            <div className="banner banner--error" role="alert" style={{ marginBottom: 20 }}>
              <strong>Browser storage unavailable:</strong> {storageError}
            </div>
          )}

          <div className="schedule-gate__intro">
            <span className="schedule-gate__eyebrow">Quick Setup · Under 10 seconds</span>
            <h1 className="schedule-gate__title">Set your weekly workout schedule</h1>
            <p className="schedule-gate__sub">
              Pick the days you plan to work out each week. Any day you don&apos;t pick
              automatically becomes a rest day.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="schedule-gate__form" noValidate>
            <section className="schedule-step" aria-labelledby="schedule-days-title">
              <div className="schedule-step__head">
                <div>
                  <h2 id="schedule-days-title" className="schedule-step__title">
                    Which days do you usually work out?
                  </h2>
                  <p className="schedule-step__desc">
                    Rest days are part of getting stronger.
                  </p>
                </div>
              </div>

              <div
                className="schedule-days-grid"
                role="group"
                aria-label="Choose your workout days from Monday to Sunday"
              >
                {DAYS_OF_WEEK.map((d) => {
                  const isWorkout = selectedDays.includes(d.day);
                  return (
                    <button
                      key={d.day}
                      type="button"
                      className={`schedule-day-btn ${isWorkout ? 'is-workout' : 'is-rest'}`}
                      onClick={() => handleToggleDay(d.day)}
                      aria-pressed={isWorkout}
                      aria-label={`${d.full}: ${isWorkout ? 'Workout day' : 'Rest day'}`}
                    >
                      <span className="schedule-day-btn__name">{d.short}</span>
                      <span className="schedule-day-btn__status">
                        {isWorkout ? (
                          <>
                            <IconCheck size={13} /> Workout
                          </>
                        ) : (
                          'Rest day'
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Live Schedule Breakdown */}
              <div className="schedule-summary" aria-label="Weekly schedule summary">
                <div className="schedule-summary__row">
                  <span className="schedule-summary__label">
                    Workout days ({selectedDays.length}{' '}
                    {selectedDays.length === 1 ? 'day' : 'days'} / week)
                  </span>
                  <strong className="schedule-summary__value schedule-summary__value--workout">
                    {selectedDays.length > 0 ? formatDayList(selectedDays) : 'Pick one or more days'}
                  </strong>
                </div>
                <div className="schedule-summary__row">
                  <span className="schedule-summary__label">
                    Rest days (automatic · {restDays.length})
                  </span>
                  <span className="schedule-summary__value schedule-summary__value--rest">
                    {restDays.length > 0 ? formatDayList(restDays) : 'None (training every day)'}
                  </span>
                </div>
              </div>
            </section>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <div className="schedule-gate__actions">
              <button
                type="submit"
                className="btn btn--primary btn--lg btn--full"
                disabled={!canProceed || saving}
              >
                {saving ? (
                  'Saving schedule...'
                ) : (
                  <>
                    Save Schedule &amp; Enter Workout Log <IconArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
