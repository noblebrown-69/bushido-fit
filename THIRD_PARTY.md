# Third-party sources

Bushido Fit's own code is MIT (see LICENSE). It bundles data and artwork from:

| Source | Used for | Files | License |
|---|---|---|---|
| [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (upstream [wrkout/exercises.json](https://github.com/wrkout/exercises.json)) | 897 exercises: names, muscles, equipment, level, steps | `data/exercises.json`, `data/steps/*.json` | The Unlicense (public domain). Photos are not included. |
| [body-muscles](https://github.com/vulovix/body-muscles) 1.0.0, © 2024 Ivan Vulović | SVG body map, front and back, 89 regions | `data/bodymap.json` (path data extracted from the TypeScript sources, otherwise unchanged) | Apache-2.0 |
| body-muscles, female figure | Female body map, front and back, same 89 region ids | `data/bodymap-female.json` (derivative: shaped from `data/bodymap.json` by `tools/build-female-bodymap.py`, a smooth horizontal proportion warp) | Apache-2.0, as a derivative work |

Changes to free-exercise-db data: keys renamed; "shoulders" split into front, side and rear delts by exercise name; pressing movements get front delts as a secondary muscle; equipment mapped to gym / home / dumbbells; steps split into one file per muscle.

License texts: `LICENSES/free-exercise-db-Unlicense.txt`, `LICENSES/body-muscles-Apache-2.0.txt`, `LICENSES/body-muscles-NOTICE.txt`. The female figure is covered by the same body-muscles license and NOTICE.

## Studied, not used

The Gym Guide site (thegymguide.github.io) inspired the tap-a-muscle idea. Its repository has no license, so none of its code, 3D model, images or gear art is used. Its exercise list is free-exercise-db under other keys, which is where our data comes from.
