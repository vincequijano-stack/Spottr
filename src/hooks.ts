import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  type Exercise,
  type UserSettings,
  type WorkoutProgram,
  type WorkoutSet,
} from './db';

const DEFAULT_SETTINGS: UserSettings = {
  id: 'singleton',
  unit: 'kg',
  weeklyGoal: 3,
  workoutDays: [],
  scheduleConfigured: false,
};

export function useSettings(): { settings: UserSettings; loading: boolean } {
  const result = useLiveQuery(
    async () => {
      const row = await db.settings.get('singleton');
      return row ?? DEFAULT_SETTINGS;
    },
    [],
    undefined
  );
  return {
    settings: result ?? DEFAULT_SETTINGS,
    loading: result === undefined,
  };
}

export function useExercises(): { exercises: Exercise[]; loading: boolean } {
  const result = useLiveQuery(
    async () => {
      const rows = await db.exercises.toArray();
      return rows.sort((a, b) => a.createdAt - b.createdAt);
    },
    [],
    undefined
  );
  return {
    exercises: result ?? [],
    loading: result === undefined,
  };
}

export function useAllSets(): { sets: WorkoutSet[]; loading: boolean } {
  const result = useLiveQuery(
    async () => {
      const rows = await db.sets.toArray();
      return rows
        .filter((s) => !s.deletedAt)
        .sort((a, b) => a.createdAt - b.createdAt);
    },
    [],
    undefined
  );
  return {
    sets: result ?? [],
    loading: result === undefined,
  };
}

export function usePrograms(): { programs: WorkoutProgram[]; loading: boolean } {
  const result = useLiveQuery(
    async () => {
      const rows = await db.programs.toArray();
      return rows
        .filter((p) => !p.deletedAt)
        .sort((a, b) => a.createdAt - b.createdAt);
    },
    [],
    undefined
  );
  return {
    programs: result ?? [],
    loading: result === undefined,
  };
}
