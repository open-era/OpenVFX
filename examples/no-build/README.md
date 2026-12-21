# Lantern Yard (no build step)

A small game in one HTML file. OpenVFX comes from a script tag: no install, no bundler and no TypeScript.

- `index.html` loads classic scripts: the runtime `openvfx.js`, which defines the global `OpenVFX` with every host
  and theme, and one script for each of the four effects the game plays. Open the file in a browser: it needs no
  server.
- `modules.html` is the same game with module imports. The page downloads only what it names: one host, the sound and
  the camera feel, one theme, the bindings and four effects.

Click a lantern to hit it. The third hit bursts it and a coin lands near by: touch the coin to pick it up. R turns the
rain off and on. The first click starts the sound.

## Where the files come from

Both pages load scripts from `https://openvfx.ai/registry/dist/v0/`. See [Plain JavaScript](../../docs/PLAIN-JS.md) for module and script-tag usage, or [Offline games](../../docs/OFFLINE.md) to use local copies.

## How it is wired

- `mountGameOverlay(canvas, { theme, effects, events, unit, screen })` lays the effects over the game's own canvas.
  The yard is 960 by 540 game pixels whatever size the page shows it at, and `unit: 40` makes it 24 by 13.5 effect
  units.
- `fx.vfx.cue('hit.heavy', { x, y })` plays the effect bound to a game event, at a place in the game's own
  coordinates. The game never names an effect.
- The rain is an ambient effect: `cue('weather.rain', { variant: ['fullScreen', 'drizzle'], hold: Infinity })` stacks
  two of its ready-made variants and runs until `stop()`.
- `createSynth()` makes the sounds the effects ask for and `createFeel()` the shake and the hit-stop. Each frame the
  game moves its world by the shake and hands the same shift to `fx.setCamera`.
- Each frame, after the game has drawn: `fx.update(dt)` then `fx.render()`.

## One script for each effect

`index.html` loads the runtime and then one script for each effect it plays, in this order:

```html
<script src="https://openvfx.ai/registry/dist/v0/openvfx.js"></script>
<script src="https://openvfx.ai/registry/dist/v0/classic/effects/impact/hit-spark.js"></script>
<script src="https://openvfx.ai/registry/dist/v0/classic/effects/pickup/coin.js"></script>
```

`OpenVFX.EFFECTS` then lists those effects. Load the effect scripts before mounting a host: a host takes its
effects when it is mounted. `openvfx.all.js` is the runtime with every effect of the library in one file. It is
handy for trying things out, and it grows with every effect the library gains.
