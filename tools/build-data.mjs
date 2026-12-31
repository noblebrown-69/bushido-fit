// Builds Bushido Fit data from free-exercise-db (Unlicense) and body-muscles (Apache-2.0).
// Usage: node tools/build-data.mjs   (reads vendor-src/, writes data/)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const fedb = JSON.parse(readFileSync("vendor-src/fedb.json", "utf8"));

// Equipment -> where you can do it. "dumbbells" = dumbbells only (plus bodyweight).
const EQUIP = {
  "body only": ["gym", "home", "dumbbells"],
  dumbbell: ["gym", "home", "dumbbells"],
  bands: ["gym", "home"],
  kettlebells: ["gym", "home"],
  "medicine ball": ["gym", "home"],
  "exercise ball": ["gym", "home"],
  "foam roll": ["gym", "home"],
  other: ["gym", "home"],
  barbell: ["gym"],
  cable: ["gym"],
  machine: ["gym"],
  "e-z curl bar": ["gym"],
};
const EQUIP_ID = {
  "body only": "bodyweight", dumbbell: "dumbbell", bands: "band", kettlebells: "kettlebell",
  "medicine ball": "medicine-ball", "exercise ball": "exercise-ball", "foam roll": "foam-roller",
  other: "other", barbell: "barbell", cable: "cable", machine: "machine", "e-z curl bar": "ez-bar",
};

// Deltoid split (coach review): free-exercise-db tags all three heads as "shoulders".
const REAR = /reverse|rear|pull apart|face pull|back fly|bent over.*raise|lying.*rear|cuban|scarecrow|external rotation/i;
const SIDE = /lateral raise|side raise|side lateral|upright.*row/i;
const FRONT = /front\b.*raise|delt raise|press|push|jerk|clean|thruster|arnold|front delt/i;
function deltHeads(x) {
  const n = x.name;
  if (REAR.test(n)) return ["rear-delts"];
  if (SIDE.test(n)) return ["side-delts"];
  if (FRONT.test(n)) return ["front-delts"];
  return ["front-delts", "side-delts"];
}
const isPress = (x) => x.force === "push" && /press|push[- ]?up|dip|jerk|thruster/i.test(x.name);

function mapMuscles(list, x) {
  const out = [];
  for (const m of list) {
    if (m === "shoulders") out.push(...deltHeads(x));
    else out.push(MUSCLE_ID[m] ?? m);
  }
  return [...new Set(out)];
}
const MUSCLE_ID = {
  abdominals: "abs", quadriceps: "quads", "middle back": "upper-back", "lower back": "lower-back",
};

const index = [];
const steps = {};
for (const x of fedb) {
  const primary = mapMuscles(x.primaryMuscles, x);
  let secondary = mapMuscles(x.secondaryMuscles, x).filter((m) => !primary.includes(m));
  // Pressing credits front delts 0.5 as a secondary muscle (coach review).
  if (isPress(x) && primary.includes("chest") && !primary.includes("front-delts") && !secondary.includes("front-delts"))
    secondary.push("front-delts");
  const eq = x.equipment ?? "other";
  index.push({
    id: x.id,
    name: x.name,
    primary,
    secondary,
    equipment: EQUIP_ID[eq] ?? eq,
    where: EQUIP[eq] ?? ["gym"],
    level: x.level,
    compound: x.mechanic ? x.mechanic === "compound" : null,
    category: x.category,
  });
  steps[x.id] = x.instructions;
}
index.sort((a, b) => a.id.localeCompare(b.id));
mkdirSync("data/steps", { recursive: true });
writeFileSync("data/exercises.json", JSON.stringify(index));

// Steps split per primary muscle so a phone loads only what it opens.
const byMuscle = {};
for (const e of index) {
  const m = e.primary[0] ?? "other";
  (byMuscle[m] ??= {})[e.id] = steps[e.id];
}
const manifest = {};
for (const [m, v] of Object.entries(byMuscle)) {
  writeFileSync(`data/steps/${m}.json`, JSON.stringify(v));
  manifest[m] = `steps/${m}.json`;
}
writeFileSync("data/steps/manifest.json", JSON.stringify(manifest));

// Body map: extract SVG paths from body-muscles TypeScript sources.
function paths(file) {
  const t = readFileSync(file, "utf8");
  const re = /id:\s*"([^"]+)",\s*name:\s*"([^"]+)"[\s\S]*?path:\s*"([^"]+)"/g;
  const out = [];
  let m;
  while ((m = re.exec(t))) out.push({ id: m[1], name: m[2], d: m[3].replace(/-?\d+\.\d+/g, (n) => String(Math.round(parseFloat(n) * 100) / 100)).replace(/\s+/g, " ").replace(/(\d)\s+(?=-)/g, "$1").trim() });
  return out;
}
// Path data from body-muscles, (c) 2024 Ivan Vulović, Apache-2.0. Coordinates rounded to 2 decimals.
const front = paths("vendor-src/bm-src_data_muscles.front.ts");
const back = paths("vendor-src/bm-src_data_muscles.back.ts");
writeFileSync("data/bodymap.json", JSON.stringify({
  license: "Path data from body-muscles (https://github.com/vulovix/body-muscles), Copyright 2024 Ivan Vulović, Apache-2.0. Modified: extracted from TypeScript, coordinates rounded to 2 decimals.",
  front: { viewBox: "0 0 35 93", paths: front },
  back: { viewBox: "37 0 35 93", paths: back },
}));
console.log(`exercises ${index.length}, front paths ${front.length}, back paths ${back.length}, step files ${Object.keys(byMuscle).length}`);
