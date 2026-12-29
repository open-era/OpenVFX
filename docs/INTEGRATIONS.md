# Integrations

[Overview](../README.md) · [Hosts](HOSTS.md) · [Registry and fetch tool](REGISTRY.md) ·
[Sprite sheets](SPRITE-SHEETS.md)

For a game author: how OpenVFX fits into a game. Each section names the host file, how effects are positioned, what
the game calls every frame, and what does not work. Every host file starts with a set-up example; `registry/llms-full.txt`
(published at https://openvfx.ai/registry/llms-full.txt) prints all of them.

## Before any host

<!-- guide:one-step:start -->
- **Fastest zero-install route (effects + assets):** search once via MCP `find_effects` at `https://openvfx.ai/mcp` or `GET https://openvfx.ai/api/search?q=explosion&q=portal&format=code&engine=canvas2d&look=dark+painterly+teal` to get one offline-ready `/bundle.js?effects=...&engine=...` script and mount block; for CC0 sprites, animations and audio (OpenAssets — Search by keyword; never download a pack or category list.), call MCP `find_assets` or `GET https://openvfx.ai/api/assets/search?format=code&view=side&same_style=1&q=knight+hero&q=goblin+enemy&q=bow+shot+sound&q=battle+music` to get one `/api/assets/bundle?...&format=js` script and ready lines (`await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`; other formats: `format=preview`, `format=zip&audio=compact`, `format=json&audio=compact`). Guides: https://openvfx.ai/llms.txt · https://openvfx.ai/assets/llms.txt
<!-- guide:one-step:end -->
- **Install** the effects, the host and one theme with the fetch tool (see the [README](../README.md)):
  `node tools/vfx.mjs add <ids> --to <game> --host <host> --theme <theme> --events`. Several hosts can be given,
  separated by commas. `add` verifies the files against the registry before writing them.
- **Units.** One effect unit is about one character's width. `unit` says how many of the host's own units make one
  effect unit.
- **Start effects** with `fx.cue('<event>', { x, y })` (the bindings pick the effect) or `fx.play('<id>', { x, y })`.
  Effects that run until stopped return a handle: call `handle.stop()`, or pass `hold` in seconds. Every play's
  handle also restyles it while it runs (`handle.style(changes)`), and `fx.sequence` and `fx.compose` play several
  effects as one: see [Customise any effect](#customise-any-effect).
- **Callbacks** in the `on` option: `sound` and `soundStop` (see [Sound](#sound)), `feel` (see
  [Camera feel](#camera-feel)), `signal` (a transition says `covered` when the game should swap scenes), `warn`.
- **When start events arrive.** `play()`, `cue()` and `setTime()` never send sounds, camera cues or signals.
  The first `update()` reaching the delayed start delivers authored cues up to and including `offset`.
  Seeking to a positive age skips cues through that age; seeking to age zero leaves opening cues for the next update.
- **Customise** any effect without editing it: see [Customise any effect](#customise-any-effect).
- **Player settings.** Pass `reducedMotion` (in a browser, from `matchMedia('(prefers-reduced-motion: reduce)')`),
  `density` from the game's quality setting, and `backdrop: 'light'` when effects are drawn over a bright scene.
  For a mix of bright and dark areas, use [automatic backdrops](#automatic-backdrops).
  Leave `flashSafe` on. When the player changes reduced motion or density while the game runs, call the player's
  `setOptions({ reducedMotion, density })`: it applies to effects played after the call, and its `options` show
  what is in effect.
- **Many effects at once.** Set a performance budget (`budget`) to cap particles,
  live plays or stacked light. Give `budget.frameMs` the target frame interval in milliseconds to adapt particle
  density automatically. Read the current multiplier from `fx.budgetLevel`.
- **Scene warps** (effects that bend the game's picture) run only where the host hands over the picture. Everywhere
  else the warp's fallback is drawn.

| Game | Host file | Positions | y | Each frame | Warps | Lights |
| --- | --- | --- | --- | --- | --- | --- |
| Web game, effects on their own canvas | `hosts/canvas.ts` | Canvas CSS pixels, 48 per unit | down | `host.start()` does it | Only with `scene` | No |
| Canvas 2D game | `hosts/canvas2d.ts` | The context's current coordinates | down | `fx.update(dt)`, `bridge.draw(ctx, fx)` | Yes | [Opt in on player and bridge](#lighting-a-canvas-2d-game) |
| three.js game | `hosts/three.ts` | World units, 1 per unit | up | `fx.update(dt)` | With `sceneColor` | With `lights: true` |
| Any canvas game, from above | `hosts/overlay.ts` | Game world through a 2D camera, 48 per unit | down | `setCamera`, `update(dt)`, `render()` | No | No |
| Phaser 3 or 4 | `hosts/phaser.ts` | Game world, like the sprites | down | Nothing: Phaser's loop drives it | No | No |
| PixiJS 8 | `hosts/pixi.ts` | The world container's coordinates | down | Nothing: `app.ticker` drives it | No | No |
| OpenGames Stage2D | `hosts/opengames2d.ts` | Engine world units, 48 per unit unless set | down | `fx.update(frame)`, `fx.draw()` | Yes | No |
| OpenGames StageCanvas2D | `hosts/opengames-canvas.ts` | Engine world units, 48 per unit unless set | down | `fx.update(frame)`, `fx.draw()` | Yes | No |
| OpenGames Stage3D | `hosts/opengames3d.ts` | World units, 1 per unit | up | `fx.update(frame)`, `fx.draw()` | No | On by default |
| Any other engine | [Sprite sheets](SPRITE-SHEETS.md) | Sheet pixels per unit | | Play the animation | Left out | Left out |

## Standard timing events

Give `createVfx` an `onStandard` callback to time game actions without looking up each effect's signal names.
The callback itself opts in. Leave it out to skip the timing work. `on.signal`, a play's `onSignal` and a
sequence's `after` still use only the effect's own names, at the original times.

```ts
const fx = createVfx({
  theme: neon, effects: EFFECTS,
  onStandard({ name, effect, id, time, age }) {
    if (name === 'impact') showDamage(id);
    if (name === 'peak') pulseCamera(id);
  },
});
const shot = fx.play('projectile.bolt', { level: 0.5 });
shot.style({ level: 0.8 });
```

`id` is the handle's number and `effect` is the effect id. `time` is the scheduled time in game seconds on the
player's clock, not the end of the update that delivered it. `age` is in the effect's own seconds. `update(dt)`
sends these events in time order after the usual signals and before `onEnd`. `frame()` and `setTime()` do not
send them. Seeking skips passed events; seeking back lets them fire again. A positive `offset` starts at that
age without replaying earlier peaks. A combo sends events for each member.

- **`start`** marks the first frame after any delay. It comes first even when the effect peaks immediately.
- **`impact`** marks a hit or landing, not every effect. A `hit`, `impact`, `land`, `landed`, `strike`, `bounce`,
  `bite`, `break`, `crash`, `detonate`, `plunge`, `splash` or `pop` signal takes priority. Otherwise the player
  uses a positive hit-pause cue, then non-looping `hit` or `heavy` sounds on an impact or a play whose effect
  lists a hit or landing event, then camera cues in the impact category. Start and stop cues are considered
  separately. A play may have several impacts. These are visual cues, not a physics or damage calculation.
- **`peak`** is the authored `peak` or an estimate of the strongest drawing. At the first active update the player
  samples 32 frames of a separate, fixed-seed play with the same theme, parameters and intensity. It sums area
  times alpha for particles, ribbon triangles and local shapes. A light pulse near a strong drawing can refine
  the timing. For overlay-only effects it uses screen opacity or text coverage; without a useful measurement it
  uses 30% of the duration. The probe does not render pixels, run game callbacks or advance the live simulation.
  Default estimates are cached per effect and theme. The estimate is fixed for the play: changing the speed
  changes when it arrives, but later inputs do not move the peak. Loops, sustained and reactive plays repeat the
  peak each period until stopped. A stop before the first peak puts it at the start of release instead. For an
  exceptionally large update the player keeps at most the last 4,096 periods.
- **`end`** is the end of a one-shot or transition, or the end of release after `stop()` or `hold`. Killing or
  clearing a play does not send it. An effect's own `end` of travel is `travel-end` on this channel.

Other shared names include `arrive` for `arrive` or `arrived`, `reveal` for `appeared`, `emerge` or `reveal`,
`vanish` for `gone` or `vanish`, `snap` for `snap` or `snapped`, and `lit` for `catch` (kindling) or `lit`.
Cues such as `covered`, `locked` and `full` keep their names. A new or custom signal not in the table still
reaches the original callbacks. [Sprite sheets](SPRITE-SHEETS.md#timing) can carry the same timing events.

## Customise any effect

Every effect takes the same options for how it looks, sounds and feels, whatever its own file declares: `Styling`
in `core/types.ts`, with the richer values (pictures, colour stops, floors, clips, the game's own audio, the steps of
a chain) in `core/options.ts`. Give them in three places:

- for one play: in the options of `fx.play` or `fx.cue`;
- for one game event: in its binding in `events`;
- for the whole game: in `styles`, by effect id or `'*'` for every effect.

For game-wide defaults, give `createVfx` a game profile. For example,
`profile: { view: 'top', size: 'small', quality: 'mid' }` spreads rising particles across the map and reduces
particle counts without hiding gameplay cues. Explicit options win.

`events` and `styles` go in the options of `createVfx`, or of the host, which takes the same options. Where several
apply, they combine in this order, the nearest last: `'*'`, the effect's style, the event's binding, the `shared`
style of a chain or group, the play. Numbers that multiply are multiplied, then held to their range, and `hue` adds.
Options that set a value in place of the game's, the theme's or the element's, and `delay`, `wind`, `spin`, `order`,
`mirror`, `reduced`, `blend`, `floor` and `clip`, take the nearest: `floor: null` or `clip: null` takes away one
given further out. Colours apply in turn: a nearer colour or list of colours takes the place of a gradient of colour
stops, and exact colour roles leave it. `shapes`, `sounds`, `params` and `font` go by name, the nearest winning.
`parts` go part by part and option by option: numbers multiply, `hue`, `delay`, `offset` and `rotation` add, and
`sprite` and `blend` take the nearest. A value of the wrong kind is ignored, and so is a part name the effect does
not have. An unknown variant or parameter name warns once through `on.warn`, and so does an option name that is
not one, on the play or on a part (`color` for `colors`), with the name most likely meant. With no `on.warn` given,
every warning goes to `console.warn`, so a mistake is never silent; `on: { warn() {} }` mutes them.

You can also choose parts by what they do. `@physical` is the event itself, such as a bolt or debris;
`@light` is the light it gives off; `@cue` is a gameplay signal, such as a warning ring or impact star;
`@ornament` is decoration, such as runes or sparkle stars. Each takes the same options as a named part.

```ts
// Hide the impact cues except the ring. Give the ring its own colour instead.
fx.play('impact.hit-spark', { parts: { '@cue': { off: true }, ring: { colors: '#ffffff' } } });
```

A name replaces the whole role entry for that part in the same `parts` map, in either key order. Separate
styles still combine as above. The generated `EFFECTS` list and installed effects carry `EffectDef.roles`.
A valid role with no matching parts does nothing, including on an untagged custom effect. An unknown role
such as `@glow` warns once per player. Named parts still work without a role map.

What a colour reaches: one colour, or a list, is laid in turn on the colour roles the effect really paints: the main
colour (`primary`, with `good`, `bad` and `gold`), then `secondary`, `accent` and `core`, skipping any it does not
paint, so each colour of a list lands on something drawn. A part's own list is laid on what that part paints. The
theme's `light`, `dark` and `ink` (highlights, smoke and shadow, outlines) are not reached by a colour or a list:
name them in an exact role object to set them, `colors: { primary: '#ff2020', light: '#ffe0e0', dark: '#2a0000' }`.

A `variant` is one of the effect's own ready-made restyles; every effect has at least three. Give a list to stack
them: `variant: ['toxic', 'mini']` lays each over the one before. The nearest style that names variants picks them,
and they go just under that style, so what that style and every nearer one say is laid over them. A variant may use
any option on this page.

`vary` plays a different take on an effect by number, and `combos` gives several effects one name: both are below.

These are the examples `https://openvfx.ai/registry/llms-full.txt` prints, one or more for each group of options, then a take by number, a
play restyled while it runs, the game's own pictures, an effect that follows something, a chain, a group and two
combos, one inside the other and one bound to a game event. The tests type-check them,
run them through `createVfx`, and check that every option in them changes what is drawn or heard:

```ts
import { createVfx } from './vfx/core/player.ts';
import { neon } from './vfx/themes/neon.ts';
import { BINDINGS } from './vfx/events/bindings.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const fx = createVfx({
  theme: neon, effects: EFFECTS,
  events: { ...BINDINGS, 'hit.light': { effect: 'impact.hit-spark', intensity: 0.8, colors: '#ffd400' }, 'death.boss': { effect: 'boss.fall' } },   // one game event in gold, one that plays a combo
  styles: { '*': { glow: 0.7, volume: 0.8 }, 'pickup.coin': { colors: '#7cff6b', scale: 1.2 }, 'boss.fall': { hue: 30 } },   // the whole game, a combo by its name too
  combos: {   // several effects under one name
    'boss.fall': { steps: [{ effect: 'explosion.blast' }, { effect: 'lightning.strike', delay: 0.2 }], style: { scale: 1.5 } },   // together, under one style
    'boss.finale': { steps: [{ effect: 'portal.swirl', hold: 0.6 }, { effect: 'boss.fall' }], chain: true },   // one after another, with the combo above inside
  },
});
// Colour
fx.play('explosion.blast', { x, y, colors: '#3cf0ff' });   // one colour
fx.play('explosion.blast', { x, y, colors: ['#ff2d95', '#7a00ff', '#fff36b'], saturation: 0.6 });   // a combination, toned down
fx.play('explosion.blast', { x, y, colors: [{ at: 0, color: '#ffffff' }, { at: 0.4, color: '#ffd400' }, { at: 1, color: '#ff2d00' }] });   // exact colours over each particle's life
// Art style
fx.play('explosion.blast', { x, y, fps: 12, outline: 0.16 });   // stepped like hand-drawn animation, inked
fx.play('portal.swirl', { x, y, colors: '#3a0066', blend: 'multiply' });   // darkens what is under it: a void over a bright scene
// Size and place
fx.play('explosion.blast', { x, y, scale: 1.5, stretch: [1.4, 1], spin: 2 });   // bigger, longer, turning
fx.play('slash.arc', { x, y, mirror: true });   // swings the other way
fx.play('explosion.blast', { x, y, clip: { circle: [x, y, 2], soft: 0.5 } });   // drawn only inside a circle 2 units round where it is (the game's coordinates), its edge faded
// Strength and time
fx.play('explosion.blast', { x, y, intensity: 1.5, speed: 0.5, delay: 0.2, density: 0.5 });   // stronger, in slow motion, a moment later, half the particles
// Forces
fx.play('explosion.blast', { x, y, gravity: 0, wind: 40 });   // no fall, for a top-down game, and a breeze
fx.play('explosion.blast', { x, y, floor: { y: -1, bounce: 0.5 } });   // what falls bounces on a floor 1 unit below it (the game's units)
// Sound
fx.play('explosion.blast', { x, y, volume: 0.5, pitch: 1.3, sounds: { explosion: 'thunder' } });   // quieter, higher, thunder in place of its explosion
fx.play('explosion.blast', { x, y, sounds: { explosion: { url: 'sfx/boom.ogg' } } });   // the game's own audio in place of its explosion
// Camera and light
fx.play('explosion.blast', { x, y, shake: 0.5, hitstop: 0 });   // half the shake, no freeze
// Ready-made, by part, by parameter
fx.play('heal.aura', { x, y, variant: 'holy' });   // its ready-made "holy" look
fx.play('explosion.blast', { x, y, variant: ['plasma', 'huge'] });   // "huge" laid over "plasma"
fx.play('impact.hit-spark', { x, y, parts: { burst: { colors: '#ffffff' }, embers: { off: true } }, params: { sparks: 22 } });   // one part white, another off, its own parameter
fx.play('impact.hit-spark', { x, y, parts: { burst: { hue: 120, speed: 2 }, embers: { delay: 0.1, offset: [0.5, 0], blend: 'add' } } });   // one part toned and faster, another later, moved and added as light
fx.play('explosion.blast', { x, y, vary: 7 });   // take 7: each of its parameters moved inside its range, the same way every time
const enemy = { id: 12 };
fx.play('impact.hit-spark', { x, y, vary: { seed: enemy.id, amount: 1 } });   // this enemy's own take, anywhere in each range
// The game's own pictures
const coin = new Image(); coin.src = 'coin.png';
fx.play('explosion.blast', { x, y, shapes: { spark: { image: coin, tint: true } } });   // its sparks drawn as coins, in its colours
fx.play('impact.hit-spark', { x, y, parts: { embers: { sprite: { image: coin, region: [0, 0, 32, 32] } } } });   // one part drawn from a region of an atlas
// Restyle while it plays
const playing = fx.play('weather.rain', { x, y });
playing.style({ opacity: 0.6, wind: 40, parts: { farDrops: { colors: '#7cff6b' } } });   // at any moment, without a restart
// Play and cue only: follow, chains and groups, what comes after
const hero = { x, y };
fx.play('heal.aura', { x, y, follow: () => [hero.x, hero.y] });   // stays on the hero as it moves
fx.sequence([{ effect: 'portal.swirl', hold: 0.6 }, { effect: 'explosion.blast' }, { effect: 'impact.hit-spark', after: 0.2 }], { x, y, colors: '#7cff6b' });   // one after another, under one style
fx.compose([{ effect: 'explosion.blast' }, { effect: 'impact.hit-spark', scale: 1.5 }], { x, y, hue: 40 });   // at once, as one
// Combos (`combos` in createVfx above)
fx.play('boss.fall', { x, y });   // two effects as one, by name
fx.cue('death.boss', { x, y });   // the game event bound to it
fx.play('boss.finale', { x, y, hue: 200 });   // a charge, then the combo inside it, toned for this play
fx.play('explosion.blast', { x, y, onEnd: () => fx.play('pickup.coin', { x, y }) });   // then pickup.coin where it was
```

**Restyle anything.** A ready-made variant, in another art style for this play only, then a second effect where the
first one ended:

```ts
import { toon } from './vfx/themes/toon.ts';   // install it too: --theme neon,toon

fx.play('explosion.blast', { x, y, variant: 'toxic', theme: toon, onEnd: () => fx.play('pickup.coin', { x, y }) });
```

### Backwards and repeated plays

```ts
fx.play('explosion.blast', { x, y, reverse: true, speed: 0.5 });
fx.play('footstep.stomp-tremor', { x, y, seed: 7, repeat: { count: 2, offset: [48, 0], delay: 0.09 } });
```

**`reverse`** samples a `once` or `transition` at `duration - age`, before any frame-rate stepping. The exact
start samples the empty end frame. A `loop` plays its first period backwards over and over. Layers keep their
own starts, lengths, repetitions and part clocks inside that picture. Lights, spin and the effect's own travel
(`fx.motion`) rewind too. `moveTo`, `follow`, aim and live inputs still follow the game. A `sustained` or
`reactive` play has no known end to reverse from. Those plays, and plays with an active `fx.sim` layer (which
would have to simulate from the start on every frame), stay forward and warn once per effect and reason.

On a one-shot or transition, a sound, camera cue or signal at `t` moves to `duration - t`, including `covered`.
That keeps the punch or scene swap with the picture; audio samples themselves play normally. A cue at zero
therefore fires just before `onEnd`. Loop cues stay at their authored times: starting and stopping a hum still
brackets the loop. The optional standard events keep their lifecycle and reference peak estimate; authored
one-shot cues are mirrored. Flash safety still counts entrances in playback order and can suppress a flash.
Seeking sends no new cues. `handle.style({ reverse: true })` switches to the opposite picture at the elapsed
age, not a new start. Only future cue times on the new schedule fire, so a cue can be crossed again.

In either direction, `{ delay: 1, offset: 4, hold: 2 }` waits one game second in silence, shows the loop four
**effect seconds** in, then starts release at game second three. `speed` changes how fast the picture advances,
not the wait or the hold. Use `hold: Infinity` to keep an automatically held cue running until `stop()`.

`offset` skips from the chosen end. Earlier emissions are already in place on the first frame, and the update
that enters the play delivers earlier sounds, camera cues and signals. A one-shot already past its end draws
nothing and completes on the first update at or after its delayed start. A loop's attack, release, `when: 'stop'`
layers and stop sounds run forward.
The `[x, y]` offsets on parts and repeats only move them.

**`repeat`** takes the total number of copies, or `{ count, offset: [dx, dy], delay }`. The first starts as
usual. Each next starts `delay` game seconds later (0..60, default 0), independent of `speed`, and is displaced
by `[dx, dy]` from the previous one (default `[0, 0]`). These are host `x, y` distances, not effect units:
`unit`, `scale`, rotation and `mirror` don't change the spacing. Copy zero keeps the play seed; later copies use
`hash(seed, index)`. Each gets the same `variant`, `vary` take and styling, including `reverse` if requested.

The nearest `reverse` and `repeat` win independently, including in `styles['*']`, `styles[id]`, an event binding,
a shared style and a play. `false` and `1` cancel inherited settings. A combo or shared repeat applies to each
step, not the whole sequence again; a step's own repeat replaces it rather than multiplying it. Copies are
admitted separately at play time, even delayed ones, and share the usual effect, particle and lighting budgets.
One handle moves the row (also when following), aims all copies at one target, sets inputs, restyles, stops or
kills them as ordinary plays. Restyling cannot change the copy count or stagger. Each copy sends its own cues;
`onEnd` and a chain waiting for completion wait for the last admitted copy, not a refused one. While the row
is alive, seeking back can restore a finished copy without calling its completion twice. If another play has
since filled its budget slot, seeking won't evict that play to make room.

### A take by number

`vary: 7` plays take 7 of an effect: every parameter it declares is moved inside its own range, the same way for
the same number. So a game gives each enemy, spell, level or player its own look, and keeps it, by passing its id:
`fx.play('explosion.blast', { x, y, vary: enemy.id })`. A number alone moves each parameter half way toward a point
of its range that the number picks; `{ seed: enemy.id, amount: 1 }` says how far, from 0 (as declared) to 1
(anywhere in each range). Only parameters move: colours, size and the other options stay as the styles say, so
combine a take with `hue` or a variant for more.

A take is laid just under the nearest style that asks for one, as a variant is. Parameters that style or a nearer
one names (`params`) still win, and a variant under it is where the take starts from. `styles: { '*': { vary: 3 } }`
gives every effect in the game take 3, and a play's own `vary` takes its place. `handle.style({ vary: 8 })` changes
the take while the effect plays; like a change of `params`, it replays a sim. `node tools/vfx.mjs info <id>` lists
the parameters and their ranges.

### Drive strength with one number

Pass `level` to `play` or `cue`, or call `handle.style({ level: charge })`. The nearest finite value wins and
is clamped to 0..1. It multiplies the combined `intensity` by `0.25 + 0.75 * level` before the usual 0.25..3
clamp. With intensity 1, levels 0, 0.5 and 1 give 0.25, 0.625 and 1. Zero is weak, not invisible; use `opacity: 0`
to hide a play. You can drive level every frame. Simulations keep their state and read the new strength from
`io.intensity`. Layers that used `fx.intensity` at build time are rebuilt to update their sizes and counts.

`level` only controls intensity. A reactive input can be a trigger, a signed position or a request to keep
animating automatically. Even a default of 0 can mean “not triggered”. Use `handle.set(name, value)` for those
controls, for example `handle.set('progress', 0.5)` to take over the progress of `teleport.recall`.

### Restyle while it plays

`handle.style(changes)` changes a play that is running, without a restart: a storm that thins as the weather
clears, a shield that reddens as it weakens. Each option given replaces the one the play was started with, and the
rest stay; `params` merge by name, and `parts` part by part and option by option.

- Options read when a frame is drawn change it at once: `opacity`, `light`, `scale`, `stretch`, `mirror`, `spin`,
  `order`, `shake`, `zoom`, `hitstop`, `volume`, `pitch`, `sounds`, `clip` and `speed`. `level` is live unless the
  effect built its layers from intensity, as described above.
- The others rebuild its layers, and it goes on from the moment it is at, drawn as if it had always had the new
  style. Ramp forces and sizes a little each frame rather than all at once, or the change shows as a jump.
- A sim goes on from where it is, unless `density`, `intensity`, `params`, a `variant`, `reduced`, or a part's
  `density`, `speed`, `delay` or `off` changed: then it is replayed with the new style.
- `delay`, `seed` and `onEnd` cannot be changed. A looping sound already playing keeps its loudness. A seek does not
  replay earlier changes. A restyle the effect cannot be built with warns and the play goes on as it was.

### Chains and groups

`fx.sequence(steps, shared)` plays effects one after another, as one: a charge, then the blast, then the sparks. A
step starts when the one before it has finished, or as its `after` says: the name of a signal the step before sends
(such as `'covered'`), or a number of seconds after that step started (such a step is started at once, with that much
delay, so the handle reaches it straight away). `fx.compose(steps, shared)` plays them all at
once, as one. Each step names an `effect` (or a game `event`) and takes any play option of its own; `shared` is laid
under every step's options, and gives each step its place (`x`, `y`, `z`, `rotation`, `direction`, `target`,
`element`, `seed`, `text`, `follow`, `surfaceNormal`) when the step does not give its own.

In a composition, sequence or combo, a shared `surface` applies only to the first contact the player starts
that has no `surface` of its own. Non-contact steps do not use it up. Give steps their own `surface` for
separate reactions. If a contact is already the material effect, it plays once, without a second copy.

The handle that comes back restyles, moves, stops and kills every step, the steps still to come included.
`shared.onEnd` is called when the last step has finished by itself: in a sequence, the last step in the list, so with
a timed `after` an earlier step may still be playing then. A looping step in a sequence needs a `hold`, or the chain
waits for it until the handle is stopped. `fx.clear()` ends chains, groups and combos still waiting for a step.
`createVfx` returns a `VfxPlayer`, which has both methods; a player typed only `Vfx` may lack them, and
`sequence(vfx, steps, shared)` and `compose(vfx, steps, shared)` from `core/compose.ts` work with any player.

### Combos

`combos` in the options of `createVfx` (or of the host) gives several effects one name, and the game then uses that
name as it uses an effect's id:

- **Play it** with `fx.play('boss.fall', { x, y })`. Its `steps` play together, as `fx.compose` plays them, or
  with `chain: true` one after another, as `fx.sequence` does. Each step is a `Step`: an `effect`, a game
  `event`, or another combo's name, with play options of its own (`delay`, `hold`, `after`, `vary`, any style).
- **Bind a game event to it**: `events: { 'death.boss': { effect: 'boss.fall' } }`, then
  `fx.cue('death.boss', { x, y })`. The binding's style applies to the combo; its `hold` does not (give a step
  its own `hold`).
- **Nest it**: a step may name another combo (`{ effect: 'boss.fall' }` inside `'boss.finale'`). A combo played
  inside itself (a step naming it, at once or later in its chain, or a game event bound to it) warns once through
  `on.warn` and is not played; the rest of the outer combo plays once. The same combo twice in a row is fine.
- **Style it.** `style` in the combo is laid under everything; then the game's style for its name in `styles`,
  the event's binding, the style a group shares with it, the play's own options, and last each step's own options.
  Each step's effect also takes the game's styles for that effect and for `'*'`. Numbers multiply, as in one
  effect's styles.

The handle restyles, moves, stops and kills every step, those still to come included, and its `onEnd` is called once
the last has finished. `fx.has(name)` is true for a combo; an effect keeps its id over a combo of the same name.
`Combo` and `Step` are in `core/options.ts`.

### Pictures, colour stops, floors, clips and the game's own audio

- **Pictures.** `shapes: { spark: { image: coin } }` draws a particle kind as the game's own picture, and a part's
  `sprite` does it for one part. `image` is anything a renderer can make a texture from (an image, a canvas, an
  ImageBitmap); `region: [x, y, width, height]` picks one cell of an atlas; `tint: true` multiplies a white icon by
  the effect's colours; `upright: true` keeps it upright on screen; `aspect` gives width over height when the image
  cannot say.
- **Colour stops.** `colors: [{ at: 0, color: '#ffffff' }, { at: 1, color: '#ff2d00' }]` is an exact colour over
  each particle's life (0 its start, 1 its end). Particles and ribbons take the exact colour. The colour roles follow
  the gradient (its start is the hot core, its middle the main colour, its end the second colour), so shapes, text
  and lights follow it too; smoke, paper and ink keep the theme's.
- **Blend.** `blend: 'normal' | 'add' | 'multiply' | 'screen'`, for the effect or one part: `'multiply'` darkens what
  is under it (a shadow, ink, a void over a bright scene), `'screen'` lightens without burning out. Left out, the
  theme's own mix of plain and added light is used. Multiply and screen are exact where the effects are drawn into
  the picture they blend with: in the game's own WebGL context (OpenGames 2D, three.js), or on the canvas host with
  `background`. On a see-through canvas above the page (the overlay host, or the canvas host without `background`)
  the game's picture is not in the buffer, so a coloured multiply darkens by the colour's brightness but loses its
  hue (it shows as grey), and a coloured screen lightens with the wrong tint; both are exact for grey colours and
  over black, and furthest off for saturated colours over a light picture.
- **Floor.** `floor: { y, bounce, friction }`: a floor the effect's free-flying particles bounce on. `y` is in the
  game's units from where the effect is, along the effect's own up axis, negative below: `{ y: -40 }` is 40 units
  under it. `bounce` (0.45) is the share of speed a particle keeps, `friction` (0.35) the share of its sideways speed
  it loses, each 0 to 1. The floor moves with the effect.
- **Clip.** `clip: { box: [x, y, width, height] }` or `{ circle: [x, y, radius] }`, in the game's own coordinates
  (the ones `x`, `y` and `target` use): the effect is drawn only inside it, or only outside with `invert: true`.
  `soft` fades the edge over that many units; `mask`, a picture stretched over `box`, shows where its alpha does.
- **The game's own audio.** A `sounds` value can be the game's own audio, `{ url: 'sfx/boom.ogg' }` or
  `{ buffer: audioBuffer }`, with an optional `volume` that multiplies the effect's: the host gets it as
  `SoundEvent.asset`, beside the built-in sound's `name`, and the sound host loads a `url` once. It can also be a
  callback, `(event) => myAudio.play(event)`, called in place of `on.sound` with the sound event: the built-in
  `name`, the loudness and pitch the effect asks for, and whether it loops. A loop the game starts this way is ended
  through `on.soundStop`, as a built-in one is. An object with neither `url` nor `buffer` is not audio and is ignored.

### Following something, and what comes after

`follow: () => [x, y]` is a play and cue option: called as the clock advances, it returns where the thing the effect
stays on is now, as `[x, y]` or `[x, y, z]` in the game's coordinates, and the effect moves there (as
`handle.moveTo`). Return `null` to leave it where it is, for example once the thing it followed is gone. A callback
that throws warns and is not called again.

`onEnd` is a play and cue option. It is called once when the play has finished by itself, or after `stop()` once its
release is over. It is not called when the play is killed, cleared, or ended because its code failed. A callback
that throws is reported through `on.warn`.

### Every option

Each effect's named parts, parameters and variants (with what each variant sets) are listed by
`node tools/vfx.mjs info <id>`, with worked examples that use them (a stack of two variants, a restyle while it
plays, a take by number and a combo), and in `https://openvfx.ai/registry/llms-full.txt`. `handle.set` is for an effect's declared live inputs; `handle.style` for
everything on this page.

A play in its own art style (`theme`, `pixel`, `edge`, `outline` or ink) is drawn in that style beside plays in the
game's, in every host.

| Option | What it changes | Range; default |
| --- | --- | --- |
| **Colour** | | |
| `colors` | Recolours the effect: one colour (`'#ff2d95'`), a combination (`['#ff2d95', '#7a00ff', '#fff36b']`: main, second and highlight colour; a fourth sets the hot core) or exact colour roles (`{ primary: '#ff2d95', core: '#ffffff' }`) or exact colours over each particle's life, as colour stops (`[{ at: 0, color: '#ffffff' }, { at: 1, color: '#ff2d00' }]`). A colour is `'#rgb'`, `'#rrggbb'`, `'rgb(255, 45, 149)'` or a number such as `0xff2d95`. | The roles `dark`, `light` and `ink` change only when an object names them |
| `hue` | Turns every colour round the colour wheel, after `colors`. | Degrees; 0 |
| `saturation` | How vivid the colours are; 0 is grey. | 0..4; 1 |
| `brightness` | How light the colours are: 0.5 darker, 1.5 lighter. | 0..4; 1 |
| `backdrop` | What this play is drawn over: `'dark'`, `'light'` or [`'auto'`](#automatic-backdrops) to measure the picture under it. | The game's |
| **Art style** | | |
| `theme` | Plays it in another art style than the game's: a theme object, such as `toon`. | The game's |
| `edge` | Edge softness: 0 a hard cut, 1 a soft glow. | 0..1; the theme's |
| `outline` | Ink outline width, as a fraction of a mark's radius. | 0..0.5; the theme's |
| `pixel` | Art pixel size in screen pixels; 0 is smooth. | 0..16; the theme's |
| `fps` | Animation frame rate; 0 is smooth, 12 is stepped. | 0..120; the theme's |
| `chunk` | Size multiplier for small particles. | 0.25..4; the theme's |
| `solid` | How much of a fade becomes shrinking. | 0..1; the theme's |
| `font` | Font of its text: `family`, `weight` and `outline`. | Weight 100..900, outline 0..1; the theme's |
| `shapes` | Draws a particle kind as another mark or as a picture of the game's own: `{ spark: 'star', mote: 'diamond', shard: { image: petal } }`. A picture is `{ image, region, tint, upright, aspect }`, as above. | The theme's |
| `blend` | How it is laid over the game's picture: `'normal'`, `'add'` (light), `'multiply'` (darkens: shadow, ink and void effects over a bright scene) or `'screen'` (lightens without burning out). | The theme's own mix of plain and added light |
| **Size and place** | | |
| `scale` | Size of the whole effect. | Above 0; 1 |
| `stretch` | `[along, across]` its own forward axis: `[2, 1]` is twice as long. The path an effect travels by itself (a projectile) stretches too, so a stretched projectile flies as far as it is long. | Each 0.1..10; `[1, 1]` |
| `mirror` | `true` mirrors it across its own forward axis: a slash that swings the other way. `'x'` flips it left to right in its own frame and keeps it the right way up: for an upright effect in a game whose characters face left. The path it travels by itself is mirrored too. | `true`, `false` or `'x'`; `false` |
| `spin` | Turns the whole effect as it plays, in radians per second. It turns the effect, not the path it travels. | -60..60; 0 |
| `order` | Draw order among effects: a higher number is drawn later, on top. | 0, the order of play |
| `clip` | Draws it only inside `box: [x, y, width, height]` or `circle: [x, y, radius]`, in the game's coordinates, or only outside with `invert: true`. `soft` fades the edge over that many units; `mask` is a picture whose alpha shows over `box`. `null` takes away one given further out. | None; `soft` 0 |
| **Strength and time** | | |
| `intensity` | How strong: more particles, a larger burst, louder. | 0.25..3; 1 |
| `level` | Normalized strength; multiplies intensity by `0.25 + 0.75 * level`. | 0..1; 1 |
| `speed` | How fast it plays: 2 twice as fast, 0.5 slow motion. | 0.1..10; 1 |
| `delay` | Game seconds to wait before entering at `offset` and starting `hold`; negative values clamp to zero, including on steps and repeats. | 0..60; 0 |
| `reverse` | Run a one-shot, transition or loop phase backwards. See [Backwards and repeated plays](#backwards-and-repeated-plays) for live modes and simulation. | `true` or `false`; `false` |
| `repeat` | Total copies under one handle, as a number or `{ count, offset: [dx, dy], delay }`. Offset in host coordinates, delay in game seconds between copies. | Count rounded down to 1..32; 1 |
| `opacity` | Opacity of the whole effect. | 0..1; 1 |
| `glow` | Multiplies the theme's glow. The result tops out at full light, so on neon (glow 0.8) anything above 1.25 looks the same. | 0..4; 1 |
| `density` | How many particles; 0 draws none. | 0..2; 1 |
| `particleSize` | Size of every particle, without moving them. | 0.1..8; 1 |
| **Forces** | | |
| `gravity` | Gravity on its particles: 0 for a top-down game, -1 to fall upward. | -4..4; 1 |
| `wind` | A steady push on its particles along its own x axis, in units per second squared. | -200..200; 0 |
| `lift` | Upward drift of particles, in units per second squared; negative falls. | The element's |
| `jitter` | Position jitter of particles. | 0..1; the element's |
| `floor` | A floor its free-flying particles bounce on: `{ y, bounce, friction }`. `y` is in the game's units from where the effect is, along its own up axis, negative below. `null` takes away one given further out. | None; `bounce` 0.45, `friction` 0.35, each 0..1 |
| **Sound** | | |
| `volume` | Loudness of its sounds; 0 is silent. | 0..4; 1 |
| `pitch` | Pitch of its sounds. | 0.25..4; 1 |
| `sounds` | Plays something else in place of a sound it makes: another built-in sound, none, the game's own audio or a callback: `{ explosion: 'thunder', whoosh: false, hit: { url: '/sfx/clang.ogg' }, coin: (e) => myAudio.play(e) }`. | None |
| **Camera and light** | | |
| `shake` | Camera shake only; 0 for none. | 0..4; 1 |
| `zoom` | Camera zoom punch; 0 for none. | 0..4; 1 |
| `hitstop` | Hit-stop, the short freeze on impact; 0 for none. | 0..4; 1 |
| `flash` | Opacity of its full-screen flashes; 0 leaves them out, and the flash limiter does not count them. | 0..1; 1 |
| `light` | Brightness of its lights; 0 for none. | 0..4; 1 |
| `reduced` | Plays the calm reduced-motion version, even when the game has not asked for reduced motion. | `false` |
| **Ready-made, by part, by parameter** | | |
| `variant` | One of the effect's ready-made restyles, by name, or a list of them stacked, each laid over the one before: `['toxic', 'mini']`. | None |
| `parts` | By name or role (`@physical`, `@light`, `@cue`, `@ornament`); a name wins in the same map. Named parts: `{ ring: { colors: '#ffffff' }, sparks: { off: true } }`. Each part takes `off`, `colors`, `size` (0..8), `opacity` (0..1), `glow` (0..4), `density` (0..2; 0 draws none of its particles), `hue`, `saturation` and `brightness` (0..4), `delay` (seconds of the effect's time, -10..10), `speed` (0.1..10), `offset` (`[along, across]` its forward axis, in units), `rotation` (radians), `stretch` (`[along, across]`, each 0.1..10), `sprite` (a mark, or a picture of the game's own) and `blend`. | Each 1, or none |
| `params` | The effect's own parameters, by name. | Each its own range and default |
| `vary` | A different take by number: every parameter moved inside its range, the same way for the same number. A number, or `{ seed, amount }`; parameters given by name still win. | None; `amount` 0..1, 0.5 |
| **Play and cue only** | | |
| `offset` | Pre-roll in **effect seconds**, not a position. Start a looping field full with about one cycle: `fx.play('ambient.embers', { x, y, z, offset: 3 })`. A combo, composition or sequence passes this to each step unless overridden. | 0 by default; at most 600. Negative values wait instead. |
| `hold` | Game seconds from the delayed start until release for a loop, sustained or reactive effect. Pre-roll does not count. | `Infinity` until stopped; a cue can supply a default. |
| `follow` | Called as the clock advances: returns where the thing it stays on is now, `[x, y]` or `[x, y, z]` in the game's coordinates, and the effect moves there; `null` leaves it where it is. | None |
| `onEnd` | Called once when the play has finished by itself, or after `stop()` once its release is over. | None |
| `shared` | A style this play shares with others, laid under its own options and over the game's styles and the event's binding. `fx.sequence` and `fx.compose` set it for their steps. | None |

## One preset for the whole game

Give the game a palette, pace, sound level and camera feel once. Save `look.text` next to your game settings, or
pass it to someone adding effects. Use the same theme and element lists in the same order (`--theme all --elements`
for the lists below). With script tags, use `OpenVFX.preset` with `OpenVFX.THEMES` and `OpenVFX.ELEMENTS`.

```ts
import { createVfx, preset } from './vfx/core/index.ts';
import { THEMES } from './vfx/themes/index.ts';
import { ELEMENTS } from './vfx/elements/index.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const look = preset('pixel gold #dc143c fast quiet shake=0.5', { themes: THEMES, elements: ELEMENTS });
const fx = createVfx({ ...look.options, effects: EFFECTS }); // or mountCanvas(canvas, { ...look.options, effects: EFFECTS })
```

`options` supplies `theme`, an optional `element` for elemental effects, and `styles['*']`. The effect's style, the
event binding, a shared style and the play come after `'*'`, in that order. A variant is laid just under the style
that names it. So an answer's own colours or variant can recolour the effect again. **If the answer names its own
`theme`, remove that option to keep the game's theme.** The preset's other settings still apply: multipliers such
as `speed` multiply, `hue` adds, and settings such as `edge` stay until a nearer style replaces them.

**Grammar.** Separate tokens with whitespace or commas, in any order and case. Keep `=`, `~` and `@` inside a
token. Numbers are finite signed decimals (including `.5` and `1e-3`).

- A theme and an element by id or [search alias](../core/find.ts). `cartoon` means `toon`, `pixelated` means
  `pixel`; `electric`, `electrical` and `electricity` mean `lightning`, `fiery` and `flaming` mean `fire`, `icy`,
  `frost` and `frozen` mean `ice`, `toxic` means `poison`, and `magical` means `arcane`. First theme and first
  element win, including mixes and seeds. The default is the first theme and no element. Both
  lists are optional: without them there are no names to match and the default theme is `themeFrom(0, [])`.
  For custom ids use letters a–z or digits, with `-`, `_` or `.` allowed after the first character. `theme=id` and
  `element=id` select just that id even if it is another word too.
- `neon~toon@0.5` or `mix=neon~toon@0.5` mixes two themes, from the first at 0 to the second at 1.
  `theme-seed=7` and `element-seed=7` use `themeFrom(7, themes)` and `elementFrom(7)`.
- Colour words (`red orange yellow gold golden green cyan blue violet purple pink white black silver teal magenta
  brown grey gray lime amber turquoise aqua`) or `#rrggbb`, together in order. The first four distinct colours
  become `colors`: main, second, highlight, hot core, skipping roles the effect does not paint with.
- Search manner words: `tiny small big huge giant`, `slow fast quick lingering`, `faint soft intense violent`,
  `sparse dense`, `wide narrow`, `clockwise counterclockwise`. `upward`, `downward`, `leftward` and `rightward`
  set `look.play.rotation` **only**:
  direction belongs to a play, not a game style. Use `fx.play(id, { ...look.play, ...options })` to take it too.
- Named numbers as `key=value` and the following volume words. The last setting for each field wins, including
  fields set by words. For example `faint intensity=1` keeps the lower opacity from `faint`.

| Word | Equivalent |
| --- | --- |
| `silent` | `volume=0` |
| `quiet` | `volume=0.5` |
| `loud` | `volume=2` |

| Numeric keys | Range |
| --- | --- |
| `level`, `opacity`, `edge`, `solid`, `jitter`, `flash` | 0..1 |
| `glow`, `saturation`, `brightness`, `light`, `volume`, `shake`, `zoom`, `hitstop` | 0..4 |
| `intensity`, `speed`, `density`, `particleSize` | 0.25..3, 0.1..10, 0..2, 0.1..8 respectively |
| `chunk`, `pitch` | 0.25..4 |
| `outline`, `pixel`, `fps`, `delay` | 0..0.5, 0..16, 0..120, 0..60 respectively |
| `gravity`, `wind`, `spin` | −4..4, −200..200, −60..60 respectively |
| `scale` | Positive; zero or less resets to 1 |
| `hue`, `lift`, `order`, `vary` | Any finite number (`vary` is a seed) |

`unknown` lists unrecognised or malformed tokens in input order, keeping their spelling. Non-string input returns
the default look and `[input]` in `unknown`. `ignored` lists recognised tokens entirely displaced by other choices,
including duplicate or excess colours. `clamped` lists each adjustment as `{ key, from, to }`, even if later replaced.

`text` keeps the resolved theme, element, hex colours, width and direction words, then numeric settings in a fixed
order. With the same lists, parsing it again gives the same `options`, `play` and `text`. Aliases and equivalent
number spellings collapse; it does not compare pictures, equate different seeds or mixes, or drop explicit defaults
such as `speed=1`. For example the preset above becomes `pixel #ffd700 #dc143c speed=1.6 volume=0.5 shake=0.5`.

## Impacts on different surfaces

Give `play`, `cue` or an event binding a `surface` to add a material reaction at the point of contact.
The play's options override the binding. Leave `surface` out of both for the original effect alone.

```ts
// A shot travels right and hits a wall. The wood chips fly back to the left.
fx.cue('bullet.impact', { x, y, direction: [1, 0, 0], surface: 'wood', surfaceNormal: [-1, 0] });
fx.play('jump.land', { x, y, surface: 'water' });
```

`surfaceNormal` points **out of** the material. Give `[x, y]` or `[x, y, z]` in game coordinates, not a target
point. On a canvas with y down, `[0, -1]` points up. In 3D the player projects the vector into the current view.
Without a normal, the spray follows `direction`, then `rotation`, then screen up. The main effect keeps its own aim.

The rule uses the effect definition, not the name of the cue. Categories `impact`, `footstep` and `explosion`
qualify. So do effects listing `hit`, `impact`, `footstep`, `land`, `bullet` or `explode` in `events`, including
dotted names such as `land.heavy` but not `hit.miss`. `shield.hit` and `barrel.explode` also count. Categories
`screen`, `ui`, `text` and `transition` never qualify, even if they answer a hit event.

Install the companion alongside the main effect, just as for a combo. If it is missing the player warns once and
still plays the main effect. Unknown surface names also warn once per name and leave the main effect unchanged.
The companion adds no extra sound or camera shake.

| `surface` | Companion to install | What it adds |
| --- | --- | --- |
| `metal` | `impact.bullet-ricochet` | Hot sparks without the tracer |
| `stone`, `dirt`, `wood` | `impact.surface-hit` | Grey dust and chips, earthy clods, or tan splinters and sawdust |
| `sand`, `snow` | `footstep.dust` | A low fan of golden sand or soft white powder |
| `water`, `flesh` | `footstep.splash` | Blue droplets and ripples, or a fan of red droplets without rings |
| `ice` | `ice.hockey-stop-ice-spray` | Blue shards without skate tracks |
| `grass` | `nature.leaf-dust-puff` | Green clippings without the whole leaf |

Material colours are defaults. Set `styles['*'].colors` for all effects or, for example,
`styles['impact.bullet-ricochet'].colors` just for the sparks. The play's `colors` and `handle.style({ colors })`
recolour both the impact and its reaction.

One handle moves, scales, stops and kills both plays. As with a group, `stop()` releases loops and lets one-shots
finish. Use `kill()` to remove everything immediately. `onEnd` runs once after both finish naturally.

## Endless styles and elements

The named themes and elements are not the only looks. `core/mix.ts`, installed with the core, makes complete themes
and elements that go wherever a named one goes (`theme` in `createVfx`, in one play or in `styles`; `element` in
`createVfx` or in one play). The same input always gives the same result.

- **Between two.** `mixThemes(a, b, t)` and `mixElements(a, b, t)`: `t` from 0 (`a`) to 1 (`b`), 0.5 by default.
- **Made.** `makeTheme(base, changes)` changes some things in a theme: `colors` rebuilds its palette around one
  colour (a brand colour), a list or exact roles; `hue`, `saturation` and `brightness` tone it; and any of its own
  settings (`edge`, `outline`, `glow`, `fps`, `pixel`, `chunk`, `solid`, `sprites`, `motion`, `sound`, `font`) can
  be set. `makeElement({ color })` or `makeElement({ colors })` makes an element from one colour or a few, with
  `lift`, `jitter`, `pitch` and `sprites` if you want them.
- **By number.** `themeFrom(n, THEMES)` and `elementFrom(n)` are style and element number `n` of an endless
  generated family. A level, a biome or a player keeps its number, and so its look.
- **Look number N.** `permute({ effects: EFFECTS, themes: THEMES, elements: ELEMENTS }, n)` picks an effect, a style
  (one of the game's, a mix of two or a generated one), an element for an elemental effect (else null) and a `style`
  holding a take by number and sometimes a variant or two.

A mixed or generated style is a starting point to look at, not a guarantee of taste: look at it over the game and
keep the numbers you like. Generated styles, and mixes of two, are either clearly soft (`edge` over 0.2 and no
`solid`) or clearly flat (`edge` 0.2 or less and `solid` over 0); `makeTheme` makes whatever it is told. `themeFrom`
and `permute` read the `THEMES` and `ELEMENTS` lists: install them with `--theme all --elements`. Sprite sheets are
baked in the named themes ([SPRITE-SHEETS.md](SPRITE-SHEETS.md)).

Pass an element itself, never its name: `element: 'earth'` is refused with one warning through `on.warn`, and the
effect is drawn with the game's element (or none, when the name was given to `createVfx`). At run time an element a
game writes itself needs only `roles` (`lift`, `jitter` and `sound.pitch` are optional numbers); the `Element` type in
`core/types.ts` still lists every field, so in TypeScript build one with `makeElement`.

```ts
import { createVfx } from './vfx/core/player.ts';
import { elementFrom, makeElement, makeTheme, mixElements, mixThemes, permute, themeFrom } from './vfx/core/mix.ts';
import { neon } from './vfx/themes/neon.ts';
import { toon } from './vfx/themes/toon.ts';
import { THEMES } from './vfx/themes/index.ts';
import { ELEMENTS, fire, ice } from './vfx/elements/index.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const brand = makeTheme(neon, { colors: '#ff2d95' });   // the game's own style, from its brand colour
const fx = createVfx({ theme: brand, effects: EFFECTS });
fx.play('explosion.blast', { x, y, theme: mixThemes(neon, toon, 0.5) });   // a style half way between two
const acid = makeElement({ color: '#7cff6b' });   // an element from one colour
fx.play('explosion.blast', { x, y, element: acid });
fx.play('explosion.blast', { x, y, element: mixElements(fire, ice, 0.5) });   // half one element, half the other
const level = { number: 7 };
const levelStyle = themeFrom(level.number, THEMES);   // style number 7: the same every time, so the level keeps it
fx.play('impact.hit-spark', { x, y, theme: levelStyle, element: elementFrom(level.number) });   // and element number 7
const look = permute({ effects: EFFECTS, themes: THEMES, elements: ELEMENTS }, 42);   // look number 42 of everything installed
fx.play(look.effect, { x, y, ...look.style, theme: look.theme, element: look.element });
```

## Automatic backdrops

A glow that stands out in a dark cave can disappear against snow. Set `backdrop: 'auto'` to choose the theme's
usual or light-background colours separately for each play, even when both halves of the screen are visible at once.

```ts
const fx = createVfx({ theme: neon, effects: EFFECTS, unit: 48, yDown: true, backdrop: 'auto' });
fx.play('pickup.coin', { x: 120, y: 90 });
fx.play('heal.aura', { x: 640, y: 240, backdrop: 'light' }); // pin just this play
```

You can also set `profile: { backdrop: 'auto' }` as a default, or opt in on one play, cue or style. A play's style
wins over the player's `backdrop`, which wins over the profile. Without a readable picture, an automatic play uses
the player's fixed backdrop, then the profile's fixed backdrop, then `'dark'`. Omitting the setting keeps the
usual dark backdrop and does not read the scene.

On the first draw after a play starts, the host measures the visible area around its position, using the effect's
extent, unit size, scale and camera. One-shots keep that choice. Loops, sustained and reactive effects check on
shared quarter-second boundaries in game time, so they can follow `moveTo`, `follow` or a moving camera.
A small change around the brightness threshold does not switch the colours.

All plays on a host sample one cached 64 by 40 picture. Set `backdropIntervalMs` on the host options (on
`createVfx` for the Canvas 2D bridge) to change the minimum gap between snapshots. It defaults to 200 ms of game
time, clamped to 100–250 ms. A lower value can pick up changes sooner when new plays start, at the cost of more
reads. This setting alone never enables measurement.

Each RGBA snapshot transfers 10 KiB. The first read, a seek backwards or a gap longer than half a second can
stall the frame while the GPU finishes drawing. WebGL2 refreshes normally use a pixel pack buffer: the host
keeps using the previous picture until a later draw finds the fence ready. A short play can therefore keep a
choice based on an older picture. Without fence support, and on the Canvas 2D fallback, reads are synchronous.

**Frame cost.** In a 1280 × 720 headless browser test, frames starting a read averaged 4.0 ms on `mountCanvas`
over a WebGL game canvas and 10.1 ms on the WebGL2 Canvas 2D bridge. Frames without a new read averaged 0.4 ms
and 6.2 ms respectively. These are whole-frame times, not a fixed cost per play. They include the first synchronous
sample; subsequent asynchronous submissions averaged 1.7 ms and 9.7 ms per frame respectively. The test ran three
240-frame trials after warm-up, with a hit every six frames and a forced flush. A busy scene with 12 staggered
loops and hits at that rate started 10 reads in 120 frames at 60 Hz. Nine other frames collected completed buffers.
A read can still be expensive, especially on the bridge. Measure on your target device or use a fixed backdrop.

- The Canvas 2D bridge and both OpenGames 2D hosts use the world drawn so far. Call them before drawing the HUD.
- `mountCanvas` uses its `background` colour or picture, otherwise its `scene` provider. A warp and a measurement
  can share the same picture. A readable canvas, image or video under a game overlay also works, including the
  game canvas in Phaser and PixiJS. Draw before a WebGL game discards its drawing buffer.
- A page overlay, a plain HTML element, three.js, OpenGames 3D and a player used without a picture use the fallback.
  So do unreadable cross-origin pictures and areas that are entirely transparent or off screen. CSS behind a
  transparent canvas is not part of the picture.

## A web game with its own effects canvas

`hosts/canvas.ts`. `mountCanvas(canvas, options)` draws on a canvas you give it. To lay effects over a game canvas
or a web page that was not built for it, use the overlay host instead (`hosts/overlay.ts`, below).
Positions are the canvas's CSS pixels, origin top left, y down, 48 pixels per unit unless you pass `unit`.

`host.start()` updates and draws on every animation frame. To use the game's own loop instead, call
`host.vfx.update(dt)` and `host.render()`. Call `host.resize()` when the canvas changes size.

When the canvas is the whole picture (a preview, a still, a game your own code draws first), pass `background`: a
colour (`'#e9ecef'`, `0xe9ecef`) or a function that returns a picture filling the canvas. The canvas then holds it
before the effects, in place of being cleared see-through, so `multiply` and `screen` blends are exact. The same
function may be given as `scene`: the picture is then read once a frame and used for warps too.

Not supported: effects do not move with a game camera (use `hosts/overlay.ts` for that). Warps run only when you
pass `scene`, a function that returns the game's picture; a WebGL game canvas reads as blank unless it was created
with `preserveDrawingBuffer` or the effects are drawn in the same task as the game's frame. Lights are not shown.

### Hotter light

Pass `hdr` to `mountCanvas` to draw light through the light path: `mountCanvas(canvas, { theme, effects, hdr: 1 })`.
When omitted, the canvas uses its starting theme’s `hdr` (1 for [cinematic](FLIPBOOKS.md#cinematic-particles), otherwise 0). Pass `hdr: 0` to turn it off. Per-play themes do not change the light path for other plays.

- **What it does.** Light is gathered in a linear half-float buffer instead of being added up in 8-bit colour. A
  bolt, a flash or a spark gets a white-hot middle, coloured flanks and a halo. The look is strongest on effects
  made of light (lightning, beams, sparks, flashes) and small on effects that are mostly plain colour.
- **How much.** `hdr` runs from 0 (off) to 2, and 1 is the look it was tuned for. Change it while the game runs
  with `host.hdr = 0.6`; the next frame uses it.
- **Styling still decides.** Every colour comes from the effect's own colour roles, so `colors`, `hue`,
  `saturation` and the rest work as before. `glow: 0` on a play leaves it no light to burn.
- **What is left alone.** Text, layers over the whole screen (a flash, a tint), `multiply` and `screen` blends
  and warps are drawn as always. Over a light backdrop effects draw light as colour, so little changes there.
- **Where it works.** With a `background` and on a see-through canvas alike. The host does not have the picture
  under a see-through canvas, so the light is laid on as if that picture were dark; over a bright page a faint
  glow reads a little stronger than it would in one buffer.
- **Cost.** Each frame draws the effects a second time and adds about a dozen small passes. Measured at 1280 x 720
  with 25 plays at once (85 layers) on an integrated GPU: 85 draw calls and 2.4 ms a frame without it, 182 and
  3.9 ms with it.
- **Fallback.** A browser that cannot draw to a half-float buffer draws the usual picture.
  `host.renderer.lit` says whether the last frame went through the light path.

The other WebGL2 hosts, the three.js host and sprite sheets do not have it yet.

## A Canvas 2D game

`hosts/canvas2d.ts` draws on a hidden canvas and copies the result into the game's own context wherever the game
calls `bridge.draw(ctx, fx)`, usually after the world and before the HUD. Create the player with `createVfx`,
choose `unit` and pass `yDown: true` and `sceneImage: true` for warps. [Automatic backdrops](#automatic-backdrops)
work on both the WebGL2 and Canvas 2D paths, independently of `sceneImage`.

The bridge tries WebGL2 first. If the browser blocks it or cannot create a context, the same code runs with
Canvas 2D automatically. If the bridge loses its WebGL2 context later, it switches to Canvas 2D on the next
draw and stays there for the rest of its lifetime. Active effects continue on the same clock. You can still
await `bridge.warm(fx)`. Players first warmed on Canvas 2D resolve immediately with zero shaders. Earlier
warm-ups keep their original promises.
Marks, pictures, ribbons, text and basic shapes follow the same player, clock and camera. Edges, colours,
blending and pixel styling can differ. Custom local shaders become a soft glow. Screen effects use simpler
tints, paths and fades. Scene warps and unrecognised full-screen shaders are skipped.

`bridge.draw(ctx, fx)` uses the context's current transform. Call it inside the same save, translate and scale the
world is drawn with, and effects sit in world coordinates and follow the camera. Call it with no transform and they
sit in canvas pixels.

```ts
import { createVfx } from './vfx/core/player.ts';
import { createCanvas2dBridge } from './vfx/hosts/canvas2d.ts';
import { neon } from './vfx/themes/neon.ts';
import { BINDINGS } from './vfx/events/bindings.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const fx = createVfx({ theme: neon, effects: EFFECTS, events: BINDINGS, unit: 48, yDown: true, sceneImage: true });
const bridge = createCanvas2dBridge();
fx.cue('pickup.coin', { x: 200, y: 120, text: '+25' });

function frame(dt: number): void {              // dt in seconds, from the game's own loop
  fx.update(dt);
  drawWorld(ctx);                               // the game's own drawing
  bridge.draw(ctx, fx);                         // effects on top of the world
  drawHud(ctx);
}
```

On a frame with a warp, the WebGL2 bridge copies what the canvas shows at that moment.
For a short example, see [Canvas 2D](QUICK.md).

### Lighting a Canvas 2D game

Lighting is off by default. Ask the player to collect lights and the bridge to draw them. Keep the same frame
loop as above: draw the world first, then the effects, then the HUD.

```ts
const fx = createVfx({ theme: neon, effects: EFFECTS, unit: 48, yDown: true, lights: true, sceneImage: true });
const bridge = createCanvas2dBridge({ lights: { bloom: 0.65, relight: 1 } });
fx.play('lightning.strike', { x: 200, y: 280 });
```

`lights: true` on the bridge uses the two amounts shown. Both run from 0 (off) to 1 on WebGL2 and on the
Canvas 2D fallback. The bridge follows the position, colour, reach and changing brightness of each effect's
lights. An effect without lights casts none. Pass `light: 0` on a play to turn its lights off.

- **Bloom** softens the bright parts of local effects into a halo, visible even over black. The bridge works at
  a quarter of the width and height. It leaves the game picture and full-screen flashes out of the blur.
- **Relight** brightens the surface under a light. Black stays black, the gain is at most about 1.8 times, and
  overlapping lights take the strongest value per colour channel instead of adding up. Both paths taper the
  gain near white. Halos can differ because the fallback approximates shader shapes and blur. WebGL2 uploads the game
  picture once on these frames, sharing it with warps. Without `sceneImage: true`, or if the fixed-size target
  differs from the size of the game canvas, only bloom runs.

Reduced motion turns off the extra lighting. With the default `flashSafe` setting, lights that cover a large
part of the screen are dimmed together. The player's limit on full-screen flashes still applies.

## Rendering quality

### Automatic depth in three.js

In a floor view above Lite (level 4 or higher, after the cold frame), `mountThree` reads each typed effect's layer names and drawing primitives. Recognised ground rings, shockwave discs, scorch marks and simple shadows lie on the floor through the play origin. Soft halos sit behind the core, smoke a little higher and farther back, and loose particles in front. The offsets follow the world's axes as you orbit. The core and draw order stay put. Layers already on the ground keep their placement. Screen views (`ground: 'screen'`), reduced motion, clipped or graphic layers, flat outlined or pixel looks and unclassified effects skip inference. WebGL2 and Canvas 2D hosts do not request it.

- Keep the authored arrangement for one play with `host.vfx.play(id, { depthLayout: false })`, for every play via `styles: { '*': { depthLayout: false } }`, or for one part via `parts: { sparks: { depthLayout: false } }`. Authors can put the same switch on a layer. It skips all automatic choices, not explicit ground, volume, picture or flight instructions.
- Suitable point and disc sprays, chips, embers and droplets gain spatial emission. Inferred sprites keep the original birth schedule, colours and in-plane trajectory and sample the depth of a recorded sparks, debris, fountain or vortex take when available. Fields use their existing spatial shader and can explicitly select any baked path in `paths/`, including `swarm`, `flutter`, `spiral-rise`, `splash-crown`, `orbit-shell` and `drift`. Without a take the launch is analytic. Use `particles3d: false` on a part or layer to skip the inferred launch but keep placement, or on the host to disable spatial particles. `paths: false` disables path loading.
- For `rings`, a one-shot `impact` can shed `droplets` (`drop` sprites from an arc) or `sparks` (`spark` sprites from a line). A directed burst of multiple moving particles under downward gravity starts exactly on the source and gains shallow depth as it travels. Moving point or disc emitters whose names end in `embers` or `cinders` can spread in depth when buoyant. A sustained `motes` rate emitter with stationary `mote` sprites inside a filled disc gives each mote a fixed depth at birth. These rules skip graphic bindings, orbit, pull, `each` callbacks and velocity stretch, keeping the ring artwork together.
- Matching [matter layers](VOLUMES.md#automatic-matter) can request a base sheet from `./vfx/sheets`. Set `matterSheets` to another base directory or `false` to stop those requests. Density URLs are independent (`volumes.sequences`). Use `volumetric: false` on a part or layer to skip automatic matter, or `volumes: false` on the host for sheets without ray marching. Serve the assets you want; presets do not install them.

### Presets

`mountThree` and `mountCanvas` accept `quality`. Read or set `host.quality` while playing; read `host.qualityLevel` for the current numeric level. The Canvas 2D bridge accepts the same names; its CPU fallback ignores GPU features. Only three.js draws boxes. The gallery uses Auto unless the visitor picks a different setting.

| Quality | Six-way panels | Spatial particles / paths | Volume ceiling | Sheet lights | Asset bytes¹ | Steady ms¹ |
| --- | --- | --- | --- | --- | --- | --- |
| `lite` | off | flat / off | 0 | 4 radial effect lights | 214,393 | 3.1 |
| `balanced` | with lights | on / on | 0 | 4 | 374,718 | 4.3 |
| `high` | with lights | on / on | 3, half resolution | 8 | 481,023 | 6.8 |
| `best` | on | on / on | 16 safety limit, full resolution | 14 | 481,023 | 8.8 |
| `auto` (default) | adapts | adapts | 0–3 | up to 8 | 374,718 | 4.0 |

¹ Example, not a guarantee: [three overlapping rolling-smoke sheets](VOLUMES.md#host-and-performance) with two moving points and opaque depth, 1280×720 on an integrated GPU (ANGLE D3D11). Asset totals include the installed base sheet, with a directional companion from Balanced and one shared density file at High and Best. Auto drew no volumes in this run. Cold first draws took 40–68.5 ms with warming disabled. A procedural shape alone does not fetch a density. No preset automatically installs base sheets. Missing assets keep the ordinary drawing or analytic flight. Use `warm` and `host.warmed` for ordinary programs, or explicitly load pictures or paths before play.

- Individual options win: `sixWay`, `particles3d` and `paths` are booleans; a string for `paths` replaces the default `./vfx/paths` directory. `volumes` accepts `'auto'`, a boolean or [sequence options](VOLUMES.md). `budget.sheetLights` (0–14) and `budget.volumes` limit the work. The separate `sheetLights` array supplies scene lights. Only the three.js floor view can request inferred base pictures; see below.
- `governor: false` uses the selected profile without sampling; a number 0–10 pins a level. Explicit presets do not adapt unless given `governor: true`. Direct players, automated verification captures and bakes do not depend on wall time. The default shared meter samples once per page paint; the first participating host supplies `budget.frameMs` (default 20). Use `sharedGovernor: false` for an independent loop. Set `host.paused = true` to suspend drawing. Supply the game's `webgl` renderer to three.js for canvas visibility, size and asynchronous compilation.
- Auto starts flat. A connected canvas under 200 CSS pixels on its shorter side stays flat. A low profile tops out at level 4, mid at 8 (two boxes), high at 9. Without a profile, memory, hardware threads and touch support lower the ceiling on smaller devices. Level 10 is never selected automatically. An exponential mean (weight 1/8) above 105% of target for six frames lowers one level; below 90% for 45 frames raises one. Failed raises back off. Changes to admission keep running plays' boxes until the play ends, subject to hard limits. Hidden canvases skip drawing; a shared page spends its box and sheet-light allowance across visible Auto players.
- Levels 0/1/2/3 allow 25/50/75/100% of field particles with flat shading. Levels 4/5/6 enable 2/4/8 directional lights. Levels 7/8/9 add 1/3/3 boxes with 14/20/28 ray steps at quarter/third/half resolution. Level 10 allows 16 boxes at 40 steps, full resolution, and 14 lights. Particle counts still respect the game's budget.

## three.js

Use `node tools/vfx.mjs info projectile.homing-missiles --brief --host three` for a world-space play call,
or `node tools/vfx.mjs find "leftward bolt" --code --host three` for a match and a snippet for your existing
scene, camera and render loop. Bulk `--each` shares one mount. Compare effects with
`node tools/vfx.mjs info --brief ambient.embers ambient.dust-motes --host three`: common options appear
once, and `--json` returns an array for multiple IDs. Without `--host three`, `find --code` prints a canvas page.
Each effect lists its default reach from the centre (before `scale`), any `area` parameter, timing and placement:
floor at the play's y, camera-facing, in world space or on screen. Mixed effects list their main anchor; for
example, a floor ring can also emit camera-facing sparks. A loop's duration is one cycle, not its lifetime.

`hosts/three.ts`. `mountThree(THREE, { scene, camera, theme, effects, events })` adds the effects to the game's own
scene as meshes, so they depth-test against its objects, sort with its transparent objects and go through its
post-processing. Pass your own `THREE` namespace in; the host never imports a second copy. Positions are three's
world units, y up, one unit per effect unit. Point a directional effect with `direction` (a world vector) instead of
`rotation`.

Each frame, call `fx.update(dt)` before `renderer.render(scene, camera)`. `fx.sync()` updates the meshes after the
camera moved without advancing time. Ground layers lie on three's floor (the XZ plane); for a 2D game drawn with
three.js, pass `ground: 'screen'`. Pass `lights: true` to drive a small pool of point lights from effects' lights.
`depthBias` (default 1) tests camera-facing layers as if they were nearer the camera by that many times their own
half-size, so a shield shows in front of the character it surrounds; use 0 with a logarithmic or reversed depth
buffer. `toneMapped: true` lets three's tone mapping reach the effects when the game draws straight to the screen
with tone mapping on; through a post-processing composer the output pass tone-maps everything whatever it says.

```ts
import * as THREE from 'three';
import { mountThree } from './vfx/hosts/three.ts';
import { neon } from './vfx/themes/neon.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const fx = mountThree(THREE, { scene, camera, theme: neon, effects: EFFECTS });
fx.vfx.play('impact.hit-spark', { x: 0, y: 1, z: 0 });
// each frame, before renderer.render(scene, camera):
fx.update(dt);
```

For bloom, draw into a linear half-float or float target and pass `emissiveGain: 4` (default 1). A layer that is
half light then emits `0.5 + 0.5 × 4` times its usual linear colour. Opacity, multiply and screen blends, and point
lights stay the same. Apply your bloom before the final tone map. Pass `webgl: renderer, warmTarget: target` to
warm the programs for that target rather than the canvas.

For soft particles, pass `softParticles: { depth: target.depthTexture, distance: 0.25 }` with a `THREE.DepthTexture`
attached to a separate target. Draw the scene without effects into it every frame, using the same camera and filling
the texture with the view. The host reads the drawing camera's `near` and `far`. Use standard perspective or
orthographic depth, not logarithmic or reversed depth. World layers fade over the last `distance` world units in
front of a surface, measured along the view axis before `depthBias`; ground decals and screen layers do not fade.
Omit the option or set `distance: 0` for the usual depth test alone.

For warps, pass `sceneColor: target.texture` with the linear scene colour before tone mapping. The host plays and
warms the warp instead of its fallback. Without the texture it uses the fallback. With `createThreeRenderer` and
a separate player, also set `sceneImage: true` on the player and its warm-up list.

One extra pass can supply both textures. If the game already has such a pass, reuse it. Never sample a texture
attached to the current draw target.

```ts
const depth = new THREE.DepthTexture(width, height);
const source = new THREE.WebGLRenderTarget(width, height, { depthTexture: depth, type: THREE.HalfFloatType });
const host = mountThree(THREE, { scene, camera, webgl: renderer, theme: neon, effects: EFFECTS,
  sceneColor: source.texture, softParticles: { depth, distance: 0.25 } });
// Each frame, after moving the camera:
host.update(dt);
host.renderer.object.visible = false;
renderer.setRenderTarget(source);
renderer.render(scene, camera);
host.renderer.object.visible = true;
renderer.setRenderTarget(null);
renderer.render(scene, camera);
```

Resize and dispose of `source` in the game; the host borrows the textures. After context restoration, redraw the
source before drawing effects. A warm-up interrupted by context loss reports `lost: true`; call `host.warm(renderer)`
to warm again explicitly, or let the next draw start it.

Not supported: three's `WebGPURenderer` (the shaders are WebGL2 GLSL).
See the [orbit example](VOLUMES.md#orbit-example) for a 3D scene.

### Ground contact, residue and heat

`mountThree` can put a play in contact with a plane. By default the plane is horizontal and passes through the
play's origin. To drop sparks from a raised emitter onto a shared floor, give the floor's world height instead:

```ts
const host = mountThree(THREE, { scene, camera, webgl: renderer, theme: neon, effects: EFFECTS,
  quality: 'high', groundPlane: { height: 0, normal: [0, 1, 0] }, lights: true, maxLights: 3 });
host.vfx.play('impact.anvil-sparks', { x: 0, y: .38, z: 0 });
```

`groundPlane.normal` is an upward world vector, normalized by the host. With `height`, the plane passes through
`[0, height, 0]`; without it, through the play. The normal also sets the axes for ground layers. This is one plane,
not a terrain query or a collision mesh. `ground: 'screen'` and `lite` skip the new projections and contacts.

| Option | Balanced | High / Best | Auto | What it does |
| --- | --- | --- | --- | --- |
| `groundContact` | on | on | level 4+ | Bounce sparks and embers, settle chips, flatten drops briefly on landing. Requires spatial particles. |
| `decals` | on | on | level 4+ | Leave a colour-role mark sized from the play's extent. |
| `contactShadows` | on | on | level 5+ | Project a soft footprint from dense layer opacity, size and volume density. |
| `heatHaze` | off | on | level 8+ | Refract the scene around visible hot layers, except in reduced motion. |
| `lights` | opt in | opt in | opt in | Drive the existing fixed pool of real scene point lights. |

Set any switch to `false` to opt out. The governor won't enable a heat copy below level 8 even with `heatHaze: true`.
`particles3d: false` also disables contact. As before, flat startup frames and particles waiting for a spatial
shader use the flat fallback. Contact is for particle centres, not the outer edges of a billboard. Ballistic fields
and free sprite sprays use bounded rebounds; the baked paths keep their own recorded collisions. `Styling.floor`
still specifies a local floor. Arbitrary scripted trajectories, orbiting ornaments and simulation layers aren't
physics bodies.

Explosions and impacts scorch, fire leaves soot, liquid wets and ice frosts. Ice and water materials take priority
over impact. An automatic mark lasts only while its source draws. For a mark that outlasts the flame or impact,
give the effect its own `space: 'ground'` layer and allow time for it in the effect's duration.
Shadows use the strongest visible directional light under the supplied scene, or project straight down. They are
soft approximations, not shadow maps. For `lights: true`, `maxLights` defaults to 4 and `lightScale` to 0.25.
Above Lite the strongest `intensity × radius²` emissions get the available slots; the frame's draw order is unchanged.

Automatic heat reuses the haze warp and a supplied linear `sceneColor`. Without that texture, direct WebGL screen
draws share one viewport copy per hot render (about 3.52 MiB at 1280×720, RGBA8). Offscreen targets and XR need a
separate `sceneColor`. This copy doesn't enable authored warps or change their fallback policy. As a screen-space
warp, haze can bend a foreground object too. No new external texture files are needed.

These measurements cover six simultaneous plays (two blasts, two ignitions, an anvil strike and a splash) at High, 1280×720, with
warm-up disabled. The table gives whole-frame milliseconds including a blocking pixel read, not incremental costs.
The last column is the median of 61 frames after two seconds. Example on an integrated GPU (ANGLE D3D11):

| Switches enabled | First | Longest in first 2 s | Steady |
| --- | ---: | ---: | ---: |
| None | 1730.3 | 1730.3 | 4.8 |
| Ground contact | 72.3 | 72.3 | 4.2 |
| Decals | 577.0 | 577.0 | 4.4 |
| Contact shadows | 69.3 | 69.3 | 4.0 |
| Heat haze | 257.6 | 257.6 | 5.1 |
| Lights | 156.0 | 156.0 | 4.6 |
| All | 83.9 | 83.9 | 5.5 |

Each row starts a fresh page, not a fresh driver cache. The first row pays startup costs; a lower number on a
later row does not mean enabling a feature makes rendering faster. Measure on the target device.

## An overlay above any page or engine

`hosts/overlay.ts`. `mountGameOverlay(gameCanvas, options)` lays a transparent WebGL2 canvas exactly over a game
canvas OpenVFX did not create and keeps it in step with the canvas's CSS box and the device pixel ratio. It never
touches the game's own context, so it does not depend on what the game draws with (WebGL1, WebGL2, WebGPU or
Canvas 2D). Positions are the game's
world coordinates, mapped to the screen by a 2D camera, y down, 48 per unit.

Every frame, after the game has drawn: `fx.setCamera({ x, y, zoom })` (or `fx.setMatrix(m)` for an engine that
hands out its camera matrix), then `fx.update(dt)` and `fx.render()`. For a game with no loop hook, `fx.start()`
does the update and render; set `fx.paused` during hit-stop or a pause menu.

**Phaser 3 and 4**: `hosts/phaser.ts`. `mountPhaser(game, { camera: () => this.cameras.main, ... })` follows one
Phaser camera and is driven by Phaser's own loop. Positions are world coordinates, like the game's sprites.

**PixiJS 8**: `hosts/pixi.ts`. `mountPixi(app, { world: () => world, ... })` follows the container the game uses as
its camera and is driven by `app.ticker`. Positions are that container's coordinates. See [Hosts](HOSTS.md) for both setups.

Not supported, by design: effects are always above everything on that canvas, HUD included, and cannot sit between
the game's layers. The game's post-processing and filters do not reach them, and a screenshot of the game canvas
alone does not contain them. Warps draw their fallback. Lights are not shown.

## OpenGames

Three hosts for [OpenGames](OPENGAMES.md) games share one bridge in
`hosts/opengames2d.ts`: the game's clock (effects freeze in pause and hit-stop), camera feel through the engine's
juice, sound through the engine's audio director, the engine's VFX density and its reduced-motion setting.

| Stage | Host | Positions | Warps | Lights |
| --- | --- | --- | --- | --- |
| Stage2D (WebGL2) | `mountOpenGames2D` in `hosts/opengames2d.ts` | Engine world units, y down | Yes | No |
| StageCanvas2D | `mountOpenGamesCanvas` in `hosts/opengames-canvas.ts` | Engine world units, y down | Yes | No |
| Stage3D (three.js) | `mountOpenGames3D` in `hosts/opengames3d.ts` | World units, y up | No | On by default |

```ts
import { getRuntimeVfxDensity } from '@engine';
import { mountOpenGamesCanvas } from './vfx/hosts/opengames-canvas.ts';
import { toon } from './vfx/themes/toon.ts';
import { EFFECTS } from './vfx/effects/index.ts';
import { BINDINGS } from './vfx/events/bindings.ts';

const fx = mountOpenGamesCanvas(stage, { theme: toon, effects: EFFECTS, events: BINDINGS, unit: 40,
                                         density: getRuntimeVfxDensity(meta.vfxDensity) });
```

The options are the player's (`theme`, `effects`, `events`, `styles`, `unit` and the rest) plus `density` (0..1, or
the engine's `getRuntimeVfxDensity(meta.vfxDensity)`, whose `particleScale` is used, capped at 1), `feel` (send shake
and hit-stop to the engine's juice; default true) and `sound` (play effects' sounds; default true). Reduced motion
comes from the engine's frame, so it is not an option. Stage3D also takes `lights` (default true), `renderOrder`,
`depthTest`, `maxLights`, `lightScale`, `ground` and `toneMapped`, as the three.js host does.

In the game's `render(world, frame, r, events)`: call `fx.update(frame)` once, before cueing this frame's events,
then `fx.draw()` between `stage.beginFrame(frame)` and `stage.endFrame(frame)` at the point in the draw order where
effects belong. In `onAudio(events, audio)`, call `fx.useAudio(audio)`; until then every sound uses the built-in
synthesiser. The engine has no zoom punch: multiply your camera zoom by `fx.zoom` (1 when idle). The player is
rebuilt when reduced motion changes, so read `fx.vfx` each time rather than keeping it. `fx.stats` counts the sounds
sent to the engine and to the synthesiser, the shakes, the hit-stop milliseconds and the rebuilds, and names the
last sound and where it went. When the game leaves the scene, call `fx.dispose()`: it clears the effects, closes the
synthesiser and frees the renderer (on Stage3D, the three.js host it made).

Not supported: the Stage2D host needs the stage's `drawCustom` hook, and this repository cannot check that your
engine version has it. Warps run on Stage2D and StageCanvas2D, which hand over what the game has drawn so far in the
frame; on Stage3D a warp draws its fallback.

## Other engines: sprite sheets

An engine that cannot run TypeScript can play a recorded sprite sheet: a PNG atlas, a
TexturePacker "JSON Hash" atlas and a sheet JSON with the pivot, scale, frame timing, loop sections, blend and timed
events. A sheet is a recording of one seed, one theme and one set of parameters. Whole-screen layers, warps and
lights are left out of the image. Playback was checked in Phaser 4.2.1 and 3.90.0; Unity and Godot
import is untested. [SPRITE-SHEETS.md](SPRITE-SHEETS.md) has the format and the import notes, and
[examples/sprite-sheet/](../examples/sprite-sheet/) plays sheets in Phaser.

## A page with no build step

A game that is one HTML file, with no bundler, uses the library as plain JavaScript. `node vfx.mjs add ... --js`
installs the same files with `.js` paths, for `<script type="module">`. A registry published with its prebuilt
files also serves the library to script tags: a runtime that defines the global `OpenVFX`, with every host, theme
and element under the names used on this page, and one script for each effect. [PLAIN-JS.md](PLAIN-JS.md) has both, with sizes.

## Shader warm-up

Every drawing host builds the shader programs its installed effects need when it is mounted, so the first play of
an effect does not stall. A game that wants to be sure waits for the host's promise at the end of its loading
screen: `await host.warmed`. `warm: false` turns it off, and `warm: { blends: ['multiply'] }` adds a blend the game
asks for only as it plays. [WARM-UP.md](WARM-UP.md) says what each host does, and the three.js details.

## Test it

Add `--host probe` and the game's own tests can say what each game event draws, in plain Node with no browser:
`createProbe(options)` from `hosts/probe.ts` hands the game the same player a real host does. See
[TESTING.md](TESTING.md).

## Sound

Effects do not play audio themselves. They fire one of 33 named sounds at set moments through `on.sound`: `hit`,
`heavy`, `explosion`, `zap`, `thunder`, `whoosh`, `slash`, `shoot`, `coin`, `sparkle`, `heal`, `shield`, `portal`,
`rain`, `rise`, `pop`, `charge`, `sweep`, `chime`, `pickup`, `shimmer`, `click`, `tick`, `step`, `boom`, `splash`,
`bubble`, `drip`, `water`, `hum`, `wind`, `hiss`, `fire`. Each event carries the name, pitch, volume, the theme's brightness, whether
it loops, the playing effect's id and its position. When the game has swapped the sound for its own audio with the
`sounds` option, the event also carries `asset` (`{ url }` or `{ buffer }`), to play in place of the built-in sound
`name`. `on.soundStop(id)` ends the looping sounds that effect started.

- **Built-in synthesiser**: `hosts/sound.ts` makes all 33 sounds with the Web Audio API, with no audio files.
  `const synth = createSynth()`, pass `on: synth.callbacks` to the player, and call `synth.resume()` from a click or
  key press, because browsers start audio only after a user gesture.
- **The game's own audio**: implement `on.sound` and `on.soundStop` and play your own files under the same names.
  Or, per sound and without a host of your own, give the `sounds` option the game's own audio
  (`sounds: { explosion: { url: 'sfx/boom.ogg' } }`, which the sound host loads once) or a callback that plays it
  the game's way (`sounds: { coin: (e) => myAudio.play(e) }`, called in place of `on.sound`).
- **OpenGames**: the bridge uses the engine's audio presets where they match and the synthesiser otherwise.

### Weight, variation and space

Each recipe keeps its characteristic notes or noise sweep, shapes a short attack, and adds a delayed ring or
filtered wash. Heavy impacts also have a descending sub and send more to a shared short room. The room uses
early reflections and a short tail of damped echoes. Set `createSynth({ room: 0 })` for dry sound, or use
`room: 0.5` for half the normal send. Loops and the game's own files stay dry. A heavy one-shot (volume above 0.35) briefly lowers
lighter built-in loops before the master limiter, never the game's own buffers.

The player sends pitch, brightness and intensity-adjusted volume, plus the explicit play seed (if given)
and the current scale and intensity. The built-in synth uses those values automatically:

```ts
const synth = createSynth({ room: 0.6 });
const fx = createVfx({ theme, effects, on: synth.callbacks });
const options = { x: 300, y: 180, seed: 73, scale: 1.6, intensity: 1.3 };
const handle = fx.play('explosion.blast', options);
```

To override the sound independently, `synth.follow(handle, motion)` snapshots the three values for this handle
before the first update. Call it again to replace the snapshot. Direct calls also accept those fields, e.g.
`synth.play({ name: 'heavy', seed: 73, scale: 1.6, intensity: 1.3 })`. Without a seed, variation follows the
event id, or the play sequence for direct calls without an id. Pitch, level, attack timing, noise and filter
vary together reproducibly. Scale adds sub and tail; intensity brightens the attack. Both controls saturate at 2.

### Measured levels and cost

The sample below uses sounds rendered offline at 48 kHz. It shows the loudest
50 ms RMS in dBFS at pitch 1, id 1, volume and master 1, limiter off. The default master halves the amplitude.
Counts include the output gain, modulation sources and room send, not shared nodes. At eight active voices
(or half the voice budget, if lower), new voices lose optional returns and ornament first. The budgets are
32 nodes per one-shot and 40 per loop. A heavy hit drops from 21 to 13 nodes under load, an explosion from
24 to 12, and thunder from 29 to 17.

| Sound | dBFS | Nodes | Sound | dBFS | Nodes |
| --- | ---: | ---: | --- | ---: | ---: |
| hit | -15.8 | 21 | sparkle | -16.8 | 16 |
| heavy | -9.3 | 21 | heal | -14.1 | 26 |
| explosion | -9.6 | 24 | shield | -13.6 | 16 |
| zap | -17.3 | 29 | portal | -13.7 | 32 |
| thunder | -10.8 | 29 | rain | -18.4 | 26 |
| whoosh | -14.3 | 26 | rise | -13.9 | 20 |
| slash | -15.9 | 23 | pop | -16.4 | 14 |
| shoot | -13.7 | 20 | charge | -14.3 | 23 |
| coin | -17.4 | 13 | sweep | -14.2 | 21 |

## Camera feel

Effects ask for shake, hit-stop (in milliseconds) and a zoom punch through `on.feel`; the game applies them.
For a game with no camera system of its own, `hosts/feel.ts` turns those requests into numbers to apply each frame:

```ts
const feel = createFeel();
const fx = createVfx({ /* ... */ on: { ...synth.callbacks, ...feel.callbacks } });

function frame(realDt: number): void {
  const f = feel.update(realDt);
  const dt = f.frozen ? 0 : realDt;             // hit-stop: the game and the effects hold still
  fx.update(dt);
  // draw the world moved by (f.x, f.y) and scaled by f.zoom; draw the HUD without them
}
```

With reduced motion the core already sends no shake or zoom and caps hit-stop at 60 ms. OpenGames hosts send feel to
the engine instead, and the Phaser host follows the Phaser camera's own shake.

`node tools/vfx.mjs info <id>` prints the feel an effect asks for in numbers: shake trauma (0..1), zoom punch (a
fraction) and hit-stop in milliseconds, with the time it comes. That is what `on.feel` receives at intensity 1.
Shake and zoom grow with intensity, up to 1.5 times. A game scales each one with its own option, `shake`, `zoom` and
`hitstop`, for one play, one event or the whole game; 0 switches it off.
