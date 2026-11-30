import { useEffect, useMemo, useState } from 'react';
import type { Exercise, UserSettings, WorkoutSet } from '../db';
import {
  ANIMAL_LADDER,
  analyzeStrengthProfile,
  formatWeight,
  type AnimalMatch,
} from '../lib';
import { AnimalVisual } from '../components/AnimalArt';
import {
  IconArrowRight,
  IconChart,
  IconCheck,
  IconDownload,
  IconRepeat,
  IconShare,
} from '../components/Icons';

interface AnimalsPageProps {
  exercises: Exercise[];
  sets: WorkoutSet[];
  settings: UserSettings;
  loading: boolean;
  onNavigate: (tab: 'log' | 'history' | 'animals' | 'settings') => void;
}

function drawShareCardCanvas(
  exerciseName: string,
  heaviestLabel: string,
  match: AnimalMatch,
  nextLabel: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Background
  ctx.fillStyle = '#0E0F0E';
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle editorial border
  ctx.strokeStyle = '#272B26';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 984, 984);

  // Subtle top accent bar
  ctx.fillStyle = '#B8F34A';
  ctx.fillRect(48, 48, 984, 10);

  // Brand header
  ctx.fillStyle = '#F4F4F1';
  ctx.font = '700 34px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText('SPOTTR', 96, 138);

  ctx.fillStyle = '#A1A69E';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Animal Strength', 96, 176);

  // Emoji centerpiece
  ctx.font = '180px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(match.current.emoji, 540, 420);

  // Exercise label
  ctx.fillStyle = '#A1A69E';
  ctx.font = '600 28px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(exerciseName, 540, 510);

  // Main headline
  ctx.fillStyle = '#F4F4F1';
  ctx.font = '700 64px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(`You're strong as a ${match.current.name}!`, 540, 598);

  // Subtext
  ctx.fillStyle = '#A1A69E';
  ctx.font = '500 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `Heaviest set ${heaviestLabel}, about what a ${match.current.name.toLowerCase()} weighs.`,
    540,
    666
  );

  // Progress bar
  const barX = 180;
  const barY = 740;
  const barW = 720;
  const barH = 20;
  ctx.fillStyle = '#1F221F';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = '#B8F34A';
  ctx.fillRect(barX, barY, Math.max(24, (barW * match.progressPct) / 100), barH);

  ctx.fillStyle = '#F4F4F1';
  ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(nextLabel, 540, 815);

  // Disclaimer
  ctx.fillStyle = '#7C827A';
  ctx.font = '400 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Animal comparisons are for fun and use rough body-weight estimates.',
    540,
    972
  );

  return canvas;
}

export function AnimalsPage({
  exercises,
  sets,
  settings,
  loading,
  onNavigate,
}: AnimalsPageProps) {
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisNote, setAnalysisNote] = useState<string | null>(null);

  const unit = settings.unit;

  // Step 1: Analyze all logged lifts and weights from Progress & History
  const profile = useMemo(
    () => analyzeStrengthProfile(exercises, sets, ANIMAL_LADDER),
    [exercises, sets]
  );

  const liftAnimals = profile.lifts;

  // Keep selected lift in sync with analyzed lifts
  useEffect(() => {
    if (selectedExerciseId && liftAnimals.some((l) => l.exerciseId === selectedExerciseId)) {
      return;
    }
    if (profile.strongestLift) {
      setSelectedExerciseId(profile.strongestLift.exerciseId);
    } else if (exercises.length > 0) {
      setSelectedExerciseId(exercises[0].id);
    }
  }, [liftAnimals, profile.strongestLift, exercises, selectedExerciseId]);

  const selectedEntry = liftAnimals.find((item) => item.exerciseId === selectedExerciseId);
  const selectedExerciseName =
    selectedEntry?.exerciseName ??
    exercises.find((e) => e.id === selectedExerciseId)?.name ??
    'Lift';

  const handleRunAnalysis = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      if (profile.strongestLift) {
        setSelectedExerciseId(profile.strongestLift.exerciseId);
      }
      setAnalysisNote(
        `Analyzed ${profile.liftsAnalyzed} ${profile.liftsAnalyzed === 1 ? 'lift' : 'lifts'} and ${profile.totalSetsScanned} ${profile.totalSetsScanned === 1 ? 'set' : 'sets'} from Progress & History.`
      );
      return;
    }

    setAnalyzing(true);
    setAnalysisNote(null);
    window.setTimeout(() => {
      if (profile.strongestLift) {
        setSelectedExerciseId(profile.strongestLift.exerciseId);
      }
      setAnalyzing(false);
      setAnalysisNote(
        `Analyzed ${profile.liftsAnalyzed} ${profile.liftsAnalyzed === 1 ? 'lift' : 'lifts'} and ${profile.totalSetsScanned} ${profile.totalSetsScanned === 1 ? 'set' : 'sets'} from Progress & History.`
      );
    }, 320);
  };

  const handleShareCard = async () => {
    if (!selectedEntry) return;
    const heaviestLabel = formatWeight(selectedEntry.heaviestKg, unit);
    const nextLabel = selectedEntry.match.next
      ? `${formatWeight(selectedEntry.match.kgToNext, unit)} to reach ${selectedEntry.match.next.name}`
      : 'Top of the Spottr Animal Ladder!';

    const canvas = drawShareCardCanvas(
      selectedEntry.exerciseName,
      heaviestLabel,
      selectedEntry.match,
      nextLabel
    );

    canvas.toBlob(async (blob) => {
      if (!blob) {
        setShareStatus('Could not generate share card.');
        return;
      }
      const filename = `spottr-${selectedEntry.match.current.id}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            title: `Spottr — Strong as a ${selectedEntry.match.current.name}!`,
            text: `Heaviest ${selectedEntry.exerciseName}: ${heaviestLabel}`,
            files: [file],
          });
          setShareStatus('Share card opened!');
          return;
        } catch {
          // User cancelled share; fall through to download
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setShareStatus('Achievement card downloaded as PNG.');
    }, 'image/png');
  };

  if (loading) {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        Analyzing your Progress &amp; History to calculate Animal Strength...
      </div>
    );
  }

  return (
    <div className="tracker-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Animal strength</h1>
          <p className="page-subtitle">
            Spottr analyzes all your lifts and weights from Progress &amp; History to generate your
            animal strength tier.
          </p>
        </div>

        {liftAnimals.length > 0 && (
          <div className="header-control">
            <label htmlFor="animal-exercise-select" className="field__label">
              Inspect Lift Animal
            </label>
            <select
              id="animal-exercise-select"
              className="input input--select"
              value={selectedExerciseId}
              onChange={(e) => {
                setSelectedExerciseId(e.target.value);
                setShareStatus(null);
              }}
            >
              {liftAnimals.map((item) => (
                <option key={item.exerciseId} value={item.exerciseId}>
                  {item.exerciseName} — {item.match.current.name} (
                  {formatWeight(item.heaviestKg, unit)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Step 1: Progress & History Strength Analysis */}
      <section className="card analysis-card" aria-label="Progress and history strength analysis">
        <div className="card__head card__head--wrap">
          <div>
            <h2 className="card__title">Progress &amp; History Analysis</h2>
            <p className="card__sub">
              {profile.liftsAnalyzed > 0
                ? 'Checked all logged exercises and heaviest weights in your history to match each lift to an animal.'
                : 'No lifts recorded in Progress & History yet. Log your workouts first so Spottr can analyze your strength.'}
            </p>
          </div>
          <div className="analysis-card__actions">
            {profile.liftsAnalyzed > 0 && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={handleRunAnalysis}
                disabled={analyzing}
              >
                <IconRepeat size={15} />
                {analyzing ? 'Analyzing...' : 'Re-analyze History'}
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onNavigate('history')}
            >
              <IconChart size={15} /> View Progress &amp; History
            </button>
          </div>
        </div>

        {analysisNote && (
          <p className="analysis-status" role="status" aria-live="polite">
            <IconCheck size={15} /> {analysisNote}
          </p>
        )}

        {profile.liftsAnalyzed > 0 && profile.strongestLift && (
          <>
            <div className="analysis-stats-row">
              <div className="analysis-stat">
                <span className="analysis-stat__label">Lifts Analyzed</span>
                <strong className="analysis-stat__val">{profile.liftsAnalyzed}</strong>
              </div>
              <div className="analysis-stat">
                <span className="analysis-stat__label">Sets Scanned</span>
                <strong className="analysis-stat__val">{profile.totalSetsScanned}</strong>
              </div>
              <div className="analysis-stat">
                <span className="analysis-stat__label">Training Days</span>
                <strong className="analysis-stat__val">{profile.totalTrainingDays}</strong>
              </div>
              <div className="analysis-stat">
                <span className="analysis-stat__label">Strongest Lift</span>
                <strong className="analysis-stat__val">
                  {profile.strongestLift.exerciseName} ·{' '}
                  {formatWeight(profile.strongestLift.heaviestKg, unit)}
                </strong>
              </div>
            </div>

            <div className="analysis-lift-list" role="group" aria-label="Analyzed lifts and animals">
              {liftAnimals.map((item) => {
                const isSelected = item.exerciseId === selectedExerciseId;
                return (
                  <button
                    key={item.exerciseId}
                    type="button"
                    className={`analysis-lift-row ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSelectedExerciseId(item.exerciseId);
                      setShareStatus(null);
                    }}
                    aria-pressed={isSelected}
                  >
                    <div className="analysis-lift-row__left">
                      <span className="analysis-lift-row__emoji" aria-hidden="true">
                        {item.match.current.emoji}
                      </span>
                      <div className="analysis-lift-row__info">
                        <strong>{item.exerciseName}</strong>
                        <span>
                          {item.totalSessions}{' '}
                          {item.totalSessions === 1 ? 'session' : 'sessions'} · {item.totalSets}{' '}
                          {item.totalSets === 1 ? 'set' : 'sets'}
                          {item.changePct !== null && item.changePct > 0
                            ? ` · +${item.changePct}% since start`
                            : ''}
                        </span>
                      </div>
                    </div>
                    <div className="analysis-lift-row__right">
                      <strong className="analysis-lift-row__weight">
                        {formatWeight(item.heaviestKg, unit)}
                      </strong>
                      <span className="analysis-lift-row__animal">{item.match.current.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Step 2: Generated Hero Achievement Card */}
      {selectedEntry ? (
        <section className="animal-hero-card" aria-label="Generated animal strength achievement">
          <div className="animal-hero-card__art">
            <AnimalVisual animal={selectedEntry.match.current} size="lg" unlocked />
          </div>

          <div className="animal-hero-card__content">
            <div className="animal-hero-card__meta">
              <span className="tag">{selectedEntry.exerciseName}</span>
              <span className="animal-tier-count">
                Tier {selectedEntry.match.tierIndex + 1} of {ANIMAL_LADDER.length}
              </span>
            </div>

            <h2 className="animal-hero-card__title">
              You're strong as a {selectedEntry.match.current.name}!
            </h2>

            <p className="animal-hero-card__sub">
              Heaviest set <strong>{formatWeight(selectedEntry.heaviestKg, unit)}</strong>, about
              what a {selectedEntry.match.current.name.toLowerCase()} weighs.
            </p>

            <div className="animal-progress-box">
              <div className="animal-progress-box__labels">
                <span>{selectedEntry.match.current.name}</span>
                {selectedEntry.match.next ? (
                  <span>
                    <strong>{formatWeight(selectedEntry.match.kgToNext, unit)}</strong> to reach{' '}
                    {selectedEntry.match.next.emoji} {selectedEntry.match.next.name}
                  </span>
                ) : (
                  <strong>Top tier reached</strong>
                )}
              </div>
              <div
                className="progress-bar"
                role="progressbar"
                aria-valuenow={selectedEntry.match.progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progress to next animal tier"
              >
                <div
                  className="progress-bar__fill"
                  style={{ width: `${selectedEntry.match.progressPct}%` }}
                />
              </div>
            </div>

            <div className="animal-hero-card__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleShareCard}
              >
                <IconShare size={17} />
                Download / Share Achievement Card
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => onNavigate('log')}
              >
                Log {selectedExerciseName} <IconArrowRight size={16} />
              </button>
            </div>

            {shareStatus && (
              <p className="status-inline" role="status" aria-live="polite">
                <IconDownload size={15} /> {shareStatus}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="card empty-hero-card">
          <h2>Unlock Your First Animal</h2>
          <p>
            Log your first set on any exercise and Spottr will analyze your Progress &amp; History
            to match your heaviest lift to an animal on our {ANIMAL_LADDER.length}-tier ladder.
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate('log')}
          >
            Log Your First Set <IconArrowRight size={17} />
          </button>
        </section>
      )}

      {/* Full Animal Progression Ladder */}
      <section className="card" aria-label="Complete animal strength ladder">
        <div className="card__head">
          <div>
            <h2 className="card__title">Animal Progression Ladder</h2>
            <p className="card__sub">
              {selectedEntry
                ? `Showing tiers for ${selectedEntry.exerciseName} (heaviest: ${formatWeight(
                    selectedEntry.heaviestKg,
                    unit
                  )}).`
                : 'Every tier you can unlock as your lifts get heavier.'}
            </p>
          </div>
        </div>

        <ol className="ladder-grid">
          {ANIMAL_LADDER.map((tier, idx) => {
            const heaviest = selectedEntry?.heaviestKg ?? -1;
            const unlocked = heaviest >= tier.minKg;
            const isCurrent = selectedEntry?.match.current.id === tier.id;
            return (
              <li
                key={tier.id}
                className={`ladder-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${
                  isCurrent ? 'is-current' : ''
                }`}
              >
                <AnimalVisual animal={tier} size="sm" unlocked={unlocked} />
                <div className="ladder-card__meta">
                  <span className="ladder-card__tier">Tier {idx + 1}</span>
                  <strong className="ladder-card__name">{tier.name}</strong>
                  <span className="ladder-card__weight">
                    {tier.minKg === 0 ? 'Starting tier' : `${formatWeight(tier.minKg, unit)}+`}
                  </span>
                </div>
                {isCurrent && <span className="tag">Current</span>}
              </li>
            );
          })}
        </ol>
      </section>

      <p className="disclaimer-note">
        Animal comparisons are for fun and entertainment, and use rough approximate animal
        body-weight estimates.
      </p>
    </div>
  );
}
