# OpenVFX: Open-source game VFX library for TypeScript and JavaScript

[OpenVFX](https://openvfx.ai/) is an open-source library of game visual effects (VFX) for TypeScript and JavaScript.
Developers and AI coding agents can describe particle effects, lightning strikes or screen transitions in plain
words and get a line of code to play the closest match.

- **Less code to maintain.** The effect is a small, tested file that the agent doesn't have to write or debug.
- **Fewer tokens.** The agent sends a few words and gets back one line, instead of writing hundreds of lines.
- **Fully customisable.** Every effect takes colours, size, strength, timing, variants and art style per play.
- **Open source.** zlib licence. Every effect is TypeScript you can read, and it is copied into your project as source.

Gallery, playground and search: **https://openvfx.ai/**

| Thousands of 2D and 3D effects | 2.1M keyword links | 10 languages | 6 game engines |
| --- | --- | --- | --- |

## Browse effects

[Explosions](https://openvfx.ai/categories/explosion/) · [Portals](https://openvfx.ai/categories/portal/) ·
[Lightning](https://openvfx.ai/categories/lightning/) · [Healing](https://openvfx.ai/categories/heal/) ·
[Slashes](https://openvfx.ai/categories/slash/) · [Pickups](https://openvfx.ai/categories/pickup/) ·
[All categories](https://openvfx.ai/categories/)

## How it works

**1. Describe the effect.** You can use any words, in any of 10 languages. You don't need to know effect IDs, and
there's nothing to install. Ask the API:

```sh
curl "https://openvfx.ai/api/search?q=blue+lightning+strike&format=code"
```

**2. Get working code.** The best match comes back as one line (`look=dark+teal` fits it to your game):

```js
fx.play('lightning.strike', { x, y, element: OpenVFX.lightning, colors: ["#4295ff"] });
```

**Need several effects? Ask for them in one call.** Repeat `q`, up to 50 times:

```sh
curl "https://openvfx.ai/api/search?q=red+explosion&q=coin+pickup&q=healing+aura&format=code"
```

```js
// Load once:
// <script src="https://openvfx.ai/registry/dist/v0/openvfx.js"></script>
// <script src="https://openvfx.ai/registry/dist/v0/classic/effects/explosion/blast.js"></script>
// <script src="https://openvfx.ai/registry/dist/v0/classic/effects/pickup/coin.js"></script>
// <script src="https://openvfx.ai/registry/dist/v0/classic/effects/heal/aura.js"></script>
// red explosion
fx.play('explosion.blast', { x, y, element: OpenVFX.fire, colors: ["#ff424c"] });
// coin pickup
fx.play('pickup.coin', { x, y, text: '+25' });
// healing aura
...
```

Leave out `format=code` to get JSON (each match with its script, page and record). Add `format=html` to a single
query for a whole working page.

**3. Drop it in.** This is a complete page, with no build step:

```html
<canvas width="640" height="360"></canvas>
<script src="https://openvfx.ai/registry/dist/v0/openvfx.js"></script>
<script src="https://openvfx.ai/registry/dist/v0/classic/effects/explosion/blast.js"></script>
<script>
const canvas = document.querySelector('canvas');
const { mountCanvas, toon, EFFECTS } = OpenVFX;
// Your game's theme and palette (neon suits arcade games).
const theme = { ...toon, roles: { ...toon.roles, primary: '#2aa6a0' } };
const host = mountCanvas(canvas, { theme, effects: EFFECTS, profile: { maxCover: 0.35 } });
host.start();
host.vfx.play('explosion.blast', { x: 320, y: 180 });
</script>
```

**Or skip the lookup altogether.** In the page, play an effect by its words. The runtime finds the effect and loads
its script when it's first asked for:

```js
OpenVFX.play(host.vfx, 'red explosion', { x: 320, y: 180 });
```

To keep a shipped project's answers fixed, use the line the API or `find` gives you instead.

## Copy this for your AI agent

Paste this into Claude Code, Cursor, Codex or any other coding agent:

```text
Add visual effects to my project with OpenVFX (https://openvfx.ai, zlib licence). Don't write particle or shader code yourself.

1. List every effect the project needs, then look them all up in ONE call, describing each in plain words:
     curl "https://openvfx.ai/api/search?q=<words>&q=<more words>&format=code"
   (Repeat q, up to 50. Drop format=code for JSON.) Use each answer's line of code and load the scripts it lists.
   If a query comes back with no match, tell me nothing fits instead of forcing another effect.
2. Mount once, in the game's look (theme by art style, palette in its roles; neon suits arcade games):
     const host = OpenVFX.mountCanvas(canvas, { theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, profile: { maxCover: 0.35 } }); host.start();
     const fx = host.vfx;
   Then call the fx.play(...) line on each event, with the event's x and y. Keep the handle of looping
   effects and call handle.stop() when the event ends. Check each in the running game; fix clashes
   and anything hiding what the player must see (variant, colors, scale, intensity).
3. For a TypeScript project or an engine (three.js, Phaser, PixiJS), install only the effects you use as local source
   (Node 22.18+), finding them in one call as well:
     curl -fsSLO https://openvfx.ai/registry/vfx.mjs
     node vfx.mjs find --each "<words>" "<more words>" --code
     node vfx.mjs add <effect ids> --to . --host <canvas|canvas2d|three|phaser|pixi|overlay> --theme <theme>
     node vfx.mjs verify --to .

If you can use MCP tools, connect https://openvfx.ai/mcp instead of step 1 and call find_effects once with every effect.
Full setup for every engine, every option and every effect: https://openvfx.ai/llms.txt
```

## Connect the MCP server

For chat apps and agents that use tools rather than a shell, OpenVFX is also a remote MCP server at
**`https://openvfx.ai/mcp`** (Streamable HTTP, no sign-in). It has two tools:

- `find_effects`: give it every effect you need in plain words, in one call. Each one comes back with its
  `fx.play(...)` line, plus the scripts to load once.
- `get_effect`: one effect's parameters with their ranges, its variants, parts, events and timing.

| Client | How to connect |
| --- | --- |
| Claude Code | `claude mcp add --transport http openvfx https://openvfx.ai/mcp`, or install the plugin below |
| Claude Desktop, claude.ai | Settings → Connectors → Add custom connector → `https://openvfx.ai/mcp` |
| Cursor, VS Code, others | `{ "mcpServers": { "openvfx": { "url": "https://openvfx.ai/mcp" } } }` |

## Use it in a typed project

```sh
node vfx.mjs search coin                     # browse by keyword
node vfx.mjs info pickup.coin                # its parameters, parts, variants and a ready snippet
node vfx.mjs add impact.hit-spark explosion.blast --to ../my-project --host canvas --theme toon --events
node vfx.mjs verify --to ../my-project       # every installed file still matches its checksum
```

`add` writes a `vfx/` folder into your project: the effects you picked, the shared runtime and `vfx/vfx.lock.json`.
Nothing is installed from npm. Then:

```ts
import { mountCanvas } from './vfx/hosts/canvas.ts';
import { toon } from './vfx/themes/toon.ts';   // your game's theme
import { EFFECTS } from './vfx/effects/index.ts';

const host = mountCanvas(canvas, { theme: toon, effects: EFFECTS, profile: { maxCover: 0.35 } });
host.start();
host.vfx.play('explosion.blast', { x: 320, y: 180, colors: ['#ff2d95', '#7a00ff'], variant: 'huge' });
```

**Engines:** a plain canvas, Canvas 2D, [three.js (quick start and action pack)](docs/THREE-QUICK.md), Phaser 3 and 4,
PixiJS 8, and OpenGames. Other engines can use the effects as baked sprite sheets. See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

Effects can also be combined into combos; [every option](docs/INTEGRATIONS.md#customise-any-effect) is listed.

**Every effect also includes** timed sound cues, camera shake, hit-stop and zoom, a reduced-motion mode, and a
limit on full-screen flashes.

## Install in your coding agent

See the [installation guide](plugins/README.md) for Claude Code, Codex, Gemini CLI and other MCP clients.
Agents can also follow the [OpenVFX game integration skill](.agents/skills/openvfx-use/SKILL.md).

## Repository structure

```text
OpenVFX/
├── effects/          every effect, one TypeScript file each: effects/<category>/<name>.ts, in 51 categories
├── shapes/           the shaders and drawn shapes the effects use: shapes/<name>.ts
├── blocks/           reusable effect building blocks: fire, smoke, impact, energy and common parts
├── kinds/            the 42 kinds of look (glow, rings, spray, fog...) and how each is drawn in 2D and 3D
├── core/             the runtime: the player (createVfx), layers, particles, styling, timing and search (find.ts)
├── render/           renderers: canvas2d/, gl2/ (WebGL2) and three/ (three.js meshes, volumes and ground contact)
├── hosts/            mount the player in an engine: canvas, canvas2d, three, phaser, pixi, overlay, OpenGames,
│                     probe (plays effects in a game's own Node tests), sound (synth) and feel (camera shake, hit-stop)
├── themes/           art styles: neon, toon, pixel (core), plus cinematic, ink, storybook, anime and grim (opt-in)
├── elements/         element palettes: fire, ice, lightning, water, earth, wind, poison, holy, shadow...
├── events/           game events, their default effects, and an action pack for 3D games
├── sheets/           baked sprite sheets (PNG + JSON) for particles and volumes
├── paths/            baked 3D flight paths for sparks, debris, fountains and vortices
├── schema/           JSON schemas for portable effect data and sprite sheets
├── examples/         runnable examples: a no-build page, a three.js app, portable data, sprite sheets for Godot and Unity
├── docs/             user guides; start with docs/INTEGRATIONS.md
├── plugins/          plugins for Claude Code, Codex, Gemini CLI and npm
├── .agents/skills/   the game integration skill for coding agents
├── tools/vfx.mjs     the fetch tool: find, search, info, add and verify (one file, Node built-ins only)
├── .mcp.json, server.json, gemini-extension.json, .claude-plugin/   MCP server and plugin manifests
└── package.json, tsconfig.json, LICENSE
```

How the pieces fit: an effect file declares its layers with `core/` and draws them with `shapes/`, `blocks/` and
the look of its kind (`kinds/`). A host from `hosts/` runs the player in your engine and draws through a renderer in
`render/`. Themes and elements restyle any effect when it plays. `node vfx.mjs add` copies only the effects you pick,
with the runtime files they need, into your project's `vfx/` folder.

## Docs

- [Integrations](docs/INTEGRATIONS.md): each engine, every option, sound and camera feel
- [Plain JavaScript](docs/PLAIN-JS.md) and [offline games](docs/OFFLINE.md): no build step
- [Canvas 2D quick start](docs/QUICK.md), [host choices](docs/HOSTS.md) and [shader warm-up](docs/WARM-UP.md)
- [Testing](docs/TESTING.md): check your project's effects in its own tests
- [Rendering quality](docs/INTEGRATIONS.md#rendering-quality), [animated particles](docs/FLIPBOOKS.md) and [volumes](docs/VOLUMES.md)
- [Sprite-sheet playback](docs/SPRITE-SHEETS.md) and [portable data](docs/PORTABLE.md)
- [Registry and fetch tool](docs/REGISTRY.md)

Missing an effect or found a bug? [Open an issue](https://github.com/open-era/OpenVFX/issues) with the trigger,
what you expected to see and the engine you use.

## Made with OpenVFX & optional badge

Built a game with OpenVFX? Submit it to the [Made with OpenVFX showcase](https://openvfx.ai/showcase/) (or
[open a showcase issue](https://github.com/open-era/OpenVFX/issues/new?template=showcase-game.md)) for a promotional
listing and a dofollow link from [antgames.ai](https://antgames.ai/).

Attribution is completely voluntary and never required under the Zlib licence. If you would like to add an optional
credit to your README or credits page:

```markdown
Visual effects powered by [OpenVFX](https://openvfx.ai/)
```

```html
<a href="https://openvfx.ai/">Powered by OpenVFX</a>
```

## Licence

zlib. See [LICENSE](LICENSE).
