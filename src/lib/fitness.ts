import { DashboardStats, ExerciseCounts, Profile, Session, WeightEntry } from '../types';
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
  return counts.pushUps + counts.pullUps + counts.squats;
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
}: {
  counts: ExerciseCounts;
  weightKg: number;
}) {
  const safeWeightKg = Math.max(35, Math.min(250, weightKg || 75));
  const caloriesPerMinuteAtMet = (met: number) => (met * 3.5 * safeWeightKg) / 200;

  const pushUpsCalories = (counts.pushUps * 2 * caloriesPerMinuteAtMet(8)) / 60;
  const pullUpsCalories = (counts.pullUps * 3 * caloriesPerMinuteAtMet(8.5)) / 60;
  const squatsCalories = (counts.squats * 2 * caloriesPerMinuteAtMet(5.5)) / 60;

  return Math.max(0, pushUpsCalories + pullUpsCalories + squatsCalories);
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
    comparisons: comparisonSummary.comparisons,
  };
}
