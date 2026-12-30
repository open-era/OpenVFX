# OpenVFX

Describe a 2D or 3D game visual effect in any of 10 languages and get a playable example or checksummed source for your game.

<!-- guide:one-step:start -->
## Using OpenVFX in a game

**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

- **MCP server:** `https://openvfx.ai/mcp` (`find_effects`, `get_effect`, `find_assets`). Ready OpenAssets lines: `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`.
- **Guides:** https://openvfx.ai/llms.txt · https://openvfx.ai/assets/llms.txt · https://openvfx.ai/engines.md
<!-- guide:one-step:end -->

## Local CLI (only if keeping source)

With Node.js 22.18.0 or later, run:

```sh
npx openvfx find "blue lightning strike" --code
```

`--code` prints the ranked matches followed by a ready-to-paste HTML snippet (`<canvas>` and `<script>` tags) for the first match; save that snippet as `lightning.html` and open it in a browser to see it play.

```sh
npx openvfx search "blue lightning" --limit 10
npx openvfx find "blue lightning" --view top --look real
npx openvfx find --each "red explosion" "coin pickup" --code
```

Replace `<id>` with an effect ID from the results. Run `add` from your game directory to copy TypeScript source and its runtime into `vfx/`. Append `--js` for plain JavaScript.

```sh
npx openvfx info <id>
npx openvfx add <id> --host canvas --theme neon
npx openvfx list
npx openvfx verify
npx openvfx update
```

The CLI reads the [OpenVFX registry](https://openvfx.ai/registry/) by default. Run `npx openvfx --help` for options.

[OpenVFX](https://openvfx.ai/) · [GitHub](https://github.com/open-era/OpenVFX) · [Zlib license](LICENSE)
