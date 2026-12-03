import animalsData from './data/animals.json';

export type WeightUnit = 'kg' | 'lb';

/** ISO weekday: 1 = Monday ... 7 = Sunday */
export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const DAYS_OF_WEEK: ReadonlyArray<{
  day: DayOfWeek;
  short: string;
  letter: string;
  full: string;
}> = [
  { day: 1, short: 'Mon', letter: 'M', full: 'Monday' },
  { day: 2, short: 'Tue', letter: 'T', full: 'Tuesday' },
  { day: 3, short: 'Wed', letter: 'W', full: 'Wednesday' },
  { day: 4, short: 'Thu', letter: 'T', full: 'Thursday' },
  { day: 5, short: 'Fri', letter: 'F', full: 'Friday' },
  { day: 6, short: 'Sat', letter: 'S', full: 'Saturday' },
  { day: 7, short: 'Sun', letter: 'S', full: 'Sunday' },
];

export function getTodayDayOfWeek(now: Date = new Date()): DayOfWeek {
  const jsDay = now.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  return (jsDay === 0 ? 7 : jsDay) as DayOfWeek;
}

export function formatProgramDays(days: readonly DayOfWeek[]): string {
  if (days.length === 0) return 'Any day';
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  const labelMap = new Map(DAYS_OF_WEEK.map((d) => [d.day, d.short]));
  return sorted.map((d) => labelMap.get(d) ?? '').filter(Boolean).join(', ');
}

export function getProgramsForDay<T extends { days: readonly DayOfWeek[] }>(
  programs: readonly T[],
  day: DayOfWeek
): T[] {
  return programs.filter((p) => p.days.includes(day));
}

export function normalizeWorkoutDays(days: readonly DayOfWeek[]): DayOfWeek[] {
  const valid = new Set<DayOfWeek>();
  for (const d of days) {
    if (d >= 1 && d <= 7 && Number.isInteger(d)) {
      valid.add(d);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function getRestDays(workoutDays: readonly DayOfWeek[]): DayOfWeek[] {
  const selected = new Set(normalizeWorkoutDays(workoutDays));
  return DAYS_OF_WEEK.map((d) => d.day).filter((d) => !selected.has(d));
}

export function isScheduledRestDay(
  day: DayOfWeek,
  workoutDays?: readonly DayOfWeek[]
): boolean {
  if (!workoutDays || workoutDays.length === 0) return false;
  return !workoutDays.includes(day);
}

export function formatDayList(days: readonly DayOfWeek[]): string {
  const sorted = normalizeWorkoutDays(days);
  if (sorted.length === 0) return 'None';
  if (sorted.length === 7) return 'Every day (Mon–Sun)';
  const labelMap = new Map(DAYS_OF_WEEK.map((d) => [d.day, d.short]));
  return sorted
    .map((d) => labelMap.get(d) ?? '')
    .filter(Boolean)
    .join(', ');
}

export interface ScheduleValidationResult {
  ok: boolean;
  workoutDays?: DayOfWeek[];
  restDays?: DayOfWeek[];
  error?: string;
}

export function validateWeeklySchedule(
  daysPerWeek: number | null,
  workoutDays: readonly DayOfWeek[]
): ScheduleValidationResult {
  if (daysPerWeek === null || !Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
    return { ok: false, error: 'Choose how many days per week you plan to work out (1 to 7).' };
  }
  const normalized = normalizeWorkoutDays(workoutDays);
  if (normalized.length < daysPerWeek) {
    const remaining = daysPerWeek - normalized.length;
    return {
      ok: false,
      error: `Pick ${remaining} more workout ${remaining === 1 ? 'day' : 'days'} to match your ${daysPerWeek}-day goal.`,
    };
  }
  if (normalized.length > daysPerWeek) {
    return {
      ok: false,
      error: `Select exactly ${daysPerWeek} workout ${daysPerWeek === 1 ? 'day' : 'days'}.`,
    };
  }
  return {
    ok: true,
    workoutDays: normalized,
    restDays: getRestDays(normalized),
  };
}

export interface AnimalTier {
  minKg: number;
  id: string;
  name: string;
  emoji: string;
}

export interface WorkoutSetLike {
  id: string;
  sessionId: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export const LB_PER_KG = 2.20462262185;
export const ANIMAL_LADDER: readonly AnimalTier[] = animalsData as AnimalTier[];

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function toDisplay(weightKg: number, unit: WeightUnit): number {
  if (unit === 'lb') {
    return round1(weightKg * LB_PER_KG);
  }
  return round1(weightKg);
}

export function fromDisplay(value: number, unit: WeightUnit): number {
  if (unit === 'lb') {
    return Math.round((value / LB_PER_KG) * 1000) / 1000;
  }
  return Math.round(value * 1000) / 1000;
}

export function formatWeight(weightKg: number, unit: WeightUnit): string {
  const val = toDisplay(weightKg, unit);
  const formatted = Number.isInteger(val) ? String(val) : val.toFixed(1);
  return `${formatted} ${unit}`;
}

/**
 * Epley estimated 1-rep max formula.
 * For 1 rep, returns the weight lifted directly.
 */
export function e1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return round1(weightKg);
  return round1(weightKg * (1 + reps / 30));
}

export interface AnimalMatch {
  current: AnimalTier;
  next: AnimalTier | null;
  kgToNext: number;
  progressPct: number;
  tierIndex: number;
}

export function getAnimal(
  weightKg: number,
  ladder: readonly AnimalTier[] = ANIMAL_LADDER
): AnimalMatch {
  if (ladder.length === 0) {
    throw new Error('Animal ladder cannot be empty');
  }
  let idx = 0;
  for (let i = 0; i < ladder.length; i++) {
    if (weightKg >= ladder[i].minKg) {
      idx = i;
    } else {
      break;
    }
  }
  const current = ladder[idx];
  const next = idx + 1 < ladder.length ? ladder[idx + 1] : null;
  if (!next) {
    return {
      current,
      next: null,
      kgToNext: 0,
      progressPct: 100,
      tierIndex: idx,
    };
  }
  const span = Math.max(1, next.minKg - current.minKg);
  const gained = Math.max(0, weightKg - current.minKg);
  const progressPct = Math.min(100, Math.round((gained / span) * 100));
  const kgToNext = Math.max(0, round1(next.minKg - weightKg));
  return {
    current,
    next,
    kgToNext,
    progressPct,
    tierIndex: idx,
  };
}

export type AnimalTierState = 'reached' | 'current' | 'locked';

/**
 * Classifies a tier relative to a lifted weight as 'reached', 'current', or 'locked'.
 */
export function tierStatus(
  weightKg: number,
  tier: AnimalTier,
  ladder: readonly AnimalTier[] = ANIMAL_LADDER
): AnimalTierState {
  const match = getAnimal(weightKg, ladder);
  if (tier.id === match.current.id) return 'current';
  return weightKg >= tier.minKg ? 'reached' : 'locked';
}

export function localDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfWeekMonday(now: Date = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export interface WeekDayStatus {
  key: string;
  dayOfWeek: DayOfWeek;
  shortLabel: string;
  fullLabel: string;
  isToday: boolean;
  trained: boolean;
}

export interface WeeklyProgress {
  daysCompleted: number;
  dayKeys: Set<string>;
  weekDays: WeekDayStatus[];
}

const WEEK_DAY_LABELS = [
  { short: 'M', full: 'Monday' },
  { short: 'T', full: 'Tuesday' },
  { short: 'W', full: 'Wednesday' },
  { short: 'T', full: 'Thursday' },
  { short: 'F', full: 'Friday' },
  { short: 'S', full: 'Saturday' },
  { short: 'S', full: 'Sunday' },
];

export function getWeeklyTrainingDays(
  sets: readonly WorkoutSetLike[],
  now: Date = new Date()
): WeeklyProgress {
  const monday = startOfWeekMonday(now);
  const todayKey = localDateKey(now.getTime());

  const activeSetDays = new Set<string>();
  for (const s of sets) {
    if (!s.deletedAt) {
      activeSetDays.add(localDateKey(s.createdAt));
    }
  }

  const dayKeys = new Set<string>();
  const weekDays: WeekDayStatus[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = localDateKey(d.getTime());
    const trained = activeSetDays.has(key);
    if (trained) {
      dayKeys.add(key);
    }
    weekDays.push({
      key,
      dayOfWeek: (i + 1) as DayOfWeek,
      shortLabel: WEEK_DAY_LABELS[i].short,
      fullLabel: WEEK_DAY_LABELS[i].full,
      isToday: key === todayKey,
      trained,
    });
  }

  return {
    daysCompleted: dayKeys.size,
    dayKeys,
    weekDays,
  };
}

export interface CalendarCell {
  key: string;
  dateLabel: string;
  setCount: number;
  isToday: boolean;
  isFuture: boolean;
}

export function getConsistencyCalendar(
  sets: readonly WorkoutSetLike[],
  weeks = 12,
  now: Date = new Date()
): CalendarCell[] {
  const thisMonday = startOfWeekMonday(now);
  const start = new Date(
    thisMonday.getFullYear(),
    thisMonday.getMonth(),
    thisMonday.getDate() - (weeks - 1) * 7
  );
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const todayKey = localDateKey(now.getTime());

  const counts = new Map<string, number>();
  for (const s of sets) {
    if (s.deletedAt) continue;
    const key = localDateKey(s.createdAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const cells: CalendarCell[] = [];
  const totalDays = weeks * 7;
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = localDateKey(d.getTime());
    cells.push({
      key,
      dateLabel: d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      setCount: counts.get(key) ?? 0,
      isToday: key === todayKey,
      isFuture: d.getTime() > todayEnd.getTime(),
    });
  }
  return cells;
}

export interface SessionPoint {
  dateKey: string;
  timestamp: number;
  bestWeightKg: number;
  bestE1rmKg: number;
  totalSets: number;
  isWeightPr: boolean;
  isE1rmPr: boolean;
}

export interface LiftProgressSummary {
  exerciseId: string;
  totalSets: number;
  totalSessions: number;
  firstSetWeightKg: number | null;
  firstSessionBestKg: number | null;
  currentBestKg: number | null;
  bestE1rmKg: number | null;
  heaviestSet: WorkoutSetLike | null;
  changeKg: number;
  changePct: number | null;
  changeFromFirstSetPct: number | null;
  sessions: SessionPoint[];
}

export function liftProgress(
  sets: readonly WorkoutSetLike[],
  exerciseId: string
): LiftProgressSummary {
  const filtered = sets
    .filter((s) => !s.deletedAt && s.exerciseId === exerciseId)
    .sort((a, b) => a.createdAt - b.createdAt);

  if (filtered.length === 0) {
    return {
      exerciseId,
      totalSets: 0,
      totalSessions: 0,
      firstSetWeightKg: null,
      firstSessionBestKg: null,
      currentBestKg: null,
      bestE1rmKg: null,
      heaviestSet: null,
      changeKg: 0,
      changePct: null,
      changeFromFirstSetPct: null,
      sessions: [],
    };
  }

  let heaviestSet: WorkoutSetLike = filtered[0];
  let bestE1rmKg = e1rm(filtered[0].weightKg, filtered[0].reps);

  const byDay = new Map<string, WorkoutSetLike[]>();
  for (const s of filtered) {
    if (
      s.weightKg > heaviestSet.weightKg ||
      (s.weightKg === heaviestSet.weightKg && s.reps > heaviestSet.reps)
    ) {
      heaviestSet = s;
    }
    const est = e1rm(s.weightKg, s.reps);
    if (est > bestE1rmKg) {
      bestE1rmKg = est;
    }
    const key = localDateKey(s.createdAt);
    const arr = byDay.get(key);
    if (arr) {
      arr.push(s);
    } else {
      byDay.set(key, [s]);
    }
  }

  const dayKeys = Array.from(byDay.keys()).sort();
  let runningBestWeight = 0;
  let runningBestE1rm = 0;

  const sessions: SessionPoint[] = dayKeys.map((dateKey, idx) => {
    const daySets = byDay.get(dateKey)!;
    let bestWeight = 0;
    let bestEst = 0;
    for (const s of daySets) {
      if (s.weightKg > bestWeight) bestWeight = s.weightKg;
      const est = e1rm(s.weightKg, s.reps);
      if (est > bestEst) bestEst = est;
    }
    const isWeightPr = idx > 0 && bestWeight > runningBestWeight;
    const isE1rmPr = idx > 0 && bestEst > runningBestE1rm;
    if (bestWeight > runningBestWeight) runningBestWeight = bestWeight;
    if (bestEst > runningBestE1rm) runningBestE1rm = bestEst;

    return {
      dateKey,
      timestamp: daySets[0].createdAt,
      bestWeightKg: bestWeight,
      bestE1rmKg: bestEst,
      totalSets: daySets.length,
      isWeightPr,
      isE1rmPr,
    };
  });

  const firstSetWeightKg = filtered[0].weightKg;
  const firstSessionBestKg = sessions[0].bestWeightKg;
  const currentBestKg = heaviestSet.weightKg;
  const changeKg = round1(currentBestKg - firstSessionBestKg);
  const changePct =
    firstSessionBestKg > 0 ? Math.round(((currentBestKg - firstSessionBestKg) / firstSessionBestKg) * 100) : null;
  const changeFromFirstSetPct =
    firstSetWeightKg > 0 ? Math.round(((currentBestKg - firstSetWeightKg) / firstSetWeightKg) * 100) : null;

  return {
    exerciseId,
    totalSets: filtered.length,
    totalSessions: sessions.length,
    firstSetWeightKg,
    firstSessionBestKg,
    currentBestKg,
    bestE1rmKg,
    heaviestSet,
    changeKg,
    changePct,
    changeFromFirstSetPct,
    sessions,
  };
}

export function getTotalTrainingDays(sets: readonly WorkoutSetLike[]): number {
  const days = new Set<string>();
  for (const s of sets) {
    if (!s.deletedAt) {
      days.add(localDateKey(s.createdAt));
    }
  }
  return days.size;
}

export function daysSinceLastSet(
  sets: readonly WorkoutSetLike[],
  now: Date = new Date()
): number | null {
  let latest = 0;
  for (const s of sets) {
    if (!s.deletedAt && s.createdAt > latest) {
      latest = s.createdAt;
    }
  }
  if (latest === 0) return null;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const lastDate = new Date(latest);
  const lastStart = new Date(
    lastDate.getFullYear(),
    lastDate.getMonth(),
    lastDate.getDate()
  ).getTime();
  const diffDays = Math.floor((todayStart - lastStart) / (24 * 60 * 60 * 1000));
  return Math.max(0, diffDays);
}

export function shouldShowBackupReminder(
  sets: readonly WorkoutSetLike[],
  lastBackupAt?: number,
  now: Date = new Date()
): boolean {
  const trainingDays = getTotalTrainingDays(sets);
  if (trainingDays < 5) return false;
  if (!lastBackupAt) return true;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return now.getTime() - lastBackupAt >= thirtyDaysMs;
}

export interface SetValidationResult {
  ok: boolean;
  weightKg?: number;
  reps?: number;
  sets?: number;
  error?: string;
}

export function validateSetInput(
  weightRaw: string,
  repsRaw: string,
  unit: WeightUnit,
  setsRaw = '1'
): SetValidationResult {
  const wNum = Number(weightRaw.trim());
  if (!Number.isFinite(wNum) || wNum <= 0) {
    return { ok: false, error: 'Enter a weight greater than 0.' };
  }
  const weightKg = fromDisplay(wNum, unit);
  if (weightKg <= 0 || weightKg > 2000) {
    return {
      ok: false,
      error: `Weight must be between 0 and ${formatWeight(2000, unit)}.`,
    };
  }
  const rNum = Number(repsRaw.trim());
  if (!Number.isInteger(rNum) || rNum < 1 || rNum > 100) {
    return { ok: false, error: 'Reps must be a whole number between 1 and 100.' };
  }
  const sNum = Number(setsRaw.trim());
  if (!Number.isInteger(sNum) || sNum < 1 || sNum > 20) {
    return { ok: false, error: 'Sets must be a whole number between 1 and 20.' };
  }
  return { ok: true, weightKg, reps: rNum, sets: sNum };
}

export function isNewPersonalRecord(
  sets: readonly WorkoutSetLike[],
  exerciseId: string,
  weightKg: number
): boolean {
  const existing = sets.filter((s) => !s.deletedAt && s.exerciseId === exerciseId);
  if (existing.length === 0) return false;
  let maxWeight = 0;
  for (const s of existing) {
    if (s.weightKg > maxWeight) maxWeight = s.weightKg;
  }
  return weightKg > maxWeight;
}

export function normalizeExerciseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function filterExerciseSuggestions<T extends { id: string; name: string }>(
  exercises: readonly T[],
  query: string,
  limit = 8
): T[] {
  const q = normalizeExerciseName(query).toLowerCase();
  if (!q) {
    return exercises.slice(0, limit);
  }
  const startsWith: T[] = [];
  const includes: T[] = [];
  for (const ex of exercises) {
    const lower = ex.name.toLowerCase();
    if (lower.startsWith(q)) {
      startsWith.push(ex);
    } else if (lower.includes(q)) {
      includes.push(ex);
    }
  }
  return [...startsWith, ...includes].slice(0, limit);
}

export interface DailyExerciseSummary {
  exerciseId: string;
  sets: WorkoutSetLike[];
  bestWeightKg: number;
  bestE1rmKg: number;
  totalReps: number;
  totalVolumeKg: number;
  hasPr: boolean;
}

export interface DailyWorkoutRecord {
  dateKey: string;
  timestamp: number;
  lastTimestamp: number;
  totalSets: number;
  totalReps: number;
  totalVolumeKg: number;
  exerciseCount: number;
  prCount: number;
  exercises: DailyExerciseSummary[];
}

/**
 * Groups all active sets into chronological daily workout records (newest day first),
 * preserving the order exercises were performed each day and flagging per-exercise PRs.
 */
export function getDailyWorkoutRecords(
  sets: readonly WorkoutSetLike[]
): DailyWorkoutRecord[] {
  const active = sets
    .filter((s) => !s.deletedAt)
    .sort((a, b) => a.createdAt - b.createdAt);

  if (active.length === 0) return [];

  const byDay = new Map<string, WorkoutSetLike[]>();
  for (const s of active) {
    const key = localDateKey(s.createdAt);
    const list = byDay.get(key);
    if (list) {
      list.push(s);
    } else {
      byDay.set(key, [s]);
    }
  }

  const dayKeys = Array.from(byDay.keys()).sort();
  const runningBestWeight = new Map<string, number>();
  const records: DailyWorkoutRecord[] = [];

  for (const dateKey of dayKeys) {
    const daySets = byDay.get(dateKey)!;
    const exerciseOrder: string[] = [];
    const setsByExercise = new Map<string, WorkoutSetLike[]>();

    for (const s of daySets) {
      const arr = setsByExercise.get(s.exerciseId);
      if (arr) {
        arr.push(s);
      } else {
        exerciseOrder.push(s.exerciseId);
        setsByExercise.set(s.exerciseId, [s]);
      }
    }

    let dayVolumeKg = 0;
    let dayReps = 0;
    let prCount = 0;
    const exercises: DailyExerciseSummary[] = [];

    for (const exerciseId of exerciseOrder) {
      const exSets = setsByExercise.get(exerciseId)!;
      let bestWeightKg = 0;
      let bestE1rmKg = 0;
      let totalReps = 0;
      let totalVolumeKg = 0;

      for (const s of exSets) {
        if (s.weightKg > bestWeightKg) bestWeightKg = s.weightKg;
        const est = e1rm(s.weightKg, s.reps);
        if (est > bestE1rmKg) bestE1rmKg = est;
        totalReps += s.reps;
        totalVolumeKg += s.weightKg * s.reps;
      }

      const prevBest = runningBestWeight.get(exerciseId);
      const hasPr = prevBest !== undefined && bestWeightKg > prevBest;
      if (prevBest === undefined || bestWeightKg > prevBest) {
        runningBestWeight.set(exerciseId, bestWeightKg);
      }
      if (hasPr) prCount++;

      const roundedVol = round1(totalVolumeKg);
      dayVolumeKg += roundedVol;
      dayReps += totalReps;

      exercises.push({
        exerciseId,
        sets: exSets,
        bestWeightKg,
        bestE1rmKg,
        totalReps,
        totalVolumeKg: roundedVol,
        hasPr,
      });
    }

    records.push({
      dateKey,
      timestamp: daySets[0].createdAt,
      lastTimestamp: daySets[daySets.length - 1].createdAt,
      totalSets: daySets.length,
      totalReps: dayReps,
      totalVolumeKg: round1(dayVolumeKg),
      exerciseCount: exercises.length,
      prCount,
      exercises,
    });
  }

  return records.reverse();
}

export interface ExerciseLike {
  id: string;
  name: string;
}

export interface AnalyzedLiftAnimal {
  exerciseId: string;
  exerciseName: string;
  heaviestKg: number;
  firstSessionBestKg: number;
  changePct: number | null;
  bestE1rmKg: number;
  totalSets: number;
  totalSessions: number;
  match: AnimalMatch;
}

export interface StrengthAnalysisProfile {
  liftsAnalyzed: number;
  totalSetsScanned: number;
  totalTrainingDays: number;
  strongestLift: AnalyzedLiftAnimal | null;
  lifts: AnalyzedLiftAnimal[];
}

/**
 * Analyzes all active sets from Progress & History across every exercise,
 * computing each lift's heaviest weight, progression, and matched animal tier.
 */
export function analyzeStrengthProfile(
  exercises: readonly ExerciseLike[],
  sets: readonly WorkoutSetLike[],
  ladder: readonly AnimalTier[] = ANIMAL_LADDER
): StrengthAnalysisProfile {
  const activeSets = sets.filter((s) => !s.deletedAt);
  const totalTrainingDays = getTotalTrainingDays(activeSets);

  const lifts: AnalyzedLiftAnimal[] = [];
  for (const ex of exercises) {
    const prog = liftProgress(activeSets, ex.id);
    if (prog.currentBestKg === null || prog.firstSessionBestKg === null || prog.bestE1rmKg === null) {
      continue;
    }
    lifts.push({
      exerciseId: ex.id,
      exerciseName: ex.name,
      heaviestKg: prog.currentBestKg,
      firstSessionBestKg: prog.firstSessionBestKg,
      changePct: prog.changePct,
      bestE1rmKg: prog.bestE1rmKg,
      totalSets: prog.totalSets,
      totalSessions: prog.totalSessions,
      match: getAnimal(prog.currentBestKg, ladder),
    });
  }

  lifts.sort((a, b) => b.heaviestKg - a.heaviestKg);

  return {
    liftsAnalyzed: lifts.length,
    totalSetsScanned: activeSets.length,
    totalTrainingDays,
    strongestLift: lifts[0] ?? null,
    lifts,
  };
}

/**
 * Replaces an exercise ID inside a program's exerciseIds array while preserving
 * order and deduplicating if the target ID is already present.
 */
export function replaceExerciseIdInList(
  exerciseIds: readonly string[],
  fromId: string,
  toId: string
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const id of exerciseIds) {
    const nextId = id === fromId ? toId : id;
    if (!seen.has(nextId)) {
      seen.add(nextId);
      result.push(nextId);
    }
  }
  return result;
}
