import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/types.ts';
import { glow, ring } from '../../shapes/basic.ts';

type Knob = 'radius' | 'gap' | 'lift' | 'tier' | 'interval' | 'climb' | 'glowSize' | 'sparkles' | 'emblem';

/** Total play time in seconds. */
const DURATION = 2.95;
/** Seconds of the closing float-up and fade. */
const EXIT = 0.45;
const EXIT_START = DURATION - EXIT;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function circlePoints(n: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    out.push([Math.cos(a), Math.sin(a)]);
  }
  return out;
}

function starPoints(points: number, inner: number): Vec2[] {
  const total = Math.max(3, Math.round(points)) * 2;
  const out: Vec2[] = [];
  for (let i = 0; i < total; i += 1) {
    const r = i % 2 === 0 ? 1 : inner;
    const a = Math.PI / 2 + (i / total) * TAU;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Local outline of the round medal body; the solid stands upright, its thickness running away from the viewer. */
const DISC: Vec2[] = circlePoints(24);
const DISC_DEPTH = 0.34;
const STAR_DEPTH = 0.8;

type Tint = {
  main: Role;
  shade: Role;
  emblem: Role;
  glowOut: Role;
  glowHot: Role;
  spark: readonly Role[];
  light: Role;
};

/** Bronze, silver, gold take the roles a colour list is laid on in that order: primary, secondary, accent. */
const RECOL: readonly Role[] = ['primary', 'secondary', 'accent'];

/**
 * Each medal's metal: bronze first, silver second, gold last.
 * Not recoloured, the three metals read from the theme's metal roles (warm bronze shade, cool silver shade,
 * bright gold shade). Recoloured, each metal takes its own role so a three-colour list gives bronze, silver and gold.
 */
function tintOf(recol: boolean, i: number): Tint {
  const role = RECOL[i] ?? 'primary';
  if (recol) {
    return { main: role, shade: role, emblem: 'core', glowOut: role, glowHot: 'core', spark: [role, 'core'], light: role };
  }
  if (i === 0) {
    return { main: 'gold', shade: 'accent', emblem: 'core', glowOut: 'secondary', glowHot: 'gold', spark: ['accent', 'gold'], light: 'gold' };
  }
  if (i === 1) {
    return { main: 'core', shade: 'primary', emblem: 'primary', glowOut: 'core', glowHot: 'core', spark: ['core', 'primary'], light: 'core' };
  }
  return { main: 'gold', shade: 'core', emblem: 'core', glowOut: 'gold', glowHot: 'core', spark: ['gold', 'core'], light: 'gold' };
}

function make(calm: boolean) {
  return function build(fx: Fx<Knob>): void {
    const { radius, gap, lift, tier, interval, climb, glowSize, sparkles, emblem } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const stride = 2 * R + gap * k;
    const count = Math.max(3, Math.round(sparkles * fx.intensity));
    const flat = fx.look.solid > 0;

    const medalRecol = fx.recoloured('medals');
    const haloRecol = fx.recoloured('halos');
    const ringRecol = fx.recoloured('rings');
    const sparkRecol = fx.recoloured('sparks');

    const discGeo = { kind: 'extrude' as const, outline: DISC, depth: DISC_DEPTH, bevel: 0.06 };
    const starGeo = { kind: 'extrude' as const, outline: starPoints(emblem, 0.44), depth: STAR_DEPTH };

    // A seeded starting turn for each medal so no two plays strike the same faces.
    const yaws: number[] = [];
    for (let i = 0; i < 3; i += 1) yaws.push(fx.rand.range(0.75, 1.15) * fx.rand.sign());

    const restY = R;

    const atOf = (i: number): number => interval * i;
    const lenOf = (i: number): number => Math.max(0.3, DURATION - atOf(i));
    const hoverOf = (i: number): number => lift + i * tier;
    const xOf = (i: number): number => (i - 1) * stride;
    const riseOf = (i: number, u: number): number => clamp01((u * lenOf(i)) / climb);
    const uRiseOf = (i: number): number => clamp01(climb / lenOf(i));
    const uExitOf = (i: number): number => clamp01((EXIT_START - atOf(i)) / lenOf(i));
    const exitOf = (i: number, u: number): number => smooth((u - uExitOf(i)) / Math.max(0.01, EXIT / lenOf(i)));
    const heightOf = (i: number, u: number): number => {
      const p = riseOf(i, u);
      const e = ease.outCubic(p);
      return restY + (hoverOf(i) - restY) * e + (0.1 * R + 0.05) * exitOf(i, u);
    };
    const yawOf = (i: number, u: number): number => {
      const turn = yaws[i] ?? 0;
      const base = calm ? turn * 0.32 : turn * (1 - smooth(riseOf(i, u)));
      return base + (calm ? 0 : 0.4 * exitOf(i, u));
    };
    const tiltOf = (i: number, u: number): number => {
      if (calm) return 0;
      const p = riseOf(i, u);
      return -0.24 * Math.sin(Math.PI * p) * (1 - 0.45 * p);
    };
    const alphaOf = (i: number, u: number): number => {
      if (flat) return 1;
      const inn = smooth((u * lenOf(i)) / 0.14);
      return inn * (1 - exitOf(i, u));
    };
    const sizeOf = (i: number, u: number): number => {
      const p = riseOf(i, u);
      if (flat) return R * ease.outCubic(p) * (1 - exitOf(i, u));
      const grow = 0.6 + 0.4 * ease.outCubic(p) + (calm ? 0 : 0.05 * Math.sin(Math.PI * p));
      return R * grow * (1 - 0.3 * exitOf(i, u));
    };

    // ---- 1. Floor contact: a metallic ground ring under each medal, pulsing out as it lifts and holding underneath.
    for (let i = 0; i < 3; i += 1) {
      const rt = tintOf(ringRecol, i);
      const at = atOf(i);
      const dur = lenOf(i);
      const uArr = uRiseOf(i);
      const uExit = uExitOf(i);
      fx.shape(ring, {
        name: 'rings', space: 'ground', at, dur, pos: [xOf(i), 0],
        size: (u: number) => R * glowSize * (0.56 + 0.5 * ease.outCubic(riseOf(i, u))) * (1 + 0.12 * exitOf(i, u))
          * (flat ? smooth((u * dur) / 0.14) * (1 - exitOf(i, u)) : 1),
        alpha: flat ? 1 : keys([0, 0], [Math.min(uArr * 0.4, 0.14), 0.85], [uArr, 0.95], [uExit, 0.8], [1, 0]),
        color: rt.glowOut, color2: rt.glowHot, glow: flat ? 0 : 0.65,
        p: {
          radius: 0.74, bloom: 1.1,
          width: keys([0, 0.1], [uArr, 0.075], [uExit, 0.06], [1, 0.04]),
        },
      });
    }

    // ---- 2. Halos: a soft bloom of the medal's own metal behind it, swelling as it arrives and breathing while it hovers.
    for (let i = 0; i < 3; i += 1) {
      const ht = tintOf(haloRecol, i);
      const at = atOf(i);
      const dur = lenOf(i);
      const uArr = uRiseOf(i);
      const uExit = uExitOf(i);
      const arrive = at + climb;
      const breathe = (u: number): number => {
        if (calm) return 0;
        const t = at + u * dur;
        return 0.07 * Math.sin((TAU * Math.max(0, t - arrive)) / 0.9) * smooth(riseOf(i, u));
      };
      if (flat) {
        fx.shape(ring, {
          name: 'halos', at, dur, pos: (u: number): Vec3 => [xOf(i), heightOf(i, u), -0.1],
          size: (u: number) => R * glowSize * 1.2 * ease.outCubic(riseOf(i, u)) * (1 - exitOf(i, u)),
          color: ht.glowOut, color2: ht.glowHot, glow: 0,
          p: {
            radius: 0.74, bloom: 0.8,
            width: keys([0, 0.1], [uArr, 0.08], [uExit, 0.06], [1, 0.04]),
          },
        });
      } else {
        fx.shape(glow, {
          name: 'halos', at, dur, pos: (u: number): Vec3 => [xOf(i), heightOf(i, u), -0.1],
          size: (u: number) => R * glowSize * (0.66 + 0.54 * ease.outCubic(riseOf(i, u)) + breathe(u)) * (1 - 0.12 * exitOf(i, u)),
          alpha: keys([0, 0], [Math.min(uArr * 0.45, 0.16), 0.6], [uArr, 1], [uExit, 0.82], [1, 0]),
          color: ht.glowOut, color2: ht.glowHot, glow: 0.95, p: { radius: 1, power: 1.6 },
        });
      }
      fx.light({
        name: 'halos', at: Math.max(0, arrive - 0.06), dur: 0.85, color: ht.light,
        intensity: keys([0, 0], [0.14, 1.5], [0.55, 0.55], [1, 0]),
        radius: 1.2 + 1.4 * R, pos: [xOf(i), hoverOf(i) + 0.08],
      });
    }

    // ---- 3. Medals: solid bevelled discs with a raised star emblem on both faces, lifting off the floor one after another.
    for (let i = 0; i < 3; i += 1) {
      const mt = tintOf(medalRecol, i);
      const at = atOf(i);
      const dur = lenOf(i);
      const x = xOf(i);
      fx.mesh({
        name: 'medals', at, dur, geometry: discGeo,
        pos: (u: number): Vec3 => [x, 0, heightOf(i, u)],
        size: (u: number) => sizeOf(i, u), rot: (u: number) => yawOf(i, u), tilt: (u: number) => tiltOf(i, u),
        alpha: (u: number) => alphaOf(i, u),
        color: mt.main, color2: mt.shade, color3: 'core', emissive: 0.22, rim: 0.62, fallback: 'none',
      });
      fx.mesh({
        name: 'medals', at, dur, geometry: starGeo,
        pos: (u: number): Vec3 => [x, 0, heightOf(i, u)],
        size: (u: number) => sizeOf(i, u) * 0.62, rot: (u: number) => yawOf(i, u), tilt: (u: number) => tiltOf(i, u),
        alpha: (u: number) => alphaOf(i, u),
        color: mt.emblem, color2: mt.shade, color3: 'core', emissive: 0.38, rim: 0.95, fallback: 'none',
      });
    }

    // ---- 4. Sparkles: a burst of flares thrown through space around each medal as it reaches its place.
    for (let i = 0; i < 3; i += 1) {
      const st = tintOf(sparkRecol, i);
      const arrive = atOf(i) + climb;
      fx.field({
        name: 'sparks', at: Math.max(0, arrive - 0.04), count, emit: calm ? 0.3 : 0.12,
        life: [0.42, 0.62], sprite: 'flare',
        from3d: { shape: 'sphere', at: [xOf(i), hoverOf(i), 0], r: R * 0.55 },
        speed: calm ? [0.35, 0.9] : [0.9, 1.6], gravity: 1.05, drag: 3.0,
        size: [0.075, 0.16],
        sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.03)), 0.9),
        alphaOver: keys([0, 0.08], [0.1, 1], [0.7, 0.95], [1, 0]),
        spin: calm ? [0, 0] : [-1.8, 1.8], color: st.spark, glow: 1,
      });
    }

    // ---- Three ascending chimes, one as each medal arrives, and a small camera jolt for the gold.
    for (let i = 0; i < 3; i += 1) {
      fx.sound('chime', { at: atOf(i) + climb, pitch: 0.86 + 0.18 * i, volume: 0.55 });
    }
    fx.feel({ at: interval * 2 + climb, shake: 0.1, zoom: 0.025 });
  };
}

export default defineEffect({
  id: 'reward.medal-ascension',
  title: 'Medal ascension',
  category: 'reward',
  use: 'Play at the centre of a results screen or podium to raise bronze, then silver, then gold medals in sequence, each glowing in its own metal colour.',
  find: {
    en: [
      'sequential bronze silver gold glow',
      'bronze silver gold medals rise in order',
      'three medals glow in sequence',
      'staged medal award glow',
      'podium medal ascension',
    ],
    zh: ['青铜白银黄金奖牌依次亮起', '三枚奖牌依次升起发光', '奖牌按顺序闪亮', '颁奖奖牌逐个升起'],
  },
  events: ['achievement', 'reward.big', 'victory'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.88],
  extent: 2.12,
  extentMax: 2.97,
  kind: 'glow',
  objects: ['medals'],
  params: {
    radius: { default: 0.44, min: 0.34, max: 0.56, about: 'Radius of each solid medal.' },
    gap: { default: 0.34, min: 0.14, max: 0.6, about: 'Clear gap between neighbouring medal rims.' },
    lift: { default: 0.86, min: 0.5, max: 1.0, about: 'Hover height of the first medal above the floor; silver and gold rise a step higher.' },
    tier: { default: 0.18, min: 0.06, max: 0.28, about: 'Extra hover height added for each higher medal.' },
    interval: { default: 0.6, min: 0.4, max: 0.76, about: 'Seconds between successive medal launches.' },
    climb: { default: 0.48, min: 0.32, max: 0.62, about: 'Seconds each medal takes to rise from the floor to its hover height.' },
    glowSize: { default: 1.45, min: 1.0, max: 1.85, about: 'Halo and floor-ring size relative to the medal radius.' },
    sparkles: { default: 14, min: 6, max: 26, about: 'Sparkles bursting through space around each medal as it arrives.' },
    emblem: { default: 5, min: 3, max: 8, about: 'Number of points on the raised star emblem.' },
  },
  variants: {
    metals: {
      about: 'True bronze, silver and gold tones in a richer glow with extra sparkles.',
      colors: ['#cd7f32', '#c0c0c0', '#ffd700'],
      params: { glowSize: 1.65, sparkles: 18 },
    },
    quick: {
      about: 'A brisk compact row that cascades quickly with tight halos.',
      speed: 1.35,
      params: { radius: 0.36, gap: 0.2, lift: 0.68, tier: 0.12, interval: 0.44, climb: 0.38, glowSize: 1.25, sparkles: 9 },
    },
    ceremony: {
      about: 'A slow stately podium with tall hover, wide spacing, large halos and a rich sparkle shower.',
      speed: 0.8,
      params: { radius: 0.52, gap: 0.56, lift: 0.98, tier: 0.24, interval: 0.76, climb: 0.58, glowSize: 1.85, sparkles: 26 },
    },
    modest: {
      about: 'A small, low, restrained trio with dim halos and only a few sparkles for a quiet award.',
      scale: 0.7,
      params: { radius: 0.34, gap: 0.14, lift: 0.5, tier: 0.06, glowSize: 1.05, sparkles: 6, emblem: 3 },
    },
  },
  build: make(false),
  reduced: make(true),
});
