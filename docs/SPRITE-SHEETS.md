# Sprite sheets

For engines that cannot run the player, a sheet records a single play as a PNG atlas, frame data and events.
Start with an existing sheet and its image files. The examples below are readers, not exporters.
For editable particle tracks see [portable effects](PORTABLE.md). For textures on live particles rather than
recordings of a whole effect, see [flipbooks](FLIPBOOKS.md).

## The sheet JSON (`"format": "openvfx-sheet", "version": 1`)

`schema/sheet.schema.json` is the full schema. These are the fields a game uses:

| field | meaning |
|---|---|
| `effect` | `id`, `title`, `category`, `timing` (`once`, `loop`, `sustain`), `duration`, `extent`, `center`. For a combo, `id` is the combo's name and `category` is `combo`. |
| `combo` | combos only: the combo as given (`name`, `steps`, `chain`, `style`) and its `members`: each effect's `start`, `duration`, `intensity` and `params` in the sheet |
| `look`, `play` | theme, element, backdrop; seed, intensity, params, text: what was recorded. With a style, `play` holds the final intensity and params, and with a floor, `unit`: the `--unit` it was baked for. |
| `style` | restyled sheets only: the style as it was given, with `theme` as a theme id and `variant` as a name or a list of names. Giving it to `play()` in the library plays the same effect. |
| `blend` | when the style sets one for the whole effect: `normal`, `add`, `multiply` or `screen`. |
| `bakeable`, `reason` | `false` with a reason when the effect cannot live in a cell. Such a sheet has no frames. |
| `fps`, `stepped` | the bake rate; `stepped` is true for themes that hold each drawing (toon, pixel) |
| `frameCount`, `columns`, `rows`, `cell`, `padding` | the grid. Cells are uniform and padded, and nothing is trimmed. |
| `frames[]` | `name` (`<id>/0000`, or `<combo name>/0000`), `page`, `x`, `y`, `section`, `t` (the effect age drawn), `start`, `duration` (seconds), `grid`, `held` (how many identical frames were merged into this one) |
| `frames[].lights` | optional: an array of active point lights, empty when no lights are on |
| `sections` | `once`, or `intro`, `loop`, `outro`: `from`, `count`, `start`, `duration`, `repeat` |
| `length`, `stopAt`, `loop` | sheet length; for looping effects, when stop is called, and `loop.period`, `loop.resampled`, `loop.periodic`, `loop.plan` (why the loop starts where it does), and `loop.repeats` when the loop repeats inside itself (see Loops that repeat inside themselves) |
| `pivot` | the effect's origin in the cell: `x`, `y` in pixels from the cell's top-left, and `u`, `v` from 0 to 1 |
| `pixelsPerUnit`, `unitsPerCell` | sheet pixels per effect unit. Draw at `scale = yourPixelsPerUnit / pixelsPerUnit`. |
| `framing` | the extent, centre and margin the cell was sized from. Restyled sheets add `styled`: what the cell holds in units around the pivot (`center`, `half`), which is the declared square as the style draws it, together with that square moved, turned and stretched with each moved part. |
| `recommended`, `images` | `premultiplied`, `straight`, `split` (`normal` plus `add`), and `multiply` or `screen` when the sheet's blend is one of those: pages, blend, import advice, and the measured `error` of the straight image. `recommended` is `premultiplied`, `split` for a sheet of only added light (`blend: "add"`), or `multiply` or `screen` for those blends. |
| `events[]` | `type` (`sound`, `sound-stop`, `feel`, `signal`), `time`, `frame`, `section`, and the event's values (`name`, `pitch`, `volume`, `loop`, `shake`, `hitstop` in ms, `zoom`). A sound the style swapped for the game's own audio carries `asset.url`. |
| `omitted[]` | what the cell cannot hold: whole-screen layers (tints, flashes, wipes), screen warps, lights, each with its time and the reason. In restyled sheets a light has `gain` and a screen layer has `opacity`: what the style multiplies it by. In a combo each carries the `effect` it belongs to. |
| `notes[]` | anything the bake changed or could not do: an ignored `--fps`, merged frames, a moving effect, a loop that cannot repeat exactly, and for a style its variant, its speed, its art's frame rate, its grown cells, held values and unknown part names |

The atlas files are TexturePacker "JSON Hash": `frames` keyed by `<id>/0000`, each with `frame`, `rotated: false`,
`trimmed: false`, `spriteSourceSize`, `sourceSize` and the `pivot`, and `meta` holding the image, size and format.
Phaser's `this.load.atlas(key, png, atlasJson)` reads them directly.

### Timing

A sheet can include [standard timing events](INTEGRATIONS.md#standard-timing-events)
as `type: "signal"` with `standard: true`. The original signals remain untagged. For example, `hit` and the standard
`impact` both occur at 0.42 s on the default bolt. Listen to one stream to avoid reacting twice. Times include the
play speed. `end` is at the end of the last frame, after the outro for a held effect. Repeat cues in the loop section
with that section. A combo carries each member's cues. Sheets without frames list times only. Leave the flag out
for the original event list.

- **Sampling.** Each frame shows the middle of its interval. In stepped themes the player itself draws each frame,
  at the middle of the theme's step. It holds the effect's age there, but moves the origin with real time
  (`core/player.ts`, `originAt`). The last step of a one-shot can end early, at the duration. That frame is sampled
  just inside the step, because the game shows it there too.
- **Durations.** Every frame has its own `duration`. A run of identical frames is merged into one longer frame
  (`held`), and a section ends exactly on its time.
- **Loops.** The intro runs until the loop can start. That is the latest of the attack, the end of one-off start
  layers, and the time particle streams take to fill. This start is rounded up to the frame grid. Then comes exactly
  one period, and then the outro, from `stopAt` for the release time. Played intro, loop, loop, …, outro, the sheet
  matches the live effect held for that long and then stopped. If the period is not a whole number of frames at that
  fps, the loop frames are spread evenly over it (`loop.resampled: true`, `grid: false`) so the loop still closes.
- **Loops with a seam.** A simulation never repeats exactly, nor does an effect that travels, nor a layer whose own
  period does not divide the loop. The bake marks such a loop `loop.periodic: false` with the reason in `loop.plan`,
  and the loop-seam check reports a warning, not a pass. `signature.gravity-of-sparks` is one: its last-to-first loop
  step is 2.9 levels against 1.3 between neighbours in neon.
- **Loops that repeat inside themselves.** A sheet of a loop is drawn in the player's seamless mode. There each
  generation of a particle stream (and each run of a layer with its own shorter loop) takes its turn over the
  effect's period, so the loop repeats only with the effect. That needs the stream's longest life, or the layer's
  loop, to divide the period a whole number of times; one that does not is drawn alike every generation, and when
  every layer drawn repeats sooner than the period, the loop is several identical runs. The bake measures this on
  the drawn frames, records the length of a run as `loop.repeats`, and says so in `notes`; the loop-variety check
  reports a warning.

### Light curve

When light data is present, a frame can include lights sampled at the same instant as the pixels. For example,
a frame might contain this field:

```json
{"lights":[{"x":0,"y":-12,"z":0,"r":0.25,"g":0.85,"b":1,"radius":84,"intensity":2.4}]}
```

- `x`, `y`, `z` are offsets from the **pivot**, not the corner of the atlas. Positions and `radius` are in cell
  pixels, right and down positive. The 2D bake has `z` zero. In a y-up world use `(x, -y, z) / pixelsPerUnit`
  and `radius / pixelsPerUnit`, then apply the sprite's transform. A light can reach past the edge of the cell.
- `r`, `g`, `b` are the core's screen colour channels from 0 to 1. `intensity` is brightness, not alpha: 1 is
  torch-like, 3 is a blast, and larger values are possible. Adjust the gain for your engine's lighting model.
  Colour, scale, fades, part settings and the style's `light` multiplier are already applied.
- Replace the active lights when the frame changes. `[]` means turn them all off. The list may change length;
  indices are not persistent light IDs. For sheets without light data there is no `lights` field. The PNGs do not light the
  scene, so `omitted` still lists the light declarations. Do not apply their gain a second time.
- A hold merges frames only when their lights also match. A one-off light can extend the intro. Use the full
  `sections.loop` for playback: `loop.repeats` describes repeated **pixels**, not necessarily repeated lights.
  Changing lights can split an outro hold and change frame counts, atlas layout and PNG bytes. The filenames
  are unchanged, so keep different takes in separate directories.

## Transparency

The library draws with one premultiplied blend, `(ONE, ONE_MINUS_SRC_ALPHA)`. Glow marks carry an "additive share",
so a glowing pixel's colour is brighter than its alpha, and in pure light the alpha is 0 while the colour is not. A
straight-alpha PNG cannot store that pixel. Here are three options:

- **Premultiplied (recommended).** The rendered bytes, unchanged. Draw them with `(ONE, ONE_MINUS_SRC_ALPHA)` and do
  not premultiply them again on import. This is exact.
- **Split.** `normal` is straight alpha and holds the colour that fits under the alpha (`min(c, a)`). `add` is opaque
  and holds the light beyond that (`c − min(c, a)`), drawn on top with an additive blend. This is exact in any
  engine that has normal and additive blends, at the cost of two sprites per effect.
- **Straight.** `a' = max(a, r, g, b)` and `rgb' = c · 255 / a'`. Over black this is exact. Over anything brighter,
  glow pixels now hide `(a' − a)` of the background, so glows read as darker halos on light backgrounds.

## Playing a sheet in Phaser

See the [Phaser player](../examples/sprite-sheet/) for a complete example.

```ts
// preload
this.load.atlas('strike', 'lightning.strike.neon.premultiplied.png', 'lightning.strike.neon.premultiplied.atlas.json');
this.load.json('strike-sheet', 'lightning.strike.neon.json');

// create: Phaser premultiplies images as it uploads them; this one already is, so upload it again as it is.
for (const src of this.textures.get('strike').source) {
  const w = src.glTexture!;
  w.pma = false;
  w.update(src.image ?? undefined, src.width, src.height, w.flipY, w.wrapS, w.wrapT, w.minFilter, w.magFilter, w.format);
}
const sheet = this.cache.json.get('strike-sheet');
const range = sheet.sections.once;
this.anims.create({
  key: 'strike',
  frames: sheet.frames.slice(range.from, range.from + range.count)
    .map((f) => ({ key: 'strike', frame: f.name, duration: f.duration * 1000 })),
});
this.add.sprite(x, y, 'strike')
  .setOrigin(sheet.pivot.u, sheet.pivot.v)        // the effect's origin lands on (x, y)
  .setScale(UNIT / sheet.pixelsPerUnit)           // UNIT: your screen pixels per effect unit
  .setBlendMode(Phaser.BlendModes.NORMAL)         // NORMAL is (ONE, ONE_MINUS_SRC_ALPHA)
  .play('strike');
```

- **Frame durations.** In both versions, a frame's `duration` replaces the animation's frame time. It is not added
  to it (`Animation.js`: `currentFrame.duration || msPerFrame`). Do not pass `play()` a `frameRate` that differs
  from the animation's own, because Phaser then ignores the per-frame durations.
- **The premultiplied re-upload needs the WebGL renderer.** With Phaser's Canvas renderer, use the straight image.
- **Split pair.** Draw `normal` with NORMAL, then `add` on top with `Phaser.BlendModes.ADD`. In both versions ADD is
  `(ONE, DST_ALPHA)`, which is purely additive only over an opaque canvas (the usual case, and what was tested).
- **Multiply and screen sheets (untested in Phaser).** Load `images.multiply` or `images.screen` and draw it with
  `Phaser.BlendModes.MULTIPLY` or `Phaser.BlendModes.SCREEN`. In the WebGL renderer these are
  (DST_COLOR, ONE_MINUS_SRC_ALPHA) and (ONE, ONE_MINUS_SRC_COLOR), which are the recorded factors for an opaque
  image. The images are opaque, so premultiplying them on upload changes nothing.
- **Loops.** Create one animation per section. Play `intro`, `chain('loop')` with `repeat: -1`, and to stop,
  `chain('outro')` then `stopAfterRepeat(0)`. The outro was baked from the end of a loop pass, so finish the pass.
  `examples/sprite-sheet/main.ts` does this.
- **Events.** Fire each event when its `frame` first shows (`ANIMATION_START` and `ANIMATION_UPDATE`, comparing
  `frame.textureFrame` with `frames[e.frame].name`). `feel.shake` maps to `cameras.main.shake(100 + 300 * shake,
  0.012 * shake)` as in the library's Phaser host. `feel.hitstop` is in milliseconds. `sound-stop` ends the looping
  sounds the play started.

## Unity and Godot: UNTESTED

Two dependency-free examples read the sheet JSON and PNG atlas pages. Neither has been run in its engine.
The sheet already has each atlas rectangle (`page`, `x`, `y`, `cell`), so the players do not need the duplicate
TexturePacker JSON. Both keep each frame's duration, send events once per play at their sheet times, and drive
one light from the brightest active sample. Listen before starting playback to catch events at time zero.

- [Godot 4 scene script and setup](../examples/sprite-sheet-godot/README.md): a `Node2D` creates an
  `AnimatedSprite2D` from the premultiplied pages and a `PointLight2D`. Connect `sheet_event` and `finished`.
- [Unity component and setup](../examples/sprite-sheet-unity/README.md): `OpenVfxSheet` uses `SpriteRenderer`
  with the straight-alpha pages and an optional child point `Light`. Subscribe to `SheetEventFired` and `Finished`.

For whole-effect `add`, both examples use the split add pages instead; follow the setup in each README.
Both reject `multiply` and `screen` sheets rather than playing them with a normal blend.

For `loop`, `sustained` and `reactive` sheets, the examples play the intro once if present and repeat the loop.
Call `release()` (Godot) or `Release()` (Unity) to finish the current pass and play the outro. Releasing in the
intro finishes that section and goes directly to the outro. A one-shot needs no release.

For manual import or an exact blend instead of Unity's straight-alpha example:

- **Unity (untested).**
  - Import the premultiplied PNG as a Sprite (Multiple).
  - Turn "Alpha Is Transparency" off: it rewrites colour under transparent pixels, which is where pure glow lives.
  - Slice with the Sprite Editor's "Grid By Cell Size": cell = `cell`, offset = `padding`, padding = `padding`.
  - Set a custom pivot of (`pivot.u`, `1 − pivot.v`), because Unity's pivot origin is bottom-left.
  - Set Pixels Per Unit to `pixelsPerUnit`, so one Unity unit is one effect unit.
  - Draw with a material whose shader blends `Blend One OneMinusSrcAlpha`. The default sprite shader assumes
    straight alpha.
  - In a Linear colour-space project, blending happens in linear light, so results will differ from these
    gamma-space measurements by an unmeasured amount.
- **Godot 4 (untested).**
  - In the texture import options, turn "Fix Alpha Border" off and "Premult Alpha" off.
  - Use `AtlasTexture` regions or `SpriteFrames` built from the atlas rectangles. `hframes`/`vframes` do not
    account for padding.
  - Give the sprite a `CanvasItemMaterial` with blend mode "Premult Alpha".
  - Set `centered = false` and `offset = -pivot`, and scale by your pixels per unit / `pixelsPerUnit`.
- **Either engine (untested).** The split pair needs one normal-blend sprite and one additive sprite (`Blend One One`,
  or Godot's "Add") drawn above it.
