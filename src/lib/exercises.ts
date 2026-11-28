/** Exercise library: form instructions and the pose used for the illustration. */

export type Pose =
  | "press"
  | "incline"
  | "fly"
  | "pushdown"
  | "overhead"
  | "pulldown"
  | "row"
  | "curl"
  | "legpress"
  | "squat"
  | "legcurl"
  | "legext"
  | "calf"
  | "plank"
  | "crunch"
  | "legraise"
  | "shoulderpress"
  | "lateral"
  | "reardelt"
  | "facepull"
  | "walk"
  | "stretch"
  | "generic";

export interface LibraryExercise {
  name: string;
  group: string;
  pose: Pose;
  instructions: string;
}

const ex = (name: string, group: string, pose: Pose, instructions: string): LibraryExercise => ({
  name,
  group,
  pose,
  instructions,
});

export const LIBRARY: Record<string, LibraryExercise> = {
  db_bench: ex("Dumbbell Bench Press", "Chest", "press", "Lie flat with feet planted and shoulder blades pulled back. Lower the dumbbells to chest level with elbows about 45 degrees from your body, then press up without banging them together."),
  incline_db: ex("Incline Dumbbell Press", "Chest", "incline", "Set the bench to 30 degrees. Keep your back and head on the pad, lower under control to the upper chest and press straight up."),
  chest_fly: ex("Chest Fly Machine", "Chest", "fly", "Adjust the seat so handles are at chest height. Keep a soft bend in the elbows, bring the handles together by squeezing your chest, and return slowly."),
  pushdown: ex("Cable Triceps Pushdown", "Triceps", "pushdown", "Pin your elbows to your sides. Extend until your arms are straight, pause, and let the bar rise only until your forearms pass parallel."),
  oh_ext: ex("Overhead Triceps Extension", "Triceps", "overhead", "Brace your core, keep elbows pointing forward and close to your head. Lower the weight behind your head and extend without arching your lower back."),
  lat_pulldown: ex("Lat Pulldown", "Back", "pulldown", "Grip slightly wider than shoulders. Lean back a little, pull the bar to the upper chest by driving elbows down, then control it back up. Never pull behind the neck."),
  cable_row: ex("Seated Cable Row", "Back", "row", "Sit tall with knees soft. Pull the handle to your stomach, squeeze shoulder blades together and avoid swinging your torso."),
  cs_row: ex("Chest-Supported Row", "Back", "row", "Rest your chest on the incline pad. Row the weights toward your hips and lower fully without lifting your chest off the pad."),
  sa_pulldown: ex("Straight-Arm Pulldown", "Back", "pulldown", "With nearly straight arms and a slight hip hinge, sweep the bar down to your thighs using your back, then return slowly."),
  db_curl: ex("Dumbbell Curl", "Biceps", "curl", "Elbows stay by your ribs. Curl up while turning palms to the ceiling, then lower slowly. Do not swing."),
  hammer_curl: ex("Hammer Curl", "Biceps", "curl", "Palms face each other throughout. Curl without moving your upper arms and lower under control."),
  leg_press: ex("Leg Press", "Legs", "legpress", "Feet shoulder-width on the platform. Lower until knees are near 90 degrees with your lower back on the pad. Press without locking your knees hard."),
  goblet_squat: ex("Goblet Squat", "Legs", "squat", "Hold one dumbbell at your chest. Sit down between your hips, knees tracking over toes, chest up, then drive through your whole foot."),
  leg_curl: ex("Seated Leg Curl", "Legs", "legcurl", "Align knees with the machine pivot. Curl your heels under you, pause, and return slowly."),
  leg_ext: ex("Leg Extension", "Legs", "legext", "Align knees with the pivot. Straighten smoothly, squeeze your thighs briefly and lower with control. Use a moderate weight."),
  calf_raise: ex("Calf Raises", "Legs", "calf", "Rise as high as possible onto the balls of your feet, pause, then lower heels fully for a stretch."),
  plank: ex("Plank", "Core", "plank", "Elbows under shoulders, body in one line from head to heels. Squeeze glutes and breathe. Stop when your hips start to sag."),
  crunch: ex("Crunches", "Core", "crunch", "Knees bent, lower back on the floor. Lift your shoulders by tightening your abs. Do not pull on your neck."),
  leg_raise: ex("Leg Raises", "Core", "legraise", "Press your lower back into the floor. Raise your legs, then lower only as far as you can without arching. Bend knees to make it easier."),
  bicycle: ex("Bicycle Crunch", "Core", "crunch", "Alternate elbow toward the opposite knee while the other leg extends. Move slowly and rotate from the ribs."),
  shoulder_press: ex("Shoulder Press", "Shoulders", "shoulderpress", "Brace your core, start with weights at ear height and press overhead without arching your back."),
  lateral_raise: ex("Lateral Raises", "Shoulders", "lateral", "Slight elbow bend. Raise to shoulder height leading with elbows and lower slowly. Light weight, no shrugging."),
  rear_delt: ex("Rear Delt Fly", "Shoulders", "reardelt", "Hinge forward or use the machine. Open your arms wide, squeezing the back of your shoulders, and return slowly."),
  face_pull: ex("Face Pull", "Shoulders", "facepull", "Rope at face height. Pull toward your forehead with elbows high and rotate your hands back."),
  walk: ex("Light Walking", "Recovery", "walk", "Walk at an easy, conversational pace."),
  mobility: ex("Mobility Flow", "Recovery", "stretch", "Slow hip circles, arm circles, cat-cow and ankle rolls. Stay in a comfortable range."),
  stretching: ex("Full-Body Stretching", "Recovery", "stretch", "Hold each stretch 20-30 seconds without bouncing. Mild tension, never pain."),
};
