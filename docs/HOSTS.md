# Hosts: OpenVFX in engines it did not write

[Overview](../README.md) · [Integrations](INTEGRATIONS.md)

The effect files are the same in every game. What changes is the host file that connects the player to the engine.
Choose a host by where you want the effect to appear. See [Integrations](INTEGRATIONS.md) for the full setup.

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

### One-script set-up summary

- **Canvas 2D:** `const host = OpenVFX.mountCanvas2D(ctx, { theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS, profile: { maxCover: 0.35 } }); const fx = host.vfx;` — `host.update(dt); host.render();`
- **Other 2D:** `OpenVFX.mountGameOverlay(gameCanvas, { theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS })`, `OpenVFX.mountCanvas(canvas, ...)`, `OpenVFX.mountPhaser(scene.game, { camera: () => scene.cameras.main, ... })`, `OpenVFX.mountPixi(app, ...)`.
- **Three.js:** `const host = OpenVFX.mountThree(THREE, { scene, camera, theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS });` — `host.update(dt)` before `renderer.render(scene, camera)`.

- **Sound:** Silent by default (no `AudioContext` unless `on: OpenVFX.createSynth().callbacks`). Mute: `synth.muted = true`, `volume: 0`, or `sounds: false`.
- **Engine guides:** https://openvfx.ai/engines.md · [Three.js](https://openvfx.ai/engines/three.md) · [Canvas 2D](https://openvfx.ai/engines/canvas2d.md) · [Phaser](https://openvfx.ai/engines/phaser.md) · [PixiJS](https://openvfx.ai/engines/pixi.md)
<!-- guide:one-step:end -->

## At a glance

| Host file | Engine | Where effects are drawn |
| --- | --- | --- |
| `hosts/canvas2d.ts` | Canvas 2D | In the game’s context, at the draw order you choose |
| `hosts/three.ts` | three.js | In the scene, with depth testing and lights |
| `hosts/phaser.ts` | Phaser 3 and 4 | On an overlay above the game canvas |
| `hosts/pixi.ts` | PixiJS 8 | On an overlay above the game canvas |
| `hosts/overlay.ts` | Web page | Over an element or the window |

## Canvas 2D

```ts
const fx = createVfx({ theme: neon, effects: EFFECTS, events: BINDINGS, unit: 48, yDown: true,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, on: synth.callbacks });
const bridge = createCanvas2dBridge();
function frame(dt: number): void {
  fx.update(dt);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  applyCamera(ctx);                 // translate, rotate, scale: the game's own camera
  drawWorld(ctx);
  bridge.draw(ctx, fx);             // reads the context's transform: effects sit in world coordinates
  drawHud(ctx);
}
```

With [`backdrop: 'auto'`](INTEGRATIONS.md#automatic-backdrops), both bridge paths sample the canvas before
drawing the effects, through the same camera. No extra scene provider is needed. Set `backdropIntervalMs` on
`createVfx` (default 200 ms, range 100–250 ms of game time). Plays share a 10 KiB snapshot. The first read
and Canvas 2D fallback reads are synchronous; the WebGL2 bridge normally collects refreshes on a later draw.
At 1280 × 720, bridge frames starting a read averaged 10.1 ms versus 6.2 ms without a new read in the
[WebGL2 timing test](INTEGRATIONS.md#automatic-backdrops).

In the pixel theme the bridge’s camera zoom also enlarges art pixels. Overlays keep them one screen pixel. Copying the WebGL picture into a 2D canvas costs a readback. See [Canvas 2D fallback](INTEGRATIONS.md#a-canvas-2d-game).

To show [effect lights](INTEGRATIONS.md#lighting-a-canvas-2d-game), pass `lights: true` to both `createVfx` and
`createCanvas2dBridge`. Add `sceneImage: true` to the player to brighten the game under those lights. Without a
scene, only the halo around bright effects is drawn. Both paths accept `createCanvas2dBridge({ lights: { bloom: 0.65,
relight: 1 } })`. Set either amount to zero to turn that part off.

## three.js, 3D and 2D

For a three.js game, start with the one-script `/bundle.js` setup above ([Three.js engine guide](https://openvfx.ai/engines/three.md)).
The TypeScript host example below is for projects keeping local source (`vfx.mjs add`):

```ts
const fx = mountThree(THREE, { scene, camera, theme: neon, effects: EFFECTS, events: BINDINGS, lights: true,
  reducedMotion, on: synth.callbacks });
// 2D game with an orthographic camera, one unit per pixel:
// mountThree(THREE, { scene, camera, unit: 48, ground: 'screen', depthTest: false, renderOrder: 1000, ... })
function frame(dt: number): void {
  fx.update(dt);                    // before renderer.render
  renderer.render(scene, camera);
}
```

Pass `object: mesh` to `play` or `cue`, or in the shared options of `compose` or `sequence`. Each effect follows the
world box centre (`base` for ground layers and feet-up dissolves); choose `center`, `base` or `top` explicitly with
`anchor`. The starting box sets the fit: the dissolve covers both width and height, the ice block fits the larger
of the two, and a spherical shield encloses the corners. Otherwise the full effect spans 2.5 times the larger of
width and height, leaving room for stray particles. `fit` and `scale` multiply that size. With depth correction
on, camera-facing layers are tested at least a box radius nearer the camera to clear the target's surface. This
extra bias is off on Lite and never applies to point plays.

Only `death` and `destruction` default to the target's material colours. Set `tint: true` or `tint: false` in the
object options to override this. A play's `colors`, `element` or `theme` takes precedence. `hide: true` hides the
target at play start; a signal name hides it on that signal without replacing `onSignal`. Only the game shows it
again or removes it.

With `webgl: renderer`, `hide: { on: 'gone', wipe: 'up' }` clips away the target from the bottom of its starting
world box to the top as the play approaches `gone`. Use `'down'` to start at the top. The plane follows the target.
The host uses temporary material copies, so other objects sharing the originals stay intact. The signal hides the
target and restores its materials; stopping or clearing first restores them without hiding it. Without `webgl` or
a known signal time, the host just waits for the named signal to hide the target.

```ts
fx.vfx.play('death.dissolve', { object: { target: enemy, hide: { on: 'gone', wipe: 'up' } } });
```

Baked flight paths are optional. `vfx.mjs add` records complete `.json` and `.bin` pairs in `vfx/paths/`, including
any you add with `--path sparks`. At higher quality the three.js host requests only those paths by default. To use
a different directory, pass `paths: '/my/paths'` to `mountThree`.

Use `WebGLRenderer`, not `WebGPURenderer`. Warps draw their fallback.

## Phaser 3 and 4

```ts
create() {
  this.fx = mountPhaser(this.game, { camera: () => this.cameras.main, theme: neon, effects: EFFECTS,
    events: BINDINGS, unit: 48, reducedMotion, on: { ...synth.callbacks, feel: (e) => {
      if (!reducedMotion) this.cameras.main.shake(100 + 300 * e.shake, 0.012 * e.shake);
    } } });
  this.fx.vfx.cue('hit.heavy', { x: enemy.x, y: enemy.y });   // world coordinates, like the sprites
}
```

Phaser's loop drives it: the effects advance on `poststep` and draw on `postrender`, with the camera matrix of the
frame just drawn (`matrixCombined` in Phaser 4, `matrix` plus scroll in Phaser 3), so they never trail the sprites.
Effects are above the whole game canvas, HUD
included; Phaser filters and `renderer.snapshot` do not see them; warps draw their fallback. When resizing a
`Scale.FIT` game, use `scale.setGameSize`, and call `scale.getParentBounds()` first if the parent just changed:
`scale.resize` keeps the old aspect ratio and stretches the canvas (the overlay follows that stretch too). Following
camera shake is in the code path but not checked by pixels, because Phaser's shake is random per frame.

## PixiJS 8

```ts
const app = new Application();
await app.init({ width, height, resolution: Math.min(2, devicePixelRatio), autoDensity: true });
const world = app.stage.addChild(new Container());   // the camera: position, scale, rotation, pivot
const fx = mountPixi(app, { world: () => world, theme: neon, effects: EFFECTS, events: BINDINGS, unit: 48,
  reducedMotion, on: synth.callbacks });
fx.vfx.cue('pickup.coin', { x: coin.x, y: coin.y, text: '+10' });   // the world container's coordinates
```

`app.ticker` drives the clock; the effects draw after each PixiJS render of the screen, through the container's
`worldTransform`.
Limits: as Phaser's. Only the WebGL renderer was checked; WebGPU and Canvas renderers are untested. A shared
context (a `RenderContainer` plus `renderer.resetState()`) would let effects sit between containers on WebGL only;
it is not built.

## A web page with no game

```ts
const page = mountPageOverlay({ theme: neon, effects: EFFECTS });   // fixed, covers the window, clicks fall through
page.start();
const r = button.getBoundingClientRect();
page.vfx.play('pickup.coin', { x: r.left + r.width / 2 + scrollX, y: r.top + scrollY });   // page coordinates
// or over one element (a canvas, an image, a div), in its own CSS pixels:
const fx = mountGameOverlay(element, { theme: neon, effects: EFFECTS });
fx.start();
```

An effect on an element in the
page flow stays on it while the page scrolls; on a canvas inside a scrolling box while the box scrolls; on a
`position: fixed` canvas while the page scrolls (the overlay becomes fixed too); and an effect played in page
coordinates with `mountPageOverlay` moves with the page when it scrolls during play. Clicks reach the covered
canvas and a button under the page overlay; the overlay follows an element's resize on the next frame. Limits: the
overlay is the element's next sibling, so inside a scrolling box that is not positioned it is not clipped by the box
(the check measures the spill) and it is re-aligned by script once per frame; a page overlay follows scrolling on
the next animation frame, not on the compositor's.

## Overlay or shared context

An overlay is a second canvas over the game's. It needs nothing from the engine but the canvas and a camera, works
whatever the engine draws with, cannot disturb the engine's GL state (the state-leak check shows the game's picture
unchanged), and skips drawing while no effect plays (it still reads the game canvas's box every frame). What it cannot do is put effects between
the game's layers, so the HUD is under them, or run them through the engine's filters. Drawing inside the engine
(three.js meshes, the Canvas 2D bridge) gives correct draw order and depth, but needs a context OpenVFX can draw in.
Phaser 3.90 and 4.2 both create WebGL1 contexts and OpenVFX needs WebGL2, so Phaser gets the overlay. PixiJS could
share a WebGL2 context, but not a WebGPU or Canvas one, so it gets the overlay too.
