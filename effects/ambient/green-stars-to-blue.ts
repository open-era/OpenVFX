import { defineEffect, fade, keys, pulse } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'stars' | 'area' | 'size' | 'twinkle' | 'glints' | 'motes' | 'drift' | 'spin';

const UP = Math.PI / 2;
/** Three seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 3;
/** Seconds the ending takes after stop(): no new stars appear, and those still lit shrink cleanly away. */
const RELEASE = 0.6;

/** Shared by the normal and reduced-motion builds so parts, colours and sounds cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stars, area, size, twinkle, glints, motes, drift, spin } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Soft themes feather thin four-point arms and miss the flat themes' chunk boost, so scale stars up for equal weight.
  const starWeight = (1 + 0.85 * fx.look.edge) * size;
  const moteWeight = (1 + 0.45 * fx.look.edge) * size / Math.sqrt(fx.look.chunk);
  // Pixel art already enlarges small marks into whole art blocks; keep the crosses light so a busy sky stays crisp.
  const flatScale = pix ? 0.68 : 1;
  const lightGlow = flat ? 0.45 : 1;
  // Flat themes turn a fade into shrinking, so marks there stay solid and leave by size alone.
  const shrinkOut = { size: keys([0, 1], [0.42, 0]) };

  const twinkleAmt = twinkle * (calm ? 0.25 : 1);
  const turn = calm || pix ? 0 : spin;
  const flow = calm ? drift * 0.6 : drift;

  // ---- 1. stars: four-point stars born green, cooling through teal and fading deep blue as they die.
  // High drag keeps the twinkling stars near their places under a game's wind or lift (Styling.wind, lift).
  const starLife: [number, number] = calm ? [1, 1.5] : [0.75, 1.5];
  const starRate = stars / ((starLife[0] + starLife[1]) / 2) * fx.intensity;
  const starGrow = keys([0, 0], [0.12, 0.82], [0.28, 1], [0.78, 0.9], [1, 0]);
  const starAlphaBase = keys([0, 0], [0.1, 0.9], [0.2, 1], [0.74, 0.9], [1, 0]);
  const starSize = (u: number) => starGrow(u) * (1 - 0.32 * twinkleAmt * (1 - pulse(calm ? 1 : 3)(u)));
  const starAlpha = flat ? 1 : (u: number) => starAlphaBase(u) * (1 - 0.16 * twinkleAmt * (1 - pulse(calm ? 1 : 3)(u)));
  fx.sprites({
    name: 'stars',
    sprite: 'flare',
    rate: starRate,
    life: starLife,
    from: { shape: 'disc', r: area },
    speed: 0,
    drag: 18,
    size: [0.18 * starWeight * flatScale, 0.34 * starWeight * flatScale],
    sizeOver: starSize,
    rot: turn === 0 ? 0 : [-0.25 * turn, 0.25 * turn],
    spin: turn === 0 ? 0 : [-0.9 * turn, 0.9 * turn],
    color: ['good', 'good', 'secondary', 'secondary'],
    alphaOver: starAlpha,
    glow: lightGlow,
    close: shrinkOut,
  });

  // ---- 2. glints: smaller angled glints flashing between the stars, painted in accent and cooling to secondary.
  if (glints > 0) {
    const glintLife: [number, number] = calm ? [0.75, 1] : [0.375, 0.5];
    const glintRate = stars * 0.62 * glints / ((glintLife[0] + glintLife[1]) / 2) * fx.intensity;
    const glintGrow = calm
      ? keys([0, 0], [0.24, 0.86], [0.5, 1], [0.78, 0.68], [1, 0])
      : keys([0, 0], [0.16, 0.78], [0.3, 1], [0.62, 0.55], [1, 0]);
    const glintAlphaBase = keys([0, 0], [0.12, 0.95], [0.2, 1], [0.55, 0.85], [1, 0]);
    const glintSize = (u: number) => glintGrow(u) * (1 - 0.3 * twinkleAmt * (1 - pulse(calm ? 1 : 4)(u)));
    const glintAlpha = flat ? 1 : (u: number) => glintAlphaBase(u) * (1 - 0.14 * twinkleAmt * (1 - pulse(calm ? 1 : 4)(u)));
    const baseRot = pix ? 0 : Math.PI / 4;
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glintRate,
      life: glintLife,
      from: { shape: 'disc', r: area * 0.95 },
      speed: 0,
      drag: 18,
      size: [0.1 * starWeight * flatScale, 0.19 * starWeight * flatScale],
      sizeOver: glintSize,
      rot: turn === 0 ? baseRot : [baseRot - 0.22 * turn, baseRot + 0.22 * turn],
      spin: turn === 0 ? 0 : [-1.4 * turn, 1.4 * turn],
      color: ['accent', 'accent', 'secondary'],
      alphaOver: glintAlpha,
      glow: lightGlow,
      close: shrinkOut,
    });
  }

  // ---- 3. motes: slow buoyant motes drifting up through the field, carrying the blue end of the palette.
  if (motes > 0) {
    const moteLife: [number, number] = calm ? [1, 1.5] : [0.75, 1.5];
    const moteRate = stars * 0.25 * motes / ((moteLife[0] + moteLife[1]) / 2) * fx.intensity;
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate,
      life: moteLife,
      from: { shape: 'disc', r: area * 0.85, at: [0, -area * 0.15] },
      dir: UP,
      spread: 0.9,
      speed: [0.1 * flow, 0.24 * flow],
      gravity: -0.5 * flow,
      drag: 1.4,
      wobble: calm ? undefined : { amp: 0.1 * drift, freq: 1.1 },
      size: [0.06 * moteWeight, 0.11 * moteWeight],
      sizeOver: keys([0, 0], [0.18, 1], [0.76, 0.85], [1, 0]),
      alphaOver: flat ? 1 : fade(0.18, 0.3),
      color: ['core', 'accent', 'secondary'],
      glow: flat ? 0.45 : 0.95,
      close: shrinkOut,
    });
  }

  // ---- 4. bloom: soft colour clouds behind the stars, plus a gentle ambient light.
  if (soft) {
    const bloomLife: [number, number] = calm ? [1, 1.5] : [0.75, 1.5];
    const bloomRate = stars * 0.16 / ((bloomLife[0] + bloomLife[1]) / 2) * fx.intensity;
    fx.sprites({
      name: 'bloom',
      sprite: 'glow',
      rate: bloomRate,
      life: bloomLife,
      from: { shape: 'disc', r: area * 0.9 },
      speed: 0,
      drag: 18,
      size: [0.42 * size, 0.8 * size],
      sizeOver: keys([0, 0], [0.35, 1], [1, 0.4]),
      alpha: (calm ? 0.14 : 0.2) / Math.sqrt(Math.max(1, size)),
      alphaOver: keys([0, 0], [0.32, 1], [1, 0]),
      color: ['primary', 'secondary'],
      glow: 1,
      close: shrinkOut,
    });
  }
  fx.light({
    name: 'bloom',
    color: 'primary',
    intensity: calm ? 0.42 : (u) => 0.42 + 0.16 * pulse(2)(u),
    radius: area * 2.3,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  fx.sound('sparkle', { loop: true, volume: Math.min(0.6, 0.2 + 0.14 * stars / 60) });
}

export default defineEffect({
  id: 'ambient.green-stars-to-blue',
  title: 'Green stars fading to blue',
  category: 'ambient',
  use: 'Fill a night sky or magical patch with twinkling stars that are born green and fade to deep blue as they die; place it on a dark backdrop and stop it when the scene ends.',
  find: {
    en: ['green stars fading to blue', 'green stars turning blue', 'stars fading from green to blue', 'green to blue starfield', 'cooling stars', 'emerald stars fading blue', 'twinkling colour shift stars'],
    zh: ['绿色星星渐变为蓝色', '绿星变蓝', '星星由绿变蓝', '绿色星光褪成蓝色', '星空颜色渐变'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.2,
  // At area 4, size 1.8 and drift 2: stars reach 4 + 1.08 and glow clouds reach 3.6 + 1.44.
  extentMax: 5.1,
  elemental: true,
  kind: 'glints',
  objects: [],
  params: {
    stars: { default: 48, min: 10, max: 140, about: 'How many stars twinkle across the field at once: 10 a sparse sky, 140 a crowded one.' },
    area: { default: 2.4, min: 1, max: 4, about: 'Radius of the star field in units.' },
    size: { default: 1, min: 0.5, max: 1.8, about: 'Size of the stars, glints and motes as a multiple.' },
    twinkle: { default: 1, min: 0, max: 1.6, about: 'How strongly stars pulse as they twinkle; 0 holds them steady.' },
    glints: { default: 1, min: 0, max: 2.5, about: 'How many angled glints flash between the stars; 0 for none.' },
    motes: { default: 1, min: 0, max: 2.5, about: 'How many slow motes drift up through the field; 0 for none.' },
    drift: { default: 1, min: 0.2, max: 2, about: 'How fast the drifting motes rise and sway.' },
    spin: { default: 0.5, min: 0, max: 2, about: 'How much the stars turn as they twinkle; 0 holds them upright.' },
  },
  variants: {
    emeraldToCobalt: {
      about: 'Vivid emerald stars cooling to cobalt with bright aqua glints for a magical night sky.',
      colors: ['#2dff6a', '#1478ff', '#5cffc8', '#eafff2'],
      params: { stars: 84, size: 1.1, twinkle: 1.35, spin: 0.9 },
    },
    sparseBig: {
      about: 'A few large, slow stars twinkle in a small patch with no rising motes.',
      params: { stars: 22, area: 1.5, size: 1.5, twinkle: 0.6, glints: 0.4, motes: 0, drift: 0.5, spin: 0.2 },
      speed: 0.8,
    },
    denseStorm: {
      about: 'A crowded, fast sky thick with stars and flashing glints.',
      params: { stars: 140, area: 3.6, size: 0.72, twinkle: 1.6, glints: 2.4, motes: 1.8, drift: 1.5, spin: 1.4 },
      speed: 1.25,
    },
    auroraBlue: {
      about: 'Cool violet and icy blue stars drift slowly with slow rising motes.',
      colors: ['#9d7bff', '#2a5bff', '#6fe8ff', '#f2f6ff'],
      speed: 0.72,
      params: { stars: 46, area: 2.6, size: 1.25, twinkle: 0.85, glints: 1.4, motes: 2, drift: 0.8, spin: 0.2 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
