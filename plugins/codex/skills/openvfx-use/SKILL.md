---
name: openvfx-use
description: Add OpenVFX visual effects and CC0 OpenAssets art, 3D models and audio to a browser game via one keyword search and one script bundle (Canvas 2D, WebGL2, Three.js, Phaser, PixiJS). Write simple sparks, flashes, rings and shapes yourself; use the library for what is hard to make well.
license: Zlib
---

# Use OpenVFX and OpenAssets in a game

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
<!-- guide:one-step:end -->

## 1. Search and load

- **MCP (`https://openvfx.ai/mcp`, no sign-in):** call `find_effects` once (`engine`: `canvas2d, webgl, three, phaser, pixi`, `look`, `char`) and `find_assets` once (`view`: `side|top-down|isometric|front|3d`, `same_style: true`). Use `get_effect` for one effect's params, variants and parts.
- **HTTP fallback:**
  - Effects: `GET https://openvfx.ai/api/search?format=code&engine=canvas2d&q=explosion&q=portal&look=dark+painterly+teal` -> one `/bundle.js` script, mount block and `fx.play(...)` lines.
  - Assets (226,000+ CC0 1.0, plain GLB 2.0, no Draco decoder): `GET https://openvfx.ai/api/assets/search?format=code&view=side&same_style=1&q=knight+hero&q=goblin+enemy&q=bow+shot+sound&q=battle+music` -> one `/api/assets/bundle?...&format=js` script and `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`.
- **Offline HTML:** save each script (`curl -fsSL --retry 3 --retry-all-errors "<URL>" -o vfx.js`) and paste it inside `<script>` (works from `file://`, zero network requests).

## 2. Mount, loop & sound

Pick the theme that matches your game (`OpenVFX.toon`, `OpenVFX.pixel`, `OpenVFX.neon`, `OpenVFX.cinematic`, `OpenVFX.ink`, `OpenVFX.storybook`, `OpenVFX.anime`, `OpenVFX.grim`), or pass `look` to search.

- **Canvas 2D:** `const host = OpenVFX.mountCanvas2D(ctx, { theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS, profile: { maxCover: 0.35 } }); const fx = host.vfx;` — `host.update(dt); host.render();`
- **Other 2D:** `OpenVFX.mountGameOverlay(gameCanvas, { theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS })`, `OpenVFX.mountCanvas(canvas, ...)`, `OpenVFX.mountPhaser(scene.game, { camera: () => scene.cameras.main, ... })`, `OpenVFX.mountPixi(app, ...)`.
- **Three.js:** `const host = OpenVFX.mountThree(THREE, { scene, camera, theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS });` — `host.update(dt)` before `renderer.render(scene, camera)`.

- **Loop & control:** `host.start()` or `host.update(dt); host.render();` (`dt` s). `host.paused = true`; `fx.clear()` on restart; loops use `hold: 2` or `handle.stop()` later (never right after `play()`).
- **Coords & size:** keep the `radiusPx` (2D CSS px, `y` down, `unit: 48`) or `radius` (3D metres, `y` up, `unit: 1`) from search.
- **Sound & accessibility:** Silent by default (no `AudioContext` unless `on: OpenVFX.createSynth().callbacks`). Mute: `synth.muted = true`, `volume: 0`, or `sounds: false`. Pass `reducedMotion`, keep `flashSafe` on, and pass `backdrop: 'light'` over bright scenes.
- **Headless tests:** Drive the game with a fixed-step function in headless tests (faster than real time) instead of waiting for a bot to play in real time.

## 3. Reference & special cases

- Guides: [openvfx.ai/llms.txt](https://openvfx.ai/llms.txt) · [assets/llms.txt](https://openvfx.ai/assets/llms.txt) · [Engines](https://openvfx.ai/engines.md) · [3D Assets.model](https://openvfx.ai/assets/model.md) · [Other formats](https://openvfx.ai/assets/alternatives/)
- Styling, combos, feel, sound & themes: [docs/INTEGRATIONS.md](https://github.com/open-era/OpenVFX/blob/main/docs/INTEGRATIONS.md) · Headless probe: [docs/TESTING.md](https://github.com/open-era/OpenVFX/blob/main/docs/TESTING.md)
- **Only if this is your case:** TypeScript source (`vfx.mjs add`): [docs/REGISTRY.md](https://github.com/open-era/OpenVFX/blob/main/docs/REGISTRY.md) · Unity/Godot sprite sheets: [docs/SPRITE-SHEETS.md](https://github.com/open-era/OpenVFX/blob/main/docs/SPRITE-SHEETS.md) · Adding to the library: [contributor guide](https://openvfx.ai/prompts/build-an-effect.md)
