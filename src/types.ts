export type ToneLevel = 'mild' | 'medium' | 'savage';
export type ReminderCount = 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type NotificationPermission = 'undetermined' | 'granted' | 'denied';
export type VacationMode = 'off' | 'until' | 'indefinite';

export type ExerciseCounts = Record<string, number>;

export type WorkoutDefinition = {
  key: string;
  label: string;
  category: string;
  description: string;
  color: string;
  met: number;
  secondsPerRep: number;
  heightSensitivity: number;
};

export type WorkoutGroup = {
  id: string;
  name: string;
  exerciseKeys: string[];
};

export type Profile = {
  username: string;
  heightCm: number;
  startingWeightKg: number;
  tone: ToneLevel;
  reminderCount: ReminderCount;
  reminderStartHour: number;
  reminderEndHour: number;
  trackedExerciseKeys: string[];
  workoutGroups: WorkoutGroup[];
  activeWorkoutGroupId: string;
  vacationMode: VacationMode;
  vacationUntil: string | null;
  permissionStatus: NotificationPermission;
  updatedAt: string;
};

export type Session = {
  id: string;
  timestamp: string;
  counts: ExerciseCounts;
  calories: number;
};

export type WeightEntry = {
  id: string;
  date: string;
  weightKg: number;
};

export type AppData = {
  profile: Profile | null;
  sessions: Session[];
  weights: WeightEntry[];
};

export type Comparison = {
  label: string;
  current: number;
  average: number;
  previous: number | null;
  delta: number;
};

export type DashboardStats = {
  totalReps: number;
  totalCalories: number;
  todayReps: number;
  todayCalories: number;
  currentStreak: number;
  longestStreak: number;
  currentWeekTotal: number;
  weekCalories: number;
  dailyAverageReps: number;
  dailyAverageCalories: number;
  weeklyAverageReps: number;
  weeklyAverageCalories: number;
  rollingWeeklyAverage: number;
  totalByExercise: Record<string, number>;
  todayByExercise: Record<string, number>;
  weekByExercise: Record<string, number>;
  dailyAverageByExercise: Record<string, number>;
  weeklyAverageByExercise: Record<string, number>;
  comparisons: Comparison[];
};
