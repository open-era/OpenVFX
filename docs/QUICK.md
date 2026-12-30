# OpenVFX · Canvas 2D quick start

<!-- guide:one-step:start -->
**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

## Canvas 2D set-up

1. Search once for all effects (`find_effects` at `https://openvfx.ai/mcp` or `GET https://openvfx.ai/api/search?format=code&engine=canvas2d&q=explosion&q=portal&look=dark+painterly+teal`) and for CC0 art/audio (`find_assets` or `GET https://openvfx.ai/api/assets/search?format=code&view=side&same_style=1&q=knight+hero&q=goblin+enemy&q=bow+shot+sound&q=battle+music`).
2. Paste the returned `/bundle.js` script tag (or inline it inside `<script>` for offline `file://` HTML) and mount once:

```html
<canvas width="640" height="360"></canvas>
<script src="https://openvfx.ai/bundle.js?effects=explosion.blast&engine=canvas2d"></script>
<script>
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const host = OpenVFX.mountCanvas2D(ctx, {
    theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS, profile: { maxCover: 0.35 },
  });
  const fx = host.vfx;
  fx.play('explosion.blast', { x: 320, y: 180, radiusPx: 140 });
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    host.update(dt);
    host.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
</script>
```

For CC0 sprites, animations and audio in the same Canvas 2D loop, load the returned `/api/assets/bundle?...&format=js` script and call `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`.
<!-- guide:one-step:end -->

## Notes

- **Theme:** Pick the theme that matches your game (`OpenVFX.toon`, `OpenVFX.pixel`, `OpenVFX.neon`, `OpenVFX.cinematic`, `OpenVFX.ink`, `OpenVFX.storybook`, `OpenVFX.anime`, `OpenVFX.grim`), or pass `look` to search.
- **Draw order:** draw your world, call `host.update(dt); host.render();` (`dt` in seconds), then draw the HUD. `mountCanvas2D` inherits `ctx`'s current camera transform.
- **Pause, clear & loops:** set `host.paused = true` to freeze effects, `fx.clear()` on restart, and `hold: 2` or `handle.stop()` later when a looping effect ends.
- **Sound:** Silent by default (no `AudioContext` unless `on: OpenVFX.createSynth().callbacks`). Mute: `synth.muted = true`, `volume: 0`, or `sounds: false`.
- **Headless tests:** Drive the game with a fixed-step function in headless tests (faster than real time) instead of waiting for a bot to play in real time.
- **Guides:** [llms.txt](https://openvfx.ai/llms.txt) · [assets/llms.txt](https://openvfx.ai/assets/llms.txt) · [Canvas 2D guide](https://openvfx.ai/engines/canvas2d.md) · [Integrations](INTEGRATIONS.md)
