// Bushido Fit: mount the read-only muscle map view. Framework-free ES module.
import { loadData, forMuscle, search, muscleName, WHERE, BODIES } from "./core.js";
import { createBodyMap } from "./bodymap.js";
import { attachWorkouts } from "./workouts.js";

export { attachWorkouts, defaultWorkoutName } from "./workouts.js";

export { loadData, forMuscle, search, createBodyMap, BODIES };
export const VERSION = "0.1.0";

const PAGE = 20;
const LABEL = { gym: "Gym", home: "Home", dumbbells: "Dumbbells only" };

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of kids) if (c != null) el.append(c);
  return el;
}

export async function mount(container, options = {}) {
  const dataBase = options.dataBase ?? new URL("../data/", import.meta.url).href;
  const body = options.body === "female" ? "female" : "male";
  const index = options.index ?? (await loadData(dataBase, { body }));
  const state = { muscle: null, where: options.where ?? "gym", side: "front", query: "" };

  const root = h("div", { class: "bf-root", "data-bf-body": body });
  if (options.theme) root.dataset.bfTheme = options.theme;
  container.appendChild(root);

  const slots = options.slots ?? {};
  const head = h("div", { class: "bf-head" });
  if (slots.logo) head.append(h("img", { class: "bf-logo", src: slots.logo, alt: "" }));
  head.append(h("h2", { class: "bf-title" }, options.title ?? "Muscles"));
  if (slots.mascot) head.append(h("img", { class: "bf-mascot", src: slots.mascot, alt: "" }));
  root.append(head);

  const filters = h("div", { class: "bf-filters", role: "group", "aria-label": "Equipment" });
  for (const w of WHERE) {
    filters.append(h("button", { type: "button", class: "bf-chip", "data-where": w, onclick: () => { state.where = w; render(); } }, LABEL[w]));
  }
  const sideBtn = h("button", { type: "button", class: "bf-chip bf-side", onclick: () => { state.side = state.side === "front" ? "back" : "front"; map.show(state.side); render(); } });
  filters.append(sideBtn);
  root.append(filters);

  const q = h("input", { class: "bf-search", type: "search", placeholder: "Find an exercise", "aria-label": "Find an exercise" });
  q.addEventListener("input", () => { state.query = q.value; render(); });
  root.append(q);

  const stage = h("div", { class: "bf-stage" });
  const mapBox = h("div", { class: "bf-map" });
  const list = h("div", { class: "bf-list", "aria-live": "polite" });
  stage.append(mapBox, list);
  root.append(stage);

  // Optional host hook: "Add to workout" appears only when the host passes an adapter.
  const wk = options.workouts && typeof options.workouts.addExercise === "function" ? attachWorkouts(root, options.workouts) : null;

  const map = createBodyMap(mapBox, {
    bodymap: index.bodymap,
    regionToMuscle: index.regionToMuscle,
    muscleName: (id) => muscleName(index, id),
    onSelect: (m) => { state.muscle = m; state.query = ""; q.value = ""; render(); options.onSelect?.(m); },
  });

  async function card(e, kind) {
    const li = h("details", { class: "bf-ex", "data-id": e.id });
    const sum = h("summary", {}, h("span", { class: "bf-ex-name" }, e.name),
      h("span", { class: "bf-ex-meta" }, [e.equipment, e.level].filter(Boolean).join(" · ")));
    li.append(sum);
    const media = slots.exerciseMedia?.(e.id);
    if (media) li.append(h("img", { class: "bf-ex-media", src: media, alt: "", loading: "lazy" }));
    const ol = h("ol", { class: "bf-steps" }, h("li", {}, "…"));
    li.append(ol);
    if (kind === "secondary") li.append(h("p", { class: "bf-ex-meta" }, `Also works: ${e.primary.map((m) => muscleName(index, m)).join(", ")}`));
    if (wk) li.append(h("div", { class: "bf-wt-row" }, wk.button(e)));
    li.addEventListener("toggle", async () => {
      if (!li.open || li.dataset.loaded) return;
      li.dataset.loaded = "1";
      try {
        const steps = await index.stepsFor(e);
        ol.replaceChildren(...steps.map((s) => h("li", {}, s)));
      } catch {
        delete li.dataset.loaded;
        ol.replaceChildren(h("li", {}, "Steps could not be loaded. Close and open to retry."));
      }
    });
    return li;
  }

  function more(items, shown, kind) {
    const b = h("button", { type: "button", class: "bf-chip bf-more" }, `Show ${Math.min(PAGE, items.length - shown)} more`);
    b.addEventListener("click", async () => {
      const next = items.slice(shown, shown + PAGE);
      const cards = await Promise.all(next.map((e) => card(e, kind)));
      const after = shown + PAGE;
      if (after < items.length) {
        const nb = more(items, after, kind);
        b.replaceWith(...cards, nb);
      } else b.replaceWith(...cards);
    });
    return b;
  }

  let ticket = 0;
  async function render() {
    const mine = ++ticket;
    filters.querySelectorAll("[data-where]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.where === state.where)));
    sideBtn.textContent = state.side === "front" ? "Show back" : "Show front";
    map.select(state.muscle);
    let nodes = [];
    if (state.query.trim()) {
      const hits = search(index, state.query, { where: state.where });
      nodes = [h("h3", {}, `${hits.length} result${hits.length === 1 ? "" : "s"}`), ...(await Promise.all(hits.slice(0, 60).map((e) => card(e))))];
    } else if (state.muscle) {
      const { primary, secondary } = forMuscle(index, state.muscle, { where: state.where });
      nodes = [h("h3", {}, `${muscleName(index, state.muscle)} · ${primary.length} exercise${primary.length === 1 ? "" : "s"}`)];
      if (!primary.length) nodes.push(h("p", { class: "bf-empty" }, slots.emptyText ?? "No exercises for this equipment."));
      nodes.push(...(await Promise.all(primary.slice(0, PAGE).map((e) => card(e)))));
      if (primary.length > PAGE) nodes.push(more(primary, PAGE));
      if (secondary.length) {
        nodes.push(h("h4", {}, `Also trained by ${secondary.length} more`));
        nodes.push(...(await Promise.all(secondary.slice(0, PAGE).map((e) => card(e, "secondary")))));
        if (secondary.length > PAGE) nodes.push(more(secondary, PAGE, "secondary"));
      }
    } else {
      nodes = [h("p", { class: "bf-empty" }, "Tap a muscle, front or back.")];
    }
    if (mine === ticket) list.replaceChildren(...nodes);
  }
  await render();
  root.dataset.bfReady = "1";
  return { root, index, state, map, render, destroy: () => root.remove() };
}
