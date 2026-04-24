import { DashboardStats, ExerciseCounts, Profile, Session, WeightEntry } from '../types';
import { ALL_WORKOUTS_TABLE } from './workouts';
import {
  addDays,
  dateFromKey,
  enumerateDays,
  enumerateMonths,
  enumerateWeeks,
  enumerateYears,
  keyForMonth,
  keyForWeek,
  keyForYear,
  todayKey,
} from './date';

export function totalReps(counts: ExerciseCounts) {
  return Object.values(counts).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
}

export function totalCalories(sessions: Session[]) {
  return sessions.reduce((sum, session) => sum + session.calories, 0);
}

export function currentWeightKg(profile: Profile | null, weights: WeightEntry[]) {
  if (weights.length > 0) {
    return weights[0].weightKg;
  }

  return profile?.startingWeightKg ?? 0;
}

export function calculateCalories({
  counts,
  weightKg,
  heightCm,
}: {
  counts: ExerciseCounts;
  weightKg: number;
  heightCm?: number;
}) {
  const safeWeightKg = Math.max(35, Math.min(250, weightKg || 75));
  const safeHeightCm = Math.max(120, Math.min(230, heightCm || 178));
  const heightRatio = safeHeightCm / 178;
  const caloriesPerMinuteAtMet = (met: number) => (met * 3.5 * safeWeightKg) / 200;
  const workoutMap = new Map(ALL_WORKOUTS_TABLE.map((workout) => [workout.key, workout]));
  let calories = 0;

  for (const [key, rawCount] of Object.entries(counts)) {
    const count = Math.max(0, Number(rawCount) || 0);
    if (count === 0) {
      continue;
    }

    const workout = workoutMap.get(key);
    const met = workout?.met ?? 6;
    const secondsPerRep = workout?.secondsPerRep ?? 2;
    const heightSensitivity = workout?.heightSensitivity ?? 0.5;
    const heightAdjustedSecondsPerRep =
      secondsPerRep * Math.max(0.9, Math.min(1.12, 1 + (heightRatio - 1) * heightSensitivity));
    calories += (count * heightAdjustedSecondsPerRep * caloriesPerMinuteAtMet(met)) / 60;
  }

  return Math.max(0, calories);
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function buildComparison(
  label: string,
  values: number[],
  currentIndex: number
) {
  const current = values[currentIndex] ?? 0;
  const average =
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  const previous = currentIndex > 0 ? values[currentIndex - 1] : null;
  const delta = average === 0 ? (current > 0 ? 100 : 0) : ((current - average) / average) * 100;

  return {
    label,
    current,
    average,
    previous,
    delta,
  };
}

function mapTotals(
  sessions: Session[],
  keyBuilder: (date: Date) => string
) {
  const totals = new Map<string, number>();

  for (const session of sessions) {
    const key = keyBuilder(new Date(session.timestamp));
    totals.set(key, (totals.get(key) ?? 0) + totalReps(session.counts));
  }

  return totals;
}

function mapExerciseTotals(
  sessions: Session[],
  keyBuilder: (date: Date) => string
) {
  const totals = new Map<string, Record<string, number>>();

  for (const session of sessions) {
    const bucketKey = keyBuilder(new Date(session.timestamp));
    const bucket = totals.get(bucketKey) ?? {};

    for (const [exerciseKey, rawCount] of Object.entries(session.counts)) {
      const count = Math.max(0, Number(rawCount) || 0);
      if (count === 0) {
        continue;
      }

      bucket[exerciseKey] = (bucket[exerciseKey] ?? 0) + count;
    }

    totals.set(bucketKey, bucket);
  }

  return totals;
}

function mapCalories(
  sessions: Session[],
  keyBuilder: (date: Date) => string
) {
  const totals = new Map<string, number>();

  for (const session of sessions) {
    const key = keyBuilder(new Date(session.timestamp));
    totals.set(key, (totals.get(key) ?? 0) + session.calories);
  }

  return totals;
}

function buildComparisons(sessions: Session[], now: Date) {
  if (sessions.length === 0) {
    return {
      comparisons: [
        { label: 'Today', current: 0, average: 0, previous: null, delta: 0 },
        { label: 'This week', current: 0, average: 0, previous: null, delta: 0 },
        { label: 'This month', current: 0, average: 0, previous: null, delta: 0 },
        { label: 'This year', current: 0, average: 0, previous: null, delta: 0 },
      ],
      todayReps: 0,
      todayCalories: 0,
      currentWeekTotal: 0,
      weekCalories: 0,
      dailyAverageReps: 0,
      dailyAverageCalories: 0,
      weeklyAverageReps: 0,
      weeklyAverageCalories: 0,
      rollingWeeklyAverage: 0,
      totalByExercise: {},
      todayByExercise: {},
      weekByExercise: {},
      dailyAverageByExercise: {},
      weeklyAverageByExercise: {},
    };
  }

  const sessionDates = sessions.map((session) => new Date(session.timestamp));
  const firstDate = new Date(Math.min(...sessionDates.map((date) => date.getTime())));

  const dailyKeys = enumerateDays(firstDate, now);
  const weeklyKeys = enumerateWeeks(firstDate, now);
  const monthlyKeys = enumerateMonths(firstDate, now);
  const yearlyKeys = enumerateYears(firstDate, now);

  const dayTotals = mapTotals(sessions, (date) => todayKey(date));
  const weekTotals = mapTotals(sessions, (date) => keyForWeek(date));
  const monthTotals = mapTotals(sessions, (date) => keyForMonth(date));
  const yearTotals = mapTotals(sessions, (date) => keyForYear(date));
  const dayCaloriesTotals = mapCalories(sessions, (date) => todayKey(date));
  const weekCaloriesTotals = mapCalories(sessions, (date) => keyForWeek(date));
  const dayExerciseTotals = mapExerciseTotals(sessions, (date) => todayKey(date));
  const weekExerciseTotals = mapExerciseTotals(sessions, (date) => keyForWeek(date));

  const dailySeries = dailyKeys.map((key) => dayTotals.get(key) ?? 0);
  const weeklySeries = weeklyKeys.map((key) => weekTotals.get(key) ?? 0);
  const monthlySeries = monthlyKeys.map((key) => monthTotals.get(key) ?? 0);
  const yearlySeries = yearlyKeys.map((key) => yearTotals.get(key) ?? 0);
  const dailyCaloriesSeries = dailyKeys.map((key) => dayCaloriesTotals.get(key) ?? 0);
  const weeklyCaloriesSeries = weeklyKeys.map((key) => weekCaloriesTotals.get(key) ?? 0);

  const currentWeekTotal = weeklySeries[weeklySeries.length - 1] ?? 0;
  const weekCalories = weeklyCaloriesSeries[weeklyCaloriesSeries.length - 1] ?? 0;
  const todayReps = dailySeries[dailySeries.length - 1] ?? 0;
  const todayCalories = dailyCaloriesSeries[dailyCaloriesSeries.length - 1] ?? 0;
  const rollingSource = weeklySeries.slice(Math.max(0, weeklySeries.length - 27), -1);
  const rollingWeeklyAverage =
    rollingSource.length === 0
      ? currentWeekTotal
      : rollingSource.reduce((sum, value) => sum + value, 0) / rollingSource.length;

  const currentDayKey = dailyKeys[dailyKeys.length - 1] ?? '';
  const currentWeekKey = weeklyKeys[weeklyKeys.length - 1] ?? '';
  const totalByExercise: Record<string, number> = {};
  const todayByExercise = dayExerciseTotals.get(currentDayKey) ?? {};
  const weekByExercise = weekExerciseTotals.get(currentWeekKey) ?? {};
  const dailyAverageByExercise: Record<string, number> = {};
  const weeklyAverageByExercise: Record<string, number> = {};
  const exerciseKeys = Array.from(
    new Set([
      ...ALL_WORKOUTS_TABLE.map((workout) => workout.key),
      ...sessions.flatMap((session) => Object.keys(session.counts)),
    ])
  );

  for (const session of sessions) {
    for (const [exerciseKey, rawCount] of Object.entries(session.counts)) {
      const count = Math.max(0, Number(rawCount) || 0);
      if (count === 0) {
        continue;
      }

      totalByExercise[exerciseKey] = (totalByExercise[exerciseKey] ?? 0) + count;
    }
  }

  for (const exerciseKey of exerciseKeys) {
    const dailySeries = dailyKeys.map((key) => dayExerciseTotals.get(key)?.[exerciseKey] ?? 0);
    const weeklySeries = weeklyKeys.map((key) => weekExerciseTotals.get(key)?.[exerciseKey] ?? 0);
    dailyAverageByExercise[exerciseKey] = average(dailySeries);
    weeklyAverageByExercise[exerciseKey] = average(weeklySeries);
  }

  return {
    comparisons: [
      buildComparison('Today', dailySeries, dailySeries.length - 1),
      buildComparison('This week', weeklySeries, weeklySeries.length - 1),
      buildComparison('This month', monthlySeries, monthlySeries.length - 1),
      buildComparison('This year', yearlySeries, yearlySeries.length - 1),
    ],
    currentWeekTotal,
    weekCalories,
    todayReps,
    todayCalories,
    dailyAverageReps: average(dailySeries),
    dailyAverageCalories: average(dailyCaloriesSeries),
    weeklyAverageReps: average(weeklySeries),
    weeklyAverageCalories: average(weeklyCaloriesSeries),
    rollingWeeklyAverage,
    totalByExercise,
    todayByExercise,
    weekByExercise,
    dailyAverageByExercise,
    weeklyAverageByExercise,
  };
}

function streaks(sessions: Session[], now: Date) {
  if (sessions.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
    };
  }

  const uniqueDayKeys = Array.from(
    new Set(sessions.map((session) => todayKey(new Date(session.timestamp))))
  ).sort();

  let longestStreak = 0;
  let streakRun = 0;
  let previousDate: Date | null = null;

  for (const key of uniqueDayKeys) {
    const currentDate = dateFromKey(key);

    if (!previousDate) {
      streakRun = 1;
    } else {
      const expectedNext = addDays(previousDate, 1);
      streakRun = todayKey(expectedNext) === key ? streakRun + 1 : 1;
    }

    longestStreak = Math.max(longestStreak, streakRun);
    previousDate = currentDate;
  }

  const seenDays = new Set(uniqueDayKeys);
  const today = todayKey(now);
  const yesterday = todayKey(addDays(now, -1));
  let cursor = seenDays.has(today)
    ? today
    : seenDays.has(yesterday)
      ? yesterday
      : '';
  let currentStreak = 0;

  while (cursor && seenDays.has(cursor)) {
    currentStreak += 1;
    cursor = todayKey(addDays(dateFromKey(cursor), -1));
  }

  return {
    currentStreak,
    longestStreak,
  };
}

export function getMilestoneMessage(currentStreak: number, longestStreak: number) {
  if ([7, 14, 30, 50, 100].includes(currentStreak)) {
    return `Streak hit: ${currentStreak} days. Your lazy era is getting nervous.`;
  }

  if (currentStreak > 1 && currentStreak === longestStreak) {
    return `New personal best: ${currentStreak} straight days. Keep bullying the couch.`;
  }

  return null;
}

export function buildDashboardStats(sessions: Session[], now = new Date()): DashboardStats {
  const comparisonSummary = buildComparisons(sessions, now);
  const streakSummary = streaks(sessions, now);

  return {
    totalReps: sessions.reduce((sum, session) => sum + totalReps(session.counts), 0),
    totalCalories: totalCalories(sessions),
    todayReps: comparisonSummary.todayReps,
    todayCalories: comparisonSummary.todayCalories,
    currentStreak: streakSummary.currentStreak,
    longestStreak: streakSummary.longestStreak,
    currentWeekTotal: comparisonSummary.currentWeekTotal,
    weekCalories: comparisonSummary.weekCalories,
    dailyAverageReps: comparisonSummary.dailyAverageReps,
    dailyAverageCalories: comparisonSummary.dailyAverageCalories,
    weeklyAverageReps: comparisonSummary.weeklyAverageReps,
    weeklyAverageCalories: comparisonSummary.weeklyAverageCalories,
    rollingWeeklyAverage: comparisonSummary.rollingWeeklyAverage,
    totalByExercise: comparisonSummary.totalByExercise,
    todayByExercise: comparisonSummary.todayByExercise,
    weekByExercise: comparisonSummary.weekByExercise,
    dailyAverageByExercise: comparisonSummary.dailyAverageByExercise,
    weeklyAverageByExercise: comparisonSummary.weeklyAverageByExercise,
    comparisons: comparisonSummary.comparisons,
  };
}
