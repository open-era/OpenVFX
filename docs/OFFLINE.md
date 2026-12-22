# OpenVFX for offline browser games

A page opened from disk can load classic scripts directly. Put the scripts in `vendor/` beside your HTML file.
Pick one of these two setups.

- **One file.** Load `vendor/openvfx.all.js` for the entire catalog. Select IDs before creating the player
  so it prepares only the shaders you need. The example below uses this setup.
- **Small download.** Replace that script tag with `vendor/openvfx.js` followed by one script per effect.
  The ID `category.name` maps to `vendor/classic/effects/category/name.js`. For the example, load
  `vendor/classic/effects/explosion/blast.js` after the runtime. The rest of the example stays the same.

## Canvas 2D with sound

```html
<canvas id="world" width="640" height="360"></canvas>
<button id="test">Play effect</button>
<script src="vendor/openvfx.all.js"></script>
<script>
const ctx = document.querySelector('#world').getContext('2d');
const V = OpenVFX, audio = V.createSynth(), bridge = V.createCanvas2dBridge();
const ids = new Set(['explosion.blast']);
const effects = V.EFFECTS.filter(e => ids.has(e.id));
const fx = V.createVfx({ effects, theme: V.neon, unit: 40, yDown: true, on: audio.callbacks });
bridge.warm(fx);
document.querySelector('#test').onclick = () => {
  audio.resume();
  fx.play('explosion.blast', { x: 320, y: 180, colors: ['#ff6240', '#ffe678'], scale: 1.2 });
};
let last = performance.now();
function frame(now) {
  fx.update(Math.max(0, Math.min((now - last) / 1000, 0.1)));
  last = now;
  ctx.fillStyle = '#102034';
  ctx.fillRect(0, 0, 640, 360);
  bridge.draw(ctx, fx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
</script>
```

In an existing game, reuse its context and loop. Call `fx.update(dt)` once per frame with seconds.
Draw the world, call `bridge.draw(ctx, fx)` under the same camera transform, then draw the HUD.
The bridge uses WebGL2 when available. If the browser blocks it or the context is lost during play,
the bridge draws a simpler Canvas 2D version for the rest of its lifetime. The player keeps its current effects.
Scene distortion needs WebGL2 and `sceneImage: true`. Set `unit` to about one character width in world units.

- Add every effect you use to `ids`. Play a selected ID with `fx.play(id, { x, y })`.
  Use `colors` (hex or a list), `scale`, `speed`, `intensity`,
  `opacity` and `reducedMotion` per play. Core theme choices are `V.neon`, `V.toon` and `V.pixel`; opt-in themes include `V.cinematic`, `V.ink`, `V.storybook`, `V.anime` and `V.grim`.
- Use `text` for labels, `rotation: Math.atan2(dy, dx)` for direction, `target: [x2, y2]` for a destination.
  For a loop, call `.stop()` on the handle or set `hold` in game seconds from the delayed start.
  Use `offset` to start partway through the effect without shortening the wait or the hold.
- Effects include sound cues. Call `audio.resume()` on a click, tap or keypress. Set `audio.muted` to mute,
  or omit the synth and `on` for silence. Use `fx.clear()` to end all plays on a reset.
- `V.EFFECTS.find(e => e.id === id)` gives the description in `use`, the available `params` with their ranges,
  and the named `variants`. Pass `params: { ... }` or `variant` to `play` to change them.
- To find IDs in a loaded bundle, run `OpenVFX.EFFECTS.map(e => e.id)` in the browser console.
  Search by keyword with `OpenVFX.EFFECTS.filter(e => e.id.includes('fire')).map(e => [e.id, e.use])`.
