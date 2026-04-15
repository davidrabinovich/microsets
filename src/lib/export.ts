import { AppData, Session } from '../types';
import { formatSessionStamp } from './date';
import { buildDashboardStats, totalReps } from './fitness';

const LB_PER_KG = 2.2046226218;
const IN_PER_CM = 0.3937007874;

function sessionCsvRow(session: Session) {
  return [
    session.id,
    session.timestamp,
    session.counts.pushUps,
    session.counts.pullUps,
    session.counts.squats,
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
    `Daily reminders: ${profile?.reminderCount ?? 'n/a'} random between 9 AM and 9 PM`,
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
      return `${formatSessionStamp(session.timestamp)} | ${session.counts.pushUps} push-ups | ${session.counts.pullUps} pull-ups | ${session.counts.squats} squats | ${session.calories.toFixed(1)} cal`;
    }),
    '',
    'Session CSV',
    'id,timestamp,pushUps,pullUps,squats,totalReps,calories',
    ...data.sessions.map(sessionCsvRow),
    '',
    'Weight CSV',
    'id,date,weightLbs',
    ...data.weights.map((entry) => `${entry.id},${entry.date},${(entry.weightKg * LB_PER_KG).toFixed(1)}`),
  ];

  return summaryLines.join('\n');
}
