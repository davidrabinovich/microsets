import { Profile } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function clampVacationDays(value: number) {
  if (!Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.min(365, Math.round(value)));
}

export function vacationUntilFromDays(days: number, from = new Date()) {
  return new Date(from.getTime() + clampVacationDays(days) * DAY_MS).toISOString();
}

export function vacationDaysRemaining(vacationUntil: string | null, from = new Date()) {
  if (!vacationUntil) {
    return 1;
  }

  const untilTime = new Date(vacationUntil).getTime();
  if (!Number.isFinite(untilTime)) {
    return 1;
  }

  return clampVacationDays(Math.ceil((untilTime - from.getTime()) / DAY_MS));
}

export function isVacationPaused(profile: Pick<Profile, 'vacationMode' | 'vacationUntil'>) {
  if (profile.vacationMode === 'indefinite') {
    return true;
  }

  if (profile.vacationMode !== 'until' || !profile.vacationUntil) {
    return false;
  }

  const untilTime = new Date(profile.vacationUntil).getTime();
  return Number.isFinite(untilTime) && untilTime > Date.now();
}

export function vacationStatusLabel(profile: Pick<Profile, 'vacationMode' | 'vacationUntil'>) {
  if (profile.vacationMode === 'indefinite') {
    return 'Vacation mode is on until you turn it off.';
  }

  if (profile.vacationMode === 'until' && isVacationPaused(profile)) {
    return `Vacation mode is on for ${vacationDaysRemaining(profile.vacationUntil)} more day${
      vacationDaysRemaining(profile.vacationUntil) === 1 ? '' : 's'
    }.`;
  }

  return 'Vacation mode is off.';
}

export function clearExpiredVacationPause(profile: Profile) {
  if (profile.vacationMode !== 'until' || isVacationPaused(profile)) {
    return profile;
  }

  return {
    ...profile,
    vacationMode: 'off' as const,
    vacationUntil: null,
    updatedAt: new Date().toISOString(),
  };
}
