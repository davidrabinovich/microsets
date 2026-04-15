export type ToneLevel = 'mild' | 'medium' | 'savage';
export type ReminderCount = 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type NotificationPermission = 'undetermined' | 'granted' | 'denied';

export type ExerciseCounts = {
  pushUps: number;
  pullUps: number;
  squats: number;
};

export type Profile = {
  heightCm: number;
  startingWeightKg: number;
  tone: ToneLevel;
  reminderCount: ReminderCount;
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
  comparisons: Comparison[];
};
