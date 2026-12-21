# Volume layers

`fx.volume` draws an upright box of matter in a three.js WebGL2 scene. It follows the [host quality setting](INTEGRATIONS.md#rendering-quality). Everywhere else it draws an ordinary shape. No solver runs in a game, and procedural boxes need no downloads.

```ts
import { billow } from '../shapes/matter.ts';

// Inside build(fx), with a declared turbulence parameter:
fx.volume({
  name: 'cloud', material: 'smoke', fallback: billow,
  at: 0, dur: 1.4, pos: u => [0, 0.3 + u],
  size: u => 0.4 + 0.7 * u, thickness: 0.8,
  density: 1.2, turbulence: fx.p.turbulence, flow: 0.6,
  alpha: u => 1 - u * u, p: { age: u => u },
});
```

The required `fallback` is a `ShapeDef`, not a callback, a flash, a warp or `'none'`. Its shape layer supplies the clock, seed, half extents, rotation, position, opacity, part overrides, closing curves and material colours for both paths. `size` is a half extent or a pair `[halfWidth, halfHeight]`. In a floor-based view the box stands along `groundX` and `groundN`, with depth along `-groundY`; the fallback faces the camera at the same centre. In a screen view the basis follows the view. Use `color`, `color2`, `color3` (defaults `core`, `primary`, `secondary`) and `glow` as on shapes. `material` is required. A fire material defaults to 0.65 glow; others default to 0.

Above Lite, `mountThree` keeps the theme and element hues of an explicit `material: 'smoke'` box, fitting their chroma to the smoke lightness bands rather than muting them to soot. Density and lighting still shade the cloud. Lite and the ordinary 2D shape keep the muted theme palette. To set the same paint on both paths, pass exact roles such as `colors: { primary: '#00e5ff', secondary: '#ff208c' }` when playing the effect.

- `thickness` is half depth divided by half width (default 1). Non-positive values use the shape.
- `density` controls extinction (default 1); zero hides the layer. Values below 1 also fade its shape.
- `turbulence` controls noise amplitude (default 1). `flow` animates noise vertically in local time (default 0.45, plus look lift). These four options take curves. Drive ordinary shape parameters through `p` too: the gate measures the fallback, so a control that changes only the ray march will not demonstrate its range there.
- `sequence` optionally names a host-provided bake. No URL is constructed from an effect name. While loading, on failure, or without a matching key, the layer draws the shape. `describeEffect` lists the volume, its material, fallback name and optional sequence. Warming includes the shape. Portable export bakes that shape as a normal layer, not a 3D asset.

## Automatic matter

The [three.js floor host](INTEGRATIONS.md#automatic-depth-in-threejs) can infer a picture without an explicit sheet slot. Balanced uses a sheet and its directional companion; High and Best also offer matching densities to the volume budget. The original drawing remains while a base picture loads or if it is missing. A missing panel keeps radial lighting. The game can still install a matching picture in `shapes`; custom mark overrides win.

| Evidence in the layer | Inferred simulation |
| --- | --- |
| Soft upright billows, smoke, cloud, plume or puffs | `rolling-smoke`, `plume` or `puff` |
| Fog, haze, mist, steam or vapour | `wisp` or `steam` |
| Dust, powder or chalk puffs | `dust` |
| Fireball, flame or soft ember glow | `fireball`, `flame` or `ember` |

These are whole words, including camel-case boundaries, not a request to replace everything containing a word. The effect kind must fit, and the drawing must be a known soft shape or puff. Falling projectiles, graphic rings, bolts, text, overlays and hard shapes do not become matter. A shape maps its own highlight, body and shade roles onto the simulation. A puff tints a neutral sheet with its actual particle paint. Only the largest visible puff per emitter competes for a box; other marks keep their order and sheet. Use `parts: { smoke: { volumetric: false } }` or `volumetric: false` on the layer to keep the procedural drawing. `depthLayout: false` also disables inferred placement and flight.

A definition's own `kind` wins. When it is absent, the generated effect list, prebuilt scripts and `vfx.mjs add` installs supply a known kind from the effect's registry tags for automatic depth only. This does not change its object parts. A raw source module imported without the generated list or an install has only its authored fields. Moving vapour billows keep their authored lighting, and dust in a tagged spray stays with the impact rather than becoming a separate volume.

### Explicit sheet slots

An upright `fx.shape` with a loaded matter sheet and matching density sequence is eligible. The installed picture determines the simulation, not the slot name: a `plume` picture assigned to `puff` uses plume density. `loadThemeSheets` sets `Picture.volumeSequence` from the sheet metadata. Set it yourself only on a matching matter picture. The shipped keys are `rolling-smoke`, `plume`, `fireball`, `flame`, `puff`, `steam`, `wisp`, `dust`, `dust-ring` and `ember`. No preset installs base pictures for you. For example:

```ts
import { loadThemeSheets, mountThree } from '../hosts/three.ts';
import { cinematic } from '../themes/cinematic.ts';

const shapes = await loadThemeSheets({ ...cinematic, sheets: {
  'rolling-smoke': 'rolling-smoke', puff: 'puff', fireball: 'fireball',
} });
const host = mountThree(THREE, { scene, camera, webgl, theme: cinematic, effects,
  quality: 'high', lights: true, sheetLights,
  softParticles: { depth: opaqueDepth, distance: .08 } });
host.vfx.play('explosion.time-bomb', { shapes });
```

Use `--sheet <key> --sixway --volume <key>` when installing each pair. Density JSON loads on first admission; pending, missing or failed sequences draw the ordinary sheet. The original picture mark supplies the fractional frame (including random loop starts and fps), tint, palette, opacity, blend and transform. At the front, the full-resolution sheet supplies fine coverage and heat. As the view turns, coverage and sky shading blend smoothly toward the ray integral. A fixed per-pixel offset staggers ray starts. Two scales of moving, repeating 3D noise displace the trilinearly filtered density and erode dilute edges. The visible scattering centre locates the point lights' shadow rays, not the artwork: projecting the sheet through that centre would stretch a single highlight across a fold. Temperature is still inferred from the facing sheet, not simulated in 3D.

Procedural shapes without an installed simulation remain flat, including the flame artwork in `fire.ignite` and the foreground smoke bank in `smoke.orange-backlit-cloud`. The latter can still promote its five sheet-backed lobes. `explosion.time-bomb` and `fire.crust-blister-burst` can promote four smoke lobes and one fireball each. Graphic cores, glows, bursts, discs, rings and shockfronts, ground layers, explicit sprite sheets, fields, flat or pixel looks, clip masks, multiply/screen blends and part picture overrides do not become boxes. Opt out with `volumetric: false` on the layer or `parts: { smoke: { volumetric: false } }`. Use `fx.volume` for an explicit recipe.

## Host and performance

```ts
const host = mountThree(THREE, {
  scene, camera, effects, theme, lights: true, volumes: true,
  budget: { volumes: 3 },
  // Optional: a separate depth texture from the opaque scene, same camera and viewport.
  softParticles: { depth: opaqueDepth, distance: 0.08 },
});
```

For a direct `createThreeRenderer(THREE, { volumes: true })`, request packets too: `renderer.update(vfx.frame(view, false, { volumes: true }), camera)`. `mountThree` does this for you. A normal `frame()` gives the ordinary shapes, so Canvas, gl2, the gate and portable baking need no special set-up. Even if passed an enabled packet, Canvas, gl2 and a disabled three.js renderer draw its shape. Clipped layers, multiply/screen blends and explicit mark overrides use the ordinary path.

Automatic volumes apply only to sheet-backed fire, smoke, steam and dust with matching density. Without installed sheets the procedural artwork remains; placement, lights, particle shading and paths can still differ. Explicit `fx.volume` recipes are separate.

| Preset | Three.js boxes | Sheet lighting | What changes |
| --- | --- | --- | --- |
| Lite | None | Radial effect lights only | Flat particles, no paths |
| Balanced | None | With lights, up to 4 directional | Adds spatial particles and paths |
| High | Up to 3, 28 steps at half width and height | With lights, up to 8 | Adds world-space parallax, shadows and depth-aware upsampling at opaque edges |
| Best | Up to 16, 40 steps at full resolution | Panels enabled, up to 14 | Finer sampling and more overlapping volumes and lights |
| Auto | Starts flat, adapts up to High | Up to 8 | Device, size and frame time determine which features are admitted |

In the [comparison scene](#compare-quality-levels), three overlapping rolling-smoke plays at 1280×720 on a Radeon 8060S (ANGLE D3D11) took 3.1 ms steady at Lite, 6.8 ms at High and 8.8 ms at Best. Best fetched 481,023 asset bytes and its first frame took 49.2 ms with warming off. These are measurements of the whole scene, not guarantees or the cost of one layer.

These are ceilings without overrides. High and Best can look almost identical for one cloud and two lights; use Best for dense scenes, many lights or close intersections, not as a general sharpness filter. Plays receive boxes in frame order. A larger sheet can displace a smaller automatic one within a play, never an explicit volume. Overflow still draws. Direct players default to 0 boxes on low, 2 on mid and 3 otherwise. The gate measures fallback drawings, not GPU cost.

Supply the game's moving points as `sheetLights` with `lights: true`; the renderer does not traverse the three.js scene for lights. With six-way panels, the same brightest-point selection and colour ramp as the ordinary sheet are used. Short density rays from the visible centre attenuate the incident light. Without panels the sheet uses its radial response. Automatic volumes compress the summed incident colour by its strongest channel before adding it to the sky term, preserving hue and dark interiors as lights accumulate. Explicit boxes retain their own ramp, sky and up to four effect lights. Each box uses one shared RGBA8 target in transparent draw order; boxes do not shadow one another.

Supply standard non-reversed, non-logarithmic depth from a separate opaque pass using the same camera and viewport. Never sample the current framebuffer's own depth attachment. The renderer integrates the visible portion of each column up to that depth. Without it the depth test checks only the front of the box. `depthTest: false` disables both tests. `depthBias` and soft distance apply to fallback billboards, not boxes.

## Load a sequence

Use the [shipped matter presets](FLIPBOOKS.md) or supply a sequence URL. Install the sequences you need with
`node tools/vfx.mjs add --host three --volume plume --volume rolling-smoke --to game` and serve
`game/vfx/sheets/volumes/` unchanged. For a custom URL:

```ts
// Instead of volumes: true, and with sequence: 'plume' on the layer:
const volumes = {
  sequences: { plume: '/clouds/plume.json' },
  onError: (name: string, error: unknown) => console.warn(name, error),
};
```

The renderer fetches the key on first admitted use, shares decoded data by URL and releases its own GPU textures on disposal. Serve trusted assets. Decoding needs `DecompressionStream('gzip')`. Version 1 JSON carries `preset`, `seed`, `grid: [32,32,24]`, `frames`, `loop`, `encoding: 'r8-gzip-base64'` and `data`. Decode base64 then gzip to linear unsigned-byte density in x-fastest, then y, z, frame order. Each frame is 24,576 bytes. The solver's 64×64×48 dye grid is box-filtered before the existing overlap and temporal resampling. Playback interpolates adjacent frames, wrapping loops and including the last frame for bursts. Explicit volumes use normalized layer age and seed-dependent rotation; sheet volumes use the actual sheet cursor and orientation.

## Orbit example

Bundle `examples/three-app/volume.ts` with `npx esbuild examples/three-app/volume.ts --bundle --outfile=.preview/volume/volume.js`, copy `examples/three-app/volume.html` alongside it and serve that directory over HTTP. The left panel is the ordinary shape; the right uses ray marching. Both orbit a post crossing the smoke. To try a bake, put its JSON beside the page and append `?sequence=plume` or `?sequence=rolling-smoke`.
