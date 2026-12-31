// Bushido Fit body map: inline SVG, front and back, tap a muscle. No dependencies.

const NS = "http://www.w3.org/2000/svg";

export function createBodyMap(container, { bodymap, regionToMuscle, muscleName, onSelect, side = "front" }) {
  const root = document.createElement("div");
  root.className = "bf-bodymap";
  const svgs = {};
  for (const view of ["front", "back"]) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", bodymap[view].viewBox);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", `${view} of body`);
    svg.dataset.view = view;
    for (const p of bodymap[view].paths) {
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", p.d);
      const muscle = regionToMuscle.get(p.id);
      path.dataset.region = p.id;
      if (muscle) {
        path.dataset.muscle = muscle;
        path.setAttribute("tabindex", "0");
        path.setAttribute("role", "button");
        path.setAttribute("aria-label", muscleName(muscle));
        path.classList.add("bf-muscle");
      } else {
        path.classList.add("bf-body");
      }
      svg.appendChild(path);
    }
    svgs[view] = svg;
    root.appendChild(svg);
  }
  container.appendChild(root);

  let selected = null;
  function paint() {
    for (const svg of Object.values(svgs)) {
      svg.querySelectorAll(".bf-muscle").forEach((p) => {
        p.classList.toggle("bf-selected", p.dataset.muscle === selected);
        p.setAttribute("aria-pressed", String(p.dataset.muscle === selected));
      });
    }
  }
  function pick(target) {
    const p = target.closest?.("[data-muscle]");
    if (!p) return;
    selected = p.dataset.muscle;
    paint();
    onSelect?.(selected);
  }
  root.addEventListener("click", (e) => pick(e.target));
  root.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(e.target);
    }
  });

  const api = {
    el: root,
    select(muscle) {
      selected = muscle;
      paint();
    },
    show(view) {
      side = view;
      root.dataset.side = view;
    },
    get side() {
      return side;
    },
    // Heat: values 0..1 per muscle; null clears. 0 is drawn as "skipped".
    heat(values) {
      root.querySelectorAll("[data-muscle]").forEach((p) => {
        if (!values) {
          p.removeAttribute("data-heat");
          return;
        }
        const v = values[p.dataset.muscle];
        p.dataset.heat = v == null ? "none" : v <= 0 ? "0" : String(Math.min(4, Math.ceil(v * 4)));
      });
    },
  };
  api.show(side);
  return api;
}
