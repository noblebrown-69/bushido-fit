// Bushido Fit core: exercise index, muscle taxonomy, filters. No DOM, no dependencies.

export const WHERE = ["gym", "home", "dumbbells"];

export function createIndex(exercises, taxonomy) {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const muscles = new Map(taxonomy.muscles.map((m) => [m.id, m]));
  const regionToMuscle = new Map();
  for (const m of taxonomy.muscles) for (const r of m.regions) regionToMuscle.set(r, m.id);
  return { exercises, byId, muscles, regionToMuscle, aliases: taxonomy.aliases ?? {} };
}

export function muscleName(index, id) {
  return index.muscles.get(id)?.name ?? id;
}

// App muscle words ("side delts", "glute med") -> taxonomy ids.
export function resolveMuscle(index, word) {
  const w = String(word).toLowerCase().trim();
  if (index.muscles.has(w)) return [w];
  if (index.aliases[w]) return index.aliases[w];
  const dashed = w.replace(/\s+/g, "-");
  return index.muscles.has(dashed) ? [dashed] : [];
}

export function forMuscle(index, muscle, { where = "gym", includeSecondary = true } = {}) {
  const hit = (list) => list.includes(muscle);
  const ok = (e) => !where || e.where.includes(where);
  const primary = index.exercises.filter((e) => ok(e) && hit(e.primary));
  const secondary = includeSecondary
    ? index.exercises.filter((e) => ok(e) && !hit(e.primary) && hit(e.secondary))
    : [];
  return { primary, secondary };
}

export function search(index, query, { where = "gym" } = {}) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return index.exercises.filter((e) => (!where || e.where.includes(where)) && e.name.toLowerCase().includes(q));
}

export function resolveAlias(aliasTable, key) {
  return aliasTable?.aliases?.[key] ?? null;
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

// body: "male" (default) or "female". Both maps use the same region ids.
export const BODIES = { male: "bodymap.json", female: "bodymap-female.json" };

export async function loadData(base, { body = "male" } = {}) {
  const b = base.endsWith("/") ? base : base + "/";
  const [exercises, taxonomy, bodymap, steps] = await Promise.all([
    getJSON(b + "exercises.json"),
    getJSON(b + "muscles.json"),
    getJSON(b + (BODIES[body] ?? BODIES.male)),
    getJSON(b + "steps/manifest.json"),
  ]);
  const index = createIndex(exercises, taxonomy);
  const cache = new Map();
  index.bodymap = bodymap;
  index.stepsFor = async (exercise) => {
    const m = exercise.primary[0] ?? "other";
    const file = steps[m];
    if (!file) return [];
    if (!cache.has(m)) cache.set(m, getJSON(b + file).catch((err) => { cache.delete(m); throw err; }));
    return (await cache.get(m))[exercise.id] ?? [];
  };
  return index;
}
