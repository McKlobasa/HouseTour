# House tour

A walkable 3D tour with two tabs: the house as it is, and the house after the renovation.

- Live: https://housetour.kl-lampret.workers.dev
- `dist/house-tour.html` – the tour. One file, opens with a double-click. Made by `npm run build`.
- `dist/house-existing.glb` – the existing house for Blender, SketchUp and similar.

## Changing the new state

Everything sits in `data/new/`. Edit a file, then run `npm run new`. It takes several minutes, because the light is calculated again. For a quick look with grainier light use `npm run new:draft` (about a minute).

| I want to change | File |
| --- | --- |
| Furniture, lamps, decor, kitchen units: move, turn, recolour, hide, add | `items.js` (one entry per piece) |
| A material or colour everywhere | `materials.js` |
| Which finish a room gets | `materials.js`, `rooms` at the bottom |
| Sun, sky, lamp strength and warmth | `lights.js` |
| Ideas to switch on and off in the tour (button "Options") | `items.js`: the list `options`, and `option: '<id>'` on each piece |
| Height of the kitchen worktop, with everything in and on it | `items.js`: `TOP` |
| LED strips, wall lamps, picture lights | `items.js`: `washes(…)`, `sconce(…)`, `pictureLight(…)` |
| Walls, openings, doors, stairs | `plan.js` (written as changes to the existing house) |
| Doors that open when tapped | `items.js`, `doors` at the bottom |

Examples in `items.js`:

- move the sofa 30 cm east: add `move: [0.3, 0, 0]`
- rust sofa: add `swap: { olive: 'rust' }`
- take out the piano: add `hidden: true`

Tap or click a piece in the tour to see its name and material.
If only names, doors or things you bump into change, the light is reused and the build takes seconds.

`node tools/import-stl.mjs design.stl` cuts the furniture out of the SketchUp file again (`models.json`). `tools/make_textures.py` draws the pictures in `textures/`.

## Existing house

`data/current/` is locked: `npm test` fails if it changes. `npm test` also walks through every door and stair in both versions.
Assumed, not measured: outer wall thickness (about 320 mm), outside ground level, flat top instead of a roof.

Setup: `npm install`, then `npm run build`. The light calculation needs a C++ compiler (`xcode-select --install`).

## Deploy

Every push to `main` builds and deploys the site on Cloudflare Workers (`wrangler.jsonc`). Cloudflare runs `npm run build`, which puts the page into `public/`.
It does not calculate the light. After changing the new state, run `npm run new` first and commit `data/new/built/` too.
