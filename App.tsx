import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Alert,
  Animated,
  AppState,
  Easing,
  KeyboardAvoidingView,
  Linking as RNLinking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native';
import {
  addDays,
  formatSessionStamp,
  todayKey,
} from './src/lib/date';
import {
  buildDashboardStats,
  calculateCalories,
  currentWeightKg,
  getMilestoneMessage,
  totalReps,
} from './src/lib/fitness';
import {
  getNotificationPermission,
  registerReminderNotificationCategory,
  REMINDER_DISMISS_ACTION,
  REMINDER_LOG_ACTION,
  requestNotificationPermission,
  syncReminderSchedule,
} from './src/lib/notifications';
import { loadAppData, saveAppData } from './src/lib/storage';
import {
  ALL_WORKOUTS_TABLE,
  DEFAULT_USER_WORKOUT_KEYS,
  WORKOUT_CATEGORIES,
  createDefaultWorkoutGroup,
  normalizeWorkoutKeys,
  workoutCategoryFor,
  workoutCategoryLabel,
  workoutLabelFor,
} from './src/lib/workouts';
import {
  AppData,
  ExerciseCounts,
  Profile,
  ReminderCount,
  Session,
  WorkoutDefinition,
  WorkoutGroup,
} from './src/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const COLORS = {
  bg: '#f7f1e3',
  card: '#fffaf2',
  ink: '#222222',
  muted: '#675e55',
  coral: '#e76744',
  olive: '#6b7c46',
  gold: '#dfb64b',
  border: '#e8d9c3',
  success: '#2f7d5a',
  warning: '#9a5d23',
};

const EMPTY_APP_DATA: AppData = {
  profile: null,
  sessions: [],
  weights: [],
};

const DEFAULT_PROFILE: Profile = {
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
  permissionStatus: 'undetermined',
  updatedAt: new Date().toISOString(),
};

const LB_PER_KG = 2.2046226218;
const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;
const REMINDER_PROMPT_KEY = 'quickrep/last-prompted-reminder-id/v1';
const CONTACT_EMAIL = 'rabinovich.david1@gmail.com';
const LOCAL_PRIVACY_COPY =
  'MicroSets stores your profile, workout logs, weight entries, and reminder settings on this device.';
const FITNESS_DISCLOSURE_COPY =
  'Calorie values are estimates for habit tracking only. MicroSets is not medical advice.';

type AppTab = 'home' | 'stats' | 'workouts' | 'settings';

function progressRatio(current: number, baseline: number) {
  const target = Math.max(current, baseline, 1);
  return Math.max(0.04, Math.min(1, current / target));
}

type ProfileDraft = {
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
};

function ensureWorkoutGroups(profile: Profile | null) {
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

function createDraft(profile: Profile | null): ProfileDraft {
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
  };
}

function hourLabel(hour: number) {
  const clamped = Math.max(0, Math.min(23, Math.round(hour)));
  const suffix = clamped >= 12 ? 'PM' : 'AM';
  const normalized = clamped % 12 || 12;
  return `${normalized}:00 ${suffix}`;
}

function zeroCounts(): ExerciseCounts {
  const counts: ExerciseCounts = {};
  for (const workout of ALL_WORKOUTS_TABLE) {
    counts[workout.key] = 0;
  }
  return counts;
}

function workoutsByCategory(workouts: WorkoutDefinition[]) {
  return WORKOUT_CATEGORIES.map((category) => ({
    category,
    workouts: workouts.filter((workout) => workout.category === category.key),
  })).filter((group) => group.workouts.length > 0);
}

function sessionSummary(counts: ExerciseCounts) {
  const rows = Object.entries(counts).filter(([, value]) => Number(value) > 0);
  if (rows.length === 0) {
    return 'No reps';
  }

  return rows
    .map(([key, value]) => `${workoutCategoryFor(key)}: ${value} ${workoutLabelFor(key).toLowerCase()}`)
    .join(' - ');
}

export default function App() {
  const [appData, setAppData] = useState<AppData>(EMPTY_APP_DATA);
  const [isBooting, setIsBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(createDraft(null));
  const [draftCounts, setDraftCounts] = useState<ExerciseCounts>(zeroCounts());
  const [statusMessage, setStatusMessage] = useState('');
  const [pendingReminderId, setPendingReminderId] = useState<string | null>(null);
  const [lastPromptedReminderId, setLastPromptedReminderId] = useState('');
  const [hasViewedIntro, setHasViewedIntro] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isLoggingSession, setIsLoggingSession] = useState(false);
  const [isLogSheetOpen, setIsLogSheetOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [isResettingData, setIsResettingData] = useState(false);
  const [isLogSuccessVisible, setIsLogSuccessVisible] = useState(false);
  const contentOpacity = useState(() => new Animated.Value(1))[0];
  const contentTranslateY = useState(() => new Animated.Value(0))[0];
  const logFabScale = useState(() => new Animated.Value(1))[0];

  const profile = appData.profile;
  const latestWeight = currentWeightKg(profile, appData.weights);
  const stats = buildDashboardStats(appData.sessions);
  const notificationsOff = profile ? profile.permissionStatus !== 'granted' : false;
  const profileGroupState = ensureWorkoutGroups(profile);
  const activeWorkoutGroup =
    profileGroupState.workoutGroups.find(
      (group) => group.id === profileGroupState.activeWorkoutGroupId
    ) ?? profileGroupState.workoutGroups[0];
  const trackedKeys =
    activeWorkoutGroup?.exerciseKeys && activeWorkoutGroup.exerciseKeys.length > 0
      ? activeWorkoutGroup.exerciseKeys
      : DEFAULT_USER_WORKOUT_KEYS;
  const trackedWorkouts = ALL_WORKOUTS_TABLE.filter((workout) =>
    trackedKeys.includes(workout.key)
  );
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasInitializedAutoSaveRef = useRef(false);
  const isPromptingReminderRef = useRef(false);
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentSessions = appData.sessions.filter(
    (session) => new Date(session.timestamp).getTime() >= sevenDaysAgo
  );
  const recentReps = recentSessions.reduce((sum, session) => sum + totalReps(session.counts), 0);
  const recentCalories = recentSessions.reduce((sum, session) => sum + session.calories, 0);
  const dailyExerciseTotals = new Map<string, Record<string, number>>();
  for (const session of appData.sessions) {
    const dayKey = todayKey(new Date(session.timestamp));
    const bucket = dailyExerciseTotals.get(dayKey) ?? {};

    for (const [exerciseKey, rawCount] of Object.entries(session.counts)) {
      const count = Math.max(0, Number(rawCount) || 0);
      if (count === 0) {
        continue;
      }

      bucket[exerciseKey] = (bucket[exerciseKey] ?? 0) + count;
    }

    dailyExerciseTotals.set(dayKey, bucket);
  }

  function averageForWindow(exerciseKey: string, endOffsetDays: number, lengthDays: number) {
    const anchor = new Date();
    let total = 0;

    for (let index = 0; index < lengthDays; index += 1) {
      const day = addDays(anchor, -(endOffsetDays + index));
      const dayKey = todayKey(day);
      total += dailyExerciseTotals.get(dayKey)?.[exerciseKey] ?? 0;
    }

    return total / Math.max(1, lengthDays);
  }

  function bestSingleSession(exerciseKey: string) {
    return appData.sessions.reduce((best, session) => {
      const value = Math.max(0, Number(session.counts[exerciseKey]) || 0);
      return Math.max(best, value);
    }, 0);
  }

  const earliestSessionDate =
    appData.sessions.length > 0
      ? new Date(
          Math.min(...appData.sessions.map((session) => new Date(session.timestamp).getTime()))
        )
      : null;
  const daysSinceStart = earliestSessionDate
    ? Math.max(
        1,
        Math.floor((Date.now() - earliestSessionDate.getTime()) / (24 * 60 * 60 * 1000))
      )
    : 1;
  const firstWindowLength = Math.min(30, daysSinceStart);
  const firstWindowOffset = Math.max(0, daysSinceStart - firstWindowLength);

  const exerciseTrendRows = trackedWorkouts.map((workout) => {
    const currentWeekDaily = averageForWindow(workout.key, 0, 7);
    const lastWeekDaily = averageForWindow(workout.key, 7, 7);
    const lastMonthDaily = averageForWindow(workout.key, 1, 30);
    const sixMonthsAgoDaily = averageForWindow(workout.key, 180, 30);
    const lastYearDaily = averageForWindow(workout.key, 365, 30);
    const firstMonthDaily = averageForWindow(workout.key, firstWindowOffset, firstWindowLength);
    const bestSession = bestSingleSession(workout.key);

    const deltaVs = (baseline: number) => currentWeekDaily - baseline;
    const percentVs = (baseline: number) =>
      baseline <= 0 ? (currentWeekDaily > 0 ? 100 : 0) : ((currentWeekDaily - baseline) / baseline) * 100;

    return {
      workout,
      currentWeekDaily,
      lastWeekDaily,
      lastMonthDaily,
      sixMonthsAgoDaily,
      lastYearDaily,
      firstMonthDaily,
      bestSession,
      deltaVsLastWeek: deltaVs(lastWeekDaily),
      deltaVsLastMonth: deltaVs(lastMonthDaily),
      deltaVsSixMonths: deltaVs(sixMonthsAgoDaily),
      deltaVsLastYear: deltaVs(lastYearDaily),
      deltaVsStart: deltaVs(firstMonthDaily),
      pctVsLastWeek: percentVs(lastWeekDaily),
      pctVsLastMonth: percentVs(lastMonthDaily),
      pctVsSixMonths: percentVs(sixMonthsAgoDaily),
      pctVsLastYear: percentVs(lastYearDaily),
      pctVsStart: percentVs(firstMonthDaily),
    };
  });

  useEffect(() => {
    contentOpacity.setValue(0);
    contentTranslateY.setValue(14);

    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeTab, contentOpacity, contentTranslateY]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(logFabScale, {
          toValue: 1.06,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(logFabScale, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();
    return () => pulse.stop();
  }, [logFabScale]);

  useEffect(() => {
    if (!profile || isBooting) {
      return;
    }

    if (!hasInitializedAutoSaveRef.current) {
      hasInitializedAutoSaveRef.current = true;
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      void handleAutoSaveProfile();
    }, 500);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [profileDraft]);

  function isReminderNotification(
    notification:
      | Notifications.Notification
      | Notifications.NotificationResponse
      | null
      | undefined
  ) {
    if (!notification) {
      return false;
    }

    const data =
      'notification' in notification
        ? notification.notification.request.content.data
        : notification.request.content.data;
    return data && typeof data === 'object' && 'kind' in data && data.kind === 'reminder';
  }

  function reminderNotificationId(
    notification:
      | Notifications.Notification
      | Notifications.NotificationResponse
      | null
      | undefined
  ) {
    if (!notification) {
      return null;
    }

    const request =
      'notification' in notification ? notification.notification.request : notification.request;
    const fromData = request.content.data?.reminderToken;

    if (typeof fromData === 'string' && fromData.length > 0) {
      return fromData;
    }

    return request.identifier ?? null;
  }

  async function dismissPresentedReminderNotifications(
    presentedNotifications?: Notifications.Notification[]
  ) {
    const notifications =
      presentedNotifications ?? (await Notifications.getPresentedNotificationsAsync());
    const reminderNotificationIds = notifications
      .filter(isReminderNotification)
      .map((notification) => notification.request.identifier)
      .filter((identifier): identifier is string => Boolean(identifier));

    await Promise.all(
      reminderNotificationIds.map((identifier) =>
        Notifications.dismissNotificationAsync(identifier)
      )
    );
  }

  async function consumeReminderNotification(
    notification: Notifications.Notification | Notifications.NotificationResponse,
    presentedNotifications?: Notifications.Notification[]
  ) {
    await consumeReminderNotificationId(reminderNotificationId(notification), presentedNotifications);
  }

  async function consumeReminderNotificationId(
    reminderId: string | null,
    presentedNotifications?: Notifications.Notification[]
  ) {
    await dismissPresentedReminderNotifications(presentedNotifications);
    setPendingReminderId(null);
    await Notifications.clearLastNotificationResponseAsync();

    if (!reminderId) {
      return;
    }

    setLastPromptedReminderId(reminderId);
    await AsyncStorage.setItem(REMINDER_PROMPT_KEY, reminderId);
  }

  async function handleReminderNotificationResponse(
    response: Notifications.NotificationResponse | null | undefined,
    activeProfile: Profile | null = profile
  ) {
    if (!response || !isReminderNotification(response)) {
      return false;
    }

    if (response.actionIdentifier === REMINDER_LOG_ACTION) {
      await consumeReminderNotification(response);

      if (activeProfile) {
        openLogSheet();
      }

      return true;
    }

    if (response.actionIdentifier === REMINDER_DISMISS_ACTION) {
      await consumeReminderNotification(response);
      return true;
    }

    return false;
  }

  async function maybePromptLogSession(activeProfile: Profile | null = profile) {
    if (!activeProfile || isPromptingReminderRef.current) {
      return;
    }

    isPromptingReminderRef.current = true;

    try {
      const effectiveLastPromptedId =
        lastPromptedReminderId || (await AsyncStorage.getItem(REMINDER_PROMPT_KEY)) || '';
      let reminderId = pendingReminderId;
      let presentedReminderNotifications: Notifications.Notification[] | undefined;

      if (!reminderId) {
        const lastResponse = await Notifications.getLastNotificationResponseAsync();
        if (await handleReminderNotificationResponse(lastResponse, activeProfile)) {
          return;
        }

        if (isReminderNotification(lastResponse)) {
          reminderId = reminderNotificationId(lastResponse);
        }
      }

      if (!reminderId) {
        presentedReminderNotifications = await Notifications.getPresentedNotificationsAsync();
        for (let index = presentedReminderNotifications.length - 1; index >= 0; index -= 1) {
          const notification = presentedReminderNotifications[index];

          if (!isReminderNotification(notification)) {
            continue;
          }

          const candidate = reminderNotificationId(notification);
          if (candidate && candidate !== effectiveLastPromptedId) {
            reminderId = candidate;
            break;
          }
        }
      }

      if (!reminderId || reminderId === effectiveLastPromptedId) {
        return;
      }

      await consumeReminderNotificationId(reminderId, presentedReminderNotifications);
      Alert.alert(
        'Reminder check-in',
        'You just got a workout reminder. Want to log a quick session now?',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'Log session',
            onPress: () => openLogSheet(),
          },
        ]
      );
    } finally {
      isPromptingReminderRef.current = false;
    }
  }

  function openLogSheet() {
    setIsLogSheetOpen(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function changeTab(nextTab: AppTab) {
    if (nextTab === activeTab) {
      return;
    }
    setActiveTab(nextTab);
    void Haptics.selectionAsync();
  }

  useEffect(() => {
    void (async () => {
      await registerReminderNotificationCategory();
      await hydrate();
    })();
  }, []);

  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      if (isReminderNotification(notification)) {
        setPendingReminderId(reminderNotificationId(notification));
      }
    });
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        if (isReminderNotification(response)) {
          void (async () => {
            const handled = await handleReminderNotificationResponse(response, appData.profile);

            if (!handled) {
              setPendingReminderId(reminderNotificationId(response));
            }
          })();
        }
      });
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void (async () => {
          if (!appData.profile) {
            return;
          }

          const permissionStatus = await getNotificationPermission();
          const profileForSchedule: Profile = {
            ...appData.profile,
            permissionStatus,
          };

          if (permissionStatus !== appData.profile.permissionStatus) {
            const nextData: AppData = {
              ...appData,
              profile: profileForSchedule,
            };
            setAppData(nextData);
            await saveAppData(nextData);
          }

          if (permissionStatus === 'granted') {
            const sync = await syncReminderSchedule(profileForSchedule);
            if (sync.scheduledCount === 0) {
              setStatusMessage('Notifications are enabled, but no reminders are currently scheduled.');
            }
          }

          await maybePromptLogSession(profileForSchedule);
        })();
      }
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
      appStateSubscription.remove();
    };
  }, [appData, lastPromptedReminderId, pendingReminderId, profile]);

  async function hydrate() {
    try {
      const stored = await loadAppData();
      const storedPromptId = await AsyncStorage.getItem(REMINDER_PROMPT_KEY);
      setLastPromptedReminderId(storedPromptId ?? '');
      setAppData(stored);
      setProfileDraft(createDraft(stored.profile));

      if (stored.profile) {
        let permissionStatus = await getNotificationPermission();
        if (permissionStatus === 'undetermined') {
          permissionStatus = await requestNotificationPermission();
        }
        const nextProfile = {
          ...stored.profile,
          permissionStatus,
        };

        if (permissionStatus === 'granted') {
          const sync = await syncReminderSchedule(nextProfile);
          if (sync.scheduledCount === 0) {
            setStatusMessage('Notifications are enabled, but no reminders are currently scheduled.');
          }
        }

        if (permissionStatus !== stored.profile.permissionStatus) {
          const nextData = {
            ...stored,
            profile: nextProfile,
          };
          setAppData(nextData);
          setProfileDraft(createDraft(nextProfile));
          await saveAppData(nextData);
        }

        await maybePromptLogSession(nextProfile);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Could not load the app', 'The saved app data could not be read.');
    } finally {
      setIsBooting(false);
    }
  }

  async function handleEnableNotifications() {
    if (!profile) {
      return;
    }

    if (profile.permissionStatus === 'denied') {
      await RNLinking.openSettings();
      return;
    }

    const permissionStatus = await requestNotificationPermission();
    const nextProfile: Profile = {
      ...profile,
      permissionStatus,
      updatedAt: new Date().toISOString(),
    };
    const nextData: AppData = {
      ...appData,
      profile: nextProfile,
    };

    setAppData(nextData);
    await saveAppData(nextData);

    if (permissionStatus === 'granted') {
      const sync = await syncReminderSchedule(nextProfile);
      setStatusMessage(
        `Notifications enabled. Scheduled ${sync.scheduledCount} reminders over ${sync.horizonDays} days.`
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }

    setStatusMessage('Notifications are still off. Enable them in iPhone Settings.');
  }

  async function resetAppDataNow() {
    setIsResettingData(true);
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      await Notifications.dismissAllNotificationsAsync();
      await Notifications.clearLastNotificationResponseAsync();
      await AsyncStorage.removeItem(REMINDER_PROMPT_KEY);
      await saveAppData(EMPTY_APP_DATA);
      setPendingReminderId(null);
      setLastPromptedReminderId('');
      setDraftCounts(zeroCounts());
      setSelectedSession(null);
      setIsLogSheetOpen(false);
      setIsHistoryOpen(false);
      setHasViewedIntro(false);
      setAppData(EMPTY_APP_DATA);
      setProfileDraft(createDraft(null));
      setActiveTab('home');
      setStatusMessage('');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error(error);
      Alert.alert('Reset failed', 'Could not reset data. Try again in a moment.');
    } finally {
      setIsResettingData(false);
    }
  }

  function handleResetAppData() {
    Alert.alert(
      'Reset app and delete all data?',
      'This permanently deletes your profile, workout history, and reminder setup. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () => void resetAppDataNow(),
        },
      ]
    );
  }

  function updateDraftValue<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setProfileDraft((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updateReminderCount(nextCount: ReminderCount) {
    setProfileDraft((current) => ({
      ...current,
      reminderCount: nextCount,
    }));
  }

  function updateActiveWorkoutGroup(
    updater: (group: WorkoutGroup, current: ProfileDraft) => WorkoutGroup
  ) {
    setProfileDraft((current) => {
      const activeGroup =
        current.workoutGroups.find((group) => group.id === current.activeWorkoutGroupId) ??
        current.workoutGroups[0];

      if (!activeGroup) {
        return current;
      }

      const nextGroup = updater(activeGroup, current);
      const nextGroups = current.workoutGroups.map((group) =>
        group.id === activeGroup.id ? nextGroup : group
      );

      return {
        ...current,
        workoutGroups: nextGroups,
        activeWorkoutGroupId: nextGroup.id,
        trackedExerciseKeys: nextGroup.exerciseKeys,
      };
    });
  }

  function selectWorkoutGroup(groupId: string) {
    setProfileDraft((current) => {
      const activeGroup =
        current.workoutGroups.find((group) => group.id === current.activeWorkoutGroupId) ??
        current.workoutGroups[0];
      if (
        activeGroup &&
        activeGroup.id !== groupId &&
        normalizeWorkoutKeys(activeGroup.exerciseKeys).length === 0
      ) {
        Alert.alert(
          'Workout group needs exercises',
          `Add at least one workout to "${activeGroup.name}" before switching groups. Empty workout groups are not allowed.`
        );
        return current;
      }

      const nextGroup = current.workoutGroups.find((group) => group.id === groupId);
      if (!nextGroup) {
        return current;
      }

      return {
        ...current,
        activeWorkoutGroupId: nextGroup.id,
        trackedExerciseKeys: nextGroup.exerciseKeys,
      };
    });
  }

  function createWorkoutGroup() {
    setProfileDraft((current) => {
      const emptyGroup = current.workoutGroups.find(
        (group) => normalizeWorkoutKeys(group.exerciseKeys).length === 0
      );
      if (emptyGroup) {
        Alert.alert(
          'Workout group needs exercises',
          `Add at least one workout to "${emptyGroup.name}" before creating another group. Empty workout groups are not allowed.`
        );
        return current;
      }

      const nextGroup = {
        id: `workout-group-${Date.now()}`,
        name: `Group ${current.workoutGroups.length + 1}`,
        exerciseKeys: [],
      };

      return {
        ...current,
        workoutGroups: [...current.workoutGroups, nextGroup],
        activeWorkoutGroupId: nextGroup.id,
        trackedExerciseKeys: nextGroup.exerciseKeys,
      };
    });
  }

  function renameActiveWorkoutGroup(name: string) {
    updateActiveWorkoutGroup((group) => ({
      ...group,
      name: name.slice(0, 32),
    }));
  }

  function deleteActiveWorkoutGroup() {
    setProfileDraft((current) => {
      if (current.workoutGroups.length <= 1) {
        return current;
      }

      const remainingGroups = current.workoutGroups.filter(
        (group) => group.id !== current.activeWorkoutGroupId
      );
      const nextGroup = remainingGroups[0];

      return {
        ...current,
        workoutGroups: remainingGroups,
        activeWorkoutGroupId: nextGroup.id,
        trackedExerciseKeys: nextGroup.exerciseKeys,
      };
    });
  }

  function toggleTrackedWorkout(key: string) {
    updateActiveWorkoutGroup((group) => {
      const isTracked = group.exerciseKeys.includes(key);
      const nextKeys = isTracked
        ? group.exerciseKeys.filter((trackedKey) => trackedKey !== key)
        : [...group.exerciseKeys, key];

      return {
        ...group,
        exerciseKeys: nextKeys,
      };
    });
  }

  function updateExercise(key: string, nextValue: number) {
    setDraftCounts((current) => ({
      ...current,
      [key]: Math.max(0, Math.floor(nextValue) || 0),
    }));
  }

  function parseDraftProfile(options?: { silent?: boolean }): Profile | null {
    const silent = options?.silent ?? false;
    const feet = Number(profileDraft.heightFeet);
    const inches = Number(profileDraft.heightInches);
    const startingWeightLbs = Number(profileDraft.weightLbs);
    const username = profileDraft.username.trim().replace(/\s+/g, ' ');
    const totalInches = feet * 12 + inches;
    const heightCm = totalInches * CM_PER_IN;
    const startingWeightKg = startingWeightLbs * KG_PER_LB;
    const reminderStartHour = Math.round(profileDraft.reminderStartHour);
    const reminderEndHour = Math.round(profileDraft.reminderEndHour);
    const cleanedGroups = profileDraft.workoutGroups
      .map((group, index) => ({
        id: group.id,
        name: group.name.trim().slice(0, 32) || `Group ${index + 1}`,
        exerciseKeys: normalizeWorkoutKeys(group.exerciseKeys),
      }));
    const emptyGroup = cleanedGroups.find((group) => group.exerciseKeys.length === 0);
    const workoutGroups = cleanedGroups.length > 0
      ? cleanedGroups
      : [createDefaultWorkoutGroup(DEFAULT_USER_WORKOUT_KEYS)];
    const activeWorkoutGroupId = workoutGroups.some(
      (group) => group.id === profileDraft.activeWorkoutGroupId
    )
      ? profileDraft.activeWorkoutGroupId
      : workoutGroups[0].id;
    const activeGroup =
      workoutGroups.find((group) => group.id === activeWorkoutGroupId) ?? workoutGroups[0];

    if (username.length === 1 || username.length > 32) {
      if (!silent) {
        Alert.alert('Username needs a name', 'Leave it blank or use 2 to 32 characters for what MicroSets should call you.');
      }
      return null;
    }

    if (emptyGroup) {
      if (!silent) {
        Alert.alert(
          'Workout group needs exercises',
          `Add at least one workout to "${emptyGroup.name}" before saving. Empty workout groups are not allowed.`
        );
      }
      return null;
    }

    if (!Number.isFinite(feet) || feet < 3 || feet > 8 || !Number.isFinite(inches) || inches < 0 || inches > 11) {
      if (!silent) {
        Alert.alert('Height needs a real number', 'Use feet and inches, with inches between 0 and 11.');
      }
      return null;
    }

    if (
      !Number.isFinite(startingWeightLbs) ||
      startingWeightLbs < 75 ||
      startingWeightLbs > 550
    ) {
      if (!silent) {
        Alert.alert('Weight needs a real number', 'Use pounds between 75 and 550.');
      }
      return null;
    }

    if (!Number.isFinite(heightCm) || heightCm < 120 || heightCm > 230) {
      if (!silent) {
        Alert.alert('Height is out of range', 'Use a height between 3\'11" and 7\'6".');
      }
      return null;
    }

    if (reminderStartHour < 5 || reminderStartHour > 22 || reminderEndHour < 6 || reminderEndHour > 23) {
      if (!silent) {
        Alert.alert('Reminder window is out of range', 'Choose a wake/sleep window between 5 AM and 11 PM.');
      }
      return null;
    }

    if (reminderEndHour <= reminderStartHour) {
      if (!silent) {
        Alert.alert('Reminder window is invalid', 'Sleep time must be later than wake time.');
      }
      return null;
    }

    return {
      username,
      heightCm,
      startingWeightKg,
      tone: profileDraft.tone,
      reminderCount: profileDraft.reminderCount,
      reminderStartHour,
      reminderEndHour,
      trackedExerciseKeys: activeGroup.exerciseKeys,
      workoutGroups,
      activeWorkoutGroupId,
      permissionStatus: profile?.permissionStatus ?? 'undetermined',
      updatedAt: new Date().toISOString(),
    };
  }

  async function handleSaveProfile() {
    const nextProfileBase = parseDraftProfile();
    if (!nextProfileBase) {
      return;
    }

    setIsSavingProfile(true);

    try {
      const permissionStatus = await requestNotificationPermission();
      const nextProfile: Profile = {
        ...nextProfileBase,
        permissionStatus,
      };

      const nextWeights =
        !appData.profile && appData.weights.length === 0
          ? [
              {
                id: `weight-${Date.now()}`,
                date: todayKey(new Date()),
                weightKg: nextProfile.startingWeightKg,
              },
            ]
          : appData.weights;

      const nextData: AppData = {
        ...appData,
        profile: nextProfile,
        weights: nextWeights,
      };

      setAppData(nextData);
      setProfileDraft(createDraft(nextProfile));
      await saveAppData(nextData);

      if (permissionStatus === 'granted') {
        const sync = await syncReminderSchedule(nextProfile);
        setStatusMessage(
          `Locked in ${sync.scheduledCount} reminders across the next ${sync.horizonDays} days.`
        );
      } else {
        setStatusMessage(
          'Saved the setup, but notifications are still off. Enable them in iPhone Settings when you want the nudges.'
        );
      }
      setActiveTab('home');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error(error);
      Alert.alert('Could not save your setup', 'Try again in a moment.');
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleLogSession() {
    if (!profile) {
      return;
    }

    const reps = totalReps(draftCounts);
    if (reps <= 0) {
      Alert.alert('No reps logged yet', 'Add at least one exercise before saving.');
      return;
    }

    setIsLoggingSession(true);

    try {
      const loggedCounts = Object.fromEntries(
        Object.entries(draftCounts).filter(([, value]) => Number(value) > 0)
      );
      const calories = calculateCalories({
        counts: loggedCounts,
        weightKg: latestWeight,
        heightCm: profile.heightCm,
      });

      const session = {
        id: `session-${Date.now()}`,
        timestamp: new Date().toISOString(),
        counts: loggedCounts,
        calories,
      };

      const nextData: AppData = {
        ...appData,
        sessions: [session, ...appData.sessions],
      };

      setAppData(nextData);
      setDraftCounts(zeroCounts());
      await saveAppData(nextData);

      const nextStats = buildDashboardStats(nextData.sessions);
      setStatusMessage(
        getMilestoneMessage(nextStats.currentStreak, nextStats.longestStreak) ??
          `Logged ${reps} reps and about ${calories.toFixed(1)} calories.`
      );
      setIsLogSuccessVisible(true);
      await new Promise((resolve) => setTimeout(resolve, 720));
      setIsLogSuccessVisible(false);
      setActiveTab('home');
      setIsLogSheetOpen(false);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error(error);
      Alert.alert('Could not log the session', 'Try again in a moment.');
    } finally {
      setIsLogSuccessVisible(false);
      setIsLoggingSession(false);
    }
  }

  async function handleAutoSaveProfile() {
    if (!profile) {
      return;
    }

    const nextProfileBase = parseDraftProfile({ silent: true });
    if (!nextProfileBase) {
      return;
    }

    const nextProfile: Profile = {
      ...nextProfileBase,
      permissionStatus: profile.permissionStatus,
    };

    const unchanged =
      profile.username === nextProfile.username &&
      profile.heightCm === nextProfile.heightCm &&
      profile.startingWeightKg === nextProfile.startingWeightKg &&
      profile.tone === nextProfile.tone &&
      profile.reminderCount === nextProfile.reminderCount &&
      profile.reminderStartHour === nextProfile.reminderStartHour &&
      profile.reminderEndHour === nextProfile.reminderEndHour &&
      profile.trackedExerciseKeys.join('|') === nextProfile.trackedExerciseKeys.join('|') &&
      profile.activeWorkoutGroupId === nextProfile.activeWorkoutGroupId &&
      JSON.stringify(profile.workoutGroups) === JSON.stringify(nextProfile.workoutGroups);

    if (unchanged) {
      return;
    }

    setIsSavingProfile(true);

    try {
      const nextData: AppData = {
        ...appData,
        profile: nextProfile,
      };

      setAppData(nextData);
      await saveAppData(nextData);

      if (nextProfile.permissionStatus === 'granted') {
        await syncReminderSchedule(nextProfile);
      }
      setStatusMessage('Settings saved.');
    } catch (error) {
      console.error(error);
      setStatusMessage('Could not auto-save settings. Check your latest edits.');
    } finally {
      setIsSavingProfile(false);
    }
  }

  if (isBooting) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style="dark" />
        <BackgroundDecor />
        <Text style={styles.brand}>MicroSets</Text>
        <Text style={styles.loadingCopy}>Loading your iPhone-first workout loop...</Text>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <BackgroundDecor />
        {hasViewedIntro ? (
          <SetupSheet
            draft={profileDraft}
            isSaving={isSavingProfile}
            isOnboarding
            onDraftChange={updateDraftValue}
            onReminderCountChange={updateReminderCount}
            onWorkoutToggle={toggleTrackedWorkout}
            onWorkoutGroupCreate={createWorkoutGroup}
            onWorkoutGroupSelect={selectWorkoutGroup}
            onWorkoutGroupRename={renameActiveWorkoutGroup}
            onWorkoutGroupDelete={deleteActiveWorkoutGroup}
            onSave={handleSaveProfile}
            showWorkoutManager
            onShowHowItWorks={() => setIsHowItWorksOpen(true)}
          />
        ) : (
          <IntroLandingPage onGetStarted={() => setHasViewedIntro(true)} />
        )}
        <HowItWorksModal
          visible={isHowItWorksOpen}
          onClose={() => setIsHowItWorksOpen(false)}
        />
      </SafeAreaView>
    );
  }

  const previewCalories = calculateCalories({
    counts: draftCounts,
    weightKg: latestWeight,
    heightCm: profile.heightCm,
  });

  const notificationsLabel =
    profile.permissionStatus === 'granted'
      ? 'On'
      : profile.permissionStatus === 'denied'
        ? 'Off'
        : 'Not set';
  const reminderWindowLabel = `${hourLabel(profile.reminderStartHour)} - ${hourLabel(profile.reminderEndHour)}`;
  const displayName = profile.username.trim();

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <BackgroundDecor />
      {activeTab === 'home' ? (
        <Animated.View
          style={{
            flex: 1,
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslateY }],
          }}
        >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {notificationsOff ? (
            <View style={styles.warningCard}>
              <Text style={styles.warningTitle}>Notifications are off</Text>
              <Text style={styles.warningCopy}>
                Turn notifications on to keep reminder timing in your wake/sleep window.
              </Text>
              <Pressable style={styles.warningButton} onPress={handleEnableNotifications}>
                <Text style={styles.warningButtonText}>
                  {profile.permissionStatus === 'denied'
                    ? 'Open iPhone Settings'
                    : 'Enable notifications'}
                </Text>
              </Pressable>
            </View>
          ) : null}
          <AnimatedReveal delay={20}>
          <View style={[styles.hero, styles.heroPremium]}>
            <View style={styles.heroRibbon} />
            <View style={styles.heroRow}>
              <Text style={styles.eyebrow}>
                {displayName ? `Welcome back, ${displayName}` : 'Welcome back'}
              </Text>
              <Pressable style={styles.softButton} onPress={() => changeTab('settings')}>
                <Text style={styles.softButtonText}>Settings</Text>
              </Pressable>
            </View>
            <Text style={styles.brand}>MicroSets</Text>
            <BrandMark />
            <Text style={styles.heroCopy}>
              Keep the streak moving. Short sets, fast logging, zero friction.
            </Text>
            <View style={styles.pills}>
              <Pill label={`${profile.reminderCount} reminders/day`} accent />
              <Pill label={`Window ${reminderWindowLabel}`} />
            </View>
            <View style={styles.row}>
              <Pressable style={styles.primaryButton} onPress={openLogSheet}>
                <Text style={styles.primaryButtonText}>Log workout</Text>
              </Pressable>
              <Pressable style={styles.softButton} onPress={() => changeTab('stats')}>
                <Text style={styles.softButtonText}>Open Stats</Text>
              </Pressable>
            </View>
          </View>
          </AnimatedReveal>

          {statusMessage ? (
            <AnimatedReveal delay={90}>
            <View style={styles.statusCard}>
              <Text style={styles.statusText}>{statusMessage}</Text>
            </View>
            </AnimatedReveal>
          ) : null}

          <AnimatedReveal delay={130}>
          <SectionTitle
            title="Highlights"
            subtitle="Keep this simple: total output, consistency, and momentum."
          />
          <View style={styles.grid}>
            <SmallStat label="Total reps" value={String(stats.totalReps)} accent />
            <SmallStat label="Calories" value={stats.totalCalories.toFixed(1)} />
            <SmallStat label="Current streak" value={`${stats.currentStreak}d`} />
            <SmallStat label="Best streak" value={`${stats.longestStreak}d`} />
          </View>
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Last 7 days</Text>
            <Text style={styles.compareCopy}>
              {recentSessions.length} sessions, {recentReps} reps, {recentCalories.toFixed(1)} calories.
            </Text>
            <View style={styles.row}>
              <Pressable style={styles.softButton} onPress={() => setIsHistoryOpen(true)}>
                <Text style={styles.softButtonText}>Open history</Text>
              </Pressable>
              <Pressable style={styles.softButton} onPress={() => changeTab('stats')}>
                <Text style={styles.softButtonText}>Deep stats</Text>
              </Pressable>
            </View>
          </View>
          </AnimatedReveal>

          <AnimatedReveal delay={180}>
          <SectionTitle
            title="By workout"
            subtitle="Per-exercise totals now, with room to add future workouts."
          />
          <View style={styles.stack}>
            {trackedWorkouts.map((workout) => (
              <View key={workout.key} style={styles.card}>
                <View style={styles.compareHeader}>
                  <Text style={styles.compareTitle}>{workout.label}</Text>
                  <Text style={styles.calories}>
                    {stats.totalByExercise[workout.key] ?? 0} total
                  </Text>
                </View>
                <Text style={styles.compareCopy}>
                  Today {stats.todayByExercise[workout.key] ?? 0} reps. This week{' '}
                  {stats.weekByExercise[workout.key] ?? 0} reps.
                </Text>
              </View>
            ))}
          </View>
          </AnimatedReveal>

          <AnimatedReveal delay={220}>
          <SectionTitle
            title="Momentum"
            subtitle="Totals compared against your own averages."
          />
          <View style={styles.stack}>
            <ProgressCard
              title="Today"
              primaryLabel={`${stats.todayReps} reps`}
              secondaryLabel={`${stats.todayCalories.toFixed(1)} cal`}
              primaryHint={`Avg day: ${stats.dailyAverageReps.toFixed(1)} reps`}
              secondaryHint={`Avg day: ${stats.dailyAverageCalories.toFixed(1)} cal`}
              primaryProgress={progressRatio(stats.todayReps, stats.dailyAverageReps)}
              secondaryProgress={progressRatio(
                stats.todayCalories,
                stats.dailyAverageCalories
              )}
              accentColor={COLORS.coral}
            />
            <ProgressCard
              title="This week"
              primaryLabel={`${stats.currentWeekTotal} reps`}
              secondaryLabel={`${stats.weekCalories.toFixed(1)} cal`}
              primaryHint={`Avg week: ${stats.weeklyAverageReps.toFixed(1)} reps`}
              secondaryHint={`Avg week: ${stats.weeklyAverageCalories.toFixed(1)} cal`}
              primaryProgress={progressRatio(
                stats.currentWeekTotal,
                stats.weeklyAverageReps
              )}
              secondaryProgress={progressRatio(
                stats.weekCalories,
                stats.weeklyAverageCalories
              )}
              accentColor={COLORS.olive}
            />
          </View>
          </AnimatedReveal>
          <AnimatedReveal delay={260}>
            <View style={[styles.card, styles.tintedCard]}>
              <Text style={styles.compareTitle}>Why this works</Text>
              <Text style={styles.compareCopy}>
                Short sets reduce friction. Consistent reps over days beat occasional perfect
                workouts. Keep logging small wins and the streak compounds.
              </Text>
            </View>
          </AnimatedReveal>
        </ScrollView>
        </Animated.View>
      ) : null}
      {activeTab === 'stats' ? (
        <Animated.View
          style={{
            flex: 1,
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslateY }],
          }}
        >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <BrandGallery />
          <SectionTitle
            title="Stats"
            subtitle="Performance, consistency, and per-workout trends."
          />
          <View style={styles.grid}>
            <SmallStat label="Current streak" value={`${stats.currentStreak}d`} accent />
            <SmallStat label="Best streak" value={`${stats.longestStreak}d`} />
            <SmallStat label="7-day reps" value={`${recentReps}`} />
            <SmallStat label="7-day cal" value={`${recentCalories.toFixed(1)}`} />
          </View>
          <View style={styles.card}>
            <View style={styles.compareHeader}>
              <Text style={styles.compareTitle}>History</Text>
              <Text style={styles.calories}>{appData.sessions.length} logs</Text>
            </View>
            <Text style={styles.compareCopy}>
              Review past sessions without crowding the stats dashboard.
            </Text>
            <Pressable style={styles.softButton} onPress={() => setIsHistoryOpen(true)}>
              <Text style={styles.softButtonText}>View log history</Text>
            </Pressable>
          </View>
          <SectionTitle
            title="Momentum"
            subtitle="Totals compared against your own running averages."
          />
          <View style={styles.stack}>
            <ProgressCard
              title="Today"
              primaryLabel={`${stats.todayReps} reps`}
              secondaryLabel={`${stats.todayCalories.toFixed(1)} cal`}
              primaryHint={`Avg day: ${stats.dailyAverageReps.toFixed(1)} reps`}
              secondaryHint={`Avg day: ${stats.dailyAverageCalories.toFixed(1)} cal`}
              primaryProgress={progressRatio(stats.todayReps, stats.dailyAverageReps)}
              secondaryProgress={progressRatio(
                stats.todayCalories,
                stats.dailyAverageCalories
              )}
              accentColor={COLORS.coral}
            />
            <ProgressCard
              title="This week"
              primaryLabel={`${stats.currentWeekTotal} reps`}
              secondaryLabel={`${stats.weekCalories.toFixed(1)} cal`}
              primaryHint={`Avg week: ${stats.weeklyAverageReps.toFixed(1)} reps`}
              secondaryHint={`Avg week: ${stats.weeklyAverageCalories.toFixed(1)} cal`}
              primaryProgress={progressRatio(
                stats.currentWeekTotal,
                stats.weeklyAverageReps
              )}
              secondaryProgress={progressRatio(
                stats.weekCalories,
                stats.weeklyAverageCalories
              )}
              accentColor={COLORS.olive}
            />
          </View>
          <SectionTitle
            title="Per-workout momentum"
            subtitle="Average reps per day this week versus key historical windows."
          />
          <View style={styles.stackWide}>
            {exerciseTrendRows.map((row) => {
              return (
                <View key={row.workout.key} style={styles.card}>
                  <View style={styles.compareHeader}>
                    <Text style={styles.compareTitle}>{row.workout.label}</Text>
                    <Text style={styles.calories}>{row.currentWeekDaily.toFixed(1)} / day</Text>
                  </View>
                  <View style={styles.gridTight}>
                    <MetricTile
                      label="vs last week"
                      value={`${row.deltaVsLastWeek >= 0 ? '+' : ''}${row.deltaVsLastWeek.toFixed(1)}`}
                      tone={row.deltaVsLastWeek >= 0 ? 'up' : 'down'}
                    />
                    <MetricTile
                      label="vs last month"
                      value={`${row.deltaVsLastMonth >= 0 ? '+' : ''}${row.deltaVsLastMonth.toFixed(1)}`}
                      tone={row.deltaVsLastMonth >= 0 ? 'up' : 'down'}
                    />
                    <MetricTile
                      label="vs 6 months ago"
                      value={`${row.deltaVsSixMonths >= 0 ? '+' : ''}${row.deltaVsSixMonths.toFixed(1)}`}
                      tone={row.deltaVsSixMonths >= 0 ? 'up' : 'down'}
                    />
                    <MetricTile
                      label="vs last year"
                      value={`${row.deltaVsLastYear >= 0 ? '+' : ''}${row.deltaVsLastYear.toFixed(1)}`}
                      tone={row.deltaVsLastYear >= 0 ? 'up' : 'down'}
                    />
                  </View>
                  <Text style={styles.compareCopy}>
                    Daily averages: last week {row.lastWeekDaily.toFixed(1)}, last month{' '}
                    {row.lastMonthDaily.toFixed(1)}, 6 months ago {row.sixMonthsAgoDaily.toFixed(1)},
                    last year {row.lastYearDaily.toFixed(1)}.
                  </Text>
                  <Text style={styles.compareCopy}>
                    Best single session: {row.bestSession} reps. Since your first month, daily average is{' '}
                    {row.deltaVsStart >= 0 ? 'up' : 'down'} {Math.abs(row.deltaVsStart).toFixed(1)} reps (
                    {row.pctVsStart >= 0 ? '+' : ''}{row.pctVsStart.toFixed(0)}%).
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Your tracked workouts</Text>
            {trackedWorkouts.map((workout) => (
              <View key={workout.key} style={styles.detailRow}>
                <Text style={styles.mutedLabel}>{workout.label}</Text>
                <Text style={styles.detailValue}>
                  Today {stats.todayByExercise[workout.key] ?? 0} | Week {stats.weekByExercise[workout.key] ?? 0}
                </Text>
              </View>
            ))}
          </View>
          <SectionTitle title="Comparisons" subtitle="Trend checkpoints for total reps." />
          <View style={styles.stack}>
            {stats.comparisons.map((comparison) => (
              <View key={comparison.label} style={styles.card}>
                <View style={styles.compareHeader}>
                  <Text style={styles.compareTitle}>{comparison.label}</Text>
                  <Text
                    style={[
                      styles.compareDelta,
                      comparison.delta >= 0 ? styles.up : styles.down,
                    ]}
                  >
                    {comparison.delta >= 0 ? 'Above' : 'Below'} avg by{' '}
                    {Math.abs(comparison.delta).toFixed(0)}%
                  </Text>
                </View>
                <Text style={styles.compareCopy}>
                  {comparison.current} reps vs {comparison.average.toFixed(1)} average
                  {comparison.previous !== null ? ` and ${comparison.previous} last period.` : '.'}
                </Text>
              </View>
            ))}
            <View style={[styles.card, styles.greenCard]}>
              <Text style={styles.compareTitle}>Rolling 6-month check</Text>
              <Text style={styles.compareCopy}>
                This week is at {stats.currentWeekTotal} reps against a 6-month weekly average of{' '}
                {stats.rollingWeeklyAverage.toFixed(1)}.
              </Text>
            </View>
          </View>
          <SectionTitle
            title="Improvement timeline"
            subtitle="Your growth by exercise across short and long-term checkpoints."
          />
          <View style={styles.stack}>
            {exerciseTrendRows.map((row) => {
              const strongestLift = Math.max(
                row.pctVsLastWeek,
                row.pctVsLastMonth,
                row.pctVsSixMonths,
                row.pctVsLastYear
              );
              const weakestLift = Math.min(
                row.pctVsLastWeek,
                row.pctVsLastMonth,
                row.pctVsSixMonths,
                row.pctVsLastYear
              );

              return (
                <View key={row.workout.key} style={styles.card}>
                  <View style={styles.compareHeader}>
                    <Text style={styles.compareTitle}>{row.workout.label}</Text>
                    <Text style={[styles.compareDelta, strongestLift >= 0 ? styles.up : styles.down]}>
                      Peak lift {strongestLift >= 0 ? '+' : ''}{strongestLift.toFixed(0)}%
                    </Text>
                  </View>
                  <Text style={styles.compareCopy}>
                    Current daily avg: {row.currentWeekDaily.toFixed(1)} reps.
                  </Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.max(8, Math.min(100, 50 + strongestLift / 2))}%`,
                          backgroundColor: row.workout.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.compareCopy}>
                    Range across checkpoints: {weakestLift.toFixed(0)}% to {strongestLift.toFixed(0)}%.
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>
        </Animated.View>
      ) : null}
      {activeTab === 'workouts' ? (
        <Animated.View
          style={{
            flex: 1,
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslateY }],
          }}
        >
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.hero}>
              <View style={styles.heroRow}>
                <Text style={styles.eyebrow}>Workout groups</Text>
                <Pressable style={styles.softButton} onPress={openLogSheet}>
                  <Text style={styles.softButtonText}>Log</Text>
                </Pressable>
              </View>
              <Text style={styles.brand}>Workouts</Text>
              <Text style={styles.heroCopy}>
                Build named groups and switch the log sheet instantly for the day you want.
              </Text>
            </View>
            <WorkoutGroupManager
              draft={profileDraft}
              isOnboarding={false}
              onWorkoutToggle={toggleTrackedWorkout}
              onWorkoutGroupCreate={createWorkoutGroup}
              onWorkoutGroupSelect={selectWorkoutGroup}
              onWorkoutGroupRename={renameActiveWorkoutGroup}
              onWorkoutGroupDelete={deleteActiveWorkoutGroup}
            />
          </ScrollView>
        </Animated.View>
      ) : null}
      {activeTab === 'settings' ? (
        <Animated.View
          style={{
            flex: 1,
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslateY }],
          }}
        >
        <SetupSheet
          draft={profileDraft}
          isSaving={isSavingProfile}
          onDraftChange={updateDraftValue}
          onReminderCountChange={updateReminderCount}
          onWorkoutToggle={toggleTrackedWorkout}
          onWorkoutGroupCreate={createWorkoutGroup}
          onWorkoutGroupSelect={selectWorkoutGroup}
          onWorkoutGroupRename={renameActiveWorkoutGroup}
          onWorkoutGroupDelete={deleteActiveWorkoutGroup}
            onSave={handleSaveProfile}
            notificationStatus={notificationsLabel}
            onEnableNotifications={handleEnableNotifications}
            onResetData={handleResetAppData}
            isResettingData={isResettingData}
            showWorkoutManager={false}
            onShowHowItWorks={() => setIsHowItWorksOpen(true)}
          />
        </Animated.View>
      ) : null}
      <Modal visible={isLogSheetOpen} animationType="slide">
        <SafeAreaView style={styles.screen}>
          <BackgroundDecor />
          <LogSessionSheet
            counts={draftCounts}
            calories={previewCalories}
            isSaving={isLoggingSession}
            onCountChange={updateExercise}
            onSave={handleLogSession}
            workouts={trackedWorkouts}
            workoutGroupName={activeWorkoutGroup?.name ?? 'Daily basics'}
            showSuccess={isLogSuccessVisible}
            onClose={() => {
              setIsLogSuccessVisible(false);
              setIsLogSheetOpen(false);
            }}
          />
        </SafeAreaView>
      </Modal>
      <BottomTabBar
        activeTab={activeTab}
        onChange={changeTab}
        onLogPress={openLogSheet}
        logFabScale={logFabScale}
      />
      <HowItWorksModal
        visible={isHowItWorksOpen}
        onClose={() => setIsHowItWorksOpen(false)}
      />
      <HistoryModal
        visible={isHistoryOpen}
        sessions={appData.sessions}
        onClose={() => setIsHistoryOpen(false)}
        onSelectSession={setSelectedSession}
      />
      <Modal visible={selectedSession !== null} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.detailSheet}>
            <Text style={styles.detailTitle}>Session details</Text>
            <Text style={styles.detailStamp}>
              {selectedSession ? formatSessionStamp(selectedSession.timestamp) : ''}
            </Text>
            {Object.entries(selectedSession?.counts ?? {})
              .filter(([, value]) => Number(value) > 0)
              .map(([key, value]) => (
                <View key={key} style={styles.detailRow}>
                  <Text style={styles.mutedLabel}>
                    {workoutCategoryFor(key)} - {workoutLabelFor(key)}
                  </Text>
                  <Text style={styles.detailValue}>{value}</Text>
                </View>
              ))}
            <View style={styles.detailRow}>
              <Text style={styles.mutedLabel}>Total reps</Text>
              <Text style={styles.detailValue}>
                {selectedSession ? totalReps(selectedSession.counts) : 0}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.mutedLabel}>Calories</Text>
              <Text style={styles.detailValue}>
                {selectedSession ? selectedSession.calories.toFixed(1) : '0.0'}
              </Text>
            </View>
            <Pressable
              style={styles.primaryButtonWide}
              onPress={() => setSelectedSession(null)}
            >
              <Text style={styles.primaryButtonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function IntroLandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={[styles.hero, styles.introHero]}>
        <View style={styles.heroRibbon} />
        <Text style={styles.eyebrow}>Move more without rearranging your day</Text>
        <Text style={styles.brand}>MicroSets</Text>
        <Text style={styles.introHeadline}>One hard-but-not-draining set, a few times a day.</Text>
        <Text style={styles.heroCopy}>
          MicroSets is built for desk workers, runners, gym regulars, and anyone who wants
          practical calisthenics without a full workout block. Set a daily window, get nudges,
          log reps, and watch your numbers climb.
        </Text>
        <View style={styles.pills}>
          <Pill label="1-5 minute sessions" accent />
          <Pill label="No-equipment friendly" />
          <Pill label="Stats over time" />
        </View>
        <Pressable style={styles.primaryButtonWide} onPress={onGetStarted}>
          <Text style={styles.primaryButtonText}>Set up MicroSets</Text>
        </Pressable>
      </View>

      <SectionTitle
        title="The Method"
        subtitle="Small sets spread through the day compound into real strength work."
      />
      <View style={styles.stack}>
        <IntroStep
          number="1"
          title="Choose your cadence"
          copy="Pick how many reminders you want each day and the time window when workouts make sense."
        />
        <IntroStep
          number="2"
          title="Move when prompted"
          copy="Notifications give you a short motivational nudge. Do one set and stop about one rep before failure."
        />
        <IntroStep
          number="3"
          title="Log reps fast"
          copy="Record push-ups, pull-ups, squats, or the workouts you choose to track. You can adjust the list later."
        />
        <IntroStep
          number="4"
          title="Raise the baseline"
          copy="MicroSets tracks daily, weekly, monthly, and long-term trends so you can keep improving each exercise."
        />
      </View>

      <View style={[styles.card, styles.greenCard]}>
        <Text style={styles.compareTitle}>Who it is for</Text>
        <Text style={styles.compareCopy}>
          Use it as a strength supplement, a desk-break routine, or a realistic starting point
          when the gym is not happening. The goal is simple: more quality reps, more often,
          without wrecking the rest of your day.
        </Text>
      </View>
    </ScrollView>
  );
}

function IntroStep({ number, title, copy }: { number: string; title: string; copy: string }) {
  return (
    <View style={styles.introStep}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{number}</Text>
      </View>
      <View style={styles.stepCopy}>
        <Text style={styles.compareTitle}>{title}</Text>
        <Text style={styles.compareCopy}>{copy}</Text>
      </View>
    </View>
  );
}

function HowItWorksModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.screen}>
        <BackgroundDecor />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.heroRow}>
              <Text style={styles.eyebrow}>How MicroSets works</Text>
              <Pressable style={styles.softButton} onPress={onClose}>
                <Text style={styles.softButtonText}>Close</Text>
              </Pressable>
            </View>
            <Text style={styles.brand}>Short Sets. Real Trends.</Text>
            <Text style={styles.heroCopy}>
              MicroSets helps you fit 1-5 minute calisthenics sets into normal days. Set your
              reminder window, choose your workouts, move when prompted, and log reps.
            </Text>
          </View>

          <View style={styles.stack}>
            <IntroStep
              number="1"
              title="Set reminders"
              copy="Choose how many nudges you want and when they should happen. MicroSets spreads them through that window."
            />
            <IntroStep
              number="2"
              title="Train just shy of failure"
              copy="Do one clean set, stopping about one rep before failure so you can keep working, running, or living your day."
            />
            <IntroStep
              number="3"
              title="Log every set"
              copy="Use the log sheet to enter reps for your tracked exercises. Your workout list and reminder tone are adjustable in settings."
            />
            <IntroStep
              number="4"
              title="Watch progress"
              copy="Stats show streaks, totals, per-exercise momentum, and comparisons across days, weeks, months, and years."
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.compareTitle}>Privacy and fitness note</Text>
            <Text style={styles.compareCopy}>{LOCAL_PRIVACY_COPY}</Text>
            <Text style={styles.compareCopy}>{FITNESS_DISCLOSURE_COPY}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.compareTitle}>Contact</Text>
            <Text style={styles.compareCopy}>
              For issues, requests, or feedback, email {CONTACT_EMAIL}.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function HistoryModal({
  visible,
  sessions,
  onClose,
  onSelectSession,
}: {
  visible: boolean;
  sessions: Session[];
  onClose: () => void;
  onSelectSession: (session: Session) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.screen}>
        <BackgroundDecor />
        <Pressable style={styles.floatingCloseButton} onPress={onClose}>
          <Text style={styles.floatingCloseText}>X</Text>
        </Pressable>
        <ScrollView contentContainerStyle={styles.historyScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.stack}>
            {sessions.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.compareCopy}>
                  Your first logged set will show up here. Start small, then stack the streak.
                </Text>
              </View>
            ) : (
              sessions.map((session) => (
                <Pressable
                  key={session.id}
                  style={styles.card}
                  onPress={() => onSelectSession(session)}
                >
                  <View style={styles.compareHeader}>
                    <Text style={styles.compareTitle}>{formatSessionStamp(session.timestamp)}</Text>
                    <Text style={styles.calories}>{session.calories.toFixed(1)} cal</Text>
                  </View>
                  <Text style={styles.compareCopy}>{sessionSummary(session.counts)}</Text>
                  <Text style={styles.tapHint}>Tap for details</Text>
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

type SetupSheetProps = {
  draft: ProfileDraft;
  isSaving: boolean;
  isOnboarding?: boolean;
  onDraftChange: <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => void;
  onReminderCountChange: (nextCount: ReminderCount) => void;
  onWorkoutToggle: (key: string) => void;
  onWorkoutGroupCreate: () => void;
  onWorkoutGroupSelect: (groupId: string) => void;
  onWorkoutGroupRename: (name: string) => void;
  onWorkoutGroupDelete: () => void;
  onSave: () => void;
  onClose?: () => void;
  notificationStatus?: string;
  onEnableNotifications?: () => void;
  onResetData?: () => void;
  isResettingData?: boolean;
  showWorkoutManager?: boolean;
  onShowHowItWorks?: () => void;
};

function SetupSheet({
  draft,
  isSaving,
  isOnboarding = false,
  onDraftChange,
  onReminderCountChange,
  onWorkoutToggle,
  onWorkoutGroupCreate,
  onWorkoutGroupSelect,
  onWorkoutGroupRename,
  onWorkoutGroupDelete,
  onSave,
  onClose,
  notificationStatus = 'Not set',
  onEnableNotifications,
  onResetData,
  isResettingData = false,
  showWorkoutManager = false,
  onShowHowItWorks,
}: SetupSheetProps) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <Text style={styles.eyebrow}>
              {isOnboarding ? 'Build the habit, not the bloat' : 'Tune the cadence'}
            </Text>
            {onClose ? (
              <Pressable style={styles.softButton} onPress={onClose}>
                <Text style={styles.softButtonText}>Close</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.brand}>MicroSets</Text>
          <Text style={styles.heroCopy}>
            Quick setups, local reminders, and tiny workout bursts you can actually keep
            doing.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Username</Text>
          <TextInput
            value={draft.username}
            onChangeText={(value) => onDraftChange('username', value)}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={32}
            placeholder="What should we call you?"
            placeholderTextColor="#9d8f83"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Height (ft / in)</Text>
          <View style={styles.row}>
            <TextInput
              value={draft.heightFeet}
              onChangeText={(value) => onDraftChange('heightFeet', value)}
              keyboardType="number-pad"
              placeholder="5"
              placeholderTextColor="#9d8f83"
              style={[styles.input, styles.inlineInput]}
            />
            <TextInput
              value={draft.heightInches}
              onChangeText={(value) => onDraftChange('heightInches', value)}
              keyboardType="number-pad"
              placeholder="10"
              placeholderTextColor="#9d8f83"
              style={[styles.input, styles.inlineInput]}
            />
          </View>

          <Text style={styles.fieldLabel}>Current weight (lb)</Text>
          <TextInput
            value={draft.weightLbs}
            onChangeText={(value) => onDraftChange('weightLbs', value)}
            keyboardType="decimal-pad"
            placeholder="180"
            placeholderTextColor="#9d8f83"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Daily reminders</Text>
          <ReminderCountDropdown value={draft.reminderCount} onChange={onReminderCountChange} />
          <Text style={styles.fieldLabel}>Reminder window</Text>
          <View style={styles.row}>
            <View style={styles.timeSelect}>
              <Text style={styles.mutedLabel}>Wake</Text>
              <HourDropdown
                value={draft.reminderStartHour}
                min={5}
                max={22}
                onChange={(hour) => onDraftChange('reminderStartHour', hour)}
              />
            </View>
            <View style={styles.timeSelect}>
              <Text style={styles.mutedLabel}>Sleep</Text>
              <HourDropdown
                value={draft.reminderEndHour}
                min={6}
                max={23}
                onChange={(hour) => onDraftChange('reminderEndHour', hour)}
              />
            </View>
          </View>
          <Text style={styles.compareCopy}>
            Reminders randomize between your wake/sleep window and spread through the day.
          </Text>

          {showWorkoutManager ? (
            <WorkoutGroupManager
              draft={draft}
              isOnboarding={isOnboarding}
              onWorkoutToggle={onWorkoutToggle}
              onWorkoutGroupCreate={onWorkoutGroupCreate}
              onWorkoutGroupSelect={onWorkoutGroupSelect}
              onWorkoutGroupRename={onWorkoutGroupRename}
              onWorkoutGroupDelete={onWorkoutGroupDelete}
              embedded
            />
          ) : null}
        </View>
        {!isOnboarding ? (
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Help and contact</Text>
            <Text style={styles.compareCopy}>
              Review the method, setup flow, logging, and progress tracking anytime.
            </Text>
            <Text style={styles.compareCopy}>{LOCAL_PRIVACY_COPY}</Text>
            <Text style={styles.compareCopy}>{FITNESS_DISCLOSURE_COPY}</Text>
            <View style={styles.row}>
              {onShowHowItWorks ? (
                <Pressable style={styles.softButton} onPress={onShowHowItWorks}>
                  <Text style={styles.softButtonText}>How MicroSets works</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.compareCopy}>Email: {CONTACT_EMAIL}</Text>
          </View>
        ) : onShowHowItWorks ? (
          <Pressable style={styles.softButton} onPress={onShowHowItWorks}>
            <Text style={styles.softButtonText}>How MicroSets works</Text>
          </Pressable>
        ) : null}
        {!isOnboarding ? (
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Notifications</Text>
            <Text style={styles.compareCopy}>Status: {notificationStatus}</Text>
            {onEnableNotifications ? (
              <Pressable style={styles.softButton} onPress={onEnableNotifications}>
                <Text style={styles.softButtonText}>Enable / refresh notifications</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {isOnboarding ? (
          <Pressable style={styles.primaryButtonWide} onPress={onSave} disabled={isSaving}>
            <Text style={styles.primaryButtonText}>
              {isSaving ? 'Saving...' : 'Start the app'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.settingsSaveHint}>
            <Text style={styles.compareCopy}>
              Changes are saved automatically as you update settings.
            </Text>
          </View>
        )}
        {!isOnboarding && onResetData ? (
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Danger zone</Text>
            <Text style={styles.compareCopy}>
              Permanently remove all local app data, including profile, logs, and reminder state.
            </Text>
            <Pressable
              style={styles.warningButton}
              onPress={onResetData}
              disabled={isResettingData}
            >
              <Text style={styles.warningButtonText}>
                {isResettingData ? 'Resetting...' : 'Reset all app data'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function WorkoutGroupManager({
  draft,
  isOnboarding,
  embedded = false,
  onWorkoutToggle,
  onWorkoutGroupCreate,
  onWorkoutGroupSelect,
  onWorkoutGroupRename,
  onWorkoutGroupDelete,
}: {
  draft: ProfileDraft;
  isOnboarding: boolean;
  embedded?: boolean;
  onWorkoutToggle: (key: string) => void;
  onWorkoutGroupCreate: () => void;
  onWorkoutGroupSelect: (groupId: string) => void;
  onWorkoutGroupRename: (name: string) => void;
  onWorkoutGroupDelete: () => void;
}) {
  const activeGroup =
    draft.workoutGroups.find((group) => group.id === draft.activeWorkoutGroupId) ??
    draft.workoutGroups[0];

  return (
    <View style={embedded ? styles.embeddedWorkoutManager : styles.card}>
      <Text style={styles.fieldLabel}>Workout group</Text>
      <View style={styles.groupTabs}>
        {draft.workoutGroups.map((group) => (
          <Pressable
            key={group.id}
            style={[
              styles.groupTab,
              group.id === draft.activeWorkoutGroupId ? styles.groupTabActive : null,
            ]}
            onPress={() => onWorkoutGroupSelect(group.id)}
          >
            <Text
              style={[
                styles.groupTabText,
                group.id === draft.activeWorkoutGroupId ? styles.groupTabTextActive : null,
              ]}
            >
              {group.name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <TextInput
          value={activeGroup?.name ?? ''}
          onChangeText={onWorkoutGroupRename}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={32}
          placeholder="Group name"
          placeholderTextColor="#9d8f83"
          style={[styles.input, styles.groupNameInput]}
        />
        <Pressable style={styles.softButton} onPress={onWorkoutGroupCreate}>
          <Text style={styles.softButtonText}>New</Text>
        </Pressable>
        {!isOnboarding && draft.workoutGroups.length > 1 ? (
          <Pressable style={styles.softButton} onPress={onWorkoutGroupDelete}>
            <Text style={styles.softButtonText}>Delete</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.fieldLabel}>Select workouts</Text>
      <View style={styles.workoutPicker}>
        {WORKOUT_CATEGORIES.map((category) => {
          const categoryWorkouts = ALL_WORKOUTS_TABLE.filter(
            (workout) => workout.category === category.key
          );

          return (
            <View key={category.key} style={styles.workoutCategoryBlock}>
              <View style={styles.compareHeader}>
                <Text style={styles.workoutCategoryTitle}>{category.label}</Text>
                <Text style={styles.workoutChoiceState}>
                  {categoryWorkouts.filter((workout) => draft.trackedExerciseKeys.includes(workout.key)).length}
                  /{categoryWorkouts.length}
                </Text>
              </View>
              <Text style={styles.categoryDescription}>{category.description}</Text>
              {categoryWorkouts.map((workout) => {
                const isSelected = draft.trackedExerciseKeys.includes(workout.key);

                return (
                  <Pressable
                    key={workout.key}
                    style={[
                      styles.workoutChoice,
                      isSelected ? styles.workoutChoiceSelected : null,
                      { borderColor: isSelected ? workout.color : COLORS.border },
                    ]}
                    onPress={() => onWorkoutToggle(workout.key)}
                  >
                    <View style={[styles.workoutDot, { backgroundColor: workout.color }]} />
                    <View style={styles.workoutChoiceBody}>
                      <Text style={styles.workoutChoiceText}>{workout.label}</Text>
                      <Text style={styles.workoutDescription}>{workout.description}</Text>
                    </View>
                    <Text style={styles.workoutChoiceState}>{isSelected ? 'On' : 'Off'}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function LogSessionSheet({
  counts,
  calories,
  isSaving,
  onCountChange,
  onSave,
  onClose,
  workouts,
  workoutGroupName,
  showSuccess,
}: {
  counts: ExerciseCounts;
  calories: number;
  isSaving: boolean;
  onCountChange: (key: string, value: number) => void;
  onSave: () => void;
  onClose?: () => void;
  workouts: WorkoutDefinition[];
  workoutGroupName: string;
  showSuccess: boolean;
}) {
  const successScale = useState(() => new Animated.Value(0.6))[0];
  const successOpacity = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (!showSuccess) {
      successOpacity.setValue(0);
      successScale.setValue(0.6);
      return;
    }

    Animated.parallel([
      Animated.timing(successOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(successScale, {
        toValue: 1,
        friction: 6,
        tension: 75,
        useNativeDriver: true,
      }),
    ]).start();
  }, [showSuccess, successOpacity, successScale]);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <Text style={styles.eyebrow}>Session logger</Text>
            {onClose ? (
              <Pressable style={styles.softButton} onPress={onClose}>
                <Text style={styles.softButtonText}>Close</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.brand}>Log Session</Text>
          <Text style={styles.activeWorkoutGroupName}>{workoutGroupName}</Text>
          <Text style={styles.heroCopy}>
            Quick reps only. Tap increments or type manually, then save.
          </Text>
        </View>

        <View style={styles.card}>
          {workoutsByCategory(workouts).map((group) => (
            <View key={group.category.key} style={styles.logCategoryBlock}>
              <Text style={styles.workoutCategoryTitle}>{group.category.label}</Text>
              {group.workouts.map((workout) => (
                <ExerciseRow
                  key={workout.key}
                  category={workoutCategoryLabel(workout.category)}
                  label={workout.label}
                  color={workout.color}
                  value={counts[workout.key] ?? 0}
                  onChange={(value) => onCountChange(workout.key, value)}
                />
              ))}
            </View>
          ))}
          <View style={styles.logSummary}>
            <View>
              <Text style={styles.mutedLabel}>This session</Text>
              <Text style={styles.summaryValue}>
                {totalReps(counts)} reps - {calories.toFixed(1)} cal
              </Text>
            </View>
            <Pressable
              style={[styles.primaryButton, totalReps(counts) === 0 ? styles.disabledButton : null]}
              disabled={isSaving || totalReps(counts) === 0}
              onPress={onSave}
            >
              <Text style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Log session'}</Text>
            </Pressable>
          </View>
        </View>
        {showSuccess ? (
          <Animated.View
            style={[
              styles.logSuccessChip,
              {
                opacity: successOpacity,
                transform: [{ scale: successScale }],
              },
            ]}
          >
            <Text style={styles.logSuccessText}>Logged successfully ✓</Text>
          </Animated.View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AnimatedReveal({
  children,
  delay = 0,
}: {
  children: any;
  delay?: number;
}) {
  const opacity = useState(() => new Animated.Value(0))[0];
  const translateY = useState(() => new Animated.Value(10))[0];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

function BrandMark() {
  return (
    <View style={styles.brandMark}>
      <Image source={require('./assets/brand-logo-ai.png')} style={styles.brandLogoImage} />
    </View>
  );
}

function BrandGallery({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.brandGallery, compact ? styles.brandGalleryCompact : null]}>
      <View style={[styles.brandSticker, styles.brandStickerCoral, styles.brandStickerWithImage]}>
        <Image source={require('./assets/brand-sticker-1.png')} style={styles.brandStickerImage} />
        <Text style={styles.brandStickerTitle}>Consistency</Text>
        <Text style={styles.brandStickerCopy}>Small reps. Daily wins.</Text>
      </View>
      <View style={[styles.brandSticker, styles.brandStickerOlive, styles.brandStickerWithImage]}>
        <Image source={require('./assets/brand-sticker-2.png')} style={styles.brandStickerImage} />
        <Text style={styles.brandStickerTitle}>Momentum</Text>
        <Text style={styles.brandStickerCopy}>Streaks over intensity.</Text>
      </View>
      <View style={[styles.brandSticker, styles.brandStickerGold, styles.brandStickerWithImage]}>
        <Image source={require('./assets/brand-sticker-3.png')} style={styles.brandStickerImage} />
        <Text style={styles.brandStickerTitle}>Progress</Text>
        <Text style={styles.brandStickerCopy}>Track what improved.</Text>
      </View>
    </View>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionCopy}>{subtitle}</Text>
    </View>
  );
}

function Pill({ label, accent = false }: { label: string; accent?: boolean }) {
  return (
    <View style={[styles.pill, accent ? styles.pillAccent : null]}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.choice, selected ? styles.choiceSelected : null]} onPress={onPress}>
      <Text style={[styles.choiceText, selected ? styles.choiceTextSelected : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

const REMINDER_COUNT_OPTIONS: ReminderCount[] = [2, 3, 4, 5, 6, 7, 8];

function ReminderCountDropdown({
  value,
  onChange,
}: {
  value: ReminderCount;
  onChange: (nextCount: ReminderCount) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable style={styles.dropdownButton} onPress={() => setOpen((current) => !current)}>
        <Text style={styles.dropdownValue}>{value} reminders/day</Text>
        <Text style={styles.dropdownCaret}>{open ? '^' : 'v'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          {REMINDER_COUNT_OPTIONS.map((option) => (
            <Pressable
              key={option}
              style={[styles.dropdownItem, option === value ? styles.dropdownItemSelected : null]}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownItemText,
                  option === value ? styles.dropdownItemTextSelected : null,
                ]}
              >
                {option} reminders/day
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function HourDropdown({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (hour: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = Array.from({ length: max - min + 1 }, (_, index) => min + index);

  return (
    <View>
      <Pressable style={styles.dropdownButton} onPress={() => setOpen((current) => !current)}>
        <Text style={styles.dropdownValue}>{hourLabel(value)}</Text>
        <Text style={styles.dropdownCaret}>{open ? '^' : 'v'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          {options.map((option) => (
            <Pressable
              key={option}
              style={[styles.dropdownItem, option === value ? styles.dropdownItemSelected : null]}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownItemText,
                  option === value ? styles.dropdownItemTextSelected : null,
                ]}
              >
                {hourLabel(option)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ExerciseRow({
  category,
  label,
  color,
  value,
  onChange,
}: {
  category: string;
  label: string;
  color: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const repPulse = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    Animated.sequence([
      Animated.spring(repPulse, {
        toValue: 1.06,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.spring(repPulse, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();
  }, [value, repPulse]);

  return (
    <View style={styles.exercise}>
      <View style={styles.exerciseLabelWrap}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <View style={styles.exerciseTitleBlock}>
          <Text style={styles.exerciseCategory}>{category}</Text>
          <Text style={styles.exerciseLabel}>{label}</Text>
        </View>
      </View>
      <View style={styles.exerciseControls}>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value - 5)}>
          <Text style={styles.softButtonText}>-5</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value - 1)}>
          <Text style={styles.softButtonText}>-1</Text>
        </Pressable>
        <Animated.View style={{ flex: 1, transform: [{ scale: repPulse }] }}>
          <TextInput
            value={String(value)}
            onChangeText={(text) => onChange(Number(text.replace(/[^0-9]/g, '')))}
            keyboardType="number-pad"
            style={styles.repInput}
          />
        </Animated.View>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value + 1)}>
          <Text style={styles.softButtonText}>+1</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value + 5)}>
          <Text style={styles.softButtonText}>+5</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SmallStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={[styles.stat, accent ? styles.statAccent : null]}>
      <Text style={styles.mutedLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function MetricTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'up' | 'down';
}) {
  return (
    <View style={[styles.metricTile, tone === 'up' ? styles.metricTileUp : styles.metricTileDown]}>
      <Text style={styles.metricTileLabel}>{label}</Text>
      <Text style={styles.metricTileValue}>{value}</Text>
    </View>
  );
}

function ProgressCard({
  title,
  primaryLabel,
  secondaryLabel,
  primaryHint,
  secondaryHint,
  primaryProgress,
  secondaryProgress,
  accentColor,
}: {
  title: string;
  primaryLabel: string;
  secondaryLabel: string;
  primaryHint: string;
  secondaryHint: string;
  primaryProgress: number;
  secondaryProgress: number;
  accentColor: string;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.compareTitle}>{title}</Text>
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressValue}>{primaryLabel}</Text>
          <Text style={styles.mutedLabel}>{primaryHint}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(primaryProgress * 100)}%`, backgroundColor: accentColor },
            ]}
          />
        </View>
      </View>
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressValue}>{secondaryLabel}</Text>
          <Text style={styles.mutedLabel}>{secondaryHint}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(secondaryProgress * 100)}%`,
                backgroundColor: COLORS.gold,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

function BackgroundDecor() {
  const drift = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 6000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 6000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [drift]);

  const topShift = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const bottomShift = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 10],
  });

  return (
    <>
      <Animated.View style={[styles.blobTop, { transform: [{ translateY: topShift }] }]} />
      <Animated.View style={[styles.blobBottom, { transform: [{ translateY: bottomShift }] }]} />
      <View style={styles.blobStripe} />
    </>
  );
}

function BottomTabBar({
  activeTab,
  onChange,
  onLogPress,
  logFabScale,
}: {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  onLogPress: () => void;
  logFabScale: Animated.Value;
}) {
  return (
    <View style={styles.tabBar}>
      <View style={styles.tabSide}>
        <TabItem
          label="Home"
          active={activeTab === 'home'}
          onPress={() => onChange('home')}
        />
        <TabItem
          label="Stats"
          active={activeTab === 'stats'}
          onPress={() => onChange('stats')}
        />
      </View>
      <View style={styles.tabSide}>
        <TabItem
          label="Workouts"
          active={activeTab === 'workouts'}
          onPress={() => onChange('workouts')}
        />
        <TabItem
          label="Settings"
          active={activeTab === 'settings'}
          onPress={() => onChange('settings')}
        />
      </View>
      <Animated.View
        pointerEvents="box-none"
        style={[styles.logFabWrap, { transform: [{ scale: logFabScale }] }]}
      >
        <Pressable style={({ pressed }) => [styles.logFab, pressed ? styles.logFabPressed : null]} onPress={onLogPress}>
          <Text style={styles.logFabPlus}>+</Text>
          <Text style={styles.logFabLabel}>Log</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function TabItem({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [styles.tabItem, pressed ? styles.tabItemPressed : null]} onPress={onPress}>
      <Text style={[styles.tabText, active ? styles.tabTextActive : null]}>{label}</Text>
      {active ? <View style={styles.tabUnderline} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
    paddingHorizontal: 24,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 156,
  },
  historyScroll: {
    paddingHorizontal: 20,
    paddingTop: 72,
    paddingBottom: 120,
  },
  hero: {
    backgroundColor: COLORS.card,
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    overflow: 'hidden',
  },
  heroPremium: {
    backgroundColor: '#fff5e8',
    borderColor: '#f2c991',
    shadowColor: '#c98d3f',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: {
      width: 0,
      height: 10,
    },
    elevation: 4,
  },
  introHero: {
    backgroundColor: '#fff3e1',
    borderColor: '#efc27d',
    gap: 16,
  },
  introHeadline: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 28,
    lineHeight: 32,
  },
  heroRibbon: {
    position: 'absolute',
    top: -30,
    right: -45,
    width: 160,
    height: 90,
    borderRadius: 80,
    backgroundColor: '#f7cd73',
    opacity: 0.28,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  eyebrow: {
    color: COLORS.warning,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 12,
    flexShrink: 1,
  },
  brand: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 38,
    lineHeight: 40,
  },
  heroCopy: {
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 16,
    lineHeight: 24,
  },
  brandMark: {
    width: 134,
    height: 60,
    justifyContent: 'center',
    marginVertical: 2,
  },
  brandLogoImage: {
    width: 134,
    height: 60,
    resizeMode: 'contain',
  },
  brandGallery: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  brandGalleryCompact: {
    marginBottom: 2,
  },
  brandSticker: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 4,
  },
  brandStickerWithImage: {
    paddingTop: 8,
  },
  brandStickerImage: {
    width: '100%',
    height: 52,
    resizeMode: 'contain',
    marginBottom: 2,
  },
  brandStickerCoral: {
    backgroundColor: '#ffe6dc',
    borderColor: '#f2b39e',
  },
  brandStickerOlive: {
    backgroundColor: '#eaf2dd',
    borderColor: '#c8d4b3',
  },
  brandStickerGold: {
    backgroundColor: '#fff2db',
    borderColor: '#e9ce94',
  },
  brandStickerTitle: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 12,
  },
  brandStickerCopy: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '600',
    fontSize: 11,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    backgroundColor: '#f0e7d7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillAccent: {
    backgroundColor: '#ffe1d6',
  },
  pillText: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 13,
  },
  quoteBox: {
    backgroundColor: '#fff1df',
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  quoteLabel: {
    color: COLORS.warning,
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 12,
  },
  quoteText: {
    color: COLORS.ink,
    fontFamily: 'Georgia',
    fontSize: 20,
    lineHeight: 28,
  },
  statusCard: {
    marginTop: 14,
    backgroundColor: '#eef6ef',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#cfe3d3',
  },
  statusText: {
    color: COLORS.success,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
  },
  warningCard: {
    marginBottom: 12,
    backgroundColor: '#fff4de',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#efc27d',
    gap: 8,
  },
  warningTitle: {
    color: '#8a4d0d',
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 15,
  },
  warningCopy: {
    color: '#8a4d0d',
    fontFamily: 'Georgia',
    fontSize: 14,
    lineHeight: 20,
  },
  warningButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#f4d29b',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  warningButtonText: {
    color: '#6c3f12',
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 13,
  },
  sectionHeader: {
    marginTop: 34,
    marginBottom: 14,
    gap: 4,
  },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 24,
  },
  sectionCopy: {
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 20,
    shadowColor: '#3b2918',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 5,
    },
    elevation: 2,
  },
  introStep: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  stepBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    color: '#fffdfa',
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 14,
  },
  stepCopy: {
    flex: 1,
    gap: 6,
  },
  tintedCard: {
    backgroundColor: '#fce2c4',
  },
  settingsSaveHint: {
    marginTop: 8,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  timeSelect: {
    flex: 1,
    minWidth: 130,
    gap: 8,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fieldLabel: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 8,
  },
  mutedLabel: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 13,
    flexShrink: 1,
  },
  input: {
    backgroundColor: '#fffdfa',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '600',
    fontSize: 18,
    marginBottom: 16,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#efe4d4',
    borderRadius: 16,
    padding: 4,
    gap: 4,
    marginBottom: 16,
  },
  segmentButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: '#e4d0b6',
  },
  segmentButtonText: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 13,
  },
  segmentButtonTextActive: {
    color: COLORS.ink,
  },
  workoutPicker: {
    gap: 10,
  },
  embeddedWorkoutManager: {
    gap: 10,
  },
  groupTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  groupTab: {
    backgroundColor: '#f2eadf',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  groupTabActive: {
    backgroundColor: '#ffe1d6',
    borderColor: COLORS.coral,
  },
  groupTabText: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 12,
  },
  groupTabTextActive: {
    color: COLORS.coral,
  },
  groupNameInput: {
    flex: 1,
    minWidth: 150,
    marginBottom: 0,
  },
  workoutCategoryBlock: {
    backgroundColor: '#fffdf8',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  workoutCategoryTitle: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 15,
  },
  categoryDescription: {
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 13,
    lineHeight: 18,
  },
  workoutChoice: {
    backgroundColor: '#fffdfa',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  workoutChoiceSelected: {
    backgroundColor: '#fff6eb',
  },
  workoutDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  workoutChoiceBody: {
    flex: 1,
    gap: 3,
  },
  workoutChoiceText: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 14,
  },
  workoutDescription: {
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 12,
    lineHeight: 17,
  },
  workoutChoiceState: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 12,
  },
  activeWorkoutGroupName: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffe1d6',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    color: COLORS.coral,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 13,
  },
  inlineInput: {
    flex: 1,
    marginBottom: 0,
  },
  softButton: {
    backgroundColor: '#efe4d4',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e4d0b6',
  },
  repButton: {
    backgroundColor: '#efe4d4',
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e4d0b6',
    minWidth: 42,
    alignItems: 'center',
  },
  pressedControl: {
    opacity: 0.66,
    transform: [{ scale: 0.98 }],
  },
  softButtonText: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 14,
  },
  floatingCloseButton: {
    position: 'absolute',
    top: 18,
    right: 18,
    zIndex: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#efe4d4',
    borderWidth: 1,
    borderColor: '#e4d0b6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingCloseText: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '900',
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: COLORS.coral,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#ce5c3b',
    shadowColor: '#bc4c2e',
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    elevation: 4,
  },
  primaryButtonWide: {
    backgroundColor: COLORS.coral,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#ce5c3b',
    shadowColor: '#bc4c2e',
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    elevation: 4,
  },
  disabledButton: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: '#fffaf4',
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 15,
  },
  choice: {
    backgroundColor: '#f2eadf',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  choiceSelected: {
    backgroundColor: '#ffd9cf',
    borderColor: COLORS.coral,
  },
  choiceText: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 14,
  },
  choiceTextSelected: {
    color: COLORS.coral,
  },
  dropdownButton: {
    backgroundColor: '#fffdfa',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownValue: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 16,
  },
  dropdownCaret: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 13,
  },
  dropdownMenu: {
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    backgroundColor: '#fffdf8',
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dropdownItemSelected: {
    backgroundColor: '#ffe8dc',
  },
  dropdownItemText: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 14,
  },
  dropdownItemTextSelected: {
    color: COLORS.coral,
  },
  timeCard: {
    backgroundColor: '#fffdf8',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  timeValue: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 18,
  },
  exercise: {
    gap: 10,
  },
  logCategoryBlock: {
    gap: 16,
  },
  exerciseLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  exerciseTitleBlock: {
    flex: 1,
    gap: 2,
  },
  exerciseCategory: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 99,
  },
  exerciseLabel: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 16,
  },
  exerciseControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  repInput: {
    flex: 1,
    minWidth: 50,
    backgroundColor: '#fffdfa',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    textAlign: 'center',
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 20,
  },
  logSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  logSuccessChip: {
    marginTop: 14,
    alignSelf: 'center',
    backgroundColor: '#e7f6ed',
    borderWidth: 1,
    borderColor: '#b9e1c9',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  logSuccessText: {
    color: '#2f7d5a',
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 13,
  },
  summaryValue: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 18,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 4,
  },
  gridTight: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stat: {
    width: '48%',
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#3b2918',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 1,
  },
  statAccent: {
    backgroundColor: '#ffe4d4',
  },
  statValue: {
    marginTop: 12,
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 30,
  },
  stack: {
    gap: 18,
  },
  stackWide: {
    gap: 24,
  },
  metricTile: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  metricTileUp: {
    backgroundColor: '#ecf8ef',
    borderColor: '#bfe2c9',
  },
  metricTileDown: {
    backgroundColor: '#fff2e9',
    borderColor: '#efc7ab',
  },
  metricTileLabel: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 11,
  },
  metricTileValue: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 16,
  },
  progressBlock: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  progressValue: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 16,
  },
  progressTrack: {
    height: 12,
    borderRadius: 999,
    backgroundColor: '#efe4d4',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  compareHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  compareTitle: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 18,
  },
  compareDelta: {
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 13,
  },
  up: {
    color: COLORS.success,
  },
  down: {
    color: COLORS.warning,
  },
  compareCopy: {
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 15,
    lineHeight: 22,
  },
  greenCard: {
    backgroundColor: '#eef4e6',
  },
  link: {
    color: COLORS.coral,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 14,
  },
  calories: {
    color: COLORS.success,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 14,
  },
  tapHint: {
    color: COLORS.coral,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 12,
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff7ec',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 12,
    position: 'relative',
  },
  tabSide: {
    width: '40%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tabItem: {
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 6,
  },
  tabItemPressed: {
    opacity: 0.64,
    transform: [{ translateY: 1 }],
  },
  tabText: {
    color: COLORS.muted,
    fontFamily: 'Avenir Next',
    fontWeight: '700',
    fontSize: 12,
  },
  tabTextActive: {
    color: COLORS.coral,
    fontWeight: '800',
  },
  tabUnderline: {
    width: 24,
    height: 3,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
  },
  logFabWrap: {
    position: 'absolute',
    left: '50%',
    marginLeft: -36,
    bottom: 26,
    zIndex: 9,
  },
  logFab: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderWidth: 4,
    borderColor: '#fff7ec',
    shadowColor: '#bb4f30',
    shadowOpacity: 0.32,
    shadowRadius: 14,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    elevation: 6,
  },
  logFabPressed: {
    opacity: 0.88,
  },
  logFabPlus: {
    color: '#fffaf4',
    fontFamily: 'Avenir Next',
    fontWeight: '900',
    fontSize: 20,
    lineHeight: 22,
  },
  logFabLabel: {
    color: '#fffaf4',
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 11,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(34, 34, 34, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  detailSheet: {
    backgroundColor: COLORS.card,
    borderRadius: 28,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailTitle: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 28,
  },
  detailStamp: {
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 15,
    lineHeight: 22,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  detailValue: {
    color: COLORS.ink,
    fontFamily: 'Avenir Next',
    fontWeight: '800',
    fontSize: 18,
    textAlign: 'right',
  },
  loadingCopy: {
    marginTop: 10,
    color: COLORS.muted,
    fontFamily: 'Georgia',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  blobTop: {
    position: 'absolute',
    top: -70,
    left: -30,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: '#ffd4c2',
    opacity: 0.75,
  },
  blobBottom: {
    position: 'absolute',
    right: -30,
    bottom: -80,
    width: 240,
    height: 240,
    borderRadius: 999,
    backgroundColor: '#dbe3bf',
    opacity: 0.8,
  },
  blobStripe: {
    position: 'absolute',
    top: 160,
    right: -70,
    width: 220,
    height: 60,
    borderRadius: 999,
    backgroundColor: '#f0c66a',
    opacity: 0.24,
    transform: [{ rotate: '-18deg' }],
  },
});
