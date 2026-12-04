import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  logWorkoutSet,
  removeExerciseFromList,
  renameUserExercise,
  type Exercise,
  type UserSettings,
  type WorkoutProgram,
  type WorkoutSet,
} from '../db';
import {
  buildWeeklyChartPoints,
  formatProgramDays,
  formatWeeksAgo,
  formatWeight,
  getAnimal,
  getDailyWorkoutRecords,
  getTodayDayOfWeek,
  getTotalTrainingDays,
  getWeeklyExerciseProgression,
  getWeeklyTrainingDays,
  liftProgress,
  localDateKey,
  toDisplay,
  validateSetInput,
} from '../lib';
import {
  ExerciseSummaryChart,
  type ExerciseGraphSummaryItem,
} from '../components/ExerciseSummaryChart';
import { ProgressChart } from '../components/ProgressChart';
import { IconArrowRight, IconCheck, IconClose, IconEdit, IconStar, IconTrash } from '../components/Icons';

interface HistoryPageProps {
  exercises: Exercise[];
  sets: WorkoutSet[];
  programs: WorkoutProgram[];
  settings: UserSettings;
  loading: boolean;
  onNavigate: (tab: 'log' | 'history' | 'animals' | 'settings') => void;
}

export function HistoryPage({
  exercises,
  sets,
  programs,
  settings,
  loading,
  onNavigate,
}: HistoryPageProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'exercise' | 'dashboard'>('daily');
  const [dashboardStyle, setDashboardStyle] = useState<'simple' | 'graphs'>('simple');
  const [selectedProgramId, setSelectedProgramId] = useState<string>('all');
  const [exerciseSort, setExerciseSort] = useState<'logged' | 'heaviest' | 'progress' | 'az'>('logged');
  const [expandedSessionsId, setExpandedSessionsId] = useState<string | null>(null);
  const [highlightedExerciseId, setHighlightedExerciseId] = useState<string | null>(null);
  const [metric, setMetric] = useState<'weight' | 'e1rm'>('weight');
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<string>('');
  const [editWeightDraft, setEditWeightDraft] = useState<string>('');
  const [initialWeightDraft, setInitialWeightDraft] = useState<string>('');
  const [editRepsDraft, setEditRepsDraft] = useState<string>('8');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [exerciseStatusMsg, setExerciseStatusMsg] = useState<string | null>(null);

  const unit = settings.unit;

  const exerciseMap = useMemo(() => {
    const m = new Map<string, Exercise>();
    for (const ex of exercises) m.set(ex.id, ex);
    return m;
  }, [exercises]);

  const loggedExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of sets) ids.add(s.exerciseId);
    return ids;
  }, [sets]);

  // User's own exercises (custom-added or logged)
  const myExercises = useMemo(
    () => exercises.filter((ex) => ex.isCustom || loggedExerciseIds.has(ex.id)),
    [exercises, loggedExerciseIds]
  );

  const activeProgram = useMemo(
    () =>
      selectedProgramId === 'all' || selectedProgramId === 'logged'
        ? null
        : programs.find((p) => p.id === selectedProgramId) ?? null,
    [programs, selectedProgramId]
  );

  const visibleByExerciseList = useMemo(() => {
    let base: Exercise[];
    if (activeProgram) {
      base = activeProgram.exerciseIds
        .map((id) => exerciseMap.get(id))
        .filter((ex): ex is Exercise => Boolean(ex));
    } else if (selectedProgramId === 'logged') {
      base = myExercises.filter((ex) => loggedExerciseIds.has(ex.id));
    } else {
      base = [...myExercises];
    }

    const withStats = base.map((ex) => {
      const prog = liftProgress(sets, ex.id);
      const gainKg =
        prog.firstSetWeightKg !== null && prog.currentBestKg !== null
          ? prog.currentBestKg - prog.firstSetWeightKg
          : -1;
      return {
        ex,
        hasSets: prog.totalSets > 0,
        bestKg: prog.currentBestKg ?? -1,
        gainKg,
      };
    });

    withStats.sort((a, b) => {
      if (exerciseSort === 'logged') {
        if (a.hasSets !== b.hasSets) return a.hasSets ? -1 : 1;
        if (b.bestKg !== a.bestKg) return b.bestKg - a.bestKg;
        return a.ex.name.localeCompare(b.ex.name);
      }
      if (exerciseSort === 'heaviest') {
        if (b.bestKg !== a.bestKg) return b.bestKg - a.bestKg;
        return a.ex.name.localeCompare(b.ex.name);
      }
      if (exerciseSort === 'progress') {
        if (b.gainKg !== a.gainKg) return b.gainKg - a.gainKg;
        if (b.bestKg !== a.bestKg) return b.bestKg - a.bestKg;
        return a.ex.name.localeCompare(b.ex.name);
      }
      return a.ex.name.localeCompare(b.ex.name);
    });

    return withStats.map((item) => item.ex);
  }, [activeProgram, exerciseMap, myExercises, selectedProgramId, loggedExerciseIds, sets, exerciseSort]);

  // If the selected program was deleted, fall back to 'all'
  useEffect(() => {
    if (
      selectedProgramId !== 'all' &&
      selectedProgramId !== 'logged' &&
      !programs.some((p) => p.id === selectedProgramId)
    ) {
      setSelectedProgramId('all');
    }
  }, [programs, selectedProgramId]);

  const totalTrainingDays = useMemo(() => getTotalTrainingDays(sets), [sets]);
  const weekly = useMemo(() => getWeeklyTrainingDays(sets), [sets]);
  const dailyRecords = useMemo(() => getDailyWorkoutRecords(sets), [sets]);

  const totalDailyPrs = useMemo(
    () => dailyRecords.reduce((acc, day) => acc + day.prCount, 0),
    [dailyRecords]
  );

  // Per-exercise summaries for the user's own exercise list
  const myExerciseSummaries = useMemo(() => {
    return myExercises.map((ex) => ({
      exercise: ex,
      progress: liftProgress(sets, ex.id),
    }));
  }, [myExercises, sets]);

  // All logged exercises with their progress, weekly comparison, and chart points
  const loggedExerciseSummaries = useMemo(() => {
    return myExerciseSummaries
      .filter((item) => item.progress.totalSets > 0)
      .map((item) => ({
        ...item,
        weekly: getWeeklyExerciseProgression(sets, item.exercise.id),
        chartPoints: buildWeeklyChartPoints(sets, item.exercise.id),
      }))
      .sort((a, b) => b.progress.totalSessions - a.progress.totalSessions);
  }, [myExerciseSummaries, sets]);

  const exerciseSummaryGraphItems = useMemo<ExerciseGraphSummaryItem[]>(() => {
    return loggedExerciseSummaries
      .filter(
        (item) =>
          item.progress.firstSetWeightKg !== null && item.progress.currentBestKg !== null
      )
      .map((item) => ({
        exerciseId: item.exercise.id,
        exerciseName: item.exercise.name,
        startWeightKg: item.progress.firstSetWeightKg!,
        currentWeightKg: item.progress.currentBestKg!,
        weeksCount: item.weekly.weeks.length,
        changePct:
          item.progress.changeFromFirstSetPct !== null && item.progress.changeFromFirstSetPct > 0
            ? item.progress.changeFromFirstSetPct
            : item.progress.changePct,
      }))
      .sort((a, b) => b.currentWeightKg - a.currentWeightKg);
  }, [loggedExerciseSummaries]);

  // Plain-English summary stats for the beginner-friendly Simple Dashboard
  const dashboardStory = useMemo(() => {
    let totalGainedKg = 0;
    let improvedLifts = 0;
    let biggestJump: { name: string; gainKg: number } | null = null;

    for (const item of exerciseSummaryGraphItems) {
      const gain = item.currentWeightKg - item.startWeightKg;
      if (gain > 0) {
        totalGainedKg += gain;
        improvedLifts++;
        if (!biggestJump || gain > biggestJump.gainKg) {
          biggestJump = { name: item.exerciseName, gainKg: gain };
        }
      }
    }

    return {
      totalLifts: exerciseSummaryGraphItems.length,
      improvedLifts,
      totalGainedKg,
      biggestJump,
    };
  }, [exerciseSummaryGraphItems]);

  const inspectExercise = (exerciseId: string) => {
    const ownerProgram = programs.find((p) => p.exerciseIds.includes(exerciseId));
    setSelectedProgramId(ownerProgram ? ownerProgram.id : 'all');
    setHighlightedExerciseId(exerciseId);
    setViewMode('exercise');
  };

  const formatWeekRange = (startTs: number, endTs: number) => {
    const startStr = new Date(startTs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const endStr = new Date(endTs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    return `${startStr} – ${endStr}`;
  };

  const formatSignedDelta = (deltaKg: number) => {
    const val = toDisplay(Math.abs(deltaKg), unit);
    const formatted = Number.isInteger(val) ? String(val) : val.toFixed(1);
    const sign = deltaKg > 0 ? '+' : deltaKg < 0 ? '−' : '';
    return `${sign}${formatted} ${unit}`;
  };

  // Map each exercise ID to the names of programs that include it
  const programsByExerciseId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const prog of programs) {
      for (const exId of prog.exerciseIds) {
        const list = map.get(exId);
        if (list) {
          list.push(prog.name);
        } else {
          map.set(exId, [prog.name]);
        }
      }
    }
    return map;
  }, [programs]);

  const todayKey = localDateKey(Date.now());
  const todayDay = getTodayDayOfWeek();

  // Latest set per exercise (for showing latest work in Your Programs & edit defaults)
  const latestSetByExercise = useMemo(() => {
    const map = new Map<string, WorkoutSet>();
    for (const s of sets) {
      map.set(s.exerciseId, s);
    }
    return map;
  }, [sets]);

  const todaySetsByExercise = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sets) {
      if (localDateKey(s.createdAt) === todayKey) {
        map.set(s.exerciseId, (map.get(s.exerciseId) ?? 0) + 1);
      }
    }
    return map;
  }, [sets, todayKey]);

  const startEditingExercise = (ex: Exercise) => {
    const lastSet = latestSetByExercise.get(ex.id);
    const weightStr = lastSet ? String(toDisplay(lastSet.weightKg, unit)) : '';
    const repsStr = lastSet ? String(lastSet.reps) : '8';
    setEditingExerciseId(ex.id);
    setEditDraft(ex.name);
    setEditWeightDraft(weightStr);
    setInitialWeightDraft(weightStr);
    setEditRepsDraft(repsStr);
    setEditError(null);
    setExerciseStatusMsg(null);
  };

  const cancelEditingExercise = () => {
    setEditingExerciseId(null);
    setEditDraft('');
    setEditWeightDraft('');
    setInitialWeightDraft('');
    setEditRepsDraft('8');
    setEditError(null);
  };

  const handleSaveExerciseEdit = async (
    e: FormEvent,
    exercise: Exercise,
    firstSetWeightKg: number | null
  ) => {
    e.preventDefault();
    setEditError(null);

    const trimmedWeight = editWeightDraft.trim();
    const shouldLogNewWeight =
      trimmedWeight.length > 0 && trimmedWeight !== initialWeightDraft;

    let validatedSet: { weightKg: number; reps: number } | null = null;
    if (shouldLogNewWeight) {
      const check = validateSetInput(trimmedWeight, editRepsDraft, unit);
      if (!check.ok || check.weightKg === undefined || check.reps === undefined) {
        setEditError(check.error ?? 'Enter a valid weight and reps.');
        return;
      }
      validatedSet = { weightKg: check.weightKg, reps: check.reps };
    }

    setSavingEdit(true);
    try {
      const result = await renameUserExercise(exercise.id, editDraft);
      const targetId = result.exercise.id;
      const nameChanged = result.previousName !== result.exercise.name;

      if (validatedSet) {
        await logWorkoutSet(targetId, validatedSet.weightKg, validatedSet.reps);
      }

      cancelEditingExercise();

      if (!nameChanged && !validatedSet) {
        return;
      }

      const parts: string[] = [];
      if (nameChanged) {
        const progNote =
          result.updatedProgramNames.length > 0
            ? ` (updated in ${result.updatedProgramNames.join(', ')})`
            : '';
        if (result.merged) {
          parts.push(
            `Merged "${result.previousName}" into "${result.exercise.name}"`
          );
        } else {
          parts.push(
            `Renamed "${result.previousName}" to "${result.exercise.name}"${progNote}`
          );
        }
      }

      if (validatedSet) {
        const loggedLabel = `${formatWeight(validatedSet.weightKg, unit)} × ${validatedSet.reps}`;
        if (firstSetWeightKg !== null) {
          parts.push(
            `Logged ${loggedLabel} for "${result.exercise.name}" — first weight (${formatWeight(
              firstSetWeightKg,
              unit
            )}) kept to track progress`
          );
        } else {
          parts.push(`Logged ${loggedLabel} for "${result.exercise.name}"`);
        }
      }

      setExerciseStatusMsg(`${parts.join('. ')}.`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not update exercise.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemoveUnusedExercise = async (ex: Exercise) => {
    setEditError(null);
    try {
      const removed = await removeExerciseFromList(ex.id);
      if (removed) {
        if (editingExerciseId === ex.id) {
          cancelEditingExercise();
        }
        setExerciseStatusMsg(`Removed "${ex.name}" from My Exercises.`);
      } else {
        setExerciseStatusMsg(
          `"${ex.name}" has logged sets and is kept so your history stays safe.`
        );
      }
    } catch {
      setExerciseStatusMsg('Could not remove that exercise.');
    }
  };

  const editExerciseInDailyRecords = (ex: Exercise) => {
    setViewMode('daily');
    startEditingExercise(ex);
  };

  const programExerciseIdSet = useMemo(() => {
    const ids = new Set<string>();
    for (const p of programs) {
      for (const id of p.exerciseIds) ids.add(id);
    }
    return ids;
  }, [programs]);

  const unassignedExerciseSummaries = useMemo(
    () => myExerciseSummaries.filter(({ exercise }) => !programExerciseIdSet.has(exercise.id)),
    [myExerciseSummaries, programExerciseIdSet]
  );

  if (loading) {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        Loading your progress and history...
      </div>
    );
  }

  return (
    <div className="tracker-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Progress &amp; history</h1>
          <p className="page-subtitle">
            Review your daily workout records, track week-by-week strength gains, or open the
            graph dashboard.
          </p>
        </div>

        <div className="history-header-controls">
          <div className="segmented" role="group" aria-label="History view mode">
            <button
              type="button"
              className={`segmented__btn ${viewMode === 'daily' ? 'is-active' : ''}`}
              onClick={() => setViewMode('daily')}
              aria-pressed={viewMode === 'daily'}
            >
              Daily Records
            </button>
            <button
              type="button"
              className={`segmented__btn ${viewMode === 'exercise' ? 'is-active' : ''}`}
              onClick={() => setViewMode('exercise')}
              aria-pressed={viewMode === 'exercise'}
            >
              By Exercise
            </button>
            <button
              type="button"
              className={`segmented__btn ${viewMode === 'dashboard' ? 'is-active' : ''}`}
              onClick={() => setViewMode('dashboard')}
              aria-pressed={viewMode === 'dashboard'}
            >
              Dashboard
            </button>
          </div>

          {viewMode === 'exercise' && (
            <div className="history-exercise-filters">
              <div className="header-control">
                <label htmlFor="history-program-filter" className="field__label">
                  Filter
                </label>
                <select
                  id="history-program-filter"
                  className="input input--select"
                  value={selectedProgramId}
                  onChange={(e) => {
                    setSelectedProgramId(e.target.value);
                    setHighlightedExerciseId(null);
                  }}
                >
                  <option value="all">All Exercises ({myExercises.length})</option>
                  <option value="logged">Logged Only ({loggedExerciseIds.size})</option>
                  {programs.length > 0 && (
                    <optgroup label="Your Programs">
                      {programs.map((prog) => (
                        <option key={prog.id} value={prog.id}>
                          {prog.name} ({prog.exerciseIds.length})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="header-control">
                <label htmlFor="history-exercise-sort" className="field__label">
                  Sort By
                </label>
                <select
                  id="history-exercise-sort"
                  className="input input--select"
                  value={exerciseSort}
                  onChange={(e) =>
                    setExerciseSort(
                      e.target.value as 'logged' | 'heaviest' | 'progress' | 'az'
                    )
                  }
                >
                  <option value="logged">Logged First</option>
                  <option value="heaviest">Heaviest First</option>
                  <option value="progress">Most Progress</option>
                  <option value="az">Name (A → Z)</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {viewMode === 'daily' ? (
        <>
          {exerciseStatusMsg && (
            <div className="my-exercise-status" role="status" aria-live="polite">
              <span>{exerciseStatusMsg}</span>
              <button
                type="button"
                className="icon-btn icon-btn--subtle"
                onClick={() => setExerciseStatusMsg(null)}
                aria-label="Dismiss message"
              >
                <IconClose size={15} />
              </button>
            </div>
          )}

          {/* Your Programs — Primary Daily Records View */}
          <section className="card" aria-label="Your workout programs">
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">Your Programs</h2>
                <p className="card__sub">
                  All the programs you created and their current weights. Edit any weight here when
                  you get stronger — By Exercise and Dashboard update automatically.
                </p>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => onNavigate('log')}
              >
                Manage Programs <IconArrowRight size={15} />
              </button>
            </div>

            {programs.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">No programs created yet</p>
                <p className="empty-state__desc">
                  Create a workout program on the Workout Log tab (like Push Day or Full Body) and
                  all of your exercises will show up here.
                </p>
                <div className="card__footer-action">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => onNavigate('log')}
                  >
                    Create a Program <IconArrowRight size={17} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="history-programs-grid">
                {programs.map((prog) => {
                  const isTodayProg = prog.days.includes(todayDay);
                  const progExercises = prog.exerciseIds
                    .map((id) => exerciseMap.get(id))
                    .filter((ex): ex is Exercise => Boolean(ex));
                  const doneTodayCount = progExercises.filter(
                    (ex) => (todaySetsByExercise.get(ex.id) ?? 0) > 0
                  ).length;
                  return (
                    <article key={prog.id} className="history-program-card">
                      <div className="history-program-card__head">
                        <div>
                          <h3 className="history-program-card__name">{prog.name}</h3>
                          <span className="history-program-card__days">
                            {formatProgramDays(prog.days)}
                            {doneTodayCount > 0 &&
                              ` · ${doneTodayCount}/${progExercises.length} done today`}
                          </span>
                        </div>
                        {isTodayProg && <span className="tag tag--accent">Today</span>}
                      </div>

                      <ul className="history-program-card__list">
                        {progExercises.map((ex) => {
                          const exProg = liftProgress(sets, ex.id);
                          const lastSet = latestSetByExercise.get(ex.id);
                          const todayCount = todaySetsByExercise.get(ex.id) ?? 0;
                          const isEditing = editingExerciseId === ex.id;

                          if (isEditing) {
                            return (
                              <li key={ex.id}>
                                <form
                                  className="program-inline-editor"
                                  onSubmit={(e) =>
                                    void handleSaveExerciseEdit(e, ex, exProg.firstSetWeightKg)
                                  }
                                >
                                  <div className="program-inline-editor__head">
                                    <strong>{ex.name}</strong>
                                    {exProg.firstSetWeightKg !== null && (
                                      <span>
                                        Start: {formatWeight(exProg.firstSetWeightKg, unit)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="my-exercise-tile__weight-row">
                                    <div className="my-exercise-tile__field">
                                      <label
                                        htmlFor={`prog-weight-${prog.id}-${ex.id}`}
                                        className="my-exercise-tile__label"
                                      >
                                        New weight ({unit})
                                      </label>
                                      <input
                                        id={`prog-weight-${prog.id}-${ex.id}`}
                                        type="text"
                                        inputMode="decimal"
                                        className="input my-exercise-tile__input"
                                        value={editWeightDraft}
                                        onChange={(e) => {
                                          setEditWeightDraft(e.target.value);
                                          if (editError) setEditError(null);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Escape') {
                                            e.preventDefault();
                                            cancelEditingExercise();
                                          }
                                        }}
                                        autoFocus
                                        disabled={savingEdit}
                                        placeholder={unit === 'kg' ? 'e.g. 50' : 'e.g. 110'}
                                      />
                                    </div>
                                    <div className="my-exercise-tile__field my-exercise-tile__field--reps">
                                      <label
                                        htmlFor={`prog-reps-${prog.id}-${ex.id}`}
                                        className="my-exercise-tile__label"
                                      >
                                        Reps
                                      </label>
                                      <input
                                        id={`prog-reps-${prog.id}-${ex.id}`}
                                        type="text"
                                        inputMode="numeric"
                                        className="input my-exercise-tile__input"
                                        value={editRepsDraft}
                                        onChange={(e) => {
                                          setEditRepsDraft(e.target.value);
                                          if (editError) setEditError(null);
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Escape') {
                                            e.preventDefault();
                                            cancelEditingExercise();
                                          }
                                        }}
                                        disabled={savingEdit}
                                        placeholder="8"
                                      />
                                    </div>
                                  </div>
                                  <span className="my-exercise-tile__sync-hint">
                                    Saves as your new current weight and updates By Exercise &amp;
                                    Dashboard graphs automatically.
                                  </span>
                                  {editError && (
                                    <p className="my-exercise-tile__error" role="alert">
                                      {editError}
                                    </p>
                                  )}
                                  <div className="my-exercise-tile__edit-actions">
                                    <button
                                      type="submit"
                                      className="btn btn--primary btn--sm"
                                      disabled={savingEdit}
                                    >
                                      <IconCheck size={14} /> {savingEdit ? 'Saving...' : 'Save Weight'}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn--ghost btn--sm"
                                      onClick={cancelEditingExercise}
                                      disabled={savingEdit}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </form>
                              </li>
                            );
                          }

                          return (
                            <li key={ex.id} className="program-ex-item">
                              <button
                                type="button"
                                className="history-program-ex-row"
                                onClick={() => inspectExercise(ex.id)}
                              >
                                <div className="history-program-ex-row__left">
                                  <strong>{ex.name}</strong>
                                  <span>
                                    {lastSet
                                      ? `Current: ${formatWeight(lastSet.weightKg, unit)} × ${lastSet.reps}`
                                      : 'Not logged yet'}
                                    {todayCount > 0 && ` · ${todayCount} today`}
                                  </span>
                                </div>
                                <span className="history-program-ex-row__best">
                                  {exProg.currentBestKg !== null
                                    ? formatWeight(exProg.currentBestKg, unit)
                                    : '—'}
                                </span>
                              </button>
                              <button
                                type="button"
                                className="program-ex-edit-btn"
                                onClick={() => startEditingExercise(ex)}
                                aria-label={`Edit ${ex.name} weight`}
                                title="Edit weight"
                              >
                                <IconEdit size={15} />
                                <span>Edit</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Other Exercises (not part of any program, or shown when no programs exist) */}
          {unassignedExerciseSummaries.length > 0 && (
            <section className="card" aria-label="Other exercises">
              <div className="card__head card__head--wrap">
                <div>
                  <h2 className="card__title">
                    {programs.length > 0 ? 'Other Exercises' : 'My Exercises'}
                  </h2>
                  <p className="card__sub">
                    Edit any exercise&apos;s weight here — By Exercise and Dashboard update
                    automatically.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onNavigate('log')}
                >
                  Add / Log Exercise <IconArrowRight size={15} />
                </button>
              </div>

              <div className="my-exercise-grid">
                {unassignedExerciseSummaries.map(({ exercise, progress: exProg }) => {
                  const isEditing = editingExerciseId === exercise.id;
                  const linkedPrograms = programsByExerciseId.get(exercise.id) ?? [];

                  if (isEditing) {
                    return (
                      <form
                        key={exercise.id}
                        className="my-exercise-tile my-exercise-tile--editing"
                        onSubmit={(e) =>
                          void handleSaveExerciseEdit(e, exercise, exProg.firstSetWeightKg)
                        }
                      >
                        <div className="my-exercise-tile__field">
                          <label htmlFor={`edit-ex-${exercise.id}`} className="my-exercise-tile__label">
                            Exercise name
                          </label>
                          <input
                            id={`edit-ex-${exercise.id}`}
                            type="text"
                            className="input my-exercise-tile__input"
                            value={editDraft}
                            onChange={(e) => {
                              setEditDraft(e.target.value);
                              if (editError) setEditError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                cancelEditingExercise();
                              }
                            }}
                            maxLength={120}
                            autoFocus
                            disabled={savingEdit}
                            placeholder="Exercise name"
                          />
                        </div>

                        <div className="my-exercise-tile__weight-row">
                          <div className="my-exercise-tile__field">
                            <label
                              htmlFor={`edit-weight-${exercise.id}`}
                              className="my-exercise-tile__label"
                            >
                              New weight ({unit})
                            </label>
                            <input
                              id={`edit-weight-${exercise.id}`}
                              type="text"
                              inputMode="decimal"
                              className="input my-exercise-tile__input"
                              value={editWeightDraft}
                              onChange={(e) => {
                                setEditWeightDraft(e.target.value);
                                if (editError) setEditError(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelEditingExercise();
                                }
                              }}
                              disabled={savingEdit}
                              placeholder={unit === 'kg' ? 'e.g. 40' : 'e.g. 80'}
                            />
                          </div>
                          <div className="my-exercise-tile__field my-exercise-tile__field--reps">
                            <label
                              htmlFor={`edit-reps-${exercise.id}`}
                              className="my-exercise-tile__label"
                            >
                              Reps
                            </label>
                            <input
                              id={`edit-reps-${exercise.id}`}
                              type="text"
                              inputMode="numeric"
                              className="input my-exercise-tile__input"
                              value={editRepsDraft}
                              onChange={(e) => {
                                setEditRepsDraft(e.target.value);
                                if (editError) setEditError(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelEditingExercise();
                                }
                              }}
                              disabled={savingEdit}
                              placeholder="8"
                            />
                          </div>
                        </div>

                        {exProg.firstSetWeightKg !== null && (
                          <span className="my-exercise-tile__sync-hint">
                            First logged: {formatWeight(exProg.firstSetWeightKg, unit)} (kept saved
                            to track progress)
                          </span>
                        )}
                        {linkedPrograms.length > 0 && (
                          <span className="my-exercise-tile__sync-hint">
                            Also updates in {linkedPrograms.join(', ')}
                          </span>
                        )}
                        {editError && (
                          <p className="my-exercise-tile__error" role="alert">
                            {editError}
                          </p>
                        )}
                        <div className="my-exercise-tile__edit-actions">
                          <button
                            type="submit"
                            className="btn btn--primary btn--sm"
                            disabled={savingEdit}
                          >
                            <IconCheck size={14} /> {savingEdit ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={cancelEditingExercise}
                            disabled={savingEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    );
                  }

                  const displayPct =
                    exProg.changePct !== null && exProg.changePct > 0
                      ? exProg.changePct
                      : exProg.changeFromFirstSetPct;
                  const showStartToCurrent =
                    exProg.firstSetWeightKg !== null &&
                    exProg.currentBestKg !== null &&
                    exProg.currentBestKg !== exProg.firstSetWeightKg;

                  return (
                    <article key={exercise.id} className="my-exercise-tile">
                      <button
                        type="button"
                        className="my-exercise-tile__main"
                        onClick={() => inspectExercise(exercise.id)}
                      >
                        <div className="my-exercise-tile__top">
                          <strong className="my-exercise-tile__name">{exercise.name}</strong>
                          <span className="my-exercise-tile__best">
                            {exProg.currentBestKg !== null
                              ? formatWeight(exProg.currentBestKg, unit)
                              : 'No sets yet'}
                          </span>
                        </div>
                        {showStartToCurrent &&
                          exProg.firstSetWeightKg !== null &&
                          exProg.currentBestKg !== null && (
                            <span className="my-exercise-tile__progress">
                              Start: {formatWeight(exProg.firstSetWeightKg, unit)} →{' '}
                              {formatWeight(exProg.currentBestKg, unit)}
                            </span>
                          )}
                      </button>

                      <div className="my-exercise-tile__meta">
                        <div className="my-exercise-tile__stats">
                          <span>
                            {exProg.totalSessions}{' '}
                            {exProg.totalSessions === 1 ? 'day' : 'days'} · {exProg.totalSets}{' '}
                            {exProg.totalSets === 1 ? 'set' : 'sets'}
                          </span>
                          {displayPct !== null && displayPct > 0 && (
                            <span className="tag tag--accent">+{displayPct}%</span>
                          )}
                        </div>
                        <div className="my-exercise-tile__actions">
                          <button
                            type="button"
                            className="my-exercise-tile__action-btn"
                            onClick={() => startEditingExercise(exercise)}
                            aria-label={`Edit ${exercise.name} name or weight`}
                            title="Edit exercise name or log new weight"
                          >
                            <IconEdit size={15} />
                          </button>
                          {exProg.totalSets === 0 && (
                            <button
                              type="button"
                              className="my-exercise-tile__action-btn"
                              onClick={() => void handleRemoveUnusedExercise(exercise)}
                              aria-label={`Remove ${exercise.name}`}
                              title="Remove unused exercise"
                            >
                              <IconTrash size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      ) : viewMode === 'exercise' ? (
        <>
          <section
            className="card"
            aria-label={activeProgram ? `${activeProgram.name} workouts` : 'All exercises'}
          >
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">
                  {activeProgram
                    ? `${activeProgram.name} Workouts`
                    : selectedProgramId === 'logged'
                      ? 'Logged Exercises'
                      : 'All Exercises'}
                </h2>
                <p className="card__sub">
                  {activeProgram
                    ? `${formatProgramDays(activeProgram.days)} · ${visibleByExerciseList.length} ${visibleByExerciseList.length === 1 ? 'exercise' : 'exercises'} in this program. Edit any weight in Daily Records to update here and on Dashboard.`
                    : `${visibleByExerciseList.length} ${visibleByExerciseList.length === 1 ? 'exercise' : 'exercises'} tracked. Edit any weight in Daily Records to update here and on Dashboard.`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setViewMode('dashboard')}
              >
                Open Graph Dashboard <IconArrowRight size={15} />
              </button>
            </div>

            {visibleByExerciseList.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">
                  {activeProgram
                    ? `No exercises in ${activeProgram.name} yet`
                    : 'No exercises logged yet'}
                </p>
                <p className="empty-state__desc">
                  {activeProgram
                    ? 'Add exercises to this program on the Workout Log tab to track them here.'
                    : 'Log your first set on the Workout Log tab to see your current weight and week-by-week strength gains here.'}
                </p>
                <div className="card__footer-action">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => onNavigate('log')}
                  >
                    Go to Workout Log <IconArrowRight size={17} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="program-filtered-list">
                {visibleByExerciseList.map((ex) => {
                  const exProg = liftProgress(sets, ex.id);
                  const exWeekly = getWeeklyExerciseProgression(sets, ex.id);
                  const lastSet = latestSetByExercise.get(ex.id);
                  const startKg = exProg.firstSetWeightKg;
                  const gainedKg =
                    startKg !== null && exProg.currentBestKg !== null
                      ? exProg.currentBestKg - startKg
                      : 0;
                  const sessionsExpanded = expandedSessionsId === ex.id;
                  const isHighlighted = highlightedExerciseId === ex.id;

                  return (
                    <article
                      key={ex.id}
                      className={`program-filtered-card ${
                        isHighlighted ? 'program-filtered-card--highlight' : ''
                      }`}
                    >
                      <div className="program-filtered-card__head">
                        <div className="program-filtered-card__title-wrap">
                          <h3 className="program-filtered-card__title">{ex.name}</h3>
                          <div className="program-filtered-card__current">
                            <strong>
                              {lastSet
                                ? `${formatWeight(lastSet.weightKg, unit)} × ${lastSet.reps}`
                                : 'Not logged yet'}
                            </strong>
                            {gainedKg > 0 && (
                              <span className="tag tag--accent">
                                {formatSignedDelta(gainedKg)}
                                {exProg.changeFromFirstSetPct !== null &&
                                exProg.changeFromFirstSetPct > 0
                                  ? ` (+${exProg.changeFromFirstSetPct}%)`
                                  : ''}
                              </span>
                            )}
                          </div>
                          {startKg !== null && (
                            <span className="program-filtered-card__start">
                              Starting weight: {formatWeight(startKg, unit)}
                            </span>
                          )}
                        </div>

                        <div className="program-filtered-card__actions">
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => editExerciseInDailyRecords(ex)}
                          >
                            <IconEdit size={14} /> Edit Weight
                          </button>
                          {exProg.sessions.length > 0 && (
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() =>
                                setExpandedSessionsId((prev) => (prev === ex.id ? null : ex.id))
                              }
                              aria-expanded={sessionsExpanded}
                            >
                              {sessionsExpanded
                                ? 'Hide Sessions'
                                : `Sessions (${exProg.sessions.length})`}
                            </button>
                          )}
                        </div>
                      </div>

                      {exWeekly.weeks.length === 0 ? (
                        <p className="program-filtered-card__empty">
                          No weekly records yet — edit weight in Daily Records or log a set to
                          start Week 1.
                        </p>
                      ) : (
                        <ol className="weekly-progress-list">
                          {exWeekly.weeks.map((wk) => (
                            <li
                              key={wk.weekStartKey}
                              className={`weekly-progress-row ${
                                wk.isPr ? 'weekly-progress-row--pr' : ''
                              }`}
                            >
                              <div className="weekly-progress-row__left">
                                <div className="weekly-progress-row__headline">
                                  <span className="weekly-progress-row__week">
                                    Week {wk.weekNumber}
                                  </span>
                                  <span className="weekly-progress-row__sep" aria-hidden="true">
                                    —
                                  </span>
                                  <span className="weekly-progress-row__exercise">{ex.name}</span>
                                  <span className="weekly-progress-row__sep" aria-hidden="true">
                                    —
                                  </span>
                                  <strong className="weekly-progress-row__weight">
                                    {formatWeight(wk.bestWeightKg, unit)}
                                  </strong>
                                </div>
                                <span className="weekly-progress-row__meta">
                                  {formatWeeksAgo(wk.weeksAgo)} ·{' '}
                                  {formatWeekRange(wk.weekStartTs, wk.weekEndTs)} · {wk.bestReps}{' '}
                                  {wk.bestReps === 1 ? 'rep' : 'reps'} best set · {wk.totalSets}{' '}
                                  {wk.totalSets === 1 ? 'set' : 'sets'}
                                </span>
                              </div>
                              <div className="weekly-progress-row__badges">
                                {wk.deltaKg !== null && wk.deltaKg > 0 && (
                                  <span className="tag tag--accent">
                                    {formatSignedDelta(wk.deltaKg)}
                                    {wk.deltaPct !== null && wk.deltaPct > 0
                                      ? ` (+${wk.deltaPct}%)`
                                      : ''}
                                  </span>
                                )}
                                {wk.deltaKg !== null && wk.deltaKg === 0 && (
                                  <span className="tag">Same as prev week</span>
                                )}
                                {wk.deltaKg !== null && wk.deltaKg < 0 && (
                                  <span className="tag">{formatSignedDelta(wk.deltaKg)}</span>
                                )}
                                {wk.isPr && (
                                  <span className="tag tag--accent">
                                    <IconStar size={12} /> PR
                                  </span>
                                )}
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}

                      {sessionsExpanded && exProg.sessions.length > 0 && (
                        <div className="program-filtered-card__sessions">
                          <span className="program-filtered-card__sessions-label">
                            Session Breakdown
                          </span>
                          <ul className="session-list">
                            {[...exProg.sessions].reverse().map((s) => (
                              <li key={s.dateKey} className="session-row">
                                <div>
                                  <strong className="session-row__date">
                                    {new Date(s.timestamp).toLocaleDateString(undefined, {
                                      weekday: 'short',
                                      month: 'short',
                                      day: 'numeric',
                                    })}
                                  </strong>
                                  <span className="session-row__meta">
                                    {s.totalSets} {s.totalSets === 1 ? 'set' : 'sets'} · Est. 1RM{' '}
                                    {formatWeight(s.bestE1rmKg, unit)}
                                  </span>
                                </div>
                                <div className="session-row__right">
                                  {s.isWeightPr && (
                                    <span className="tag tag--accent">
                                      <IconStar size={12} /> PR
                                    </span>
                                  )}
                                  <strong className="session-row__weight">
                                    {formatWeight(s.bestWeightKg, unit)}
                                  </strong>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          {/* Dashboard KPI Summary */}
          <section className="kpi-grid" aria-label="Workout dashboard overview">
            <div className="kpi-card">
              <span className="kpi-card__label">Training Days</span>
              <strong className="kpi-card__value">{totalTrainingDays}</strong>
              <span className="kpi-card__sub">
                {sets.length} total {sets.length === 1 ? 'set' : 'sets'} logged
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-card__label">My Exercises</span>
              <strong className="kpi-card__value">{myExercises.length}</strong>
              <span className="kpi-card__sub">
                {loggedExerciseIds.size} with logged sets
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-card__label">Weekly Goal</span>
              <strong className="kpi-card__value">
                {weekly.daysCompleted} / {settings.weeklyGoal}
              </strong>
              <span className="kpi-card__sub">Training days this week</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-card__label">Personal Records</span>
              <strong className="kpi-card__value">{totalDailyPrs}</strong>
              <span className="kpi-card__sub">
                {dailyRecords.length > 0
                  ? `Latest: ${new Date(dailyRecords[0].timestamp).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}`
                  : 'Log sets to unlock PRs'}
              </span>
            </div>
          </section>

          {/* Dashboard View Switch: Beginner-Friendly Simple View vs Graphs */}
          <section className="card" aria-label="Your strength progress summary">
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">Your Strength Progress</h2>
                <p className="card__sub">
                  {dashboardStyle === 'simple'
                    ? 'Plain-English before & after cards for every lift — no chart reading required.'
                    : 'Visual graphs of your starting weights and weekly progression.'}
                </p>
              </div>
              <div className="segmented" role="group" aria-label="Dashboard display style">
                <button
                  type="button"
                  className={`segmented__btn ${dashboardStyle === 'simple' ? 'is-active' : ''}`}
                  onClick={() => setDashboardStyle('simple')}
                  aria-pressed={dashboardStyle === 'simple'}
                >
                  Simple
                </button>
                <button
                  type="button"
                  className={`segmented__btn ${dashboardStyle === 'graphs' ? 'is-active' : ''}`}
                  onClick={() => setDashboardStyle('graphs')}
                  aria-pressed={dashboardStyle === 'graphs'}
                >
                  Graphs
                </button>
              </div>
            </div>

            {dashboardStyle === 'simple' ? (
              <>
                {/* Plain-English Strength Story Banner */}
                <div
                  className={`story-banner ${
                    dashboardStory.improvedLifts > 0 ? 'story-banner--up' : ''
                  }`}
                  role="status"
                >
                  {dashboardStory.totalLifts === 0 ? (
                    <p className="story-banner__text">
                      Log your first set on <strong>Workout Log</strong> to start your strength
                      story — we&apos;ll show every pound you gain in plain English.
                    </p>
                  ) : dashboardStory.improvedLifts > 0 ? (
                    <p className="story-banner__text">
                      You&apos;re{' '}
                      <strong className="story-banner__accent">
                        +{formatWeight(dashboardStory.totalGainedKg, unit)} stronger
                      </strong>{' '}
                      across{' '}
                      <strong>
                        {dashboardStory.improvedLifts}{' '}
                        {dashboardStory.improvedLifts === 1 ? 'lift' : 'lifts'}
                      </strong>{' '}
                      since you started.
                      {dashboardStory.biggestJump && (
                        <>
                          {' '}
                          Biggest jump:{' '}
                          <strong>
                            {dashboardStory.biggestJump.name} (+
                            {formatWeight(dashboardStory.biggestJump.gainKg, unit)})
                          </strong>
                          .
                        </>
                      )}
                    </p>
                  ) : (
                    <p className="story-banner__text">
                      You&apos;ve set your starting weights on{' '}
                      <strong>
                        {dashboardStory.totalLifts}{' '}
                        {dashboardStory.totalLifts === 1 ? 'lift' : 'lifts'}
                      </strong>
                      . Whenever you lift heavier, edit the weight in{' '}
                      <strong>Daily Records</strong> and your progress will appear right here.
                    </p>
                  )}
                </div>

                {loggedExerciseSummaries.length === 0 ? (
                  <div className="empty-state">
                    <p className="empty-state__title">No lifts to compare yet</p>
                    <p className="empty-state__desc">
                      Once you log an exercise, you&apos;ll see a clear Before → Now card and animal
                      strength comparison here.
                    </p>
                    <div className="card__footer-action">
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => onNavigate('log')}
                      >
                        Log Your First Set <IconArrowRight size={17} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="simple-progress-grid">
                      {loggedExerciseSummaries.map(({ exercise, progress: exProg, weekly: exWeekly }) => {
                        const startKg = exProg.firstSetWeightKg ?? exProg.firstSessionBestKg;
                        const nowKg = exProg.currentBestKg;
                        if (startKg === null || nowKg === null) return null;

                        const gainKg = nowKg - startKg;
                        const hasGain = gainKg > 0;
                        const pct =
                          exProg.changeFromFirstSetPct !== null && exProg.changeFromFirstSetPct > 0
                            ? exProg.changeFromFirstSetPct
                            : exProg.changePct;
                        const animal = getAnimal(nowKg);
                        const firstWeekNum = exWeekly.weeks[0]?.weekNumber ?? 1;
                        const latestWeekNum =
                          exWeekly.latestWeek?.weekNumber ?? firstWeekNum;

                        return (
                          <article key={exercise.id} className="simple-lift-card">
                            <div className="simple-lift-card__head">
                              <h3 className="simple-lift-card__name">{exercise.name}</h3>
                              {hasGain ? (
                                <span className="tag tag--accent">
                                  +{formatWeight(gainKg, unit)} stronger
                                  {pct !== null && pct > 0 ? ` (+${pct}%)` : ''}
                                </span>
                              ) : (
                                <span className="tag">Starting point</span>
                              )}
                            </div>

                            <div className="then-now-box" aria-label={`${exercise.name} before and after`}>
                              <div className="then-now-box__side">
                                <span className="then-now-box__label">
                                  Started · Week {firstWeekNum}
                                </span>
                                <strong className="then-now-box__val">
                                  {formatWeight(startKg, unit)}
                                </strong>
                              </div>
                              <span className="then-now-box__arrow" aria-hidden="true">
                                →
                              </span>
                              <div className="then-now-box__side then-now-box__side--now">
                                <span className="then-now-box__label">
                                  Now · Week {latestWeekNum}
                                </span>
                                <strong
                                  className={`then-now-box__val ${
                                    hasGain ? 'then-now-box__val--up' : ''
                                  }`}
                                >
                                  {formatWeight(nowKg, unit)}
                                </strong>
                              </div>
                            </div>

                            {/* Fun Animal Strength Meter */}
                            <div className="simple-animal-meter">
                              <div className="simple-animal-meter__top">
                                <span className="simple-animal-meter__title">
                                  <span aria-hidden="true">{animal.current.emoji}</span> Strong as a{' '}
                                  <strong>{animal.current.name}</strong>
                                </span>
                                {animal.next ? (
                                  <span className="simple-animal-meter__next">
                                    {formatWeight(animal.kgToNext, unit)} to {animal.next.name}
                                  </span>
                                ) : (
                                  <span className="simple-animal-meter__next">Top tier!</span>
                                )}
                              </div>
                              <div
                                className="simple-animal-meter__track"
                                role="progressbar"
                                aria-valuenow={animal.progressPct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`Progress toward ${animal.next?.name ?? animal.current.name}`}
                              >
                                <div
                                  className="simple-animal-meter__fill"
                                  style={{ width: `${animal.progressPct}%` }}
                                />
                              </div>
                            </div>

                            <div className="simple-lift-card__actions">
                              <button
                                type="button"
                                className="btn btn--secondary btn--sm"
                                onClick={() => editExerciseInDailyRecords(exercise)}
                              >
                                <IconEdit size={14} /> Edit Weight
                              </button>
                              <button
                                type="button"
                                className="btn btn--ghost btn--sm"
                                onClick={() => inspectExercise(exercise.id)}
                              >
                                Weekly Log <IconArrowRight size={14} />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                    <p className="simple-progress-disclaimer">
                      Animal comparisons are for fun and use rough body-weight estimates.
                    </p>
                  </>
                )}
              </>
            ) : (
              <>
                <ExerciseSummaryChart
                  items={exerciseSummaryGraphItems}
                  unit={unit}
                  onSelectExercise={inspectExercise}
                />

                {sets.length === 0 && (
                  <div className="card__footer-action">
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={() => onNavigate('log')}
                    >
                      Log Your First Set <IconArrowRight size={17} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* All Lifts Progression Graphs (shown in Graphs mode) */}
          {dashboardStyle === 'graphs' && (
            <section className="card" aria-label="All lifts strength progression graphs">
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">Progression Graphs — By Exercise</h2>
                <p className="card__sub">
                  {metric === 'weight'
                    ? 'Heaviest weight lifted per session across every exercise you have logged.'
                    : 'Estimated 1-rep max (Epley formula) — compares different rep ranges fairly.'}
                </p>
              </div>
              <div className="segmented" role="group" aria-label="Strength chart metric">
                <button
                  type="button"
                  className={`segmented__btn ${metric === 'weight' ? 'is-active' : ''}`}
                  onClick={() => setMetric('weight')}
                  aria-pressed={metric === 'weight'}
                >
                  Best Weight
                </button>
                <button
                  type="button"
                  className={`segmented__btn ${metric === 'e1rm' ? 'is-active' : ''}`}
                  onClick={() => setMetric('e1rm')}
                  aria-pressed={metric === 'e1rm'}
                >
                  Est. 1RM
                </button>
              </div>
            </div>

            {loggedExerciseSummaries.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">No lift graphs yet</p>
                <p className="empty-state__desc">
                  Once you log sets on Workout Log, each exercise&apos;s progression graph will
                  appear here automatically.
                </p>
              </div>
            ) : (
              <div className="dashboard-graphs-grid">
                {loggedExerciseSummaries.map(({ exercise, progress: exProg, chartPoints }) => {
                  const startKg = exProg.firstSetWeightKg ?? exProg.firstSessionBestKg;
                  const pct =
                    exProg.changeFromFirstSetPct !== null && exProg.changeFromFirstSetPct > 0
                      ? exProg.changeFromFirstSetPct
                      : exProg.changePct;
                  return (
                    <article key={exercise.id} className="dashboard-graph-card">
                      <div className="dashboard-graph-card__head">
                        <div>
                          <h3 className="dashboard-graph-card__title">{exercise.name}</h3>
                          <span className="dashboard-graph-card__meta">
                            {startKg !== null && exProg.currentBestKg !== null
                              ? `Start ${formatWeight(startKg, unit)} → Current ${formatWeight(exProg.currentBestKg, unit)}`
                              : `${exProg.totalSets} sets`}
                            {pct !== null && pct > 0 ? ` (+${pct}%)` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => inspectExercise(exercise.id)}
                        >
                          Weekly View <IconArrowRight size={14} />
                        </button>
                      </div>
                      <ProgressChart
                        sessions={chartPoints}
                        metric={metric}
                        unit={unit}
                        exerciseName={exercise.name}
                      />
                    </article>
                  );
                })}
              </div>
            )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
