import { WorkoutDefinition, WorkoutGroup } from '../types';

export const WORKOUT_CATEGORIES = [
  {
    key: 'upperPush',
    label: 'Upper Body Push',
    shortLabel: 'Push',
    description: 'Chest, shoulders, and triceps.',
  },
  {
    key: 'upperPull',
    label: 'Upper Body Pull',
    shortLabel: 'Pull',
    description: 'Back, rear shoulders, and biceps.',
  },
  {
    key: 'lowerBody',
    label: 'Lower Body',
    shortLabel: 'Lower',
    description: 'Quads, glutes, hamstrings, and calves.',
  },
  {
    key: 'glutesHips',
    label: 'Glutes & Hips',
    shortLabel: 'Hips',
    description: 'Targeted glute and hip isolation.',
  },
  {
    key: 'coreAbs',
    label: 'Core & Abs',
    shortLabel: 'Core',
    description: 'Abs, obliques, and lower back.',
  },
  {
    key: 'fullBodyCardio',
    label: 'Full-Body / Cardio',
    shortLabel: 'Cardio',
    description: 'Multi-muscle, rep-based conditioning.',
  },
] as const;

const palette = ['#E76744', '#6B7C46', '#DFB64B', '#2F7D5A', '#9A5D23', '#C95B7B'];

function workout(
  key: string,
  label: string,
  category: string,
  description: string,
  index: number,
  met = 6,
  secondsPerRep = 2
): WorkoutDefinition {
  return {
    key,
    label,
    category,
    description,
    color: palette[index % palette.length],
    met,
    secondsPerRep,
  };
}

export const ALL_WORKOUTS_TABLE: WorkoutDefinition[] = [
  workout('pushUps', 'Push-ups', 'upperPush', 'Full plank on toes or knees, lower chest to floor, then press back up.', 0, 8, 2),
  workout('wallPushUps', 'Wall push-ups', 'upperPush', 'Hands on a wall at chest height, lean in by bending elbows, then push back out.', 1, 3.8, 2),
  workout('kneePushUps', 'Knee push-ups', 'upperPush', 'From knees, lower your chest toward the floor by bending elbows, then push back up.', 2, 5, 2),
  workout('pikePushUps', 'Pike push-ups', 'upperPush', 'Hips raised in an inverted V, lower head toward the floor, then press up.', 3, 7, 2),
  workout('tricepDips', 'Tricep dips', 'upperPush', 'Hands beside hips on the floor or a sturdy chair, lower by bending elbows, then press up.', 4, 5, 2),

  workout('doorwayRows', 'Doorway rows', 'upperPull', 'Grip a doorway at chest height, lean back, pull forward by driving elbows back, then return.', 5, 6, 3),
  workout('proneYRaises', 'Prone Y-raises', 'upperPull', 'Lie face-down with arms in a Y, lift arms and chest by squeezing upper back, then lower.', 6, 3.5, 2),
  workout('proneTRaises', 'Prone T-raises', 'upperPull', 'Lie face-down with arms in a T, lift arms and chest by pinching shoulder blades, then lower.', 7, 3.5, 2),
  workout('proneIRaises', 'Prone I-raises', 'upperPull', 'Lie face-down with arms overhead, lift arms and chest, then lower.', 8, 3.5, 2),
  workout('superman', 'Superman', 'upperPull', 'Lie face-down, lift arms, chest, and legs together, squeeze your back, then lower.', 9, 4, 2),
  workout('floorAngels', 'Floor angels', 'upperPull', 'Lie face-down and sweep arms overhead and back down while squeezing upper back.', 10, 3.5, 2),
  workout('pullUps', 'Pull-ups', 'upperPull', 'Hang from a bar with overhand grip, pull until chin clears the bar, then lower with control.', 11, 8.5, 3),

  workout('squats', 'Squats', 'lowerBody', 'Feet shoulder-width, lower as if sitting back into a chair, then stand up.', 12, 5.5, 2),
  workout('sumoSquats', 'Sumo squats', 'lowerBody', 'Use a wide stance with toes turned out, squat down, then stand up.', 13, 5.5, 2),
  workout('reverseLunges', 'Reverse lunges', 'lowerBody', 'Step one foot back, lower until both knees bend about 90 degrees, then push back to start.', 14, 6, 2),
  workout('forwardLunges', 'Forward lunges', 'lowerBody', 'Step forward into a lunge, lower, then push back to start.', 15, 6, 2),
  workout('sideLunges', 'Side lunges', 'lowerBody', 'Step out to the side, bend that knee while the other leg stays straight, then push back.', 16, 5.5, 2),
  workout('gluteBridges', 'Glute bridges', 'lowerBody', 'Lie on your back with feet flat, lift hips by squeezing glutes, then lower.', 17, 4, 2),
  workout('calfRaises', 'Calf raises', 'lowerBody', 'Stand and rise onto toes, then lower heels; use both legs or one leg.', 18, 4, 1.5),
  workout('stepUps', 'Step-ups', 'lowerBody', 'Step onto a sturdy stair or low step, drive through the heel to stand, then step down.', 19, 6, 2),
  workout('sissySquats', 'Sissy squats', 'lowerBody', 'With heels elevated or on toes, lean torso back while knees travel forward, then drive up.', 20, 6, 2),
  workout('atgSplitSquats', 'ATG split squats', 'lowerBody', 'Lower deeply in a split stance until front hamstring rests near the calf, then drive up.', 21, 6.5, 3),
  workout('pistolSquats', 'Pistol squats', 'lowerBody', 'Stand on one leg, extend the other forward, squat as low as possible, then drive back up.', 22, 8, 3),

  workout('donkeyKicks', 'Donkey kicks', 'glutesHips', 'On all fours, lift one bent leg behind you toward the ceiling, then lower.', 23, 4, 2),
  workout('fireHydrants', 'Fire hydrants', 'glutesHips', 'On all fours, lift one bent leg out to the side, then lower.', 24, 4, 2),
  workout('clamshells', 'Clamshells', 'glutesHips', 'Lie on your side with knees bent, keep feet together, lift top knee, then lower.', 25, 3.5, 2),
  workout('sideLyingLegLifts', 'Side-lying leg lifts', 'glutesHips', 'Lie on your side and lift the top straight leg toward the ceiling, then lower.', 26, 3.5, 2),

  workout('crunches', 'Crunches', 'coreAbs', 'Lie on your back with knees bent, curl shoulders toward knees, then lower.', 27, 3.8, 1.5),
  workout('reverseCrunches', 'Reverse crunches', 'coreAbs', 'Lie on your back, curl knees toward chest and lift hips, then lower.', 28, 4, 1.5),
  workout('bicycleCrunches', 'Bicycle crunches', 'coreAbs', 'Alternate bringing opposite elbow to knee in a pedaling motion; both sides count as one rep.', 29, 5, 2),
  workout('russianTwists', 'Russian twists', 'coreAbs', 'Sit with knees bent, lean back slightly, and twist side to side; both directions count as one rep.', 30, 4, 2),
  workout('lyingLegRaises', 'Lying leg raises', 'coreAbs', 'Lie on your back, lift straight legs toward the ceiling, then lower without touching down.', 31, 4, 2),
  workout('flutterKicks', 'Flutter kicks', 'coreAbs', 'Lie on your back, lift legs slightly, and alternate small scissor kicks.', 32, 5, 1),
  workout('scissorKicks', 'Scissor kicks', 'coreAbs', 'Lie on your back, lift legs, and perform wider crossing scissor motions.', 33, 5, 1),
  workout('penguinCrunches', 'Penguin crunches', 'coreAbs', 'Lie on your back with knees bent and reach side to side toward your heels while crunching.', 34, 4, 1.5),
  workout('deadBugs', 'Dead bugs', 'coreAbs', 'Lie on your back, lower opposite arm and leg toward the floor without arching your back.', 35, 3.5, 2),
  workout('birdDog', 'Bird-dog', 'coreAbs', 'On all fours, extend one arm and the opposite leg, then return and switch sides.', 36, 3.5, 2),

  workout('mountainClimbers', 'Mountain climbers', 'fullBodyCardio', 'In plank, alternate driving knees toward your chest quickly; each knee drive counts.', 37, 8, 1),
  workout('jumpingJacks', 'Jumping jacks', 'fullBodyCardio', 'Jump feet out while raising arms overhead, then jump back in.', 38, 7, 1),
  workout('highKnees', 'High knees', 'fullBodyCardio', 'Run in place, driving knees toward your chest; both knees count as one rep.', 39, 8, 1),
  workout('inchworms', 'Inchworms', 'fullBodyCardio', 'Bend down, walk hands to plank, walk feet to hands, then stand up.', 40, 5, 4),
];

export const DEFAULT_USER_WORKOUT_KEYS = ['pushUps', 'squats', 'jumpingJacks'];
export const DEFAULT_WORKOUT_GROUP_ID = 'default-workout-group';

export function createDefaultWorkoutGroup(keys = DEFAULT_USER_WORKOUT_KEYS): WorkoutGroup {
  return {
    id: DEFAULT_WORKOUT_GROUP_ID,
    name: 'Daily basics',
    exerciseKeys: keys,
  };
}

export function workoutLabelFor(key: string) {
  return ALL_WORKOUTS_TABLE.find((workout) => workout.key === key)?.label ?? key;
}

export function workoutCategoryFor(key: string) {
  const workout = ALL_WORKOUTS_TABLE.find((item) => item.key === key);
  return WORKOUT_CATEGORIES.find((category) => category.key === workout?.category)?.label ?? 'Workout';
}

export function workoutCategoryLabel(categoryKey: string) {
  return WORKOUT_CATEGORIES.find((category) => category.key === categoryKey)?.label ?? categoryKey;
}

export function normalizeWorkoutKeys(keys: string[]) {
  const validKeys = new Set(ALL_WORKOUTS_TABLE.map((workout) => workout.key));
  return Array.from(new Set(keys.filter((key) => validKeys.has(key))));
}
