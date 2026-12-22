import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';

type Params =
  | 'handSpan'
  | 'height'
  | 'depth'
  | 'bagSize'
  | 'flight'
  | 'tumble'
  | 'dots'
  | 'dotSize'
  | 'trail'
  | 'glint';

const DURATION = 2;
/** Half the period: each beanbag is thrown once every half period, alternating hands. */
const HALF = DURATION / 2;
const CENTER: readonly [number, number] = [0, 1.0];

// Plump tied beanbag pouch turned around the up axis; local radius 1, height -0.78..1.0, centred on its middle.
const BAG_BODY = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0, -0.78],
    [0.42, -0.74],
    [0.80, -0.55],
    [0.99, -0.20],
    [1.0, 0.15],
    [0.86, 0.42],
    [0.58, 0.62],
    [0.32, 0.72],
    [0.24, 0.78],
    [0.30, 0.86],
    [0.20, 0.94],
    [0, 1.0],
  ] as const,
};

// Tied cloth tail: a wavy extruded streamer fluttering out from the pinched neck.
const BAG_TIE = {
  kind: 'extrude' as const,
  outline: [
    [0.10, 0.60],
    [0.55, 0.66],
    [1.05, 0.62],
    [1.38, 0.74],
    [1.30, 0.86],
    [0.92, 0.84],
    [0.58, 0.94],
    [0.28, 0.88],
  ] as const,
  depth: 0.26,
  bevel: 0.035,
};

const BAG_ROLES: readonly { main: Role; shade: Role; tie: Role }[] = [
  { main: 'primary', shade: 'secondary', tie: 'accent' },
  { main: 'accent', shade: 'secondary', tie: 'primary' },
  { main: 'secondary', shade: 'primary', tie: 'accent' },
];

interface Bag {
  main: Role;
  shade: Role;
  tie: Role;
  /** Time of this bag's left-to-right throw, in seconds, within the loop. */
  base: number;
  sizeJit: number;
  apex: number;
  bow: number;
  phase: number;
  tilt0: number;
  spinDir: number;
  tiltDir: number;
  /** Arc-length inverse along this bag's throw arc: 0..1 share of the length gives progress p in 0..1. */
  pOfLen: (frac: number) => number;
}

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { handSpan, height, depth, bagSize, flight, tumble, dots, dotSize, trail, glint } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const D = DURATION;
  const air = clamp01(flight * (calm ? 0.92 : 1));
  const F = air * HALF;
  const apex0 = height * (calm ? 0.88 : 1);
  const bow0 = depth * (calm ? 0.72 : 1);
  const basePhase = fx.rand.range(0, D / 3);
  const turns = calm ? 0 : Math.round(tumble);
  const dotN0 = Math.max(2, Math.round(dots * fx.intensity));
  // A soft glow mark's visible core is about two thirds of its quad and soft themes use no chunk enlargement.
  const dotR = dotSize * k * (soft ? 1.9 : 0.95);
  const glintR = glint * k * (soft ? 1.25 : 0.95);
  // The game's gravity scales the throw arcs physically (apex = g * F^2 / 8); 0 lays them flat for a top-down game.
  const grav = Math.min(1.6, Math.max(0, fx.look.gravity));

  const arcPoint = (dir: number, p: number, apex: number, bow: number): Vec3 => [
    dir * handSpan * (2 * p - 1),
    apex * 4 * p * (1 - p),
    dir * bow * Math.sin(Math.PI * p),
  ];

  const arcLookup = (apex: number, bow: number): ((frac: number) => number) => {
    const steps = 48;
    const lens: number[] = [0];
    let prev = arcPoint(1, 0, apex, bow);
    for (let m = 1; m <= steps; m += 1) {
      const cur = arcPoint(1, m / steps, apex, bow);
      lens.push((lens[m - 1] ?? 0) + Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2]));
      prev = cur;
    }
    const total = lens[steps] ?? 1;
    return (frac: number): number => {
      const target = clamp01(frac) * total;
      let lo = 0;
      while (lo < steps - 1 && (lens[lo + 1] ?? total) < target) lo += 1;
      const a = lens[lo] ?? 0;
      const b = lens[lo + 1] ?? total;
      const span = b - a;
      const local = span > 1e-9 ? clamp01((target - a) / span) : 0;
      return (lo + local) / steps;
    };
  };

  // Per-bag character: role set, size, arc height and depth bow, tumbling phase. Seeded so plays differ.
  const bags: Bag[] = [];
  for (let i = 0; i < 3; i += 1) {
    const roles = BAG_ROLES[i] ?? BAG_ROLES[0]!;
    const apex = apex0 * fx.rand.range(0.93, 1.07);
    const bow = bow0 * fx.rand.range(0.82, 1.18);
    bags.push({
      main: roles.main,
      shade: roles.shade,
      tie: roles.tie,
      base: basePhase + (i * D) / 3,
      sizeJit: fx.rand.range(0.9, 1.1),
      apex,
      bow,
      phase: fx.rand.range(0, TAU),
      tilt0: fx.rand.range(0.18, 0.52),
      spinDir: fx.rand.sign(),
      tiltDir: fx.rand.sign(),
      pOfLen: arcLookup(apex * grav, bow),
    });
  }

  // The throw a bag is in at time t: direction (+1 left to right, -1 right to left) and progress p in 0..1.
  const currentThrow = (bag: Bag, t: number): { dir: number; p: number } => {
    const raw = t - bag.base;
    const kk = Math.floor(raw / HALF);
    const start = bag.base + kk * HALF;
    const elapsed = t - start;
    const dir = ((kk % 2) + 2) % 2 === 0 ? 1 : -1;
    return { dir, p: clamp01(elapsed / F) };
  };

  const bagPos = (bag: Bag, u: number): Vec3 => {
    const st = currentThrow(bag, u * D);
    return arcPoint(st.dir, st.p, bag.apex * grav, bag.bow);
  };

  // ---- 1. Dotted trails: beads left along each throw arc behind the beanbag, bright core fading to the bag's colour.
  fx.sim<Record<string, never>>({
    name: 'dots',
    init: () => ({}),
    step: () => undefined,
    draw(_state, pen, t, io) {
      const local = ((t % D) + D) % D;
      const g = Math.min(1.6, Math.max(0, io.gravity));
      const n = Math.max(2, Math.round(dotN0 * (0.45 + 0.55 * clamp01(io.density))));
      const life = Math.max(0.08, trail * F);
      for (const bag of bags) {
        for (let arc = 0; arc < 2; arc += 1) {
          const dir = arc === 0 ? 1 : -1;
          const start = (bag.base + arc * HALF) % D;
          let elapsed = local - start;
          if (elapsed < 0) elapsed += D;
          for (let j = 0; j < n; j += 1) {
            const pj = bag.pOfLen((j + 0.5) / n);
            const age = elapsed - pj * F;
            if (age >= 0 && age <= life) {
              const w = age / life;
              const size = dotR * Math.pow(1 - w, 0.55) * (1.35 - 0.25 * w);
              if (size > 0.001) {
                const q = arcPoint(dir, pj, bag.apex * g, bag.bow);
                const color: Role = w < 0.35 ? 'core' : w < 0.72 ? bag.main : bag.shade;
                const fade = Math.pow(1 - w, 0.8);
                if (soft) {
                  pen.mark({
                    x: q[0],
                    y: q[1],
                    z: q[2],
                    size: size * 1.65,
                    sprite: 'mote',
                    color: w < 0.5 ? 'core' : bag.main,
                    alpha: fade * 0.5,
                    glow: 0.5,
                  });
                }
                pen.mark({
                  x: q[0],
                  y: q[1],
                  z: q[2],
                  size,
                  sprite: 'mote',
                  color,
                  alpha: soft ? fade : 1,
                  glow: soft ? 1 : 0.15,
                });
              }
            }
          }
        }
      }
    },
  });

  // ---- 2. Catch glints: a small ring and a few motes at each hand as the beanbag arrives.
  fx.sim<Record<string, never>>({
    name: 'glints',
    init: () => ({}),
    step: () => undefined,
    draw(_state, pen, t, io) {
      const local = ((t % D) + D) % D;
      const life = calm ? 0.3 : 0.24;
      const puffs = io.density < 0.7 ? 2 : 3;
      for (const bag of bags) {
        for (let arc = 0; arc < 2; arc += 1) {
          const dir = arc === 0 ? 1 : -1;
          const catchT = (bag.base + arc * HALF + F) % D;
          let age = local - catchT;
          if (age < 0) age += D;
          if (age <= life) {
            const w = age / life;
            const e = ease.outCubic(w);
            const hx = dir * handSpan;
            const hy = 0;
            const ringSize = glintR * (0.5 + 1.6 * e) * (flat ? 1 - w * w : 1);
            if (ringSize > 0.002) {
              pen.mark({
                x: hx,
                y: hy,
                z: 0,
                size: ringSize,
                sprite: 'ring',
                color: bag.main,
                alpha: flat ? 1 : Math.pow(1 - w, 1.2),
                glow: soft ? 0.85 : 0.1,
              });
            }
            const flashSize = glintR * 0.55 * (flat ? 1 - w : Math.pow(1 - w, 1.4));
            if (flashSize > 0.002) {
              pen.mark({
                x: hx,
                y: hy,
                z: 0,
                size: flashSize,
                sprite: 'mote',
                color: 'core',
                alpha: flat ? 1 : 1 - w * w,
                glow: soft ? 1 : 0.2,
              });
            }
            for (let j = 0; j < puffs; j += 1) {
              // Sparkles fan upward and out from the catching hand, never below it.
              const ang = Math.PI / 2 + (j - (puffs - 1) / 2) * 0.62 + dir * 0.18;
              const reach = glintR * (0.6 + 1.7 * e) * (1 + 0.22 * j);
              const msize = glintR * 0.42 * (1 - w) * (1.15 - 0.12 * j);
              if (msize > 0.001) {
                pen.mark({
                  x: hx + Math.cos(ang) * reach,
                  y: hy + Math.sin(ang) * reach,
                  z: dir * 0.12 * e,
                  size: msize,
                  sprite: 'mote',
                  color: j === 0 ? bag.main : j === 1 ? 'core' : bag.shade,
                  alpha: flat ? 1 : Math.pow(1 - w, 1.2),
                  glow: soft ? 1 : 0.15,
                });
              }
            }
          }
        }
      }
    },
  });

  // ---- 3. Three tumbling beanbags trading places in crossing throws.
  const closeSize = (u: number): number => 1 - ease.inCubic(clamp01(u / 0.82));
  for (const bag of bags) {
    const size = bag.sizeJit * bagSize * k;
    const pos = (u: number): Vec3 => bagPos(bag, u);
    const rot = (u: number): number => bag.phase + bag.spinDir * TAU * turns * u;
    const tilt = (u: number): number => bag.tilt0 + bag.tiltDir * TAU * turns * u;
    fx.mesh({
      name: 'beanbags',
      space: 'view',
      geometry: BAG_BODY,
      count: 1,
      variation: 0,
      size,
      pos,
      rot,
      tilt,
      color: bag.main,
      color2: bag.shade,
      color3: 'core',
      rim: 0.45,
      emissive: 0.12,
      alpha: 1,
      close: { size: closeSize },
      fallback: 'none',
    });
    fx.mesh({
      name: 'beanbags',
      space: 'view',
      geometry: BAG_TIE,
      count: 1,
      variation: 0,
      size,
      pos,
      rot,
      tilt,
      color: bag.tie,
      color2: bag.shade,
      color3: 'core',
      rim: 0.5,
      emissive: 0.16,
      alpha: 1,
      close: { size: closeSize },
      fallback: 'none',
    });
  }

  fx.sound('whoosh', { volume: calm ? 0.18 : 0.24, pitch: 1.25 });
  for (let i = 0; i < 3; i += 1) {
    const atRight = (basePhase + (i * D) / 3 + F) % D;
    const atLeft = (basePhase + (i * D) / 3 + HALF + F) % D;
    fx.sound('tick', { at: atRight, volume: 0.12, pitch: 1.04 + i * 0.06 });
    fx.sound('tick', { at: atLeft, volume: 0.11, pitch: 1.12 + i * 0.06 });
  }
}

export default defineEffect({
  id: 'trail.juggling-beanbag-dots',
  category: 'trail',
  title: 'Juggling beanbag dotted trails',
  use: 'Play midway between a juggler’s hands to show three beanbags trading places in crossing cascade throws, each leaving a curved dotted trail through the air.',
  find: {
    en: ['juggling beanbags', 'beanbag cascade', 'dotted juggling trails', 'crossing beanbag throws', 'three beanbags juggling', 'dotted arc trails'],
    zh: ['杂耍沙包', '沙包抛接', '点状轨迹', '交叉抛接沙包', '三球杂耍虚线'],
  },
  events: ['buff.luck'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  center: CENTER,
  extent: 1.5,
  extentMax: 2.5,
  kind: 'trail',
  objects: ['beanbags'],
  params: {
    handSpan: { default: 1.0, min: 0.6, max: 1.45, about: 'Distance from the middle of the pattern to each hand, in units.' },
    height: { default: 2.0, min: 1.25, max: 2.85, about: 'Height of the throw peaks above the hands, in units.' },
    depth: { default: 0.55, min: 0.08, max: 1.05, about: 'How far each crossing arc bows toward or away from the viewer.' },
    bagSize: { default: 0.3, min: 0.2, max: 0.4, about: 'Radius of each beanbag in units.' },
    flight: { default: 0.82, min: 0.58, max: 0.9, about: 'Share of each throw cycle the beanbag spends in the air before it is caught.' },
    tumble: { default: 1, min: 0, max: 3, about: 'Whole turns each beanbag tumbles per loop; 0 for steady sacks.' },
    dots: { default: 13, min: 6, max: 22, about: 'Dots marking each throw arc; rounded to a whole number.' },
    dotSize: { default: 0.075, min: 0.045, max: 0.13, about: 'Radius of the newest dot in each dotted trail.' },
    trail: { default: 0.5, min: 0.2, max: 0.78, about: 'Share of the flight a dotted trail stretches behind the beanbag.' },
    glint: { default: 0.16, min: 0.08, max: 0.28, about: 'Radius of the catch glint ring at each hand.' },
  },
  variants: {
    highCascade: {
      about: 'Tall, slow throws with long dotted trails and languid tumbling sacks.',
      params: { height: 2.72, flight: 0.88, trail: 0.68, dots: 18, tumble: 1, glint: 0.18 },
      speed: 0.8,
    },
    quickShower: {
      about: 'Quick, low, tight throws with small crisp dots and no tumbling.',
      params: { handSpan: 0.74, height: 1.5, flight: 0.62, trail: 0.3, dots: 9, dotSize: 0.07, tumble: 0, glint: 0.12 },
      speed: 1.25,
    },
    wideFlourish: {
      about: 'Wide, high throws that bow far toward and away from the viewer with large glowing catch rings.',
      params: { handSpan: 1.42, height: 2.3, depth: 1.0, trail: 0.72, dots: 18, glint: 0.25, tumble: 2 },
    },
    emberSacks: {
      about: 'Warm ember-orange sacks leave long glowing trails with bold catch rings.',
      colors: ['#ff7a3d', '#7a2a8a', '#ffe066'],
      params: { trail: 0.62, dots: 16, glint: 0.22, tumble: 2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
