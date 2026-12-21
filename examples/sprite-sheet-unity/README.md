# Baked sheets in Unity

This example uses `SpriteRenderer`, `JsonUtility` and an optional built-in `Light`. Only additive sheets
need the included Built-in Render Pipeline shader. It has not been compiled or run in Unity.

1. Start with a sheet and its atlas pages, here `portal.swirl.neon.json`.
2. Copy `OpenVfxSheet.cs`, `portal.swirl.neon.json` and its `*.straight*.png` pages into `Assets`.
   Import the PNGs as **Default** textures, at their original dimensions
   (Non-Power of 2: None, Max Size large enough), with alpha from input, no compression and no mipmaps.
   Enable **Alpha Is Transparency** for straight pages, not premultiplied pages. For pixel and toon sheets,
   choose **Point (no filter)** for nearest-neighbour sampling.
3. Add `OpenVfxSheet` to a GameObject. Assign the sheet JSON to **Sheet Json** and the PNGs to **Atlas Pages**
   in `images.straight.pages` order. Keep the original filenames. No Sprite Editor slicing or TexturePacker JSON
   is needed: the sheet contains the same rectangles. Each effect unit is one Unity unit at scale 1.
4. Optionally assign a **child** Point Light to **Point Light**. Its local Z is the offset from the sprite plane.
   Use a scene with lit surfaces and a renderer that supports 3D lights. This is not a URP `Light2D`. The brightest
   active sample drives the light, scaled by **Light Gain**. Scale the parent uniformly.

Default and `normal` sheets use the default sprite material and straight pages. For `blend: "add"`
(`recommended: "split"`), assign the `*.add*.png` pages in `images.split.add.pages` order **instead**. Copy
`OpenVfxSheetAdd.shader` into `Assets`, create a material with **OpenVFX/Sheet Add**, and assign it to
**Additive Material**. It adds the opaque RGB layer with `Blend One One`; the normal layer is empty. The player
logs an error and stops for a missing or unsupported additive material, `multiply`, `screen` or an unsupported
blend and recommendation pair.

For manual playback, disable **Autoplay** and use this from a controller with a reference to the component:

```csharp
public OpenVfxSheet effect;

void Start()
{
    effect.SheetEventFired += e => Debug.Log($"{e.type} {e.name}");
    effect.Finished += () => Debug.Log("Done");
    effect.Play();
}

public void LetGo() => effect.Release();
```

One-shots finish automatically. `Release()` finishes the intro or current loop pass, then plays the outro.
Handle sound, camera and signal events in your game; each fires once per play. Call `Play()` to restart after
disabling the component. Straight alpha is approximate, especially for glows on bright backgrounds. See
[the format and exact blend options](../../docs/SPRITE-SHEETS.md).
