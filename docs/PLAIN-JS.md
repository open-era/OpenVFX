# Plain JavaScript: no build step

The library's source is TypeScript. A game that has a bundler installs the TypeScript files, as the
[README](../README.md) shows. A game with no build step, such as one HTML file, uses one of the two forms on this
page. Both are generated from the same TypeScript files, and the tests hold each to the source: every effect draws
the same frames and sends the same events from the JavaScript as from the TypeScript. Neither form is committed.

| You have | Use | What the game does |
|---|---|---|
| One page, nothing installed (fastest) | `/bundle.js` | One `<script src="https://openvfx.ai/bundle.js?effects=...&engine=canvas2d">` (or inline for `file://`) |
| Local registry mirror, no bundler | Script tags | `<script src=".../openvfx.js">` and one script for each effect, then the global `OpenVFX` |
| A folder of files, no bundler | `add --js` | `import ... from './vfx/hosts/canvas.js'` in a `<script type="module">` |
| A bundler that reads TypeScript | `add` | `import ... from './vfx/hosts/canvas.ts'` ([README](../README.md)) |

<!-- guide:one-step:start -->
## One-script bundle (recommended for plain JavaScript)

**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

```html
<canvas width="640" height="360"></canvas>
<script src="https://openvfx.ai/bundle.js?effects=explosion.blast&engine=canvas2d"></script>
<script>
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const host = OpenVFX.mountCanvas2D(ctx, {
    theme: OpenVFX.toon, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS, profile: { maxCover: 0.35 },
  });
  const fx = host.vfx;
  fx.play('explosion.blast', { x: 320, y: 180, radiusPx: 140 });
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    host.update(dt);
    host.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
</script>
```

For CC0 sprites, animated characters, plain GLB 2.0 models and audio, load or inline the `/api/assets/bundle?...&format=js` script from `find_assets` and call `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`. Guides: https://openvfx.ai/llms.txt · https://openvfx.ai/assets/llms.txt · https://openvfx.ai/assets/alternatives/
<!-- guide:one-step:end -->

## Quick setup (local CLI / mirror)

Try [the short Canvas 2D example](QUICK.md) with a one-script `/bundle.js` bundle, or save
[the fetch tool](https://openvfx.ai/registry/vfx.mjs) and run `node vfx.mjs find --each "blue dash" "gold coin" rain --code`
to get a page that loads just the matches.

## Script tags

For a game opened from disk, the [offline Canvas 2D example](OFFLINE.md) uses local scripts,
an existing game loop and the built-in sound synthesiser. Every prebuilt folder includes `llms.txt` beside
`openvfx.js`. It contains that example and a searchable index of every effect in the build, grouped by category.
Copy it alongside the scripts for offline reference. The page only loads the scripts.

```html
<canvas width="640" height="360"></canvas>
<script src="https://openvfx.ai/registry/dist/v0/openvfx.js"></script>
<script src="https://openvfx.ai/registry/dist/v0/classic/effects/explosion/blast.js"></script>
<script>
const { mountCanvas, neon, EFFECTS } = OpenVFX;
const host = mountCanvas(document.querySelector('canvas'), { theme: neon, effects: EFFECTS });
host.start(); host.vfx.play('explosion.blast', { x: 320, y: 180 });
</script>
```

**By words, in a few lines.** The runtime finds effects by words in the registry's keyword index and loads the
matching effect's script when asked, so a page needs no effect script tag at all:

```html
<canvas width="640" height="360"></canvas>
<script src="https://openvfx.ai/registry/dist/v0/openvfx.js"></script>
<script>
const host = OpenVFX.mountCanvas(document.querySelector('canvas'), { theme: OpenVFX.neon, effects: OpenVFX.EFFECTS });
host.start();
OpenVFX.play(host.vfx, 'red explosion', { x: 320, y: 180 });
</script>
```

- `OpenVFX.play(fx, words, options)` finds the best match for the words, loads its effect script, adds the effect
  to the player (`fx.add`) and plays it with the options the words and its link ask for under yours; a link to a pair
  loads both and plays them as one combination (`fx.compose`). It always plays something: with no word matched, the
  nearest kind's lead effect, at a low `p`. It resolves with the handle.
- `OpenVFX.find(words, { limit, lang })` resolves with the matches, best first: `{ kind, id, effect, title, p, q, level,
  why, options, steps, ... }`, `kind` being `'effect'`, `'link'` or `'kind'`, `steps` every effect to play with its
  options (two for a pair), ranked by `p * q`. Colour words (`red`, `gold`), art styles (`pixel`, `cartoon`), element
  words for effects that take one (`icy`, `toxic`) and an effect's variant named in full become `options`.
  Without `lang`, search detects Cyrillic, Arabic, Hangul and Japanese kana. Otherwise vocabulary coverage
  decides whether to use Japanese for Han-only text or Spanish, Portuguese, French or German for Latin text. A translated hit reports its language in `match.lang`. Pass `{ lang: document.documentElement.lang }` to `find` or as the fourth
  argument of `play` to prefer the page language; `en` and `zh` force standard search. Dictionaries load on demand;
  `await OpenVFX.find('explosión roja grande', { lang: 'es' })` can use English keyword matches with the same
  red and size options as `big red explosion`. Passing the language skips the identification step.
- `OpenVFX.load(id)` adds one effect's script and resolves with its definition (an earlier id loads the live one). It adds each script once however
  often it is asked for, and answers from `OpenVFX.EFFECTS` for an effect already loaded in the bundle.
- The index is fetched from `k/v1/` beside the runtime's registry, the scripts from the runtime's own folder. Pass
  `{ index: '<url>/k/v1/', scripts: '<url>/dist/v0/' }` as the last argument of any of the three to read them from
  elsewhere. These three need the page served over http(s): a page opened from disk cannot fetch the index, so use
  the script tags below there. One search fetches `manifest.json`, one small bucket file per word and the page of each
  match ([REGISTRY.md](REGISTRY.md#the-keyword-index)).
- **Pinning.** The index is rebuilt as links are judged, so the same words can give a better answer tomorrow. To keep
  a shipped game's answers fixed, pass `{ revision: '<r>' }` (the index revision; `node vfx.mjs find` prints it) to
  `find`, `load` or `play`: they then read that revision's manifest, `k/v1/m/<r>.json`, which stays published with
  its files. Or pass `{ index }` pointing at a pinned copy of the registry. Or take no index at all at run time:
- `node vfx.mjs find "red explosion" --code` prints the same page with the effect's own script tag and a plain
  `fx.play` line (an `fx.compose` line for a pair) naming the effect and its options inline, which also works opened
  from disk.
- ES modules: the resolver is exported from the core entry (`findIndexed`, `rank`, `playOptions`, `playCode`), so a
  module build can read a keyword index through its own `get(path)`.

`openvfx.js` is the runtime. It defines one global, `OpenVFX`, which holds everything the hosts, themes, elements,
event bindings and `core/index.ts` export, under the same names. So every example in
[INTEGRATIONS.md](INTEGRATIONS.md) works with `OpenVFX.` in place of an import. It also holds `VERSION`,
`EFFECTS`, the list of loaded effects, which starts empty, and `find`, `load` and `play` above.

Each effect is one more script: `classic/effects/<category>/<name>.js` for the id `<category>.<name>`. Load the
runtime first, then the effect scripts, then mount a host: a host takes its effects when it is mounted. A script in
the wrong order or loaded twice fails with a message that says what to change.
Classic scripts need no server and no header, so the page works opened from disk. For a single script containing only
the effects your game uses, prefer the `/bundle.js?effects=...&engine=...` route above (inline it in `<script>` for
offline games).

**Modules.** The same folder holds each file as an ES module at the path of its source file, sharing one copy of
the core. A page downloads only what it names:

```html
<script type="module">
import { mountCanvas } from 'https://openvfx.ai/registry/dist/v0/hosts/canvas.js';
import { neon } from 'https://openvfx.ai/registry/dist/v0/themes/neon.js';
import blast from 'https://openvfx.ai/registry/dist/v0/effects/explosion/blast.js';
const host = mountCanvas(document.querySelector('canvas'), { theme: neon, effects: [blast] });
host.start(); host.vfx.play('explosion.blast', { x: 320, y: 180 });
</script>
```

`effects/index.js` exports `EFFECTS` with every effect. A browser imports modules from another site only when that
site answers with `access-control-allow-origin`, and never from a page's own folder on disk. That is why the classic
scripts exist.

**Sizes** measured from the 404-effect manifest, with the smaller development catalog for comparison.
One KiB is 1,024 bytes.

| A page loads | Files | Minified | Gzipped |
|---|---|---|---|
| `openvfx.js` and one effect script | 2 | 209.3 to 231.6 KiB | 78.8 to 86.0 KiB |
| Each further effect script | 1 | 4.5 to 26.7 KiB | 2.1 to 9.3 KiB |
| Modules with the canvas host, neon, bindings and one effect | 12 to 15 | 135.8 to 158.0 KiB | 53.9 to 62.1 KiB |

`manifest.json` in the folder lists every file with its size, its sha256 and, for a module, the files it loads.

**The folder's name.** `v0` is the major version: every 0.x release is published in `dist/v0/`, so an address a
page wrote keeps working when the library gains effects. Each release rewrites the folder. Do not pin its files
with `integrity`, and load the runtime and the effect scripts from the same folder.

[examples/no-build/](../examples/no-build/) is a small game written both ways: with script tags and with modules.

## Installed JavaScript files

```sh
node vfx.mjs add explosion.blast --to . --host canvas --theme neon --js
```

`--js` installs the same files as plain JavaScript: every path ends in `.js`, the list of installed effects is
`vfx/effects/index.js`, and `vfx/vfx.lock.json` says `"language": "js"`. The files import each other by relative
path, so a page loads them with `<script type="module">` and no bundler:

```js
import { mountCanvas } from './vfx/hosts/canvas.js';
import { neon } from './vfx/themes/neon.js';
import { EFFECTS } from './vfx/effects/index.js';
const host = mountCanvas(document.querySelector('canvas'), { theme: neon, effects: EFFECTS });
host.start(); host.vfx.play('explosion.blast', { x: 320, y: 180 });
```

- Serve the page over http. A browser does not load modules from a file opened directly.
- One `vfx/` folder holds TypeScript or JavaScript, never both. Later `add`, `update`, `verify`, `list` and `info`
  commands in a JavaScript install need no flag. Mixing is refused with exit code 2. To switch, delete `vfx/` and
  add the effects again.
- The files are checked against their sha256 like the TypeScript ones, and `verify` re-checks them.
- The JavaScript is the TypeScript with its types removed, file for file, comments kept. It comes with no type
  declarations.
- A registry that was published without its JavaScript says so, and the tool writes nothing.

## Limits

- No `.d.ts` files: an editor gives no types for the JavaScript.
- A copy of `vfx.mjs` from before `--js` existed does not know the lock's `language` field. Run in a JavaScript
  install, it would add TypeScript files. Use the copy the registry publishes.
- The prebuilt files were run in headless Chrome and Edge on Windows only.
