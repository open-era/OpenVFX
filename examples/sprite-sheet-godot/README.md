# Baked sheets in Godot 4

This example uses only built-in nodes. It has not been run in Godot.

1. Start with a sheet and its atlas pages, here `portal.swirl.neon.json`.
2. Copy `portal.swirl.neon.json` and **all** its `*.premultiplied*.png` pages to the same
   folder in your project. Keep their names. In the PNG import settings use Lossless, disable Fix Alpha Border,
   Premult Alpha and mipmaps, then reimport. The PNGs are already premultiplied. For an exported game include
   `*.json` in the export preset's non-resource filters and include the dynamically loaded textures.
3. Attach `openvfx_sheet.gd` to a `Node2D` and set **Sheet Path** to the sheet JSON. The script creates an
   `AnimatedSprite2D` and a `PointLight2D`. It reads the atlas rectangles from the sheet, not the separate
   TexturePacker JSON. Position the node at the effect origin. For a different size, scale it uniformly by
   your pixels per effect unit divided by the sheet's `pixelsPerUnit`.

Default and `normal` sheets use Premult Alpha. For `blend: "add"` (`recommended: "split"`), copy the
`*.add*.png` pages listed in `images.split.add.pages` **instead**. The script draws that opaque layer with Add;
the normal layer is empty. It reports an error and stops for `multiply`, `screen` or an unsupported blend and
recommendation pair.

Autoplay starts on ready. To catch events at time zero from a parent, turn it off and connect before `play()`:

```gdscript
func _ready() -> void:
    $Effect.sheet_event.connect(func(e): print(e.type, " ", e.get("name", "")))
    $Effect.finished.connect(func(): print("Done"))
    $Effect.play()
    await get_tree().create_timer(3.0).timeout
    $Effect.release()
```

One-shots finish automatically. `release()` finishes the intro or current loop pass, then plays the outro.
Each event is sent once per play; handle sound, camera and signal events in your game. The brightest active
sample lights nearby canvas items, not the sprite itself. Use a dim `CanvasModulate` and light-receiving items
to see it. Set **Light Gain** to zero to disable it. See [the format and blend options](../../docs/SPRITE-SHEETS.md).
