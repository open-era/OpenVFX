import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { beeAbdomen, beeStripeAura } from '../../shapes/bee-stripe-iridescence.ts';

type Knob = 'size' | 'stripes' | 'width' | 'speed' | 'slant' | 'sparkles' | 'fuzz' | 'aura';

const DURATION = 3;
const RELEASE = 0.5;
/** Half-size of the abdomen shape quad at size 1: the shader draws an egg inside it. */
const Q = 1.42;
const H_UV = 0.84;
const A_UV = 0.6;
const EGG = 0.2;
/** Depth of the front bulge at its widest, in effect units at size 1. */
const B_BASE = 0.3;

function clampSigned(v: number): number {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}

function once(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { size, stripes, width, speed, slant, sparkles, fuzz, aura } = fx.p as Record<Knob, number>;
    const k = Math.pow(fx.intensity, 0.32);
    const sz = size * k;
    const bodyH = H_UV * Q * sz;
    const aBase = A_UV * Q * sz;
    const bBase = B_BASE * sz;

    // Seed-driven pose and timing so two plays never look alike.
    const phase = fx.rand.next();
    const yaw = fx.rand.range(-0.1, 0.1);
    const pitch = fx.rand.range(-0.045, 0.045);
    const cp = Math.cos(pitch);
    const face: Vec3 = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
    const arch = 0.075 * sz;

    /** Half-width and half-depth of the egg cross-section at height y in effect units. */
    const surf = (y: number): { a: number; b: number } => {
      const t = clampSigned(y / bodyH);
      const w = Math.sqrt(Math.max(0, 1 - t * t));
      const g = 1 + EGG * t;
      return { a: aBase * g * w, b: bBase * g * w };
    };

    const breath = (u: number): number => 1 + 0.018 * Math.sin(TAU * u + phase);

    // ---- Soft halo behind the abdomen: a ring in space so depth turns with the body.
    const auraSize = (u: number): number => Q * sz * (0.98 + 0.10 * aura) * 1.14 * (1 + 0.022 * Math.sin(TAU * u + phase + 1.1));
    fx.shape(beeStripeAura, {
      name: 'aura', dur: DURATION, pos: [0, 0, -0.22 * sz], facing: face,
      size: auraSize,
      color: 'accent', color2: 'good', color3: 'core',
      glow: 0.45 + 0.45 * aura,
      p: { width: 0.05 + 0.06 * aura, bloom: 0.95, grow: (u: number): number => 0.028 + 0.012 * Math.sin(TAU * u + phase + 0.3) },
    });

    // ---- The bee abdomen shell, upright in space, breathing gently.
    fx.shape(beeAbdomen, {
      name: 'body', dur: DURATION, pos: [0, 0, 0], facing: face,
      size: (u: number): number => Q * sz * breath(u),
      color: 'gold', color2: 'secondary', color3: 'core',
      glow: 0.22,
      p: { fuzz },
    });

    // ---- Dark bands wrapping the front of the abdomen in 3D: each ribbon's path arcs forward in z.
    const n = Math.max(2, Math.round(stripes));
    const topY = 0.8 * bodyH;
    const botY = -0.8 * bodyH;
    const gap = (topY - botY) / n;
    const darkW = gap * 0.52;
    const bandPath = (yc: number, archAmt: number, slantAmt: number, lift: number) =>
      (s: number, _u: number): Vec3 => {
        const ang = (s - 0.5) * Math.PI * 1.2;
        const sn = Math.sin(ang);
        const cs = Math.cos(ang);
        const y = yc + archAmt * (1 - cs) + slantAmt * sn;
        const p = surf(y);
        return [p.a * sn, y, lift + p.b * cs];
      };
    for (let i = 0; i < n; i += 1) {
      const yc = topY - (i + 0.5) * gap;
      const lift = 0.03 * sz;
      fx.ribbon({
        name: 'stripes', dur: DURATION, segments: 18,
        color: 'secondary', alpha: 1, glow: 0.16,
        width: (u: number): number => darkW * (1 + 0.09 * Math.sin(TAU * u + i * 1.3 + phase * TAU)),
        taper: (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.45),
        path: bandPath(yc, arch, 0, lift),
      });
    }

    // ---- Travelling iridescent sheen bands sweeping down across the stripes, on the same curved surface.
    const sweeps = Math.max(1, Math.round(speed));
    const sl = slant * 0.9 * sz;
    const sheenTop = 0.68 * bodyH;
    const sheenBot = -0.72 * bodyH;
    const palette = ['accent', 'good', 'good', 'good', 'primary', 'good', 'core', 'good', 'primary', 'good', 'good', 'good', 'accent'] as const;
    for (let i = 0; i < 2; i += 1) {
      const ph = phase * TAU;
      const offset = i === 0 ? 0 : 0.5;
      const travel = (u: number): number => {
        if (calm) {
          const base = i === 0 ? 0.4 : 0.63;
          return base + 0.045 * Math.sin(TAU * u + ph + i * 0.9);
        }
        const raw = u * sweeps + phase + offset;
        return raw - Math.floor(raw);
      };
      const band = (i === 0 ? sl : -sl * 0.72);
      fx.ribbon({
        name: 'sheen', dur: DURATION, segments: 20,
        color: palette, alpha: 1, glow: 0.42,
        width: (u: number): number => {
          const v = travel(u);
          const env = Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.72);
          return width * sz * env * (i === 0 ? 1 : 0.78);
        },
        taper: (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55),
        path: (s: number, u: number): Vec3 => {
          const v = travel(u);
          const yc = sheenTop + (sheenBot - sheenTop) * v;
          const ang = (s - 0.5) * Math.PI * 1.16;
          const sn = Math.sin(ang);
          const cs = Math.cos(ang);
          const y = yc + arch * (1 - cs) + band * sn;
          const p = surf(y);
          return [p.a * sn, y, 0.05 * sz + p.b * cs];
        },
      });
    }

    // ---- Iridescent motes lifting off the stripes in 3D, drifting softly upward and outward.
    fx.field({
      name: 'glints', sprite: 'mote', dur: DURATION,
      rate: sparkles * fx.intensity,
      life: [0.5, 1],
      from3d: { shape: 'sphere', at: [0, 0.02 * sz, 0.18 * sz], r: 0.66 * sz },
      speed: [0.04 * sz, 0.26 * sz], drag: 0.8,
      gravity: -0.12 * sz,
      flow: { strength: 0.1 * sz, z: 0.06 * sz, scale: 0.55 * sz, scroll: 0.9 },
      size: [0.028 * sz, 0.075 * sz],
      sizeOver: keys([0, 0], [0.14, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.95], [1, 0]),
      color: ['core', 'good', 'accent'],
      glow: 0.85,
    });

    fx.sound('shimmer', { loop: true, volume: 0.22, pitch: 1.25 });
  };
}

export default defineEffect({
  id: 'nature.bee-stripe-iridescence',
  title: 'Green iridescence on bee stripes',
  category: 'nature',
  use: 'Play over a bee or its striped abdomen to show green iridescence sliding across its bands as it hovers or holds still.',
  find: {
    en: ['green iridescence on bee stripes', 'iridescent green sheen on striped bee abdomen', 'metallic green shimmer on bee stripes',
      'shimmering green bands on a hovering bee', 'bee stripe colour sheen'],
    zh: ['蜜蜂条纹上的绿色虹彩', '蜂腹条纹绿色光泽', '蜜蜂条纹金属绿闪', '绿色虹彩在蜜蜂条纹上流动'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: DURATION, release: RELEASE,
  extent: 1.75, extentMax: 2.3,
  kind: 'sweep', objects: ['body', 'stripes'], elemental: true,
  params: {
    size: { default: 1, min: 0.7, max: 1.3, about: 'Overall scale of the striped abdomen, sheen and sparkles.' },
    stripes: { default: 4, min: 3, max: 6, about: 'Number of dark bands wrapping the abdomen.' },
    width: { default: 0.34, min: 0.14, max: 0.62, about: 'Thickness of the travelling iridescent sheen band.' },
    speed: { default: 2, min: 1, max: 3, about: 'How many times the sheen sweeps across the stripes each loop.' },
    slant: { default: 0.16, min: -0.45, max: 0.45, about: 'Diagonal tilt of the sheen bands across the stripes.' },
    sparkles: { default: 105, min: 35, max: 260, about: 'Iridescent motes lifting off the stripes per second.' },
    fuzz: { default: 0.65, min: 0.15, max: 1, about: 'Length of the fuzzy hairs around the abdomen rim.' },
    aura: { default: 0.65, min: 0.25, max: 1, about: 'Reach and brightness of the soft halo behind the abdomen.' },
  },
  variants: {
    emerald: {
      about: 'Deep emerald green stripes under a bright lime sheen with extra sparkles.',
      colors: ['#39ff9e', '#0d3b2e', '#d0ff5a'],
      params: { stripes: 5, width: 0.44, speed: 3, sparkles: 180, slant: -0.28, aura: 0.85 },
    },
    honeybee: {
      about: 'A golden honeybee abdomen with amber bands and a pale warm sheen.',
      colors: ['#ffc545', '#3c2414', '#fff0b8'],
      params: { stripes: 5, width: 0.26, speed: 1, slant: 0.05, fuzz: 0.9, sparkles: 70 },
    },
    jewel: {
      about: 'A wide prismatic shimmer sweeps slowly over a broad-banded jewel-coloured abdomen.',
      colors: ['#67ffd4', '#2d1c56', '#ff6bd6'],
      params: { stripes: 3, width: 0.62, speed: 1, slant: 0.42, sparkles: 220, aura: 1 },
    },
    macro: {
      about: 'A huge, slow close-up with three broad stripes and a wide green sheen.',
      colors: ['#4bff8f', '#133a2b', '#b8ffd2'],
      params: { size: 1.3, stripes: 3, width: 0.55, speed: 1, sparkles: 200, fuzz: 1 },
    },
  },
  build: once(false),
  reduced: once(true),
});
