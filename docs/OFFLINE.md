# OpenVFX for offline browser games

<!-- guide:one-step:start -->
## Fastest offline route (single-file HTML, zero network requests)

**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

1. **Effects:** search once via MCP `find_effects` at `https://openvfx.ai/mcp` or `GET https://openvfx.ai/api/search?format=code&engine=canvas2d&q=explosion&q=portal&look=dark+painterly+teal`, then save the returned `/bundle.js` script and paste it inside `<script>...</script>`:
   ```sh
   curl -fsSL --retry 3 --retry-all-errors "https://openvfx.ai/bundle.js?effects=explosion.blast,pickup.coin&engine=canvas2d" -o vfx.js
   ```
2. **CC0 art, plain GLB 2.0 3D models and audio (OpenAssets):** search once via MCP `find_assets` or `GET https://openvfx.ai/api/assets/search?format=code&view=side&same_style=1&q=knight+hero&q=goblin+enemy&q=bow+shot+sound&q=battle+music`, then save the returned `/api/assets/bundle?...&format=js` script and paste it inside `<script>...</script>`:
   ```sh
   curl -fsSL --retry 3 --retry-all-errors "https://openvfx.ai/api/assets/bundle?ids=knight:pack/a,bow:pack/b&format=js" -o assets.js
   ```
   Use its ready lines offline from `file://`: `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`. Guides: https://openvfx.ai/llms.txt, https://openvfx.ai/assets/llms.txt, https://openvfx.ai/assets/model.md
<!-- guide:one-step:end -->

## Prebuilt registry mirror (alternative)

A page opened from disk can also load prebuilt classic scripts from `vendor/` beside your HTML file.
Pick one of these two mirror setups.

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
