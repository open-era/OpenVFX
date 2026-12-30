# OpenVFX · Three.js quick start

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

## Three.js set-up

1. Search once for all 3D effects (`find_effects` with `engine: "three"` or `GET https://openvfx.ai/api/search?format=code&engine=three&q=explosion&q=shield`) and for plain GLB 2.0 3D models & audio (`find_assets` with `view: "3d"` or `GET https://openvfx.ai/api/assets/search?format=code&view=3d&same_style=1&q=knight+hero&q=explosion+sound`).
2. Load the returned `/bundle.js?effects=...&engine=three` script (inline in `<script>` for offline games) and mount once:

```html
<script src="https://openvfx.ai/bundle.js?effects=explosion.blast&engine=three"></script>
<script>
  // Use your existing THREE, scene, camera and renderer. Pass look to search to match your art style.
  const host = OpenVFX.mountThree(THREE, {
    scene, camera, theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS, profile: { maxCover: 0.35 },
  });
  const fx = host.vfx;
  fx.play('explosion.blast', { x: 0, y: 1, z: 0, radius: 3 });
  // In your animation loop before renderer.render(scene, camera):
  // host.update(dt);
</script>
```

For CC0 3D models (plain GLB 2.0, no Draco decoder needed) and audio, load the returned `/api/assets/bundle?...&format=js` script and use `await Assets.ready;`, `Assets.model(THREE, 'knight', { height: 1.8, anim: 'idle' })`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')` — see [https://openvfx.ai/assets/model.md](https://openvfx.ai/assets/model.md).
<!-- guide:one-step:end -->

## Notes

- **Theme:** Pick the theme that matches your game (`OpenVFX.toon`, `OpenVFX.pixel`, `OpenVFX.neon`, `OpenVFX.cinematic`, `OpenVFX.ink`, `OpenVFX.storybook`, `OpenVFX.anime`, `OpenVFX.grim`), or pass `look` to search.
- **Loop & coordinates:** call `host.update(dt)` after moving the camera and before `renderer.render(scene, camera)`. World units are metres (`y` up, `unit: 1`). Keep the `radius` values returned by search.
- **Follow a mesh:** pass `object: heroMesh` to `fx.play(...)` so an effect follows and fits the character.
- **Sound & camera feel:** Silent by default (no `AudioContext` unless `on: OpenVFX.createSynth().callbacks`). Mute: `synth.muted = true`, `volume: 0`, or `sounds: false`. Wire `OpenVFX.createFeel({ shake: 0.3 })` if you want camera shake and hit-stop.
- **Optional shader pre-warm / dissolve wipe:** pass `webgl: renderer` to `mountThree` only if you need upfront `await host.warmed` or mesh dissolve clipping (`hide: { on: 'gone', wipe: 'up' }`).
- **Headless tests:** Drive the game with a fixed-step function in headless tests (faster than real time) instead of waiting for a bot to play in real time.
- **Guides:** [llms.txt](https://openvfx.ai/llms.txt) · [Three.js guide](https://openvfx.ai/engines/three.md) · [Assets.model 3D API](https://openvfx.ai/assets/model.md) · [Integrations](INTEGRATIONS.md)
