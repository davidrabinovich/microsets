import { AppData, Session } from '../types';
import { formatSessionStamp } from './date';
import { buildDashboardStats, totalReps } from './fitness';
import { ALL_WORKOUTS_TABLE, workoutLabelFor } from './workouts';

const LB_PER_KG = 2.2046226218;
const IN_PER_CM = 0.3937007874;

function sessionCsvRow(session: Session) {
  const workoutCounts = ALL_WORKOUTS_TABLE.map((workout) => session.counts[workout.key] ?? 0);

  return [
    session.id,
    session.timestamp,
    ...workoutCounts,
    totalReps(session.counts),
    session.calories.toFixed(1),
  ].join(',');
}

export function buildExportText(data: AppData) {
  const stats = buildDashboardStats(data.sessions);
  const profile = data.profile;
  const heightIn = profile ? profile.heightCm * IN_PER_CM : null;
  const weightLbs = profile ? profile.startingWeightKg * LB_PER_KG : null;
  const heightFeet = heightIn !== null ? Math.floor(heightIn / 12) : null;
  const heightInches = heightIn !== null ? Math.round(heightIn % 12) : null;

  const summaryLines = [
    'Move Your Ass export',
    `Exported: ${new Date().toISOString()}`,
    '',
    'Profile',
    `Height: ${
      heightFeet !== null && heightInches !== null ? `${heightFeet} ft ${heightInches} in` : 'n/a'
    }`,
    `Weight start (lb): ${weightLbs !== null ? weightLbs.toFixed(1) : 'n/a'}`,
    `Tone: ${profile?.tone ?? 'n/a'}`,
    `Daily reminders: ${profile?.reminderCount ?? 'n/a'} between ${profile ? `${profile.reminderStartHour}:00 and ${profile.reminderEndHour}:00` : 'n/a'}`,
    'Calories estimate: MET model using rep-based time assumptions',
    '',
    'Stats',
    `Total reps: ${stats.totalReps}`,
    `Total calories: ${stats.totalCalories.toFixed(1)}`,
    `Today: ${stats.todayReps} reps / ${stats.todayCalories.toFixed(1)} cal`,
    `This week: ${stats.currentWeekTotal} reps / ${stats.weekCalories.toFixed(1)} cal`,
    `Current streak: ${stats.currentStreak}`,
    `Best streak: ${stats.longestStreak}`,
    '',
    'Recent sessions',
    ...data.sessions.slice(0, 20).map((session) => {
      const details = Object.entries(session.counts)
        .map(([key, count]) => `${count} ${workoutLabelFor(key).toLowerCase()}`)
        .join(' | ');
      return `${formatSessionStamp(session.timestamp)} | ${details} | ${session.calories.toFixed(1)} cal`;
    }),
    '',
    'Session CSV',
    `id,timestamp,${ALL_WORKOUTS_TABLE.map((workout) => workout.key).join(',')},totalReps,calories`,
    ...data.sessions.map(sessionCsvRow),
    '',
    'Weight CSV',
    'id,date,weightLbs',
    ...data.weights.map((entry) => `${entry.id},${entry.date},${(entry.weightKg * LB_PER_KG).toFixed(1)}`),
  ];

  return summaryLines.join('\n');
}
