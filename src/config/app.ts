import { AppData, Profile } from '../types';
import { DEFAULT_USER_WORKOUT_KEYS, createDefaultWorkoutGroup } from '../lib/workouts';

export const EMPTY_APP_DATA: AppData = {
  profile: null,
  sessions: [],
  weights: [],
};

export const DEFAULT_PROFILE: Profile = {
  username: '',
  heightCm: 178,
  startingWeightKg: 82,
  tone: 'savage',
  reminderCount: 3,
  reminderStartHour: 9,
  reminderEndHour: 21,
  trackedExerciseKeys: DEFAULT_USER_WORKOUT_KEYS,
  workoutGroups: [createDefaultWorkoutGroup()],
  activeWorkoutGroupId: 'default-workout-group',
  vacationMode: 'off',
  vacationUntil: null,
  permissionStatus: 'undetermined',
  updatedAt: new Date().toISOString(),
};

export const LB_PER_KG = 2.2046226218;
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const REMINDER_PROMPT_KEY = 'quickrep/last-prompted-reminder-id/v1';
export const CONTACT_EMAIL = 'rabinovich.david1@gmail.com';
export const LOCAL_PRIVACY_COPY =
  'MicroSets stores your profile, workout logs, weight entries, and reminder settings on this device.';
export const FITNESS_DISCLOSURE_COPY =
  'Calorie values are estimates for habit tracking only. MicroSets is not medical advice.';
