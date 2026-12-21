import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Ease, Fx, Vec2, Vec3 } from '../../core/index.ts';
import { clayClod, claySplat } from '../../shapes/clay-splatter.ts';

type Param = 'lumpSize' | 'clods' | 'droplets' | 'spread' | 'throwReach' | 'lobes' | 'cling';

const D = 1.6;
/** Height of the catch above the floor at the effect origin. */
const CATCH_Y = 0.82;
const GRAV = 9.5;
const DRAG = 0.4;
const CLOD_SPEED = 2.2;
const CLOD_LIFT = 2.1;
/** Curving approach: the lump starts a little to the left and behind the catch, seen in three dimensions. */
const APPROACH = 0.14;

/** The thrown clay lump: a rounded, slightly flattened bun of clay, bottom on its local zero height. */
const LUMP_SOLID = {
  kind: 'lathe' as const,
  profile: [[0, 0], [0.66, 0.05], [0.94, 0.26], [1.0, 0.48], [0.86, 0.70], [0.52, 0.85], [0, 0.9]] as Vec2[],
  segments: 16,
};

/** The lobed outline of a splat: sticky fingers round the rim, the lower ones drooping. */
function splatOutline(lobes: number, turn: number): Vec2[] {
  const n = 34;
  const amp = 0.24 * Math.pow(7 / lobes, 1.9);
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const wave = 0.5 + 0.5 * Math.cos(a * lobes + turn);
    const finger = Math.pow(wave, 1.5);
    const wob = 0.03 * Math.cos(a * 3 + turn * 1.7) + 0.02 * Math.cos(a * 2 - turn * 0.6);
    const down = Math.max(0, -Math.sin(a));
    const r = (0.55 + amp * finger + wob) * (1 + 0.11 * down);
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.92]);
  }
  return pts;
}

/** When a body launched from height `h` with `lift`, gravity `gravity` and drag `drag` comes back down. */
function landTime(h: number, lift: number, gravity: number, drag: number): number {
  let lo = 0.02;
  let hi = 1.4;
  for (let i = 0; i < 30; i++) {
    const t = (lo + hi) * 0.5;
    const travel = drag > 1e-4 ? (1 - Math.exp(-drag * t)) / drag : t;
    const accel = drag > 1e-4 ? (t - travel) / drag : 0.5 * t * t;
    if (h + lift * travel - gravity * accel > 0) lo = t;
    else hi = t;
  }
  return (lo + hi) * 0.5;
}

/** Shared builder: full play, and `calm` for reduced motion (no fast throw-in, gentler fling). */
function splatter(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const lumps = fx.p.lumpSize;
  const spread = fx.p.spread;
  const reach = fx.p.throwReach;
  const lobes = Math.max(3, Math.round(fx.p.lobes));
  const cling = fx.p.cling;
  const clodCount = Math.max(1, Math.round(fx.p.clods * n));
  const dropCount = Math.max(1, Math.round(fx.p.droplets * n));
  const turn = fx.rand.angle();
  const turn2 = fx.rand.angle();

  const lumpR = 0.34 * lumps * k;
  const splatR = 0.60 * lumps * k;
  const clodBase = 0.13 * lumps * k;
  const floorR = 1.04 * spread * k;
  const streakW = 0.28 * lumps * k;
  const R = 2.05 * reach;
  const T = 0.10 + 0.05 * reach;
  const fling = calm ? 0.78 : 1;

  // How long the sticky clay clings before it shrinks away (a share of the play, tuned by `cling`).
  const holdAt = D * clamp01(0.54 + 0.30 * ((cling - 0.5) / 1.1));
  const shrinkIn = (start: number, end: number): Ease => {
    const span = Math.max(0.04, end - start);
    const hu = clamp01((holdAt - start) / span);
    return keys([0, 1], [hu, 1], [0.985, 0.10], [1, 0]);
  };

  // The thrown lump: a tumbling solid arc from the left and behind, landing on the catch point.
  if (!calm) {
    fx.mesh({
      name: 'lump', geometry: LUMP_SOLID, count: 1, dur: T, variation: 0,
      pos: [0, 0, CATCH_Y - 0.45 * lumpR], radius: (u: number): number => R * (1 - u), rot: Math.PI - APPROACH,
      speed: 0, lift: 0, gravity: 0, drag: 0, spin: 7, tilt: 0.15,
      size: (u: number): number => lumpR * keys([0, 0.88], [0.92, 1.03], [0.985, 0.78], [1, 0])(u),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.05,
      fallback: 'none',
    });

    // The sticky clay smear trailing the lump in along its arc (a spatial ribbon in three dimensions); it runs on
    // behind the throw origin, then wipes in toward the catch once the lump has landed.
    const ribbonDur = T + 0.07;
    const uA = T / ribbonDur;
    const tailOut = 1.2;
    // A slim smear behind the fat lump, so the thrown body stays the widest thing on the way in.
    const cx = -Math.cos(APPROACH) * R;
    const cz = -Math.sin(APPROACH) * R;
    fx.ribbon({
      name: 'streak', dur: ribbonDur,
      path: (s: number): Vec3 => [cx * tailOut * (1 - s), CATCH_Y, cz * tailOut * (1 - s)],
      head: (u: number): number => (u >= uA ? 1 : clamp01(1 - (1 - u / uA) / tailOut)),
      tail: (u: number): number => clamp01((u - uA) / (1 - uA)),
      width: (u: number): number => streakW * keys([0, 0.1], [uA * 0.92, 1], [1, 0.06])(u),
      taper: (s: number): number => Math.min(1, s * 4) ** 0.6 * (0.3 + 0.7 * s),
      segments: 14, color: ['secondary', 'primary', 'accent'], alpha: 1, glow: 0.03,
    });
  }

  // The caught lump squashes into a lobed solid splat that sticks at the catch point and wobbles down.
  const splatShrink = shrinkIn(T, D);
  const splatGrow = keys([0, 0.55], [0.05, 1.18], [0.16, 0.94], [0.30, 1.0], [1, 1.0]);
  fx.mesh({
    name: 'lump', geometry: { kind: 'extrude', outline: splatOutline(lobes, turn), depth: 0.5, bevel: 0.05 },
    at: T, dur: D - T, count: 1, variation: 0, pos: [0, 0, CATCH_Y],
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    size: (u: number): number => splatR * splatGrow(u) * splatShrink(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.05,
    fallback: 'none',
  });

  // The big clods torn off by the catch: solid chunks tumbling out in every direction, then falling to the floor.
  const lift = CLOD_LIFT * spread;
  const gr = GRAV * fx.look.gravity;
  const landT = gr > 0.05 ? landTime(CATCH_Y - 0.55 * clodBase, lift, gr, DRAG) : 0.55;
  fx.mesh({
    name: 'clods', geometry: 'chunks', count: clodCount, at: T, dur: landT,
    pos: [0, 0, CATCH_Y], radius: 0.10 * lumps * k, speed: CLOD_SPEED * spread * k * fling, lift, gravity: GRAV, drag: DRAG,
    spin: 9, variation: 0.42,
    size: (u: number): number => clodBase * keys([0, 0.78], [0.2, 1], [0.82, 1.05], [0.93, 0.62], [1, 0])(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.05,
    fallback: {
      shape: clayClod,
      spec: {
        name: 'clods', at: T, dur: landT, pos: [0, CATCH_Y - 0.28],
        size: (u: number): number => clodBase * 1.35 * keys([0, 0.7], [0.18, 1], [0.82, 1.05], [0.95, 0.55], [1, 0])(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        p: { lumpy: 0.55, turn: turn2, shine: 0.65 },
      },
    },
  });

  // Small sticky droplets thrown out in three dimensions around the catch.
  fx.sprites({
    name: 'droplets', sprite: 'mote', at: T, count: dropCount, emit: 0.05, life: [0.26, 0.5],
    from: { shape: 'disc', r: 0.12 * lumps * k, at: [0, CATCH_Y] },
    flight: { from3d: { shape: 'sphere', at: [0, CATCH_Y, 0], r: 0.14 * lumps * k }, tilt: 0.45, dragZ: 1.4 },
    speed: [1.3 * spread * k * fling, 3.1 * spread * k * fling], drag: 1.7, gravity: 7.5,
    size: [0.055 * lumps * k, 0.115 * lumps * k], aspect: [1, 1.5], rot: [0, TAU],
    sizeOver: keys([0, 0.55], [0.16, 1], [0.7, 0.85], [1, 0.2]),
    alphaOver: keys([0, 1], [0.58, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.22,
  });

  // Clods that landed and stuck to the floor round the catch: solid chunks spread out in depth.
  const stuckAt = T + landT;
  const stuckDur = Math.max(0.1, D - stuckAt);
  const stuckShrink = shrinkIn(stuckAt, D);
  fx.mesh({
    name: 'stuck', geometry: 'chunks', at: stuckAt, dur: stuckDur,
    count: Math.max(1, Math.round(fx.p.clods * n * 0.72)),
    pos: [0, 0, 0.085], radius: 1.12 * spread * k, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, variation: 0.5,
    size: (u: number): number =>
      clodBase * 1.06 * keys([0, 0.5], [0.06, 1.06], [0.2, 1], [1, 1])(u) * stuckShrink(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.04,
    fallback: {
      shape: clayClod,
      spec: {
        name: 'stuck', at: stuckAt, dur: stuckDur, pos: [0, 0.2],
        size: (u: number): number =>
          clodBase * 2.3 * keys([0, 0.6], [0.08, 1], [0.2, 1], [1, 1])(u) * stuckShrink(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
        p: { lumpy: 0.55, turn: turn2 + 1.3, shine: 0.65 },
      },
    },
  });

  // The sticky splash of clay that landed on the floor under the catch: a lobed patch lying on the ground.
  const floorShrink = shrinkIn(T, D);
  const floorGrow = keys([0, 0.35], [0.07, 0.86], [0.22, 1.0], [1, 1.0]);
  const floorSize = (u: number): number => floorR * floorGrow(u) * floorShrink(u);
  fx.shape(claySplat, {
    name: 'floorSplat', space: 'ground', at: T, dur: D - T, pos: [0, 0.02],
    size: [floorSize, (u: number): number => floorSize(u) * 0.62],
    color: 'accent', color2: 'secondary', color3: 'primary', alpha: 1, glow: 0.04,
    p: { lobes, goo: 1, shine: 0.8, turn },
  });

  fx.feel({ at: T, shake: 0.16 * (0.8 + 0.2 * spread) });
  fx.sound('whoosh', { volume: 0.42, pitch: 1.15 });
  fx.sound('splash', { at: T, volume: 0.8, pitch: 0.72 });
  fx.sound('drip', { at: T + Math.min(landT, 0.6), volume: 0.3, pitch: 0.8 });
}

export default defineEffect({
  id: 'earth.thrown-clay-splatter',
  title: 'Thrown clay splatter',
  category: 'earth',
  use: 'Play where a thrown lump of clay is caught or struck: it squashes on impact into a sticky splat and sheds clods that cling to the floor.',
  find: {
    en: ['thrown clay splatter', 'clay lump splat', 'mud ball impact', 'clay catch splatter', 'clay clod burst', 'lump of clay hit'],
    zh: ['泥团砸中', '黏土飞溅', '扔泥巴', '泥块溅开', '泥球命中'],
  },
  events: ['hit.light', 'hit.heavy', 'bullet.impact'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  extentMax: 3.5,
  center: [0, 0.78],
  kind: 'spray',
  objects: [],
  params: {
    lumpSize: { default: 1, min: 0.72, max: 1.35, about: 'Size of the thrown clay lump and the splat it leaves, as a share of the usual lump.' },
    clods: { default: 9, min: 4, max: 16, about: 'Number of big clay clods torn off and flung by the catch.' },
    droplets: { default: 12, min: 4, max: 26, about: 'Number of small sticky clay droplets sprayed round the catch.' },
    spread: { default: 1, min: 0.55, max: 1.5, about: 'How far the shed clods and droplets fly from the catch, as a share of the usual throw.' },
    throwReach: { default: 1, min: 0.55, max: 1.35, about: 'How far back the lump starts before it arrives at the catch.' },
    lobes: { default: 7, min: 4, max: 10, about: 'Number of sticky fingers round the splat; rounded to a whole number.' },
    cling: { default: 1, min: 0.5, max: 1.6, about: 'How long the sticky clay clings before it drops away.' },
  },
  variants: {
    wetMud: {
      about: 'A loose wet mud ball: a wider splat, many small droplets and a broader smear of mud on the floor.',
      colors: ['#8a5a36', '#4f311c', '#e8bd8c'], params: { droplets: 24, spread: 1.3, lumpSize: 1.1, lobes: 9, clods: 7 },
    },
    terracotta: {
      about: 'A dry terracotta pot-clay lump that breaks into big chunky clods with hardly any droplets.',
      colors: ['#c26a3c', '#7a381c', '#ffd3a4'], params: { lumpSize: 1.22, clods: 15, droplets: 4, spread: 0.85, lobes: 5, cling: 1.25 },
    },
    gooey: {
      about: 'A sticky stringy clay that spreads long fingers round the catch and clings before it drops away.',
      colors: ['#b98a58', '#6f4a2a', '#ffe2b8'], params: { lobes: 10, cling: 1.55, spread: 1.15, clods: 8, droplets: 10 },
    },
    heavy: {
      about: 'A heavy throw from further away that lands a big splat and heavy clods with a hard shake.',
      params: { lumpSize: 1.32, clods: 16, droplets: 9, spread: 1.4, throwReach: 1.3, lobes: 8 }, intensity: 1.1, shake: 1.5,
    },
    quick: {
      about: 'A small quick splat that clings briefly and is gone, for light fast hits.',
      scale: 0.78, params: { clods: 5, droplets: 7, spread: 0.7, lumpSize: 0.82, cling: 0.55, lobes: 5 },
    },
  },
  build(fx) {
    splatter(fx, false);
  },
  reduced(fx) {
    splatter(fx, true);
  },
});
