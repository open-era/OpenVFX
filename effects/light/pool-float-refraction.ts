import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { floatFocus, goldCaustic, poolFloatRing, poolWash } from '../../shapes/pool-float-refraction.ts';

type Params = 'radius' | 'floats' | 'floatSize' | 'floatHeight' | 'causticCells' | 'causticSpeed' | 'thickness' | 'focus' | 'glints' | 'ripples';

/** Four seconds: 60 drawings in toon (15 fps) and 48 in pixel (12 fps), so stepped loops never stutter. */
const PERIOD = 4;
/** Seconds the standing layers take to shrink shut after stop(). */
const RELEASE = 0.75;

/** Colour roles for the inflatable ring floats: cool accent body, cream gloss, deeper shaded rim. */
const FLOAT_LOOK = { color: 'accent', color2: 'secondary', color3: 'core' } as const;

/**
 * Shared builder for normal and calm playback. The calm version holds the caustic web still, rocks the floats
 * gently and keeps fewer golden glints in the water.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, floats, floatSize, floatHeight, causticCells, causticSpeed, thickness, focus, glints, ripples } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = radius * k;
  const flat = fx.look.solid > 0;
  const n = Math.max(1, Math.round(floats));
  const cyc = calm ? 0 : Math.round(causticSpeed);
  const H = floatHeight;

  // Standing layers shrink shut in flat themes (no ghost), and ease away softly in soft themes.
  const close = { size: keys([0, 1], [0.6, 0.78], [0.86, 0.22], [1, 0]) };
  const closeFocus = { size: keys([0, 1], [0.5, 0.68], [0.84, 0.18], [1, 0]) };
  const closeGlint = { size: keys([0, 1], [0.45, 0.6], [0.8, 0.14], [1, 0]) };

  // ---- The pool floor: a soft bath of refracted gold light with rings of light spreading across it.
  const phaseA = fx.rand.range(0, TAU);
  fx.shape(poolWash, {
    name: 'pool', space: 'ground', size: S,
    color: 'secondary', color2: 'gold', color3: 'accent', glow: flat ? 0.12 : 0.42,
    alpha: flat ? 1 : 0.92,
    p: { radius: 0.95, cycles: cyc, phase: phaseA, ripples: calm ? Math.min(1, ripples) : ripples },
    close,
  });

  // ---- The caustic web: gold filaments and focal knots rippling across the pool bottom.
  const phaseB = fx.rand.range(0, TAU);
  const webSpin = fx.rand.range(-0.45, 0.45);
  fx.shape(goldCaustic, {
    name: 'caustics', space: 'ground', size: S,
    color: 'gold', color2: 'accent', color3: 'core', glow: flat ? 0.16 : 0.78,
    p: {
      cells: causticCells, cycles: cyc, width: thickness, warp: calm ? 0.35 : 1,
      spin: webSpin, radius: 0.88, phase: phaseB,
    },
    close,
  });

  // ---- The pool floats: solid inflatable rings riding above the floor, each focusing the light below it.
  const baseAngle = fx.rand.angle();
  const jitter = (lo: number, hi: number): number => fx.rand.range(lo, hi);
  for (let i = 0; i < n; i++) {
    const ang = baseAngle + TAU * (i + jitter(-0.16, 0.16)) / n;
    const distK = n === 1 ? 0.12 + 0.16 * fx.rand.next() : 0.38 + 0.2 * fx.rand.next();
    const dist = S * distK;
    const x = Math.cos(ang) * dist;
    const y = Math.sin(ang) * dist;
    const R = floatSize * k * jitter(0.86, 1.08);
    const Hf = H * jitter(0.94, 1.06);
    const phase = fx.rand.range(0, TAU);
    const rockAmp = calm ? 0.03 : jitter(0.07, 0.13);
    const tiltBase = jitter(0.04, 0.08);
    const turnDir = fx.rand.sign();
    const look = FLOAT_LOOK;
    const sizeCurve = (u: number): number => R * (1 + 0.035 * Math.sin(TAU * u + phase));
    const fallbackPos: [number, number] = [x, 0.5 * y + 0.866 * Hf];

    fx.mesh({
      name: 'floats', geometry: 'ring3', count: 1, variation: 0,
      pos: [x, y, Hf],
      size: sizeCurve,
      tilt: (u: number) => tiltBase + rockAmp * Math.sin(TAU * u + phase),
      rot: (u: number) => phase + TAU * turnDir * u,
      color: look.color, color2: look.color2, color3: look.color3,
      alpha: 0.92, emissive: flat ? 0.3 : 0.55, rim: 0.85,
      close,
      fallback: {
        shape: poolFloatRing,
        spec: {
          name: 'floats', space: 'ground', pos: fallbackPos, size: (u: number) => sizeCurve(u) * 1.02,
          color: look.color, color2: look.color2, color3: look.color3,
          glow: flat ? 0 : 0.35,
          p: { radius: 0.88, hole: 0.55, squash: 0.52, spin: phase, phase },
          close,
        },
      },
    });

    // Focused lens of gold light gathered on the floor beneath the float, pulsing as the ring rocks.
    const focusR = R * focus * 1.05;
    fx.shape(floatFocus, {
      name: 'focus', space: 'ground', pos: [x, y], size: focusR,
      color: 'core', color2: 'gold', color3: 'accent', glow: flat ? 0.2 : 0.82,
      p: {
        radius: 0.82, ring: 0.66, spokes: 6, spin: phase, phase: phase * 1.3,
        cycles: cyc, pulse: calm ? 0.35 : 1,
      },
      close: closeFocus,
    });
  }

  // ---- Golden glints drifting in the water column between the floor and the floats.
  const glintRate = glints * fx.intensity * (calm ? 0.35 : 1);
  fx.field({
    name: 'glints', space: 'ground', sprite: 'flare',
    rate: glintRate, life: [0.6, 1.0],
    from3d: { shape: 'box', w: S * 1.25, h: S * 1.25, d: H * 0.9, at: [0, 0, H * 0.5] },
    from: { shape: 'box', w: S * 1.25, h: S * 1.1, at: [0, H * 0.5] },
    speed: [0.04, 0.16], drag: 1.8,
    flow: { strength: 0.12, scale: 0.9, scroll: 0.5, z: 0.1 },
    size: [0.07 * k, 0.15 * k],
    sizeOver: keys([0, 0], [0.35, 1], [0.7, 0.85], [1, 0.1]),
    alphaOver: keys([0, 0], [0.18, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'gold', 'accent'], glow: flat ? 0 : 0.9,
    close: closeGlint,
  });

  fx.sound('water', { loop: true, volume: 0.22, pitch: 0.82 });
  fx.sound('sparkle', { at: 1.4, volume: 0.16, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.pool-float-refraction',
  title: 'Gold refraction through pool floats',
  category: 'light',
  use: 'Place on a shallow sunlit pool floor: gold caustics ripple on the bottom while translucent ring floats ride above and focus the light into bright lenses beneath them.',
  find: {
    en: ['gold refraction through pool floats', 'gold pool caustics under floats', 'sunlight bending through pool rings', 'golden pool floor light', 'translucent float caustics'],
    zh: ['泳池浮圈折射金光', '池底金色焦散', '阳光穿过泳池浮圈', '泳池焦散光斑', '水池浮圈光影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  extentMax: 3.2,
  kind: 'lightcast',
  objects: ['floats'],
  elemental: true,
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.3, about: 'Half-size of the sunlit patch of pool floor, in units.' },
    floats: { default: 3, min: 1, max: 5, about: 'Number of pool float rings riding the water; rounded to a whole number.' },
    floatSize: { default: 0.7, min: 0.44, max: 0.92, about: 'Outer radius of a float ring in units.' },
    floatHeight: { default: 0.72, min: 0.36, max: 1.05, about: 'Height of the floats above the pool floor, in units.' },
    causticCells: { default: 3.2, min: 1.8, max: 5.2, about: 'Density of caustic cells across the pool: low values draw wide cells, high values a fine web.' },
    causticSpeed: { default: 1, min: 0, max: 3, about: 'Caustic flow cycles per loop; 0 holds the caustic web still. Rounded to a whole number so the loop stays seamless.' },
    thickness: { default: 1, min: 0.5, max: 1.8, about: 'Width of the bright caustic lines: 0.5 fine threads, 1.8 bold golden bands.' },
    focus: { default: 1, min: 0.45, max: 1.2, about: 'Size of the focused lens of light gathered beneath each float; low values a pin-point, high values broad and soft.' },
    glints: { default: 18, min: 0, max: 36, about: 'Golden glints drifting through the water per second; 0 for none.' },
    ripples: { default: 2, min: 0, max: 4, about: 'Rings of light rippling across the pool floor; 0 for none.' },
  },
  variants: {
    goldenHour: {
      about: 'Low afternoon sun through a wide warm gold pool, with big slow caustics and broad float lenses.',
      colors: ['#ffb52e', '#c2640f', '#ffe08a', '#fff7dc'],
      params: { radius: 2.8, floatSize: 0.82, floatHeight: 0.86, causticCells: 2.4, causticSpeed: 1, focus: 1.15, glints: 24, ripples: 1 },
      speed: 0.8,
    },
    turquoise: {
      about: 'A bright resort pool: aqua light with pale gold caustics, extra floats and lively glints.',
      colors: ['#2fd3c4', '#0f6b8a', '#ffe066', '#f0fffb'],
      params: { radius: 2.6, floats: 5, floatSize: 0.56, floatHeight: 0.6, causticCells: 4.4, causticSpeed: 2, focus: 0.8, glints: 30, thickness: 0.85 },
      speed: 1.15,
    },
    deepEnd: {
      about: 'The deep end of the pool: one huge float over a still, deep blue-green floor.',
      colors: ['#ffd34d', '#0c3f6e', '#27b6a8', '#fff4bd'],
      params: { floats: 1, floatSize: 0.92, floatHeight: 1.02, causticCells: 2.6, causticSpeed: 0, focus: 1.15, glints: 8, ripples: 0, thickness: 1.3 },
      speed: 0.9,
    },
    sunset: {
      about: 'Sunset swim: coral floats over pink-orange caustics with a crowd of glints.',
      colors: ['#ff8a5c', '#8a2d6b', '#ffc46b', '#fff0d8'],
      params: { floats: 5, floatSize: 0.46, floatHeight: 0.5, causticCells: 3.8, causticSpeed: 1, focus: 0.72, glints: 34, thickness: 1.15 },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
