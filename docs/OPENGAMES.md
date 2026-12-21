# OpenVFX in OpenGames

[Overview](../README.md) · [Integrations](INTEGRATIONS.md)

Choose a host for your [OpenGames](https://github.com/open-era/OpenGames) stage.

Three hosts, one per OpenGames stage. They share one bridge in `hosts/opengames2d.ts`, which ties effects to the
engine's clock (effects freeze in pause and hit-stop), sends their shake and hit-stop to the engine's juice, plays
their sounds through the engine's audio director, and takes the engine's VFX density and reduced-motion setting. No
host imports the engine: the few engine members they use are typed structurally, so the files type-check when copied
into a game.

| Stage | Host | Positions | Draws | Warps | Lights |
| --- | --- | --- | --- | --- | --- |
| Stage2D (WebGL2) | `mountOpenGames2D` | World units, y down, 48 per effect unit unless `unit` | Inside the stage's frame, at the point of the draw order where `fx.draw()` is called, before bloom and tone mapping | Yes | No |
| StageCanvas2D | `mountOpenGamesCanvas` | World units, y down; camera, zoom and shake read from the stage each draw | Hidden WebGL2 canvas, copied into the stage's context at `fx.draw()` | Yes | No |
| Stage3D (three.js) | `mountOpenGames3D` | World units, y up, 1 per effect unit | Meshes in the stage's scene: depth-tested, in its post chain | No (fallback drawn) | On by default |

## Setting up

Install the host, effects, theme and bindings under `games/<slug>/vfx/`. For example, run
`node tools/vfx.mjs add impact.hit-spark --host opengames2d --theme neon --events --to games/<slug>`.

**Stage2D** requires `stage.drawCustom` in the engine:

```ts
import { getRuntimeVfxDensity } from '@engine';
import { mountOpenGames2D } from '../../vfx/hosts/opengames2d.ts';
const fx = mountOpenGames2D(stage, { theme: neon, effects: EFFECTS, events: BINDINGS, unit: 24,
                                     density: getRuntimeVfxDensity(meta.vfxDensity) });
// render(world, frame, r, events):
fx.update(frame);                                       // before cueing: the game's clock, reduced motion
camera.zoom *= fx.zoom;                                 // the engine has no zoom punch of its own
stage.beginFrame(frame);
for (const ev of events) if (ev.kind === 'hit') fx.cue('hit.heavy', { x: ev.x, y: ev.y });
// ...world layers...  fx.draw();  ...foreground...    // effects sit here in the draw order
stage.endFrame(frame);
// onAudio(events, audio): fx.useAudio(audio);          // the engine hands out its audio director only there
```

**StageCanvas2D**: the same calls with `mountOpenGamesCanvas(stage, { ... })`. `fx.draw()` copies the effects into
the stage's context with the transform, alpha, composite, filter and shadow reset, so whatever state the game left
does not leak in.

For levels that mix dark and bright areas, pass `backdrop: 'auto'` to either 2D host or to a single play.
Stage2D measures the scene texture before bloom and tone mapping; StageCanvas2D measures the canvas. Both use
the stage camera. Set `backdropIntervalMs` on either host to limit snapshots (default 200 ms of game time,
range 100–250 ms). Each read transfers 10 KiB, plus a full-size scene copy on Stage2D. The first can stall;
WebGL2 refreshes normally use a fence and keep the previous picture until the new one is ready.
For comparison, [1280 × 720 browser hosts](INTEGRATIONS.md#automatic-backdrops) took 4.0 ms per frame starting a
read on `mountCanvas` and 10.1 ms on the WebGL2 Canvas 2D bridge. Those timings exclude the Stage2D copy;
measure it in your game. Stage3D has no scene picture to sample and uses the player's fallback.

**Stage3D**:

```ts
import { THREE } from '@engine/3d';
import { mountOpenGames3D } from '../../vfx/hosts/opengames3d.ts';
const fx = mountOpenGames3D(THREE, stage, { theme: neon, effects: EFFECTS, events: BINDINGS,
                                            density: getRuntimeVfxDensity(meta.vfxDensity) });
// render(world, frame, r, events):
//   stage.beginFrame(frame); fx.update(frame); ...cue events...; fx.draw(); stage.endFrame(frame);
// onAudio(events, audio): fx.useAudio(audio);
```

`fx.vfx` is replaced when reduced motion changes, so read it each time instead of keeping it.

## Sound mapping

A sound goes to an engine sfx preset when one matches; otherwise, and for every looping sound, the built-in
synthesiser (`hosts/sound.ts`) plays it on the engine's own `AudioContext`, following its master, sfx and mute
settings. Pan comes from the effect's place on screen.

| OpenVFX sound | Engine preset |
| --- | --- |
| `hit` | `hit` |
| `heavy` | `hit`, pitch x0.7 |
| `explosion` | `explosion` |
| `zap` | `laser` |
| `whoosh` | `dash` |
| `shoot` | `shoot` |
| `coin` | `coin` |
| `sparkle` | `chime` |
| `heal` | `powerup` |
| All other names, and any loop | synthesiser |

## Limits

- **Stage3D has no warps.** The three.js renderer cannot sample the scene, so `explosion.blast` draws its fallback,
  which is nothing.
- **Pixel theme under a perspective camera:** some effects differ between WebGL2 and three.js. Stage3D uses the three.js result.
- **Stage3D direct path**: when bloom is off (or quality is low) the stage renders without its composer, and the
  effects (`toneMapped: false`) are not tone-mapped while lit scene materials are.
- **Reduced motion and density are fixed when a player is made**: a change rebuilds it and running effects end.
- **Sounds and feel at an effect's very start fire on the next `fx.update`**, one frame late.
- **Stage2D** always applies its tone curve. Turning off post-processing disables bloom only.
- **Hit-stop**: the engine still steps its own 2D particles during hit-stop; OpenVFX effects do freeze.
