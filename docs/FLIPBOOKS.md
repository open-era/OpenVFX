# Animated pictures and baked matter

For a colour sprite sheet give a `Picture` a `grid: { columns: 8, rows: 8 }`. Cells run left to right, top row first, inside `region` if given. `frames` excludes unused cells at the end. `fps: 'life'` (default) goes from first to last over each particle's life; a positive number uses elapsed particle seconds. `loop: true` blends the last cell into the first, otherwise the last holds. `randomStart: true` adds a fixed random cell offset before wrapping or holding. Simulations can supply `age`, `life` and `rand` to `pen.mark`; otherwise playback follows the simulation clock, effect duration and zero offset. Clip masks stay static.

## Cinematic particles

The checkout includes ready-to-use **matter sheets** in `sheets/`. Unlike [recordings of a whole effect](SPRITE-SHEETS.md), these are data textures for individual particles. They keep the game's palette, lighting and live particle motion. Nothing is requested or installed by default.

`cinematic` is opt-in and does not join `THEMES`. Its `sheets` field maps `puff` to `puff` and `flare` to `flame`. Install the pair with the fetch tool:

```sh
node tools/vfx.mjs add explosion.blast --theme cinematic --sheet puff --sheet flame --to ../game
```

Serve the installed `vfx/sheets/` folder unchanged. Load once, not per frame:

```ts
import { cinematic } from './vfx/themes/cinematic.ts';
import { mountCanvas, loadThemeSheets } from './vfx/hosts/canvas.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const shapes = await loadThemeSheets(cinematic, './vfx/sheets', console.warn);
const host = mountCanvas(canvas, { theme: cinematic, effects: EFFECTS, lights: true });
host.start(); // or call host.vfx.update(dt) and host.render() from the game's own loop
host.vfx.play('explosion.blast', { shapes, colors: ['#67efbd', '#173484', '#b0c7fd'] });
```

For every play, put `styles: { '*': { shapes } }` on the host instead. That style also applies to plays in other themes; a play can replace a picture with a mark, e.g. `shapes: { puff: 'smoke' }`. Missing or invalid assets leave their marks intact. Omit the loader entirely for no requests. The preview command is stricter: `--sheets` requires all named files and enables point lights; omit it to compare the plain marks. `hdr: 0` overrides cinematic’s canvas default of 1.

## Loading block sheets

A shape or sprite can request a picture with `sheet: 'fireball'` (or another `SheetSlot`). Without a matching
sheet, the shape still draws its shader and the sprite still uses its normal mark or picture. A part's own
`sprite` takes precedence. A plain image for `puff` replaces puff particles, not smoke shapes.

Install the matching files for the effect and the theme, for example
`node tools/vfx.mjs add fire.crust-blister-burst --theme cinematic --sheet puff --sheet flame --sheet rolling-smoke --sheet fireball`.
Use the same loader as above, adding just those slots before loading. A theme's explicit mappings win:

```ts
// def is the installed effect; import describeEffect from './vfx/core/index.ts'.
const slots = describeEffect(def, cinematic).sheetSlots ?? [];
const extra = Object.fromEntries(slots.map(slot => [slot, slot]));
const theme = { ...cinematic, sheets: { ...extra, ...cinematic.sheets } };
const shapes = await loadThemeSheets(theme, './vfx/sheets', console.warn);
host.vfx.play(def, { shapes });
```

A game can also pass its own animated `Picture` in `shapes: { fireball: picture }`. Loading pictures is optional;
no block fetches anything while it plays.

## Six-way lighting

To replace the approximate radial light on a matter sheet with baked directional scattering, install the
companion for each requested sheet and opt in when loading it. Normal installs and loads still take only the
PNG and JSON. No effect fetches an asset at draw time.

```sh
node tools/vfx.mjs add fire.crust-blister-burst --theme cinematic --sheet fireball --sixway --to ../game
```

```ts
// loadThemeSheets is exported by both hosts/canvas.ts and hosts/three.ts.
const theme = { ...cinematic, sheets: { fireball: 'fireball' } };
const shapes = await loadThemeSheets(theme, './vfx/sheets', console.warn, { sixWay: true });
const lamp = { x: 220, y: 60, z: 40, r: 0.12, g: 0.55, b: 1, intensity: 2, radius: 320 };
const host = mountCanvas(canvas, { theme, effects: EFFECTS, lights: true, sheetLights: [lamp] });
host.vfx.play('fire.crust-blister-burst', { x: 120, y: 90, shapes });
```

With [host quality](INTEGRATIONS.md#rendering-quality) set to Balanced or High and lights enabled, or Best, the host requests each installed sheet’s companion on first use. The `sixWay` switch overrides that choice. Use `loadThemeSheets` without its explicit eager `sixWay` option for lazy companions. The loader remembers the base URL by image identity. Missing panels leave radial shading in place; custom pictures never cause guessed network requests.

Authors use the ordinary `fx.shape` or `fx.sprites` option `sheet: 'fireball'` and `fx.light`. The
existing `describeEffect(def, theme).sheetSlots` lists the assets to load. Each sheet is still a budgeted
picture mark. Both renderers use the frame's effect lights first, then any `sheetLights` supplied by the game
as `LightItem` records (host coordinates, RGB in 0..1). Update those records in place as scene points move;
there is no scene traversal and no duplicate light emitted back into three.js. Use `budget: { sheetLights: 2 }`
to cap the combined list at two per sheet (maximum 14, four on a plain player). Zero disables the companion, restoring the original
radial response to effect lights. `lights: false` disables both sources. Canvas 2D ignores the companion.
If a panel fails to load or has the wrong dimensions the loader reports `<name>.six` and retains the original
sheet. Without a usable lamp the GPU does not upload or sample the panel.

`<name>.six.png` is a straight linear RGBA8 data texture with **two stacked copies of the same grid**,
64 × 64 pixels per cell. Upper RGB stores +X, +Y, +Z; lower RGB stores −X, −Y, −Z. X points right, Y up
in the sprite, and +Z toward the viewer. Alpha is coverage for filtering, not a replacement for the original
silhouette. For fluids the baker integrates extinction from both ends of each voxel line and weights incident
light by camera visibility. Splash and wave parcels use their tilted ellipsoid normals. Both panels follow the
base clock, including loop overlaps. The shader weights signed lobes by squared direction cosines, applies
point falloff and preserves hot emission. A hand-made `Picture` can give `sixWay: { image: panel }` alongside
`matter: true`. Use the same seed, grid and frame count for both textures.

For portable playback the light response is recorded in each affected layer, not evaluated by the portable player.

## Shipped matter sheets

| Name | Motion | Frames | Playback | PNG + JSON (bytes) | Optional .six.png (bytes) |
| --- | --- | ---: | --- | ---: | ---: |
| `puff` | Light smoke spreading sideways | 36 | burst | 233,464 | 177,906 |
| `rolling-smoke` | Dense, rolling smoke cloud | 20 | burst | 214,393 | 160,325 |
| `plume` | Billowing smoke column | 24 | loop | 344,944 | 275,272 |
| `fireball` | Hot blast cooling to smoke | 20 | burst | 235,616 | 157,629 |
| `flame` | Rising flame tongues | 24 | loop | 338,756 | 210,001 |
| `ember` | Compact flickering flare | 32 | loop | 190,253 | 107,889 |
| `dust` | Low, fast dust burst | 32 | burst | 181,656 | 134,784 |
| `steam` | Drifting steam ribbon | 24 | loop | 258,755 | 207,791 |
| `energy` | Twisting hot wisp | 24 | loop | 157,077 | 100,801 |
| `wisp` | Thin smoke trail that disperses | 36 | burst | 221,628 | 173,082 |
| `crown` | Splash curtain breaking into drops | 36 | burst | 234,840 | 162,545 |
| `droplets` | Ballistic water spray | 36 | burst | 132,020 | 103,523 |
| `dust-ring` | Ground-hugging dust front | 32 | burst | 247,152 | 183,203 |
| `shock` | Expanding pressure wave | 32 | burst | 175,852 | 124,267 |

The 14 pairs total 3,166,406 bytes. The companions add 2,279,018 bytes (5,445,424 bytes together). Each uses 128 × 128 cells, a compromise between minification at 64 px and interpolation at 256 px. Dense volumes use fewer frames to stay below 400,000 bytes per pair. The whole-set cap is 6,000,000 bytes. The PNG is straight RGBA8: coverage, temperature, overhead light and a second copy of coverage for alpha. Water uses the temperature ramp for highlights; supply a water palette. Bursts have transparent endpoints. The volume loops blend a simulated continuation into the start and exclude the repeated endpoint.

The published registry lists the optional pairs, companions and their hashes in `index.json` under `sheets`; both languages use `files/sheets/` at the registry root. They are not in the prebuilt scripts. To request just one mapping, install that name and pass e.g. `{ ...cinematic, sheets: { puff: 'rolling-smoke' } }` to `loadThemeSheets`. To keep a blast hot when its fire and smoke both use `puff`, install `fireball` and use the part override below: a cool puff sheet on every particle darkens the blast.

## Install a custom sheet

For your own `fireball.json` and matching PNG, use the metadata path:

```sh
node tools/vfx.mjs add explosion.blast --sheet assets/fireball.json --to ../game
node tools/vfx.mjs verify --to ../game
```

`--sheet` is repeatable. It takes a local metadata file and the matching PNG beside it. Both land in `vfx/sheets/` with their byte lengths and SHA-256 in `vfx/vfx.lock.json`. `update` retains these local assets; repeat `add --sheet` to install a fresh bake. Serve the two files as static assets. Do not rescale, colour-correct or recompress the data texture. For an ImageBitmap, request premultiplied alpha and no colour conversion when decoding.

```ts
const base = './vfx/sheets/fireball';
const image = new Image();
image.src = base + '.png';
await image.decode();
const { grid, frames, loop } = await (await fetch(base + '.json')).json();
const sprite = { image, grid, frames, loop, matter: true, fps: 'life' as const };
vfx.play('explosion.blast', { parts: { fireball: { sprite } } });
```

`matter` uses the bake's density (A copies R), temperature (G) and overhead transmittance (B). The shared GPU marks shader blends samples by coverage before applying the resolved secondary, primary, accent and core colours, cool to hot. Leave `tint` off unless you also want the particle colour multiplied in. Set `lights: true` on the player to enable point lighting. The brightest eligible points by intensity win; ties keep frame order. Points with zero reach or intensity and reduced flashes are skipped. The shader loops only over the selected lights. Lights are frame-wide, not isolated by play. This does not require a scene-light pool or an extra shader program. Canvas 2D draws the current cell without interpolation and uses the particle colour through the density mask, with no heat ramp or directional shading.
