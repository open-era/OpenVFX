# OpenVFX

Describe a 2D or 3D game visual effect in any of 10 languages and get a playable example or checksummed source for your game.

## Quick start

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
