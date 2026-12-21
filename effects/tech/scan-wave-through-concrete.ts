import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { bentWave, concreteSlab, echoReturns, echoRing } from '../../shapes/scan-bends.ts';

type Param = 'radius' | 'speed' | 'refraction' | 'slabLength' | 'slabWidth' | 'thickness' | 'echoes' | 'chips' | 'dust';

const DURATION = 2.6;
/** Shared quad half-size of the ground shapes; larger than the largest reach so soft halos never clip. */
const FRAME = 4.4;

/** Wave path length from the probe to a point on the ground: slower (multiplied by n) inside the slab band. */
function arrival(px: number, py: number, x0: number, x1: number, hh: number, n: number): number {
  const r = Math.hypot(px, py);
  if (px <= x0 || r <= 0) return r;
  const xr = Math.min(px, x1);
  const lenIn = ((xr - x0) * r) / px;
  const yAt = (Math.abs(py) * xr) / px;
  return yAt <= hh ? r + (n - 1) * lenIn : r;
}

/** Time at which the eased front (radius, out-eased over `travel`) reaches path distance d. */
function waveTime(d: number, radius: number, travel: number): number {
  const x = clamp01(d / radius);
  return (1 - Math.sqrt(1 - x)) * travel;
}

function buildScan(fx: Fx<Param>, calm: boolean): void {
  const { radius, speed, refraction, slabLength, slabWidth, thickness, echoes, chips, dust } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const quad = FRAME * k;
  const n = refraction;
  const x0 = 0.16 * radius;
  const L = slabLength;
  const x1 = x0 + L;
  const H = 0.5 * slabWidth;
  const travel = 1.2 / speed;
  const waveDur = travel * 1.33;
  const waveR = (u: number): number => k * radius * ease.out(clamp01((u * waveDur) / travel));
  const waveGain = keys([0, 0], [0.03 / waveDur, 1], [(travel * 0.94) / waveDur, 1], [(travel * 1.32) / waveDur, 0], [1, 0]);
  const joint = fx.rand.next();

  const erodeStart = Math.max(1.68, travel * 1.12);
  const erodeEnd = Math.min(DURATION - 0.18, erodeStart + 0.46);
  const slabShow = keys([0, 0], [0.13 / erodeEnd, 1], [1, 1]);
  const slabErode = keys([0, 0], [erodeStart / erodeEnd, 0], [1, 1]);

  // ---- 1. The concrete slab: grain, joints and ledges, lit by the crossing front and dissolved at the end.
  fx.shape(concreteSlab, {
    name: 'slab', space: 'ground', dur: erodeEnd, size: quad,
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.1,
    p: {
      x0: x0 * k, x1: x1 * k, hh: H * k, n,
      waveR, band: 0.5 * k, show: slabShow, erode: slabErode, joint, gain: 1,
    },
  });

  // ---- 2. Cracks along the slab that open and glow as the front passes, then dissolve.
  const centreX = x0 + L * 0.52;
  const crackT = Math.max(0.05, waveTime(arrival(centreX, 0, x0, x1, H, n), radius, travel));
  const crackDur = Math.max(0.4, erodeStart - crackT);
  fx.mesh({
    name: 'cracks', at: crackT, dur: crackDur, geometry: 'cracks',
    count: 3, pos: [centreX * k, 0, 0.02 * k], radius: L * 0.18 * k, rot: fx.rand.angle(),
    size: (u) => k * Math.min(L, 2 * H) * 0.3 * keys([0, 0], [0.16, 1], [0.8, 1], [1, 0.2])(u),
    erode: (u) => keys([0, 0], [0.55, 0], [1, 1])(u),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 1, emissive: 0.45,
    fallback: 'none',
  });

  // ---- 3. The refracting scan front, outside the slab and bent through it.
  fx.shape(bentWave, {
    name: 'wave', space: 'ground', dur: waveDur, size: quad,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.95,
    p: {
      x0: x0 * k, x1: x1 * k, hh: H * k, n,
      radius: waveR, width: thickness * k, trail: 0.5 * k, gain: waveGain,
    },
  });

  // ---- 4. Debris: chunks kicked off the slab faces, and small falling specks along the near edge.
  const nearT = Math.max(0.04, waveTime(arrival(x0 + 0.03, 0, x0, x1, H, n), radius, travel));
  const farT = Math.max(0.05, waveTime(arrival(x1 - 0.04, 0.12 * H, x0, x1, H, n), radius, travel));
  const chipCount = Math.max(2, Math.round(chips * fx.intensity * (calm ? 0.45 : 1)));
  const nearCount = Math.max(1, Math.round(chipCount * 0.55));
  const farCount = Math.max(1, chipCount - nearCount);
  const nearDur = Math.max(0.4, Math.min(0.85, 2.5 - nearT));
  const farDur = Math.max(0.4, Math.min(0.95, 2.5 - farT));
  fx.mesh({
    name: 'debris', at: nearT, dur: nearDur, geometry: 'chunks', count: nearCount,
    pos: [(x0 + 0.03) * k, 0, 0.02 * k], radius: 0.02 * k,
    size: (u) => k * 0.135 * keys([0, 0.7], [0.2, 1], [0.75, 0.95], [1, 0.4])(u),
    variation: 0.8, speed: 1.3 * k, lift: 2.5 * k, gravity: 8.5, spin: 7.5, drag: 0.9,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.32,
    erode: (u) => keys([0, 0], [0.62, 0], [1, 1])(u),
    fallback: 'none',
  });
  fx.mesh({
    name: 'debris', at: farT, dur: farDur, geometry: 'chunks', count: farCount,
    pos: [(x1 - 0.05) * k, 0.1 * H * k, 0.02 * k], radius: 0.03 * k,
    size: (u) => k * 0.16 * keys([0, 0.7], [0.2, 1], [0.75, 0.95], [1, 0.4])(u),
    variation: 0.8, speed: 1.55 * k, lift: 2.9 * k, gravity: 8.8, spin: 7, drag: 0.85,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.32,
    erode: (u) => keys([0, 0], [0.62, 0], [1, 1])(u),
    fallback: 'none',
  });
  const speckCount = Math.max(3, Math.round((8 + chips * 1.4) * fx.intensity * (calm ? 0.5 : 1)));
  for (const [at, sx] of [[nearT, x0 + 0.06], [farT, x1 - 0.06]] as const) {
    fx.sprites({
      name: 'debris', space: 'ground', sprite: 'spark', at, emit: 0.06, count: Math.max(2, Math.round(speckCount / 2)),
      from: { shape: 'box', w: 0.18 * k, h: 0.09 * k, at: [sx * k, 0] },
      speed: [0.55 * k, 2.4 * k], gravity: 3.2, drag: 1.4,
      life: [0.3, 0.52], size: [0.042 * k, 0.075 * k], aspect: [1.6, 3], rot: 'velocity',
      color: ['core', 'accent', 'secondary'], alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.75], [1, 0]), glow: 0.5,
    });
  }

  // ---- 5. Dust: a low sheet lifting off the slab in depth as the front crosses it.
  const dustAt = 0.08;
  const dustEmit = travel * 0.88;
  const dustLifeMax = Math.min(0.95, Math.max(0.35, DURATION - dustAt - dustEmit - 0.14));
  fx.field({
    name: 'dust', space: 'ground', sprite: 'mote', at: dustAt, emit: dustEmit,
    count: Math.max(6, Math.round(dust * fx.intensity * (calm ? 0.5 : 1))),
    life: [dustLifeMax * 0.5, dustLifeMax],
    from3d: { shape: 'box', w: (L + 0.25) * k, h: 2 * H * 0.85 * k, d: 0.06 * k, at: [(x0 + L * 0.5) * k, 0, 0.04 * k] },
    speed: [0.12 * k, 0.8 * k], drag: 2.4,
    gravity: 0.25, gravityZ: 0.4, dragZ: 1.5,
    flow: { strength: 0.15 * k, scale: 0.6, scroll: 0.8, z: 0.1 },
    size: [0.035 * k, 0.085 * k], sizeOver: keys([0, 0.55], [0.2, 1], [0.72, 0.72], [1, 0.05]),
    color: ['primary', 'accent', 'secondary'],
    alphaOver: keys([0, 0], [0.14, 0.8], [0.62, 0.55], [0.9, 0], [1, 0]), glow: 0.4,
  });

  // ---- 6. Echo rings rebounding off the slab joints and far ledge, timed to when the front reaches each spot.
  const echoCount = Math.max(1, Math.round(echoes));
  fx.shape(echoReturns, {
    name: 'echoes', space: 'ground', dur: Math.min(2.5, DURATION - 0.1), size: quad,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.95,
    p: {
      x0: x0 * k, x1: x1 * k, hh: H * k, n, radius: radius * k, travel, dur: DURATION, joint,
      count: echoCount, size: 0.42 * k, width: 0.25, gain: 1,
    },
  });

  // ---- 7. The probe ping at the scan origin, where the pulse is emitted.
  fx.shape(echoRing, {
    name: 'pulse', space: 'ground', dur: 0.5, size: 0.95 * k,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
    p: {
      radius: keys([0, 0.08], [0.3, 0.52], [0.85, 0.82], [1, 0.86]),
      width: keys([0, 0.34], [0.3, 0.24], [0.8, 0.1], [1, 0.04]),
      gain: keys([0, 0], [0.07, 1], [0.55, 0.8], [0.92, 0], [1, 0]),
    },
  });
  fx.shape(disc, {
    name: 'pulse', space: 'ground', dur: 0.46,
    size: (u) => 0.36 * k * keys([0, 0.15], [0.12, 1], [0.55, 0.75], [1, 0])(u),
    color: 'core', color2: 'primary', glow: 0.85,
    p: { radius: 0.62, hole: -0.1, bloom: 1 },
  });
  fx.light({ name: 'pulse', color: 'core', at: nearT, dur: 1.1, pos: [centreX * k, 0], radius: 1.6 * k, intensity: keys([0, 0], [0.12, 0.9], [0.5, 0.45], [1, 0]) });

  fx.sound('sweep', { volume: 0.5, pitch: 1.05 });
  fx.sound('tick', { at: Math.min(nearT, 0.12), volume: 0.35, pitch: 0.8 });
  fx.sound('pop', { at: farT, volume: 0.3, pitch: 0.7 });
}

export default defineEffect({
  id: 'tech.scan-wave-through-concrete',
  category: 'tech',
  title: 'Scan wave through concrete',
  use: 'Play on a concrete floor when a ground scan pulse sweeps out from a probe and bends through a slab, its echo rings lighting the ledges.',
  find: {
    en: [
      'scan wave bends through concrete',
      'ground penetrating scan pulse',
      'ultrasonic concrete scan',
      'scan ring refracting through a slab',
      'echo rings light up concrete ledges',
    ],
    zh: ['扫描波穿过混凝土', '穿透混凝土的扫描脉冲', '混凝土超声波扫描', '波纹在混凝土中弯折', '回波点亮混凝土台阶'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 3.45,
  extentMax: 4.4,
  kind: 'rings',
  objects: ['slab'],
  params: {
    radius: { default: 2.9, min: 2.3, max: 3.8, about: 'Maximum reach of the scan front in units.' },
    speed: { default: 1, min: 0.72, max: 1.4, about: 'How fast the front sweeps across the floor; higher finishes sooner.' },
    refraction: { default: 1.6, min: 1.12, max: 2.15, about: 'How much slower the front travels inside the concrete, bending the ring at the slab edges.' },
    slabLength: { default: 1.35, min: 0.95, max: 1.9, about: 'Length of the concrete slab from its near face to the far ledge, in units.' },
    slabWidth: { default: 2.3, min: 1.5, max: 3, about: 'Width of the concrete slab across the scan path, in units.' },
    thickness: { default: 0.09, min: 0.05, max: 0.16, about: 'Width of the bright scan front line.' },
    echoes: { default: 4, min: 1, max: 7, about: 'Number of echo rings rebounding off the slab ledges.' },
    chips: { default: 12, min: 4, max: 24, about: 'Concrete chunks kicked off the slab faces.' },
    dust: { default: 60, min: 20, max: 140, about: 'Concrete dust motes lifting off the slab.' },
  },
  variants: {
    deepCore: {
      about: 'A slow, heavily refracted scan that lurches through a thick slab with many echoes.',
      colors: ['#44f0d4', '#1d6f8c', '#ffb347', '#eafffa'],
      speed: 0.82,
      params: { refraction: 2, slabLength: 1.75, slabWidth: 2.8, thickness: 0.11, echoes: 6, radius: 3.3 },
    },
    quickProbe: {
      about: 'A fast, tight sweep over a small panel with few echoes and light debris.',
      colors: ['#ffd166', '#a35b13', '#58d7ff', '#fff8e6'],
      speed: 1.3,
      params: { refraction: 1.25, slabLength: 1, slabWidth: 1.7, thickness: 0.06, echoes: 2, chips: 6, dust: 24 },
    },
    heavyDust: {
      about: 'A broad slab throw with heavy chips and a thick cloud of concrete dust.',
      colors: ['#ff8f5a', '#5a2e20', '#ffe9a8', '#fff6e8'],
      speed: 0.95,
      params: { slabLength: 1.7, slabWidth: 2.9, thickness: 0.13, echoes: 5, chips: 23, dust: 130, refraction: 1.72, radius: 3.2 },
    },
  },
  build(fx) {
    buildScan(fx, false);
  },
  reduced(fx) {
    buildScan(fx, true);
  },
});
