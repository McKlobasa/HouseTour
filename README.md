# House tour

A walkable 3D tour with two tabs: the house as it is, and the house after the renovation.

- Live: https://housetour.kl-lampret.workers.dev
- `dist/house-tour.html` – the tour. One file, opens with a double-click. Made by `npm run build`.
- `dist/house-existing.glb` – the existing house for Blender, SketchUp and similar.

## Changing the new state

Everything sits in `data/new/`. Edit a file, then run `npm run new`. The light is calculated again, but only where the change can reach: a moved piece, a colour or a lamp takes about a minute, the first run on a computer about three. Changing the sun, the sky or a window counts as a first run. Several changes in one run take hardly longer than one. `npm run new:draft` gives a grainier light in about half a minute.

The light of the last run is kept in the temporary folder of the computer (`house-tour-light`). To calculate everything from scratch: `node tools/new/build.mjs --all`, then `npm run build`. Add `--time` to see how long each step takes.

| I want to change | File |
| --- | --- |
| Furniture, lamps, decor, kitchen units: move, turn, recolour, hide, add | `items.js` (one entry per piece) |
| A material or colour everywhere | `materials.js` |
| Which finish a room gets | `materials.js`, `rooms` at the bottom |
| Sun, sky, lamp strength and warmth | `lights.js` |
| Ideas to switch on and off in the tour (settings button, top right) | `items.js`: the list `options`, and `option: '<id>'` on each piece |
| Basement: washer, dryer, heating, racks | `items.js`: pieces with `floor: 'K'` |
| Entrance hall, three designs (pick one in the settings panel) | `items.js`: `hallCalm`, `hallSlim`, `hallOpen`; gap for shoes: `SHOES` |
| Shelves behind the sofa: heights, books, decor | `items.js`: `SHELVES`, `sofa-shelves`, `sofa-shelf-things` |
| Paintings at the entrance (pick one in the settings panel), and the one behind the sofa | `items.js`: list `art`, and `places` for what hangs there first; `sofaPainting`; pictures in `textures/` |
| Paintings by the table and above the piano | `items.js`: `pictures`, `picture-piano` |
| Framed prints on the stairs | `textures/print1.webp` to `print3.webp` (3 : 4) are stand-ins; positions: `stairPrints` in `items.js` |
| Child's room, blinds, bookshelf upstairs, laundry shelf | `items.js`: list `extras` |
| One wall in its own colour (olive behind the sofa) | `plan.js`: `paint`; the colour itself in `materials.js`, `olivepaint` |
| Fire in the wood stove | `items.js`: piece `fire` (`lights` is its glow on the room); the moving flames are in `src/fire.js` |
| Windows: height, sashes, handle | `plan.js`: `changeOpenings` (`win`), measured in the laser scan. Window boards: `items.js`, `board-` |
| Window frames: colour | `materials.js`: `parts.frame` and `pvc`. The edges around a window follow the wall around it by themselves |
| Doors: which way they open, front door and its glass | `items.js`: list `doors` |
| Skirting boards: height, finish, rooms | `plan.js`: `skirting` |
| Privacy glass in a window | `plan.js`: `frosted: true` in `changeOpenings` |
| Dishwasher, waste bins, wall sockets | `items.js`: `dishwasher`, `waste-bins`, `kitchen-sockets` |
| Towel hooks, bathroom and WC cabinets | `items.js`: `wallHook`, `bath-store`, `wc-store` |
| Lamps on the basement stairs | `items.js`: `lamp-cellar-stairs`, `cellar-stair-light` |
| Raised oven beside the fridge | `items.js`: `ovenByFridge`; its height: `ovenTower` |
| Height of the kitchen worktop, with everything in and on it | `items.js`: `TOP` |
| View through the windows: which houses, trees and fences, where they stand | `tools/outside.mjs`, then `npm run outside` and `npm run build`. It needs the four photos in `../outside-photos` (never in this repository: they show plates and a house number). Street, lawn, sky and brightness: `src/outside.js` |
| Terrace, strip along the house, steps, paving | `items.js`: `terrace`, `landing`, `paving` (measured in the SketchUp drawing). Height of street and garden: `G` in `tools/outside.mjs` |
| LED strips, wall lamps, picture lights | `items.js`: `washes(…)`, `sconce(…)`, `pictureLight(…)` |
| Walls, openings, doors, stairs | `plan.js` (written as changes to the existing house) |
| Doors that open when tapped | `items.js`, `doors` at the bottom |

Examples in `items.js`:

- move the sofa 30 cm east: add `move: [0.3, 0, 0]`
- rust sofa: add `swap: { olive: 'rust' }` instead of `'teal'`
- take out the piano: add `hidden: true`

If only names, doors or things you bump into change, the light is reused and the build takes seconds.

`node tools/import-stl.mjs design.stl` cuts the furniture out of the SketchUp file again (`models.json`). `tools/make_textures.py` draws the pictures in `textures/`.

## How it stays smooth

- While loading, every surface is drawn once unseen (`ready` in `src/newstate.js`), so nothing freezes when you first look at it.
- Brightness and reflections are a mix of the rooms around you, by how near they are (`src/surroundings.js`).
- If a device is too slow, the picture is a little less sharp while moving and fully sharp again when you stop.

## Existing house

`data/current/` is locked: `npm test` fails if it changes. `npm test` also walks through every door and stair in both versions.
Assumed, not measured: outer wall thickness (about 320 mm), outside ground level, flat top instead of a roof.

Setup: `npm install`, then `npm run build`. The light calculation needs a C++ compiler (`xcode-select --install`).

## Deploy

Every push to `main` builds and deploys the site on Cloudflare Workers (`wrangler.jsonc`). Cloudflare runs `npm run build`, which puts a small page into `public/` and its pictures, shapes and light next to it in `public/data/`. Browsers keep those files, so the next visit loads faster.
It does not calculate the light. After changing the new state, run `npm run new` first and commit `data/new/built/` too.
