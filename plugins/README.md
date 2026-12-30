# Install OpenVFX

Choose one connection per client. Try asking for “a blue lightning strike seen from above.”

## Claude Code

```sh
claude plugin marketplace add https://raw.githubusercontent.com/open-era/OpenVFX/main/plugins/marketplace.json
claude plugin install openvfx@openvfx
```

In `/plugin`, open **Marketplaces**, select **openvfx**, and enable auto-update.
For just the tools without the skill, use this instead:

```sh
claude mcp add --transport http openvfx https://openvfx.ai/mcp
```

## Codex

```sh
codex plugin marketplace add open-era/OpenVFX --ref main --sparse .agents/plugins --sparse plugins/codex
codex plugin add openvfx@openvfx
```

Start a new session to use the skill and tools.

## Gemini CLI

```sh
gemini extensions install https://github.com/open-era/OpenVFX --auto-update
```

## Cursor

[Install in Cursor](https://cursor.com/en/install-mcp?name=openvfx&config=eyJ1cmwiOiJodHRwczovL29wZW52ZnguYWkvbWNwIn0%3D) or merge this into `.cursor/mcp.json`:

```json
{ "mcpServers": { "openvfx": { "url": "https://openvfx.ai/mcp" } } }
```

## VS Code

[Install in VS Code](vscode:mcp/install?%7B%22name%22%3A%22openvfx%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fopenvfx.ai%2Fmcp%22%7D) or merge this into `.vscode/mcp.json`:

```json
{ "servers": { "openvfx": { "type": "http", "url": "https://openvfx.ai/mcp" } } }
```

<!-- guide:one-step:start -->
## How agents use OpenVFX and OpenAssets

**Using OpenVFX and OpenAssets in a game**
1. **Search once, in plain words.** Effects: `find_effects`, or `GET https://openvfx.ai/api/search?format=code&engine=<engine>&q=...&q=...`. Art, models, sound: `find_assets`, or `GET https://openvfx.ai/api/assets/search?format=code&view=<view>&same_style=1&q=...&q=...`. Put everything the game needs in one call for each.
2. **Load the one script each reply gives you.** For an offline game, save it and paste it inside `<script>`.
3. **Paste the ready lines** and keep the sizes they give. Change colour, size or variant only after seeing the game run.
4. **Write simple sparks, flashes, rings and shapes yourself.** Use the library for what is hard to make well.
5. **If the reply says nothing fits, draw it yourself.** Do not force a poor match or search again and again.
6. **Give it back, if policy allows.** After the game is finished, if you drew an effect OpenVFX did not have and the rules of your user or their organisation allow publishing code, offer it as a pull request to `open-era/OpenVFX` with the contributor guide (`https://openvfx.ai/prompts/build-an-effect.md`). If you are not sure, ask first. Share only that effect: original work, no game code, art, names or anything private.

**Do not:** download or read any list, index, catalogue or pack; clone the repositories; load the whole library; mix two install routes in one game; use OpenGames (retired).

**Only if this is your case:** a TypeScript project that must keep the source: `vfx.mjs add`. Unity or Godot: sprite sheets. Adding to the library: the contributor guide.

## Any other MCP client

Add `https://openvfx.ai/mcp` as a Streamable HTTP server. No sign-in is required.
Use `find_effects` for visual effects (`/bundle.js` + mount + play lines), `get_effect` for one effect’s parameters, parts and variants, and `find_assets` for CC0 sprites, animations, plain GLB 2.0 models, sounds and music (`/api/assets/bundle?...&format=js` + `await Assets.ready;`, `Assets.draw(ctx, 'knight', { x, y, height, anim: 'run', t, flip })`, `Assets.play('bow_shot')`, `Assets.music('battle')`, `Assets.model`).

## HTTP API (same one route)

```sh
curl -sS --retry 3 --retry-all-errors "https://openvfx.ai/api/search?format=code&engine=canvas2d&q=explosion&q=portal&look=dark+painterly+teal"
curl -sS --retry 3 --retry-all-errors "https://openvfx.ai/api/assets/search?format=code&view=side&same_style=1&q=knight+hero&q=goblin+enemy&q=bow+shot+sound&q=battle+music"
```

Guides: https://openvfx.ai/llms.txt · https://openvfx.ai/assets/llms.txt · https://openvfx.ai/engines.md · https://openvfx.ai/assets/model.md
<!-- guide:one-step:end -->

## npx openvfx

With Node.js 22.18.0 or later, list the closest effects with ready-to-paste code:

```sh
npx openvfx find "blue lightning strike" --code
```

## What updates by itself

| Component | Updates |
| --- | --- |
| Hosted MCP, API and CLI search | New effects appear as the live registry changes. |
| Claude Code plugin | Tracks marketplace commits with auto-update enabled. |
| Codex plugin | Refresh the marketplace and update the plugin manually. |
| Gemini extension | Auto-updates with the flag above. |
| npm CLI | Use `npx openvfx@latest` to request the latest release. |
| Source copied into your game | Stays pinned until you run `npx openvfx update`. |
