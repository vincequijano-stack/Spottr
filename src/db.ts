import Dexie, { type Table } from 'dexie';
import { z } from 'zod';
import {
  localDateKey,
  normalizeExerciseName,
  replaceExerciseIdInList,
  type DayOfWeek,
  type WeightUnit,
} from './lib';

export interface Exercise {
  id: string;
  name: string;
  isCustom: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutProgram {
  id: string;
  name: string;
  days: DayOfWeek[];
  exerciseIds: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface WorkoutSession {
  id: string;
  startedAt: number;
  updatedAt: number;
}

export interface WorkoutSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface UserSettings {
  id: 'singleton';
  unit: WeightUnit;
  weeklyGoal: number;
  workoutDays?: DayOfWeek[];
  scheduleConfigured?: boolean;
  lastBackupAt?: number;
}

export const DEFAULT_EXERCISES: ReadonlyArray<{ id: string; name: string }> = [
  { id: 'ex-bench-press', name: 'Bench Press' },
  { id: 'ex-squat', name: 'Barbell Squat' },
  { id: 'ex-deadlift', name: 'Deadlift' },
  { id: 'ex-overhead-press', name: 'Overhead Press' },
  { id: 'ex-barbell-row', name: 'Barbell Row' },
  { id: 'ex-lat-pulldown', name: 'Lat Pulldown' },
  { id: 'ex-goblet-squat', name: 'Goblet Squat' },
  { id: 'ex-dumbbell-press', name: 'Dumbbell Shoulder Press' },
  { id: 'ex-dumbbell-curl', name: 'Dumbbell Bicep Curl' },
  { id: 'ex-leg-press', name: 'Leg Press' },
];

class SpottrDB extends Dexie {
  exercises!: Table<Exercise, string>;
  sessions!: Table<WorkoutSession, string>;
  sets!: Table<WorkoutSet, string>;
  settings!: Table<UserSettings, string>;
  programs!: Table<WorkoutProgram, string>;

  constructor() {
    super('spottr');
    this.version(1).stores({
      exercises: 'id, name, isCustom, createdAt, updatedAt',
      sessions: 'id, startedAt, updatedAt',
      sets: 'id, sessionId, exerciseId, createdAt, updatedAt, deletedAt',
      settings: 'id',
    });
    this.version(2).stores({
      exercises: 'id, name, isCustom, createdAt, updatedAt',
      sessions: 'id, startedAt, updatedAt',
      sets: 'id, sessionId, exerciseId, createdAt, updatedAt, deletedAt',
      settings: 'id',
      programs: 'id, name, createdAt, updatedAt, deletedAt',
    });
    this.version(3).stores({
      exercises: 'id, name, isCustom, createdAt, updatedAt',
      sessions: 'id, startedAt, updatedAt',
      sets: 'id, sessionId, exerciseId, createdAt, updatedAt, deletedAt',
      settings: 'id',
      programs: 'id, name, createdAt, updatedAt, deletedAt',
    });
  }
}

export const db = new SpottrDB();

export async function seedDatabase(): Promise<void> {
  const now = Date.now();

  const existingSettings = await db.settings.get('singleton');
  if (!existingSettings) {
    await db.settings.put({
      id: 'singleton',
      unit: 'kg',
      weeklyGoal: 3,
      workoutDays: [],
      scheduleConfigured: false,
    });
  }

  const existingCount = await db.exercises.count();
  if (existingCount === 0) {
    await db.exercises.bulkPut(
      DEFAULT_EXERCISES.map((ex, i) => ({
        id: ex.id,
        name: ex.name,
        isCustom: false,
        createdAt: now + i,
        updatedAt: now + i,
      }))
    );
  }
}

export async function getOrCreateTodaySession(now = Date.now()): Promise<WorkoutSession> {
  const todayKey = localDateKey(now);
  const allSessions = await db.sessions.toArray();
  const existing = allSessions.find((s) => localDateKey(s.startedAt) === todayKey);
  if (existing) {
    return existing;
  }
  const session: WorkoutSession = {
    id: crypto.randomUUID(),
    startedAt: now,
    updatedAt: now,
  };
  await db.sessions.add(session);
  return session;
}

export async function logWorkoutSet(
  exerciseId: string,
  weightKg: number,
  reps: number
): Promise<WorkoutSet> {
  const [created] = await logWorkoutSets(exerciseId, weightKg, reps, 1);
  return created;
}

export async function logWorkoutSets(
  exerciseId: string,
  weightKg: number,
  reps: number,
  count = 1
): Promise<WorkoutSet[]> {
  const safeCount = Math.min(20, Math.max(1, Math.round(count)));
  const now = Date.now();
  const session = await getOrCreateTodaySession(now);
  const createdSets: WorkoutSet[] = [];
  for (let i = 0; i < safeCount; i++) {
    const ts = now + i;
    createdSets.push({
      id: crypto.randomUUID(),
      sessionId: session.id,
      exerciseId,
      weightKg,
      reps,
      createdAt: ts,
      updatedAt: ts,
    });
  }
  await db.transaction('rw', [db.sets, db.sessions], async () => {
    await db.sets.bulkAdd(createdSets);
    await db.sessions.update(session.id, { updatedAt: now + safeCount - 1 });
  });
  return createdSets;
}

export async function softDeleteSet(setId: string): Promise<void> {
  await softDeleteSets([setId]);
}

export async function softDeleteSets(setIds: readonly string[]): Promise<void> {
  if (setIds.length === 0) return;
  const now = Date.now();
  await db.transaction('rw', db.sets, async () => {
    for (const id of setIds) {
      await db.sets.update(id, { deletedAt: now, updatedAt: now });
    }
  });
}

export async function restoreSet(setId: string): Promise<void> {
  await restoreSets([setId]);
}

export async function restoreSets(setIds: readonly string[]): Promise<void> {
  if (setIds.length === 0) return;
  const now = Date.now();
  await db.transaction('rw', db.sets, async () => {
    for (const id of setIds) {
      await db.sets.update(id, { deletedAt: undefined, updatedAt: now });
    }
  });
}

const DEFAULT_EXERCISE_IDS = new Set(DEFAULT_EXERCISES.map((e) => e.id));

export async function saveUserExercise(
  rawName: string
): Promise<{ exercise: Exercise; created: boolean }> {
  const name = normalizeExerciseName(rawName);
  if (!name) {
    throw new Error('Enter an exercise name first.');
  }
  if (name.length > 120) {
    throw new Error('Exercise name must be 120 characters or fewer.');
  }

  const now = Date.now();
  const all = await db.exercises.toArray();
  const lower = name.toLowerCase();
  const existing = all.find((ex) => ex.name.toLowerCase() === lower);

  if (existing) {
    if (!existing.isCustom) {
      const updated: Exercise = { ...existing, isCustom: true, updatedAt: now };
      await db.exercises.put(updated);
      return { exercise: updated, created: false };
    }
    return { exercise: existing, created: false };
  }

  const exercise: Exercise = {
    id: crypto.randomUUID(),
    name,
    isCustom: true,
    createdAt: now,
    updatedAt: now,
  };
  await db.exercises.add(exercise);
  return { exercise, created: true };
}

export interface RenameExerciseResult {
  exercise: Exercise;
  merged: boolean;
  previousName: string;
  updatedProgramNames: string[];
}

export async function renameUserExercise(
  exerciseId: string,
  rawNewName: string
): Promise<RenameExerciseResult> {
  const name = normalizeExerciseName(rawNewName);
  if (!name) {
    throw new Error('Enter an exercise name.');
  }
  if (name.length > 120) {
    throw new Error('Exercise name must be 120 characters or fewer.');
  }

  return db.transaction('rw', [db.exercises, db.sets, db.programs], async () => {
    const source = await db.exercises.get(exerciseId);
    if (!source) {
      throw new Error('Exercise not found.');
    }

    const previousName = source.name;
    if (previousName === name) {
      return {
        exercise: source,
        merged: false,
        previousName,
        updatedProgramNames: [],
      };
    }

    const now = Date.now();
    const allExercises = await db.exercises.toArray();
    const lower = name.toLowerCase();
    const existingTarget = allExercises.find(
      (ex) => ex.id !== source.id && ex.name.toLowerCase() === lower
    );

    const allPrograms = await db.programs.toArray();
    const updatedProgramNames: string[] = [];

    if (existingTarget) {
      // Merge source into existingTarget so no logged sets or program links are lost
      const setsToMove = await db.sets.where('exerciseId').equals(source.id).toArray();
      if (setsToMove.length > 0) {
        await db.sets.bulkPut(
          setsToMove.map((s) => ({
            ...s,
            exerciseId: existingTarget.id,
            updatedAt: now,
          }))
        );
      }

      for (const prog of allPrograms) {
        if (prog.exerciseIds.includes(source.id)) {
          const nextIds = replaceExerciseIdInList(
            prog.exerciseIds,
            source.id,
            existingTarget.id
          );
          await db.programs.update(prog.id, {
            exerciseIds: nextIds,
            updatedAt: now,
          });
          if (!prog.deletedAt) {
            updatedProgramNames.push(prog.name);
          }
        }
      }

      const updatedTarget: Exercise = {
        ...existingTarget,
        name,
        isCustom: true,
        updatedAt: now,
      };
      await db.exercises.put(updatedTarget);

      if (DEFAULT_EXERCISE_IDS.has(source.id)) {
        await db.exercises.update(source.id, { isCustom: false, updatedAt: now });
      } else {
        await db.exercises.delete(source.id);
      }

      return {
        exercise: updatedTarget,
        merged: true,
        previousName,
        updatedProgramNames,
      };
    }

    // Rename in place — all programs referencing source.id automatically show the new name
    const updatedSource: Exercise = {
      ...source,
      name,
      isCustom: true,
      updatedAt: now,
    };
    await db.exercises.put(updatedSource);

    for (const prog of allPrograms) {
      if (prog.exerciseIds.includes(source.id)) {
        await db.programs.update(prog.id, { updatedAt: now });
        if (!prog.deletedAt) {
          updatedProgramNames.push(prog.name);
        }
      }
    }

    return {
      exercise: updatedSource,
      merged: false,
      previousName,
      updatedProgramNames,
    };
  });
}

export async function removeExerciseFromList(exerciseId: string): Promise<boolean> {
  return db.transaction('rw', [db.exercises, db.sets, db.programs], async () => {
    const allSetsForExercise = await db.sets.where('exerciseId').equals(exerciseId).toArray();
    const hasActiveSets = allSetsForExercise.some((s) => !s.deletedAt);
    if (hasActiveSets) {
      return false;
    }

    const now = Date.now();
    const allPrograms = await db.programs.toArray();
    for (const prog of allPrograms) {
      if (prog.exerciseIds.includes(exerciseId)) {
        await db.programs.update(prog.id, {
          exerciseIds: prog.exerciseIds.filter((id) => id !== exerciseId),
          updatedAt: now,
        });
      }
    }

    if (DEFAULT_EXERCISE_IDS.has(exerciseId) || allSetsForExercise.length > 0) {
      await db.exercises.update(exerciseId, { isCustom: false, updatedAt: now });
    } else {
      await db.exercises.delete(exerciseId);
    }
    return true;
  });
}

export interface SaveProgramInput {
  id?: string;
  name: string;
  days: DayOfWeek[];
  exerciseNames: string[];
}

export async function saveWorkoutProgram(input: SaveProgramInput): Promise<WorkoutProgram> {
  const name = normalizeExerciseName(input.name);
  if (!name) {
    throw new Error('Enter a program name (e.g. Push, Pull, Legs).');
  }
  if (name.length > 80) {
    throw new Error('Program name must be 80 characters or fewer.');
  }

  const cleanNames = input.exerciseNames
    .map((n) => normalizeExerciseName(n))
    .filter((n) => n.length > 0);
  if (cleanNames.length === 0) {
    throw new Error('Add at least one exercise to your program.');
  }

  // Ensure every exercise in the program exists in db.exercises (and is in the user's list)
  const exerciseIds: string[] = [];
  const seenIds = new Set<string>();
  for (const exName of cleanNames) {
    const { exercise } = await saveUserExercise(exName);
    if (!seenIds.has(exercise.id)) {
      seenIds.add(exercise.id);
      exerciseIds.push(exercise.id);
    }
  }

  const uniqueDays = [...new Set(input.days)].sort((a, b) => a - b) as DayOfWeek[];
  const now = Date.now();

  if (input.id) {
    const existing = await db.programs.get(input.id);
    if (existing) {
      const updated: WorkoutProgram = {
        ...existing,
        name,
        days: uniqueDays,
        exerciseIds,
        updatedAt: now,
        deletedAt: undefined,
      };
      await db.programs.put(updated);
      return updated;
    }
  }

  const program: WorkoutProgram = {
    id: crypto.randomUUID(),
    name,
    days: uniqueDays,
    exerciseIds,
    createdAt: now,
    updatedAt: now,
  };
  await db.programs.add(program);
  return program;
}

export async function softDeleteProgram(programId: string): Promise<void> {
  const now = Date.now();
  await db.programs.update(programId, { deletedAt: now, updatedAt: now });
}

export async function addExerciseToProgram(
  programId: string,
  rawExerciseName: string
): Promise<{ exercise: Exercise; program: WorkoutProgram; added: boolean }> {
  const { exercise } = await saveUserExercise(rawExerciseName);
  const program = await db.programs.get(programId);
  if (!program || program.deletedAt) {
    throw new Error('Selected program was not found.');
  }
  if (program.exerciseIds.includes(exercise.id)) {
    return { exercise, program, added: false };
  }
  const updated: WorkoutProgram = {
    ...program,
    exerciseIds: [...program.exerciseIds, exercise.id],
    updatedAt: Date.now(),
  };
  await db.programs.put(updated);
  return { exercise, program: updated, added: true };
}

export async function updateSettings(
  patch: Partial<Omit<UserSettings, 'id'>>
): Promise<void> {
  const existing = await db.settings.get('singleton');
  await db.settings.put({
    id: 'singleton',
    unit: existing?.unit ?? 'kg',
    weeklyGoal: existing?.weeklyGoal ?? 3,
    workoutDays: existing?.workoutDays ?? [],
    scheduleConfigured: existing?.scheduleConfigured ?? false,
    lastBackupAt: existing?.lastBackupAt,
    ...patch,
  });
}

// Backup / Restore with Zod validation

const ExerciseSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  isCustom: z.boolean(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

const SessionSchema = z.object({
  id: z.string().min(1).max(120),
  startedAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

const SetSchema = z.object({
  id: z.string().min(1).max(120),
  sessionId: z.string().min(1).max(120),
  exerciseId: z.string().min(1).max(120),
  weightKg: z.number().positive().max(2000),
  reps: z.number().int().min(1).max(100),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deletedAt: z.number().int().nonnegative().optional(),
});

const DayOfWeekSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);

const ProgramSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(80),
  days: z.array(DayOfWeekSchema).max(7),
  exerciseIds: z.array(z.string().min(1).max(120)).max(100),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deletedAt: z.number().int().nonnegative().optional(),
});

const SettingsBackupSchema = z.object({
  unit: z.union([z.literal('kg'), z.literal('lb')]).optional(),
  weeklyGoal: z.number().int().min(1).max(7).optional(),
  workoutDays: z.array(DayOfWeekSchema).max(7).optional(),
  scheduleConfigured: z.boolean().optional(),
});

export const BackupSchema = z.object({
  app: z.literal('spottr'),
  schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  exportedAt: z.number().int().nonnegative(),
  exercises: z.array(ExerciseSchema).max(500),
  sessions: z.array(SessionSchema).max(10000),
  sets: z.array(SetSchema).max(100000),
  programs: z.array(ProgramSchema).max(100).optional().default([]),
  settings: SettingsBackupSchema.optional(),
});

export type SpottrBackup = z.infer<typeof BackupSchema>;

export async function exportBackup(): Promise<SpottrBackup> {
  const [exercises, sessions, sets, programs, settings] = await Promise.all([
    db.exercises.toArray(),
    db.sessions.toArray(),
    db.sets.toArray(),
    db.programs.toArray(),
    db.settings.get('singleton'),
  ]);
  const exportedAt = Date.now();
  await updateSettings({ lastBackupAt: exportedAt });
  return {
    app: 'spottr',
    schemaVersion: 3,
    exportedAt,
    exercises,
    sessions,
    sets,
    programs,
    settings: settings
      ? {
          unit: settings.unit,
          weeklyGoal: settings.weeklyGoal,
          workoutDays: settings.workoutDays ?? [],
          scheduleConfigured: settings.scheduleConfigured ?? false,
        }
      : undefined,
  };
}

export interface ImportSummary {
  exercisesMerged: number;
  sessionsMerged: number;
  setsMerged: number;
  programsMerged: number;
}

const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB

export async function importBackupJson(rawText: string): Promise<ImportSummary> {
  if (rawText.length > MAX_IMPORT_BYTES) {
    throw new Error('Backup file is too large (maximum 10 MB).');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Please choose a Spottr backup file.');
  }

  const result = BackupSchema.safeParse(parsed);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path?.join('.') || 'file';
    throw new Error(
      `Invalid Spottr backup format (${path}: ${issue?.message ?? 'invalid data'}).`
    );
  }

  const data = result.data;
  let exercisesMerged = 0;
  let sessionsMerged = 0;
  let setsMerged = 0;
  let programsMerged = 0;

  await db.transaction(
    'rw',
    [db.exercises, db.sessions, db.sets, db.programs, db.settings],
    async () => {
      for (const ex of data.exercises) {
        const existing = await db.exercises.get(ex.id);
        if (!existing || ex.updatedAt > existing.updatedAt) {
          await db.exercises.put(ex);
          exercisesMerged++;
        }
      }
      for (const sess of data.sessions) {
        const existing = await db.sessions.get(sess.id);
        if (!existing || sess.updatedAt > existing.updatedAt) {
          await db.sessions.put(sess);
          sessionsMerged++;
        }
      }
      for (const st of data.sets) {
        const existing = await db.sets.get(st.id);
        if (!existing || st.updatedAt > existing.updatedAt) {
          await db.sets.put(st);
          setsMerged++;
        }
      }
      for (const prog of data.programs) {
        const existing = await db.programs.get(prog.id);
        if (!existing || prog.updatedAt > existing.updatedAt) {
          await db.programs.put(prog);
          programsMerged++;
        }
      }
      if (data.settings) {
        const existingSettings = await db.settings.get('singleton');
        if (!existingSettings?.scheduleConfigured && data.settings.scheduleConfigured) {
          const uniqueDays = [...new Set(data.settings.workoutDays ?? [])].sort(
            (a, b) => a - b
          ) as DayOfWeek[];
          await db.settings.put({
            id: 'singleton',
            unit: existingSettings?.unit ?? data.settings.unit ?? 'kg',
            weeklyGoal: data.settings.weeklyGoal ?? (uniqueDays.length || 3),
            workoutDays: uniqueDays,
            scheduleConfigured: true,
            lastBackupAt: existingSettings?.lastBackupAt,
          });
        }
      }
    }
  );

  return { exercisesMerged, sessionsMerged, setsMerged, programsMerged };
}

export async function deleteAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.exercises, db.sessions, db.sets, db.settings, db.programs],
    async () => {
      await db.sets.clear();
      await db.sessions.clear();
      await db.exercises.clear();
      await db.settings.clear();
      await db.programs.clear();
    }
  );
  await seedDatabase();
}
