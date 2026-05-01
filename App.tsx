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
  Linking as RNLinking,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  View,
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
  isReminderWindowLongEnough,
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
  createDefaultWorkoutGroup,
  normalizeWorkoutKeys,
  workoutCategoryFor,
  workoutLabelFor,
} from './src/lib/workouts';
import {
  AppData,
  ExerciseCounts,
  Profile,
  ReminderCount,
  Session,
  VacationMode,
  WorkoutGroup,
} from './src/types';
import { COLORS, styles } from './src/styles';
import {
  AnimatedReveal,
  BackgroundDecor,
  BottomTabBar,
  BrandGallery,
  BrandMark,
  MetricTile,
  Pill,
  ProgressCard,
  SectionTitle,
  SmallStat,
} from './src/components/primitives';
import {
  HistoryModal,
  HowItWorksModal,
  IntroLandingPage,
  LogSessionSheet,
  SetupSheet,
  WorkoutGroupManager,
} from './src/components/screens';
import {
  CM_PER_IN,
  EMPTY_APP_DATA,
  KG_PER_LB,
  REMINDER_PROMPT_KEY,
} from './src/config/app';
import {
  AppTab,
  ProfileDraft,
  createDraft,
  ensureWorkoutGroups,
  hourLabel,
  progressRatio,
  zeroCounts,
} from './src/lib/profileDraft';
import {
  clearExpiredVacationPause,
  clampVacationDays,
  isVacationPaused,
  vacationStatusLabel,
  vacationUntilFromDays,
} from './src/lib/vacationMode';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});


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
  const vacationPaused = profile ? isVacationPaused(profile) : false;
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
    if (!activeProfile || isVacationPaused(activeProfile) || isPromptingReminderRef.current) {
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
          const profileForSchedule: Profile = clearExpiredVacationPause({
            ...appData.profile,
            permissionStatus,
          });

          if (
            permissionStatus !== appData.profile.permissionStatus ||
            profileForSchedule.vacationMode !== appData.profile.vacationMode ||
            profileForSchedule.vacationUntil !== appData.profile.vacationUntil
          ) {
            const nextData: AppData = {
              ...appData,
              profile: profileForSchedule,
            };
            setAppData(nextData);
            setProfileDraft(createDraft(profileForSchedule));
            await saveAppData(nextData);
          }

          if (permissionStatus === 'granted') {
            const sync = await syncReminderSchedule(profileForSchedule);
            if (isVacationPaused(profileForSchedule)) {
              setStatusMessage(vacationStatusLabel(profileForSchedule));
            } else if (sync.scheduledCount === 0) {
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
        const nextProfile = clearExpiredVacationPause({
          ...stored.profile,
          permissionStatus,
        });

        if (permissionStatus === 'granted') {
          const sync = await syncReminderSchedule(nextProfile);
          if (isVacationPaused(nextProfile)) {
            setStatusMessage(vacationStatusLabel(nextProfile));
          } else if (sync.scheduledCount === 0) {
            setStatusMessage('Notifications are enabled, but no reminders are currently scheduled.');
          }
        }

        if (
          permissionStatus !== stored.profile.permissionStatus ||
          nextProfile.vacationMode !== stored.profile.vacationMode ||
          nextProfile.vacationUntil !== stored.profile.vacationUntil
        ) {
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
        isVacationPaused(nextProfile)
          ? vacationStatusLabel(nextProfile)
          : `Notifications enabled. Scheduled ${sync.scheduledCount} reminders over ${sync.horizonDays} days.`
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

  function updateVacationMode(mode: VacationMode) {
    setProfileDraft((current) => {
      if (mode === 'off') {
        return {
          ...current,
          vacationMode: 'off',
          vacationUntil: null,
        };
      }

      if (mode === 'indefinite') {
        return {
          ...current,
          vacationMode: 'indefinite',
          vacationUntil: null,
        };
      }

      const days = clampVacationDays(Number(current.vacationDays));
      return {
        ...current,
        vacationMode: 'until',
        vacationDays: String(days),
        vacationUntil: vacationUntilFromDays(days),
      };
    });
  }

  function updateVacationDays(days: string) {
    const numericText = days.replace(/[^0-9]/g, '').slice(0, 3);
    const dayCount = clampVacationDays(Number(numericText || '1'));

    setProfileDraft((current) => ({
      ...current,
      vacationMode: 'until',
      vacationDays: numericText,
      vacationUntil: vacationUntilFromDays(dayCount),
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
    const vacationDays = clampVacationDays(Number(profileDraft.vacationDays || '1'));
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

    if (
      !isReminderWindowLongEnough(
        profileDraft.reminderCount,
        reminderStartHour,
        reminderEndHour
      )
    ) {
      if (!silent) {
        Alert.alert(
          'Reminder window is too short',
          `${profileDraft.reminderCount} daily reminders need at least ${Math.ceil(
            (profileDraft.reminderCount * 45) / 60
          )} hours between wake and sleep.`
        );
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
      vacationMode: profileDraft.vacationMode,
      vacationUntil:
        profileDraft.vacationMode === 'until'
          ? profileDraft.vacationUntil ?? vacationUntilFromDays(vacationDays)
          : null,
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
          isVacationPaused(nextProfile)
            ? vacationStatusLabel(nextProfile)
            : `Locked in ${sync.scheduledCount} reminders across the next ${sync.horizonDays} days.`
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
      profile.vacationMode === nextProfile.vacationMode &&
      profile.vacationUntil === nextProfile.vacationUntil &&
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
      setStatusMessage(isVacationPaused(nextProfile) ? vacationStatusLabel(nextProfile) : 'Settings saved.');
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
            onVacationModeChange={updateVacationMode}
            onVacationDaysChange={updateVacationDays}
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
    vacationPaused
      ? 'Paused by vacation mode'
      : profile.permissionStatus === 'granted'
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
          {vacationPaused ? (
            <View style={styles.warningCard}>
              <Text style={styles.warningTitle}>Vacation mode is on</Text>
              <Text style={styles.warningCopy}>{vacationStatusLabel(profile)}</Text>
              <Pressable style={styles.warningButton} onPress={() => changeTab('settings')}>
                <Text style={styles.warningButtonText}>Open Settings</Text>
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
              <Pill
                label={vacationPaused ? 'Updates paused' : `${profile.reminderCount} reminders/day`}
                accent
              />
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
                <View key={row.workout.key} style={[styles.card, styles.trendCard]}>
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
                  <View style={styles.trendSummary}>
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
          onVacationModeChange={updateVacationMode}
          onVacationDaysChange={updateVacationDays}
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
