import { ToneLevel } from '../types';

const MILD_LINES = [
  'Two focused minutes now will make today feel better.',
  'Quick reset: one short set, then continue your day.',
  'Consistency beats intensity. Log a small win right now.',
  'Take a short movement break and protect your streak.',
  'A few reps now is enough to keep momentum alive.',
  'Tiny session, real progress. Start now.',
  'You only need one set to stay on track today.',
  'Short effort, big payoff. Knock out a quick round.',
];

const MEDIUM_LINES = [
  'Time to move. Log a quick session before this reminder fades.',
  'Your future self will thank you for a fast set right now.',
  'No perfect moment needed. Start with one round.',
  'Open the app, do the reps, log the win.',
  'Keep the habit sharp: quick session, then back to work.',
  'You are one short workout away from a better day.',
  'Take action now. Momentum starts with one set.',
  'A clean check-in now keeps your streak honest.',
];

const SAVAGE_LINES = [
  'No excuses. Get the reps done and log it.',
  'This is your cue. Start now and finish strong.',
  'Move now. Discipline over delay.',
  'Stop negotiating. One hard set, right now.',
  'Push, pull, squat. Log it and move on.',
  'Action beats planning. Start the session.',
  'You said you would train today. Do it now.',
  'Earn the streak. Get after this set.',
];

export function poolForTone(tone: ToneLevel) {
  if (tone === 'mild') {
    return MILD_LINES;
  }

  if (tone === 'medium') {
    return MEDIUM_LINES;
  }

  return SAVAGE_LINES;
}

export function pickMotivation(tone: ToneLevel, previous?: string) {
  const pool = poolForTone(tone);

  if (pool.length === 1) {
    return pool[0];
  }

  let next = previous ?? '';

  while (next === previous) {
    next = pool[Math.floor(Math.random() * pool.length)];
  }

  return next;
}
