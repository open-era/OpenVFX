import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { kilnCones, kilnFurnace, kilnHaze, kilnRim } from '../../shapes/fire-pyrometric-cone-slump.ts';

type Params =
  | 'apertureSize'
  | 'glowBrightness'
  | 'hazeAmount'
  | 'rimWidth'
  | 'coneSlump'
  | 'coneScale'
  | 'shimmerSpeed'
  | 'embers';

// Two seconds: a whole number of drawings at both 15 fps (toon: 30) and 12 fps (pixel: 24), so the loop never stutters.
const PERIOD = 2;
// Opening duration as the sight plug slides open; looping layers hand off seamlessly right here.
const OPEN = 0.28;
// Release duration after stop() as the peephole plug closes back over the sight line.
const RELEASE = 0.5;
// Inner peephole radius as a fraction of the quad half-size, leaving room for the thick collar and soft spill glow.
const WIN = 0.54;
const UP = Math.PI / 2;

/** Peephole iris curve during release (0 at stop -> 1 at end): shuts cleanly before e = 0.78 with zero ghost. */
const closeAperture = (e: number): number => (e >= 0.78 ? 0 : 1 - ease.in(e / 0.78));
/** Quad stays full size while the iris contracts, then snaps to 0 once shut so no stray pixels linger. */
const closeQuad = keys([0, 1], [0.78, 1], [0.82, 0]);

/** Shared builder for full and reduced-motion versions. `calm` holds the heat haze and cones still and removes shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const A = fx.p.apertureSize;
  const B = fx.p.glowBrightness;
  const H = fx.p.hazeAmount;
  const W = fx.p.rimWidth;
  const slump = fx.p.coneSlump;
  const coneScale = fx.p.coneScale;
  const cycles = Math.round(fx.p.shimmerSpeed);
  const embers = fx.p.embers;
  const k = Math.sqrt(fx.intensity);
  const quad = A / WIN;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const calmFlag = calm ? 1 : 0;

  // Opening curve: sight aperture slides swiftly open with a subtle settle.
  const openCurve = (u: number): number => 0.14 + 0.86 * ease.outCubic(u);
  const closeSpec = { size: closeQuad, p: { open: closeAperture } };

  // ---- 1. Furnace interior: steady glowing window (core heart, primary orange middle, secondary chamber walls).
  const furnaceP = { win: WIN, bright: B, breath: calm ? 0.02 : 0.06, solid };
  fx.shape(kilnFurnace, {
    name: 'furnace', loop: false, dur: OPEN, size: quad, color: 'core', color2: 'primary', color3: 'secondary',
    glow: flat ? 0.15 : 0.85, p: { ...furnaceP, open: openCurve }, close: closeSpec,
  });
  fx.shape(kilnFurnace, {
    name: 'furnace', at: OPEN, size: quad, color: 'core', color2: 'primary', color3: 'secondary',
    glow: flat ? 0.15 : 0.85, p: { ...furnaceP, open: 1 }, close: closeSpec,
  });

  // ---- 2. Kiln shelf & three pyrometric witness cones standing inside the glowing window.
  // Drawn with glow: 0 so the ceramic silhouettes genuinely block the blazing furnace behind them in neon too.
  const conesP = { win: WIN, slump, coneScale, bright: B, solid, calm: calmFlag };
  fx.shape(kilnCones, {
    name: 'cones', loop: false, dur: OPEN, size: quad, color: 'secondary', color2: 'accent', color3: 'core',
    glow: 0, p: { ...conesP, open: openCurve }, close: closeSpec,
  });
  fx.shape(kilnCones, {
    name: 'cones', at: OPEN, size: quad, color: 'secondary', color2: 'accent', color3: 'core',
    glow: 0, p: { ...conesP, open: 1 }, close: closeSpec,
  });

  // ---- 3. Heat haze wobbling across the peephole view (omitted only when hazeAmount is 0).
  if (H > 0) {
    const hazeP = { win: WIN, amount: H, cycles, solid, calm: calmFlag };
    fx.shape(kilnHaze, {
      name: 'haze', loop: false, dur: OPEN, size: quad, color: 'accent', color2: 'primary', color3: 'core',
      glow: flat ? 0.15 : 0.75, p: { ...hazeP, open: openCurve }, close: closeSpec,
    });
    fx.shape(kilnHaze, {
      name: 'haze', at: OPEN, size: quad, color: 'accent', color2: 'primary', color3: 'core',
      glow: flat ? 0.15 : 0.75, p: { ...hazeP, open: 1 }, close: closeSpec,
    });
  }

  // ---- 4. Dark refractory kiln-door peephole collar framing the window.
  const rimP = { win: WIN, rimWidth: W, bright: B, solid };
  fx.shape(kilnRim, {
    name: 'rim', loop: false, dur: OPEN, size: quad, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { ...rimP, open: openCurve }, close: closeSpec,
  });
  fx.shape(kilnRim, {
    name: 'rim', at: OPEN, size: quad, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { ...rimP, open: 1 }, close: closeSpec,
  });

  // ---- 5. Buoyant kiln embers drifting upward off the warm peephole rim (real negative gravity).
  // Longest life (1.0 s) divides PERIOD (2.0 s) so the continuous stream loops seamlessly.
  if (embers > 0) {
    const emberSize = pix
      ? keys([0, 0.4], [0.15, 1], [0.75, 0.75], [1, 0])
      : keys([0, 0.25], [0.16, 1], [0.72, 0.7], [1, 0.15]);
    const emberAlpha = pix ? undefined : fade(0.12, 0.35);
    const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

    // Opening puff as the sight plug slides aside.
    fx.sprites({
      name: 'embers', loop: false, at: 0.06, sprite: 'spark', count: Math.max(2, Math.round(embers * 0.65 * k)),
      emit: 0.12, life: [0.35, 0.58], from: { shape: 'arc', r: A * 0.85, a0: 0.25, a1: Math.PI - 0.25 },
      dir: UP, spread: 0.85, speed: [0.5 * A, 1.05 * A], gravity: -(calm ? 1.0 : 2.0) * A, drag: 1.6,
      size: [0.06 * A, 0.095 * A], aspect: [1.5, 2.5], sizeOver: emberSize, alphaOver: emberAlpha,
      color: ['core', 'accent', 'primary'], glow: 0.95, close: shrinkOut,
    });

    // Steady buoyant heat flecks rising lazily from the upper peephole rim while sustained.
    fx.sprites({
      name: 'embers', at: OPEN * 0.5, sprite: 'mote', rate: embers * fx.intensity, life: [0.6, 1.0],
      from: { shape: 'arc', r: A * 0.88, a0: 0.3, a1: Math.PI - 0.3 },
      dir: UP, spread: 0.6, speed: [0.3 * A, 0.65 * A], gravity: -(calm ? 0.95 : 2.0) * A, drag: 1.4,
      size: [0.065 * A, 0.11 * A], sizeOver: emberSize, alphaOver: emberAlpha,
      ...(calm ? {} : { wobble: { amp: 0.09 * A, freq: 2.0 } }),
      color: ['core', 'accent', 'primary'], glow: 0.9, close: shrinkOut,
    });

    // Closing puff as the refractory plug clicks back into the opening.
    fx.sprites({
      name: 'embers', when: 'stop', sprite: 'mote', count: Math.max(2, Math.round(embers * 0.55 * k)),
      emit: 0.08, life: [0.18, 0.3], from: { shape: 'ring', r: A * 0.62 },
      dir: UP, spread: 1.1, speed: [0.55 * A, 1.15 * A], gravity: -(calm ? 0.9 : 1.7) * A, drag: 1.9,
      size: [0.06 * A, 0.10 * A], sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0), color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // ---- 6. Steady kiln warmth cast into the host scene.
  fx.light({
    name: 'light', loop: false, dur: OPEN, color: 'primary',
    intensity: ramp(0, 1.15 * B, ease.outCubic), radius: A * 3.4,
  });
  fx.light({
    name: 'light', at: OPEN, color: 'primary',
    intensity: (u) => B * (1.1 + (calm ? 0.03 : 0.08) * Math.cos(u * TAU)),
    radius: A * 3.4, close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Sound and camera feel.
  fx.sound('whoosh', { volume: 0.45, pitch: 0.72 });
  fx.sound('charge', { at: 0.08, loop: true, volume: 0.22, pitch: 0.52 });
  fx.sound('pop', { when: 'stop', volume: 0.55, pitch: 0.65 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.05 });
  }
}

export default defineEffect({
  id: 'fire.pyrometric-cone-slump',
  title: 'Pyrometric Cone Slump',
  category: 'fire',
  kind: 'glow',
  objects: ['cones', 'rim'],
  use: 'A pottery kiln firing observed through its peephole: a dark-rimmed opening reveals a steady glowing chamber with three witness cones bowing on a shelf behind wobbling heat haze.',
  find: {
    en: [
      'kiln peephole',
      'pyrometric cone',
      'witness cone',
      'cone slump',
      'kiln glow',
      'pottery firing',
      'furnace window',
      'heat shimmer',
      'ceramic kiln',
    ],
    zh: ['窑炉窥孔', '测温锥', '测温锥弯倒', '烧窑', '窑火', '炉窗', '热浪'],
  },
  events: ['fire.burn', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.04,
  extent: 2.2,
  center: [0, 0.12],
  // At apertureSize 1.75 the quad reaches 1.75 / 0.54 = 3.24 and buoyant embers climb slightly above the upper rim.
  extentMax: 4.1,
  elemental: true,
  source: 'pyrometric-cone-slump/pyrometric-peephole-sight-line',
  params: {
    apertureSize: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'Radius of the glowing kiln peephole opening in units; scales the window, collar, shelf and cones together.',
    },
    glowBrightness: {
      default: 1.0, min: 0.4, max: 1.8,
      about: 'Brightness of the furnace window, hot core and inner lip reflection; 0.4 is dull cherry heat, 1.8 white-hot.',
    },
    hazeAmount: {
      default: 1.0, min: 0, max: 2.0,
      about: 'Strength of the wobbling convection heat haze over the peephole view; 0 for none.',
    },
    rimWidth: {
      default: 1.0, min: 0.45, max: 1.9,
      about: 'Thickness of the dark refractory kiln-door collar around the opening; 0.45 is a thin frame, 1.9 a heavy wall.',
    },
    coneSlump: {
      default: 0.55, min: 0.05, max: 1.0,
      about: 'How far the three witness cones bend on the shelf: 0.05 holds them upright, 1.0 slumps the guide and firing cones deep.',
    },
    coneScale: {
      default: 1.0, min: 0.65, max: 1.45,
      about: 'Size of the three pyrometric cones standing on the kiln shelf inside the opening.',
    },
    shimmerSpeed: {
      default: 2, min: 1, max: 4,
      about: 'Heat haze wave cycles rising across the peephole each 2 s loop; rounded to a whole number for a seamless loop.',
    },
    embers: {
      default: 7, min: 0, max: 18,
      about: 'Buoyant glowing flecks rising from the warm peephole rim per second; 0 for none.',
    },
  },
  variants: {
    bisque: {
      about: 'Early cherry-red bisque firing: dimmer glow, nearly upright witness cones, gentle haze and slow pace.',
      colors: ['#e8481c', '#7a1208', '#ff9b3d'],
      params: { glowBrightness: 0.62, coneSlump: 0.1, hazeAmount: 0.45, embers: 3 },
      speed: 0.75,
    },
    whiteHeat: {
      about: 'Peak porcelain firing: blinding white-gold window, deeply slumped cones, intense heat shimmer and lively embers.',
      colors: ['#ffbc38', '#d9480f', '#fff3a8'],
      params: { glowBrightness: 1.75, coneSlump: 0.98, hazeAmount: 1.8, shimmerSpeed: 4, embers: 16 },
      intensity: 1.25,
    },
    spyhole: {
      about: 'A tight spyhole in a heavy dark kiln wall, showing tall cones close up with no rising embers.',
      params: { apertureSize: 0.72, rimWidth: 1.85, coneScale: 1.38, embers: 0 },
      parts: { embers: { off: true } },
      volume: 0.6,
    },
    reduction: {
      about: 'A gas-reduction atmosphere: cool blue-violet flame tint, wide port and thick rippling heat haze.',
      colors: ['#4f9cff', '#2d1c7a', '#8cf5ff'],
      params: { apertureSize: 1.35, hazeAmount: 1.85, coneSlump: 0.72, shimmerSpeed: 3, embers: 12 },
    },
    orangeHeatShimmer: {
      about: 'Orange heat waves shimmer above a small glowing ember.',
      colors: ['#ff7208', '#a93603', '#ff8010'],
      glow: 2,
      params: { apertureSize: 1.35, glowBrightness: 0.4, hazeAmount: 2, shimmerSpeed: 3, embers: 0 },
      parts: { furnace: { size: 0.32 }, cones: { off: true }, rim: { off: true } },
      volume: 0.25,
    },
    cooling: {
      about: 'A shut-down kiln cooling overnight: dim ember interior, fully slumped cones at rest and no haze or embers.',
      colors: ['#c93a14', '#4d0e06', '#ff7b29'],
      params: { glowBrightness: 0.45, coneSlump: 0.95, hazeAmount: 0, embers: 0 },
      parts: { haze: { off: true }, embers: { off: true } },
      volume: 0.4,
      pitch: 0.75,
    },
    redBeam: {
      about: 'A narrow red beam flaring out through a tight furnace peephole: red-hot chamber, no witness cones and a bright shimmering glow.',
      colors: ['#ff2020', '#6e0808', '#ff5a2a'],
      params: { apertureSize: 0.85, glowBrightness: 1.6, hazeAmount: 1.4, coneSlump: 0.7, shimmerSpeed: 3, embers: 8 },
      parts: { cones: { off: true } },
      stretch: [2.4, 0.42],
      glow: 1.6,
      intensity: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
