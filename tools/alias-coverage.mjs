// Checks alias tables: ids and muscles exist, coverage >= 95% per app.
// Coverage = entries with a valid shared id OR at least one valid muscle.
import { readFileSync, readdirSync } from "node:fs";
const read = (p) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const ids = new Set(read("data/exercises.json").map((e) => e.id));
const muscles = new Set(read("data/muscles.json").muscles.map((m) => m.id));
let bad = false;
for (const f of readdirSync(new URL("../aliases/", import.meta.url)).filter((f) => f.endsWith(".json"))) {
  const t = read("aliases/" + f);
  const entries = Object.entries(t.aliases);
  let mapped = 0, withMuscles = 0, covered = 0;
  for (const [k, a] of entries) {
    const idOk = a.id != null && ids.has(a.id);
    if (a.id != null && !idOk) { console.log(`  invalid id: ${f} ${k} -> ${a.id}`); bad = true; }
    const ms = a.muscles ?? [];
    const mOk = ms.length > 0 && ms.every((m) => muscles.has(m));
    if (ms.some((m) => !muscles.has(m))) { console.log(`  invalid muscle: ${f} ${k} -> ${ms}`); bad = true; }
    if (idOk) mapped++;
    if (mOk) withMuscles++;
    if (idOk || mOk) covered++;
  }
  const pct = (100 * covered) / entries.length;
  console.log(`${f}: total ${entries.length}, mapped ${mapped}, with muscles ${withMuscles}, coverage ${pct.toFixed(1)}%`);
  if (pct < 95) bad = true;
}
process.exit(bad ? 1 : 0);
