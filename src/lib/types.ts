/** Row shapes. Field names match the database columns. */

export type Theme = "system" | "light" | "dark";

export interface Settings {
  name: string;
  journeyStart: string; // YYYY-MM-DD
  timezone: string;
  theme: Theme;
  officeStart: string;
  officeEnd: string;
  officeDays: number[]; // 1 = Monday ... 7 = Sunday
  waterGoalMl: number;
  stepGoal: number;
  sleepGoalHours: number;
  proteinGoalG: number;
  showCalories: boolean;
  startWeightKg: number | null;
  goalWeightKg: number | null;
  startWaistCm: number | null;
  heightCm: number | null;
  blurPhotos: boolean;
}

export interface Profile {
  user_id?: string;
  settings: Settings;
}

export type Category =
  | "wake"
  | "meal"
  | "water"
  | "gym"
  | "cardio"
  | "walk"
  | "sleep"
  | "custom";

export interface Reminder {
  id: string;
  key: string | null;
  title: string;
  message: string;
  category: Category;
  time: string; // HH:MM
  days: number[];
  enabled: boolean;
  interval_min: number | null; // repeat every N minutes until end_time
  end_time: string | null;
}

export interface ReminderLog {
  id: string;
  reminder_id: string;
  date: string;
  slot: string;
  status: "done" | "snoozed" | "skipped";
  snoozed_until: string | null;
}

export interface Exercise {
  id: string;
  ref: string | null; // key into the exercise library (illustration)
  name: string;
  group: string;
  sets: number;
  reps: string;
  rest_sec: number;
  instructions: string;
  image_url: string | null;
}

export type DayKind = "strength" | "recovery" | "rest";

export interface WorkoutDay {
  id: string;
  weekday: number;
  name: string;
  kind: DayKind;
  exercises: Exercise[];
  cardio_min: number;
  cardio_note: string;
}

export interface Entry {
  exercise_id: string;
  name: string;
  sets: number;
  reps: string;
  done: boolean;
  weight_kg: number | null;
  notes: string;
}

export interface WorkoutSession {
  id: string;
  date: string;
  weekday: number;
  name: string;
  started_at: string | null;
  finished_at: string | null;
  duration_sec: number;
  entries: Entry[];
  cardio_done: boolean;
  cardio_min: number;
  completed: boolean;
  notes: string;
}

export interface FoodItem {
  name: string;
  portion: string;
  protein_g: number;
  kcal: number;
}

export interface MealOption {
  name: string;
  items: FoodItem[];
}

export interface Meal {
  id: string;
  slot: string; // matches the reminder key for default meals
  name: string;
  items: FoodItem[];
  alternatives: MealOption[];
  sort: number;
}

export interface MealLog {
  id: string;
  meal_id: string;
  date: string;
  completed: boolean;
  items: FoodItem[];
  notes: string;
  protein_g: number;
  kcal: number;
}

export interface WaterLog {
  id: string;
  date: string;
  amount_ml: number;
  logged_at: string;
}

export interface DailyLog {
  id: string;
  date: string;
  steps: number | null;
  sleep_hours: number | null;
  workout_done: boolean;
  cardio_done: boolean;
  protein_focus: boolean;
}

export interface Measurement {
  id: string;
  date: string;
  weight_kg: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  hips_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  notes: string;
}

export interface ProgressPhoto {
  id: string;
  date: string;
  pose: "front" | "side" | "back";
  path: string;
  notes: string;
}

export interface Tables {
  profiles: Profile;
  reminders: Reminder;
  reminder_logs: ReminderLog;
  workout_days: WorkoutDay;
  workout_sessions: WorkoutSession;
  meals: Meal;
  meal_logs: MealLog;
  water_logs: WaterLog;
  daily_logs: DailyLog;
  measurements: Measurement;
  progress_photos: ProgressPhoto;
}

export type TableName = keyof Tables;

export type Data = { [K in TableName]: Tables[K][] };
