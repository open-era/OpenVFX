import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wakeGlyph, wakePigeon, wakeShadow } from '../../shapes/pigeon-symbol-wake.ts';

type Param = 'count' | 'size' | 'fade' | 'drift' | 'twist' | 'pigeonSize' | 'flapRate' | 'arc' | 'span' | 'feathers';

/** Full duration of the flight and the last fading symbol, in seconds. */
const DURATION = 2.4;
/** Seconds the pigeon takes to cross the scene, in seconds. */
const FLIGHT = 1.55;
const BASE_Y = 0.52;
const NEAR_Z = 0.55;
const FAR_Z = -0.75;

interface Feather {
  t0: number;
  x0: number;
  y0: number;
  z0: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  sz: number;
  spin: number;
  rot0: number;
  swayA: number;
  swayF: number;
  swayP: number;
  role: 'accent' | 'core' | 'primary' | 'secondary';
  sprite: 'puff' | 'mote';
}

/**
 * Shared builder for normal and reduced-motion plays: a flying pigeon crosses the scene in 3D, shedding a wake of
 * separate glowing rune symbols that drift, turn and fade behind it, with loose feathers and a moving floor shadow.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, size, fade, drift, twist, pigeonSize, flapRate, arc, span, feathers } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.35 : 1;
  const wingAmp = calm ? 0.5 : 1;
  const beats = flapRate * FLIGHT * (calm ? 0.45 : 1);
  const phase = fx.rand.range(-0.35, 0.35);
  const offset = fx.rand.int(8);

  // Smooth flight progress along the arc, and its 3D path (right, height, depth toward the viewer).
  const prog = (t: number): number => ease.smooth(clamp01(t / FLIGHT));
  const xAt = (s: number): number => lerp(-span, span, s);
  const yAt = (s: number): number => BASE_Y + arc * motion * Math.sin(Math.PI * s) + 0.035 * Math.sin(3 * Math.PI * s + phase);
  const zAt = (s: number): number => lerp(NEAR_Z, FAR_Z, s);
  const heading = (s: number): number => {
    const s2 = Math.min(1, s + 0.025);
    const dx = xAt(s2) - xAt(s);
    const dy = yAt(s2) - yAt(s);
    return dx > 1e-4 ? Math.max(-0.30, Math.min(0.30, Math.atan2(dy, dx))) : 0;
  };

  // ---- 1. Flying pigeon (`pigeon`): an upright world card riding the 3D arc with flapping wings.
  const birdSize = pigeonSize * k;
  fx.shape(wakePigeon, {
    name: 'pigeon',
    at: 0,
    dur: FLIGHT,
    facing: 'upright',
    pos: (u) => {
      const s = prog(u * FLIGHT);
      return [xAt(s), yAt(s), zAt(s)];
    },
    rot: (u) => heading(prog(u * FLIGHT)),
    size: (u) =>
      birdSize *
      ease.outCubic(clamp01(u / 0.07)) *
      (1 - 0.22 * ease.inOut(u)) *
      (1 - ease.in(clamp01((u - 0.86) / 0.14))),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0], [0.06, 1], [0.84, 1], [1, 0]),
    glow: soft ? 0.34 : 0.12,
    p: {
      flap: (u) => Math.sin(u * TAU * beats) * wingAmp,
      lag: (u) => Math.sin(u * TAU * beats - 0.65) * wingAmp,
      bank: 1,
    },
  });

  // ---- 2. Ground shadow (`shadow`): a soft oval pooled on the floor directly under the pigeon.
    fx.shape(wakeShadow, {
      name: 'shadow',
      space: 'ground',
      at: 0,
      dur: FLIGHT,
      pos: (u) => {
        const s = prog(u * FLIGHT);
        return [xAt(s), -zAt(s)];
      },
      size: [
        (u) => birdSize * (1 - 0.22 * ease.inOut(u)) * (1 - ease.in(clamp01((u - 0.88) / 0.12))),
        (u) => birdSize * (1 - 0.22 * ease.inOut(u)) * (1 - ease.in(clamp01((u - 0.88) / 0.12))) * 0.6,
      ],
      color: 'secondary',
      color2: 'primary',
      alpha: keys([0, 0], [0.1, 1], [0.82, 1], [1, 0]),
      glow: 0,
    });

  // ---- 3. Fading symbols (`symbols`): separate rune marks born behind the pigeon's tail, drifting in 3D space.
  const n = Math.round(count);
  const roles = [
    ['secondary', 'primary', 'accent'],
    ['primary', 'accent', 'core'],
    ['accent', 'secondary', 'core'],
    ['secondary', 'primary', 'core'],
    ['core', 'primary', 'secondary'],
    ['primary', 'secondary', 'accent'],
    ['accent', 'primary', 'secondary'],
    ['secondary', 'accent', 'primary'],
  ] as const;
  for (let i = 0; i < n; i += 1) {
    const frac = (i + 0.5) / n;
    const wobble = fx.rand.range(-0.05, 0.05);
    const tBorn = FLIGHT * (0.10 + 0.70 * frac) + wobble;
    const at = Math.max(0.02, Math.min(tBorn, DURATION - 0.06 - fade));
    const sBorn = Math.max(0, prog(at) - 0.125);
    const sx = xAt(sBorn) + fx.rand.range(-0.10, 0.10);
    const side = i % 2 === 0 ? 1 : -1;
    const sy = yAt(sBorn) + side * (0.14 + 0.08 * (i % 3)) + fx.rand.range(-0.06, 0.09);
    const sz = zAt(sBorn) + fx.rand.range(-0.24, 0.24);
    const half = size * k * fx.rand.range(0.84, 1.12);
    const baseRot = fx.rand.angle();
    const turn = twist * motion * fx.rand.range(-1, 1);
    const dAng = fx.rand.angle();
    const dkx = (Math.cos(dAng) * 0.35 - 0.35) * drift * k * motion;
    const dky = drift * k * motion * fx.rand.range(0.3, 0.95);
    const dkz = Math.sin(dAng) * 0.55 * drift * k * motion;
    const tone = roles[(i + offset) % roles.length]!;
    const glyph = (i + offset) % 8;
    fx.shape(wakeGlyph, {
      name: 'symbols',
      at,
      dur: fade,
      pos: (u) => {
        const e = ease.outCubic(u);
        return [sx + dkx * e, sy + dky * e, sz + dkz * e];
      },
      rot: (u) => baseRot + turn * ease.outCubic(u),
      size: (u) => half * ease.outCubic(clamp01(u / 0.15)) * (1 - ease.in(clamp01((u - 0.58) / 0.42))),
      color: tone[0],
      color2: tone[1],
      color3: tone[2],
      alpha: keys([0, 0], [0.1, 1], [0.66, 1], [0.9, 0.3], [1, 0]),
      glow: soft ? 0.55 : 0.2,
      p: { glyph },
    });
  }

  // ---- 4. Loose feathers (`feathers`): a stepped spatial sim shedding soft motes along the pigeon's wake.
  const featherList: Feather[] = [];
  const nf = Math.max(1, Math.round(feathers * fx.intensity));
  const fRoles = ['secondary', 'accent', 'core', 'primary'] as const;
  for (let i = 0; i < nf; i += 1) {
    const frac = (i + 0.5) / nf;
    const t0 = FLIGHT * (0.16 + 0.66 * frac) + fx.rand.range(-0.04, 0.04);
    const s0 = Math.max(0, prog(t0) - 0.05);
    featherList.push({
      t0,
      x0: xAt(s0) + fx.rand.range(-0.08, 0.08),
      y0: yAt(s0) + fx.rand.range(-0.10, 0.16),
      z0: zAt(s0) + fx.rand.range(-0.14, 0.14),
      life: fx.rand.range(0.6, 1.0),
      vx: -fx.rand.range(0.12, 0.42) * (calm ? 0.5 : 1),
      vy: fx.rand.range(-0.06, 0.16),
      vz: fx.rand.range(-0.18, 0.22),
      sz: fx.rand.range(0.09, 0.16) * k,
      spin: fx.rand.range(-3.2, 3.2) * (calm ? 0.4 : 1),
      rot0: fx.rand.angle(),
      swayA: fx.rand.range(0.03, 0.08) * (calm ? 0.5 : 1),
      swayF: fx.rand.range(4.5, 7.5),
      swayP: fx.rand.angle(),
      role: fRoles[i % 4]!,
      sprite: i % 4 === 0 ? 'puff' : 'mote',
    });
  }
  if (!fx.partOff('feathers')) {
    fx.sim({
      name: 'feathers',
      init: () => null,
      step() {},
      draw(_, pen, t, io) {
        const visible = Math.round(featherList.length * Math.min(1, Math.max(0, io.density)));
        const floorY = io.floor ? io.floor.y : null;
        for (let i = 0; i < visible; i += 1) {
          const f = featherList[i]!;
          const age = t - f.t0;
          if (age > 0 && age < f.life) {
            const p = age / f.life;
            const drag = 0.9;
            const decay = (1 - Math.exp(-drag * age)) / drag;
            const g = 0.55 * io.gravity;
            let x = f.x0 + f.vx * decay + 0.5 * io.wind * age * age + f.swayA * Math.sin(f.swayF * age + f.swayP) * p;
            let y = f.y0 + f.vy * decay - 0.5 * g * age * age;
            const z = f.z0 + f.vz * decay + 0.10 * Math.cos(f.swayF * 0.7 * age + f.swayP) * p;
            if (floorY !== null && y < floorY) {
              y = floorY;
              x = f.x0 + (f.vx * decay + 0.5 * io.wind * age * age) * 0.25;
            }
            const fadeIn = clamp01(age / 0.09);
            const fadeOut = clamp01((1 - p) / 0.32);
            const alpha = Math.min(fadeIn, fadeOut);
            const sz = f.sz * (0.7 + 0.3 * clamp01(age / 0.18)) * (0.25 + 0.75 * clamp01((1 - p) / 0.24));
            if (sz >= 0.004 && alpha > 0.004) {
              pen.mark({
                x,
                y,
                z,
                size: sz,
                sprite: f.sprite,
                color: f.role,
                alpha,
                rot: f.rot0 + f.spin * age,
                aspect: 1.25,
                glow: soft ? 0.65 : 0.3,
              });
            }
          }
        }
      },
    });
  }

  fx.sound('wind', { volume: 0.24, pitch: 1.35 });
  fx.sound('shimmer', { volume: 0.15, pitch: 1.5, at: 0.18 });
}

export default defineEffect({
  id: 'nature.pigeon-symbol-wake',
  title: 'Fading symbols behind pigeon',
  category: 'nature',
  use: 'Play where a pigeon crosses the scene, leaving a wake of glowing symbols that fade behind its flight path.',
  find: {
    en: ['fading symbols behind flying pigeon', 'pigeon leaving glowing glyphs', 'bird with fading rune wake', 'dove trailing symbols', 'flying bird glyph trail'],
    zh: ['飞鸽身后淡去的符号', '鸽子飞行留下渐隐符文', '飞鸟符号尾迹'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  extentMax: 3.7,
  kind: 'glyph',
  objects: ['pigeon'],
  elemental: true,
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of glowing symbols left behind the pigeon.' },
    size: { default: 0.42, min: 0.32, max: 0.56, about: 'Half-size of each fading symbol.' },
    fade: { default: 0.9, min: 0.6, max: 1.05, about: 'Seconds each symbol glows before it fades away.' },
    drift: { default: 0.22, min: 0.08, max: 0.36, about: 'How far each symbol drifts off the flight path as it fades.' },
    twist: { default: 0.9, min: 0.2, max: 1.5, about: 'Radians a symbol turns while it fades.' },
    pigeonSize: { default: 0.80, min: 0.60, max: 1.00, about: 'Half-size of the flying pigeon.' },
    flapRate: { default: 4.2, min: 2.6, max: 6.2, about: 'Wingbeats per second while the pigeon flies.' },
    arc: { default: 0.42, min: 0.22, max: 0.62, about: 'Height of the arch in the pigeon flight path.' },
    span: { default: 2.2, min: 1.7, max: 2.8, about: 'Half-width of the flight path across the scene.' },
    feathers: { default: 10, min: 3, max: 14, about: 'Loose feathers shed along the wake.' },
  },
  variants: {
    swiftDove: {
      about: 'A small fast pigeon scribbles many tiny bright symbols behind it.',
      colors: ['#eaf6ff', '#7fc8ff', '#ffe37a'],
      speed: 1.25,
      params: { count: 10, size: 0.34, fade: 0.62, pigeonSize: 0.6, flapRate: 6.0, arc: 0.28, span: 2.5, twist: 0.5, drift: 0.12 },
    },
    amberSage: {
      about: 'A big slow pigeon leaves few large amber symbols that linger and turn.',
      colors: ['#ffd27a', '#ff8a3c', '#fff1c2'],
      speed: 0.78,
      params: { count: 4, size: 0.5, fade: 1.05, pigeonSize: 0.98, flapRate: 2.7, arc: 0.58, span: 1.9, drift: 0.34, twist: 1.45, feathers: 5 },
    },
    quietMoon: {
      about: 'A calm deep-blue pigeon with a scarce feather drift and a few slowly turning symbols.',
      colors: ['#2f7dff', '#7a3fe0', '#17327a'],
      speed: 0.9,
      params: { count: 6, size: 0.44, fade: 1.05, pigeonSize: 0.8, flapRate: 3.2, arc: 0.5, span: 2.15, drift: 0.12, twist: 0.3, feathers: 3 },
    },
    featherStorm: {
      about: 'A hurried low pigeon sheds a thick storm of feathers among tiny symbols.',
      colors: ['#a6ffcb', '#2fa8a0', '#f3ffb1'],
      speed: 1.15,
      params: { count: 10, size: 0.34, fade: 0.72, pigeonSize: 0.68, flapRate: 5.9, arc: 0.24, span: 2.6, drift: 0.3, twist: 0.7, feathers: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
