# OpenVFX · Canvas 2D

Save [openvfx.all.js](https://openvfx.ai/registry/dist/v0/openvfx.all.js) in your game's `vendor/` folder.
Use the [fetch tool](https://openvfx.ai/registry/vfx.mjs) to choose effects before going offline:
`node vfx.mjs find --each "blue dash" "gold coin" rain`.

Load `<script src="vendor/openvfx.all.js"></script>` first. Put your IDs in `ids`.

```js
const V = OpenVFX, ids = ['explosion.blast'];
const bridge = V.createCanvas2dBridge(), sound = V.createSynth();
const fx = V.createVfx({effects: V.EFFECTS.filter(e => ids.includes(e.id)),
  theme: V.neon, unit: 40, yDown: true, on: sound.callbacks});
bridge.warm(fx);

function playEffect(id, x, y, style = {}) {
  return fx.play(id, {x, y, ...style});
}

function drawEffects(ctx, dt) {
  fx.update(dt);
  bridge.draw(ctx, fx);
}
```

On input call `sound.resume()`. Mute with `sound.muted`.
On an event use the printed call or `playEffect('explosion.blast', x, y, {colors: ['#ff7040', '#ffd76a']})`.
Each frame draw the world, then `drawEffects(ctx, dt)` with seconds, then the HUD.
Set `unit` to character width. Use `fx.clear()` on restart. Loops need `hold` in seconds or `handle.stop()`.
After `delay` game seconds, the play starts `offset` effect seconds in. At constant speed, a one-shot has
`(duration - offset) / speed` seconds left if positive. A held loop still runs for `hold + release / speed`.
`node vfx.mjs info explosion.blast` shows timing, parts, ranges and variants for an ID.
