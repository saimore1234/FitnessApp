// Browser smoke test for device-only mode.
// Start the app (npm run build && npm start), then: npm run smoke
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import sharp from "sharp";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "screenshots";
await mkdir(SHOTS, { recursive: true });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Kolkata", colorScheme: "light" });
const page = await context.newPage();
// A fixed Monday lunchtime makes the expected screen predictable.
await page.clock.install({ time: new Date("2026-11-30T13:35:00+05:30") });
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
page.on("dialog", (d) => d.accept());

const check = async (name, locator) => {
  await locator.first().waitFor({ timeout: 8000 });
  console.log("ok -", name);
};
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const go = async (label) => {
  await page.getByRole("navigation").getByRole("link", { name: label }).click();
  await page.getByRole("heading", { level: 1, name: label === "Home" ? /Good|Hello/ : label }).waitFor();
};
const noOverflow = async (name) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (extra > 0) problems.push(`${name} scrolls sideways by ${extra}px`);
};

await page.goto(BASE);
await check("dashboard shows lunch", page.getByText("What should I do now?"));
await check("current activity", page.getByText("Time for lunch"));
await noOverflow("home");
await shot("01-home");

await page.getByRole("button", { name: "Done", exact: true }).first().click();
await check("meal counted after Done", page.getByText("1 of 5 meals", { exact: false }));
await page.getByRole("button", { name: "+ 250 ml" }).click();
await check("water added", page.getByText("0.25", { exact: false }));
await page.getByLabel(/Steps today/).fill("5000");
await page.getByLabel(/Steps today/).blur();
await page.reload();
await check("data survives reload", page.getByText("1 of 5 meals", { exact: false }));
if ((await page.getByLabel(/Steps today/).inputValue()) !== "5000") problems.push("steps were not saved");

await go("Routine");
await check("routine timeline", page.getByText("Today is Chest + Triceps."));
await page.getByRole("button", { name: "Add" }).click();
await page.getByLabel("Title").fill("Take vitamins");
await page.getByRole("button", { name: "Save" }).click();
await check("custom reminder added", page.getByText("Take vitamins"));
await noOverflow("routine");
await shot("02-routine");

await go("Workouts");
await page.getByRole("button", { name: "Start workout" }).click();
await page.getByRole("checkbox", { name: "Dumbbell Bench Press done" }).click();
await page.getByLabel("Weight used for Dumbbell Bench Press in kilograms").fill("12.5");
await page.getByLabel("Weight used for Dumbbell Bench Press in kilograms").blur();
await page.clock.fastForward("02:00");
await check("exercise ticked", page.getByText("1 of 5 done"));
await noOverflow("workouts");
await shot("03-workout");
await page.getByRole("button", { name: "Finish workout" }).click();
await check("workout finished", page.getByRole("button", { name: "Reopen workout" }));
await page.getByRole("tab", { name: "History" }).click();
await check("history entry", page.getByText("1/5 exercises", { exact: false }));
await page.getByRole("tab", { name: "Weekly plan" }).click();
await page.getByRole("button", { name: "Move Dumbbell Bench Press down" }).click();
await shot("04-plan");

await go("Diet");
await check("meals listed", page.getByRole("heading", { name: "Pre-workout" }));
await page.getByLabel("Choose an option for Dinner").selectOption({ label: "Soy chunk curry + rice" });
await check("alternative applied", page.getByText("Soy chunks"));
await noOverflow("diet");
await shot("05-diet");

await page.getByRole("link", { name: "Water" }).click();
await page.getByRole("button", { name: "+ 500 ml" }).click();
await check("water total", page.getByText("of 2500 ml"));
await noOverflow("water");
await shot("06-water");

await go("Progress");
await page.getByRole("tab", { name: "Body" }).click();
await page.getByLabel("Weight (kg)").fill("78.4");
await page.getByLabel("Waist (cm)").fill("92");
await page.getByRole("button", { name: "Save", exact: true }).click();
await check("measurement listed", page.getByText("Weight 78.4", { exact: false }));
await page.getByRole("tab", { name: "Overview" }).click();
await check("current weight", page.getByText("78.4 kg"));
await noOverflow("progress");
await page.waitForTimeout(300);
await shot("07-progress");

await page.getByRole("tab", { name: "Photos" }).click();
const png = await sharp({ create: { width: 600, height: 800, channels: 3, background: "#88aa99" } }).png().toBuffer();
const file = `${SHOTS}/sample.png`;
await writeFile(file, png);
await page.locator('input[type="file"]').setInputFiles(file);
await check("photo stored", page.getByRole("button", { name: /Reveal front photo/ }));
await shot("08-photos");

await go("Diet");
await page.getByRole("checkbox", { name: "Lunch eaten" }).click();
await go("Routine");
if ((await page.getByRole("checkbox", { name: "Mark Lunch complete" }).getAttribute("aria-checked")) !== "false") {
  problems.push("unticking the meal did not reopen its reminder");
}
await go("Settings");
await page.getByRole("link", { name: "Edit weekly split and exercises" }).click();
await check("settings links to the weekly plan", page.locator("[role=tab][aria-selected=true]", { hasText: "Weekly plan" }));
await go("Settings");
await page.getByRole("tab", { name: "Dark" }).click();
await page.getByLabel("Name", { exact: true }).fill("Sam");
await page.getByLabel("Name", { exact: true }).blur();
await noOverflow("settings");
await shot("09-settings-dark");
await go("Home");
await check("name in greeting", page.getByRole("heading", { name: /Sam/ }));
await shot("10-home-dark");

await page.setViewportSize({ width: 320, height: 700 });
for (const label of ["Home", "Routine", "Workouts", "Diet", "Progress", "Settings"]) {
  await go(label);
  await noOverflow(`${label} at 320px`);
}

await browser.close();
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${[...new Set(problems)].join("\n")}`);
  process.exit(1);
}
console.log("\nSmoke test passed with no console errors.");
