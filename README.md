<p align="center">
  <a href="https://openvfx.ai/"><img src=".github/assets/banner.webp" width="100%" alt="OpenVFX: describe an effect, get the code. A portal, an explosion, lightning, frost, a slash and a coin pickup play beside the title."></a>
</p>

<h1 align="center">OpenVFX</h1>

<p align="center">
  <b>Game visual effects you ask for in plain words.</b><br>
  Explosions, portals, lightning, healing, weather and thousands more, for you or your AI coding agent.
</p>

<p align="center">
  <a href="https://openvfx.ai/playground/"><b>Try it live</b></a> ·
  <a href="#get-started"><b>Get started</b></a> ·
  <a href="https://openvfx.ai/categories/"><b>Browse effects</b></a> ·
  <a href="docs/INTEGRATIONS.md"><b>Docs</b></a>
</p>

<p align="center">
  <a href="https://openvfx.ai/categories/"><img src=".github/assets/badge-effects.svg" alt="7,295 effects"></a>
  <a href="docs/INTEGRATIONS.md"><img src=".github/assets/badge-engines.svg" alt="Works with Three.js, Phaser, PixiJS, Canvas and WebGL2"></a>
  <a href="plugins/README.md"><img src=".github/assets/badge-agents.svg" alt="MCP server for AI agents"></a>
  <a href="LICENSE"><img src=".github/assets/badge-licence.svg" alt="zlib licence"></a>
</p>

Every clip below is a real effect from this library. Click one to change its colours and copy its code.

<table>
  <tr>
    <td align="center" width="25%"><a href="https://openvfx.ai/effects/explosion/blast/"><img src=".github/assets/explosion.blast.webp" alt="Fiery explosion"></a><br><sub>"huge explosion"</sub></td>
    <td align="center" width="25%"><a href="https://openvfx.ai/effects/portal/swirl/"><img src=".github/assets/portal.swirl.webp" alt="Swirling blue portal"></a><br><sub>"portal"</sub></td>
    <td align="center" width="25%"><a href="https://openvfx.ai/effects/lightning/strike/"><img src=".github/assets/lightning.strike.webp" alt="Lightning strike"></a><br><sub>"lightning strike"</sub></td>
    <td align="center" width="25%"><a href="https://openvfx.ai/effects/heal/aura/"><img src=".github/assets/heal.aura.webp" alt="Green healing aura"></a><br><sub>"healing aura"</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://openvfx.ai/effects/shield/bubble/"><img src=".github/assets/shield.bubble.webp" alt="Hexagon shield bubble"></a><br><sub>"shield bubble"</sub></td>
    <td align="center"><a href="https://openvfx.ai/effects/slash/arc/"><img src=".github/assets/slash.arc.webp" alt="Sword slash arc"></a><br><sub>"slash arc"</sub></td>
    <td align="center"><a href="https://openvfx.ai/effects/fire/burning-ground/"><img src=".github/assets/fire.burning-ground.webp" alt="Burning ground"></a><br><sub>"burning ground"</sub></td>
    <td align="center"><a href="https://openvfx.ai/effects/explosion/nova/"><img src=".github/assets/explosion.nova.webp" alt="Frost nova ring"></a><br><sub>"frost nova"</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://openvfx.ai/effects/reward/level-up/"><img src=".github/assets/reward.level-up.webp" alt="Level up burst"></a><br><sub>"level up"</sub></td>
    <td align="center"><a href="https://openvfx.ai/effects/pickup/coin/"><img src=".github/assets/pickup.coin.webp" alt="Coin pickup sparkle"></a><br><sub>"coin pickup"</sub></td>
    <td align="center"><a href="https://openvfx.ai/effects/celebration/fireworks/"><img src=".github/assets/celebration.fireworks.webp" alt="Fireworks"></a><br><sub>"fireworks"</sub></td>
    <td align="center"><a href="https://openvfx.ai/effects/arcane/rune-orbit/"><img src=".github/assets/arcane.rune-orbit.webp" alt="Orbiting magic runes"></a><br><sub>"orbiting runes"</sub></td>
  </tr>
</table>

## Get started

<!-- guide:one-step:start -->
### With an AI coding agent

Paste this into Claude Code, Cursor, Codex, Gemini CLI or any other agent:

```text
Add visual effects and CC0 art/audio to my game with OpenVFX and OpenAssets. Read https://openvfx.ai/llms.txt and https://openvfx.ai/assets/llms.txt first.
```

To give your agent the search tools (`find_effects`, `get_effect`, `find_assets`) directly, add the free MCP server (no sign-in):

```sh
claude mcp add --transport http openvfx https://openvfx.ai/mcp
```

[Set up Cursor, VS Code, Codex, Gemini CLI and others](plugins/README.md)

### One route: effects and CC0 assets

**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

- **Effects (OpenVFX, zlib):**
  ```sh
  curl -sS --retry 3 --retry-all-errors "https://openvfx.ai/api/search?format=code&engine=canvas2d&q=explosion&q=portal&look=dark+painterly+teal"
  ```
  Returns one `/bundle.js?effects=...&engine=...` script tag (inline in `<script>` for offline single-file HTML), one mount block, and ready `fx.play(...)` lines.
- **CC0 art, animations, 3D GLB models and audio (OpenAssets, 226,000+ assets):**
  ```sh
  curl -sS --retry 3 --retry-all-errors "https://openvfx.ai/api/assets/search?format=code&view=side&same_style=1&q=knight+hero&q=goblin+enemy&q=bow+shot+sound&q=battle+music"
  ```
  Returns one `/api/assets/bundle?...&format=js` script tag (inline in `<script>` for offline HTML) and ready lines: `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`.
- **Guides:** https://openvfx.ai/llms.txt · https://openvfx.ai/assets/llms.txt · https://openvfx.ai/engines.md · https://openvfx.ai/assets/model.md · https://openvfx.ai/assets/alternatives/
<!-- guide:one-step:end -->

### By hand

Save this as `index.html`, open it and click. There is nothing to install or build.

```html
<body style="background: #0b0b10">
<canvas width="640" height="360"></canvas>
<script src="https://openvfx.ai/bundle.js?effects=explosion.blast&engine=webgl"></script>
<script>
  const canvas = document.querySelector('canvas');
  const host = OpenVFX.mountCanvas(canvas, { theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS });
  host.start();
  canvas.onclick = (e) => host.vfx.play('explosion.blast', { x: e.offsetX, y: e.offsetY, element: OpenVFX.fire });
</script>
```

## Why use it

- **Less to write and debug.** An effect is one line in your game, not hundreds of lines of particles and shaders.
- **Make it yours.** Change the colours, size, speed, strength, variant and art style each time you play an effect.
- **2D and 3D.** Works with Three.js, Phaser, PixiJS, Canvas 2D and WebGL2. Other engines, such as Unity and Godot, can
  use the effects as [sprite sheets](docs/SPRITE-SHEETS.md).
- **Works offline.** Put the script inside your page and it makes no network requests. [How](docs/OFFLINE.md)
- **Considerate by default.** Reduced-motion support and a limit on full-screen flashes are built in.
- **Free.** zlib licence, commercial use included, no credit needed.

## Results so far

An AI coding agent built the same two games with and without OpenVFX and [OpenAssets](https://openvfx.ai/assets/).
See the games, play them and read every build at **[openvfx.ai/results](https://openvfx.ai/results/)**.

<img src=".github/assets/results.svg" width="100%" alt="Same games, same AI model, average per build. 3D station shooter, build time: 38.8 min without, 15.1 min with. 3D station shooter, model cost: $1.97 without, $1.28 with. 3D station shooter, code size: 143 KB without, 83 KB with. 2D tower defence, build time: 25.6 min without, 8.8 min with. 2D tower defence, model cost: $1.55 without, $0.92 with. 2D tower defence, code size: 125 KB without, 57 KB with.">

| Average per build | Build time | Model cost | Code size |
| --- | --- | --- | --- |
| 3D station shooter | 61% less | 35% less | 42% less |
| 2D tower defence | 66% less | 40% less | 54% less |

<details>
<summary><b>How we measured this, and its limits</b></summary>

<br>

- A small test: 2 builds without the libraries and 6 with for the 3D game; 4 without and only 1 with for the 2D game.
- Same model (Claude Sonnet 5.6) and the same game brief. The "without" builds ran a few days earlier in a slightly different
  set-up, and the model's speed varies by day, so cost and code size are safer to compare than minutes.
- "With" means OpenVFX and OpenAssets together, not OpenVFX alone.
- Each finished game was checked automatically in a headless browser. Nobody rated which games look or play better.
- An earlier version of the libraries made the 3D game slower and dearer than using none (64.7 min and $3.47 on average over 2 builds).

Updated 31 December 2026. This is a small test, not a benchmark. Your results will vary.

</details>

| The library today | |
| --- | --- |
| Effects | **7,295** in 51 categories |
| Ready-made variants | **30,950** |
| Settings you can change | **60,595** |
| Search languages | **10** |

<sub>Counted on 28 December 2026.</sub>

## Our goal

**Any effect you can describe, working in your game in seconds.**

We want to cover every visual effect a game could need, in 2D and 3D. You type any words, in your own language, and get the
closest effect back as a few lines of code that work the first time.

We're not there yet. This is what we're working on:

| | Today | Goal |
| --- | --- | --- |
| Right effect comes first for a typical agent request | 69% | 90% |
| A good match in the top three, on our open search test | 90% | 95% |
| Effects available | 7,295 | Every game effect |

<sub>First row: 355 requests written like a coding agent's. Second row: our separate, broader search benchmark.</sub>

**You can help.** [Suggest a missing effect](https://github.com/open-era/OpenVFX/issues/new?template=effect-idea.md), report a
search that gave the wrong answer, or star the repo so more people find it.

## Use it in a TypeScript project

Copy only the effects you want into your project as readable source (Node 22.18 or later):

```sh
npx openvfx find "blue lightning strike"
npx openvfx add explosion.blast lightning.strike --host canvas --theme toon
```

```ts
import { mountCanvas } from './vfx/hosts/canvas.ts';
import { toon } from './vfx/themes/toon.ts';
import { EFFECTS } from './vfx/effects/index.ts';

const host = mountCanvas(canvas, { theme: toon, effects: EFFECTS });
host.start();
host.vfx.play('explosion.blast', { x: 320, y: 180, variant: 'huge', colors: ['#ff2d95', '#7a00ff'] });
```

## Docs

| Start here | Go deeper |
| --- | --- |
| [Every engine and option](docs/INTEGRATIONS.md) | [Sound, camera shake and rendering quality](docs/INTEGRATIONS.md) |
| [Three.js guide](https://openvfx.ai/engines/three.md) | [Volumes: 3D smoke and fire](docs/VOLUMES.md) |
| [Canvas 2D quick start](docs/QUICK.md) | [Animated particles](docs/FLIPBOOKS.md) |
| [Plain JavaScript](docs/PLAIN-JS.md) | [Test effects in your game](docs/TESTING.md) |
| [Offline games](docs/OFFLINE.md) | [Registry and fetch tool](docs/REGISTRY.md) |

<details>
<summary><b>What's in this repository</b></summary>

<br>

| Folder | Contents |
| --- | --- |
| `effects/` | Every effect, one TypeScript file each |
| `shapes/`, `blocks/`, `kinds/` | Shapes, shared parts and the kinds of look effects are built from |
| `core/`, `render/` | The runtime, search and the Canvas 2D, WebGL2 and Three.js renderers |
| `hosts/` | Connections to each engine, plus sound and camera feel |
| `themes/`, `elements/`, `events/` | Art styles, element colours, and game events with default effects |
| `sheets/`, `paths/` | Baked particle sheets and 3D flight paths |
| `examples/`, `docs/`, `plugins/` | Examples, guides and agent plugins |
| `tools/vfx.mjs` | The tool that finds effects and copies them into your project |

</details>

## Made something with OpenVFX?

[Submit your game](https://github.com/open-era/OpenVFX/issues/new?template=showcase-game.md) for editorial
consideration in the [showcase](https://openvfx.ai/showcase/).

## Licence

[zlib](LICENSE). Use it in any project, free or commercial.
