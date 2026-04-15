import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppData, Profile, ReminderCount, ToneLevel } from '../types';

const STORAGE_KEY = 'move-your-ass/app-data/v1';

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

function normalizeProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const source = raw as Record<string, unknown>;
  const heightCm = Number(source.heightCm);
  const startingWeightKg = Number(source.startingWeightKg);

  return {
    heightCm: Number.isFinite(heightCm) ? clamp(heightCm, 120, 230) : 178,
    startingWeightKg: Number.isFinite(startingWeightKg)
      ? clamp(startingWeightKg, 35, 250)
      : 82,
    tone: normalizeTone(source.tone),
    reminderCount: normalizeReminderCount(source.reminderCount ?? source.reminderTimes),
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

export async function loadAppData() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);

  if (!raw) {
    return EMPTY_DATA;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AppData>;

    return {
      profile: normalizeProfile(parsed.profile),
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      weights: Array.isArray(parsed.weights) ? parsed.weights : [],
    };
  } catch {
    return EMPTY_DATA;
  }
}

export async function saveAppData(data: AppData) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
