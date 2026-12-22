import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { flashMote } from '../../shapes/flashing-mote.ts';

type P = 'size' | 'barScale' | 'pulses' | 'flash' | 'drift' | 'motes' | 'spread' | 'pool';

/** Two seconds: closes cleanly at 15 fps (30 drawings) and 12 fps (24 drawings). */
const PERIOD = 2;
const RELEASE = 0.6;
const CENTER: readonly [number, number] = [0, 1.0];

/** Outline of the bar in local units, [right, away]: a short rounded rod with chamfered ends. */
const BAR_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.78, 0.16], [-0.88, 0.10], [-0.94, 0], [-0.88, -0.10], [-0.78, -0.16],
  [0.78, -0.16], [0.88, -0.10], [0.94, 0], [0.88, 0.10], [0.78, 0.16],
];
/** Outline of a collar band on the bar, [right, away]. */
const COLLAR_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.11, 0.20], [0.11, 0.20], [0.11, -0.20], [-0.11, -0.20],
];

/** Closing curve: everything shrinks to nothing by the end of the release, in every theme. */
const tail = keys([0, 1], [0.66, 1], [1, 0]);

function make(fx: Fx<P>, calm: boolean): void {
  const { size, barScale, pulses: pulsesIn, flash, drift, motes, spread, pool } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const sz = size * k;
  const pulses = Math.max(1, Math.round(pulsesIn));
  const soft = fx.look.edge > 0.2;

  // Seeded once per play: the bar's slight turn and the hovering mote's orbit phases.
  const turn = 0.16 + fx.rand.range(-0.22, 0.28);
  const ph = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  const ph3 = fx.rand.range(0, TAU);

  // The bar stands on the right, hovering in the air above the floor; the mote dances near its left tip.
  const barSize = 0.82 * barScale * k;
  const barX = 0.35;
  const barY = 1.0;
  const barHalf = 0.94 * barSize;
  const baseX = barX - barHalf - 0.24 * sz;
  const baseY = barY + 0.26 * sz;
  /** Position of a band on the bar: offset along its turned length. */
  const collarAt = (side: number): Vec3 => [
    barX + side * 0.6 * barHalf * Math.cos(turn),
    side * 0.6 * barHalf * Math.sin(turn),
    barY,
  ];

  // Flash rhythm: one sharp pulse per beat, with a fast rise and a slower settle, zero between beats.
  const rise = 0.13;
  const decay = 0.30;
  const pulse = (u: number): number => {
    const p = u * pulses;
    const f = p - Math.floor(p);
    if (f <= 0.5 - rise || f >= 0.5 + decay) return 0;
    if (f < 0.5) return Math.pow((f - (0.5 - rise)) / rise, 0.62);
    return Math.pow(1 - (f - 0.5) / decay, 1.5);
  };
  const env = (u: number): number => {
    const e = pulse(u);
    return calm ? Math.min(1, e * 0.88) : e;
  };

  // The mote's hovering path: a small closed 3D orbit by the bar, wider in depth so the 0° and 45° views differ.
  const wander = drift * (calm ? 0.34 : 1);
  const hover = (u: number): Vec3 => {
    const a = TAU * u;
    return [
      baseX + 0.13 * wander * Math.cos(a + ph),
      baseY + 0.10 * wander * Math.sin(a + ph2) + 0.04 * wander * Math.sin(2 * a + ph3),
      0.34 * wander * Math.sin(a + ph3),
    ];
  };

  // ---- 1. The bar: an extruded solid rod held upright in space, turned a little so its depth reads at 45°.
  fx.mesh({
    name: 'bar',
    geometry: { kind: 'extrude', outline: BAR_OUTLINE, depth: 0.26, bevel: 0.05 },
    pos: [barX, 0, barY],
    size: barSize,
    rot: turn,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.12,
    fallback: 'none',
    close: { size: tail },
  });
  // Two collar bands wrap the bar near its ends, so the prop reads as a fitted rod and its depth shows at 45°.
  for (const side of [-1, 1]) {
    fx.mesh({
      name: 'bar',
      geometry: { kind: 'extrude', outline: COLLAR_OUTLINE, depth: 0.34, bevel: 0.03 },
      pos: collarAt(side),
      size: barSize,
      rot: turn,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      rim: 0.78,
      emissive: 0.14,
      fallback: 'none',
      close: { size: tail },
    });
  }

  // ---- 2. Floor pool: a soft puddle of light lying on the floor beneath the bar, swelling with each flash.
  const poolR = 0.62 * pool * Math.sqrt(Math.max(0.2, sz)) * k;
  fx.shape(disc, {
    name: 'pool',
    space: 'ground',
    pos: [barX - 0.28 * barScale, 0],
    size: (u) => poolR * (0.86 + 0.16 * env(u)),
    alpha: (u) => 0.34 + 0.44 * env(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.42,
    p: { radius: 0.86, hole: -0.1, bloom: 0.8 },
    close: { size: tail },
  });

  // ---- 3. The mote itself: a small speck of dust glowing at the end of the bar, brightening as it flashes.
  fx.shape(flashMote, {
    name: 'mote',
    pos: hover,
    size: (u) => 0.40 * sz * (0.9 + 0.22 * env(u)),
    alpha: (u) => 0.56 + 0.44 * env(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.85,
    p: {
      core: 0.28,
      ray: (u) => 0.26 + 0.22 * env(u),
      thick: 0.16,
      diag: 0.36,
      halo: (u) => 0.28 + 0.62 * env(u),
    },
    close: { size: tail },
  });

  // ---- 4. The flash: a sharp four-pointed star bursting around the mote on every beat, gone between beats.
  const flashR = 0.74 * sz * (0.55 + 0.45 * flash);
  fx.shape(flashMote, {
    name: 'flash',
    pos: hover,
    size: (u) => flashR * (0.36 + 0.7 * env(u)),
    alpha: (u) => env(u),
    rot: (u) => turn * 0.5 + 0.24 * env(u),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.9,
    p: { core: 0.16, ray: 0.86, thick: 0.135, diag: 0.46, halo: 0.7 },
    close: { size: tail },
  });

  // ---- 5. Drifting dust: faint specks moving through a real 3D cloud around the bar and the mote.
  const cloudW = 1.9 * spread;
  const cloudH = 1.25 * spread;
  const cloudD = 0.95 * spread;
  const cx = barX - 0.15;
  const driftSpeed = calm ? 0.35 : 1;
  fx.field({
    name: 'drift',
    sprite: 'mote',
    rate: motes * 1.05 * fx.intensity,
    life: [0.65, 1],
    from: { shape: 'box', w: cloudW, h: cloudH, at: [cx, 1.0] },
    from3d: { shape: 'box', at: [cx, 1.0, 0], w: cloudW, h: cloudH, d: cloudD },
    dir: 0.18,
    spread: 2.6,
    tilt: 0.24,
    speed: [0.05 * driftSpeed, 0.22 * driftSpeed],
    gravity: 0.12,
    drag: 0.8,
    flow: { strength: calm ? 0.05 : 0.16, scale: 0.55, scroll: 0.8, z: 0.25 },
    size: [0.05 * sz * (soft ? 1.35 : 1), 0.095 * sz * (soft ? 1.35 : 1)],
    sizeOver: keys([0, 0.26], [0.16, 1], [0.8, 0.9], [1, 0.18]),
    alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.86], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.65,
    close: { size: tail },
  });

  // ---- 6. A small light for lit hosts, sitting where the mote hovers and pulsing with each flash.
  fx.light({
    name: 'mote',
    pos: [baseX, baseY],
    color: 'core',
    intensity: (u) => (0.22 + (0.9 + 0.5 * flash) * env(u)) * Math.min(2, k),
    radius: 1.2 * sz,
    close: { alpha: keys([0, 1], [1, 0]) },
  });

  fx.sound('sparkle', { loop: true, volume: 0.2, pitch: 1.25 });
}

export default defineEffect({
  id: 'ambient.flashing-mote-near-bar',
  title: 'Flashing dust mote near a bar',
  category: 'ambient',
  use: 'Place by a bar or rail in a dim room where one dust mote hovers and flashes, to draw the eye to it.',
  find: {
    en: ['flashing dust mote near bar', 'flashing dust mote', 'blinking dust speck by a bar', 'dust mote glinting near a rail', 'pulsing dust mote beside a bar', 'twinkling mote near bar'],
    zh: ['栏杆旁闪光的尘埃', '横杆旁闪烁的微尘', '条棒旁闪亮的灰尘', '闪光尘埃颗粒'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.85,
  extentMax: 3.4,
  center: [...CENTER],
  kind: 'motes',
  objects: ['bar'],
  params: {
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the hovering dust mote and its flash.' },
    barScale: { default: 1, min: 0.72, max: 1.45, about: 'Length and thickness of the bar the mote hovers beside.' },
    pulses: { default: 2, min: 1, max: 3, about: 'Flashes of the mote in each loop: 1 is a slow pulse, 3 a quicker series.' },
    flash: { default: 1, min: 0.45, max: 1.8, about: 'Strength and reach of each flash star.' },
    drift: { default: 1, min: 0.15, max: 1.9, about: 'How far the mote wanders around its spot by the bar in 3D: 0.15 nearly still, 1.9 a wide looping dance.' },
    motes: { default: 18, min: 6, max: 32, about: 'Number of faint dust specks drifting around the bar.' },
    spread: { default: 1, min: 0.5, max: 1.7, about: 'Size of the drifting dust cloud around the bar.' },
    pool: { default: 1, min: 0.4, max: 1.6, about: 'Size and brightness of the light pool on the floor.' },
  },
  variants: {
    ember: {
      about: 'A slow warm amber mote that pulses once beside a dark iron bar.',
      colors: ['#ff9a3c', '#7a2a1c', '#ffe2a6', '#fff7e0'],
      params: { pulses: 1, flash: 1.4, drift: 0.55, motes: 12, pool: 1.15 },
    },
    glitter: {
      about: 'A quick cool triple flash inside a wide cloud of bright drifting specks.',
      colors: ['#7fdcff', '#3562d4', '#d6f6ff', '#ffffff'],
      params: { pulses: 3, flash: 0.85, drift: 1.6, motes: 30, spread: 1.5, size: 0.85 },
    },
    glimmer: {
      about: 'A big green-gold mote with a broad star flash and a strong pool of light on the floor.',
      colors: ['#b6ff6e', '#2e8a4b', '#fff0a4', '#fffbe0'],
      params: { size: 1.35, flash: 1.65, pulses: 1, drift: 1.15, pool: 1.5, motes: 9 },
    },
    quiet: {
      about: 'A tiny quiet mote whose small flash barely disturbs the dim specks around a short bar.',
      colors: ['#d8d2c4', '#6c6558', '#f4e6c8', '#fffaf0'],
      params: { size: 0.72, flash: 0.55, pulses: 1, drift: 0.7, motes: 24, pool: 0.5, barScale: 0.78 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
