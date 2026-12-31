// Bushido Fit self-test (node, no dependencies): node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createIndex, forMuscle, search, resolveMuscle } from "../src/core.js";

const read = (p) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const exercises = read("data/exercises.json");
const taxonomy = read("data/muscles.json");
const bodymap = read("data/bodymap.json");
const manifest = read("data/steps/manifest.json");
const index = createIndex(exercises, taxonomy);

const FIRST_LOAD = ["src/bushido.js", "src/core.js", "src/bodymap.js", "src/theme.css", "data/exercises.json", "data/muscles.json", "data/bodymap.json", "data/steps/manifest.json"];
const BUDGET = 90 * 1024;

test("897 exercises, unique ids", () => {
  assert.equal(exercises.length, 897);
  assert.equal(new Set(exercises.map((e) => e.id)).size, 897);
});

test("every exercise muscle is in the taxonomy", () => {
  for (const e of exercises) for (const m of [...e.primary, ...e.secondary]) assert.ok(index.muscles.has(m), `${e.id}: ${m}`);
});

test("delts are split; lats, traps and upper back stay separate", () => {
  for (const m of ["front-delts", "side-delts", "rear-delts", "lats", "traps", "upper-back"]) assert.ok(index.muscles.has(m), m);
  assert.ok(!index.muscles.has("shoulders"));
});

test("pressing credits front delts as secondary", () => {
  const bench = exercises.find((e) => e.id === "Barbell_Bench_Press_-_Medium_Grip");
  assert.ok(bench, "bench press present");
  assert.ok(bench.secondary.includes("front-delts"));
});

test("every body-map region is assigned or decorative", () => {
  const decorative = new Set(taxonomy.decorative);
  for (const view of ["front", "back"])
    for (const p of bodymap[view].paths) assert.ok(index.regionToMuscle.has(p.id) || decorative.has(p.id), p.id);
  for (const m of ["front-delts", "side-delts", "rear-delts", "lats", "traps"]) assert.ok(taxonomy.muscles.find((x) => x.id === m).regions.length > 0, m);
});

test("equipment filters nest: dumbbells <= home <= gym", () => {
  for (const e of exercises) {
    if (e.where.includes("dumbbells")) assert.ok(e.where.includes("home"), e.id);
    assert.ok(e.where.includes("gym"), e.id);
  }
  const g = forMuscle(index, "chest", { where: "gym" }).primary.length;
  const h = forMuscle(index, "chest", { where: "home" }).primary.length;
  const d = forMuscle(index, "chest", { where: "dumbbells" }).primary.length;
  assert.ok(d <= h && h <= g && d > 0, `${d} ${h} ${g}`);
});

test("every primary muscle has steps and a manifest entry", () => {
  for (const e of exercises) {
    const m = e.primary[0];
    assert.ok(manifest[m], `manifest ${m}`);
    const steps = read("data/" + manifest[m]);
    assert.ok(Array.isArray(steps[e.id]), `steps ${e.id}`);
  }
});

test("search and muscle aliases", () => {
  assert.ok(search(index, "face pull").some((e) => e.id === "Face_Pull"));
  assert.deepEqual(resolveMuscle(index, "side delts"), ["side-delts"]);
  assert.deepEqual(resolveMuscle(index, "abdominals"), ["abs"]);
});

test("alias tables: valid ids, valid muscles, >= 95% coverage per app", () => {
  const dir = new URL("../aliases/", import.meta.url);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  assert.ok(files.length >= 3, "three alias tables");
  for (const f of files) {
    const t = read("aliases/" + f);
    const entries = Object.entries(t.aliases);
    let covered = 0;
    for (const [k, a] of entries) {
      if (a.id != null) assert.ok(index.byId.has(a.id), `${f} ${k}: bad id ${a.id}`);
      for (const m of a.muscles ?? []) assert.ok(index.muscles.has(m), `${f} ${k}: bad muscle ${m}`);
      if (a.id != null || (a.muscles ?? []).length) covered++;
    }
    const pct = (100 * covered) / entries.length;
    console.log(`  ${f}: ${covered}/${entries.length} = ${pct.toFixed(1)}%`);
    assert.ok(pct >= 95, `${f} coverage ${pct.toFixed(1)}%`);
  }
});

test("first-load payload within 90 KB gzip", () => {
  let total = 0;
  for (const f of FIRST_LOAD) {
    const g = gzipSync(readFileSync(new URL("../" + f, import.meta.url)), { level: 9 }).length;
    total += g;
    console.log(`  ${f}: ${g} B gz`);
  }
  console.log(`  total: ${total} B gz (budget ${BUDGET})`);
  assert.ok(total <= BUDGET, `payload ${total}`);
});

test("theme contract defines every variable", () => {
  const css = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
  for (const v of ["--bf-bg", "--bf-surface", "--bf-ink", "--bf-muted", "--bf-accent", "--bf-accent-2", "--bf-line", "--bf-font", "--bf-font-display", "--bf-radius", "--bf-body", "--bf-muscle", "--bf-heat-0", "--bf-heat-4"])
    assert.ok(css.includes(v + ":"), v);
});

test("no personal data or local paths in shipped files", () => {
  const words = ["/ho" + "me/", "drop" + "box", "@gm" + "ail", "ts." + "net", "tail" + "scale"];
  const names = [[110,111,98,108,101], [98,114,111,119,110], [118,97,110,101,115,115,97], [115,97,114,97,98,101,116,104], [105,115,97,97,99]].map((c) => String.fromCharCode(...c));
  const bad = { test: (s) => [...words, ...names].some((w) => s.toLowerCase().includes(w.toLowerCase())), match: (s) => [...words, ...names].filter((w) => s.toLowerCase().includes(w.toLowerCase())) };
  const walk = (d) => readdirSync(new URL("../" + d, import.meta.url), { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(d + x.name + "/") : [d + x.name]));
  for (const f of ["src/", "data/", "demo/", "aliases/", "tests/", "tools/"].flatMap((d) => (existsSync(new URL("../" + d, import.meta.url)) ? walk(d) : []))) {
    const t = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.ok(!bad.test(t), `personal data in ${f}: ${bad.match(t)[0]}`);
  }
});

test("add-to-workout hook is optional and host-driven", async () => {
  const src = readFileSync(new URL("../src/bushido.js", import.meta.url), "utf8");
  const wk = readFileSync(new URL("../src/workouts.js", import.meta.url), "utf8");
  assert.match(src, /options\.workouts && typeof options\.workouts\.addExercise === "function" \? attachWorkouts/);
  assert.match(src, /if \(wk\) li\.append/);
  for (const m of ["listWorkouts", "createWorkout", "addExercise"]) assert.ok(wk.includes(m), m);
  const { defaultWorkoutName, cleanName } = await import("../src/workouts.js");
  assert.equal(defaultWorkoutName(new Date(2026, 0, 5)), "2026-01-05 - Workout");
  assert.equal(cleanName("  Push\t A \u0007 "), "Push A");
  assert.equal(cleanName("x".repeat(80)).length, 60);
});

const female = read("data/bodymap-female.json");

test("female body map: same region ids as the male map, same order", () => {
  for (const view of ["front", "back"]) {
    assert.equal(female[view].viewBox, bodymap[view].viewBox, view);
    assert.deepEqual(female[view].paths.map((p) => p.id), bodymap[view].paths.map((p) => p.id), view);
    for (const p of female[view].paths) assert.ok(p.d.length > 10 && /^[Mm]/.test(p.d), `${view} ${p.id}`);
  }
  assert.notDeepEqual(female.front.paths.map((p) => p.d), bodymap.front.paths.map((p) => p.d));
});

test("every taxonomy muscle has a region in both bodies, front or back", () => {
  for (const [name, map] of [["male", bodymap], ["female", female]]) {
    const ids = new Set(["front", "back"].flatMap((v) => map[v].paths.map((p) => p.id)));
    for (const m of taxonomy.muscles) assert.ok(m.regions.some((r) => ids.has(r)), `${name}: ${m.id}`);
    for (const view of ["front", "back"]) assert.ok(map[view].paths.length > 0, `${name} ${view}`);
  }
});

test("body option: male by default, female loads the female map", async () => {
  const { BODIES } = await import("../src/core.js");
  assert.deepEqual(BODIES, { male: "bodymap.json", female: "bodymap-female.json" });
  const core = readFileSync(new URL("../src/core.js", import.meta.url), "utf8");
  const mount = readFileSync(new URL("../src/bushido.js", import.meta.url), "utf8");
  assert.match(core, /loadData\(base, \{ body = "male" \} = \{\}\)/);
  assert.match(mount, /options\.body === "female" \? "female" : "male"/);
  // Regenerate: the committed female map is exactly what the tool produces.
  const { execFileSync } = await import("node:child_process");
  const before = readFileSync(new URL("../data/bodymap-female.json", import.meta.url), "utf8");
  try {
    execFileSync("python3", [new URL("../tools/build-female-bodymap.py", import.meta.url).pathname]);
    assert.equal(readFileSync(new URL("../data/bodymap-female.json", import.meta.url), "utf8"), before, "female map is stale");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
});
