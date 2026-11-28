/** The starting plan, copied into the user's account on first launch and editable afterwards. */
import { LIBRARY } from "./exercises";
import type {
  Category,
  DayKind,
  Exercise,
  FoodItem,
  Meal,
  Reminder,
  Settings,
  WorkoutDay,
} from "./types";
import { uid } from "./uid";

export function defaultSettings(today: string, timezone: string): Settings {
  return {
    name: "",
    journeyStart: today,
    timezone,
    theme: "system",
    officeStart: "09:30",
    officeEnd: "19:00",
    officeDays: [1, 2, 3, 4, 5],
    waterGoalMl: 2500,
    stepGoal: 8000,
    sleepGoalHours: 7.5,
    proteinGoalG: 75,
    showCalories: false,
    startWeightKg: null,
    goalWeightKg: null,
    startWaistCm: null,
    heightCm: null,
    blurPhotos: true,
  };
}

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

export function defaultReminders(): Reminder[] {
  const r = (
    key: string,
    time: string,
    category: Category,
    title: string,
    message: string,
  ): Reminder => ({
    id: uid(),
    key,
    time,
    category,
    title,
    message,
    days: [...ALL_DAYS],
    enabled: true,
    interval_min: null,
    end_time: null,
  });
  return [
    r("wake", "07:00", "wake", "Wake up", "Good morning. Start with a glass of water."),
    r("breakfast", "07:30", "meal", "Breakfast", "Time for breakfast: muesli and milk."),
    r("water_am", "10:30", "water", "Water break", "Drink water."),
    r("midmorning", "11:00", "meal", "Mid-morning snack", "Fruit or roasted chana."),
    r("lunch", "13:30", "meal", "Lunch", "Time for lunch: roti, dal, vegetables and curd."),
    r("water_pm", "15:30", "water", "Water break", "Drink water."),
    r("preworkout", "17:30", "meal", "Pre-workout snack", "Eat now and prepare for your gym session."),
    r("gym", "20:15", "gym", "Gym", "Time for your gym session."),
    r("cardio", "21:00", "cardio", "Cardio", "15-20 minutes of cardio."),
    r("dinner", "21:35", "meal", "Dinner", "Time for dinner."),
    r("winddown", "22:30", "sleep", "Sleep preparation", "Time to prepare for sleep. Screens down."),
    r("sleep", "23:00", "sleep", "Sleep", "Lights out. Recovery happens now."),
    {
      ...r("water_interval", "09:00", "water", "Hydration check", "A few sips of water."),
      enabled: false,
      interval_min: 120,
      end_time: "19:00",
    },
  ];
}

function exercise(ref: string, sets: number, reps: string, rest_sec = 75): Exercise {
  const info = LIBRARY[ref];
  return {
    id: uid(),
    ref,
    name: info.name,
    group: info.group,
    sets,
    reps,
    rest_sec,
    instructions: info.instructions,
    image_url: null,
  };
}

export function defaultWorkoutDays(): WorkoutDay[] {
  const day = (
    weekday: number,
    name: string,
    kind: DayKind,
    exercises: Exercise[],
    cardio_min = 0,
    cardio_note = "",
  ): WorkoutDay => ({ id: uid(), weekday, name, kind, exercises, cardio_min, cardio_note });
  const treadmill = "Treadmill, 15-20 minutes.";
  const anyCardio = "Cardio of your choice, 15-20 minutes.";
  return [
    day(1, "Chest + Triceps", "strength", [
      exercise("db_bench", 3, "10", 90),
      exercise("incline_db", 3, "10", 90),
      exercise("chest_fly", 3, "12"),
      exercise("pushdown", 3, "12", 60),
      exercise("oh_ext", 2, "12", 60),
    ], 20, treadmill),
    day(2, "Back + Biceps", "strength", [
      exercise("lat_pulldown", 3, "10-12"),
      exercise("cable_row", 3, "10-12"),
      exercise("cs_row", 3, "10"),
      exercise("sa_pulldown", 2, "12", 60),
      exercise("db_curl", 3, "12", 60),
      exercise("hammer_curl", 2, "12", 60),
    ], 20, treadmill),
    day(3, "Legs + Abs", "strength", [
      exercise("leg_press", 3, "12", 90),
      exercise("goblet_squat", 3, "10", 90),
      exercise("leg_curl", 3, "12"),
      exercise("leg_ext", 2, "12"),
      exercise("calf_raise", 2, "15", 45),
      exercise("plank", 3, "20-40 sec", 45),
      exercise("crunch", 2, "15", 45),
      exercise("leg_raise", 2, "10", 45),
    ], 20, anyCardio),
    day(4, "Recovery", "recovery", [
      exercise("walk", 1, "20-30 min", 0),
      exercise("mobility", 1, "10 min", 0),
      exercise("stretching", 1, "10 min", 0),
    ]),
    day(5, "Shoulders + Abs", "strength", [
      exercise("shoulder_press", 3, "10", 90),
      exercise("lateral_raise", 3, "12", 60),
      exercise("rear_delt", 3, "12", 60),
      exercise("face_pull", 2, "12", 60),
      exercise("plank", 3, "20-40 sec", 45),
      exercise("bicycle", 2, "12 each side", 45),
    ], 20, anyCardio),
    day(6, "Full Body", "strength", [
      exercise("goblet_squat", 3, "10", 90),
      exercise("db_bench", 2, "10", 90),
      exercise("lat_pulldown", 3, "12"),
      exercise("shoulder_press", 2, "10"),
      exercise("leg_curl", 2, "12"),
      exercise("db_curl", 2, "12", 60),
      exercise("pushdown", 2, "12", 60),
      exercise("plank", 2, "20-40 sec", 45),
    ], 15, "Easy treadmill or cycle, 10-15 minutes."),
    day(7, "Rest", "rest", [exercise("walk", 1, "Optional", 0)]),
  ];
}

// Protein and calorie values are rough household-portion estimates.
const f = (name: string, portion: string, protein_g: number, kcal: number): FoodItem => ({
  name,
  portion,
  protein_g,
  kcal,
});

export function defaultMeals(): Meal[] {
  const meals: Omit<Meal, "id" | "sort">[] = [
    {
      slot: "breakfast",
      name: "Breakfast",
      items: [f("Muesli", "40-50 g", 5, 170), f("Milk", "200-250 ml", 7.5, 140), f("Fruit (optional)", "1 small", 0.5, 60)],
      alternatives: [
        { name: "Vegetable oats + curd", items: [f("Oats with vegetables", "50 g dry", 7, 210), f("Curd", "150 g", 5, 90)] },
        { name: "Moong dal chilla", items: [f("Moong dal chilla", "2", 12, 220), f("Curd", "100 g", 3.5, 60)] },
        { name: "Poha with peanuts + milk", items: [f("Poha with peanuts", "1 plate", 7, 280), f("Milk", "200 ml", 6.5, 120)] },
      ],
    },
    {
      slot: "midmorning",
      name: "Mid-morning",
      items: [f("Seasonal fruit", "1", 1, 80), f("Roasted chana", "25 g", 5, 90), f("Buttermilk", "200 ml", 3, 40)],
      alternatives: [
        { name: "Fruit + buttermilk", items: [f("Seasonal fruit", "1", 1, 80), f("Buttermilk", "200 ml", 3, 40)] },
        { name: "Sprouts bowl", items: [f("Moong sprouts salad", "100 g", 7, 100)] },
      ],
    },
    {
      slot: "lunch",
      name: "Lunch",
      items: [f("Roti", "2", 6, 200), f("Dal", "1 katori", 9, 150), f("Vegetables", "1 katori", 3, 100), f("Curd", "150 g", 5, 90), f("Salad", "1 bowl", 1, 30)],
      alternatives: [
        { name: "Rajma rice", items: [f("Rajma", "1 katori", 9, 180), f("Rice", "1 katori cooked", 3, 200), f("Curd", "150 g", 5, 90), f("Salad", "1 bowl", 1, 30)] },
        { name: "Chole roti", items: [f("Chole", "1 katori", 9, 210), f("Roti", "2", 6, 200), f("Curd", "150 g", 5, 90), f("Salad", "1 bowl", 1, 30)] },
      ],
    },
    {
      slot: "preworkout",
      name: "Pre-workout",
      items: [f("Banana", "1", 1, 100), f("Roasted chana", "25 g", 5, 90), f("Curd", "100 g", 3.5, 60)],
      alternatives: [
        { name: "Banana + peanuts", items: [f("Banana", "1", 1, 100), f("Peanuts", "25 g", 6.5, 145)] },
        { name: "Peanut butter toast", items: [f("Whole-wheat toast", "2 slices", 7, 160), f("Peanut butter", "1 tbsp", 4, 95)] },
      ],
    },
    {
      slot: "dinner",
      name: "Dinner",
      items: [f("Paneer", "100 g", 18, 260), f("Roti", "2", 6, 200), f("Vegetables", "1 katori", 3, 100), f("Salad", "1 bowl", 1, 30)],
      alternatives: [
        { name: "Tofu stir-fry + roti", items: [f("Tofu", "150 g", 17, 180), f("Roti", "2", 6, 200), f("Vegetables", "1 katori", 3, 100)] },
        { name: "Soy chunk curry + rice", items: [f("Soy chunks", "40 g dry", 20, 140), f("Rice", "1 katori cooked", 3, 200), f("Vegetables", "1 katori", 3, 100)] },
        { name: "Dal, rice + vegetables", items: [f("Dal", "1.5 katori", 13, 220), f("Rice", "1 katori cooked", 3, 200), f("Vegetables", "1 katori", 3, 100), f("Curd", "100 g", 3.5, 60)] },
      ],
    },
  ];
  return meals.map((m, sort) => ({ ...m, id: uid(), sort }));
}
