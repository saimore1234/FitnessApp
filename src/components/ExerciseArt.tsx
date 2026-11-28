/** Simple stick-figure illustrations, drawn inline so they work offline. */
import { LIBRARY, type Pose } from "@/lib/exercises";
import type { Exercise } from "@/lib/types";

interface Drawing {
  head: [number, number];
  body: string[]; // polylines: torso and limbs
  gear: string[]; // polylines: bench, bar, machine
  weights?: [number, number][];
}

const POSES: Record<Pose, Drawing> = {
  press: { head: [28, 50], body: ["34,54 66,54", "66,54 80,56 84,74", "42,54 46,40 46,26"], gear: ["20,60 74,60", "28,60 28,76", "66,60 66,76"], weights: [[46, 24]] },
  incline: { head: [34, 28], body: ["38,34 60,58", "60,58 78,56 82,76", "44,40 58,32 62,16"], gear: ["30,34 60,66 76,66", "60,66 60,78"], weights: [[62, 14]] },
  fly: { head: [60, 20], body: ["60,27 60,55", "60,55 48,60 46,78", "60,55 72,60 74,78", "60,34 40,38 30,28", "60,34 80,38 90,28"], gear: ["30,28 30,10", "90,28 90,10", "30,10 90,10"] },
  pushdown: { head: [52, 20], body: ["52,27 52,54", "52,54 48,66 48,80", "52,54 58,66 60,80", "52,32 56,44 70,56"], gear: ["90,6 90,82", "90,10 70,56"], weights: [[70, 56]] },
  overhead: { head: [56, 28], body: ["56,35 56,60", "56,60 50,70 50,82", "56,60 64,70 66,82", "56,38 60,12 44,22"], gear: [], weights: [[42, 24]] },
  pulldown: { head: [56, 30], body: ["56,37 58,60", "58,60 76,60 78,78", "56,40 42,32 42,16", "56,40 70,32 72,16"], gear: ["32,16 82,16", "57,16 57,4", "48,64 70,64", "58,64 58,80"] },
  row: { head: [42, 24], body: ["42,31 44,58", "44,58 66,54 78,68", "42,36 50,48 66,42"], gear: ["32,62 52,62", "66,42 100,42", "100,20 100,78", "78,60 82,74"], weights: [[66, 42]] },
  curl: { head: [56, 18], body: ["56,25 56,52", "56,52 52,66 52,80", "56,52 62,66 62,80", "56,30 58,44 72,34"], gear: [], weights: [[73, 33]] },
  legpress: { head: [24, 38], body: ["28,44 46,66", "46,66 62,44 82,40", "30,48 44,60"], gear: ["20,44 44,74 56,74", "78,24 94,54", "40,80 100,60"] },
  squat: { head: [52, 26], body: ["52,33 48,54", "48,54 68,58 62,80", "52,38 62,46 66,38"], gear: ["30,82 90,82"], weights: [[68, 36]] },
  legcurl: { head: [38, 22], body: ["38,29 40,56", "40,56 68,56 62,78", "38,34 48,50"], gear: ["32,30 34,60 56,60", "44,60 44,80"], weights: [[61, 79]] },
  legext: { head: [38, 22], body: ["38,29 40,56", "40,56 66,56 90,50", "38,34 48,50"], gear: ["32,30 34,60 56,60", "44,60 44,80"], weights: [[90, 54]] },
  calf: { head: [56, 14], body: ["56,21 56,48", "56,48 56,72 64,76", "56,26 60,50"], gear: ["46,82 78,82", "60,80 78,80 78,82"] },
  plank: { head: [30, 48], body: ["36,52 66,60", "66,60 96,72", "38,53 38,72 52,72"], gear: ["20,76 104,76"] },
  crunch: { head: [34, 48], body: ["40,54 60,68", "60,68 76,48 90,68", "40,54 52,46"], gear: ["20,72 104,72"] },
  legraise: { head: [26, 64], body: ["33,66 64,68", "64,68 78,44 88,24", "36,68 56,72"], gear: ["16,76 104,76"] },
  shoulderpress: { head: [60, 28], body: ["60,35 60,60", "60,60 52,70 52,82", "60,60 68,70 68,82", "60,40 44,32 44,14", "60,40 76,32 76,14"], gear: [], weights: [[44, 11], [76, 11]] },
  lateral: { head: [60, 18], body: ["60,25 60,54", "60,54 52,68 50,82", "60,54 68,68 70,82", "60,30 30,32", "60,30 90,32"], gear: [], weights: [[27, 32], [93, 32]] },
  reardelt: { head: [74, 32], body: ["68,38 48,52", "48,52 54,66 48,82", "64,41 42,28", "64,41 86,58"], gear: [], weights: [[40, 27], [88, 60]] },
  facepull: { head: [46, 24], body: ["46,31 46,56", "46,56 40,70 38,82", "46,56 54,70 58,82", "46,36 36,24 56,24"], gear: ["96,6 96,82", "96,20 56,24"] },
  walk: { head: [60, 16], body: ["60,23 56,50", "56,50 70,62 72,80", "56,50 46,64 36,76", "59,30 72,42 80,40", "59,30 46,42 44,52"], gear: ["20,84 100,84"] },
  stretch: { head: [66, 40], body: ["60,44 42,54", "42,54 40,80", "42,54 62,66 78,80", "60,44 62,62 66,78"], gear: ["20,84 100,84"] },
  generic: { head: [60, 18], body: ["60,25 60,52", "60,52 48,80", "60,52 72,80", "60,32 40,46", "60,32 80,46"], gear: [] },
};

export function ExerciseArt({ exercise, className }: { exercise: Pick<Exercise, "ref" | "name" | "image_url">; className?: string }) {
  if (exercise.image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- user-supplied image URL
      <img src={exercise.image_url} alt={exercise.name} className={`bg-card-2 rounded-xl object-cover ${className}`} referrerPolicy="no-referrer" />
    );
  }
  const drawing = POSES[(exercise.ref && LIBRARY[exercise.ref]?.pose) || "generic"];
  return (
    <svg viewBox="0 0 120 90" className={`bg-card-2 rounded-xl ${className}`} role="img" aria-label={`Illustration: ${exercise.name}`}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {drawing.gear.map((points) => (
          <polyline key={points} points={points} stroke="var(--muted)" strokeWidth="2.5" opacity="0.55" />
        ))}
        {drawing.body.map((points) => (
          <polyline key={points} points={points} stroke="var(--ink)" strokeWidth="5" />
        ))}
      </g>
      <circle cx={drawing.head[0]} cy={drawing.head[1]} r="6.5" fill="var(--ink)" />
      {drawing.weights?.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="var(--accent)" />)}
    </svg>
  );
}
