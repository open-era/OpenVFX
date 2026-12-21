import { clamp01, defineEffect, fade, fall, keys } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { exoAura, exoPulse, exoShell } from '../../shapes/exoskeleton-shell.ts';

type Params = 'plates' | 'length' | 'breadth' | 'bend' | 'pulses' | 'pulseLength' | 'sparks' | 'halo';

/** One effect period: one sweep down the shell at the default `pulses`. */
const DURATION = 2;
/** Floor contact height under the shell base. */
const BASE_Y = 0.12;
/** Collar arch across the shell width, in the shell quad's uv.y units. */
const ARCH = 0.09;
/** Plate stack extents in the shell quad's uv.y (bottom and top), and the wave's travel in those units. */
const VB = -0.8;
const VT = 0.74;
const WAVE_TOP = 1.35;
const WAVE_SPAN = 2.7;
const SWEEP_IN = (WAVE_TOP - VT) / WAVE_SPAN;
const SWEEP_OUT = (WAVE_TOP - VB) / WAVE_SPAN;

/** Three 3D collars of dorsal spikes around the shell, at these shell v positions. */
const RINGS = [
  { v: 0.5, n: 5, off: 0.25 },
  { v: 0.02, n: 6, off: 1.05 },
  { v: -0.48, n: 5, off: 2.0 },
] as const;

/** One builder for the normal and reduced-motion versions so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const plates = Math.max(1, Math.round(p.plates));
  const L = p.length;
  const W = p.breadth;
  const bend = p.bend;
  const pulses = Math.max(1, Math.round(p.pulses));
  const trailS = clamp01(p.pulseLength) * 1.9;
  const sparks = Math.max(1, Math.round(p.sparks));
  const halo = p.halo;
  const period = DURATION / pulses;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const halfH = 0.61 * L * k;
  const halfW = 0.694 * W * k;
  /** Shell quad is 12% wider than the plates so a strong bow still fits inside it. */
  const halfWS = halfW * 1.12;
  const yc = BASE_Y + 0.5 * L * k;
  const phase = fx.rand.next();
  const wrap = (x: number): number => ((x % 1) + 1) % 1;
  const ss = (a: number, b: number, x: number): number => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  /** Pulse position through the shell (shell v space) as the layer loops. */
  const waveAt = (u: number): number => WAVE_TOP - WAVE_SPAN * wrap(u + phase);
  const bell = (u: number): number => Math.sin(Math.PI * wrap(u + phase));
  const closeSize = keys([0, 1], [0.35, 0.94], [0.8, 0], [1, 0]);
  const staticWave = 0.04;

  // ---- 1. Back aura: a soft amber halo behind the shell (an outlined sheath ring in the flat themes) ----
  const aScale = 0.86 + 0.28 * clamp01((halo - 0.3) / 0.9);
  const auraAlpha: Curve = flat ? 1 : calm ? 0.55 : (u) => 0.34 + 0.34 * Math.pow(bell(u), 1.5);
  fx.shape(exoAura, {
    name: 'aura',
    dur: period, loop: true, close: { size: closeSize },
    pos: [0, yc],
    size: [halfW * 1.46 * aScale, halfH * 1.04 * aScale],
    color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: auraAlpha,
    glow: soft ? 0.45 : 0.12,
    p: { band: 0.09, gain: 0.55 + 0.65 * halo },
  });

  // ---- 2. Floor glow ring under the shell base (ground space) ----
  const ringAlpha: Curve = flat ? 1 : calm ? 0.8
    : (u) => 0.62 + 0.38 * Math.exp(-Math.pow((wrap(u + phase) - 0.78) / 0.11, 2));
  fx.shape(ring, {
    name: 'groundGlow',
    space: 'ground',
    dur: period, loop: true, close: { size: closeSize },
    pos: [0, 0],
    size: halfW,
    color: 'primary', color2: 'accent',
    alpha: ringAlpha,
    glow: soft ? 0.5 : 0.1,
    p: { radius: 0.7, width: 0.15, bloom: 0.55 },
  });

  // ---- 3. The segmented armor shell: overlapping plates whose seams and pores glow as the wave passes ----
  fx.shape(exoShell, {
    name: 'shell',
    dur: period, loop: true, close: { size: closeSize },
    pos: [0, yc],
    size: [halfWS, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.32 : 0.06,
    p: {
      plates,
      wave: calm ? staticWave : waveAt,
      lead: calm ? 0.26 : 0.09,
      trail: calm ? 0.85 : trailS,
      arch: ARCH,
      bend,
      heat: calm ? 0.72 : 1,
      idle: calm ? 0.32 : 0.22,
    },
  });

  // ---- 4. 3D spike collars clamping the shell segments (fx.mesh, ground-local height axis) ----
  for (const ringSpec of RINGS) {
    const v = ringSpec.v;
    const uy = v + ARCH;
    const tt = clamp01((uy + 1) * 0.5);
    const wFrac = 0.58 + 0.32 * Math.pow(tt, 0.75);
    const radius = halfW * wFrac * 0.94;
    const yRing = yc + uy * halfH;
    const uRing = wrap((WAVE_TOP - v) / WAVE_SPAN - phase);
    const passAt = (u: number): number => {
      let x = wrap(u - uRing);
      if (x > 0.5) x -= 1;
      return x;
    };
    const alphaAt = (u: number): number => {
      if (calm) return 0.8;
      const x = passAt(u);
      const w = x < 0 ? 0.075 : 0.22;
      return 0.68 + 0.32 * Math.exp(-(x / w) * (x / w));
    };
    const sizeAt = (u: number): number => {
      if (calm) return 0.3 * halfW;
      const x = passAt(u);
      const w = x < 0 ? 0.09 : 0.24;
      return 0.3 * halfW * (0.88 + 0.22 * Math.exp(-(x / w) * (x / w)));
    };
    fx.mesh({
      name: 'shell', geometry: 'spikes', count: ringSpec.n,
      pos: [0, 0, yRing], radius,
      rot: ringSpec.off, tilt: 1.28,
      size: sizeAt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.8, emissive: 0.4, variation: 0.12,
      alpha: alphaAt,
      dur: period, loop: true, close: { size: closeSize },
      fallback: 'none',
    });
  }

  // ---- 5. The bright pulse crest riding down the shell (a shape on the path, not particles) ----
  const archCrest = (ARCH * halfH) / (0.42 * k);
  const crestAlpha: Curve = calm ? 1 : (u) => {
    const s = wrap(u + phase);
    return ss(0.19, 0.25, s) * (1 - ss(0.76, 0.8, s));
  };
  fx.shape(exoPulse, {
    name: 'pulse',
    dur: period, loop: true, close: { size: closeSize },
    alpha: crestAlpha,
    pos: (u) => {
      const wv = calm ? staticWave : waveAt(u);
      const uy = wv + ARCH;
      const tt = clamp01((uy + 1) * 0.5);
      return [bend * Math.sin(Math.PI * tt) * halfWS, yc + wv * halfH];
    },
    size: [halfW * 1.05, 0.42 * k],
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.85 : 0.2,
    p: { arch: archCrest, thick: 0.23, gain: calm ? 0.85 : 1 },
  });

  // ---- 6. Embers shed off the shell in 3D around the pulse (fx.field, from3d box volume) ----
  const sparkCount = Math.max(1, Math.round(sparks * (calm ? 0.35 : 1) * fx.intensity));
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    count: sparkCount,
    at: wrap(SWEEP_IN - phase) * period,
    dur: period, loop: true,
    emit: (SWEEP_OUT - SWEEP_IN) * period,
    life: [0.45, 0.65],
    from3d: { shape: 'box', w: 0.78 * W * k, h: 0.7 * L * k, d: 0.55 * k, at: [0, yc, 0] },
    speed: calm ? [0.06, 0.22] : [0.25, 0.85],
    gravity: calm ? -0.1 : -0.22,
    drag: 1.6,
    gravityZ: calm ? 0.05 : 0.12,
    dragZ: 1.8,
    tilt: 0.55,
    size: [0.042 * k, 0.085 * k],
    sizeOver: fall(0.25),
    aspect: [1.2, 2.2],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: fade(0.14, 0.72),
    glow: 0.9,
    spin: [-2, 2],
    flow: { strength: calm ? 0.12 : 0.34, scale: 0.8, scroll: 1.2, z: 0.25 },
    close: { size: closeSize },
  });

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 0.82 });
  fx.sound('charge', { at: 0.04, volume: 0.2, pitch: 0.8 });
}

export default defineEffect({
  id: 'tech.exoskeleton-pulse',
  title: 'Exoskeleton pulse',
  category: 'tech',
  use: 'Play on a segmented armor limb or powered shell while its boost lasts: an amber glow pulses down the plates from top to bottom.',
  find: {
    en: [
      'amber glow pulsing down exoskeleton',
      'pulse running down armored shell',
      'exoskeleton light pulse',
      'segmented shell glow wave',
      'armor plates lighting in sequence',
    ],
    zh: ['琥珀色外骨骼脉冲', '外骨骼发光脉冲', '装甲外壳光波', '分段护甲流光'],
  },
  events: ['buff.defense', 'charge.gather'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: 2.3,
  extentMax: 3.3,
  center: [0, 1.3],
  kind: 'pathpulse',
  objects: ['shell'],
  elemental: true,
  params: {
    plates: { default: 5, min: 3, max: 8, about: 'Number of overlapping armor plates stacked down the shell.' },
    length: { default: 3, min: 2.4, max: 3.6, about: 'Height of the shell from its base to its shoulder in world units.' },
    breadth: { default: 1.25, min: 0.95, max: 1.6, about: 'Width of the shell at its widest plate in world units.' },
    bend: { default: 0.16, min: 0, max: 0.26, about: 'Sideways bow of the spine as a share of the shell half-width.' },
    pulses: { default: 1, min: 1, max: 3, about: 'Pulse sweeps down the shell in each loop.' },
    pulseLength: { default: 0.34, min: 0.12, max: 0.6, about: 'Length of the amber afterglow trailing the pulse as a share of the shell height.' },
    sparks: { default: 32, min: 8, max: 72, about: 'Embers shed off the shell during one sweep.' },
    halo: { default: 0.8, min: 0.3, max: 1.2, about: 'Brightness and size of the amber aura around the shell.' },
  },
  variants: {
    amber: {
      about: 'Forge-warm amber light runs down the plates like hot metal.',
      colors: ['#ffb347', '#5a2a0c', '#ffdf9e', '#fff6dc'],
      params: { pulseLength: 0.4, sparks: 30 },
    },
    overdrive: {
      about: 'Three quick amber surges race down the shell with a thick shower of sparks.',
      colors: ['#ff9a2e', '#6e1c08', '#ffe066', '#fff8dd'],
      params: { pulses: 3, pulseLength: 0.2, sparks: 58 },
    },
    heavy: {
      about: 'A tall broad shell of thick plates pulses once with cool steel and a long warm glow.',
      colors: ['#7fb2c9', '#243746', '#ffa62e', '#fff0b8'],
      params: { plates: 8, length: 3.6, breadth: 1.6, bend: 0.06, pulseLength: 0.58, sparks: 12 },
    },
    slim: {
      about: 'A short narrow gauntlet shell lets a brisk narrow pulse flicker down.',
      colors: ['#ffc36b', '#4f3116', '#ffeeb0', '#ffffff'],
      params: { plates: 3, length: 2.4, breadth: 0.95, bend: 0.25, pulseLength: 0.14, sparks: 18, pulses: 2 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
