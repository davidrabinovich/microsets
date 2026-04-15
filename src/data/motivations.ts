import { ToneLevel } from '../types';

const SAVAGE_LINES = [
  'Get off your lazy bum and hammer out some push-ups before your ass grows roots.',
  'Come on, fatty - drop and give me 20 or I will keep calling you that.',
  'Hey lazy bones, time to move that sack of potatoes you call a body. Squats now!',
  'Do not be a soft bum today. Push-ups or I am telling everyone you are still sitting.',
  'Rise and grind, you magnificent slob - pull-ups will not do themselves.',
  'Oi, fatty! Get those knees bending before dinner finds a new home on your gut.',
  'Lazy ass alert! Drop for squats or stay a couch ornament forever.',
  'What is up, bum? Time to prove you are not completely useless - push-ups, go!',
  'Do not make me call you fatty twice. Do the damn pull-ups.',
  'Hey slug, your lazy butt is getting too comfortable. Squats, now, move!',
  'Get moving, you beautiful disaster - push-ups before I lose faith in you.',
  'Lazy bum special: 30 seconds and you are done embarrassing yourself.',
  'Fatty in the house! Time to earn back the right to sit down.',
  'Come on, do not be that guy who quits before he starts. Pull-ups, go.',
  'Your ass is calling - it wants squats, not more Netflix. Get to it.',
  'Wake up, lazy sack! Push-ups or I start sending these every 5 minutes.',
  'Hey fatty, let us burn some of that takeout off those love handles.',
  'Bum mode deactivated. Time for pull-ups, soldier.',
  'Do not wimp out today, you glorious lump. Squats await.',
  'Lazy bones, this is your daily ass-kicking reminder. Push harder!',
  'Get off the couch, fatty - your future self is laughing at you.',
  'Silly bum, thinking you could skip today. Squats say otherwise.',
  'Push-up time, you magnificent slacker. Do not disappoint me.',
  'Oi lazy! Pull-ups or I am upgrading you from bum to total waste.',
  'Fatty alert: drop and give me reps before gravity wins again.',
  'Hey, do not be a softie. Squats will make you less of a joke.',
  'Your lazy ass has been warned. Push-ups, now, hero.',
  'Come on, bum - earn the right to call yourself working on it.',
  'Fatty needs motivation? Here it is: move or stay squishy.',
  'Lazy bum upgrade in progress - complete the push-ups first.',
  'Get those muscles yelling, you couch potato king. Squats!',
  'Do not be the fatty who skips leg day every day. Do them.',
  'Push-up o-clock, lazy bones. Time to stop being predictable.',
  'Hey slob, pull-ups will not build themselves while you scroll.',
  'Bum check: if you are reading this, you are not doing reps yet. Fix it.',
  'Fatty, let us turn that gut into something you can actually flex.',
  'Lazy ass, this notification is tougher than you right now. Prove me wrong.',
  'Squats or I start calling you chair-shaped. Your choice.',
  'Rise up, you beautiful mess - push-ups are waiting.',
  'Do not wuss out, bum. Pull-ups will make you feel like a badass.',
  'Hey fatty, burn some calories before they burn you.',
  'Lazy bum detected. Squats to the rescue!',
  'Push harder, you glorious lump of potential.',
  'Come on, do not let today be another I will do it tomorrow day.',
  'Pull-up time, fatty - or keep hiding under that shirt.',
  'Your ass is getting too lazy. Time to punish it with squats.',
  'Hey slacker, push-ups are the only acceptable reply to this.',
  'Bum tax due: 20 reps minimum. Pay up.',
  'Fatty transformation starting... in 3... 2... 1... go!',
  'Lazy bones, let us make your future self proud for once.',
  'Get off your lazy butt and show me what you are made of.',
  'Squat challenge accepted? Or are you still a chicken?',
  'Push-up pirate - arrr, time to plunder some reps.',
  'Hey fatty, do not make me come over there. Pull-ups now.',
  'Lazy ass lottery: today is prize is feeling less like crap. Claim it.',
  'Bum mode: off. Calisthenics mode: on.',
  'You magnificent fatty - time to earn a better nickname.',
  'Do not be boring today. Do the damn squats.',
  'Lazy bum, this is your cue to stop sucking. Push-ups!',
  'Pull-up or regret - your daily dilemma solved.',
  'Fatty, let us sweat out some of that bad decision energy.',
  'Hey lazy sack, squats are cheaper than therapy.',
  'Push yourself, you beautiful disaster.',
  'Bum tax increased: extra reps for reading this far.',
  'Come on, do not let gravity win again today.',
  'Lazy bones special delivery: do the work.',
  'Fatty upgrade loading... complete the reps to install.',
  'Your ass called - it wants to be firmer. Squats!',
  'Hey slob, pull-ups are the fastest way to shut me up.',
  'Do not be a quitter, you glorious lump.',
  'Push-up time, lazy king - defend your throne.',
  'Fatty, this is how legends are made... or not.',
  'Bum alert level: critical. Time to move.',
  'Squats will not do themselves while you are being cute.',
  'Hey, lazy bum - earn today is not a total failure badge.',
  'Pull-ups or I keep roasting you. Choose wisely.',
  'Fatty in training: reps required for graduation.',
  'Lazy ass, let us turn maybe later into done.',
  'Push harder or stay average. Your call.',
  'Come on, bum - make me proud for 30 seconds.',
  'Squat like you mean it, you magnificent potato.',
  'Hey fatty, calories do not burn themselves.',
  'Lazy bones, this notification is your personal trainer.',
  'Pull-up pirate reporting: time to board the gains ship.',
  'Do not be soft today. Reps or regret.',
  'Bum check complete: you failed. Fix it with push-ups.',
  'Fatty, let us make that mirror your friend again.',
  'Lazy ass tax: pay with squats immediately.',
  'Hey slacker, you are better than this scrolling life.',
  'Push-up motivation: do it so I stop bothering you.',
  'Come on, do not be the guy who ignores his own app.',
  'Lazy bum, future you is watching. Impress him.',
  'Fatty alert: squats are the cure.',
  'Pull-ups will not judge you - unlike your scale.',
  'Hey, glorious lump - time to lump less.',
  'Squats or I start sending voice notes of disappointment.',
  'Lazy bones, rise up and conquer the floor.',
  'Bum upgrade available: install via reps.',
  'Fatty, this is your daily not today moment.',
  'Get moving, you beautiful lazy disaster - push-ups await!',
];

const MEDIUM_BLOCKLIST = [/waste/i, /sucking/i, /damn/i];
const MILD_BLOCKLIST = [
  /fatty/i,
  /ass/i,
  /sucking/i,
  /waste/i,
  /damn/i,
  /slob/i,
  /slug/i,
  /potato/i,
  /lump/i,
  /gut/i,
  /squishy/i,
  /chair-shaped/i,
  /lazy sack/i,
];

function uniqueLines(lines: string[]) {
  return Array.from(new Set(lines));
}

function filterLines(blocklist: RegExp[]) {
  return SAVAGE_LINES.filter(
    (line) => !blocklist.some((expression) => expression.test(line))
  );
}

const MEDIUM_LINES = uniqueLines(filterLines(MEDIUM_BLOCKLIST));
const MILD_LINES = uniqueLines(filterLines(MILD_BLOCKLIST));

export function poolForTone(tone: ToneLevel) {
  if (tone === 'mild') {
    return MILD_LINES.length > 0 ? MILD_LINES : MEDIUM_LINES;
  }

  if (tone === 'medium') {
    return MEDIUM_LINES.length > 0 ? MEDIUM_LINES : SAVAGE_LINES;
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
