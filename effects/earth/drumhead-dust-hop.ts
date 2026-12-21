import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { vibratingDrumhead } from '../../shapes/vibrating-drumhead.ts';

type Param = 'radius' | 'hop' | 'count' | 'grain' | 'pulses' | 'spread' | 'haze' | 'ripple';

const DURATION = 1.62;
const SWELL = 0.78;
const GRAVITY = 13;

function hopDust(fx: Fx<Param>, calm: boolean): void {
  const { radius, hop, count, grain, pulses, spread, haze, ripple } = fx.p as Record<Param, number>;
  const n = fx.intensity;
  const R = radius * Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const slow = calm ? 0.55 : 1;
  const lift = hop * slow;
  const cone = spread * (calm ? 0.82 : 1);
  const beats = Math.max(1, Math.round(pulses));
  const times: number[] = [];
  for (let k = 0; k < beats; k += 1) {
    times.push(0.02 + (beats > 1 ? (k * SWELL) / (beats - 1) : 0) + fx.rand.range(0, 0.01));
  }
  const phaseOff = fx.rand.range(0, TAU);
  const turn = fx.rand.range(-0.32, 0.32);
  const omega = TAU * (2.2 + 0.9 * beats) * (calm ? 0.55 : 1);

  // The skin rings on every thump: the ripples keep travelling while each hit fades.
  const vib = (u: number): number => {
    const t = u * DURATION;
    let amp = 0;
    for (const b of times) if (t >= b) amp = Math.max(amp, Math.exp(-(t - b) * (calm ? 2.2 : 3.0)));
    return amp;
  };
  const front = (u: number): number => {
    const t = u * DURATION;
    let last = 0;
    for (const b of times) if (t >= b) last = b;
    return 0.05 + 0.84 * Math.min(1, Math.max(0, t - last) * (calm ? 1.0 : 1.45));
  };

  // 1. The drumhead itself: a taut circular membrane lying flat on the ground.
  fx.shape(vibratingDrumhead, {
    name: 'drumhead', space: 'ground', dur: DURATION, size: R, rot: turn,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.72, 1], [0.9, 0], [1, 0]),
    glow: soft ? 0.04 : 0,
    p: {
      rings: Math.max(1, ripple), phase: u => phaseOff + omega * u * DURATION, pulse: vib, front,
      ridge: 0.034 + 0.01 * cone,
    },
  });

  const grainSize = grain * (calm ? 0.86 : 1);
  for (let k = 0; k < beats; k += 1) {
    const at = times[k]!;
    // 2. Main hop: grains kicked off the skin, arcing up under gravity.
    fx.field({
      name: 'dust', sprite: 'mote', at, emit: 0.045,
      count: Math.max(1, Math.round(count * n)),
      life: [0.3, 0.52],
      from3d: { shape: 'box', w: 1.6 * R, h: 0.18 * R, d: 1.6 * R, at: [0, 0.09 * R, 0] },
      dir: Math.PI / 2, spread: cone,
      speed: [lift * 0.38, lift],
      gravity: GRAVITY, drag: 0.42,
      tilt: 0.05, gravityZ: -1.6, dragZ: 0.9,
      size: [grainSize * 0.6, grainSize * 1.1],
      aspect: [0.8, 1.5], rot: [0, TAU], spin: [-5, 5],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.7, 0.86], [0.9, 0.45], [1, 0]),
      alphaOver: keys([0, 0.9], [0.05, 1], [0.64, 1], [0.94, 0]),
      color: ['core', 'accent', 'primary', 'accent'],
      glow: 0.3,
    });
    // 3. Rebound: grains that fall back on the ringing skin bounce a second, lower time.
    fx.field({
      name: 'dust', sprite: 'mote', at: at + (calm ? 0.3 : 0.26), emit: 0.03,
      count: Math.max(1, Math.round(count * n * 0.34)),
      life: [0.22, 0.36],
      from3d: { shape: 'box', w: 1.6 * R, h: 0.18 * R, d: 1.6 * R, at: [0, 0.1 * R, 0] },
      dir: Math.PI / 2, spread: cone * 0.95,
      speed: [lift * 0.22, lift * 0.44],
      gravity: GRAVITY, drag: 0.42,
      tilt: 0.05, gravityZ: -1.6, dragZ: 0.9,
      size: [grainSize * 0.5, grainSize * 0.88],
      aspect: [0.8, 1.5], rot: [0, TAU], spin: [-4, 4],
      sizeOver: keys([0, 0.55], [0.14, 1], [0.72, 0.8], [0.92, 0.4], [1, 0]),
      alphaOver: keys([0, 0.9], [0.06, 1], [0.62, 1], [0.94, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.28,
    });
    // 4. Dust haze lifted by the moving skin.
    const spreadSize = (0.7 + 0.5 * haze) * R;
    fx.sprites({
      name: 'haze', sprite: 'puff', at: at + 0.015, emit: 0.06,
      count: Math.max(1, Math.round((calm ? 1.4 : 2) * haze * n)),
      life: [0.4, 0.68],
      from: { shape: 'disc', r: 0.68 * R },
      flight: { from3d: { shape: 'sphere', at: [0, 0.36 * R, 0], r: 0.36 * R }, tilt: 0.4, dragZ: 1.8 },
      dir: Math.PI / 2, spread: cone * 1.15,
      speed: [0.22 * slow, 0.66 * slow],
      gravity: -0.5, drag: 2.4,
      size: [spreadSize * 0.07, spreadSize * 0.15],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.7, 1.05], [1, 0]),
      alphaOver: keys([0, 0], [0.18, 1], [0.55, 0.75], [1, 0]),
      color: ['secondary', 'primary'],
      glow: 0,
    });
  }

  // 5. Specks catching the light at the top of the hops.
  fx.field({
    name: 'glints', sprite: 'mote', at: 0.02, emit: SWELL,
    count: Math.max(1, Math.round((calm ? 18 : 34) * n)),
    life: [0.2, 0.38],
    from3d: { shape: 'box', w: 1.5 * R, h: 0.18 * R, d: 1.5 * R, at: [0, 0.1 * R, 0] },
    dir: Math.PI / 2, spread: cone * 0.9,
    speed: [lift * 0.7, lift * 1.22],
    gravity: GRAVITY, drag: 0.4,
    tilt: 0.05, gravityZ: -1.4, dragZ: 1,
    size: [grainSize * 0.45, grainSize * 0.85],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.6, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 1], [1, 0]),
    color: ['core', 'accent', 'core'],
    glow: 0.95,
  });

  times.forEach((t, k) => fx.sound('hit', { at: t, volume: 0.2 - 0.02 * k, pitch: 0.66 + 0.05 * k }));
  fx.sound('hiss', { at: 0.03, volume: 0.12, pitch: 1.28 });
  fx.feel({ shake: 0.06 });
}

export default defineEffect({
  id: 'earth.drumhead-dust-hop',
  title: 'Dust hopping off a drumhead',
  category: 'earth',
  use: 'Play at the centre of a resonating drumhead on a percussion cue to throw its loose dust up in little hops with every thump.',
  find: {
    en: ['dust bouncing off vibrating drumhead', 'dust hopping on a drumhead', 'grains rattling off a drum skin', 'sand leaping on a vibrating membrane', 'drumhead fallout bounce'],
    zh: ['鼓面上的灰尘弹跳', '振动鼓皮扬起尘粒', '鼓面震动灰尘跳起', '鼓皮上弹起的沙粒'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.5,
  kind: 'spray',
  objects: ['drumhead'],
  params: {
    radius: { default: 0.98, min: 0.78, max: 1.35, about: 'Radius of the drumhead in units.' },
    hop: { default: 5.5, min: 3.6, max: 7.4, about: 'Upward launch speed of the grains in units per second.' },
    count: { default: 78, min: 40, max: 150, about: 'Number of grains thrown up by each thump.' },
    grain: { default: 0.095, min: 0.06, max: 0.13, about: 'Size of each dust grain.' },
    pulses: { default: 4, min: 2, max: 6, about: 'Number of thumps the skin rings through.' },
    spread: { default: 1.12, min: 0.55, max: 1.35, about: 'Width of the upward launch cone in radians.' },
    haze: { default: 0.75, min: 0.2, max: 1, about: 'Strength of the soft dust haze lifted by the skin.' },
    ripple: { default: 2, min: 1, max: 4, about: 'Number of concentric ripple crests on the drumhead.' },
  },
  variants: {
    snare: {
      about: 'A tight snare pops fast with small bright grains and a quick roll of thumps.',
      colors: ['#e8eef8', '#8a9ab5', '#5b6f96', '#ffffff'],
      params: { radius: 0.86, hop: 6.6, count: 108, grain: 0.068, pulses: 6, spread: 0.72, haze: 0.4, ripple: 3 },
      speed: 1.12,
    },
    bassDrum: {
      about: 'A big deep bass drum booms slowly with heavy grains and few wide ripples.',
      colors: ['#ff8a4c', '#7a2540', '#ffd07a', '#fff3d6'],
      params: { radius: 1.32, hop: 6.6, count: 120, grain: 0.125, pulses: 3, spread: 1.05, haze: 0.95, ripple: 1 },
      speed: 0.84,
    },
    flour: {
      about: 'Pale flour lifts in a fine dense cloud that hangs above the skin.',
      colors: ['#fff7e6', '#b8a48c', '#ffe0a8', '#ffffff'],
      params: { radius: 0.96, hop: 4.2, count: 146, grain: 0.062, pulses: 5, spread: 1.2, haze: 1, ripple: 1 },
    },
    grit: {
      about: 'Coarse sand grit hops high and wide with little haze off a worn skin.',
      colors: ['#e0a95a', '#7d4a2c', '#ffe0a0', '#fff6e0'],
      params: { radius: 0.94, hop: 6.2, count: 52, grain: 0.13, pulses: 3, spread: 1.32, haze: 0.22, ripple: 4 },
    },
  },
  build(fx) { hopDust(fx, false); },
  reduced(fx) { hopDust(fx, true); },
});
