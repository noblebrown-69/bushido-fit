// Bushido Fit: optional "Add to workout" for the muscle map.
// The engine holds no workouts. A host passes an adapter:
//   workouts: {
//     listWorkouts()                 -> [{ id, name, group? }]   (group = optional heading)
//     createWorkout(name)            -> { id, name }
//     addExercise(workoutId, ex)     -> { duplicate?: bool, token?: any }
//     removeExercise(workoutId, ex, token?) -> void            (optional; enables Undo)
//     defaultName()                  -> string                 (optional)
//   }
// ex is { id, name, equipment, primary, secondary } from data/exercises.json.
// The chosen target sticks (kept in localStorage) until the user picks another.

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

export function defaultWorkoutName(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} - Workout`;
}

export function cleanName(s, max = 60) {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
}

const KEY = "bf-workout-target";

export function attachWorkouts(root, adapter) {
  const A = adapter;
  let target = null; // { id, name }
  try { target = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { target = null; }
  if (target && (target.id == null || typeof target.name !== "string")) target = null;

  const chip = h("button", { type: "button", class: "bf-wt-chip", "aria-haspopup": "dialog" });
  const chipText = h("span", { class: "bf-wt-chip-text" });
  chip.append(chipText, h("span", { class: "bf-wt-caret", "aria-hidden": "true" }, "\u25be"));
  chip.addEventListener("click", () => openPicker(null));
  const head = root.querySelector(".bf-head");
  (head ?? root).after(chip);

  const toast = h("div", { class: "bf-wt-toast", role: "status", "aria-live": "polite", hidden: "" });
  root.append(toast);
  let toastTimer = 0;
  function say(text, action) {
    clearTimeout(toastTimer);
    toast.replaceChildren(h("span", {}, text));
    if (action) {
      const b = h("button", { type: "button", class: "bf-wt-toast-btn" }, action.label);
      b.addEventListener("click", async () => { hide(); try { await action.run(); } catch { say("Could not undo."); } });
      toast.append(b);
    }
    toast.hidden = false;
    toastTimer = setTimeout(hide, action ? 6000 : 3500);
  }
  function hide() { toast.hidden = true; }

  function drawChip() {
    chipText.textContent = target ? `Adding to: ${target.name}` : "Add to workout: pick a workout";
    chip.classList.toggle("bf-wt-on", !!target);
  }
  function setTarget(t) {
    target = t ? { id: t.id, name: t.name } : null;
    try { target ? localStorage.setItem(KEY, JSON.stringify(target)) : localStorage.removeItem(KEY); } catch {}
    drawChip();
  }
  drawChip();

  async function freshTarget() {
    if (!target) return null;
    try {
      const list = await A.listWorkouts();
      const hit = list.find((w) => String(w.id) === String(target.id));
      if (!hit) { setTarget(null); return null; }
      if (hit.name !== target.name) setTarget(hit);
    } catch {}
    return target;
  }

  async function add(ex, t) {
    let r;
    try { r = (await A.addExercise(t.id, ex)) ?? {}; }
    catch (e) { say(e?.message || "Could not add the exercise."); return; }
    const name = r.name || ex.name;
    if (r.duplicate) { say(`${name} is already in ${t.name}. Skipped.`); return; }
    const undo = typeof A.removeExercise === "function" ? {
      label: "Undo",
      run: async () => { await A.removeExercise(t.id, ex, r.token); say(`Removed ${name} from ${t.name}.`); },
    } : null;
    say(`Added ${name} to ${t.name}.`, undo);
  }

  // Modal sheet: picker, then (for a new workout) the name prompt.
  let sheet = null, lastFocus = null;
  function closeSheet() {
    if (!sheet) return;
    sheet.remove();
    sheet = null;
    if (lastFocus?.focus) lastFocus.focus();
  }
  function showSheet(title, ...kids) {
    if (!sheet) {
      lastFocus = document.activeElement;
      sheet = h("div", { class: "bf-wt-sheet", role: "dialog", "aria-modal": "true" });
      sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });
      sheet.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closeSheet(); } });
      root.append(sheet);
    }
    const box = h("div", { class: "bf-wt-box" }, h("h3", { class: "bf-wt-title" }, title), ...kids);
    sheet.replaceChildren(box);
    sheet.setAttribute("aria-label", title);
    return box;
  }

  async function openPicker(ex) {
    let list = [];
    try { list = await A.listWorkouts(); } catch { say("Could not load workouts."); return; }
    const cancel = h("button", { type: "button", class: "bf-chip bf-wt-cancel" }, "Cancel");
    cancel.addEventListener("click", closeSheet);
    const items = h("div", { class: "bf-wt-items" });
    let group = null;
    for (const w of list) {
      if (w.group && w.group !== group) { group = w.group; items.append(h("div", { class: "bf-wt-group" }, group)); }
      const on = target && String(target.id) === String(w.id);
      const b = h("button", { type: "button", class: "bf-wt-item" + (on ? " bf-wt-cur" : ""), "data-id": String(w.id) }, w.name);
      b.addEventListener("click", async () => {
        closeSheet();
        setTarget(w);
        if (ex) await add(ex, target);
      });
      items.append(b);
    }
    const mk = h("button", { type: "button", class: "bf-wt-item bf-wt-new" }, "Build new workout");
    mk.addEventListener("click", () => openName(ex));
    const box = showSheet(ex ? `Add ${ex.name} to` : "Add exercises to", mk, items, cancel);
    box.querySelector("button")?.focus();
  }

  function openName(ex) {
    let def = defaultWorkoutName();
    try { def = cleanName(A.defaultName?.() ?? def) || def; } catch {}
    const input = h("input", { class: "bf-wt-name", type: "text", maxlength: "60", "aria-label": "Workout name" });
    input.value = def;
    const create = h("button", { type: "submit", class: "bf-chip bf-wt-create" }, "Create");
    const cancel = h("button", { type: "button", class: "bf-chip bf-wt-cancel" }, "Cancel");
    cancel.addEventListener("click", closeSheet);
    const form = h("form", { class: "bf-wt-form", autocomplete: "off" },
      h("label", { class: "bf-wt-label" }, "Name"), input,
      h("p", { class: "bf-wt-hint" }, `Leave it as is to use \u201c${def}\u201d.`),
      h("div", { class: "bf-wt-actions" }, create, cancel));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = cleanName(input.value) || def;
      create.disabled = true;
      let w;
      try { w = await A.createWorkout(name); }
      catch (err) { create.disabled = false; say(err?.message || "Could not create the workout."); return; }
      closeSheet();
      setTarget(w);
      if (ex) await add(ex, target);
      else say(`New workout ${w.name}.`);
    });
    showSheet("Build new workout", form);
    input.focus();
    input.select();
  }

  return {
    button(ex) {
      const b = h("button", { type: "button", class: "bf-chip bf-wt-add" }, "Add to workout");
      b.addEventListener("click", async (e) => {
        e.preventDefault();
        const t = await freshTarget();
        if (t) await add(ex, t);
        else await openPicker(ex);
      });
      return b;
    },
    get target() { return target; },
  };
}
