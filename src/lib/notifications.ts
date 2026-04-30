import * as Notifications from 'expo-notifications';
import { pickMotivation } from '../data/motivations';
import { addDays, startOfDay } from './date';
import { NotificationPermission, Profile } from '../types';

const MAX_PENDING_NOTIFICATIONS = 56;
export const REMINDER_NOTIFICATION_CATEGORY = 'microsets-reminder-actions';
export const REMINDER_LOG_ACTION = 'microsets-reminder-log-now';
export const REMINDER_DISMISS_ACTION = 'microsets-reminder-dismiss';
const REMINDER_ACTION_PROMPT = 'Log your reps in MicroSets now.';

export async function registerReminderNotificationCategory() {
  await Notifications.setNotificationCategoryAsync(
    REMINDER_NOTIFICATION_CATEGORY,
    [
      {
        identifier: REMINDER_LOG_ACTION,
        buttonTitle: 'Log now',
        options: {
          opensAppToForeground: true,
        },
      },
      {
        identifier: REMINDER_DISMISS_ACTION,
        buttonTitle: 'Dismiss',
        options: {
          opensAppToForeground: false,
        },
      },
    ],
    {
      customDismissAction: true,
    }
  );
}

function normalizePermission(
  permission: Notifications.NotificationPermissionsStatus
): NotificationPermission {
  const iosStatus = permission.ios?.status;

  if (
    permission.granted ||
    iosStatus === Notifications.IosAuthorizationStatus.AUTHORIZED ||
    iosStatus === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === Notifications.IosAuthorizationStatus.EPHEMERAL
  ) {
    return 'granted';
  }

  return permission.canAskAgain ? 'undetermined' : 'denied';
}

export async function getNotificationPermission() {
  const permission = await Notifications.getPermissionsAsync();
  return normalizePermission(permission);
}

export async function requestNotificationPermission() {
  const current = await Notifications.getPermissionsAsync();
  const currentStatus = normalizePermission(current);

  if (currentStatus === 'granted' || !current.canAskAgain) {
    return currentStatus;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return normalizePermission(requested);
}

export function pickPreviewMessage(previous?: string, username?: string) {
  return pickMotivation(previous, username);
}

export async function scheduleTestNotification(message?: string, username?: string) {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Workout Reminder',
      subtitle: 'MicroSets',
      body: `${message ?? pickMotivation(undefined, username)}\n${REMINDER_ACTION_PROMPT}`,
      categoryIdentifier: REMINDER_NOTIFICATION_CATEGORY,
      data: {
        kind: 'reminder',
        reminderToken: `test-${Date.now()}`,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
    },
  });
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function reminderDatesForDay(
  day: Date,
  reminderCount: number,
  reminderStartHour: number,
  reminderEndHour: number
) {
  const safeStartHour = Math.max(5, Math.min(22, Math.round(reminderStartHour)));
  const safeEndHour = Math.max(safeStartHour + 1, Math.min(23, Math.round(reminderEndHour)));
  const startMinutes = safeStartHour * 60;
  const endMinutes = safeEndHour * 60;
  const totalMinutes = endMinutes - startMinutes;
  const segmentSize = totalMinutes / Math.max(reminderCount, 1);
  const dates: Date[] = [];

  for (let index = 0; index < reminderCount; index += 1) {
    const segmentStart = Math.floor(startMinutes + segmentSize * index);
    const segmentEnd = Math.max(segmentStart, Math.ceil(startMinutes + segmentSize * (index + 1)) - 1);
    const segmentWidth = Math.max(1, segmentEnd - segmentStart + 1);
    const guard = Math.min(15, Math.floor(segmentWidth * 0.2));
    const randomStart = segmentStart + guard;
    const randomEnd = segmentEnd - guard;
    const minuteOfDay =
      randomEnd >= randomStart
        ? randomInt(randomStart, randomEnd)
        : randomInt(segmentStart, segmentEnd);
    const date = new Date(day);

    date.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
    dates.push(date);
  }

  return dates.sort((left, right) => left.getTime() - right.getTime());
}

export async function syncReminderSchedule(profile: Profile) {
  const permission = await getNotificationPermission();

  if (permission !== 'granted') {
    return {
      permission,
      scheduledCount: 0,
      horizonDays: 0,
    };
  }

  await Notifications.cancelAllScheduledNotificationsAsync();

  const horizonDays = Math.max(
    7,
    Math.floor(MAX_PENDING_NOTIFICATIONS / Math.max(profile.reminderCount, 1))
  );
  const baseDay = startOfDay(new Date());
  const now = new Date();
  let previousMessage = '';
  let scheduledCount = 0;

  for (let dayOffset = 0; dayOffset < horizonDays; dayOffset += 1) {
    const currentDay = addDays(baseDay, dayOffset);
    const reminderDates = reminderDatesForDay(
      currentDay,
      profile.reminderCount,
      profile.reminderStartHour,
      profile.reminderEndHour
    );

    for (const reminderDate of reminderDates) {
      if (reminderDate <= now) {
        continue;
      }

      const message = pickMotivation(previousMessage, profile.username);
      previousMessage = message;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Workout Reminder',
          subtitle: 'MicroSets',
          body: `${message}\n${REMINDER_ACTION_PROMPT}`,
          categoryIdentifier: REMINDER_NOTIFICATION_CATEGORY,
          data: {
            kind: 'reminder',
            reminderToken: `${reminderDate.toISOString()}-${dayOffset}`,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderDate,
        },
      });

      scheduledCount += 1;
    }
  }

  return {
    permission,
    scheduledCount,
    horizonDays,
  };
}
