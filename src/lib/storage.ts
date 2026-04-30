import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppData, Profile, ReminderCount, ToneLevel, VacationMode, WorkoutGroup } from '../types';
import {
  createDefaultWorkoutGroup,
  DEFAULT_USER_WORKOUT_KEYS,
  DEFAULT_WORKOUT_GROUP_ID,
  normalizeWorkoutKeys,
} from './workouts';

const STORAGE_KEY = 'quickrep/app-data/v1';

const EMPTY_DATA: AppData = {
  profile: null,
  sessions: [],
  weights: [],
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizeTone(value: unknown): ToneLevel {
  if (value === 'mild' || value === 'medium' || value === 'savage') {
    return value;
  }

  return 'savage';
}

function normalizeReminderCount(raw: unknown): ReminderCount {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return clamp(Math.round(raw), 2, 8) as ReminderCount;
  }

  if (Array.isArray(raw)) {
    return clamp(raw.length, 2, 8) as ReminderCount;
  }

  return 3;
}

function normalizeVacationMode(raw: unknown): VacationMode {
  if (raw === 'until' || raw === 'indefinite') {
    return raw;
  }

  return 'off';
}

function normalizeVacationUntil(raw: unknown, mode: VacationMode) {
  if (mode !== 'until' || typeof raw !== 'string') {
    return null;
  }

  const timestamp = new Date(raw).getTime();
  return Number.isFinite(timestamp) ? raw : null;
}

function normalizeWorkoutGroups(raw: unknown, legacyKeys: string[]): WorkoutGroup[] {
  if (!Array.isArray(raw)) {
    return [createDefaultWorkoutGroup(legacyKeys)];
  }

  const groups = raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => {
      const id =
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id.trim()
          : `workout-group-${index}`;
      const name =
        typeof item.name === 'string' && item.name.trim().length > 0
          ? item.name.trim().slice(0, 32)
          : `Workout group ${index + 1}`;
      const exerciseKeys = Array.isArray(item.exerciseKeys)
        ? normalizeWorkoutKeys(item.exerciseKeys.filter((key): key is string => typeof key === 'string'))
        : [];

      return {
        id,
        name,
        exerciseKeys,
      };
    })
    .filter((group) => group.exerciseKeys.length > 0);

  return groups.length > 0 ? groups : [createDefaultWorkoutGroup(legacyKeys)];
}

function normalizeProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const source = raw as Record<string, unknown>;
  const heightCm = Number(source.heightCm);
  const startingWeightKg = Number(source.startingWeightKg);
  const reminderStartHour = Number(source.reminderStartHour);
  const reminderEndHour = Number(source.reminderEndHour);
  const username =
    typeof source.username === 'string' && source.username.trim().length > 0
      ? source.username.trim().slice(0, 32)
      : '';
  const trackedExerciseKeys = Array.isArray(source.trackedExerciseKeys)
    ? normalizeWorkoutKeys(
        source.trackedExerciseKeys.filter(
          (item): item is string => typeof item === 'string' && item.length > 0
        )
      )
    : DEFAULT_USER_WORKOUT_KEYS;
  const safeTrackedKeys =
    trackedExerciseKeys.length > 0 ? trackedExerciseKeys : DEFAULT_USER_WORKOUT_KEYS;
  const workoutGroups = normalizeWorkoutGroups(source.workoutGroups, safeTrackedKeys);
  const requestedActiveGroupId =
    typeof source.activeWorkoutGroupId === 'string' ? source.activeWorkoutGroupId : '';
  const activeWorkoutGroupId = workoutGroups.some((group) => group.id === requestedActiveGroupId)
    ? requestedActiveGroupId
    : workoutGroups[0]?.id ?? DEFAULT_WORKOUT_GROUP_ID;
  const activeWorkoutGroup =
    workoutGroups.find((group) => group.id === activeWorkoutGroupId) ?? workoutGroups[0];
  const vacationMode = normalizeVacationMode(source.vacationMode);

  const safeStartHour = Number.isFinite(reminderStartHour)
    ? clamp(Math.round(reminderStartHour), 5, 22)
    : 9;
  const safeEndHour = Number.isFinite(reminderEndHour)
    ? clamp(Math.round(reminderEndHour), 6, 23)
    : 21;
  const adjustedEndHour = safeEndHour <= safeStartHour ? Math.min(23, safeStartHour + 1) : safeEndHour;

  return {
    username,
    heightCm: Number.isFinite(heightCm) ? clamp(heightCm, 120, 230) : 178,
    startingWeightKg: Number.isFinite(startingWeightKg)
      ? clamp(startingWeightKg, 35, 250)
      : 82,
    tone: normalizeTone(source.tone),
    reminderCount: normalizeReminderCount(source.reminderCount ?? source.reminderTimes),
    reminderStartHour: safeStartHour,
    reminderEndHour: adjustedEndHour,
    trackedExerciseKeys: activeWorkoutGroup?.exerciseKeys ?? safeTrackedKeys,
    workoutGroups,
    activeWorkoutGroupId,
    vacationMode,
    vacationUntil: normalizeVacationUntil(source.vacationUntil, vacationMode),
    permissionStatus:
      source.permissionStatus === 'granted' ||
      source.permissionStatus === 'denied' ||
      source.permissionStatus === 'undetermined'
        ? source.permissionStatus
        : 'undetermined',
    updatedAt:
      typeof source.updatedAt === 'string' && source.updatedAt.length > 0
        ? source.updatedAt
        : new Date().toISOString(),
  };
}

function normalizeCounts(raw: unknown) {
  if (!raw || typeof raw !== 'object') {
    return {};
  }

  const source = raw as Record<string, unknown>;
  const normalized: Record<string, number> = {};

  for (const [key, value] of Object.entries(source)) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) {
      normalized[key] = Math.floor(parsed);
    }
  }

  return normalized;
}

function normalizeSessions(raw: unknown) {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((session) => ({
      id:
        typeof session.id === 'string' && session.id.length > 0
          ? session.id
          : `session-${Date.now()}-${Math.random()}`,
      timestamp:
        typeof session.timestamp === 'string' && session.timestamp.length > 0
          ? session.timestamp
          : new Date().toISOString(),
      counts: normalizeCounts(session.counts),
      calories: Number.isFinite(Number(session.calories)) ? Number(session.calories) : 0,
    }));
}

export async function loadAppData() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return EMPTY_DATA;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AppData>;

    return {
      profile: normalizeProfile(parsed.profile),
      sessions: normalizeSessions(parsed.sessions),
      weights: Array.isArray(parsed.weights) ? parsed.weights : [],
    };
  } catch {
    return EMPTY_DATA;
  }
}

export async function saveAppData(data: AppData) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
