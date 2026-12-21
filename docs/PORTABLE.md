# Portable effects

[Overview](../README.md) · [Sprite sheets](SPRITE-SHEETS.md) · [JSON Schema](../schema/portable.schema.json) · [Canvas player](../examples/portable/player.js)

A portable take lets you edit individual particles in another engine without shipping the TypeScript
player. It records **one play**, not the program that generated it. Move it with an actor, scale it, change
colours or retime tracks in your engine. Changing the seed, rebuilding a simulation, following a target inside
a trajectory or reevaluating an effect's inputs needs another export or your own logic. There is no engine
importer here. Start with a version 1 portable JSON file and keep any sheet JSON and PNGs beside it. The library includes a reader, not an exporter.

A baked directional sheet uses up to 14 of the brightest eligible lights, independent of device speed. Separate light tracks retain every source; they are not a second set of lights for the baked pixels.

## Read a take

The [standalone ES module](../examples/portable/player.js) imports nothing. Serve the example and the exported
files over HTTP. Here `ctx` is a 2D canvas context and `seconds` is elapsed game time. Paint the opaque game
background first on every draw. For a data-only manifest you can also call `drawPortable(ctx, data, seconds)`.

```js
import { loadPortable } from './examples/portable/player.js';
const effect = await loadPortable('./out/slash.arc.neon.portable.json');
function draw(ctx, seconds) {
  const lights = effect.draw(ctx, seconds, { x: 220, y: 120, unit: 64 });
  // Apply lights in the game. Dispatch effect.data.events as the game clock crosses each time.
  return lights;
}
```

The default plays once through the recorded release. For a held effect pass `stopAt: Infinity` while held,
then the actual time of the stop on subsequent calls. The player jumps to the recorded outro, not a recomputed
release from the current pose. Apply a stop-relative cue at `actualStop + event.time - timeline.stopAt` for
outro events. Do not replay startup sounds each time a visual loop wraps. The player does not synthesise sound,
move the camera or light the scene. It approximates marks, soft edges, outlines, font metrics, ribbon shading
and fractional additive blends. It is not a pixel-identical replacement for a shader renderer.

## Version 1 fields

- `format: "openvfx-portable"`, `version: 1`. Reject unknown versions. `effect.id`, `effect.timing`
  (`once`, `transition`, `loop`, `sustained`, `reactive`) and `effect.duration` describe the original effect;
  duration is in the effect's **own** seconds, one period for a cycle.
- `look.theme`, `look.element` (or `null`), `look.backdrop` describe the stage. `style`, if present, is the
  requested sheet style including any variant or overrides. `play.seed`, `intensity`, `params`, `text`, `scale`,
  `speed` and optional `unit` (game units for a floor) record the play. Do **not** apply scale or speed a second
  time. The samples already include styling, motion, part clocks, release, authored callbacks and the chosen seed.
- `cell` is a suggested square preview width in pixels, `pivot.{x,y}` its origin from top left, `pixelsPerUnit`
  its scale. Final positions and axes are relative to that origin in effect units: right +x, down +y, z retained
  on particles and lights. A host pixel is `origin + position * unit`. Colours are straight RGB in 0–1 units;
  preserve values above one until compositing if supported. Numeric sample components round to 0.0001.
- `timeline` uses **game seconds**. `starts[i]` is inclusive until `starts[i+1]` or `length`; `times[i]` is
  the sample centre. Default `fps` is 30 for smooth motion, overridable up to 120. A stepped style uses its own
  fps times play speed, including its held final drawing. A fractional number of frames per loop is rounded to
  a whole count and spaced equally. A brief particle between samples can disappear. Increase fps for fast motion.
- `timeline.sections` contains `once` or optional `intro`, then `loop` and `outro`. Each has `from` (zero-based
  frame), `count`, `start`, `duration`, `repeat`. `stopAt` is the start of the recorded outro, `release` its
  duration. Both are null for a non-cycle. `periodic` is the sheet planner's assessment, not a seam guarantee;
  null for a non-cycle. The cyclic take hides pre-start births. A planned intro longer than both 10 effect
  seconds and two periods is sampled through two periods or the attack, whichever is longer, then marked
  non-periodic. This avoids minutes of frames for layers declared to last effectively forever. Later changes
  can be absent. Motion, non-repeating simulations and spin can also jump at a loop boundary.
- `events[]` are fired callbacks, ordered by `time`, with `frame` and `section` on this timeline. `type: sound`
  has `name`, `pitch`, `volume`, `loop` and optionally `asset.url`; `sound-stop` ends looping sounds. `feel`
  carries `shake`, `hitstop` (milliseconds), `zoom`. `signal` has `name`, and `standard: true` for optional
  standard cues. Use **only** the manifest's events, not the copies in each fallback sheet.

### Layers in draw order

Every `layers[]` entry has `kind`, `name` (part name or null), `when` (`start` or `stop`), `at` relative to
that trigger, `dur`, `loop`, and `blend` (`mixed`, `normal`, `add`, `multiply`, `screen`). The clock fields
are the layer's authored window in game seconds; particles can outlive emission. `disabled: true` means skip.
For a mixed blend and source opacity `a`, the normal GPU formula is `rgb * a + dst * (1 - a * (1 - add))`.
The reference uses normal below 0.5 and additive otherwise. Lights are returned separately, not painted discs.

**Sprites.** `sprite` is the requested sprite, `shape` the resolved mark name. `soft`, `param` (e.g. ring
thickness) and `outline` come from visible marks. `count` is the slot count, `rate` an optional authored rate,
`emit` the spread of births in game seconds. `speed` converts game seconds to local layer seconds. `from` is the
local spawn region: `shape: point`, `disc` or `ring` with `r`, `arc` with `r,a0,a1`, `box` with `w,h`, or
`line` with `from,to`. Non-lines may have a centre `at`. Angles are radians. Spawn coordinates, `gravity: [x,y]`
(including wind and lift), `drag` and the velocity channels are in the emitter's **local, y-up** coordinates and
local seconds, before final placement. They describe the source, not a second force to apply to sampled positions.
Use final positions for exact sampled paths, including callbacks, bounces and curved motion.

Each `tracks[]` record identifies a visible run of slot `i`: birth `at` and `life` in game seconds, first visible
frame `first`, visible frame `count`, and `curves` in the order of the top-level `channels` list. A slot can have
many runs. Draw only for `0 <= j = frame - first < count`. Each column is a scalar constant, two linear endpoints
(`j / (count - 1)`), or `count` samples indexed by `j`. Linear reduction is within 0.00011 of the rounded samples.
Never interpolate across a missing run. The channels are:

| Channels | Meaning |
| --- | --- |
| `x,y,z` | Final centre, including effect travel and part placement |
| `ux,uy,vx,vy` | Two **half-axes**, not velocity. A local mark point `(s,t)` maps to `centre + s U + t V` |
| `size` | Length of projected V; use both axes for stretch, reflection and rotation |
| `r,g,b,alpha,add` | Colour, opacity and additive fraction |
| `u` | Normalised particle age; a clipped run need not start at zero or reach one |
| `velocityX,velocityY` | Local velocity reported by the live particle callback; not necessarily the derivative of the final path |

**Other data layers.** `samples` is a sparse list of `[frameIndex, value]`; absent means invisible, not held.
`light` values are `{x,y,z,r,g,b,radius,intensity}`. `text` has `text,family,weight,outline` when visible and
values `[x,y,ux,uy,vx,vy,r,g,b,alpha]`. `ribbon` and `trail` values begin with `[alpha,add,soft]`, followed by
repeated `[leftX,leftY,rightX,rightY,r,g,b]` cross-sections. Join adjacent pairs as quads in order. Trails record
the exported path, not the future motion of a game object.

**Baked layers.** `sheet` is a relative [sheet JSON](SPRITE-SHEETS.md) filename, `reason` says why, `shape` may
name the shader. `shape`, `post`, `field`, `sim`, `mesh`, `volume` and picture-textured sprites use this path. Look up a
sheet frame by **time**, not manifest frame number: identical cells may be merged. Use that sheet's pivot and
pixels per unit; the exporter retries clipped layers with the baker's measured margin. `screen: true` maps the
whole square to the viewport, which can stretch a screen shader. For `screen: false` place it at the effect
origin. Draw the sheet's split normal page then its additive page, or the recommended multiply/screen page.
A warp cannot sample the destination scene in a sheet: it records its declared fallback, or a transparent layer
explicitly labelled as such. A baked mesh is a flat view, not geometry. A [volume](VOLUMES.md) records its ordinary shape fallback, not the density grid. Baked layers cannot be independently
resimulated or recoloured like data tracks.

## Mapping to an engine

| Engine module | Portable fields |
| --- | --- |
| Emission and bursts | Layer `when,at,dur,loop,count,rate,emit`; for the recorded take use track `at,life,first,count` |
| Shape | `from.shape`, dimensions, angles, offset or endpoints |
| Velocity over lifetime | Local `velocityX,velocityY`, `gravity`, `drag`, or override position with `x,y,z` |
| Colour over lifetime | `u` against `r,g,b,alpha` |
| Size over lifetime | `u` against `size`, or both half-axes for nonuniform size and rotation |
| Renderer and blend | `shape`, axes, `soft,param,outline`, `blend,add`, strips or the referenced `sheet` |
| Timeline, sound, camera and lighting | `timeline.sections`, `events`, `light.samples` |
