import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { causticPool, causticWeb } from '../../shapes/caustics.ts';
import { stripeEcho } from '../../shapes/pulsing-stripes.ts';

type Params = 'stripes' | 'height' | 'span' | 'pulse' | 'echoes' | 'echoLag' | 'echoSpread' | 'ripple' | 'bubbles';

/** Two seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so stepped loops never stutter. */
const PERIOD = 2;
/** Seconds the effect takes to close after stop(). */
const RELEASE = 0.6;
/** Full width of a stripe at full pulse and default intensity, in units. */
const STRIPE_W = 0.12;
/** Sideways trail of one afterimage copy, in units before echoSpread. */
const ECHO_SHIFT = 0.06;
/** Extra room above and below the echo stripes for the soft glow. */
const ECHO_PAD = 0.18;
/** Extra room at the sides of each echo quad for the sideways trail, sway and glow. */
const ECHO_SIDE_PAD = 0.3;

/**
 * Shared builder for normal and reduced motion. The curtain of rippling stripes is laid out in space: its ribbons
 * stand on the floor with a [x, y, z] path, its afterimage copies stand behind them at increasing depth, the
 * caustic light lies on the floor and the bubbles rise through the volume. In reduced motion the stripes sway
 * and billow gently and the bubbles wobble less, while the pulse and afterimages stay clearly readable.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stripes, height, span, pulse, echoes, echoLag, echoSpread, ripple, bubbles } = fx.p;
  const n = Math.max(3, Math.round(stripes));
  const m = Math.max(1, Math.round(echoes));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmK = calm ? 0.35 : 1;
  const pAmp = Math.min(Math.max(pulse, 0), 1.8);
  const amp = 0.2 * ripple * calmK;
  // One play-wide phase offset, so two plays ripple and billow differently.
  const seed = fx.rand.next() * TAU;

  const fiOf = (i: number): number => (n > 1 ? i / (n - 1) - 0.5 : 0);
  const heightOf = (i: number): number => height * (0.84 + 0.16 * Math.sin(i * 2.4 + seed * 0.9));
  const phiOf = (i: number): number => i * 0.6 + seed;
  const pulseAt = (i: number, phase: number): number => {
    const c = 0.5 + 0.5 * Math.cos(TAU * (phase - fiOf(i) * 0.18));
    return c * c * c;
  };
  const taper = (s: number): number => (1 - 0.2 * (1 - s)) * Math.pow(Math.min(1, (1 - s) * 9), 0.45);
  // One shared swell of the floor light each loop, peaking with the middle of the sweep across the stripes.
  const floorPulse = (u: number): number => {
    const c = 0.5 + 0.5 * Math.cos(TAU * u);
    return c * c;
  };

  // ---- 1. Floor contact: rippling caustic light on the floor under the curtain, pulsing each loop.
  const poolSize = span * 0.28 + 0.31;
  const vanish = keys([0, 1], [0.55, 0], [1, 0]);
  if (soft) {
    fx.shape(causticPool, {
      name: 'floorLight', space: 'ground', pos: [0, 0, 0], size: poolSize * 0.94,
      color: 'primary', color2: 'secondary', glow: 0.45,
      alpha: (u: number) => clamp01(0.35 + 0.3 * floorPulse(u)),
      p: { radius: 0.84, cycles: 1, glow: 0.9 },
      close: { alpha: vanish, p: { radius: vanish } },
    });
  }
  fx.shape(causticWeb, {
    name: 'floorLight', space: 'ground', pos: [0, 0, 0], size: poolSize,
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.75,
    p: {
      cells: 2.9, cycles: 1, width: (u: number) => (flat ? 0.16 : 0.13) * (0.68 + 0.45 * floorPulse(u)),
      warp: 0.55 + 0.55 * calmK, strength: 1, spin: 0, offset: 0, radius: 0.86,
    },
    close: { alpha: vanish, p: { width: vanish } },
  });

  // ---- 2. Fading afterimage copies trailing each pulse: echo planes standing behind the live curtain in depth.
  const maxShift = ECHO_SHIFT * m * echoSpread;
  const halfW = span * 0.55 + amp + maxShift + ECHO_SIDE_PAD;
  const halfH = height * 0.5 + ECHO_PAD;
  for (let copy = m - 1; copy >= 0; copy--) {
    const strength = m > 1 ? 1 - 0.75 * (copy / (m - 1)) : 1;
    const lag = ((copy + 1) * echoLag) / PERIOD;
    const shift = -(copy + 1) * ECHO_SHIFT * echoSpread;
    const zEcho = -(0.3 + (copy + 1) * 0.28 * echoSpread);
    fx.shape(stripeEcho, {
      name: 'afterimages', pos: [0, height * 0.5, zEcho], facing: 'upright', size: [halfW, halfH],
      color: 'accent', color2: 'primary', color3: 'secondary', glow: soft ? 0.55 : 0,
      p: {
        halfW, halfH, baseW: STRIPE_W, height, stripes: n, span, seed, lag, shift,
        amp, pulse: pAmp, fade: strength, scale: k, alive: 1,
      },
      close: { alpha: vanish, p: { alive: vanish } },
    });
  }

  // ---- 3. The live stripes: glowing ribbons standing on the floor, rippling through x and depth z.
  for (let i = 0; i < n; i++) {
    const fi = fiOf(i);
    const h = heightOf(i);
    const phi = phiOf(i);
    const baseZ = fi * 0.55 + 0.12 * Math.sin(i * 3.1 + seed * 1.4);
    const baseW = STRIPE_W * (0.82 + 0.36 * (0.5 + 0.5 * Math.sin(i * 1.9 + seed * 1.3))) * k;
    fx.ribbon({
      name: 'stripes', segments: 20, taper,
      path: (s: number, u: number): Vec3 => {
        const pl = pulseAt(i, u);
        const wave = Math.sin(TAU * (u - s * 0.9) + phi);
        const x = fi * span * (1 + 0.1 * s) + amp * (0.35 + 0.65 * s) * wave
          + 0.07 * Math.sin(Math.PI * s) * pl * pAmp;
        const z = baseZ + 0.16 * ripple * calmK * (0.3 + 0.7 * s) * Math.sin(TAU * (u - s * 0.75) + phi + 1.1);
        return [x, h * s, z];
      },
      width: (u: number) => baseW * (1 - 0.36 * pAmp * (1 - pulseAt(i, u))),
      alpha: flat ? 1 : (u: number) => clamp01(0.55 + 0.45 * Math.min(1, pulseAt(i, u) * Math.min(pAmp, 1.5))),
      color: ['secondary', 'primary', 'core'], glow: soft ? 0.8 : 0.2,
      close: { alpha: vanish, size: vanish },
    });
  }

  // ---- 4. Bubbles rising through the curtain, scattered across the floor in depth and lifted by buoyancy.
  if (bubbles > 0) {
    fx.sprites({
      name: 'bubbles', sprite: 'mote', rate: bubbles * fx.intensity, life: [0.6, 1],
      from: { shape: 'box', w: span * 0.82, h: 0.12, at: [0, 0.14] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.16, 0], r: span * 0.46 }, tilt: 0.32, dragZ: 0.6, flowZ: 0.08 },
      dir: Math.PI / 2, spread: 0.5, speed: [0.16, 0.42], gravity: -0.45, drag: 0.7,
      wobble: calm ? { amp: 0.015, freq: 1.1 } : { amp: 0.055, freq: 2.4 },
      size: [0.034, 0.074], sizeOver: keys([0, 0.55], [0.16, 1], [0.78, 1], [1, 0]),
      alphaOver: fade(0.12, 0.42),
      color: ['core', 'primary', 'secondary'], glow: 1,
      close: { size: keys([0, 1], [0.34, 0], [1, 0]) },
    });
  }

  // ---- Sound: a soft underwater churn, a low pulse bed and a breath of water as each pulse sweeps.
  fx.sound('bubble', { loop: true, volume: 0.36, pitch: 0.92 });
  fx.sound('hum', { loop: true, volume: 0.18, pitch: 1.08 });
  fx.sound('water', { at: 0.05, volume: 0.26, pitch: 0.95 });
}

export default defineEffect({
  id: 'water.pulsing-stripe-afterimages',
  title: 'Pulsing stripe afterimages',
  category: 'water',
  use: 'Rippling underwater bars of light pulse in turn and leave fading afterimage copies trailing each pulse, for a sunken reef, pool floor or flooded chamber.',
  find: {
    en: ['pulsing stripe afterimages underwater', 'underwater stripes', 'rippling light stripes', 'fading stripe afterimages', 'pulsing underwater bars', 'water light stripes', 'stripe echoes underwater'],
    zh: ['水下脉冲条纹残影', '水下光条', '波纹条纹', '渐隐条纹残影', '脉冲光带', '水下光柱残影'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.95,
  center: [0, 1.05],
  extentMax: 2.85,
  kind: 'echo',
  objects: [],
  elemental: true,
  params: {
    stripes: { default: 5, min: 3, max: 7, about: 'Number of vertical light stripes standing in the curtain; rounded to a whole number.' },
    height: { default: 2.2, min: 1.5, max: 3, about: 'Height of the tallest stripe above the floor, in units.' },
    span: { default: 2.1, min: 1.4, max: 2.8, about: 'Width the stripe curtain spans across, in units.' },
    pulse: { default: 1, min: 0.2, max: 1.8, about: 'How strongly each stripe widens and brightens as the pulse sweeps through it.' },
    echoes: { default: 3, min: 1, max: 4, about: 'Number of fading afterimage copies trailing each pulse; rounded to a whole number.' },
    echoLag: { default: 0.28, min: 0.12, max: 0.55, about: 'Seconds each afterimage copy trails behind the live stripes.' },
    echoSpread: { default: 1, min: 0.4, max: 1.8, about: 'How far each fading copy trails behind and to the side of its stripe.' },
    ripple: { default: 1, min: 0.3, max: 1.8, about: 'How far the stripes sway and ripple through the water.' },
    bubbles: { default: 16, min: 0, max: 30, about: 'Bubbles rising through the curtain per second; 0 for none.' },
  },
  variants: {
    deepReef: {
      about: 'A deep slow reef glow: wide dim stripes with long indigo afterimages trailing far behind each pulse.',
      colors: ['#2a78ff', '#0b2d8f', '#8fe9ff'],
      params: { stripes: 4, height: 2.6, span: 2.3, pulse: 0.8, echoes: 4, echoLag: 0.42, echoSpread: 1.5, ripple: 1.3, bubbles: 8 },
      speed: 0.8,
    },
    quickSwell: {
      about: 'A brisk choppy current: thin bright stripes snapping with tight, close afterimages.',
      params: { stripes: 6, height: 2, span: 2, pulse: 1.6, echoes: 2, echoLag: 0.15, echoSpread: 0.6, ripple: 1.6, bubbles: 22 },
    },
    sunShafts: {
      about: 'Warm sunlit shallow water: golden-amber bars, bright hot tops and many drifting bubbles.',
      colors: ['#ffb347', '#ff7a1f', '#fff3c4'],
      params: { stripes: 7, height: 2.9, span: 2.6, pulse: 1.2, echoes: 3, echoLag: 0.34, echoSpread: 0.9, ripple: 0.8, bubbles: 26 },
    },
    paleTide: {
      about: 'A pale spectral tide: thin faint stripes with deep receding ghost copies and few bubbles.',
      colors: ['#c39bff', '#5a2bd0', '#f0e6ff'],
      params: { stripes: 5, height: 2.5, span: 2.2, pulse: 0.6, echoes: 4, echoLag: 0.5, echoSpread: 1.7, ripple: 1.5, bubbles: 3 },
      parts: { floorLight: { opacity: 0.55 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
