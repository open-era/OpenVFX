import { clamp01, defineEffect, ease, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { scorch } from '../../shapes/matter.ts';

type Params = 'count' | 'speed' | 'spread' | 'size' | 'thickness' | 'gate' | 'drag' | 'curl';

const DURATION = 1.5;

/** Cross-section of a weathered stone barrier standing in the wind: x is its thickness along the flow, y its height. */
const BARRIER_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.86, 0], [-0.86, 0.32], [-0.70, 0.40], [-0.70, 1.70], [-0.66, 2.12],
  [-0.16, 2.12], [-0.16, 1.94], [0.16, 1.94], [0.16, 2.12], [0.66, 2.12],
  [0.70, 1.70], [0.70, 0.40], [0.86, 0.32], [0.86, 0],
];

const BARRIER_DEPTH = 1.6;

/**
 * A wind stream blown from x0 to x1 through the barrier at x = 0, funnelled into the wall's middle and curling
 * out past its far face. Returns a spatial path [right, height, depth].
 */
function streamPath(
  x0: number, x1: number, y0: number, z0: number,
  waveAmp: number, phase: number, curl: number, curlSign: number, drift: number,
): (s: number, u: number) => Vec3 {
  const gateS = clamp01((0 - x0) / (x1 - x0));
  const waveFreq = Math.PI * 2.1;
  return (s, u) => {
    const funnel = Math.exp(-(((s - gateS) / 0.17) ** 2));
    const x = lerp(x0, x1, s) + drift * u;
    const wave = Math.sin(s * waveFreq + phase) * waveAmp * curl * (0.4 + 0.6 * s) * (1 - 0.55 * funnel);
    const yBase = y0 + (1.08 - y0) * 0.26 * funnel;
    const tail = clamp01((s - 0.74) / 0.26);
    const eddy = tail * tail * curl;
    const y = yBase + wave + curlSign * Math.sin(tail * Math.PI * 1.35) * 0.24 * eddy;
    const z = z0 * (1 - 0.4 * funnel) + Math.cos(tail * Math.PI * 1.35) * 0.28 * eddy * (z0 >= 0 ? 1 : -1);
    return [x, y, z];
  };
}

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, speed, spread, size, thickness, gate, drag, curl: curlP } = fx.p;
  const curl = curlP * (calm ? 0.3 : 1);
  const k = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Flat themes enlarge small marks by up to `chunk`; even it out so embers stay separate sparks, not one blob.
  const markK = flat ? 1 / Math.pow(fx.look.chunk, 0.8) : 1;
  const emitX = -1.85;

  // ---- 1. Scorch mark on the floor beneath the barrier: the embers' only contact with the ground.
  fx.shape(scorch, {
    name: 'scorch', space: 'ground', pos: [0.45, 0],
    size: [1.35 * gate, 0.95 * gate],
    color: 'core', color2: 'primary', color3: 'secondary',
    dur: DURATION,
    glow: soft ? 0.35 : 0,
    alpha: keys([0, 1], [0.8, 1], [0.97, 0], [1, 0]),
    p: {
      radius: 0.86,
      cracks: 12,
      heat: (u) => 0.8 * (1 - 0.72 * ease.smooth(clamp01(u))),
    },
  });

  // ---- 2. Barrier: a broad stone block across the stream's path, extruded deep along the floor's depth axis.
  const barrierFade = keys([0, 1], [0.88, 1], [0.995, 0], [1, 0]);
  fx.mesh({
    name: 'barrier',
    geometry: { kind: 'extrude', outline: BARRIER_OUTLINE, depth: BARRIER_DEPTH, bevel: 0.03 },
    size: (u) => gate * barrierFade(u),
    pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6,
    emissive: 0.14,
    fallback: 'none',
  });

  // ---- 3. Wind gust: long spatial ribbons that sweep from the ember bank through the wall and eddy out beyond.
  const x0 = -2.25;
  const x1 = 2.15;
  const lanes: readonly { z: number; y: number; sign: number }[] = [
    { z: -0.45, y: 0.86, sign: 1 },
    { z: -0.16, y: 1.26, sign: 1 },
    { z: 0.16, y: 0.94, sign: -1 },
    { z: 0.45, y: 1.34, sign: -1 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    const lane = lanes[i]!;
    const phase = fx.rand.range(0, TAU);
    const amp = fx.rand.range(0.18, 0.32);
    const at = 0.02 + i * 0.018 + fx.rand.range(0, 0.03);
    const dur = 0.7 + fx.rand.range(0, 0.08);
    const w = thickness * fx.rand.range(0.85, 1.15);
    const palette: readonly Role[] = i % 2 === 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'secondary'];
    const drift = calm ? 0.06 : 0.18;
    fx.ribbon({
      name: 'gust', at, dur,
      path: streamPath(x0, x1, lane.y, lane.z, amp, phase, curl, lane.sign, drift),
      head: ramp(0, 1, ease.outCubic),
      tail: keys([0, 0], [0.24, 0], [0.92, 1], [1, 1]),
      width: keys([0, 0], [0.08, w], [0.72, w * 0.88], [0.96, 0], [1, 0]),
      taper: (s) => Math.sin(s * Math.PI) ** 0.65,
      color: palette,
      glow: 0.72,
      segments: 28,
    });
  }

  // ---- 4. Breach: the glowing puncture and shock ring on the barrier's far face where the embers punch through.
  const bx = 0.72 * gate;
  const by = 1.05 * gate;
  const bz = 0.80 * gate + 0.06;
  fx.shape(glow, {
    name: 'breach', pos: [bx, by, bz], facing: 'upright', at: 0.08, dur: 0.95,
    size: (u) => gate * (0.28 + 0.52 * ease.outCubic(clamp01(u / 0.62))),
    color: 'core', color2: 'accent',
    alpha: keys([0, 0], [0.22, 0.16], [0.48, 0.92], [0.72, 0.62], [0.92, 0.16], [1, 0]),
    glow: 0.9,
    p: { radius: 1, power: 2.1 },
  });
  fx.shape(ring, {
    name: 'breach', pos: [bx, by, bz], facing: 'upright', at: 0.1, dur: 0.95,
    size: (u) => gate * (0.38 + 0.46 * ease.outCubic(clamp01(u / 0.7))),
    color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.14, 0.1], [0.48, 0.95], [0.78, 0.5], [0.94, 0], [1, 0]),
    glow: 0.85,
    p: {
      radius: ramp(0.28, 0.78, ease.outCubic),
      width: keys([0, 0.28], [0.3, 0.18], [0.75, 0.07], [0.95, 0], [1, 0]),
      bloom: 0.5,
    },
  });
  fx.light({
    name: 'breach', color: 'accent', pos: [0.55 * gate, 1.05 * gate],
    radius: 3.2 * gate, at: 0.1, dur: 0.9,
    intensity: keys([0, 0], [0.28, 0.15], [0.5, 1.05], [0.74, 0.45], [0.94, 0], [1, 0]),
  });

  // ---- 5. Embers: the main stream, a volumetric spray that trails across the bank, through the wall and out.
  fx.field({
    name: 'embers', sprite: 'spark',
    count: Math.max(1, Math.round(count * k)),
    at: 0.03, emit: 0.32,
    life: [0.75, 0.98],
    from3d: { shape: 'box', at: [emitX, 1.05, 0], w: 1.1, h: 0.6, d: 1.0 },
    dir: 0, spread,
    speed: [speed * 0.5, speed * 1.15],
    drag, gravity: -0.8,
    flow: { strength: 0.28, scale: 0.55, scroll: 1.4, z: 0.38 },
    aspect: [1.15, 1.9],
    rot: 'velocity',
    size: [size * 0.6 * markK, size * 1.35 * markK],
    sizeOver: keys([0, 0.4], [0.1, 1], [0.68, 0.82], [1, 0]),
    alphaOver: keys([0, 0.9], [0.14, 1], [0.7, 0.9], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    material: 'embers',
    glow: 0.75,
  });

  // ---- 6. Cinders: larger burning fragments carried with the spray, fanned in depth with depthOffset.
  fx.sprites({
    name: 'cinders', sprite: 'spark',
    count: Math.max(1, Math.round(count * 0.07 * k)),
    at: 0.04, emit: 0.28,
    life: [0.7, 0.94],
    from: { shape: 'box', w: 1.1, h: 0.6, at: [emitX, 1.05] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.0 + p.u * 0.08,
    dir: 0, spread: spread * 0.85,
    speed: [speed * 0.55, speed * 1.05],
    drag, gravity: 0.5,
    aspect: [1.6, 2.9],
    rot: 'velocity',
    size: [size * 1.3 * markK, size * 2.2 * markK],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.68, 0.84], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    material: 'embers',
    glow: 0.85,
  });

  // ---- 7. Dust: a low spatial cloud torn off the floor and swept after the embers.
  fx.field({
    name: 'dust', sprite: 'puff',
    count: Math.max(1, Math.round(count * 0.055 * k)),
    at: 0.04, emit: 0.28,
    life: [0.45, 0.7],
    from3d: { shape: 'box', at: [-1.8, 0.82, 0], w: 1.2, h: 0.36, d: 1.2 },
    dir: 0, spread: spread * 0.95 + 0.04,
    speed: [speed * 0.45, speed * 0.75],
    drag: Math.max(1.4, drag + 0.35),
    gravity: -0.15,
    flow: { strength: 0.34, scale: 0.6, scroll: 0.9, z: 0.32 },
    size: [0.045 * markK, 0.095 * markK],
    sizeOver: keys([0, 0.5], [0.15, 1], [0.68, 0.86], [1, 0]),
    alphaOver: keys([0, 0.55], [0.35, 0.24], [1, 0]),
    color: ['secondary', 'primary'],
    glow: 0,
  });

  // Sounds: the gust rises, breaks on the stone, and the embers crackle past.
  fx.sound('wind', { at: 0, volume: 0.5, pitch: 0.86 });
  fx.sound('whoosh', { at: 0.22, volume: 0.34, pitch: 1.08 });
  fx.sound('fire', { at: 0.44, volume: 0.2, pitch: 1.12 });
}

export default defineEffect({
  id: 'wind.embers-through-barrier',
  title: 'Embers blasted through a barrier',
  category: 'wind',
  use: 'Place on a standing stone barrier at ground level when a gust drives a sweep of banked embers straight through its wall to the far side.',
  find: {
    en: ['wind blasts embers through barrier', 'gust drives embers through a wall', 'wind-blown sparks cross a barrier', 'ember stream breaks through a stone wall', 'gale carrying embers through a barricade'],
    zh: ['风把余烬吹过屏障', '狂风吹余烬穿墙', '风卷火星穿透屏障', '阵风驱赶余烬越过石墙', '余烬冲过路障'],
  },
  events: ['spell.cast', 'attack.heavy'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  extentMax: 2.85,
  center: [0, 1.05],
  kind: 'spray',
  objects: ['barrier'],
  params: {
    count: { default: 700, min: 250, max: 1800, about: 'Number of embers launched in the gust.' },
    speed: { default: 5.5, min: 4.4, max: 6.2, about: 'How fast the gust drives embers along the flow, in units per second.' },
    spread: { default: 0.21, min: 0.12, max: 0.27, about: 'Width of the ember cone in radians; a wider fan punches a broader breach.' },
    size: { default: 0.045, min: 0.03, max: 0.07, about: 'Half-size of a single ember in units.' },
    thickness: { default: 0.22, min: 0.12, max: 0.34, about: 'Width of each wind stream ribbon in units.' },
    gate: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the stone barrier and the breach on it.' },
    drag: { default: 1.4, min: 1.15, max: 1.75, about: 'How quickly the wind dies and the embers slow past the barrier.' },
    curl: { default: 0.75, min: 0, max: 1.4, about: 'How much the wind streams wave and curl, 0 for straight streams.' },
  },
  variants: {
    gale: {
      about: 'A heavy gale drives a denser, faster ember stream across a taller barrier in thicker curling streams.',
      params: { count: 1500, speed: 6, spread: 0.25, thickness: 0.3, gate: 1.2, drag: 1.3, curl: 1.2, size: 0.058 },
    },
    sparkShower: {
      about: 'A brisk narrow gust fans a fine shower of tiny fast embers through a smaller stone barrier.',
      params: { count: 1700, speed: 5, spread: 0.14, size: 0.033, thickness: 0.13, gate: 0.84, drag: 1.65, curl: 0.25 },
    },
    coldBreath: {
      about: 'A pale blue-white breath of wind pushes thin cool embers through a low frosted barrier.',
      colors: ['#d6f1ff', '#4f8dff', '#fff2c4'],
      params: { count: 1100, speed: 5.1, spread: 0.2, thickness: 0.24, gate: 0.9, drag: 1.5, curl: 1.32, size: 0.045 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
