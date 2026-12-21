import { clamp01, defineEffect, ease, fall, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bottleGlass, starGlint } from '../../shapes/bottle-star-sweep.ts';

type Params = 'height' | 'width' | 'neck' | 'count' | 'size' | 'spikes' | 'sweep' | 'twinkle' | 'sparkles';

const DUR = 1.4;
// The bottle silhouette lives in the shape's uv (-1..1): base at -0.88, mouth at 0.90, widest body profile 0.84.
const BASE_UV = -0.88;
const LIP_UV = 0.9;
const SPAN = LIP_UV - BASE_UV;
const BODY_UV = 0.84;
const SHOULDER0 = 0.56;
const SHOULDER1 = 0.88;
const LIP_T0 = 0.94;
const LIP_P = 0.09;
// Camera distance for the perspective projection of the 3D glint path, in units.
const CAM = 4.6;
const SWEEP_START = 0.06;
const SWEEP_END = 0.92;

const smooth01 = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Bottle surface radius relative to the body half-width at height t (0 base .. 1 mouth); mirrors the shader. */
function surfaceRatio(t: number, neck: number): number {
  const shoulder = smooth01((t - SHOULDER0) / (SHOULDER1 - SHOULDER0));
  const lip = smooth01((t - LIP_T0) / (1 - LIP_T0));
  return 1 + (neck - 1) * shoulder + LIP_P * lip;
}

/** Shared builder for the full and the reduced-motion (`calm`) play, so both carry the same parts and sounds. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { height, width, neck, count, size, spikes, sweep, twinkle, sparkles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const W = width * k;
  const H = height * k;
  const hh = H / SPAN;
  const hw = W / BODY_UV;
  const cy = 0.88 * hh;
  const ay = H * 0.5;
  const tilt = fx.rand.range(-0.02, 0.02);
  const nGlints = Math.max(3, Math.round(count));

  // ---- 1. Floor ring: a 3D torus of reflected light around the bottle's base, with a flat ring fallback.
  const ringR = (0.42 + 0.62 * width) * k;
  const ringAt = 0.28 * DUR;
  const ringDur = 0.68 * DUR;
  const ringCurve = (u: number): number => ease.outCubic(clamp01(u / 0.34)) * (1 - ease.in(clamp01((u - 0.72) / 0.28)));
  fx.mesh({
    name: 'floorRing', geometry: 'ring3', count: 1, at: ringAt, dur: ringDur,
    size: (u) => ringR * ringCurve(u),
    pos: [0, 0, 0.02],
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.78, emissive: soft ? 0.55 : 0.34,
    fallback: {
      shape: ring, spec: {
        name: 'floorRing', at: ringAt, dur: ringDur, space: 'ground', pos: [0, 0],
        size: [(u) => 1.164 * ringR * ringCurve(u), (u) => 0.582 * ringR * ringCurve(u)],
        color: 'primary', color2: 'core', glow: soft ? 0.7 : 0,
        p: { radius: 0.86, width: 0.11, bloom: soft ? 0.85 : 0 },
      },
    },
  });

  // ---- 2. The bottle: shaded glass with neck, shoulders and base, scaled in at the start and closed to zero.
  const openBottle = (u: number): number => ease.outCubic(clamp01(u / 0.14));
  const closeBottle = (u: number): number => 1 - ease.in(clamp01((u - 0.85) / 0.11));
  const glassSize = (u: number): number => openBottle(u) * closeBottle(u);
  fx.shape(bottleGlass, {
    name: 'bottle', dur: DUR, pos: [0, cy], rot: tilt,
    size: [hw, hh],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: closeBottle,
    glow: soft ? 0.22 : 0,
    p: { neck, lip: LIP_P, gloss: 1, open: glassSize },
  });

  // ---- 3. Loose star sparkles emitted in 3D from the bottle's volume, drifting outward and falling.
  const sparkCount = Math.max(4, Math.round(sparkles * fx.intensity * 1.5));
  fx.field({
    name: 'sparkles', sprite: 'star', at: 0.06 * DUR, emit: 0.58 * DUR, count: sparkCount,
    from3d: { shape: 'box', w: 1.45 * W, h: 0.74 * H, d: 1.05 * W, at: [0, 0.52 * H, 0] },
    life: [0.24, 0.44], speed: [0.06, 0.34], gravity: 2.1, drag: 1.5,
    size: [0.05 * k, 0.1 * k], sizeOver: fall(0.52),
    rot: [0, TAU], spin: [-2.4, 2.4],
    color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.12, 0.55),
    glow: soft ? 0.8 : 0,
  });

  // ---- 4. Star highlights: star glints riding the bottle's 3D surface from the neck down both sides.
  const startSpan = Math.max(0.02, SWEEP_END - sweep - SWEEP_START);
  const spikeCount = Math.max(3, Math.round(spikes));
  for (let i = 0; i < nGlints; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const slot = nGlints > 1 ? i / (nGlints - 1) : 0;
    const startU = SWEEP_START + slot * startSpan + fx.rand.range(-0.012, 0.012);
    const azJit = fx.rand.range(-0.16, 0.16);
    const turnDir = fx.rand.sign();
    const baseRot = fx.rand.range(-0.34, 0.34);
    const sizeJit = fx.rand.range(0.86, 1.14);
    const phase = fx.rand.range(0, 1);
    const lead = i < 2 ? 1 : 0.72 + 0.12 * (1 - slot);
    const G0 = size * k * lead * sizeJit;
    const calmQ = 0.12 + 0.80 * ((i + 0.5) / nGlints);

    // Position on the bottle's 3D surface: radius follows the profile, the azimuth wraps from neck to side.
    const pointAt = (u: number): { x: number; y: number; s: number } => {
      const q = calm ? calmQ : Math.pow(clamp01(u), 1.22);
      const t = 0.92 - 0.88 * q;
      const r = W * surfaceRatio(t, neck);
      const theta = side * (0.55 + 0.85 * q) + azJit;
      const x3 = r * Math.sin(theta);
      const z3 = r * Math.cos(theta);
      const s = CAM / (CAM - z3);
      return { x: x3 * s, y: ay + (t * H - ay) * s, s };
    };
    const env = (u: number): number => {
      if (calm) {
        const open = ease.outCubic(clamp01((u - 0.08) / 0.3));
        const close = 1 - ease.in(clamp01((u - 0.68) / 0.3));
        const pulse = 0.66 + 0.34 * Math.cos(TAU * (0.7 * u + phase));
        return open * close * (1 - twinkle * 0.4 * (1 - pulse));
      }
      const open = ease.outCubic(clamp01(u / 0.22));
      const close = 1 - ease.in(clamp01((u - 0.72) / 0.28));
      const pulse = 0.62 + 0.38 * Math.cos(TAU * (1.45 * u + phase));
      return open * close * (1 - twinkle * 0.62 * (1 - pulse));
    };
    fx.shape(starGlint, {
      name: 'glints',
      at: Math.max(0, (calm ? 0.04 + 0.60 * slot : startU) * DUR),
      dur: (calm ? 0.30 : sweep) * DUR,
      pos: (u) => {
        const p = pointAt(u);
        return [p.x, p.y];
      },
      size: (u) => {
        const p = pointAt(u);
        return G0 * p.s * Math.sqrt(Math.max(0, env(u)));
      },
      rot: (u) => baseRot + (calm ? 0 : turnDir * 0.42 * clamp01(u)),
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.72 : 0,
      p: {
        rays: spikeCount, reach: 0.86, width: 0.14, hub: 0.17, streak: 0.78, pinch: 0.62, bloom: soft ? 0.9 : 0,
        scale: (u) => Math.sqrt(Math.max(0, env(u))),
      },
    });
  }

  fx.sound('sparkle', { at: 0.06 * DUR, volume: 0.7, pitch: 1.12 });
  fx.sound('chime', { at: 0.38 * DUR, volume: 0.4, pitch: 1.22 });
}

export default defineEffect({
  id: 'light.bottle-star-sweep',
  title: 'Star highlights sweeping down a bottle',
  category: 'light',
  use: 'Play at the foot of a glass bottle as it appears or is picked up, so star highlights glide from its neck down its sides.',
  find: {
    en: ['star highlights sweeping down bottle', 'star glints sliding down a glass bottle', 'sparkling bottle reveal', 'glinting potion bottle pickup', 'star sparkle on bottle sides'],
    zh: ['星星高光沿瓶子滑下', '瓶身星光扫过', '闪亮瓶子', '瓶子闪光拾取'],
  },
  events: ['pickup.item', 'pickup.key', 'item.drop'],
  timing: 'once', duration: DUR,
  extent: 1.32, extentMax: 2, center: [0, 0.8],
  kind: 'glints', objects: ['bottle'],
  params: {
    height: { default: 1.7, min: 1.3, max: 2.1, about: 'Height of the bottle from base to mouth, in units.' },
    width: { default: 0.52, min: 0.38, max: 0.68, about: 'Half-width of the bottle body, in units.' },
    neck: { default: 0.3, min: 0.22, max: 0.44, about: 'Width of the neck relative to the body.' },
    count: { default: 10, min: 4, max: 16, about: 'Number of star highlights that slide down the sides.' },
    size: { default: 0.4, min: 0.24, max: 0.6, about: 'Size of each star highlight, in units.' },
    spikes: { default: 4, min: 3, max: 8, about: 'Number of points on each star highlight.' },
    sweep: { default: 0.26, min: 0.16, max: 0.32, about: 'Share of the play one star takes to glide from neck to base.' },
    twinkle: { default: 0.35, min: 0, max: 1, about: 'How strongly each star pulses in size while it slides; 0 keeps them steady.' },
    sparkles: { default: 18, min: 4, max: 36, about: 'Number of loose star sparkles drifting off the glass.' },
  },
  variants: {
    amber: {
      about: 'A warm amber bottle with a few large, slow star glints on a honey-gold body.',
      colors: ['#ffb347', '#7a3b16', '#ffd98a', '#fff6dc'],
      speed: 0.9,
      params: { height: 1.78, width: 0.56, neck: 0.32, size: 0.38, count: 8, sweep: 0.3, spikes: 5, twinkle: 0.55, sparkles: 14 },
    },
    vial: {
      about: 'A small slender vial whose little stars whip down quickly with only a few sparkles.',
      scale: 0.86, speed: 1.08,
      params: { height: 1.38, width: 0.42, neck: 0.28, size: 0.24, count: 7, sweep: 0.2, spikes: 4, twinkle: 0.45, sparkles: 8 },
    },
    twinkle: {
      about: 'A bright ice-blue bottle crowded with six-pointed stars that pulse harder as they fall.',
      colors: ['#8be9ff', '#2c5db5', '#d6fbff', '#ffffff'],
      speed: 1.16,
      params: { height: 1.72, width: 0.54, neck: 0.4, size: 0.26, count: 14, sweep: 0.24, spikes: 6, twinkle: 1, sparkles: 32 },
    },
    display: {
      about: 'A tall showcase bottle with a handful of big slow four-point stars and no loose sparkles.',
      speed: 0.86,
      parts: { sparkles: { off: true } },
      params: { height: 1.95, width: 0.6, neck: 0.34, size: 0.4, count: 6, sweep: 0.32, spikes: 4, twinkle: 0.5, sparkles: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
