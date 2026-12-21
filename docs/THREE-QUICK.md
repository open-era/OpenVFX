# OpenVFX in a three.js game: the short way

The `ACTION3D` pack gives you 12 game events sized and timed for a camera that sees a whole room.

## 1. Install the action pack

Save the [one-file tool](https://openvfx.ai/registry/vfx.mjs) as `vfx.mjs` in your game folder and run this line.
In a library checkout the command is `node tools/vfx.mjs` instead of `node vfx.mjs`.

```sh
node vfx.mjs add muzzle.pistol-flash projectile.bolt impact.hit-spark impact.heavy-hit explosion.blast smoke.dust-cloud pickup.coin heal.burst heal.aura shield.bubble summon.magic-circle screen.damage-vignette ambient.embers ambient.dust-motes transition.iris reward.level-up --to . --events --host three,feel,sound --theme neon --js
```

`--events` includes the pack; the 16 IDs install the effects it uses. `--js` writes plain JavaScript modules to `./vfx/`.

## 2. Wire it once

Use your game's three.js module, `scene`, `camera` and WebGL `renderer`. You pass `THREE` to `mountThree(THREE, ...)`,
so OpenVFX needs no bare `three` import or import map. Call `frame` from your game loop with elapsed seconds.

```js
import * as THREE from './lib/three.module.js';
import { mountThree } from './vfx/hosts/three.js';
import { createFeel } from './vfx/hosts/feel.js';
import { createSynth } from './vfx/hosts/sound.js';
import { EFFECTS } from './vfx/effects/index.js';
import { neon } from './vfx/themes/neon.js';
import { ACTION3D } from './vfx/events/action3d.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const feel = createFeel({ shake: 0.3 });           // camera shake, zoom punch and hit-stop
const synth = createSynth({ volume: 0.4 });        // sound cues
const host = mountThree(THREE, { scene, camera, webgl: renderer, theme: neon, effects: EFFECTS,
  unit: 1,                                         // character width in world units
  events: ACTION3D.events, combos: ACTION3D.combos,
  reducedMotion: calm.matches, on: { ...feel.callbacks, ...synth.callbacks } });
const fx = host.vfx;
calm.onchange = () => fx.setOptions({ reducedMotion: calm.matches });
addEventListener('pointerdown', () => synth.resume(), { once: true });  // enable audio on input
addEventListener('keydown', () => synth.resume(), { once: true });
await host.warmed;                                 // warm the shaders before the first play

const home = camera.position.clone();
function frame(realDt) {                           // seconds
  const f = feel.update(realDt);
  const dt = f.frozen ? 0 : realDt;                // hit-stop freezes both game and effects
  updateGame(dt);
  camera.position.copy(home); camera.translateX(f.x); camera.translateY(f.y);
  camera.zoom = f.zoom; camera.updateProjectionMatrix();
  host.update(dt);                                 // after camera movement, before rendering
  renderer.render(scene, camera);
}
```

For characters two world units wide, pass `unit: 2`. This example uses a fixed camera at zoom 1. For a moving
camera, apply shake and zoom to its unshaken position and zoom each frame instead.

## 3. Say what happened

Call `fx.cue(event, { x, y, z, ...options })` in three.js world space, with y up. Here `mid` is the middle of a
character (about y = 0.7).

| Event | Play it | Notes |
| --- | --- | --- |
| `muzzle` | At the gun, y = `mid` | Aim with `direction: [dx, 0, dz]`. |
| `bolt` | At the gun, y = `mid` | Flies to `target: [x, mid, z]` and bursts. `onSignal` gets `'hit'` on landing. |
| `hit` | At contact | Short spark burst. Use `direction` as above. |
| `explode` | On the floor, y = 0 | Fireball, shockwave, debris and lingering smoke. |
| `pickup` | Above the item, y = 1 | `text: '+10'` rises from it. |
| `heal` | At the feet, y = 0 | Rising column. Use `follow: () => [x, 0, z]` to track the character. |
| `shield` | At the character, y = `mid` | Keep the returned handle and call `handle.stop()` to end the shield. |
| `spawn` | On the floor, y = 0 | Summoning circle. Show the enemy when `onSignal` gets `'arrived'` after 1 s. |
| `hurt` | At the character, y = `mid` | Impact and a red screen vignette. |
| `ambient` | Once, 3 units towards the camera from its floor target | Embers and motes fill the room until stopped. |
| `gameover` | Anywhere | Show the panel when `onSignal` gets `'covered'` during the screen wipe. |
| `levelup` | At the feet, y = 0 | Pillars, stars and a label. |

```js
fx.cue('muzzle', { x, y: 0.7, z, direction: [tx - x, 0, tz - z] });
fx.cue('bolt', { x, y: 0.7, z, target: [tx, 0.7, tz], onSignal: (name) => { if (name === 'hit') damage(); } });
fx.cue('explode', { x, y: 0, z });
const air = fx.cue('ambient', { x: 0, y: 0, z: 3 });
```

Call `air.stop()` to stop the room ambience or `fx.clear()` on restart. Override any cue with
`colors: ['#ffd36b', '#ff8a2e', '#fff6d8']`, `scale`, `speed`, `intensity`, `opacity`, `volume` or `shake`.

For an effect on a character, pass its mesh or group instead of guessing a point and scale. The effect follows the
box centre (the base for ground layers and feet-up dissolves). It fits the visible body to the starting box when
known; otherwise the full effect spans 2.5 times the box's larger width or height. Death and destruction take up to
three material colours by default; other effects keep their own colours. Override with `object: { target: hero,
tint: true }` or `tint: false`. A play's `colors`, `element` or `theme` wins. A hidden or detached character leaves
the effect at its last point.

For a dissolve, pass `webgl: renderer` to `mountThree` and use `hide: { on: 'gone', wipe: 'up' }` to erase the
mesh from the feet up, or `'down'` from the head down. Without `webgl` or a known signal time this behaves like
`hide: 'gone'`: the mesh disappears only when the signal arrives. Only the game shows it again.

```js
const shield = fx.cue('shield', { object: hero });
fx.play('death.dissolve', { object: { target: enemy, hide: { on: 'gone', wipe: 'up' } } });
```

## 4. Only if you need a moment the pack lacks

```sh
node vfx.mjs find --limit 3 --each "falling ash" "level complete"
node vfx.mjs info <id> --brief
node vfx.mjs add <id> --to . --host three,feel,sound --theme neon --js
```

Replace `<id>` with a result, then call `fx.play('<id>', { x, y, z, scale: 2 })`. For a distant camera, try
`scale` from 1.5 to 3, `speed: 0.6` to stretch the action, or `offset: 4` to start a loop already in progress.
With `{ delay: 1, offset: 4, hold: 2 }` the loop waits one game second, appears four effect seconds in,
then runs for two full game seconds before fading out.
