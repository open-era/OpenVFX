# Testing a game's effects

[Overview](../README.md) · [Integrations](INTEGRATIONS.md)

For someone writing a game with OpenVFX who wants its own tests to say that a game event shows the effect it should.

## Why this works

What an effect draws is a pure function of the effect, the options, the seed and the age, and the core turns it into
plain data (a `Frame`) before any renderer sees it. So a test needs no canvas,
no browser and no GPU: it plays the effect, steps the clock and reads the data. `hosts/probe.ts` is the host that
does this. It makes the same player every other host makes and draws nothing.

## Set it up

Add the probe to a game that already has its effects, or install it with them:

```sh
node vfx.mjs add --to . --host probe
node vfx.mjs add impact.hit-spark pickup.coin --to . --host canvas,probe --theme neon --events
```

Then write a test. Node 22.18 or newer runs the TypeScript as it is: `node --test`.

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProbe } from './vfx/hosts/probe.ts';
import { neon } from './vfx/themes/neon.ts';
import { BINDINGS } from './vfx/events/bindings.ts';
import { EFFECTS } from './vfx/effects/index.ts';

test('a heavy hit sparks where it lands, is heard, and ends by itself', () => {
  const probe = createProbe({ theme: neon, effects: EFFECTS, events: BINDINGS });
  const fx = probe.vfx;                                    // give this to the game code under test
  fx.cue('hit.heavy', { x: 320, y: 180 });                 // or call the game function that cues it
  probe.advance(0.1);                                      // seconds, in steps of 1/60 s, as a game loop would
  const seen = probe.look();                               // what this frame draws, as plain data
  assert.ok(seen.drawn && probe.drawnNear(320, 180, 48));
  assert.deepEqual(probe.sounds.map((s) => s.name), ['hit']);
  assert.ok(probe.settle(5), `still playing: ${probe.playing}`);
  assert.deepEqual(probe.warnings, []);                    // an unknown event or effect name is reported here
});
```

Two things make a game's effects testable:

- **Hand the player to the game code.** Code that takes `fx` as an argument gets `host.vfx` on the game's page and
  `probe.vfx` in its test.
- **Give the probe the options the game gives its host:** `events`, `styles`, `combos`, `reducedMotion`, `lights`.
  `unit` is 48 and `yDown` true unless given, as the 2D hosts have them. A three.js game passes
  `unit: 1, yDown: false`, and the camera frame to `probe.look(view)` (`viewFromCamera` in `hosts/three.ts`).

## What the probe gives a test

| Member | What it answers |
| --- | --- |
| `probe.vfx` | The player to hand to the game: `play`, `cue`, `sequence`, `compose` and the rest. |
| `probe.advance(seconds)` | Moves the clock in steps of 1/60 s (the `step` option), so sounds, feel and signals are sent as in a running game. |
| `probe.look()` | What the frame at this moment draws (below). |
| `probe.drawnNear(x, y, radius)` | Whether something is drawn within `radius` of a point, each particle and shape counted with its own size. |
| `probe.watch(seconds)` | Advances and looks at every step, so a short or delayed effect is not missed: how many steps drew something and when, the box round all of it, the most particles in one step, the main colours, and the names of the shapes and whole-screen layers drawn and the words written. |
| `probe.settle(maxSeconds)` | Runs on until nothing plays. False when something is still playing, such as a looping effect the game never stopped. |
| `probe.playing` | What the game started that is still going, by the name it was started with. |
| `probe.calls` | Every `play`, `cue`, `sequence` and `compose` the game made: when, the name, where, and whether anything started. |
| `probe.sounds`, `probe.feel`, `probe.signals`, `probe.soundStops` | What was sent to the host, in order, each with `t`. |
| `probe.warnings` | Every warning, each once: an unknown effect or event name, an effect that failed to build or threw. |

`probe.look()` returns plain data:

| Field | Holds |
| --- | --- |
| `drawn` | True when the frame draws anything. Lights alone do not count. |
| `marks`, `ribbonVerts` | How many particles, and how many ribbon and trail vertices (twelve for each segment). |
| `shapes` | Each shader shape on a quad: `{ shape, x, y, z, halfWidth, halfHeight, halfDepth, alpha, colors, p }`. |
| `screens` | Each whole-screen layer (a flash, a tint, a transition, a warp): `{ shape, warp, alpha, colors, p }`. |
| `texts` | Each word or number written: `{ text, x, y, z, height, color, alpha }`. |
| `lights` | Each light cast: `{ x, y, z, color, intensity, radius }`. Empty unless the probe was given `lights: true`. |
| `bounds` | The box round everything placed in the game's world, in the game's own coordinates, or null. |
| `colors` | The main colours as `'#rrggbb'`, the one that covers most first. Similar colours count as one. |

The same calls give the same answers: without a `seed` of its own, a play's seed comes from the player's seed and the
order of the plays. Every number is rounded to three decimals (times to four), so a `look()` or a log can be compared
with `assert.deepEqual` or kept as a snapshot. A snapshot changes when the effect's file changes, which is its job.

`describeFrame(frame)` from the same file gives the `look()` summary for a frame from any player.

## Limits

- **Frame data, not pixels.** The probe sees what a renderer is handed. A shader shape is reported by its name, its
  quad and its numbers, not by its picture; how much of each of its colours it shows is decided in the shader.
  Glow, blending, the art style's outline and pixel grid, and a warp's bending are the renderer's work and are not
  measured. Inspect those in the running game.
- **Text has a height and no width.** Measuring a word needs the font, which only a browser has. A text counts by its
  middle and its height.
- **Whole-screen layers have no place.** They are listed in `screens` and left out of `bounds`, `colors` and
  `drawnNear`.
- **A clip area is not applied.** An effect given `clip` is reported whole, as it is handed to the renderer.
- **Time is the clock at the end of a step.** A sound sent 0.26 s into an effect has `t` 0.2667, the end of the step
  of 1/60 s it fell in.
- **Chains and combos are one call.** `calls` lists what the game called; the steps a chain or a combo starts by
  itself are not listed, though their sounds and drawing are seen like any other.
- **No sound is made.** The log says which sounds were asked for, with their pitch and loudness. Whether they sound
  right is for a listener.
