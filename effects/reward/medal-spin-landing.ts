import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/types.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';

type Knob = 'radius' | 'height' | 'turns' | 'wobble' | 'glints' | 'reach' | 'ribbon' | 'star' | 'dust';

/** Seconds the medal takes to fall from the top of its drop to the floor. */
const FALL = 0.58;
/** Flat hosts draw ground meshes with the floor foreshortened by cos(30°) (0.866); shapes use full units. */
const FLOOR = 0.866;
/** Height a shape rides at to sit on the mesh in both the floor view (1) and the 2D projection (0.866). */
const RIDE = 0.93;
/** Turns around the vertical axis for each roll of the medal face. */
const TURN_PER_ROLL = 1.7;

function circle(n: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    out.push([Math.cos(a), Math.sin(a)]);
  }
  return out;
}

function starOutline(points: number, inner: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? 1 : inner;
    const a = Math.PI / 2 + (i / (points * 2)) * TAU;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

// The medal is a beveled disc with a raised five-point star struck on both faces, standing in local x-z with thickness along y.
const MEDAL_BODY = { kind: 'extrude' as const, outline: circle(28), depth: 0.15, bevel: 0.04 };
const MEDAL_STAR = { kind: 'extrude' as const, outline: starOutline(5, 0.44), depth: 0.62 };

function drop(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { radius, height, turns, wobble, glints, reach, ribbon, star, dust } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const H = height * k * (calm ? 0.36 : 1);
    const T = FALL;
    const D = fx.duration;
    const g = (2 * H) / (T * T);
    const grav = fx.look.gravity;
    const restY = R;
    const flat = fx.look.solid > 0;
    const yAt = (t: number): number => {
      const tt = Math.min(t, T);
      return restY + H - 0.5 * g * grav * tt * tt;
    };
    const heightAbove = (u: number): number => {
      const t = Math.min(u * D, T);
      return Math.max(0, H - 0.5 * g * grav * t * t);
    };
    const fallFrac = (u: number): number => (H > 0.001 ? 1 - heightAbove(u) / H : 1);

    const rollTurns = calm ? 0.12 : turns;
    const rotEnd = TAU * rollTurns * TURN_PER_ROLL;
    const tiltEnd = TAU * rollTurns;
    const finalRot = Math.round(rotEnd / Math.PI) * Math.PI;
    const finalTilt = Math.round(tiltEnd / TAU) * TAU;
    const wob = wobble * (calm ? 0.35 : 1);

    const fallRot = (u: number): number => rotEnd * u;
    const fallTilt = (u: number): number => tiltEnd * u + wob * 0.25 * Math.sin(TAU * 1.5 * u);
    const sink = (u: number): number => 1 - ease.outCubic(Math.min(1, u * 2.2));
    const restRot = (u: number): number =>
      finalRot + (rotEnd - finalRot) * sink(u) + (calm ? 0.08 : 0.42) * Math.exp(-u * 6) * Math.sin(u * TAU * 1.25);
    const restTilt = (u: number): number =>
      finalTilt + (tiltEnd - finalTilt) * (1 - ease.outCubic(Math.min(1, u * 1.8))) + wob * Math.exp(-u * 4.2) * Math.sin(u * TAU * 2.4);
    const restSquash = (u: number): number => 1 - 0.05 * Math.exp(-u * 6) * Math.sin(u * TAU * 1.9);

    // ---- Contact shadow on the floor, growing as the medal drops and thinning away as the medal dissolves.
    const exitAt = 1.17;
    const exitSpan = 0.45;
    const exitOf = (t: number): number => 1 - ease.inCubic(Math.min(1, Math.max(0, (t - exitAt) / exitSpan)));
    fx.shape(disc, {
      name: 'shadow', space: 'ground', at: 0, dur: D, pos: [0, 0],
      size: (u: number) => R * (0.72 + 0.36 * fallFrac(u)) * exitOf(u * D),
      color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
      p: { radius: 0.84, hole: -0.1, bloom: 0.55 },
    });

    // ---- Landing rings on the floor: a bright main ring and a thinner echo.
    const ringReach = reach * k;
    fx.shape(ring, {
      name: 'ring', at: T, dur: 0.46, space: 'ground', pos: [0, 0],
      size: (u: number) => ringReach * (0.42 + 0.74 * ease.outCubic(u)),
      color: 'secondary', color2: 'primary', alpha: 1, glow: flat ? 0 : 0.55,
      p: { radius: 0.8, width: (u: number) => 0.2 * Math.pow(1 - u, 1.3), bloom: 1 },
    });
    fx.shape(ring, {
      name: 'ring', at: T + 0.07, dur: 0.4, space: 'ground', pos: [0, 0],
      size: (u: number) => ringReach * (0.28 + 0.6 * ease.outCubic(u)),
      color: 'primary', color2: 'secondary', alpha: 1, glow: flat ? 0 : 0.5,
      p: { radius: 0.8, width: (u: number) => 0.15 * Math.pow(1 - u, 1.4), bloom: 1 },
    });

    // ---- Two ribbon tails: behind the medal (so its face hides their root), streaming up as it falls,
    // then curling out and down to rest on the floor beside it, and finally pulling back up into the loop.
    const L = ribbon * k * (calm ? 0.6 : 1);
    const ribbonW = 0.28 * R;
    const ribOpen = keys([0, 0.6], [0.05, 1], [1, 1]);
    const ribTail = (u: number): number => ease.smooth(Math.min(1, Math.max(0, (u - 0.56) / 0.38)));
    const anchorY = (t: number): number => FLOOR * ((t < T ? yAt(t) : restY) + R * 0.955);
    const seedPhase = fx.rand.range(0, TAU);
    const tails: readonly (readonly [number, number, number])[] = [[1, seedPhase, 1], [-1, seedPhase + 2.3, 0.86]];
    for (const [side, phase, len] of tails) {
      const attachX = side * 0.14 * R;
      const length = L * len;
      fx.ribbon({
        name: 'ribbon', at: 0, dur: D, segments: 26,
        width: (u: number) => ribbonW * ribOpen(u),
        tail: ribTail,
        taper: (s: number) => 0.66 + 0.34 * Math.min(1, s * 3),
        color: ['secondary', 'secondary', 'accent'],
        glow: 0.24,
        path: (s: number, u: number): [number, number, number] => {
          const t = u * D;
          const q = 1 - s;
          const settle = Math.min(1, Math.max(0, (t - T) / 0.46));
          const dropness = ease.outCubic(settle);
          const flut = calm ? 0.3 : 1;
          const w1 = Math.sin(TAU * (t / 0.52) - 4.2 * q + phase);
          const w2 = Math.sin(TAU * (t / 0.52) + 1.7 * q + phase + 1.1);
          const upY = anchorY(t) + q * length * (0.86 + 0.1 * Math.cos(2.4 * q - TAU * t / 0.52 + phase));
          const upX = attachX + side * q * length * (0.58 + 0.16 * w1 * q * flut + 0.1 * Math.sin(Math.PI * q));
          const upZ = -0.12 * R + q * length * 0.36 * w2 * flut;
          const anchor = anchorY(T);
          const restY2 = anchor * (1 - Math.pow(q, 1.5)) + 0.07 * Math.pow(q, 0.8);
          const restX = attachX + side * (R * 0.55 * Math.sin(q * Math.PI * 0.5) + R * 0.95 * q * q);
          const restZ = -0.14 * R * (1 - q) + side * 0.24 * R * q;
          return [
            upX + (restX - upX) * dropness,
            upY + (restY2 - upY) * dropness,
            upZ + (restZ - upZ) * dropness,
          ];
        },
      });
    }

    // ---- The medal: a solid beveled disc and its raised star. It falls under gravity turning about its vertical
    // axis and rolling in its own plane, lands on its rim and wobbles to rest facing forward.
    fx.mesh({
      name: 'medal', at: 0, dur: T, geometry: MEDAL_BODY,
      pos: [0, 0, R + H], size: R, gravity: g, rot: fallRot, tilt: fallTilt,
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: 0.3, rim: 0.72, fallback: 'none',
    });
    fx.mesh({
      name: 'medal', at: 0, dur: T, geometry: MEDAL_STAR,
      pos: [0, 0, R + H], size: R * star, gravity: g, rot: fallRot, tilt: fallTilt,
      color: 'accent', color2: 'secondary', color3: 'core',
      emissive: 0.42, rim: 0.86, fallback: 'none',
    });
    const restErode = (u: number): number => ease.inCubic(Math.min(1, Math.max(0, (u - 0.5) / 0.4)));
    fx.mesh({
      name: 'medal', at: T, dur: D - T, geometry: MEDAL_BODY,
      pos: [0, 0, R], size: (u: number) => R * restSquash(u), rot: restRot, tilt: restTilt, erode: restErode,
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: 0.3, rim: 0.72, fallback: 'none',
    });
    fx.mesh({
      name: 'medal', at: T, dur: D - T, geometry: MEDAL_STAR,
      pos: [0, 0, R], size: (u: number) => R * star * restSquash(u), rot: restRot, tilt: restTilt, erode: restErode,
      color: 'accent', color2: 'secondary', color3: 'core',
      emissive: 0.42, rim: 0.86, fallback: 'none',
    });

    // ---- Rim glints riding the turning medal during its fall, and a wide flash as the star lands.
    const glintDur = 0.2;
    const glintTurn = fx.rand.range(-0.4, 0.4);
    const rimGlints: readonly (readonly [number, number])[] = [[0.18, 0.85 + glintTurn], [0.45, 2.2 + glintTurn], [0.72, 5.35 + glintTurn]];
    for (const [frac, ang] of rimGlints) {
      const start = Math.max(0, T * frac - glintDur * 0.5);
      fx.shape(burst, {
        name: 'glints', at: start, dur: glintDur,
        pos: (u: number): [number, number, number] => {
          const t = start + u * glintDur;
          return [Math.cos(ang) * R * 0.84, RIDE * (yAt(Math.max(0, t)) + Math.sin(ang) * R * 0.84), 0];
        },
        size: (u: number) => R * 0.8 * Math.pow(Math.sin(Math.PI * u), 1.2),
        rot: (u: number) => 0.35 * u,
        color: 'accent', color2: 'core', glow: 0.85,
        p: { spikes: 4, inner: 0.09, sharp: 3, radius: 0.9, jitter: 0 },
      });
    }
    fx.shape(burst, {
      name: 'glints', at: T + 0.09, dur: 0.36,
      pos: [R * 0.16, RIDE * (R + R * 0.16), 0],
      size: (u: number) => R * (calm ? 0.62 : 1.05) * Math.pow(Math.sin(Math.PI * u), 1.3),
      rot: (u: number) => 0.3 * u,
      color: 'core', color2: 'secondary', glow: 0.88,
      p: { spikes: 4, inner: 0.09, sharp: 3, radius: 0.9, jitter: 0 },
    });

    // ---- Sparkles thrown up from the landing point in space, and a soft low puff of dust around the floor.
    fx.field({
      name: 'glints', at: T, count: Math.max(2, Math.round(glints * fx.intensity * (calm ? 0.45 : 1))), emit: 0.13,
      life: [0.42, 0.74], sprite: 'flare',
      from: { shape: 'ring', r: R * 0.7 },
      from3d: { shape: 'box', at: [0, 0.5, 0], w: R * 1.3, h: 0.16, d: R * 0.9 },
      dir: Math.PI / 2, spread: 2.5, speed: [1.3, 2.9], gravity: 1.9, drag: 2.5,
      size: [0.08, 0.17], sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.85),
      alphaOver: keys([0, 0.08], [0.1, 1], [0.76, 0.94], [1, 0]),
      spin: [-1.5, 1.5], color: ['core', 'accent', 'primary'], glow: 0.8,
    });
    fx.field({
      name: 'dust', at: T + 0.01, count: Math.max(2, Math.round(dust * fx.intensity * (calm ? 0.4 : 1))), emit: 0.18,
      life: [0.45, 0.85], sprite: 'puff',
      from: { shape: 'ring', r: R * 0.82 },
      from3d: { shape: 'box', at: [0, 0.14, 0], w: R * 1.4, h: 0.12, d: R * 1.0 },
      dir: Math.PI / 2, spread: 2.8, speed: [0.55, 1.45], gravity: 0.9, drag: 2.6,
      size: [0.11, 0.19], sizeOver: keys([0, 0.45], [0.14, 1], [0.75, 0.7], [1, 0]),
      alphaOver: keys([0, 0.16], [0.14, 1], [0.68, 0.72], [1, 0]),
      color: ['secondary', 'primary', 'accent'] as Role[], glow: 0.32,
    });

    fx.light({
      name: 'glints', at: T, dur: 0.55, color: 'accent',
      intensity: keys([0, 0], [0.12, 1.7], [0.5, 0.65], [1, 0]), radius: 2.4 * k,
    });
    fx.feel({ at: T, shake: 0.16 });
    fx.sound('coin', { at: T, pitch: 1.05, volume: 0.6 });
    fx.sound('sparkle', { at: T + 0.02, volume: 0.42 });
    fx.signal('landed', T);
  };
}

export default defineEffect({
  id: 'reward.medal-spin-landing',
  title: 'Spinning medal landing',
  category: 'reward',
  use: 'Play on a tabletop or floor spot to drop a gleaming solid medal that spins and glints as it falls, then lands upright with a ring, dust and sparkles.',
  find: {
    en: ['spinning medal landing', 'medal drop glint', 'medal falls and glints', 'spinning medal lands', 'gleaming medal settle'],
    zh: ['旋转奖牌落下', '奖牌闪光落地', '奖牌降落', '旋转奖章'],
  },
  events: ['reward.big', 'achievement', 'victory', 'levelup'],
  timing: 'once', duration: 1.75,
  center: [0, 0.92], extent: 2.05, extentMax: 2.35,
  kind: 'glints', objects: ['medal', 'ribbon'],
  params: {
    radius: { default: 0.66, min: 0.48, max: 0.82, about: 'Radius of the solid medal.' },
    height: { default: 1.15, min: 0.75, max: 1.6, about: 'How far above its resting place the medal starts to fall.' },
    turns: { default: 1, min: 0.5, max: 2.4, about: 'Rolls of the medal face while falling: one roll is one turn of the star, with 1.7 vertical spins.' },
    wobble: { default: 0.24, min: 0.08, max: 0.44, about: 'Amplitude in radians of the settling wobble after landing.' },
    glints: { default: 14, min: 6, max: 26, about: 'Sparkles thrown up from the landing point.' },
    reach: { default: 1.05, min: 0.75, max: 1.5, about: 'Reach of the landing ring on the floor.' },
    ribbon: { default: 0.75, min: 0.42, max: 1.05, about: 'Length of the two ribbon tails.' },
    star: { default: 0.52, min: 0.34, max: 0.6, about: 'Radius of the raised star as a fraction of the medal.' },
    dust: { default: 10, min: 4, max: 22, about: 'Dust puffs kicked outward by the landing.' },
  },
  variants: {
    jackpot: {
      about: 'A high spinning drop with a wide golden ring and a thick shower of sparkles.',
      params: { height: 1.55, radius: 0.8, reach: 1.45, glints: 26, turns: 1.9, ribbon: 1.0, dust: 20 },
    },
    silver: {
      about: 'A cool silver medal that turns slowly and settles with a quiet ring.',
      colors: ['#dfe9ff', '#4a6a9a', '#bfe9ff'],
      speed: 0.82,
      params: { turns: 0.65, wobble: 0.12, glints: 10, reach: 0.9 },
    },
    quick: {
      about: 'A compact fast drop with fewer sparkles for a small award.',
      scale: 0.78, speed: 1.3,
      params: { height: 0.8, turns: 1.5, glints: 7, ribbon: 0.5, reach: 0.8 },
    },
  },
  build: drop(false),
  reduced: drop(true),
});
