# Baked sheets in Phaser

A Phaser 4 page that plays existing OpenVFX sprite sheets with no OpenVFX player at run time. It
uses everything the sheet JSON gives a game:

- **Pivot**: the sprite's origin is `pivot.u, pivot.v`, so the effect's origin lands where you click.
- **Scale**: `scale = UNIT / pixelsPerUnit`, where `UNIT` is how many screen pixels one effect unit is in your game.
- **Timing**: every frame keeps its own `duration` (merged, held frames last longer). Phaser uses a frame's duration in
  place of the animation's frame rate.
- **Sections**: `once`, or `intro` / `loop` / `outro`. A looping sheet plays the intro, repeats the loop while the
  pointer is held, and plays the outro after the current loop pass ends, because the outro was baked from there.
- **Events**: sounds go to the library's synth (`hosts/sound.ts`; use your own sound files with the same names if you
  prefer), `feel` shakes the camera and freezes animations for the hitstop, and signals are logged. Each event fires
  once per play, the first time its frame shows.
- **Transparency**: the premultiplied sheet is uploaded again with Phaser's premultiplication off, then drawn with
  Phaser's NORMAL blend, which is the sheet's own blend `(ONE, ONE_MINUS_SRC_ALPHA)`. This needs the WebGL renderer.

## Build and run

Supply the sheet JSON, premultiplied PNG and atlas files next to `index.html`. List the JSON filenames in
`sheets.json`, for example `{"sheets":["portal.swirl.neon.json"]}`. From the repository root after installing
dependencies, bundle `main.ts` with `npx esbuild examples/sprite-sheet/main.ts --bundle --outfile=examples/sprite-sheet/main.js`.
Serve the folder over HTTP; Phaser cannot load these files directly from disk.

Controls: click to play the chosen sheet at the pointer. Hold the pointer to keep a looping sheet going. The 1, 2
and 3 keys choose a sheet.

See [Sprite sheets](../../docs/SPRITE-SHEETS.md) for the format and transparency options.
