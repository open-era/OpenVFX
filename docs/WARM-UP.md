# Shader warm-up

[Overview](../README.md) · [Integrations](INTEGRATIONS.md)

A browser builds a shader program the first time something is drawn with it, and holds the frame up while it does.
Without a warm-up, the first play of an effect therefore stalls for as long as its programs take to build: on the
machine these numbers come from, between 125 and 525 ms in one frame, depending on the effect (see
[Measured](#measured)). Every drawing host now builds the programs ahead, as it is mounted, so the first play draws
like any later one.

Nothing a game draws changes. The warm-up only moves work from the first play to the moment of mounting.

## For a game

Every drawing host warms up by itself. A game that wants to be sure the work is over before its first effect waits
for the host's promise, for example at the end of its loading screen:

```ts
const host = mountCanvas(canvas, { theme: neon, effects: EFFECTS, events: BINDINGS });
await host.warmed;          // every program is built; never rejects
```

After it resolves, the host still gives each program one empty first draw, one in each frame it draws: about 17
frames, a quarter of a second. `host.renderer.unprimed` is 0 when none is left (see [How it works](#how-it-works)).

`warmed` resolves with a report: `{ asked, built, failed, parallel, ms }`. `failed` lists programs that did not
build (each is reported on the console once). `parallel` says whether the browser built them off the page's own
thread. The WebGL2 hosts add `lost: true` when the WebGL context was lost before the warm-up was over, which ends
it there; the console then names the programs that were being built (see [Limits](#limits)).

| Host | Warms | The promise | Notes |
| --- | --- | --- | --- |
| `hosts/canvas.ts` | At mount | `host.warmed` | |
| `hosts/overlay.ts`, `phaser.ts`, `pixi.ts` | At mount | `host.warmed` | Draws on its own canvas for a few idle frames after mounting. |
| `hosts/canvas2d.ts` | At the first `bridge.draw(ctx, fx)` | `bridge.warm(fx)` | Call `bridge.warm(fx)` to start earlier. |
| `hosts/three.ts` | At mount when given `webgl`; otherwise behind the game's first frame | `host.warmed` | See [three.js](#threejs). |
| `hosts/opengames3d.ts` | As `hosts/three.ts` | `fx.warmed` | `webgl` and `warmTarget` are passed on. |
| `hosts/opengames2d.ts` | At mount | `fx.warmed` | No first draws while idle: see [Limits](#limits). |
| `hosts/opengames-canvas.ts` | At mount | `fx.warmed` | |

The option is `warm`, on every host above (for the Canvas 2D bridge: `createCanvas2dBridge({ warm })`):

- `warm: true` (the default): every program the installed effects need as this game is seen to play them.
- `warm: { blends: ['multiply', 'screen'] }`: the same, and every one of them again in each blend named.
- `warm: false`: nothing ahead. Each program is built at its first draw, as before.

## Releasing a host

Call `dispose()` when removing a host. It cancels the automatic canvas or overlay clock and detaches the
meshes immediately. A pending three.js compile keeps its materials until the last compile settles. Private
WebGL canvases release their contexts when the browser supports it. Canvases and contexts supplied by the
game stay available to the game.

## What is built

**By default**, for every installed effect, under the game's theme, element and backdrop:

- the plain style, with the game-wide styles in `styles` (`'*'` and the effect's own);
- with and without a `text` and a `target`, at low and high intensity, with every parameter at the low end of its
  range and at the high end, and in reduced motion;
- each of the effect's named variants;
- each style the game is seen to play it under: the theme's and the game's `events` bindings, and every step of
  every entry in `combos`;
- a scene warp only where the host hands over the game's picture; elsewhere, what stands in for the warp.

All `fx.mesh` geometries share a single `mesh` program per blend. The Canvas fallback shape does not add a GPU program.

On the twelve effects installed today that is 15 programs in the neon theme and 17 in toon and pixel, plus one warp
where the host has the picture.

**On request**: the `multiply` and `screen` blends each have a program of their own for every layer kind and shape.
A blend that appears in `styles`, a binding or a combo is found by itself. A blend a game asks for only as it plays
(`fx.play(id, { blend: 'multiply' })`, or `handle.style({ blend })`) is not, so name it:
`warm: { blends: ['multiply'] }`.

**Never**: what only a single play can say and no option names: another theme for one play, or a part redrawn with
another shape. Those programs are built at their first draw, as before the warm-up existed.

## A game with hundreds of effects

A game installs the effects it plays, a few to a few dozen, and the warm-up builds a few dozen programs in a
quarter of a second. A page that installs the whole library (`effects: EFFECTS` from `openvfx.all.js`, or from an
install of every effect) asks for hundreds: 685 programs for 403 effects. The warm-up still builds all of them, and
a first play still builds none. It takes seconds, beside the game. Measured on 15 December 2026 in headless Chrome,
twice on the GPU (without the one effect named under [Limits](#limits)) and once in software rendering (all 404
effects, 687 programs):

| Rendering | Renderer | Mount to built | Page thread held at a time | First draws afterwards |
| --- | --- | --- | --- | --- |
| GPU | `render/gl2` | 3.3 s | 43 to 48 ms | 685 frames |
| GPU | `render/three` | 4.4 to 4.6 s | 590 to 1,230 ms | 676 frames |
| Software | `render/gl2` | 6.6 s | 15 ms | 687 frames |
| Software | `render/three` | 0.5 s | 105 ms | 678 frames |

- Concurrent warm-ups on one WebGL2 renderer share a limit of 32 builds. A second call waits for any programs
  it shares with the first. Each look at whether they are ready asks about
  every one still waiting, so all 685 at once held the page's thread for up to 129 ms in one piece, against 37 ms
  with 32, in the same 3.3 s overall. Fewer at once only takes longer (8.1 s with 8).
- The three.js renderer hands every mesh to three's `compileAsync` in one call, which holds the thread for about a
  second with this many (see the table). It is not spread out yet. In software rendering three reports the build
  done after 0.5 s; where the rest of that work goes was not measured.
- Each program gets its first draw one frame at a time, so the last of them has drawn about 11 seconds after the
  build at 60 frames a second. An effect played earlier draws with its programs at once, as ever.
- A game that plays a known few of them should install those: `effects: [hitSpark, blast]`, or a list filtered from
  `EFFECTS`. `warm: false` builds nothing ahead.

## three.js

three builds programs with its own WebGLRenderer, so hand it to the host:

```ts
const host = mountThree(THREE, { scene, camera, webgl: renderer, theme: neon, effects: EFFECTS, events: BINDINGS });
await host.warmed;
```

- **Without `webgl`** the host still warms up, later: at its first `update()` it shows one mesh shrunk to a point,
  the game's next rendered frame builds that one program as it draws, and the host builds all the others behind
  that frame. `host.warmed` then resolves at once with `built: 0`, because only a rendered frame can start the work:
  watch `host.renderer.unprimed` reach 0 instead.
- **Render targets.** three builds one program for drawing straight to the screen and another for drawing into a
  render target, which is what a post-processing composer does. Pass `warmTarget` (the composer's render target,
  or any other) to build for that at mount. Without it the host notices the first time one of its meshes is drawn
  into a target and builds for that then, behind that frame.
- **Lights and fog.** The number of lights of each kind in the scene, and whether it has fog, are part of every
  program three builds, also for these materials, which use neither. The host builds for the scene as it is at
  mount. After adding or removing a light or fog, call `host.warm(renderer)`; otherwise three rebuilds each
  program the next time it is drawn, exactly as it does for the game's own materials.
- **WebGPURenderer** is not supported by this host, and so not by the warm-up.

## How it works

1. **The list.** `programsOf(options)` in `core/describe.ts` builds every installed effect in the core, with no
   graphics context, in each of the ways named above, and yields each program it meets once: a layer kind, or a
   shape, with a blend (`ProgramUse` in `core/glsl.ts`). The same game gives the same list in the same order. It
   takes about 20 ms the first time for twelve effects, so the renderers pull it a few milliseconds at a time.
2. **The build.** `renderer.warm(programs)` compiles and links. With `KHR_parallel_shader_compile` the browser does
   this off the page's thread and the renderer only asks, every few milliseconds, which programs are done. Without
   the extension, reading a result waits for it and for everything asked for before it, so the renderer asks for
   one program each turn of the event loop and reads it the turn after: the page's thread never waits for more than
   one program. A `draw()` before the warm-up has finished works as ever: it takes over the program it needs and
   waits for that one only. The three.js renderer makes one hidden mesh for each program and calls three's own
   `compileAsync`. Nothing is built in the call that mounts the host: the work starts in the next turn.
3. **The first draw.** A driver, and three.js itself, leave part of their work to a program's first draw. Measured
   with the build alone (without idle first draws), the worst frame of a first play still took 7 to 20 ms longer on the GPU path
   with the WebGL2 renderer and 16 to 38 ms with three.js; in software rendering the stall stayed nearly whole,
   because there almost all of the work is left to the first draw. So after the build, each `draw()` (each
   `update()` in three) gives one program that has not drawn yet a first draw that covers no pixel.
   `renderer.unprimed` counts the programs still waiting. One a frame spreads that work over the first 15 to 17
   frames after the build, where a game is still loading or idle, instead of leaving it to the frames of a first
   play. For a text program the first draw also makes one small text texture, because the first text a page draws
   pays for the browser's first copy of a canvas into a texture (about 25 ms when measured alone).

## Measured

Measurements from 15 December 2026 in headless Chrome on an integrated GPU (ANGLE D3D11) for the GPU path and
SwiftShader for software; the twelve installed effects in the neon
theme, three rounds each. Each measurement starts in a context that has never drawn, with every shader cache
defeated, as on a player's first visit. The stall is what the worst frame of the first play took more than the same
frame of a later play. "Before" is a host mounted with `warm: false`; "after" is the default, with the play started
once no program waits for its first draw. The control is a later play measured the same way: it has nothing left to
build, so it shows how far the machine's own unrest reaches.

| Rendering | Renderer | Stall before: median (range) | Stall after: median (worst) | Control: median (worst) | Mount to built | Page thread held at a time: median (worst) |
| --- | --- | --- | --- | --- | --- | --- |
| GPU | `render/gl2` | 177.8 ms (124.5 to 387.9) | 0.8 ms (1.9) | 0.3 ms (0.6) | 232.8 ms | 6.7 ms (9.6) |
| GPU | `render/three` | 222.1 ms (144.3 to 523.7) | 0.9 ms (2.0) | 0.4 ms (0.6) | 272.1 ms | 9.6 ms (14.6) |
| Software | `render/gl2` | 123.8 ms (73.2 to 295.7) | 7.1 ms (20.0) | 0.3 ms (1.8) | 125.2 ms | 10.2 ms (11.3) |
| Software | `render/three` | 181.3 ms (92.5 to 468.0) | 10.8 ms (33.7) | 0.5 ms (1.2) | 25.1 ms | 8.7 ms (10.2) |

`KHR_parallel_shader_compile` was present on the GPU path and absent in software. In every one of these plays after
a warm-up, on both paths, no program was built (the tool counts the calls that link one). The machine was busy with
other work while this ran, which is why the tool takes medians; the numbers move by some tens of milliseconds from
run to run, and the picture does not.

## Limits

- **`hosts/opengames2d.ts`** draws inside the engine's own frame and adds no command to it while no effect plays.
  Its programs are built at mount, but each gets its first draw only in a frame that draws effects, one a frame.
  The first frames that draw effects therefore still carry the first-draw share (7 to 20 ms in a frame on the GPU
  path, as measured above with the build alone; in software rendering most of the stall), and no longer the build.
- **Software rendering** keeps a smaller stall: one frame of 10 to 34 ms in about half of the effects, where a later
  play of the same frame takes under 2 ms (see the table). It comes in a frame where another layer of the effect
  starts to draw. No program is built in those frames, and it is not the first drawn pixel of a program either: an
  effect played after another that had already drawn with the same programs still showed it. Its cause is not
  established, so nothing was added to force it. The GPU path does not show it.
- **A game that changes its scene's lights or fog** under three.js after mounting must call `host.warm(renderer)`
  again, as described above.
- The warm-up needs time: a play that starts in the same instant as the mount builds its own programs as before.
- **A shader the graphics driver cannot take** costs the page its WebGL context, with or without a warm-up: without
  one at the effect's first play, with one at mount, for every effect on that host. The report then has
  `lost: true` and the console names the programs that were being built. Try mounting effects individually
  to isolate the culprit. One example was `status.haste-icon`, whose
  `status-haste-icon-haste-chevrons` shape loses the context on an integrated GPU (ANGLE D3D11) and
  builds in software rendering. Compiled alone with one change at a time, it builds once `sdChevron` no longer
  returns early (`if (sc < 0.05) return 2.0;`) while it is called inside the `if` of a `for` loop.
