# Bushido Fit

A generic, framework-free fitness engine: a tappable SVG muscle map (front and back), 897 exercises with steps, equipment filters (gym / home / dumbbells only) and a theme contract. It holds no user's data. Each app that uses it keeps its own storage, branding and settings.

No build step, no dependencies. Ship the files as they are, including inside a WordPress plugin zip.

## Use

```html
<link rel="stylesheet" href="bushido-fit/src/theme.css">
<div id="muscles"></div>
<script type="module">
  import { mount } from "./bushido-fit/src/bushido.js";
  mount(document.getElementById("muscles"), {
    dataBase: "./bushido-fit/data/",
    slots: { mascot: "img/mascot.png" },   // optional
    body: "female",                        // optional: "male" (default) or "female"
  });
</script>
```

Open `demo/index.html` through a local web server (`python3 -m http.server`) to see it.

## Layout

```
src/core.js          exercise index, taxonomy, filters, search
src/bodymap.js       SVG front/back map, tap, heat colouring
src/bushido.js       mount(): the read-only muscle view
src/theme.css        theme contract (--bf-* variables)
data/exercises.json  shared exercise index and IDs
data/steps/          steps, one file per primary muscle, loaded on open
data/muscles.json    shared muscle taxonomy and app muscle-word aliases
data/bodymap.json    SVG paths, front and back
data/bodymap-female.json  female figure, same region ids (loaded only when body is "female")
data/policy.schema.json  progression policy and per-user settings (schema only)
data/examples/       neutral policy examples
aliases/             each app's exercise names -> shared IDs
tools/               build-data.mjs, alias-coverage.mjs
tests/selftest.mjs   node --test tests/selftest.mjs
```

## Theme contract

Set these on `.bf-root` or an ancestor: `--bf-bg`, `--bf-surface`, `--bf-ink`, `--bf-muted`, `--bf-accent`, `--bf-accent-2`, `--bf-line`, `--bf-font`, `--bf-font-display`, `--bf-radius`, `--bf-body`, `--bf-muscle`, `--bf-heat-0` … `--bf-heat-4`.

Asset slots passed to `mount()`: `logo`, `mascot`, `exerciseMedia(id)`, `emptyText`.

## Muscle taxonomy

Delts are split into front, side and rear. Lats, traps and upper back stay separate. Weekly volume counts 1.0 for a primary muscle and 0.5 for a secondary one; pressing credits front delts 0.5 as secondary.

## Test

```
node --test tests/selftest.mjs
node tools/alias-coverage.mjs
```

## Licenses

MIT for the code. Data and artwork licenses are in [THIRD_PARTY.md](THIRD_PARTY.md).
