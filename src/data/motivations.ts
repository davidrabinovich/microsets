const MILD_LINES = [
  'Hey [username], two focused minutes now will make today feel better.',
  '[username], quick reset: one short set, then continue your day.',
  'Consistency beats intensity, [username]. Log a small win right now.',
  'Hey [username], take a short movement break and protect your streak.',
  'A few reps now is enough to keep momentum alive, [username].',
  '[username], tiny session, real progress. Start now.',
  'You only need one set to stay on track today, [username].',
  'Short effort, big payoff. Knock out a quick round, [username].',
  
  'Even a small workout right now will lift your mood, [username].',
  'Hey [username], one gentle session keeps the habit alive.',
  'A little movement goes a long way today, [username].',
  '[username], you’ve got this — just start with something short.',
  'Protect your progress with a quick exercise break, [username].',
  'Small steps still count. Log one now, [username].',
  'Feel better in minutes, [username]. Start your workout.',
  'Keep it simple and keep the streak going, [username].',
  'Today feels better after even a short session, [username].',
  'Hey [username], you’re building something real. Add a quick win.',
  'One easy set is all it takes to stay consistent, [username].',
  '[username], gentle reminder: movement now = better day.',
  'Stay kind to your future self with a short workout, [username].',
  'Momentum loves tiny actions. Go for it, [username].'
];

const MEDIUM_LINES = [
  'Time to move, [username]. Log a quick session before this reminder fades.',
  'Hey [username], your future self will thank you for a fast set right now.',
  'No perfect moment needed, [username]. Start with one round.',
  '[username], open the app, do the reps, log the win.',
  'Keep the habit sharp: quick session, then back to work, [username].',
  'You are one short workout away from a better day, [username].',
  'Take action now, [username]. Momentum starts with one set.',
  'A clean check-in now keeps your streak honest, [username].',
  
  'Don’t overthink it, [username] — just start the workout.',
  'Hey [username], a solid session right now changes how the rest of the day feels.',
  'You know you’ll feel good after. Go do it, [username].',
  'Quick exercise break = instant progress, [username].',
  '[username], stop waiting for motivation. Start the set.',
  'One workout now keeps your goals alive, [username].',
  'You’re closer than you think, [username]. Log this session.',
  'Turn this reminder into a win. Start moving, [username].',
  'Future you is already smiling at this workout, [username].',
  'Keep the chain going, [username] — do the reps.',
  'Hey [username], a short burst of exercise is exactly what you need.',
  'No excuses today. Get the session done, [username].',
  'Build that discipline muscle with one good set, [username].',
  'You’ve done it before, [username]. Do it again right now.'
];

const SAVAGE_LINES = [
  'No excuses, [username]. Get the reps done and log it.',
  'Hey [username], this is your cue. Start now and finish strong.',
  'Move now, [username]. Discipline over delay.',
  'Stop negotiating, [username]. One hard set, right now.',
  '[username], action beats planning. Start the session.',
  'You said you would train today. Do it now, [username].',
  'Earn the streak, [username]. Get after this set.',
  
  'Move your ass, [username]. Stop scrolling and workout.',
  'Hey [username], lazy days make soft people. Get the session done.',
  'Wanna move well when you’re old? Work off those folds, [username].',
  'Your excuses are getting fat too, [username]. Log the workout.',
  'Stop being soft, [username]. One brutal set right now.',
  '[username], the couch is winning. Go crush a session and fight back.',
  'You’re not tired, you’re lazy. Prove me wrong, [username].',
  'Discipline or regret, [username]. Choose fast.',
  'Get up and sweat or stay average, [username]. Your call.',
  'Nobody respects a quitter, [username]. Start the workout.',
  'Hey [username], your future self is judging you hard right now. Move.',
  'Don’t be the version of you that skips again, [username].',
  '[username], weakness is comfortable. Get uncomfortable and workout.',
  'Stop lying to yourself, [username]. Do the reps.',
  'This reminder hurts more than the workout will, [username]. Go.',
  'You’re better than this delay, [username]. Destroy the set.',
  'Fat folds and broken promises? Not today, [username]. Workout now.',
  'Be savage with yourself, [username]. Start the session.',
  'The only thing getting trained right now is your excuses, [username]. Stop it.',
  'Real ones train, [username]. Which one are you today?',
  'Get off your ass and earn the right to feel good later, [username].',
  'Hey [username], comfort is the enemy. Attack this workout.'
];

const ALL_LINES = [...MILD_LINES, ...MEDIUM_LINES, ...SAVAGE_LINES];

function capitalizeFirst(value: string) {
  return value.length > 0 ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function personalizeMotivation(message: string, username?: string) {
  const displayName = username?.trim() ?? '';

  if (displayName.length > 0) {
    return message.replace(/\[username\]|\[usernam\]/gi, displayName);
  }

  return capitalizeFirst(
    message
      .replace(/\bHey\s+\[username\],?\s*/gi, '')
      .replace(/\bHey\s+\[usernam\],?\s*/gi, '')
      .replace(/,\s*\[username\]/gi, '')
      .replace(/,\s*\[usernam\]/gi, '')
      .replace(/\[username\],?\s*/gi, '')
      .replace(/\[usernam\],?\s*/gi, '')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

export function pickMotivation(previous?: string, username?: string) {
  if (ALL_LINES.length === 1) {
    return personalizeMotivation(ALL_LINES[0], username);
  }

  let next = previous ?? '';
  let attempts = 0;

  while (next === previous && attempts < 20) {
    const rawMessage = ALL_LINES[Math.floor(Math.random() * ALL_LINES.length)];
    next = personalizeMotivation(rawMessage, username);
    attempts += 1;
  }

  return next;
}
