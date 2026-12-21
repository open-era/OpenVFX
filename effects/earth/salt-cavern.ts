import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'height' | 'grains' | 'grainSize' | 'spires' | 'gather' | 'spread' | 'swirl';

const DURATION = 3.6;
const T0 = 0.3;
const T1 = 1.45;
const RELEASE = 2.6;
const GROW_U = T1 / DURATION;
const REL_U = RELEASE / DURATION;
const MOTE_SLOTS = 760;
const PER = 8;

interface Cloud { r: Float64Array }

function seeded(rng: RngLike, slots: number): Float64Array {
  const r = new Float64Array(slots * PER);
  for (let i = 0; i < r.length; i += 1) r[i] = rng.next();
  return r;
}

/**
 * Where a salt grain settles on the cavern, in mark coordinates (x right, y up, z depth).
 * Regions: wall ring, hollow dome roof, hanging stalactites, rising stalagmites, floor drift.
 */
function cavernTarget(r: Float64Array, b: number, R: number, H: number, spires: number, stags: number, turn: number): [number, number, number] {
  const r0 = r[b]!;
  const r1 = r[b + 1]!;
  const r2 = r[b + 2]!;
  const r3 = r[b + 3]!;
  const a = r3 * TAU;
  if (r0 < 0.34) {
    const hf = Math.pow(r2, 1.15) * 0.86;
    const rho = R * (0.97 - 0.1 * hf) * (0.94 + 0.12 * r1);
    return [rho * Math.cos(a), H * hf + 0.02, rho * Math.sin(a)];
  }
  if (r0 < 0.6) {
    const phi = 1.08 * r2;
    const rho = R * 0.82 * Math.sin(phi);
    const y = H * (0.62 + 0.38 * Math.cos(phi));
    return [rho * Math.cos(a), y, rho * Math.sin(a)];
  }
  if (r0 < 0.74) {
    const k = Math.min(spires - 1, Math.floor(r1 * spires));
    const ang = turn + TAU * k / spires + (r3 - 0.5) * 0.18;
    const f = r2;
    const rho = R * 0.48 * (1 - 0.72 * f);
    const y = H * (0.86 - 0.54 * f) - (r[b + 4]! - 0.5) * 0.03;
    return [rho * Math.cos(ang), y, rho * Math.sin(ang)];
  }
  if (r0 < 0.88) {
    const k = Math.min(stags - 1, Math.floor(r1 * stags));
    const ang = turn + 0.37 + TAU * k / stags + (r3 - 0.5) * 0.2;
    const f = r2;
    const rho = R * 0.38 * (1 - 0.85 * f);
    const y = H * (0.02 + 0.42 * f);
    return [rho * Math.cos(ang), y, rho * Math.sin(ang)];
  }
  const inner = r0 > 0.955;
  const rho = inner ? R * 0.68 * r2 : R * (1.02 + 0.22 * r2);
  return [rho * Math.cos(a), 0.012 + 0.035 * r1, rho * Math.sin(a)];
}

/** Shared builder; `calm` is the reduced-motion version: less swirl and shimmer, no camera zoom. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, height, grains, grainSize, spires, gather, spread, swirl } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = height * k;
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const motion = calm ? 0.34 : 1;
  const spireCount = Math.max(3, Math.round(spires));
  const stagCount = Math.max(3, spireCount - 2);
  const turn = fx.rand.range(0, TAU);
  const grainBase = grainSize * R;
  const cy = H * 0.5;

  // Growth, hold and release curves shared by the solid salt structure and its flat fallbacks.
  const grow = keys([0, 0], [0.07, 0.14], [0.22, 0.52], [GROW_U, 1], [REL_U, 1], [0.93, 0.88], [1, 0]);
  const erode = keys([0, 1], [0.1, 0.58], [GROW_U, 0], [REL_U, 0], [0.85, 0.62], [0.96, 1], [1, 1]);
  const shapeFade = keys([0, 0], [0.08, 0.82], [GROW_U, 1], [REL_U, 1], [0.86, 0.55], [0.93, 0], [1, 0]);

  // ---- Cave wall: a ragged ring of salt boulders around the mouth and rising salt pillars, open at the top.
  fx.mesh({
    name: 'cavernWall', geometry: 'chunks', count: 18, radius: R * 0.98, pos: [0, 0, R * 0.15],
    rot: turn, variation: 0.4, speed: 0, lift: 0, gravity: 0, spin: 0, dur: DURATION,
    size: (u) => R * 0.27 * grow(u),
    erode,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.32,
    fallback: {
      shape: ring, spec: {
        name: 'cavernWall', at: 0, dur: DURATION, space: 'ground',
        size: (u) => R * 1.28 * grow(u),
        color: 'primary', color2: 'secondary', glow: soft ? 0.3 : 0,
        alpha: shapeFade,
        p: { radius: 0.78, width: 0.3 },
      },
    },
  });
  fx.mesh({
    name: 'cavernWall', geometry: 'column', count: 10, radius: R * 0.9, pos: [0, 0, 0],
    rot: turn + 0.2, variation: 0.44, spin: 0, dur: DURATION,
    size: (u) => H * 0.84 * grow(u),
    erode,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.48, emissive: 0.24,
    fallback: 'none',
  });

  // ---- Cave roof: a broken arch of salt rock overhead, open at the top and the front.
  fx.mesh({
    name: 'cavernRoof', geometry: 'chunks', count: 14, radius: R * 0.62, pos: [0, 0, H * 0.82],
    rot: turn + 1.05, variation: 0.34, speed: 0, lift: 0, gravity: 0, spin: 0, dur: DURATION,
    size: (u) => R * 0.38 * grow(u),
    erode,
    color: 'secondary', color2: 'accent', color3: 'core', rim: 0.56, emissive: 0.38,
    fallback: {
      shape: ring, spec: {
        name: 'cavernRoof', at: 0, dur: DURATION, pos: [0, H * 0.82],
        size: (u) => R * 1.0 * grow(u),
        color: 'secondary', color2: 'accent', glow: soft ? 0.3 : 0,
        alpha: shapeFade,
        p: { radius: 0.66, width: 0.32 },
      },
    },
  });

  // ---- Stalactites hanging down from the roof ring.
  fx.mesh({
    name: 'stalactites', geometry: 'spikes', count: spireCount, radius: R * 0.48, pos: [0, 0, H * 0.86],
    rot: turn, tilt: Math.PI, variation: 0.42, spin: 0, dur: DURATION,
    size: (u) => H * 0.56 * grow(u),
    erode,
    color: 'core', color2: 'accent', color3: 'primary', rim: 0.66, emissive: 0.46,
    fallback: {
      shape: burst, spec: {
        name: 'stalactites', at: 0, dur: DURATION, pos: [0, H * 0.56],
        size: (u) => R * 0.72 * grow(u),
        color: 'accent', color2: 'core', glow: soft ? 0.45 : 0,
        alpha: shapeFade,
        p: { radius: 0.46, spikes: spireCount, sharp: 1.8, inner: 0.3, jitter: 0.5 },
      },
    },
  });

  // ---- Stalagmites rising from the hollow floor inside.
  fx.mesh({
    name: 'stalagmites', geometry: 'spikes', count: stagCount, radius: R * 0.38, pos: [0, 0, 0],
    rot: turn + 0.37, variation: 0.45, spin: 0, dur: DURATION,
    size: (u) => H * 0.42 * grow(u),
    erode,
    color: 'primary', color2: 'core', color3: 'accent', rim: 0.6, emissive: 0.4,
    fallback: {
      shape: burst, spec: {
        name: 'stalagmites', at: 0, dur: DURATION, pos: [0, H * 0.18],
        size: (u) => R * 0.58 * grow(u),
        color: 'primary', color2: 'core', glow: soft ? 0.4 : 0,
        alpha: shapeFade,
        p: { radius: 0.5, spikes: stagCount, sharp: 1.7, inner: 0.22, jitter: 0.5 },
      },
    },
  });

  // ---- The hollow cave floor: a dark recessed mouth, a salt rim and a faint inner shimmer, all on the ground.
  fx.shape(disc, {
    name: 'caveFloor', space: 'ground', at: 0, dur: DURATION,
    size: (u) => R * 0.98 * keys([0, 0], [0.1, 0.72], [GROW_U, 1], [REL_U, 1], [0.87, 0.8], [0.94, 0], [1, 0])(u),
    color: 'primary', color2: 'secondary',
    alpha: shapeFade,
    glow: soft ? 0.2 : 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0.8 },
  });
  fx.shape(ring, {
    name: 'caveFloor', space: 'ground', at: 0, dur: DURATION,
    size: (u) => R * 1.14 * keys([0, 0], [0.12, 0.8], [GROW_U, 1], [REL_U, 1], [0.88, 0.72], [0.96, 0], [1, 0])(u),
    color: 'primary', color2: 'core',
    alpha: shapeFade,
    glow: soft ? 0.3 : 0,
    p: {
      radius: keys([0, 0.7], [0.14, 0.84], [GROW_U, 0.88], [REL_U, 0.88], [1, 0.74]),
      width: keys([0, 0.04], [GROW_U, 0.055], [REL_U, 0.045], [1, 0.03]),
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'caveFloor', space: 'ground', at: 0, dur: DURATION,
      size: (u) => R * 0.58 * keys([0, 0], [0.18, 0.5], [GROW_U, 1], [REL_U, 1], [0.88, 0.5], [0.95, 0], [1, 0])(u),
      color: 'primary', color2: 'core',
      alpha: keys([0, 0], [0.16, 0.12], [GROW_U, 0.34], [REL_U, 0.36], [0.86, 0.16], [0.93, 0], [1, 0]),
      glow: 1,
      p: { radius: 0.95, power: 2 },
    });
  }

  // ---- Salt grains: a 3D cloud spiralling in and settling onto the cavern walls, roof, spires and floor,
  // then blowing apart when the miniature cave releases.
  fx.sim<Cloud>({
    name: 'saltGrains',
    init: (rng) => ({ r: seeded(rng, MOTE_SLOTS) }),
    step() {},
    draw(s: Cloud, pen: Pen, t: number, io) {
      const n = Math.min(MOTE_SLOTS, Math.max(1, Math.round(grains * io.intensity * io.density)));
      const wind = io.wind;
      const grav = io.gravity;
      const floor = io.floor;
      for (let i = 0; i < n; i += 1) {
        const b = i * PER;
        const r0 = s.r[b]!; const r1 = s.r[b + 1]!; const r2 = s.r[b + 2]!; const r3 = s.r[b + 3]!;
        const r4 = s.r[b + 4]!; const r5 = s.r[b + 5]!; const r6 = s.r[b + 6]!; const r7 = s.r[b + 7]!;
        const sp = (i + 0.9 * r0) / n;
        const [tx, ty, tz] = cavernTarget(s.r, b, R, H, spireCount, stagCount, turn);
        const arr = Math.min(T1 + 0.04, Math.max(0.1, T0 + (T1 - T0) * sp + (r1 - 0.5) * 0.08));
        let live = true;
        let x = 0; let y = 0; let z = 0; let role: Role = 'primary'; let alpha = 1; let sizeMul = 1;
        let sprite: 'mote' | 'spark' | 'flare' = 'mote';
        if (t < arr) {
          const flight = Math.min(arr, Math.max(0.32, gather * (0.76 + 0.44 * r2)));
          const birth = arr - flight;
          if (t < birth) {
            live = false;
          } else {
            const u = clamp01((t - birth) / flight);
            const e = 1 - Math.pow(1 - u, 2.4);
            const ang = r3 * TAU;
            const cp = r4 * 2 - 1;
            const sn = Math.sqrt(Math.max(0, 1 - cp * cp));
            const rad = spread * R * (0.72 + 0.44 * r5);
            const bx = rad * sn * Math.cos(ang);
            const by = Math.max(0.06, cy + rad * cp * 0.55);
            const bz = rad * sn * Math.sin(ang);
            const rho0 = Math.hypot(bx, bz);
            const rho1 = Math.hypot(tx, tz);
            const th0 = Math.atan2(bz, bx);
            let dth = Math.atan2(tz, tx) - th0;
            if (dth > Math.PI) dth -= TAU;
            if (dth < -Math.PI) dth += TAU;
            const spin = swirl * motion * (r6 < 0.5 ? -1 : 1) * (0.55 + 0.45 * r7);
            const rho = rho0 + (rho1 - rho0) * e;
            const th = th0 + dth * e + spin * Math.pow(1 - e, 1.5);
            const bow = Math.sin(Math.PI * u);
            x = rho * Math.cos(th) + wind * 0.018 * R * bow;
            z = rho * Math.sin(th);
            y = by + (ty - by) * e - grav * 0.3 * R * bow;
            role = r6 < 0.18 ? 'core' : r6 < 0.44 ? 'primary' : r6 < 0.72 ? 'secondary' : r6 < 0.88 ? 'accent' : 'core';
            sizeMul = 0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, u * 1.7));
            sprite = r7 < 0.28 ? 'spark' : 'mote';
          }
        } else if (t < RELEASE) {
          const ph = r7 * TAU;
          const sh = motion * 0.014 * R;
          x = tx + Math.sin(t * 2.6 + ph) * sh;
          y = ty + Math.cos(t * 3.1 + ph * 1.3) * sh * 0.8;
          z = tz + Math.sin(t * 2.2 + ph * 0.7) * sh;
          const ang01 = Math.atan2(tz, tx) / TAU + 0.5;
          const wave = ((t - T0) * 0.55) % 1;
          const near = Math.abs(((ang01 - wave + 1.5) % 1) - 0.5) < 0.09;
          const tw = Math.sin(t * 3.2 + r6 * TAU);
          if (near || tw > 0.82) role = r7 < 0.55 ? 'core' : 'accent';
          else role = r6 < 0.14 ? 'core' : r6 < 0.4 ? 'primary' : r6 < 0.68 ? 'secondary' : r6 < 0.86 ? 'accent' : 'core';
          sizeMul = 0.86 + (near ? 0.3 : 0) + 0.1 * tw;
          sprite = r5 < 0.14 || near ? 'flare' : 'mote';
        } else {
          const e = clamp01((t - RELEASE) / (DURATION - RELEASE));
          if (e >= 1) {
            live = false;
          } else {
            const er = ease.outCubic(e);
            const dx = tx / R + (r3 - 0.5) * 0.7;
            const dy = ((ty - cy) / H) * 0.8 + 0.3 + (r4 - 0.5) * 0.5;
            const dz = tz / R + (r5 - 0.5) * 0.7;
            const dl = Math.hypot(dx, dy, dz) || 1;
            const reach = R * (0.5 + 0.55 * r2) * (0.8 + 0.2 * spread);
            x = tx + (dx / dl) * reach * er + wind * 0.015 * R * e * e;
            y = ty + (dy / dl) * reach * er - grav * 0.28 * R * e * e;
            z = tz + (dz / dl) * reach * er;
            role = r6 < 0.22 ? 'core' : r6 < 0.5 ? 'accent' : r6 < 0.78 ? 'primary' : 'secondary';
            sizeMul = Math.pow(1 - e, 0.65);
            if (soft) alpha = Math.pow(1 - e, 0.55);
            sprite = r7 < 0.35 ? 'spark' : 'mote';
          }
        }
        if (live) {
          if (floor && y < floor.y) y = floor.y + Math.min(R * 0.3, (floor.y - y) * 0.28);
          const size = grainBase * (0.7 + 0.55 * r3) * sizeMul;
          if (size > 1e-4 && alpha > 0.004) {
            if (sprite === 'flare') {
              pen.mark({ x, y, z, size: size * 1.5, sprite: 'flare', color: role, alpha, rot: r4 * TAU + t * 2.1, glow: 0.95, rand: r0 });
            } else if (sprite === 'spark') {
              pen.mark({ x, y, z, size, aspect: flat ? 1.5 : 1.8, sprite: 'spark', color: role, alpha, rot: r4 * TAU + t * 2.6, glow: 0.92, rand: r0 });
            } else {
              pen.mark({ x, y, z, size, sprite: 'mote', color: role, alpha, glow: 0.85, rand: r0 });
            }
          }
        }
      }
    },
  });

  // ---- Fine salt dust drifting through the volume around the cavern, so it sits in real depth.
  fx.field({
    name: 'saltDust', sprite: 'mote', at: 0.15, emit: 1.5,
    count: Math.max(1, Math.round((flat ? 110 : 220) * fx.intensity)),
    life: [0.8, 1.5],
    from3d: { shape: 'box', at: [0, H * 0.55, 0], w: R * 2.5, h: H * 1.15, d: R * 2.5 },
    speed: [0.03, 0.2], gravity: 0.85, gravityZ: 0.04, drag: 2.8,
    size: flat ? [0.016 * R, 0.03 * R] : [0.022 * R, 0.046 * R],
    sizeOver: keys([0, 0], [0.12, 1], [0.8, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 0.85], [0.75, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'accent'],
    glow: 0.82,
    flow: { strength: 0.2 * motion, z: 0.22 * motion, scale: 0.62 * R, scroll: 0.8 },
  });

  fx.sound('whoosh', { at: 0.08, volume: 0.3, pitch: 1.06 });
  fx.sound('shimmer', { at: T1, volume: 0.36, pitch: 1.18 });
  fx.sound('chime', { at: T1 + 0.14, volume: 0.28, pitch: 1.32 });
  fx.sound('wind', { at: RELEASE, volume: 0.26, pitch: 0.92 });
  if (!calm) fx.feel({ at: T1, zoom: 0.015 });
}

export default defineEffect({
  id: 'earth.salt-cavern',
  title: 'Salt particles form a miniature cavern',
  category: 'earth',
  use: 'Play on the ground when airborne salt grains swirl in and condense into a hollow miniature salt cave with hanging stalactites that briefly glints and then blows apart.',
  find: {
    en: ['salt particles form miniature cavern', 'salt grains build a tiny cave', 'salt dust swirls into a cavern', 'miniature salt cave forms', 'salt crystal grotto assembles', 'hollow salt cavern made of particles'],
    zh: ['盐粒聚成微型洞穴', '盐粒盘旋凝成小洞穴', '盐尘汇成迷你岩洞', '盐晶堆成小溶洞'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once', duration: DURATION, extent: 2.15, extentMax: 3.6, center: [0, 0.5],
  elemental: true, kind: 'motes', objects: [],
  params: {
    radius: { default: 1.04, min: 0.72, max: 1.32, about: 'Half-width of the cavern mouth in units.' },
    height: { default: 1.2, min: 0.85, max: 1.5, about: 'Height of the salt cavern roof in units.' },
    grains: { default: 500, min: 220, max: 640, about: 'Number of salt grains that fly in and build the cavern.' },
    grainSize: { default: 0.066, min: 0.05, max: 0.09, about: 'Half-size of each salt grain, in units.' },
    spires: { default: 9, min: 5, max: 14, about: 'Number of stalactites hanging inside and stalagmites rising from the floor.' },
    gather: { default: 1.05, min: 0.75, max: 1.35, about: 'Seconds a salt grain spends flying in from the outer cloud.' },
    spread: { default: 1.65, min: 1.35, max: 2.2, about: 'Radius of the outer salt cloud the grains start from, in cavern radii.' },
    swirl: { default: 2.2, min: 0.6, max: 3.6, about: 'Radians a grain turns around the cavern as it flies in.' },
  },
  variants: {
    grotto: {
      about: 'A tall blue-white salt grotto with many slender spires that gathers slowly.',
      colors: ['#cfe6ff', '#5a7fa8', '#f4fbff'], params: { radius: 1.12, height: 1.32, spires: 12, gather: 1.18, spread: 1.75 }, speed: 0.92,
    },
    pinkSalt: {
      about: 'A warm pink salt cave with chunky grains that spiral in tightly.',
      colors: ['#ffb3c1', '#a8485e', '#fff0f3'], params: { radius: 0.9, height: 0.96, grainSize: 0.072, swirl: 3.1, grains: 380 }, speed: 1.05,
    },
    flurry: {
      about: 'A fast blizzard of fine salt grains builds a broad spired cavern in a hurry.',
      params: { radius: 0.86, grains: 620, grainSize: 0.052, gather: 0.82, spread: 2.1, swirl: 1.25, spires: 11 }, speed: 1.14,
    },
    crusted: {
      about: 'A low, thick-crusted ochre salt cave that rises heavily from a close cloud.',
      colors: ['#e6d3a3', '#8a6d3f', '#fff6d6'], params: { radius: 1.18, height: 0.9, spires: 6, grainSize: 0.08, gather: 1.3, spread: 1.42, swirl: 0.9, grains: 300 }, speed: 0.86,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
