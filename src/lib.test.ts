import { describe, expect, it } from 'vitest';
import {
  ANIMAL_LADDER,
  analyzeStrengthProfile,
  buildWeeklyChartPoints,
  daysSinceLastSet,
  e1rm,
  filterExerciseSuggestions,
  formatDayList,
  formatProgramDays,
  formatWeeksAgo,
  formatWeight,
  fromDisplay,
  getAnimal,
  getConsistencyCalendar,
  getDailyWorkoutRecords,
  getProgramsForDay,
  getRestDays,
  getTodayDayOfWeek,
  getWeeklyExerciseProgression,
  getWeeklyTrainingDays,
  isNewPersonalRecord,
  isScheduledRestDay,
  liftProgress,
  localDateKey,
  normalizeExerciseName,
  normalizeWorkoutDays,
  replaceExerciseIdInList,
  shouldShowBackupReminder,
  startOfWeekMonday,
  tierStatus,
  toDisplay,
  validateSetInput,
  validateWeeklySchedule,
  type WorkoutSetLike,
} from './lib';

function makeSet(overrides: Partial<WorkoutSetLike> = {}): WorkoutSetLike {
  const now = new Date(2026, 10, 23, 10, 0, 0).getTime(); // Mon Nov 23, 2026
  return {
    id: 'set-1',
    sessionId: 'sess-1',
    exerciseId: 'ex-bench-press',
    weightKg: 60,
    reps: 8,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Unit conversions', () => {
  it('converts kg to lb and back accurately', () => {
    expect(toDisplay(100, 'kg')).toBe(100);
    expect(toDisplay(100, 'lb')).toBe(220.5);
    expect(fromDisplay(220.462, 'lb')).toBeCloseTo(100, 1);
    expect(formatWeight(60, 'kg')).toBe('60 kg');
    expect(formatWeight(60.5, 'kg')).toBe('60.5 kg');
  });
});

describe('Epley e1rm', () => {
  it('returns weight directly for 1 rep', () => {
    expect(e1rm(100, 1)).toBe(100);
  });

  it('computes Epley 1RM for multiple reps', () => {
    expect(e1rm(100, 10)).toBeCloseTo(133.3, 1);
    expect(e1rm(60, 5)).toBe(70);
  });

  it('returns 0 for non-positive inputs', () => {
    expect(e1rm(0, 5)).toBe(0);
    expect(e1rm(60, 0)).toBe(0);
  });
});

describe('Animal ladder matching', () => {
  it('matches lowest tier for small lifts and computes next tier progress', () => {
    const match = getAnimal(5, ANIMAL_LADDER);
    expect(match.current.id).toBe('house-cat');
    expect(match.next?.id).toBe('beagle');
    expect(match.kgToNext).toBe(5);
    expect(match.progressPct).toBe(50);
  });

  it('matches intermediate tier accurately', () => {
    const match = getAnimal(185, ANIMAL_LADDER);
    expect(match.current.id).toBe('silverback-gorilla');
    expect(match.next?.id).toBe('grizzly-bear');
    expect(match.kgToNext).toBe(55);
  });

  it('handles top tier cleanly', () => {
    const match = getAnimal(400, ANIMAL_LADDER);
    expect(match.current.id).toBe('polar-bear');
    expect(match.next).toBeNull();
    expect(match.kgToNext).toBe(0);
    expect(match.progressPct).toBe(100);
  });

  it('classifies tierStatus at 0 kg, exact threshold, between tiers, and above top tier', () => {
    const cat = ANIMAL_LADDER.find((t) => t.id === 'house-cat')!;
    const wolf = ANIMAL_LADDER.find((t) => t.id === 'grey-wolf')!;
    const cheetah = ANIMAL_LADDER.find((t) => t.id === 'cheetah')!;
    const polar = ANIMAL_LADDER.find((t) => t.id === 'polar-bear')!;

    // 0 kg -> House Cat current, others locked
    expect(getAnimal(0, ANIMAL_LADDER).current.id).toBe('house-cat');
    expect(tierStatus(0, cat, ANIMAL_LADDER)).toBe('current');
    expect(tierStatus(0, wolf, ANIMAL_LADDER)).toBe('locked');

    // Exact threshold 45 kg -> Grey Wolf current, House Cat reached, Cheetah locked
    expect(getAnimal(45, ANIMAL_LADDER).current.id).toBe('grey-wolf');
    expect(tierStatus(45, cat, ANIMAL_LADDER)).toBe('reached');
    expect(tierStatus(45, wolf, ANIMAL_LADDER)).toBe('current');
    expect(tierStatus(45, cheetah, ANIMAL_LADDER)).toBe('locked');

    // Between tiers 50 kg -> Grey Wolf current, Cheetah locked
    expect(tierStatus(50, cat, ANIMAL_LADDER)).toBe('reached');
    expect(tierStatus(50, wolf, ANIMAL_LADDER)).toBe('current');
    expect(tierStatus(50, cheetah, ANIMAL_LADDER)).toBe('locked');

    // Above top tier 400 kg -> Polar Bear current (no next), all lower tiers reached
    expect(tierStatus(400, cat, ANIMAL_LADDER)).toBe('reached');
    expect(tierStatus(400, wolf, ANIMAL_LADDER)).toBe('reached');
    expect(tierStatus(400, polar, ANIMAL_LADDER)).toBe('current');
  });
});

describe('Week helpers and consistency calendar', () => {
  it('starts week on Monday in local time', () => {
    const wed = new Date(2026, 10, 25, 15, 30); // Wed Nov 25, 2026
    const mon = startOfWeekMonday(wed);
    expect(mon.getDay()).toBe(1);
    expect(localDateKey(mon.getTime())).toBe('2026-11-23');

    const sun = new Date(2026, 10, 29, 20, 0); // Sun Nov 29, 2026
    expect(localDateKey(startOfWeekMonday(sun).getTime())).toBe('2026-11-23');
  });

  it('counts distinct training days in current week and ignores deleted sets', () => {
    const now = new Date(2026, 10, 27, 12, 0); // Fri Nov 27, 2026
    const sets = [
      makeSet({ id: '1', createdAt: new Date(2026, 10, 23, 9, 0).getTime() }),
      makeSet({ id: '2', createdAt: new Date(2026, 10, 23, 9, 10).getTime() }),
      makeSet({ id: '3', createdAt: new Date(2026, 10, 25, 18, 0).getTime() }),
      makeSet({
        id: '4',
        createdAt: new Date(2026, 10, 26, 18, 0).getTime(),
        deletedAt: Date.now(),
      }),
    ];
    const weekly = getWeeklyTrainingDays(sets, now);
    expect(weekly.daysCompleted).toBe(2);
    expect(weekly.weekDays).toHaveLength(7);
  });

  it('generates 84 cells for 12-week calendar', () => {
    const now = new Date(2026, 10, 27, 12, 0);
    const cells = getConsistencyCalendar([], 12, now);
    expect(cells).toHaveLength(84);
  });
});

describe('liftProgress and PR detection', () => {
  it('tracks progression, PRs, and percentage change across sessions', () => {
    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 's1',
        weightKg: 40,
        reps: 8,
        createdAt: new Date(2026, 10, 1, 10, 0).getTime(),
      }),
      makeSet({
        id: 's2',
        weightKg: 50,
        reps: 8,
        createdAt: new Date(2026, 10, 8, 10, 0).getTime(),
      }),
      makeSet({
        id: 's3',
        weightKg: 45,
        reps: 10,
        createdAt: new Date(2026, 10, 15, 10, 0).getTime(),
      }),
      makeSet({
        id: 's4',
        weightKg: 60,
        reps: 5,
        createdAt: new Date(2026, 10, 22, 10, 0).getTime(),
      }),
    ];

    const summary = liftProgress(sets, 'ex-bench-press');
    expect(summary.totalSets).toBe(4);
    expect(summary.totalSessions).toBe(4);
    expect(summary.firstSessionBestKg).toBe(40);
    expect(summary.currentBestKg).toBe(60);
    expect(summary.changeKg).toBe(20);
    expect(summary.changePct).toBe(50);
    expect(summary.sessions[0].isWeightPr).toBe(false);
    expect(summary.sessions[1].isWeightPr).toBe(true);
    expect(summary.sessions[2].isWeightPr).toBe(false);
    expect(summary.sessions[3].isWeightPr).toBe(true);
  });

  it('detects new personal records only after first set exists', () => {
    expect(isNewPersonalRecord([], 'ex-bench-press', 50)).toBe(false);
    const sets = [makeSet({ weightKg: 50 })];
    expect(isNewPersonalRecord(sets, 'ex-bench-press', 50)).toBe(false);
    expect(isNewPersonalRecord(sets, 'ex-bench-press', 52.5)).toBe(true);
  });
});

describe('Inactivity, backup reminder, and validation', () => {
  it('calculates days since last set', () => {
    const now = new Date(2026, 10, 28, 12, 0);
    const sets = [makeSet({ createdAt: new Date(2026, 10, 22, 18, 0).getTime() })];
    expect(daysSinceLastSet(sets, now)).toBe(6);
  });

  it('shows backup reminder after 5+ training days without recent backup', () => {
    const now = new Date(2026, 10, 30, 12, 0);
    const sets = [1, 2, 3, 4, 5].map((day) =>
      makeSet({ id: `s-${day}`, createdAt: new Date(2026, 10, day, 10, 0).getTime() })
    );
    expect(shouldShowBackupReminder(sets, undefined, now)).toBe(true);
    expect(
      shouldShowBackupReminder(sets, now.getTime() - 10 * 24 * 60 * 60 * 1000, now)
    ).toBe(false);
    expect(
      shouldShowBackupReminder(sets, now.getTime() - 31 * 24 * 60 * 60 * 1000, now)
    ).toBe(true);
  });

  it('validates set inputs strictly', () => {
    expect(validateSetInput('60', '8', 'kg').ok).toBe(true);
    expect(validateSetInput('0', '8', 'kg').ok).toBe(false);
    expect(validateSetInput('2500', '8', 'kg').ok).toBe(false);
    expect(validateSetInput('60', '8.5', 'kg').ok).toBe(false);
    expect(validateSetInput('60', '101', 'kg').ok).toBe(false);
  });
});

describe('Exercise suggestions and normalization', () => {
  it('normalizes extra whitespace in exercise names', () => {
    expect(normalizeExerciseName('  Incline   Dumbbell  Press  ')).toBe(
      'Incline Dumbbell Press'
    );
  });

  it('prioritizes prefix matches before substring matches', () => {
    const pool = [
      { id: '1', name: 'Incline Bench Press' },
      { id: '2', name: 'Bench Press' },
      { id: '3', name: 'Barbell Squat' },
    ];
    const results = filterExerciseSuggestions(pool, 'bench');
    expect(results.map((r) => r.id)).toEqual(['2', '1']);
  });
});

describe('Daily workout records', () => {
  it('groups sets by day (newest first), preserves exercise order, and flags PRs', () => {
    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 's1',
        exerciseId: 'ex-bench-press',
        weightKg: 50,
        reps: 8,
        createdAt: new Date(2026, 10, 20, 9, 0).getTime(),
      }),
      makeSet({
        id: 's2',
        exerciseId: 'ex-custom-row',
        weightKg: 40,
        reps: 10,
        createdAt: new Date(2026, 10, 20, 9, 15).getTime(),
      }),
      makeSet({
        id: 's3',
        exerciseId: 'ex-bench-press',
        weightKg: 55,
        reps: 8,
        createdAt: new Date(2026, 10, 23, 10, 0).getTime(),
      }),
      makeSet({
        id: 's4',
        exerciseId: 'ex-bench-press',
        weightKg: 55,
        reps: 6,
        createdAt: new Date(2026, 10, 23, 10, 5).getTime(),
      }),
      makeSet({
        id: 's5',
        exerciseId: 'ex-custom-row',
        weightKg: 40,
        reps: 10,
        createdAt: new Date(2026, 10, 23, 10, 20).getTime(),
        deletedAt: Date.now(),
      }),
    ];

    const records = getDailyWorkoutRecords(sets);
    expect(records).toHaveLength(2);

    // Newest day first (Nov 23)
    expect(records[0].dateKey).toBe('2026-11-23');
    expect(records[0].totalSets).toBe(2);
    expect(records[0].totalReps).toBe(14);
    expect(records[0].exerciseCount).toBe(1);
    expect(records[0].prCount).toBe(1);
    expect(records[0].exercises[0].exerciseId).toBe('ex-bench-press');
    expect(records[0].exercises[0].hasPr).toBe(true);
    expect(records[0].exercises[0].totalVolumeKg).toBe(770); // 55*8 + 55*6

    // Older day (Nov 20)
    expect(records[1].dateKey).toBe('2026-11-20');
    expect(records[1].exerciseCount).toBe(2);
    expect(records[1].prCount).toBe(0);
    expect(records[1].exercises.map((e) => e.exerciseId)).toEqual([
      'ex-bench-press',
      'ex-custom-row',
    ]);
  });
});

describe('Program schedule helpers', () => {
  it('maps Date weekday to ISO DayOfWeek (1=Mon..7=Sun)', () => {
    expect(getTodayDayOfWeek(new Date(2026, 10, 30, 12, 0))).toBe(1); // Mon Nov 30, 2026
    expect(getTodayDayOfWeek(new Date(2026, 10, 29, 12, 0))).toBe(7); // Sun Nov 29, 2026
  });

  it('formats scheduled program days cleanly', () => {
    expect(formatProgramDays([])).toBe('Any day');
    expect(formatProgramDays([4, 1])).toBe('Mon, Thu');
    expect(formatProgramDays([1, 2, 3, 4, 5, 6, 7])).toBe('Every day');
  });

  it('filters programs scheduled for a given day', () => {
    const programs = [
      { id: 'p1', name: 'Push', days: [1, 4] as const },
      { id: 'p2', name: 'Pull', days: [2, 5] as const },
      { id: 'p3', name: 'Legs', days: [3, 6] as const },
    ];
    expect(getProgramsForDay(programs, 1).map((p) => p.name)).toEqual(['Push']);
    expect(getProgramsForDay(programs, 7)).toEqual([]);
  });
});

describe('Strength profile analysis from history', () => {
  it('analyzes all logged lifts, ranks by heaviest set, and assigns animals', () => {
    const exercises = [
      { id: 'ex-bench', name: 'Bench Press' },
      { id: 'ex-deadlift', name: 'Deadlift' },
      { id: 'ex-unused', name: 'Unused Lift' },
    ];
    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 's1',
        exerciseId: 'ex-bench',
        weightKg: 50,
        reps: 8,
        createdAt: new Date(2026, 10, 10, 10, 0).getTime(),
      }),
      makeSet({
        id: 's2',
        exerciseId: 'ex-bench',
        weightKg: 60,
        reps: 5,
        createdAt: new Date(2026, 10, 15, 10, 0).getTime(),
      }),
      makeSet({
        id: 's3',
        exerciseId: 'ex-deadlift',
        weightKg: 120,
        reps: 5,
        createdAt: new Date(2026, 10, 15, 10, 20).getTime(),
      }),
    ];

    const profile = analyzeStrengthProfile(exercises, sets, ANIMAL_LADDER);
    expect(profile.liftsAnalyzed).toBe(2);
    expect(profile.totalSetsScanned).toBe(3);
    expect(profile.totalTrainingDays).toBe(2);
    expect(profile.strongestLift?.exerciseId).toBe('ex-deadlift');
    expect(profile.strongestLift?.heaviestKg).toBe(120);
    expect(profile.lifts[1].exerciseId).toBe('ex-bench');
    expect(profile.lifts[1].changePct).toBe(20);
  });
});

describe('replaceExerciseIdInList', () => {
  it('replaces a matching exercise ID in place', () => {
    expect(replaceExerciseIdInList(['a', 'b', 'c'], 'b', 'd')).toEqual(['a', 'd', 'c']);
  });

  it('deduplicates when target ID is already present in the program', () => {
    expect(replaceExerciseIdInList(['a', 'b', 'c'], 'b', 'a')).toEqual(['a', 'c']);
    expect(replaceExerciseIdInList(['a', 'b', 'c'], 'a', 'c')).toEqual(['c', 'b']);
  });

  it('leaves unrelated lists unchanged', () => {
    expect(replaceExerciseIdInList(['a', 'b'], 'x', 'y')).toEqual(['a', 'b']);
  });
});

describe('liftProgress first logged set preservation', () => {
  it('tracks firstSetWeightKg and changeFromFirstSetPct even within the same day', () => {
    const day1First = new Date(2026, 11, 2, 10, 0, 0).getTime();
    const day1Second = new Date(2026, 11, 2, 10, 15, 0).getTime();
    const sets: WorkoutSetLike[] = [
      makeSet({ id: 's1', weightKg: 50, reps: 8, createdAt: day1First }),
      makeSet({ id: 's2', weightKg: 60, reps: 8, createdAt: day1Second }),
    ];

    const summary = liftProgress(sets, 'ex-bench-press');
    expect(summary.firstSetWeightKg).toBe(50);
    expect(summary.currentBestKg).toBe(60);
    expect(summary.changeFromFirstSetPct).toBe(20);
    expect(summary.totalSets).toBe(2);
  });
});

describe('Weekly schedule and automatic rest days', () => {
  it('normalizes and deduplicates workout days in Monday-to-Sunday order', () => {
    expect(normalizeWorkoutDays([5, 1, 3, 1])).toEqual([1, 3, 5]);
  });

  it('computes remaining unpicked days automatically as rest days', () => {
    expect(getRestDays([1, 3, 5])).toEqual([2, 4, 6, 7]);
    expect(getRestDays([1, 2, 3, 4, 5, 6, 7])).toEqual([]);
    expect(getRestDays([])).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('identifies scheduled rest days accurately', () => {
    expect(isScheduledRestDay(2, [1, 3, 5])).toBe(true);
    expect(isScheduledRestDay(3, [1, 3, 5])).toBe(false);
    expect(isScheduledRestDay(2, undefined)).toBe(false);
    expect(isScheduledRestDay(2, [])).toBe(false);
  });

  it('formats day lists cleanly', () => {
    expect(formatDayList([])).toBe('None');
    expect(formatDayList([1, 3, 5])).toBe('Mon, Wed, Fri');
    expect(formatDayList([1, 2, 3, 4, 5, 6, 7])).toBe('Every day (Mon–Sun)');
  });

  it('validates weekly schedule count and derives rest days', () => {
    expect(validateWeeklySchedule(null, []).ok).toBe(false);
    expect(validateWeeklySchedule(0, []).ok).toBe(false);
    expect(validateWeeklySchedule(8, [1, 2, 3]).ok).toBe(false);
    expect(validateWeeklySchedule(3, [1, 3]).ok).toBe(false);
    expect(validateWeeklySchedule(2, [1, 3, 5]).ok).toBe(false);

    const valid = validateWeeklySchedule(3, [5, 1, 3]);
    expect(valid.ok).toBe(true);
    expect(valid.workoutDays).toEqual([1, 3, 5]);
    expect(valid.restDays).toEqual([2, 4, 6, 7]);
  });
});

describe('validateSetInput with set count', () => {
  it('defaults sets to 1 when omitted and accepts 1..20', () => {
    expect(validateSetInput('60', '8', 'kg')).toMatchObject({ ok: true, weightKg: 60, reps: 8, sets: 1 });
    expect(validateSetInput('60', '8', 'kg', '4')).toMatchObject({ ok: true, weightKg: 60, reps: 8, sets: 4 });
    expect(validateSetInput('60', '8', 'kg', '20')).toMatchObject({ ok: true, sets: 20 });
  });

  it('rejects invalid set counts', () => {
    expect(validateSetInput('60', '8', 'kg', '0').ok).toBe(false);
    expect(validateSetInput('60', '8', 'kg', '-2').ok).toBe(false);
    expect(validateSetInput('60', '8', 'kg', '21').ok).toBe(false);
    expect(validateSetInput('60', '8', 'kg', '2.5').ok).toBe(false);
    expect(validateSetInput('60', '8', 'kg', '').ok).toBe(false);
  });
});

describe('getWeeklyExerciseProgression', () => {
  it('returns empty progression when no active sets exist', () => {
    const res = getWeeklyExerciseProgression([], 'ex-bench-press');
    expect(res.weeks).toEqual([]);
    expect(res.latestWeek).toBeNull();
    expect(res.previousWeek).toBeNull();
    expect(res.weekOverWeekDeltaKg).toBeNull();
  });

  it('tracks Week 1 -> Week 2 strength gains and ignores deleted sets', () => {
    // Week 1: Mon Nov 16, 2026 (70 lb ~= 31.751 kg)
    // Week 2: Tue Nov 24, 2026 (75 lb ~= 34.019 kg)
    // Current date: Thu Nov 26, 2026 (inside Week 2)
    const now = new Date(2026, 10, 26, 12, 0);
    const w1Kg = fromDisplay(70, 'lb');
    const w2Kg = fromDisplay(75, 'lb');

    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 'w1-s1',
        weightKg: fromDisplay(65, 'lb'),
        reps: 8,
        createdAt: new Date(2026, 10, 16, 10, 0).getTime(),
      }),
      makeSet({
        id: 'w1-s2',
        weightKg: w1Kg,
        reps: 6,
        createdAt: new Date(2026, 10, 18, 10, 0).getTime(),
      }),
      makeSet({
        id: 'w2-s1',
        weightKg: w2Kg,
        reps: 6,
        createdAt: new Date(2026, 10, 24, 10, 0).getTime(),
      }),
      makeSet({
        id: 'deleted-set',
        weightKg: 200,
        reps: 5,
        createdAt: new Date(2026, 10, 25, 10, 0).getTime(),
        deletedAt: now.getTime(),
      }),
    ];

    const prog = getWeeklyExerciseProgression(sets, 'ex-bench-press', now);
    expect(prog.weeks).toHaveLength(2);

    expect(prog.weeks[0].weekNumber).toBe(1);
    expect(prog.weeks[0].weeksAgo).toBe(1);
    expect(toDisplay(prog.weeks[0].bestWeightKg, 'lb')).toBe(70);
    expect(prog.weeks[0].sessionDays).toBe(2);
    expect(prog.weeks[0].totalSets).toBe(2);
    expect(prog.weeks[0].deltaKg).toBeNull();
    expect(prog.weeks[0].isPr).toBe(false);

    expect(prog.weeks[1].weekNumber).toBe(2);
    expect(prog.weeks[1].weeksAgo).toBe(0);
    expect(toDisplay(prog.weeks[1].bestWeightKg, 'lb')).toBe(75);
    expect(prog.weeks[1].isPr).toBe(true);
    expect(prog.weeks[1].deltaKg).toBeGreaterThan(0);

    expect(prog.previousWeek?.weekNumber).toBe(1);
    expect(prog.latestWeek?.weekNumber).toBe(2);
    expect(prog.weekOverWeekDeltaKg).toBeGreaterThan(0);
    expect(prog.totalGainPct).toBe(7);
  });

  it('preserves calendar week numbers when a week is skipped and formats relative labels', () => {
    const now = new Date(2026, 11, 2, 12, 0); // Wed Dec 2, 2026 (Week 3)
    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 's1',
        weightKg: 50,
        reps: 8,
        createdAt: new Date(2026, 10, 16, 10, 0).getTime(), // Week 1 (Nov 16)
      }),
      makeSet({
        id: 's2',
        weightKg: 55,
        reps: 8,
        createdAt: new Date(2026, 11, 1, 10, 0).getTime(), // Week 3 (Dec 1)
      }),
    ];

    const prog = getWeeklyExerciseProgression(sets, 'ex-bench-press', now);
    expect(prog.weeks.map((w) => w.weekNumber)).toEqual([1, 3]);
    expect(formatWeeksAgo(prog.weeks[0].weeksAgo)).toBe('2 weeks ago');
    expect(formatWeeksAgo(prog.weeks[1].weeksAgo)).toBe('This week');
    expect(formatWeeksAgo(1)).toBe('1 week ago');
  });
});

describe('buildWeeklyChartPoints', () => {
  it('plots Week 1 -> Week 2 points with PR flag for multi-week lifts', () => {
    const now = new Date(2026, 10, 26, 12, 0);
    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 'w1',
        weightKg: fromDisplay(100, 'lb'),
        reps: 8,
        createdAt: new Date(2026, 10, 17, 10, 0).getTime(),
      }),
      makeSet({
        id: 'w2',
        weightKg: fromDisplay(110, 'lb'),
        reps: 8,
        createdAt: new Date(2026, 10, 24, 10, 0).getTime(),
      }),
    ];

    const pts = buildWeeklyChartPoints(sets, 'ex-bench-press', now);
    expect(pts).toHaveLength(2);
    expect(pts[0].label).toBe('Week 1');
    expect(pts[0].isWeightPr).toBe(false);
    expect(toDisplay(pts[0].bestWeightKg, 'lb')).toBe(100);
    expect(pts[1].label).toBe('Week 2');
    expect(pts[1].isWeightPr).toBe(true);
    expect(toDisplay(pts[1].bestWeightKg, 'lb')).toBe(110);
  });

  it('plots Start -> Week 1 immediately when weight is increased within the first week', () => {
    const now = new Date(2026, 10, 24, 15, 0);
    const sets: WorkoutSetLike[] = [
      makeSet({
        id: 's1',
        weightKg: fromDisplay(100, 'lb'),
        reps: 8,
        createdAt: new Date(2026, 10, 24, 10, 0).getTime(),
      }),
      makeSet({
        id: 's2',
        weightKg: fromDisplay(110, 'lb'),
        reps: 8,
        createdAt: new Date(2026, 10, 24, 14, 0).getTime(),
      }),
    ];

    const pts = buildWeeklyChartPoints(sets, 'ex-bench-press', now);
    expect(pts).toHaveLength(2);
    expect(pts[0].label).toBe('Start');
    expect(toDisplay(pts[0].bestWeightKg, 'lb')).toBe(100);
    expect(pts[1].label).toBe('Week 1');
    expect(pts[1].isWeightPr).toBe(true);
    expect(toDisplay(pts[1].bestWeightKg, 'lb')).toBe(110);
  });
});
