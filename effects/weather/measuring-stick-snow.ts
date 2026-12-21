import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const DURATION = 2.4;
/** Height of the bank lathe profile relative to its size. */
const BANK_H = 0.62;
/** Bank size at the start, before the stick pushes snow up. */
const BANK_START = 0.86;

type Controls = 'length' | 'drift' | 'sinkTime' | 'lean' | 'ripples' | 'puffs' | 'flakes' | 'clods';

/** Slender marked stick cut from a flat outline: pointed foot, tick notches, rounded head. */
function stickSolid(hw: number) {
  const outline: [number, number][] = [[0, 0], [hw, 0.05]];
  const ticks = [0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88];
  for (let i = 0; i < ticks.length; i += 1) {
    const y = ticks[i]!;
    const major = i === 2 || i === 5;
    const half = major ? 0.018 : 0.013;
    const depth = hw * (major ? 0.86 : 0.55);
    outline.push([hw, y - half], [hw - depth, y], [hw, y + half]);
  }
  outline.push(
    [hw, 0.945], [hw * 0.82, 0.982], [hw * 0.35, 1], [-hw * 0.35, 1], [-hw * 0.82, 0.982], [-hw, 0.945],
    [-hw, 0.05],
  );
  return { kind: 'extrude' as const, outline, depth: hw * 0.8, bevel: hw * 0.1 };
}

const BANK_PROFILE: readonly [number, number][] = [[1, 0], [0.98, 0.08], [0.88, 0.2], [0.7, 0.36], [0.44, 0.52], [0.2, 0.6], [0, BANK_H]];
const BANK_SOLID = { kind: 'lathe' as const, profile: BANK_PROFILE, segments: 20 };

function layStick(fx: Fx<Controls>, calm: boolean): void {
  const { length, drift, sinkTime, lean, ripples, puffs, flakes, clods } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = drift * k;
  const L = length * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmMotion = calm ? 0.55 : 1;
  const sideTilt = fx.rand.range(0.5, 0.6);
  const backTilt = fx.rand.range(0.5, 0.6);

  const baseZ = BANK_H * R * BANK_START * 0.9;
  const snowY = BANK_H * R * BANK_START * 0.95;
  const uHide = clamp01(sinkTime / DURATION);
  const bankFadeStart = Math.max(0.72, uHide + 0.12);
  const bankFadeEnd = 0.95;

  const bankCurve = (u: number): number =>
    keys([0, BANK_START], [uHide * 0.45, 0.94], [uHide, 1.02], [0.82, 1.03], [1, 1.03])(u);
  const sideCurve = (u: number): number =>
    keys([0, 0.52], [uHide * 0.5, 0.88], [uHide, 1.02], [0.85, 1.05], [1, 1.05])(u);
  const bankFade = keys([0, 0], [bankFadeStart, 0], [bankFadeEnd, 1], [1, 1]);

  // Ripples spreading over the snow around the base while the stick pushes in.
  const rippleReach = ripples * k * (calm ? 0.88 : 1);
  const addRipple = (start: number, scale: number, col: Role, col2: Role): void => {
    fx.shape(ring, {
      name: 'ripples', at: start, dur: 1.5, space: 'ground', size: rippleReach * scale,
      color: col, color2: col2, glow: soft ? 0.5 : 0,
      alpha: keys([0, 1], [0.78, 1], [1, 0]),
      p: { radius: ramp(0.14, 0.92, ease.outCubic), width: ramp(0.22, 0.012, ease.out), bloom: 1 },
    });
  };
  addRipple(0.06, 1, 'core', 'primary');
  addRipple(0.34, 0.86, 'primary', 'accent');

  // Powder puffs kicked up in 3D around the entry point, in two upward fans that fan out in depth over life.
  const puffCount = Math.max(1, Math.round(puffs * fx.intensity * 0.5));
  const puffEmit = Math.min(1.15, sinkTime * 0.8);
  for (const side of [1, -1] as const) {
    fx.sprites({
      name: 'powder', sprite: 'puff', at: 0.1, emit: puffEmit,
      count: puffCount, life: [0.5, 0.9],
      from: { shape: 'point', at: [0, snowY] },
      dir: side > 0 ? 0.78 : Math.PI - 0.78, spread: 1.3,
      speed: [0.45 * k * calmMotion, 1.15 * k * calmMotion], drag: 2.2, gravity: 1.5,
      size: [0.085 * k, 0.175 * k],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.62, 0.85], [1, 0.05]),
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'secondary', 'primary'], glow: soft ? 0.3 : 0,
      depthOffset: (p) => (p.r[3] - 0.5) * R * 1.0 * (0.25 + 0.75 * p.u),
    });
  }

  // Loose snow grains flung up in two 3D fans from the bank surface: spatial birth, fall and settle.
  const grainCount = Math.max(1, Math.round(flakes * fx.intensity * 0.5));
  const grainEmit = Math.min(1.05, sinkTime * 0.72);
  for (const side of [1, -1] as const) {
    fx.field({
      name: 'grains', sprite: 'mote', at: 0.07, emit: grainEmit,
      count: grainCount, life: [0.42, 0.78],
      from3d: { shape: 'sphere', at: [0, snowY, 0], r: R * 0.16 },
      dir: side > 0 ? 0.78 : Math.PI - 0.78, spread: 1.1,
      speed: [0.9 * k * calmMotion, 2.1 * k * calmMotion], gravity: 3.4, drag: 1.3,
      size: [0.026 * k, 0.055 * k],
      sizeOver: keys([0, 0.5], [0.16, 1], [0.7, 0.9], [1, 0.05]),
      alphaOver: keys([0, 0], [0.07, 1], [0.62, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.55, spin: [-5, 5],
    });
  }

  // The marked measuring stick: a real solid extruded from its ticked outline. Anchored at the snow
  // surface, it sinks into the bank as its length shrinks, so the rod drives down into the drift without
  // ever leaving the bank or dropping through the ground.
  fx.mesh({
    name: 'stick', at: 0, dur: DURATION, geometry: stickSolid(0.075),
    size: (u: number) => L * keys([0, 1], [uHide, 0], [1, 0])(u),
    pos: [0, 0, baseZ], spin: 0, variation: 0, rot: 0,
    tilt: (u: number) => lean * (1 - 0.75 * ease.smooth(clamp01(u / Math.max(0.25, uHide)))),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: flat ? 0.12 : 0.22,
    fallback: 'none',
  });

  // Main snowbank: a lathe-turned drift that swells as the rod pushes in, then scatters away.
  fx.mesh({
    name: 'snowbank', at: 0, dur: DURATION, geometry: BANK_SOLID,
    size: (u: number) => R * bankCurve(u), pos: [0, 0, 0],
    erode: bankFade,
    color: 'core', color2: 'secondary', color3: 'accent', rim: 0.7, emissive: flat ? 0.12 : 0.2,
    fallback: 'none',
  });

  // Two lower shoulders of the drift flanking the main bank, so it reads as a broad snowbank
  // instead of a perfect dome; they share the snowbank part and its dust-away ending.
  fx.mesh({
    name: 'snowbank', at: 0, dur: DURATION, geometry: BANK_SOLID,
    size: (u: number) => R * 0.48 * sideCurve(u), pos: [R * sideTilt, 0, 0],
    erode: bankFade,
    color: 'accent', color2: 'core', color3: 'core', rim: 0.65, emissive: flat ? 0.1 : 0.18,
    fallback: 'none',
  });
  fx.mesh({
    name: 'snowbank', at: 0, dur: DURATION, geometry: BANK_SOLID,
    size: (u: number) => R * 0.56 * sideCurve(u), pos: [-R * backTilt, 0, 0],
    erode: bankFade,
    color: 'secondary', color2: 'core', color3: 'core', rim: 0.65, emissive: flat ? 0.1 : 0.18,
    fallback: 'none',
  });

  // Solid snow clods thrown up out of the bank, tumbling and dropping back.
  const clodCount = Math.max(1, Math.round(clods * fx.intensity));
  fx.mesh({
    name: 'clods', at: 0.1, dur: 1.0, geometry: 'chunks', count: clodCount,
    pos: [0, 0, snowY], radius: R * 0.16,
    size: (u: number) => 0.06 * k * keys([0, 0.5], [0.1, 1], [0.75, 0.9], [1, 0])(u),
    speed: 0.75 * k * calmMotion, lift: 2.45 * k * calmMotion, gravity: 5.2, drag: 0.7,
    spin: 7, variation: 0.35,
    color: 'core', color2: 'secondary', color3: 'primary', rim: 0.65, emissive: flat ? 0.12 : 0.22,
    fallback: 'none',
  });

  fx.sound('whoosh', { volume: 0.34, pitch: 0.86 });
  fx.sound('hiss', { at: 0.22, volume: 0.24, pitch: 0.9 });
}

export default defineEffect({
  id: 'weather.measuring-stick-snow',
  title: 'Measuring stick sliding into snow',
  category: 'weather',
  use: 'Place the origin on a snowbank where a marked measuring stick or depth gauge slides down into the snow.',
  find: {
    en: ['measuring stick sliding into snow', 'marked ruler pushed into a snowbank', 'snow depth gauge sinking', 'snow stake planted in drift', 'snow measuring rod'],
    zh: ['测量尺滑入雪中', '刻度尺插入雪堆', '雪深测量杆下沉', '量雪尺埋入雪里'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2,
  center: [0, 0.78],
  kind: 'grains',
  objects: ['stick'],
  elemental: true,
  params: {
    length: { default: 1.35, min: 0.95, max: 1.9, about: 'Height of the marked measuring stick.' },
    drift: { default: 0.78, min: 0.55, max: 1.05, about: 'Radius of the snowbank the stick slides into.' },
    sinkTime: { default: 1.55, min: 0.95, max: 1.75, about: 'Seconds the stick takes to slide down into the snow.' },
    lean: { default: 0.05, min: 0, max: 0.16, about: 'How far the stick leans before straightening in the snow; 0 leaves it upright.' },
    ripples: { default: 0.95, min: 0.5, max: 1.2, about: 'Reach of the snow ripples spreading out from the stick.' },
    puffs: { default: 18, min: 6, max: 30, about: 'Number of powder puffs kicked up around the stick.' },
    flakes: { default: 40, min: 14, max: 80, about: 'Number of loose snow grains flung up.' },
    clods: { default: 6, min: 2, max: 12, about: 'Number of snow clods thrown up out of the bank.' },
  },
  variants: {
    deepDrift: {
      about: 'A tall stick sinks slowly into a broad blue-white drift with many flying flakes.',
      colors: ['#eef8ff', '#7aa2c8', '#bfe4ff', '#ffffff'], speed: 0.85,
      params: { drift: 1, length: 1.75, sinkTime: 1.68, flakes: 58, clods: 9 },
    },
    quickJab: {
      about: 'A short stick drops quickly into a small bank with a sharp burst of powder.',
      speed: 1.1,
      params: { length: 1, sinkTime: 0.95, lean: 0.14, puffs: 26, flakes: 70, clods: 11, drift: 0.62, ripples: 0.7 },
    },
    powderCloud: {
      about: 'A thick cloud of powder and grains with few clods, in warm cream tones.',
      colors: ['#fff6e4', '#c29b6a', '#ffe2a8', '#ffffff'],
      params: { puffs: 30, flakes: 80, clods: 2, drift: 0.66, length: 1.3, ripples: 0.8 },
    },
    giantGauge: {
      about: 'A long thick rod with wide ripples sinks slowly into a big snowbank.',
      params: { length: 1.9, drift: 0.95, sinkTime: 1.72, ripples: 1.2, lean: 0.02, puffs: 22, flakes: 50, clods: 10 },
    },
  },
  build(fx) {
    layStick(fx, false);
  },
  reduced(fx) {
    layStick(fx, true);
  },
});
