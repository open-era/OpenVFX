# Registry and fetch tool

The registry tells an agent or the [fetch tool](../tools/vfx.mjs) what effects exist and which files each needs.
The paths below are relative to https://openvfx.ai/ with the registry served at [registry/](https://openvfx.ai/registry/).
Use `vfx.mjs` to install a subset; you do not need a copy of the whole registry.

## Registry files

| File | Contents |
| --- | --- |
| `registry/index.json` | `format`, `name`, `version` from `package.json` and `revision`, the first 16 hex digits of a hash over every named source file. Also `counts`, default `host` and `theme`, `hosts`, `themes`, `runtime` (path and sha256 of `runtime.json`), `tool` (sha256 of `vfx.mjs`), `customise` and one compact entry per effect. |
| `registry/effects/<id>.json` | The full record for one effect, including parameter descriptions and all available translations. |
| `registry/phrases/<lang>.json` | Search phrases by effect id. The JavaScript mirror shares these files with its parent registry. |
| `registry/runtime.json` | The shared runtime as named sets. |
| `registry/coverage.json` | The six numbers the site shows: `effects`, `categories {covered, of}`, `events {bound, of}`, `themes`, `elements` and `hosts`. |
| `registry/llms.txt` | The short one-route guide an agent reads first (search once, load one script, paste ready lines, mount & loop). |
| `registry/llms-full.txt` | Short pointer to the one route and reference docs (the former multi-megabyte dump is retired). |
| `registry/k/v1/` | The split keyword index: see [The keyword index](#the-keyword-index). |

Start with `registry/llms.txt` (or https://openvfx.ai/llms.txt). Never download lists, indexes or catalogues to pick effects: search by keyword via MCP `find_effects` or `/api/search?format=code`, or look up one exact effect via MCP `get_effect` or `registry/effects/<id>.json`.

Each compact effect entry contains `id`, `title`, `category`, `use`, `find {en, zh}`, `events`, `timing`, `duration`, `release`, `extent`, `center`, `elemental`, `needs` and `params`, with `default`, `min` and `max` for each parameter. Read `params.<name>.about` from the full effect record. It also has `layers` (kinds), `parts` (the names of its parts), `variants` (`name` and `about` of each), `sounds` (names), `feel`, `flash`, `warp`, `verified`, `files` (the paths it needs beyond the shared runtime) and `hash`.

The optional `phrases` directory in `index.json` lists `files.<lang>.{bytes,sha256}` and `routes.{words,literals,overlap}`.
The fetch tool checks each language file against that directory; it never takes a download path from it.
Older indexes with inline translations are also supported.

An optional `roles` map in both the compact and full records gives each part's purpose: `physical`, `light`,
`cue` or `ornament`. The generated `EFFECTS` list, installed TypeScript and JavaScript, and prebuilt scripts
carry the same map on each definition. For example, `parts: { '@cue': { off: true } }` hides its gameplay
signals. Effect checksums and hashes cover the original files, not the maps. The installer writes the selected
maps to `core/role-data.ts` (or `.js`) and checksums that module in the lock. Direct imports and the index
share one frozen definition. Use `add` for the generated index or use the prebuilt scripts.

The optional `undecided` list names provisional `physical` parts. Consumers can keep them visible or omit them from role-based edits.
These are inferences, not measured labels. A warning or progress display can consist entirely of cues,
so switching off `@cue` can hide the entire display. Effects without records still work.

`customise` in the index names what a game can change on any effect: `options` (the members of `Styling` in `core/types.ts`), `partOptions` (the members of `PartStyle`) and `groups` (the options in the customisation option groups, plus the play options `follow`, `onEnd` and `shared`). `vfx.mjs info` prints them; `node vfx.mjs info <id> --brief` keeps the effect facts, parameter defaults and ranges, variants, parts and snippet without the extra examples. `info --json` adds its `example`, `variantExample`, `stackedExample`, `restyleExample` and `takeExample` lines (a take is null for an effect with no parameters) and a `comboExample`: two takes of the effect a moment apart under the name `<id>.twice`, as the `options` entry for `createVfx` and the `play` line. `endlessExamples` holds `mix` (in a style between the first two themes), `element` (in an element made from one colour; null unless the effect is elemental) and `generated` (in generated style number 7, and element 7 for an elemental effect).

`hash` is the sha256 of the lines `<path> <sha256> <bytes>\n` for the effect's files, sorted by path. The fetch tool recomputes it from the full record, so a record cannot drift from the index.

`verified` indicates that the effect passed visual and source checks for this version of its files.

The full record adds the following fields:

- `attack` and `source`
- `extentMax` (the reach with its parameters at their largest; `extent` when the effect gives none)
- `parts`: each named part in draw order with the layer kinds under it (`describeEffect` over the normal build, plus names only the reduced build has, marked `reducedOnly`), and `unnamedLayers`, the count of layers the `parts` option cannot reach
- `variants`: each with `name`, `about` and `style`, the styling it applies (a theme given by its id)
- the sound, feel and signal timings, `flashes`, `warps`, `warpsWithFallback` and `moves`
- `target` (whether the effect reads `fx.target`) and `inputs` (names it reads through `fx.input`)
- `bindings` (the game events bound to it in `events/bindings.ts`)
- a ready `snippet`
- `requires` (runtime sets) and `packages`
- `files`, each with `path`, `sha256` and `bytes`

### The keyword index

`registry/k/v1/` lets a page or a tool find effects, judged links and compiled candidates by words while fetching
only a few small files, from any static host, however large the library grows. `core/find.ts` is the one resolver: it
reads the index (`findIndexed`) and ranks in memory (`rank`).

| File | Contents |
| --- | --- |
| `manifest.json` | `format`, `revision` (of this index), `registry` (the registry revision it was built from), the number of `effects` and `links`, `buckets`, rows per `page`, theme and element ids, the link `cap`, `priors` (`own`, `kind`, `none`), `kinds` as `[id, lead effect number, word stems]`, `aliases` (`{ earlier id: live id }`), and every file's content hash: in `files` by group, or for a group of more than 512 files in `tables`. |
| `m/<revision>.json` | A copy of each manifest built: what a game pinned to a revision reads. |
| `fit/<revision>.json` | Optional game context grades by effect id for the requested view, theme and backdrop. |
| `t/<n>.<hash>.json` | Bucket `n`: `{ key: [number, value, ...] }` for every key whose FNV-1a hash modulo `buckets` is `n`. A key is a word stem, `=` and a whole phrase, or `z:`/`Z:` and Chinese text. `value` is the key's weight times 1000 plus the candidate's prior (q, or p * q of a link, in thousandths); a link's weight also carries its title's word count. |
| `e/<n>.<hash>.json` | Effects `n * page` onwards as `[id, title, timing, duration, needs, elemental, variants, target, q]`. |
| `l/<n>.<hash>.json` | Links `n * page` onwards as `[keyword ref, effect numbers (one, or a pair), options per effect, title, p, 'j' judged or 'c' compiled]`. |
| `x/<group>/<n>.<hash>.json` | The hashes of 256 files of a large group. |

Every name but the manifest's carries a hash of its content, so a file never changes once written and may be cached
for good. A search reads the manifest, one bucket per distinct key of the query and the page of each match: three to
five files for a short query (plus a hash table or two for a very large index).

Every result carries `p` (the chance it fits the words), `q` (the effect's `quality`, 1 when the record has none),
`level` (`own`, `judged`, `compiled`, `kind`) and `why`. Ranking: the highest `p * q`, then the most query words
matched, then the score. An effect found by its own words has `p` = `priors.own` (0.8) times the square of how strongly
they matched (all query words in its id or title is 1). A link whose keyword is the query exactly (colour and style
words aside) counts at its own `p`; otherwise at most half of it, times the share of its title's words the query
named and how strongly they matched. A query that
matches nothing gets the lead effect of the kind sharing most words with it (`kinds/<kind>.json`; without kinds, each
category led by its best effect) at `priors.kind` (0.2), or `priors.none` (0.05) when no word is shared, with its
colour, style and element words as options: even a very weak match may be returned.

A match may also include `missed`, the uncovered subject words in request order. For a compound request, `chain: true` means play `steps` in order with `fx.sequence`, not together with `fx.compose`. Each chain step adds `q` (the clause text), `p` (its fit) and `after` (when to start relative to the previous step) to `effect` and `options`. The match itself keeps the first step's `effect` and `options`; its numeric `q` is the product of all step qualities. These are answer fields, not new files or postings in the v1 index.

### Runtime sets

The generator finds sets by scanning folders and follows real `import` and `export ... from` statements to fill them, including type-only imports. The installed tree must type-check as well as bundle.

| Set | Root files |
| --- | --- |
| `core` | every `.ts` file under `core/` |
| `render:<name>` | each folder under `render/` |
| `host:<name>` | each `hosts/<name>.ts` |
| `theme:<name>` | each `themes/<name>.ts` |
| `themes` | `themes/index.ts` |
| `elements` | the files under `elements/` |
| `events` | the files under `events/` |

The walk stops at a file that another set owns and records that set in `requires`. For example, `host:phaser` requires `host:overlay`, and `host:canvas` requires `core` and `render:gl2`. Bare imports such as `three` are listed in `packages`. The game must provide those packages. Every set entry has `about`, `requires`, `packages`, `bytes` and `files`.

<!-- guide:one-step:start -->
## Search API and MCP server (recommended route)

**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

- **MCP server (`https://openvfx.ai/mcp`, Streamable HTTP, no sign-in):** exposes `find_effects`, `get_effect`, and `find_assets`. Ready asset lines: `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`.
- **Guides:** https://openvfx.ai/llms.txt · https://openvfx.ai/assets/llms.txt · https://openvfx.ai/engines.md · https://openvfx.ai/assets/model.md · [MCP client setup](../plugins/README.md)
<!-- guide:one-step:end -->

## The fetch tool

`tools/vfx.mjs` is one file that uses only Node built-ins, so it can be copied into any repository. It needs Node 22.18 or newer.

```sh
node vfx.mjs search <words> [--limit 10] [--json]
node vfx.mjs find --each "red explosion" "coin pickup" --code
node vfx.mjs find <words> [--code] [--limit 5] [--json]
node vfx.mjs info <id> [--json]
node vfx.mjs add <id>... [--to <dir>] [--host canvas,...] [--theme <theme ids>|all] [--events] [--elements] [--force]
node vfx.mjs list [--to <dir>] [--json]
node vfx.mjs verify [--to <dir>]
node vfx.mjs update [--to <dir>] [--force]
```

- **Source.** `--from` takes a registry URL or a local registry folder containing `index.json` and `files/`. The default is `https://openvfx.ai/registry/` unless a local registry is installed alongside the source.
- **Search.** Search matches tokens against the id, title, `find.en`, events, category, `use`, the names of the effect's parts, parameters and variants (camelCase names also by their words), and the words of each variant's `about`. It applies a light plural stem and a small English and Chinese synonym table. Chinese input matches `find.zh` by substring. An unknown id gets the nearest ids by spelling and exits with code 2.
- **find.** `find` gives the best effects and links for words, each with `p`, `q` and `why` and the play options its
  colour, style, element and variant words ask for, through the registry's keyword index (`k/v1/`) when the source
  has one, else over `index.json` (effects only). `--code` prints a whole page that plays the first match with its
  effect id and options inline, so it needs no index at run time; `--revision <r>` answers from that pinned index
  revision, and the page's by-words line passes it on.
- **add.** `add` writes into `<dir>/vfx/` and keeps the repository layout, so imports resolve unchanged. Hosts and themes default to the registry's defaults on the first install. Later adds reuse whatever the lock has. `vfx/effects/index.ts` lists only the installed effects. `vfx/vfx.lock.json` records the registry `version`, `revision` and `source` (`"local folder"` for a folder), the installed `sets` and `effects`, and every file with its sha256.
- **Adding again.** Adding again is idempotent: the lock stays byte-identical. Adding more is additive. A file edited locally that the registry did not change is kept and reported. If the registry did change it, the tool aborts and writes nothing; `--force` replaces the edited file.
- **verify and update.** `verify` re-checks every file in the lock and exits 1 on any change. `update` re-installs every effect in the lock. It reads from `--from`, or from the lock's source if that is a URL, or else from the default.
- **Safety.** The tool never runs anything it fetches. It validates paths and checks file hashes against the registry before writing. A checksum mismatch leaves your installation unchanged. Use a trusted HTTPS registry.
- **Exit codes.** 0 means done. 1 means the command failed or files differ. 2 means an unknown id or bad arguments.
