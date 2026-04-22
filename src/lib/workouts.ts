import { WorkoutDefinition } from '../types';

export const ALL_WORKOUTS_TABLE: WorkoutDefinition[] = [
  {
    key: 'pushUps',
    label: 'Push-ups',
    color: '#E76744',
    met: 8,
    secondsPerRep: 2,
  },
  {
    key: 'pullUps',
    label: 'Pull-ups',
    color: '#6B7C46',
    met: 8.5,
    secondsPerRep: 3,
  },
  {
    key: 'squats',
    label: 'Squats',
    color: '#DFB64B',
    met: 5.5,
    secondsPerRep: 2,
  },
];

export const DEFAULT_USER_WORKOUT_KEYS = ALL_WORKOUTS_TABLE.map((workout) => workout.key);

export function workoutLabelFor(key: string) {
  return ALL_WORKOUTS_TABLE.find((workout) => workout.key === key)?.label ?? key;
}
