import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  addExerciseToProgram,
  logWorkoutSets,
  removeExerciseFromList,
  restoreSets,
  saveUserExercise,
  softDeleteSet,
  softDeleteSets,
  type Exercise,
  type UserSettings,
  type WorkoutProgram,
  type WorkoutSet,
} from '../db';
import {
  daysSinceLastSet,
  e1rm,
  filterExerciseSuggestions,
  formatProgramDays,
  formatWeight,
  getProgramsForDay,
  getTodayDayOfWeek,
  getWeeklyTrainingDays,
  isNewPersonalRecord,
  isScheduledRestDay,
  liftProgress,
  localDateKey,
  normalizeExerciseName,
  shouldShowBackupReminder,
  toDisplay,
  validateSetInput,
} from '../lib';
import { ProgramPanel } from '../components/ProgramPanel';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconPlus,
  IconRepeat,
  IconStar,
  IconTrash,
  IconUndo,
} from '../components/Icons';

interface LogPageProps {
  exercises: Exercise[];
  sets: WorkoutSet[];
  programs: WorkoutProgram[];
  settings: UserSettings;
  loading: boolean;
  onNavigate: (tab: 'log' | 'history' | 'animals' | 'settings') => void;
}

interface StatusToast {
  message: string;
  isPr?: boolean;
  undoSetIds?: string[];
  undoAction?: 'delete' | 'restore';
}

export function LogPage({
  exercises,
  sets,
  programs,
  settings,
  loading,
  onNavigate,
}: LogPageProps) {
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [exerciseInput, setExerciseInput] = useState<string>('');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [hasInitialized, setHasInitialized] = useState(false);

  const [weightInput, setWeightInput] = useState<string>('');
  const [repsInput, setRepsInput] = useState<string>('8');
  const [setsInput, setSetsInput] = useState<string>('1');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<StatusToast | null>(null);
  const [dismissedWelcomeBack, setDismissedWelcomeBack] = useState(false);

  const comboboxRef = useRef<HTMLDivElement | null>(null);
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

  // User's own exercise list: exercises they explicitly added (isCustom) or have logged sets for
  const myExercises = useMemo(() => {
    return exercises.filter((ex) => ex.isCustom || loggedExerciseIds.has(ex.id));
  }, [exercises, loggedExerciseIds]);

  const myExerciseIds = useMemo(() => {
    return new Set(myExercises.map((e) => e.id));
  }, [myExercises]);

  // System starter suggestions (not yet in user's own list)
  const starterSuggestions = useMemo(() => {
    return exercises.filter((ex) => !myExerciseIds.has(ex.id)).slice(0, 5);
  }, [exercises, myExerciseIds]);

  // Active program and its ordered exercises
  const activeProgram = useMemo(
    () => (selectedProgramId ? programs.find((p) => p.id === selectedProgramId) ?? null : null),
    [programs, selectedProgramId]
  );

  const programExercises = useMemo(() => {
    if (!activeProgram) return [];
    return activeProgram.exerciseIds
      .map((id) => exerciseMap.get(id))
      .filter((ex): ex is Exercise => Boolean(ex));
  }, [activeProgram, exerciseMap]);

  // Most recently logged set overall
  const latestOverallSet = useMemo(() => {
    if (sets.length === 0) return null;
    return sets[sets.length - 1];
  }, [sets]);

  // Initialize selection once loaded: prefer today's scheduled program, else last logged exercise
  useEffect(() => {
    if (loading || hasInitialized) return;
    const todayPrograms = getProgramsForDay(programs, getTodayDayOfWeek());
    if (todayPrograms.length > 0) {
      const todayProg = todayPrograms[0];
      setSelectedProgramId(todayProg.id);
      const firstEx = todayProg.exerciseIds
        .map((id) => exerciseMap.get(id))
        .find((ex): ex is Exercise => Boolean(ex));
      if (firstEx) {
        setSelectedExerciseId(firstEx.id);
        setExerciseInput(firstEx.name);
      }
    } else if (latestOverallSet && exerciseMap.has(latestOverallSet.exerciseId)) {
      const ex = exerciseMap.get(latestOverallSet.exerciseId)!;
      setSelectedExerciseId(ex.id);
      setExerciseInput(ex.name);
    } else if (myExercises.length > 0) {
      setSelectedExerciseId(myExercises[0].id);
      setExerciseInput(myExercises[0].name);
    }
    setHasInitialized(true);
  }, [loading, hasInitialized, programs, latestOverallSet, exerciseMap, myExercises]);

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Resolve exact match from typed text
  const normalizedInput = normalizeExerciseName(exerciseInput);
  const exactMatchedExercise = useMemo(() => {
    if (!normalizedInput) return null;
    const lower = normalizedInput.toLowerCase();
    return exercises.find((ex) => ex.name.toLowerCase() === lower) ?? null;
  }, [exercises, normalizedInput]);

  const activeExerciseId = exactMatchedExercise?.id ?? selectedExerciseId;
  const activeExercise = activeExerciseId ? exerciseMap.get(activeExerciseId) ?? null : null;

  // Filtered suggestions prioritizing user's own exercises, then system suggestions
  const suggestionMatches = useMemo(() => {
    const orderedPool = [
      ...myExercises,
      ...exercises.filter((ex) => !myExerciseIds.has(ex.id)),
    ];
    return filterExerciseSuggestions(orderedPool, exerciseInput, 8);
  }, [myExercises, exercises, myExerciseIds, exerciseInput]);

  // Last set for the active exercise
  const lastSetForExercise = useMemo(() => {
    if (!activeExerciseId) return null;
    for (let i = sets.length - 1; i >= 0; i--) {
      if (sets[i].exerciseId === activeExerciseId) {
        return sets[i];
      }
    }
    return null;
  }, [sets, activeExerciseId]);

  // Pre-fill weight & reps when switching exercise or unit
  useEffect(() => {
    if (lastSetForExercise) {
      setWeightInput(String(toDisplay(lastSetForExercise.weightKg, unit)));
      setRepsInput(String(lastSetForExercise.reps));
    } else {
      setWeightInput(unit === 'kg' ? '20' : '45');
      setRepsInput('8');
    }
    setError(null);
  }, [activeExerciseId, unit, lastSetForExercise?.id]);

  const weekly = useMemo(() => getWeeklyTrainingDays(sets), [sets]);
  const selectedProgress = useMemo(
    () => (activeExerciseId ? liftProgress(sets, activeExerciseId) : null),
    [sets, activeExerciseId]
  );

  const inactiveDays = useMemo(() => daysSinceLastSet(sets), [sets]);
  const showWelcomeBack =
    !dismissedWelcomeBack && inactiveDays !== null && inactiveDays >= 5 && latestOverallSet !== null;

  const showBackupBanner = useMemo(
    () => shouldShowBackupReminder(sets, settings.lastBackupAt),
    [sets, settings.lastBackupAt]
  );

  const todayKey = localDateKey(Date.now());
  const recentSets = useMemo(() => [...sets].reverse().slice(0, 12), [sets]);

  const todayCountsByExercise = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sets) {
      if (localDateKey(s.createdAt) === todayKey) {
        map.set(s.exerciseId, (map.get(s.exerciseId) ?? 0) + 1);
      }
    }
    return map;
  }, [sets, todayKey]);

  const todaySetsCount = useMemo(
    () => sets.filter((s) => localDateKey(s.createdAt) === todayKey).length,
    [sets, todayKey]
  );

  const todayExercisesCompletedCount = todayCountsByExercise.size;
  const activeProgramCompletedCount = useMemo(() => {
    if (!activeProgram) return 0;
    return activeProgram.exerciseIds.filter((id) => (todayCountsByExercise.get(id) ?? 0) > 0)
      .length;
  }, [activeProgram, todayCountsByExercise]);

  const selectExercise = (ex: Exercise) => {
    setSelectedExerciseId(ex.id);
    setExerciseInput(ex.name);
    setSuggestionsOpen(false);
    setHighlightedIdx(-1);
    setError(null);
  };

  const handleSelectProgram = (programId: string | null) => {
    setSelectedProgramId(programId);
    if (!programId) return;
    const prog = programs.find((p) => p.id === programId);
    if (!prog) return;
    const firstEx = prog.exerciseIds
      .map((id) => exerciseMap.get(id))
      .find((ex): ex is Exercise => Boolean(ex));
    if (firstEx) {
      selectExercise(firstEx);
    }
  };

  const handleAddToList = async (nameOverride?: string) => {
    const raw = nameOverride ?? exerciseInput;
    const clean = normalizeExerciseName(raw);
    if (!clean) {
      setError('Write an exercise name to add it to your list.');
      return;
    }
    setError(null);
    try {
      if (activeProgram) {
        const { exercise, program, added } = await addExerciseToProgram(activeProgram.id, clean);
        selectExercise(exercise);
        setToast({
          message: added
            ? `Added "${exercise.name}" to ${program.name}.`
            : `"${exercise.name}" is already in ${program.name}.`,
        });
      } else {
        const { exercise, created } = await saveUserExercise(clean);
        selectExercise(exercise);
        setToast({
          message: created
            ? `Added "${exercise.name}" to your exercise list.`
            : `"${exercise.name}" is in your exercise list.`,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that exercise.');
    }
  };

  const handleAddToProgram = async (programId: string) => {
    const clean = normalizeExerciseName(exerciseInput);
    if (!clean) {
      setError('Write an exercise name first.');
      return;
    }
    setError(null);
    try {
      const { exercise, program, added } = await addExerciseToProgram(programId, clean);
      selectExercise(exercise);
      setToast({
        message: added
          ? `Added "${exercise.name}" to ${program.name}.`
          : `"${exercise.name}" is already in ${program.name}.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add exercise to program.');
    }
  };

  const handleRemoveFromList = async (ex: Exercise) => {
    try {
      const removed = await removeExerciseFromList(ex.id);
      if (!removed) {
        setToast({
          message: `"${ex.name}" has logged sets and is kept so your history stays safe.`,
        });
        return;
      }
      if (selectedExerciseId === ex.id) {
        setSelectedExerciseId('');
        setExerciseInput('');
      }
      setToast({ message: `Removed "${ex.name}" from your exercise list.` });
    } catch {
      setError('Could not remove that exercise.');
    }
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestionsOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setSuggestionsOpen(true);
      return;
    }
    if (!suggestionsOpen) return;

    const totalItems = suggestionMatches.length + (normalizedInput && !exactMatchedExercise ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1 < totalItems ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 >= 0 ? prev - 1 : totalItems - 1));
    } else if (e.key === 'Escape') {
      setSuggestionsOpen(false);
      setHighlightedIdx(-1);
    } else if (e.key === 'Enter' && highlightedIdx >= 0) {
      e.preventDefault();
      if (highlightedIdx < suggestionMatches.length) {
        selectExercise(suggestionMatches[highlightedIdx]);
      } else if (normalizedInput) {
        void handleAddToList(normalizedInput);
      }
    }
  };

  const stepWeight = (delta: number) => {
    const current = Number(weightInput);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0.5, Math.round((base + delta) * 10) / 10);
    setWeightInput(String(next));
    setError(null);
  };

  const stepReps = (delta: number) => {
    const current = Number(repsInput);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.min(100, Math.max(1, Math.round(base + delta)));
    setRepsInput(String(next));
    setError(null);
  };

  const stepSets = (delta: number) => {
    const current = Number(setsInput);
    const base = Number.isFinite(current) ? current : 1;
    const next = Math.min(20, Math.max(1, Math.round(base + delta)));
    setSetsInput(String(next));
    setError(null);
  };

  const handleLog = async (weightRaw: string, repsRaw: string, setsRaw = '1') => {
    const cleanName = normalizeExerciseName(exerciseInput);
    if (!cleanName) {
      setError('Write or choose an exercise first.');
      return;
    }

    const validation = validateSetInput(weightRaw, repsRaw, unit, setsRaw);
    if (
      !validation.ok ||
      validation.weightKg === undefined ||
      validation.reps === undefined ||
      validation.sets === undefined
    ) {
      setError(validation.error ?? 'Check your weight, reps, and sets.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      // Ensure exercise exists & is saved in the user's own list
      const { exercise } = await saveUserExercise(cleanName);
      setSelectedExerciseId(exercise.id);
      setExerciseInput(exercise.name);
      setSuggestionsOpen(false);

      const wasPr = isNewPersonalRecord(sets, exercise.id, validation.weightKg);
      const createdList = await logWorkoutSets(
        exercise.id,
        validation.weightKg,
        validation.reps,
        validation.sets
      );
      const count = createdList.length;
      const first = createdList[0];

      setToast({
        message: wasPr
          ? count > 1
            ? `New personal record on ${exercise.name}! ${count} sets × ${formatWeight(first.weightKg, unit)} × ${first.reps}`
            : `New personal record on ${exercise.name}! ${formatWeight(first.weightKg, unit)} × ${first.reps}`
          : count > 1
            ? `Logged ${count} sets of ${exercise.name}: ${formatWeight(first.weightKg, unit)} × ${first.reps}`
            : `Logged ${exercise.name}: ${formatWeight(first.weightKg, unit)} × ${first.reps}`,
        isPr: wasPr,
        undoSetIds: createdList.map((s) => s.id),
        undoAction: 'delete',
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save this set. Check that browser storage is available.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await handleLog(weightInput, repsInput, setsInput);
  };

  const handleRepeatLast = async () => {
    if (!lastSetForExercise) return;
    await handleLog(
      String(toDisplay(lastSetForExercise.weightKg, unit)),
      String(lastSetForExercise.reps),
      '1'
    );
  };

  const handleDeleteSet = async (s: WorkoutSet) => {
    try {
      await softDeleteSet(s.id);
      const exName = exerciseMap.get(s.exerciseId)?.name ?? 'Set';
      setToast({
        message: `Removed ${exName} (${formatWeight(s.weightKg, unit)} × ${s.reps}).`,
        undoSetIds: [s.id],
        undoAction: 'restore',
      });
    } catch {
      setError('Could not remove that set.');
    }
  };

  const handleUndo = async () => {
    if (!toast?.undoSetIds || toast.undoSetIds.length === 0 || !toast.undoAction) return;
    const count = toast.undoSetIds.length;
    try {
      if (toast.undoAction === 'delete') {
        await softDeleteSets(toast.undoSetIds);
        setToast({
          message: count > 1 ? `Last ${count} logged sets undone.` : 'Last logged set undone.',
        });
      } else {
        await restoreSets(toast.undoSetIds);
        setToast({ message: count > 1 ? `${count} sets restored.` : 'Set restored.' });
      }
    } catch {
      setError('Could not undo that action.');
    }
  };

  if (loading) {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        Loading your workout log...
      </div>
    );
  }

  const displayExerciseName = activeExercise?.name ?? normalizedInput;
  const weightStep = unit === 'kg' ? 2.5 : 5;
  const scheduledWorkoutDays = settings.workoutDays ?? [];
  const hasSchedule = scheduledWorkoutDays.length > 0;
  const todayDayOfWeek = getTodayDayOfWeek();
  const isTodayRestDay = hasSchedule && isScheduledRestDay(todayDayOfWeek, scheduledWorkoutDays);
  const isAlreadyInMyList = exactMatchedExercise
    ? myExerciseIds.has(exactMatchedExercise.id)
    : false;
  const isAlreadyInActiveProgram =
    activeProgram && exactMatchedExercise
      ? activeProgram.exerciseIds.includes(exactMatchedExercise.id)
      : false;
  const addBtnDisabled =
    !normalizedInput || (activeProgram ? isAlreadyInActiveProgram : isAlreadyInMyList);

  return (
    <div className="tracker-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Workout log</h1>
          <p className="page-subtitle">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
            {hasSchedule && (
              <>
                {' · '}
                <span
                  className={`today-schedule-pill ${
                    isTodayRestDay ? 'today-schedule-pill--rest' : 'today-schedule-pill--workout'
                  }`}
                >
                  {isTodayRestDay ? 'Rest day' : 'Workout day'}
                </span>
              </>
            )}
            {todaySetsCount > 0 &&
              ` · ${todaySetsCount} ${todaySetsCount === 1 ? 'set' : 'sets'} logged today`}
          </p>
        </div>

        {/* Weekly Goal Strip */}
        <div className="weekly-goal-card" aria-label="Weekly workout goal">
          <div className="weekly-goal-card__top">
            <span className="weekly-goal-card__label">Weekly Goal</span>
            <strong className="weekly-goal-card__count">
              {weekly.daysCompleted} / {settings.weeklyGoal} days
            </strong>
          </div>
          <div className="week-dots-row">
            {weekly.weekDays.map((day) => {
              const isScheduledWorkout =
                hasSchedule && scheduledWorkoutDays.includes(day.dayOfWeek);
              const isRest = hasSchedule && !isScheduledWorkout;
              const statusLabel = day.trained
                ? isScheduledWorkout
                  ? 'Workout day · Trained'
                  : 'Rest day · Trained'
                : isScheduledWorkout
                  ? 'Scheduled workout day'
                  : 'Rest day';
              return (
                <div
                  key={day.key}
                  className={`week-dot ${day.trained ? 'is-done' : ''} ${
                    !day.trained && isScheduledWorkout ? 'is-scheduled' : ''
                  } ${!day.trained && isRest ? 'is-rest' : ''} ${day.isToday ? 'is-today' : ''}`}
                  title={`${day.fullLabel}: ${statusLabel}`}
                  aria-label={`${day.fullLabel}: ${statusLabel}`}
                >
                  <span>{day.shortLabel}</span>
                </div>
              );
            })}
          </div>
          {hasSchedule && (
            <div className="week-dots-legend" aria-hidden="true">
              <span className="week-dots-legend__item">
                <i className="week-dots-legend__swatch week-dots-legend__swatch--workout" />
                Workout
              </span>
              <span className="week-dots-legend__item">
                <i className="week-dots-legend__swatch week-dots-legend__swatch--rest" />
                Rest
              </span>
              <span className="week-dots-legend__item">
                <i className="week-dots-legend__swatch week-dots-legend__swatch--done" />
                Done
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Backup reminder */}
      {showBackupBanner && (
        <div className="banner banner--info" role="region" aria-label="Backup reminder">
          <div>
            <strong>Back up your progress.</strong> You have logged 5+ training days without a
            recent backup file.
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => onNavigate('settings')}
          >
            Go to Backup
          </button>
        </div>
      )}

      {/* Welcome back card (>= 5 days inactive, zero guilt) */}
      {showWelcomeBack && latestOverallSet && (
        <div className="banner banner--welcome" role="region" aria-label="Welcome back">
          <div>
            <strong>Welcome back.</strong> Rest days and breaks are normal. Pick up where you left
            off on{' '}
            <strong>
              {exerciseMap.get(latestOverallSet.exerciseId)?.name ?? 'your last lift'}
            </strong>
            .
          </div>
          <div className="banner__actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                const ex = exerciseMap.get(latestOverallSet.exerciseId);
                if (ex) selectExercise(ex);
                setDismissedWelcomeBack(true);
              }}
            >
              Jump to {exerciseMap.get(latestOverallSet.exerciseId)?.name ?? 'Last Lift'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setDismissedWelcomeBack(true)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Live region toast for PRs / Undo */}
      <div className="sr-live-region" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className={`toast-bar ${toast.isPr ? 'toast-bar--pr' : ''}`}>
            <div className="toast-bar__text">
              {toast.isPr ? <IconStar size={18} /> : <IconCheck size={18} />}
              <span>{toast.message}</span>
            </div>
            {toast.undoSetIds && toast.undoSetIds.length > 0 && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={handleUndo}>
                <IconUndo size={15} /> Undo
              </button>
            )}
          </div>
        )}
      </div>

      {/* Workout Programs Builder & Selector */}
      <ProgramPanel
        programs={programs}
        exercises={exercises}
        selectedProgramId={selectedProgramId}
        onSelectProgram={handleSelectProgram}
        onProgramSaved={(saved, isEdit) => {
          const firstEx = saved.exerciseIds
            .map((id) => exerciseMap.get(id))
            .find((ex): ex is Exercise => Boolean(ex));
          if (firstEx) selectExercise(firstEx);
          setToast({
            message: isEdit
              ? `Updated program "${saved.name}" (${formatProgramDays(saved.days)}).`
              : `Created program "${saved.name}" (${formatProgramDays(saved.days)}).`,
          });
        }}
        onProgramDeleted={(name) => {
          setToast({
            message: `Deleted program "${name}". Your logged sets are still safe in History.`,
          });
        }}
      />

      {/* Main 2-column desktop workspace */}
      <div className="log-layout">
        {/* Left: Fast Logging Card */}
        <section className="card card--log" aria-label="Log a workout set">
          <div className="card__head">
            <div>
              <h2 className="card__title">Log Set</h2>
              <p className="card__sub">
                Write your own exercise or pick from suggestions. Everything syncs to Progress &amp;
                History automatically.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="log-form" noValidate>
            {/* Write-your-own exercise combobox + Add to list */}
            <div className="field" ref={comboboxRef}>
              <label htmlFor="exercise-input" className="field__label">
                Exercise
              </label>
              <div className="exercise-input-row">
                <div className="combobox-wrap">
                  <input
                    id="exercise-input"
                    type="text"
                    role="combobox"
                    aria-expanded={suggestionsOpen}
                    aria-autocomplete="list"
                    aria-controls="exercise-suggestions-list"
                    autoComplete="off"
                    className="input"
                    placeholder="Write your exercise (e.g. Incline Press, Squat)..."
                    value={exerciseInput}
                    onFocus={() => setSuggestionsOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExerciseInput(val);
                      setSuggestionsOpen(true);
                      setHighlightedIdx(-1);
                      setError(null);
                      const clean = normalizeExerciseName(val).toLowerCase();
                      const match = exercises.find((ex) => ex.name.toLowerCase() === clean);
                      setSelectedExerciseId(match ? match.id : '');
                    }}
                    onKeyDown={handleInputKeyDown}
                  />

                  {suggestionsOpen &&
                    (suggestionMatches.length > 0 ||
                      (normalizedInput && !exactMatchedExercise)) && (
                      <ul
                        id="exercise-suggestions-list"
                        role="listbox"
                        aria-label="Exercise suggestions"
                        className="suggestions-menu"
                      >
                        {suggestionMatches.map((ex, idx) => {
                          const isMine = myExerciseIds.has(ex.id);
                          return (
                            <li
                              key={ex.id}
                              role="option"
                              aria-selected={activeExerciseId === ex.id}
                              className={`suggestion-item ${
                                highlightedIdx === idx ? 'is-highlighted' : ''
                              }`}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectExercise(ex);
                              }}
                            >
                              <span className="suggestion-item__name">{ex.name}</span>
                              <span className="suggestion-item__meta">
                                {isMine ? 'My list' : 'Suggested'}
                              </span>
                            </li>
                          );
                        })}

                        {normalizedInput && !exactMatchedExercise && (
                          <li
                            role="option"
                            aria-selected={false}
                            className={`suggestion-item suggestion-item--create ${
                              highlightedIdx === suggestionMatches.length ? 'is-highlighted' : ''
                            }`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              void handleAddToList(normalizedInput);
                            }}
                          >
                            <span className="suggestion-item__name">
                              <IconPlus size={15} /> Add &ldquo;{normalizedInput}&rdquo; to my
                              exercises
                            </span>
                            <span className="suggestion-item__meta">New</span>
                          </li>
                        )}
                      </ul>
                    )}
                </div>

                <button
                  type="button"
                  className="btn btn--secondary exercise-add-btn"
                  onClick={() => void handleAddToList()}
                  disabled={addBtnDisabled}
                  title={
                    activeProgram
                      ? isAlreadyInActiveProgram
                        ? `Already in ${activeProgram.name}`
                        : `Add this exercise to ${activeProgram.name}`
                      : isAlreadyInMyList
                        ? 'Already in your exercise list'
                        : 'Add this exercise to your list'
                  }
                >
                  <IconPlus size={16} />
                  <span>
                    {activeProgram
                      ? isAlreadyInActiveProgram
                        ? 'In Program'
                        : 'Add'
                      : isAlreadyInMyList
                        ? 'Listed'
                        : 'Add'}
                  </span>
                </button>
              </div>

              {/* Quick 1-tap option to add typed/selected exercise to any existing program */}
              {programs.length > 0 && normalizedInput && (
                <div className="add-to-program-row" role="group" aria-label="Add exercise to an existing program">
                  <span className="add-to-program-row__label">Add to program:</span>
                  <div className="add-to-program-row__pills">
                    {programs.map((prog) => {
                      const alreadyIn = exactMatchedExercise
                        ? prog.exerciseIds.includes(exactMatchedExercise.id)
                        : false;
                      return (
                        <button
                          key={prog.id}
                          type="button"
                          className={`program-assign-pill ${alreadyIn ? 'is-added' : ''}`}
                          onClick={() => void handleAddToProgram(prog.id)}
                          disabled={alreadyIn}
                          aria-label={
                            alreadyIn
                              ? `${normalizedInput} is already in ${prog.name}`
                              : `Add ${normalizedInput} to ${prog.name} program`
                          }
                        >
                          {alreadyIn ? <IconCheck size={13} /> : <IconPlus size={13} />}
                          <span>{prog.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Active Program exercises, OR user's own exercise list, OR starter suggestions */}
            {activeProgram && programExercises.length > 0 ? (
              <div className="exercise-list-block">
                <div className="exercise-list-block__head">
                  <span className="exercise-list-block__label">
                    {activeProgram.name} Exercises ({activeProgramCompletedCount}/
                    {programExercises.length} done today)
                  </span>
                  <span className="exercise-list-block__hint">
                    {formatProgramDays(activeProgram.days)} · Tap to switch
                  </span>
                </div>
                <div
                  className="chip-row chip-row--compact"
                  role="group"
                  aria-label={`${activeProgram.name} exercises`}
                >
                  {programExercises.map((ex, idx) => {
                    const todayCount = todayCountsByExercise.get(ex.id) ?? 0;
                    const isActive = activeExerciseId === ex.id;
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        className={`chip ${isActive ? 'is-active' : ''}`}
                        onClick={() => selectExercise(ex)}
                      >
                        <span className="chip__order">{idx + 1}.</span>
                        <span>{ex.name}</span>
                        {todayCount > 0 && (
                          <span className="chip__count" title={`${todayCount} sets today`}>
                            {todayCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : myExercises.length > 0 ? (
              <div className="exercise-list-block">
                <div className="exercise-list-block__head">
                  <span className="exercise-list-block__label">
                    My Exercises ({myExercises.length})
                  </span>
                  <span className="exercise-list-block__hint">Tap to switch</span>
                </div>
                <div className="chip-row chip-row--compact" role="group" aria-label="My exercises">
                  {myExercises.map((ex) => {
                    const todayCount = todayCountsByExercise.get(ex.id) ?? 0;
                    const hasAnySets = loggedExerciseIds.has(ex.id);
                    const isActive = activeExerciseId === ex.id;
                    return (
                      <div
                        key={ex.id}
                        className={`exercise-chip-group ${isActive ? 'is-active' : ''}`}
                      >
                        <button
                          type="button"
                          className={`chip ${isActive ? 'is-active' : ''}`}
                          onClick={() => selectExercise(ex)}
                        >
                          <span>{ex.name}</span>
                          {todayCount > 0 && (
                            <span className="chip__count" title={`${todayCount} sets today`}>
                              {todayCount}
                            </span>
                          )}
                        </button>
                        {!hasAnySets && (
                          <button
                            type="button"
                            className="chip-remove-btn"
                            onClick={() => void handleRemoveFromList(ex)}
                            aria-label={`Remove ${ex.name} from your list`}
                            title="Remove from list"
                          >
                            <IconClose size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="exercise-list-block">
                <div className="exercise-list-block__head">
                  <span className="exercise-list-block__label">Suggested exercises</span>
                  <span className="exercise-list-block__hint">
                    Type your own above or tap a suggestion
                  </span>
                </div>
                <div
                  className="chip-row chip-row--compact"
                  role="group"
                  aria-label="Suggested exercises"
                >
                  {starterSuggestions.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      className={`chip ${activeExerciseId === ex.id ? 'is-active' : ''}`}
                      onClick={() => selectExercise(ex)}
                    >
                      {ex.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Previous set bar + 1-tap repeat */}
            <div className="prev-set-bar">
              {lastSetForExercise && displayExerciseName ? (
                <>
                  <div>
                    <span className="prev-set-bar__label">Previous {displayExerciseName}</span>
                    <strong className="prev-set-bar__val">
                      {formatWeight(lastSetForExercise.weightKg, unit)} × {lastSetForExercise.reps}{' '}
                      {lastSetForExercise.reps === 1 ? 'rep' : 'reps'}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={handleRepeatLast}
                    disabled={submitting}
                  >
                    <IconRepeat size={16} />
                    Repeat Last Set
                  </button>
                </>
              ) : displayExerciseName ? (
                <div className="prev-set-bar__empty">
                  <span>
                    {exactMatchedExercise
                      ? `First time logging ${displayExerciseName} — enter your starting weight and reps.`
                      : `New exercise "${displayExerciseName}" — will be saved to your list when you log.`}
                  </span>
                </div>
              ) : (
                <div className="prev-set-bar__empty">
                  <span>Write your exercise above or tap a suggestion to get started.</span>
                </div>
              )}
            </div>

            <div className="inputs-row inputs-row--three">
              <div className="field">
                <label htmlFor="weight-input" className="field__label">
                  Weight ({unit})
                </label>
                <div className="stepper-input">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => stepWeight(-weightStep)}
                    aria-label={`Decrease weight by ${weightStep} ${unit}`}
                  >
                    −
                  </button>
                  <input
                    id="weight-input"
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0.5"
                    max={unit === 'kg' ? '2000' : '4409'}
                    className="input input--num"
                    value={weightInput}
                    onChange={(e) => {
                      setWeightInput(e.target.value);
                      setError(null);
                    }}
                    required
                  />
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => stepWeight(weightStep)}
                    aria-label={`Increase weight by ${weightStep} ${unit}`}
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="reps-input" className="field__label">
                  Repetitions
                </label>
                <div className="stepper-input">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => stepReps(-1)}
                    aria-label="Decrease reps by 1"
                  >
                    −
                  </button>
                  <input
                    id="reps-input"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    max="100"
                    className="input input--num"
                    value={repsInput}
                    onChange={(e) => {
                      setRepsInput(e.target.value);
                      setError(null);
                    }}
                    required
                  />
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => stepReps(1)}
                    aria-label="Increase reps by 1"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="sets-input" className="field__label">
                  Sets
                </label>
                <div className="stepper-input">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => stepSets(-1)}
                    aria-label="Decrease sets by 1"
                  >
                    −
                  </button>
                  <input
                    id="sets-input"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    max="20"
                    className="input input--num"
                    value={setsInput}
                    onChange={(e) => {
                      setSetsInput(e.target.value);
                      setError(null);
                    }}
                    required
                  />
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => stepSets(1)}
                    aria-label="Increase sets by 1"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn btn--primary btn--log-submit"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : Number(setsInput) > 1 && Number.isInteger(Number(setsInput))
                  ? `Log ${Number(setsInput)} sets`
                  : 'Log set'}
            </button>
          </form>

          {/* Since you started quick progress */}
          {selectedProgress &&
            selectedProgress.firstSessionBestKg !== null &&
            selectedProgress.currentBestKg !== null &&
            displayExerciseName && (
              <div className="since-started-strip">
                <span className="since-started-strip__label">
                  Since you started {displayExerciseName}:
                </span>
                <strong>
                  {formatWeight(selectedProgress.firstSessionBestKg, unit)} →{' '}
                  {formatWeight(selectedProgress.currentBestKg, unit)}
                  {selectedProgress.changePct !== null && selectedProgress.changePct > 0
                    ? ` (+${selectedProgress.changePct}%)`
                    : ''}
                </strong>
              </div>
            )}
        </section>

        {/* Right: Recent Sets */}
        <section className="card card--recent" aria-label="Recent sets">
          <div className="card__head">
            <div>
              <h2 className="card__title">Recent Sets</h2>
              <p className="card__sub">
                {recentSets.length > 0
                  ? 'Your latest logged work. Every set is saved to your Daily Records.'
                  : 'Your logged sets will appear here instantly.'}
              </p>
            </div>
            {(sets.length > 0 || myExercises.length > 0) && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => onNavigate('history')}
              >
                Daily Records
              </button>
            )}
          </div>

          {recentSets.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">No sets logged yet</p>
              <p className="empty-state__desc">
                Write your exercise on the left (or tap a suggestion), enter your weight and reps,
                and select <strong>Log set</strong>.
              </p>
            </div>
          ) : (
            <ul className="set-list">
              {recentSets.map((s) => {
                const exName = exerciseMap.get(s.exerciseId)?.name ?? 'Exercise';
                const isToday = localDateKey(s.createdAt) === todayKey;
                const est1rm = e1rm(s.weightKg, s.reps);
                return (
                  <li key={s.id} className="set-row">
                    <div className="set-row__main">
                      <div className="set-row__top">
                        <strong className="set-row__ex">{exName}</strong>
                        <span className="set-row__time">
                          {isToday
                            ? new Date(s.createdAt).toLocaleTimeString(undefined, {
                                hour: 'numeric',
                                minute: '2-digit',
                              })
                            : new Date(s.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                        </span>
                      </div>
                      <div className="set-row__metrics">
                        <span className="set-row__weight">
                          {formatWeight(s.weightKg, unit)} × {s.reps}
                        </span>
                        <span className="set-row__e1rm">
                          Est. 1RM {formatWeight(est1rm, unit)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn icon-btn--subtle"
                      onClick={() => handleDeleteSet(s)}
                      aria-label={`Delete ${exName} set of ${formatWeight(s.weightKg, unit)} for ${s.reps} reps`}
                      title="Remove set"
                    >
                      <IconTrash size={17} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {todaySetsCount > 0 && (
            <div className="workout-complete-bar">
              <div className="workout-complete-bar__info">
                <strong>
                  {activeProgram &&
                  programExercises.length > 0 &&
                  activeProgramCompletedCount >= programExercises.length
                    ? `${activeProgram.name} complete!`
                    : "Today's workout saved"}
                </strong>
                <span>
                  {todayExercisesCompletedCount}{' '}
                  {todayExercisesCompletedCount === 1 ? 'exercise' : 'exercises'} ·{' '}
                  {todaySetsCount} {todaySetsCount === 1 ? 'set' : 'sets'} logged
                </span>
              </div>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onNavigate('history')}
              >
                Finish &amp; View Progress <IconArrowRight size={16} />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
