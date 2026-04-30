import {
  ExerciseCounts,
  Profile,
  ReminderCount,
  VacationMode,
  WorkoutDefinition,
  WorkoutGroup,
} from '../types';
import { CM_PER_IN, DEFAULT_PROFILE, LB_PER_KG } from '../config/app';
import {
  ALL_WORKOUTS_TABLE,
  DEFAULT_USER_WORKOUT_KEYS,
  WORKOUT_CATEGORIES,
  createDefaultWorkoutGroup,
  normalizeWorkoutKeys,
  workoutCategoryFor,
  workoutLabelFor,
} from './workouts';
import { vacationDaysRemaining } from './vacationMode';

export type AppTab = 'home' | 'stats' | 'workouts' | 'settings';

export type ProfileDraft = {
  username: string;
  heightFeet: string;
  heightInches: string;
  weightLbs: string;
  reminderCount: ReminderCount;
  reminderStartHour: number;
  reminderEndHour: number;
  tone: Profile['tone'];
  trackedExerciseKeys: string[];
  workoutGroups: WorkoutGroup[];
  activeWorkoutGroupId: string;
  vacationMode: VacationMode;
  vacationDays: string;
  vacationUntil: string | null;
};

export function progressRatio(current: number, baseline: number) {
  const target = Math.max(current, baseline, 1);
  return Math.max(0.04, Math.min(1, current / target));
}

export function ensureWorkoutGroups(profile: Profile | null) {
  const legacyKeys =
    profile?.trackedExerciseKeys && profile.trackedExerciseKeys.length > 0
      ? normalizeWorkoutKeys(profile.trackedExerciseKeys)
      : DEFAULT_USER_WORKOUT_KEYS;
  const groups =
    profile?.workoutGroups && profile.workoutGroups.length > 0
      ? profile.workoutGroups
          .map((group) => ({
            ...group,
            name: group.name.trim().slice(0, 32) || 'Workout group',
            exerciseKeys: normalizeWorkoutKeys(group.exerciseKeys),
          }))
          .filter((group) => group.exerciseKeys.length > 0)
      : [createDefaultWorkoutGroup(legacyKeys)];
  const safeGroups = groups.length > 0 ? groups : [createDefaultWorkoutGroup(legacyKeys)];
  const activeWorkoutGroupId =
    profile?.activeWorkoutGroupId &&
    safeGroups.some((group) => group.id === profile.activeWorkoutGroupId)
      ? profile.activeWorkoutGroupId
      : safeGroups[0].id;

  return { workoutGroups: safeGroups, activeWorkoutGroupId };
}

export function createDraft(profile: Profile | null): ProfileDraft {
  const source = profile ?? DEFAULT_PROFILE;
  const totalInches = Math.max(48, Math.min(90, source.heightCm / CM_PER_IN));
  const heightFeet = Math.floor(totalInches / 12);
  const heightInches = Math.round(totalInches % 12);
  const groupState = ensureWorkoutGroups(profile);
  const activeGroup =
    groupState.workoutGroups.find((group) => group.id === groupState.activeWorkoutGroupId) ??
    groupState.workoutGroups[0];

  return {
    username: source.username,
    heightFeet: String(heightFeet),
    heightInches: String(heightInches),
    weightLbs: (source.startingWeightKg * LB_PER_KG).toFixed(1),
    reminderCount: source.reminderCount,
    reminderStartHour: source.reminderStartHour,
    reminderEndHour: source.reminderEndHour,
    tone: source.tone,
    trackedExerciseKeys: activeGroup?.exerciseKeys ?? DEFAULT_USER_WORKOUT_KEYS,
    workoutGroups: groupState.workoutGroups,
    activeWorkoutGroupId: groupState.activeWorkoutGroupId,
    vacationMode: source.vacationMode,
    vacationDays: String(vacationDaysRemaining(source.vacationUntil)),
    vacationUntil: source.vacationUntil,
  };
}

export function hourLabel(hour: number) {
  const clamped = Math.max(0, Math.min(23, Math.round(hour)));
  const suffix = clamped >= 12 ? 'PM' : 'AM';
  const normalized = clamped % 12 || 12;
  return `${normalized}:00 ${suffix}`;
}

export function zeroCounts(): ExerciseCounts {
  const counts: ExerciseCounts = {};
  for (const workout of ALL_WORKOUTS_TABLE) {
    counts[workout.key] = 0;
  }
  return counts;
}

export function workoutsByCategory(workouts: WorkoutDefinition[]) {
  return WORKOUT_CATEGORIES.map((category) => ({
    category,
    workouts: workouts.filter((workout) => workout.category === category.key),
  })).filter((group) => group.workouts.length > 0);
}

export function sessionSummary(counts: ExerciseCounts) {
  const rows = Object.entries(counts).filter(([, value]) => Number(value) > 0);
  if (rows.length === 0) {
    return 'No reps';
  }

  return rows
    .map(([key, value]) => `${workoutCategoryFor(key)}: ${value} ${workoutLabelFor(key).toLowerCase()}`)
    .join(' - ');
}
