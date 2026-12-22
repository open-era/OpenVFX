import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params =
  | 'size'
  | 'heartHeight'
  | 'haloRadius'
  | 'coreRadius'
  | 'pulseRate'
  | 'pulseDepth'
  | 'motes'
  | 'drift'
  | 'glints'
  | 'floorSpill';

/** Glass chip proportions in local units (right, up) before `size` scales them. */
const CHIP_HALF_W = 0.52;
const CHIP_HEIGHT = 0.92;
const CHIP_CORNER = 0.24;
const CHIP_THICKNESS = 0.3;
const CHIP_BEVEL = CHIP_THICKNESS * 0.16;

/** Rounded rectangle outline with a vertical base at y = 0, wound counter-clockwise. */
function roundedChip(halfWidth: number, height: number, corner: number): Vec2[] {
  const points: Vec2[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [halfWidth - corner, corner, -Math.PI / 2],
    [halfWidth - corner, height - corner, 0],
    [-(halfWidth - corner), height - corner, Math.PI / 2],
    [-(halfWidth - corner), corner, Math.PI],
  ];
  const steps = 5;
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (Math.PI / 2) * (i / steps);
      points.push([cx + Math.cos(a) * corner, cy + Math.sin(a) * corner]);
    }
  }
  return points;
}

const CHIP_OUTLINE = roundedChip(CHIP_HALF_W, CHIP_HEIGHT, CHIP_CORNER);
const CHIP_GEOMETRY = {
  kind: 'extrude' as const,
  outline: CHIP_OUTLINE,
  depth: CHIP_THICKNESS,
  bevel: CHIP_BEVEL,
};

/** Shrink the standing parts shut over the release so flat themes leave no ghost. */
const CLOSE_SIZE = keys([0, 1], [0.42, 1], [0.82, 0], [1, 0]);
const CLOSE_ALPHA = keys([0, 1], [0.32, 1], [0.72, 0], [1, 0]);

/** Shared builder for normal and reduced-motion (`calm`) playback. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, heartHeight, haloRadius, coreRadius, pulseRate, pulseDepth, motes, drift, glints, floorSpill } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const s = size * k;
  const flat = fx.look.solid > 0;
  const H = CHIP_HEIGHT * s;
  const cy = H * heartHeight;
  const zFront = CHIP_THICKNESS * s * 0.5;
  const zGlow = zFront + 0.012 * s;
  const rate = Math.max(1, Math.round(pulseRate));
  const amp = calm ? 0 : pulseDepth;
  const wave = (u: number): number => Math.sin(TAU * rate * u);
  const breath = (u: number): number => 1 + amp * wave(u);
  const halo = haloRadius * H;
  const poolR = 0.8 * floorSpill * s;
  const ringQuad = (0.62 * floorSpill * s) / 0.72;

  // ---- Floor contact: light spilled around the foot and a thin contact ring hugging the base.
  fx.shape(flat ? disc : glow, {
    name: 'pool', space: 'ground', pos: [0, 0.02 * s, 0.005],
    size: (u) => poolR * (0.94 + 0.06 * wave(u)),
    color: 'secondary', color2: 'primary', alpha: 1, glow: flat ? 0 : 0.55,
    p: flat ? { radius: 0.78, hole: -0.1, bloom: 0.3 } : { radius: 1, power: 1.9 },
    close: { size: CLOSE_SIZE },
  });
  fx.shape(ring, {
    name: 'pool', space: 'ground', pos: [0, 0.02 * s, 0.008],
    size: (u) => ringQuad * (0.96 + 0.04 * wave(u)),
    color: 'accent', color2: 'primary', alpha: 1, glow: flat ? 0 : 0.45,
    p: { radius: 0.72, width: 0.075 },
    close: { size: CLOSE_SIZE },
  });

  // ---- The glass chip itself: a thick rounded glass tablet standing on the floor.
  fx.mesh({
    name: 'chip', geometry: CHIP_GEOMETRY, size: s, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.62, emissive: 0.34, alpha: flat ? 1 : 0.88,
    close: { size: CLOSE_SIZE }, fallback: 'none',
  });

  // ---- Opening ripple: the inner light flashes once as the chip wakes.
  fx.shape(ring, {
    name: 'heart', loop: false, dur: 0.55, pos: [0, cy, zGlow + 0.02 * s], facing: 'upright',
    size: halo * 1.9, color: 'accent', color2: 'core', alpha: 1, glow: flat ? 0 : 0.6,
    p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.14, 0, ease.outCubic) },
  });

  // ---- The persistent inner light: a soft halo and a white-hot bead held inside the glass.
  fx.shape(flat ? disc : glow, {
    name: 'heart', pos: [0, cy, zGlow], facing: 'upright',
    size: (u) => halo * breath(u) * (flat ? 1.12 : 1),
    color: 'accent', color2: 'core', alpha: 1, glow: flat ? 0 : 0.9,
    p: flat ? { radius: 0.78, hole: -0.1, bloom: 0.3 } : { radius: 1, power: 1.8 },
    close: { size: CLOSE_SIZE },
  });
  fx.shape(disc, {
    name: 'heart', pos: [0, cy, zGlow + 0.01 * s], facing: 'upright',
    size: (u) => coreRadius * H * 1.25 * breath(u),
    color: 'primary', color2: 'core', alpha: 1, glow: flat ? 0 : 0.7,
    p: { radius: 0.78, hole: -0.1, bloom: 0.3 },
    close: { size: CLOSE_SIZE },
  });

  // ---- Suspended motes trapped inside the chip's thickness, drifting slowly upward.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'box', w: 0.84 * s, h: 0.68 * H, d: 0.08 * s, at: [0, cy, zFront + 0.05 * s] },
    speed: [0.02 * drift, 0.11 * drift], drag: 1.3,
    gravity: -0.34 * drift * (calm ? 0.35 : 1),
    size: [0.026 * s, 0.05 * s], sizeOver: ramp(0.6, 1, ease.outCubic), alphaOver: fade(0.2, 0.35),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: CLOSE_SIZE },
  });

  // ---- Tiny glass-surface twinkles across the chip face at varying depths.
  fx.sprites({
    name: 'glints', sprite: 'spark', rate: glints * fx.intensity * (calm ? 0.5 : 1), life: [0.5, 1],
    from: { shape: 'box', w: 0.86 * s, h: 0.78 * H, at: [0, cy] },
    speed: 0, rot: 'radial', aspect: [1.2, 1.8], size: [0.022 * s, 0.045 * s],
    depthOffset: (p) => zFront + 0.02 * s + p.r[3] * 0.1 * s,
    sizeOver: ramp(0.7, 1, ease.outCubic), alphaOver: fade(0.22, 0.3),
    color: ['core', 'accent'], glow: 0.95,
    close: { size: CLOSE_SIZE },
  });

  // ---- The inner light also lights the floor around it.
  fx.light({
    name: 'heart', pos: [0, cy, zGlow + 0.02 * s], color: 'core',
    intensity: (u) => (0.55 + 0.45 * breath(u)) * k, radius: 1.9 * s,
    close: { alpha: CLOSE_ALPHA },
  });

  // ---- Closing ripple: when the game stops the glow, the heart dims to a point.
  fx.shape(ring, {
    name: 'heart', when: 'stop', dur: 0.45, pos: [0, cy, zGlow + 0.03 * s], facing: 'upright',
    size: halo * 1.9, color: 'accent', color2: 'core', alpha: 1, glow: flat ? 0 : 0.6,
    p: { radius: (u) => 0.92 - 0.78 * ease.inCubic(u), width: (u) => 0.1 * (1 - ease.outCubic(u)) },
  });

  fx.sound('hum', { loop: true, volume: 0.22 });
  fx.sound('sparkle', { volume: 0.13, pitch: 1.24 });
  fx.sound('chime', { when: 'stop', volume: 0.2, pitch: 0.78 });
}

export default defineEffect({
  id: 'light.glass-chip-inner-glow',
  title: 'Persistent glow in a glass chip',
  category: 'light',
  use: 'Place on a glass chip, token or relic while its inner light stays lit, until the charge is spent or the game stops it.',
  find: {
    en: ['persistent glow inside glass chip', 'glowing glass chip', 'inner light in a glass chip', 'glowing glass token', 'trapped glow in glass shard'],
    zh: ['玻璃芯片内持续发光', '玻璃片里的常亮光', '玻璃块内光', '持续内光'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  center: [0, 0.45],
  extent: 1.05,
  extentMax: 2.2,
  kind: 'glow',
  objects: ['chip'],
  needs: ['light'],
  params: {
    size: { default: 1, min: 0.72, max: 1.32, about: 'Overall scale of the glass chip and the glow it holds.' },
    heartHeight: { default: 0.48, min: 0.3, max: 0.68, about: 'Height of the inner light inside the chip as a share of the chip height.' },
    haloRadius: { default: 0.46, min: 0.26, max: 0.64, about: 'Radius of the soft inner halo as a share of the chip height.' },
    coreRadius: { default: 0.17, min: 0.1, max: 0.25, about: 'Radius of the white-hot bead at the heart as a share of the chip height.' },
    pulseRate: { default: 1, min: 1, max: 3, about: 'Whole breaths the inner light takes in each 2-second period.' },
    pulseDepth: { default: 0.12, min: 0, max: 0.28, about: 'How deep the inner light breathes; 0 for a steady glow.' },
    motes: { default: 26, min: 8, max: 60, about: 'Motes that appear inside the glass per second.' },
    drift: { default: 1, min: 0.3, max: 2.2, about: 'How fast the trapped motes wander and rise inside the chip.' },
    glints: { default: 8, min: 0, max: 22, about: 'Twinkles on the glass face per second; 0 for none.' },
    floorSpill: { default: 1, min: 0.45, max: 1.7, about: 'Reach of the light spilled on the floor around the chip foot.' },
  },
  variants: {
    deepEmerald: {
      about: 'A slow, wide emerald glow with few twinkles, for a calm healing relic.',
      colors: ['#59f08a', '#1c6b3b', '#c6ffd8', '#f6fff8'],
      speed: 0.8,
      params: { haloRadius: 0.56, pulseDepth: 0.07, glints: 4, floorSpill: 1.3 },
    },
    emberPulse: {
      about: 'A quick orange-ember chip with dense rising motes and a strong floor spill.',
      colors: ['#ff9333', '#8f2f0c', '#ffd15c', '#fff6dc'],
      speed: 1.25,
      params: { pulseRate: 3, pulseDepth: 0.26, motes: 52, drift: 1.9, coreRadius: 0.21, floorSpill: 1.35 },
    },
    quietPale: {
      about: 'A small steady pale-blue glow with no surface twinkles.',
      colors: ['#93dcff', '#2b5f9e', '#c9f2ff', '#ffffff'],
      speed: 0.9,
      parts: { glints: { off: true } },
      params: { pulseDepth: 0, motes: 14, drift: 0.55, floorSpill: 0.7 },
    },
    violetShard: {
      about: 'A small thick violet chip with a tight halo and bright twinkles.',
      colors: ['#c79bff', '#54269c', '#f0d8ff', '#ffffff'],
      speed: 1.1,
      params: { size: 0.76, heartHeight: 0.58, haloRadius: 0.32, coreRadius: 0.12, floorSpill: 0.55, motes: 18, glints: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
