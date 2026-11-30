import { useEffect, useMemo, useState } from 'react';
import type { Exercise, UserSettings, WorkoutProgram, WorkoutSet } from '../db';
import {
  formatProgramDays,
  formatWeight,
  getConsistencyCalendar,
  getDailyWorkoutRecords,
  getTodayDayOfWeek,
  getTotalTrainingDays,
  getWeeklyTrainingDays,
  liftProgress,
  localDateKey,
} from '../lib';
import { ConsistencyCalendar } from '../components/ConsistencyCalendar';
import { ProgressChart } from '../components/ProgressChart';
import { IconArrowRight, IconStar } from '../components/Icons';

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
  const [viewMode, setViewMode] = useState<'daily' | 'exercise'>('daily');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [metric, setMetric] = useState<'weight' | 'e1rm'>('weight');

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

  // User's own exercises (custom-added or logged) vs system suggestions
  const myExercises = useMemo(
    () => exercises.filter((ex) => ex.isCustom || loggedExerciseIds.has(ex.id)),
    [exercises, loggedExerciseIds]
  );

  const myExerciseIds = useMemo(
    () => new Set(myExercises.map((e) => e.id)),
    [myExercises]
  );

  const suggestedExercises = useMemo(
    () => exercises.filter((ex) => !myExerciseIds.has(ex.id)),
    [exercises, myExerciseIds]
  );

  // Pick first exercise with logged sets, else first of user's exercises, else first exercise
  useEffect(() => {
    if (selectedExerciseId && exerciseMap.has(selectedExerciseId)) return;
    if (exercises.length === 0) return;
    const firstLogged = exercises.find((ex) => loggedExerciseIds.has(ex.id));
    if (firstLogged) {
      setSelectedExerciseId(firstLogged.id);
    } else if (myExercises.length > 0) {
      setSelectedExerciseId(myExercises[0].id);
    } else {
      setSelectedExerciseId(exercises[0].id);
    }
  }, [exercises, myExercises, loggedExerciseIds, selectedExerciseId, exerciseMap]);

  const totalTrainingDays = useMemo(() => getTotalTrainingDays(sets), [sets]);
  const weekly = useMemo(() => getWeeklyTrainingDays(sets), [sets]);
  const calendarCells = useMemo(() => getConsistencyCalendar(sets, 12), [sets]);
  const dailyRecords = useMemo(() => getDailyWorkoutRecords(sets), [sets]);

  const totalDailyPrs = useMemo(
    () => dailyRecords.reduce((acc, day) => acc + day.prCount, 0),
    [dailyRecords]
  );

  const visibleDailyRecords = useMemo(() => {
    if (!selectedDateKey) return dailyRecords;
    return dailyRecords.filter((d) => d.dateKey === selectedDateKey);
  }, [dailyRecords, selectedDateKey]);

  // Per-exercise summaries for the user's own exercise list
  const myExerciseSummaries = useMemo(() => {
    return myExercises.map((ex) => ({
      exercise: ex,
      progress: liftProgress(sets, ex.id),
    }));
  }, [myExercises, sets]);

  const progress = useMemo(
    () => (selectedExerciseId ? liftProgress(sets, selectedExerciseId) : null),
    [sets, selectedExerciseId]
  );

  const selectedExercise = exerciseMap.get(selectedExerciseId);
  const exerciseName = selectedExercise?.name ?? 'Exercise';

  const prCount = useMemo(() => {
    if (!progress) return 0;
    return progress.sessions.filter((s) =>
      metric === 'weight' ? s.isWeightPr : s.isE1rmPr
    ).length;
  }, [progress, metric]);

  const inspectExercise = (exerciseId: string) => {
    setSelectedExerciseId(exerciseId);
    setViewMode('exercise');
  };

  const handleToggleDateFilter = (dateKey: string) => {
    setSelectedDateKey((prev) => (prev === dateKey ? null : dateKey));
  };

  if (loading) {
    return (
      <div className="page-loading" role="status" aria-live="polite">
        Loading your progress and history...
      </div>
    );
  }

  const todayKey = localDateKey(Date.now());
  const todayDay = getTodayDayOfWeek();

  // Helper to match a daily record's exercises against user's programs with completion counts
  const getMatchingPrograms = (dayExerciseIds: string[]) => {
    const idSet = new Set(dayExerciseIds);
    return programs
      .map((p) => {
        const done = p.exerciseIds.filter((id) => idSet.has(id)).length;
        return {
          id: p.id,
          name: p.name,
          done,
          total: p.exerciseIds.length,
          complete: p.exerciseIds.length > 0 && done >= p.exerciseIds.length,
        };
      })
      .filter((m) => m.done > 0);
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });

  // Latest set per exercise (for showing latest work in Your Programs)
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

  return (
    <div className="tracker-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Progress &amp; history</h1>
          <p className="page-subtitle">
            Review your daily workout records, your full exercise list, and lift-by-lift
            progression.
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
          </div>

          {viewMode === 'exercise' && (
            <div className="header-control">
              <label htmlFor="history-exercise-select" className="field__label">
                Inspect Exercise
              </label>
              <select
                id="history-exercise-select"
                className="input input--select"
                value={selectedExerciseId}
                onChange={(e) => setSelectedExerciseId(e.target.value)}
              >
                {myExercises.length > 0 && (
                  <optgroup label="My Exercises">
                    {myExercises.map((ex) => {
                      const count = sets.filter((s) => s.exerciseId === ex.id).length;
                      return (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} {count > 0 ? `(${count})` : '(0)'}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
                {suggestedExercises.length > 0 && (
                  <optgroup label="Suggested Exercises">
                    {suggestedExercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          )}
        </div>
      </div>

      {viewMode === 'daily' ? (
        <>
          {/* Daily Overview KPIs */}
          <section className="kpi-grid" aria-label="Workout overview metrics">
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

          {/* Daily Workout Records Feed (Hero view of completed workouts) */}
          <section className="card" aria-label="Daily workout records">
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">Daily Workout Records</h2>
                <p className="card__sub">
                  {selectedDateKey
                    ? `Showing workout record for ${selectedDateKey}.`
                    : dailyRecords.length > 0
                      ? `${dailyRecords.length} ${dailyRecords.length === 1 ? 'day' : 'days'} recorded — every program, exercise, weight, rep, and set logged.`
                      : 'Every workout day you complete in Workout Log will appear here automatically.'}
                </p>
              </div>
              {selectedDateKey ? (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setSelectedDateKey(null)}
                >
                  Clear date filter
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onNavigate('log')}
                >
                  Log Workout <IconArrowRight size={15} />
                </button>
              )}
            </div>

            {visibleDailyRecords.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">No daily workout records yet</p>
                <p className="empty-state__desc">
                  Log your sets on the Workout Log tab to build your daily record history.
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
              <div className="daily-record-list">
                {visibleDailyRecords.map((day) => {
                  const isToday = day.dateKey === todayKey;
                  const matchedPrograms = getMatchingPrograms(
                    day.exercises.map((e) => e.exerciseId)
                  );
                  const startTime = formatTime(day.timestamp);
                  const endTime = formatTime(day.lastTimestamp);
                  const timeSpan = startTime === endTime ? startTime : `${startTime} – ${endTime}`;
                  return (
                    <article key={day.dateKey} className="daily-record">
                      <div className="daily-record__head">
                        <div className="daily-record__date-wrap">
                          <h3 className="daily-record__date">
                            {new Date(day.timestamp).toLocaleDateString(undefined, {
                              weekday: 'long',
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </h3>
                          {isToday && <span className="tag">Today</span>}
                          {matchedPrograms.map((prog) => (
                            <span
                              key={prog.id}
                              className={`tag ${prog.complete ? 'tag--accent' : ''}`}
                            >
                              {prog.name} · {prog.done}/{prog.total}
                              {prog.complete ? ' ✓' : ''}
                            </span>
                          ))}
                          {day.prCount > 0 && (
                            <span className="tag tag--accent">
                              <IconStar size={12} /> {day.prCount}{' '}
                              {day.prCount === 1 ? 'PR' : 'PRs'}
                            </span>
                          )}
                        </div>
                        <div className="daily-record__summary">
                          <span>{timeSpan}</span>
                          <span>·</span>
                          <span>
                            {day.exerciseCount}{' '}
                            {day.exerciseCount === 1 ? 'exercise' : 'exercises'}
                          </span>
                          <span>·</span>
                          <span>
                            {day.totalSets} {day.totalSets === 1 ? 'set' : 'sets'}
                          </span>
                          <span>·</span>
                          <span>{day.totalReps} reps</span>
                          <span>·</span>
                          <span>Vol {formatWeight(day.totalVolumeKg, unit)}</span>
                        </div>
                      </div>

                      <ul className="daily-exercise-list">
                        {day.exercises.map((exDay) => {
                          const exName = exerciseMap.get(exDay.exerciseId)?.name ?? 'Exercise';
                          return (
                            <li key={exDay.exerciseId} className="daily-exercise-item">
                              <div className="daily-exercise-item__top">
                                <button
                                  type="button"
                                  className="daily-exercise-item__link"
                                  onClick={() => inspectExercise(exDay.exerciseId)}
                                >
                                  <span>{exName}</span>
                                  <IconArrowRight size={14} />
                                </button>
                                <div className="daily-exercise-item__right">
                                  {exDay.hasPr && (
                                    <span className="tag tag--accent">
                                      <IconStar size={11} /> PR
                                    </span>
                                  )}
                                  <span className="daily-exercise-item__best">
                                    Best {formatWeight(exDay.bestWeightKg, unit)} · Est. 1RM{' '}
                                    {formatWeight(exDay.bestE1rmKg, unit)} · {exDay.totalReps} reps
                                  </span>
                                </div>
                              </div>

                              <div className="daily-set-pills">
                                {exDay.sets.map((st, idx) => (
                                  <span key={st.id} className="daily-set-pill">
                                    <span className="daily-set-pill__idx">#{idx + 1}</span>
                                    <strong>
                                      {formatWeight(st.weightKg, unit)} × {st.reps}
                                    </strong>
                                    <span className="daily-set-pill__time">
                                      {formatTime(st.createdAt)}
                                    </span>
                                  </span>
                                ))}
                              </div>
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

          {/* Workout Programs Schedule Card */}
          {programs.length > 0 && (
            <section className="card" aria-label="Your workout programs">
              <div className="card__head card__head--wrap">
                <div>
                  <h2 className="card__title">Your Programs</h2>
                  <p className="card__sub">
                    Your scheduled training splits, connected exercises, and latest logged numbers.
                    Tap any exercise to inspect its progression chart.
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
                          return (
                            <li key={ex.id}>
                              <button
                                type="button"
                                className="history-program-ex-row"
                                onClick={() => inspectExercise(ex.id)}
                              >
                                <div className="history-program-ex-row__left">
                                  <strong>{ex.name}</strong>
                                  <span>
                                    {lastSet
                                      ? `Last: ${formatWeight(lastSet.weightKg, unit)} × ${lastSet.reps}`
                                      : 'Not logged yet'}
                                    {todayCount > 0 && ` · ${todayCount} today`}
                                  </span>
                                </div>
                                <span className="history-program-ex-row__best">
                                  {exProg.currentBestKg !== null
                                    ? `Best ${formatWeight(exProg.currentBestKg, unit)}`
                                    : '—'}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* My Exercises Schedule / Overview */}
          <section className="card" aria-label="Your listed exercises">
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">My Exercises</h2>
                <p className="card__sub">
                  Exercises you wrote down or logged in Workout Log. Tap any lift to inspect its
                  progression chart.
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

            {myExerciseSummaries.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">Your exercise list is empty</p>
                <p className="empty-state__desc">
                  Head to Workout Log, write down your exercises or lifting schedule, and they will
                  appear here automatically.
                </p>
              </div>
            ) : (
              <div className="my-exercise-grid">
                {myExerciseSummaries.map(({ exercise, progress: exProg }) => (
                  <button
                    key={exercise.id}
                    type="button"
                    className="my-exercise-tile"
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
                    <div className="my-exercise-tile__meta">
                      <span>
                        {exProg.totalSessions}{' '}
                        {exProg.totalSessions === 1 ? 'day' : 'days'} · {exProg.totalSets}{' '}
                        {exProg.totalSets === 1 ? 'set' : 'sets'}
                      </span>
                      {exProg.changePct !== null && exProg.changePct > 0 && (
                        <span className="tag tag--accent">+{exProg.changePct}%</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 12-Week Consistency Calendar */}
          <section className="card" aria-label="12-week consistency calendar">
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">12-Week Consistency</h2>
                <p className="card__sub">
                  Every lit square is a day you showed up. Weeks run Monday to Sunday.
                </p>
              </div>
              {selectedDateKey && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setSelectedDateKey(null)}
                >
                  Show All Days
                </button>
              )}
            </div>
            <ConsistencyCalendar
              cells={calendarCells}
              selectedDateKey={selectedDateKey}
              onSelectDate={handleToggleDateFilter}
            />
          </section>
        </>
      ) : (
        <>
          {/* Per-Exercise KPI Cards */}
          <section className="kpi-grid" aria-label="Strength summary metrics">
            <div className="kpi-card">
              <span className="kpi-card__label">Total Sessions</span>
              <strong className="kpi-card__value">{progress?.totalSessions ?? 0}</strong>
              <span className="kpi-card__sub">
                {progress?.totalSets ?? 0} {(progress?.totalSets ?? 0) === 1 ? 'set' : 'sets'} on{' '}
                {exerciseName}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-card__label">Best Weight · {exerciseName}</span>
              <strong className="kpi-card__value">
                {progress?.currentBestKg !== null && progress?.currentBestKg !== undefined
                  ? formatWeight(progress.currentBestKg, unit)
                  : '—'}
              </strong>
              <span className="kpi-card__sub">
                {progress?.firstSessionBestKg !== null &&
                progress?.firstSessionBestKg !== undefined &&
                progress.currentBestKg !== null
                  ? `Since start: ${formatWeight(progress.firstSessionBestKg, unit)} → ${formatWeight(
                      progress.currentBestKg,
                      unit
                    )}${progress.changePct !== null && progress.changePct > 0 ? ` (+${progress.changePct}%)` : ''}`
                  : 'Log your first set to start'}
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-card__label">Est. 1RM (Epley)</span>
              <strong className="kpi-card__value">
                {progress?.bestE1rmKg !== null && progress?.bestE1rmKg !== undefined
                  ? formatWeight(progress.bestE1rmKg, unit)
                  : '—'}
              </strong>
              <span className="kpi-card__sub">Estimated max weight for 1 single rep</span>
            </div>

            <div className="kpi-card">
              <span className="kpi-card__label">Personal Records</span>
              <strong className="kpi-card__value">{prCount}</strong>
              <span className="kpi-card__sub">
                Weekly goal: {weekly.daysCompleted} / {settings.weeklyGoal} days
              </span>
            </div>
          </section>

          {/* Main Chart Card */}
          <section className="card" aria-label={`${exerciseName} strength chart`}>
            <div className="card__head card__head--wrap">
              <div>
                <h2 className="card__title">{exerciseName} Progression</h2>
                <p className="card__sub">
                  {metric === 'weight'
                    ? 'Heaviest weight lifted in each training session.'
                    : 'Estimated 1-rep max (Epley formula) — compares different rep ranges fairly.'}
                </p>
              </div>
              <div className="segmented" role="group" aria-label="Chart metric">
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

            <ProgressChart
              sessions={progress?.sessions ?? []}
              metric={metric}
              unit={unit}
              exerciseName={exerciseName}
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
          </section>

          {/* Consistency & Exercise Sessions */}
          <div className="history-bottom-grid">
            <section className="card" aria-label="12-week consistency calendar">
              <div className="card__head">
                <div>
                  <h2 className="card__title">12-Week Consistency</h2>
                  <p className="card__sub">
                    Every lit square is a day you showed up. Weeks run Monday to Sunday.
                  </p>
                </div>
              </div>
              <ConsistencyCalendar cells={calendarCells} />
            </section>

            <section className="card" aria-label={`${exerciseName} session history`}>
              <div className="card__head">
                <div>
                  <h2 className="card__title">{exerciseName} Sessions</h2>
                  <p className="card__sub">
                    {progress && progress.sessions.length > 0
                      ? `${progress.sessions.length} ${progress.sessions.length === 1 ? 'session' : 'sessions'} recorded`
                      : 'No sessions yet'}
                  </p>
                </div>
              </div>

              {!progress || progress.sessions.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-state__title">No history for {exerciseName}</p>
                  <p className="empty-state__desc">
                    Log a set on the Workout Log tab to see session breakdowns here.
                  </p>
                </div>
              ) : (
                <ul className="session-list">
                  {[...progress.sessions].reverse().map((s) => {
                    const isPr = metric === 'weight' ? s.isWeightPr : s.isE1rmPr;
                    return (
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
                          {isPr && (
                            <span className="tag tag--accent">
                              <IconStar size={12} /> PR
                            </span>
                          )}
                          <strong className="session-row__weight">
                            {formatWeight(s.bestWeightKg, unit)}
                          </strong>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
