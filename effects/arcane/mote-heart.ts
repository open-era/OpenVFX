import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'radius' | 'count' | 'moteSize' | 'gather' | 'spread' | 'depth' | 'swirl' | 'sparks';

const DURATION = 3.2;
const CY = 0.14;
const TRACE_START = 0.45;
const TRACE_DUR = 1.2;
const TRACE_END = TRACE_START + TRACE_DUR;
const BEAT1 = 1.8;
const BEAT2 = 2.06;
const RELEASE = 2.5;
const MOTE_SLOTS = 800;
const SPARK_SLOTS = 260;
const PER = 8;

/** Normalised heart contour point at s 0..1: bottom tip, round the left lobe, the notch, the right lobe, back to the tip. */
function contour(s: number): [number, number] {
  const a = Math.PI + s * TAU;
  const sn = Math.sin(a);
  const x = sn * sn * sn;
  const y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.6) / 16.5;
  return [x, y];
}

function heartPoint(s: number, scale: number): [number, number] {
  const [x, y] = contour(s);
  return [x * scale, CY * scale + y * scale];
}

function rimPoint(s: number, scale: number, depth: number): [number, number, number] {
  const [x, y] = contour(s);
  const rho = x * x + y * y;
  return [x * scale, CY * scale + y * scale, depth * scale * (0.55 - 0.85 * rho)];
}

// The double beat of a heart: lub at BEAT1, dub at BEAT2, settled before the release.
const beatT = keys([0, 0], [TRACE_END, 0], [BEAT1, 1], [BEAT1 + 0.16, 0.14], [BEAT2, 0.95], [BEAT2 + 0.18, 0.18], [2.42, 0], [DURATION, 0]);
const beat = (u: number): number => beatT(u * DURATION);

const trace = keys([0, 0], [TRACE_START / DURATION, 0], [TRACE_END / DURATION, 1], [1, 1]);
const erase = keys([0, 0], [RELEASE / DURATION, 0], [(RELEASE + 0.36) / DURATION, 1], [1, 1]);

interface Cloud { r: Float64Array }

function seeded(rng: RngLike, slots: number): Float64Array {
  const r = new Float64Array(slots * PER);
  for (let i = 0; i < r.length; i++) r[i] = rng.next();
  return r;
}

/** Shared builder; `calm` is the reduced-motion version: less swirl and bob, no camera zoom. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, count, moteSize, gather, spread, depth, swirl, sparks } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const motion = calm ? 0.38 : 1;
  const chunk = flat ? 1 + (Math.max(1, fx.look.chunk) - 1) * 0.6 : 1;
  const sparkBase = moteSize * R;

  // ---- The heart outline: two ribbons drawn on along the heart as the motes arrive, pulsing with the beats.
  const heartScale = (u: number): number => R * (1 + 0.045 * beat(u));
  fx.ribbon({
    name: 'heartLine', at: 0, dur: DURATION, segments: 64,
    path: (s, u) => heartPoint(s, heartScale(u)),
    head: trace, tail: erase,
    width: (u) => R * 0.34 * chunk * (0.72 + 0.42 * beat(u)) * Math.min(1, trace(u) * 24) * (1 - erase(u)),
    taper: (q) => 0.42 + 0.58 * Math.sqrt(Math.max(0, Math.sin(Math.PI * q))),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    alpha: soft ? 0.52 : 1, glow: 0.78,
  });
  fx.ribbon({
    name: 'heartLine', at: 0, dur: DURATION, segments: 64,
    path: (s, u) => heartPoint(s, heartScale(u)),
    head: trace, tail: erase,
    width: (u) => R * 0.12 * chunk * (0.86 + 0.3 * beat(u)) * Math.min(1, trace(u) * 24) * (1 - erase(u)),
    taper: (q) => 0.5 + 0.5 * Math.sqrt(Math.max(0, Math.sin(Math.PI * q))),
    color: ['core', 'accent', 'primary', 'accent', 'core'],
    alpha: 1, glow: 0.9,
  });
  if (soft) {
    const haloAlpha = keys([0, 0], [TRACE_START / DURATION, 0], [(TRACE_START + 0.6) / DURATION, 0.58],
      [TRACE_END / DURATION, 0.72], [RELEASE / DURATION, 0.66], [(RELEASE + 0.58) / DURATION, 0], [1, 0]);
    fx.shape(glow, {
      name: 'heartLine', at: 0, dur: DURATION, pos: [0, CY * R],
      size: (u) => R * (1.45 + 0.28 * beat(u) + 0.16 * (1 - trace(u))),
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: (u) => haloAlpha(u) * (0.74 + 0.26 * beat(u)),
      glow: 1, p: { radius: 1, power: 2.15 },
    });
  }

  // ---- Motes: a 3D cloud swirling in through space and settling onto the rim of the heart.
  fx.sim<Cloud>({
    name: 'motes',
    init: (rng) => ({ r: seeded(rng, MOTE_SLOTS) }),
    step() {},
    draw(s: Cloud, pen: Pen, t: number, io) {
      const n = Math.min(MOTE_SLOTS, Math.max(1, Math.round(count * io.intensity * io.density)));
      const cyw = CY * R;
      const wind = io.wind;
      const grav = io.gravity;
      const floor = io.floor;
      for (let i = 0; i < n; i++) {
        const b = i * PER;
        const r0 = s.r[b]!; const r1 = s.r[b + 1]!; const r2 = s.r[b + 2]!; const r3 = s.r[b + 3]!;
        const r4 = s.r[b + 4]!; const r5 = s.r[b + 5]!; const r6 = s.r[b + 6]!; const r7 = s.r[b + 7]!;
        const sp = (i + 0.9 * r0) / n;
        const [nx, ny] = contour(sp);
        const rho2 = nx * nx + ny * ny;
        const tx = nx * R;
        const ty = ny * R;
        const tz = depth * R * (0.55 - 0.85 * rho2);
        const arr = Math.min(TRACE_END + 0.06, Math.max(0.08, TRACE_START + TRACE_DUR * sp + (r1 - 0.5) * 0.09));
        let live = true;
        let x = 0; let y = 0; let z = 0; let role: Role = 'primary'; let alpha = 1; let sizeMul = 1;
        if (t < arr) {
          const flight = Math.min(arr, Math.max(0.34, gather * (0.78 + 0.42 * r2)));
          const birth = arr - flight;
          if (t < birth) {
            live = false;
          } else {
            const u = clamp01((t - birth) / flight);
            const e = 1 - Math.pow(1 - u, 2.4);
            const ang = r3 * TAU;
            const cp = r4 * 2 - 1;
            const sn = Math.sqrt(Math.max(0, 1 - cp * cp));
            const rad = spread * R * (0.72 + 0.42 * r5);
            const bx = rad * sn * Math.cos(ang);
            const by = rad * cp * 0.9;
            const bz = rad * sn * Math.sin(ang) * 0.85;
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
            y = cyw + by + (ty - by) * e - grav * 0.3 * R * bow;
            role = r6 < 0.18 ? 'accent' : r6 < 0.42 ? 'primary' : r6 < 0.72 ? 'secondary' : r6 < 0.88 ? 'core' : 'accent';
            sizeMul = 0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, u * 1.7));
          }
        } else if (t < RELEASE) {
          const bt = beatT(t);
          const sc = R * (1 + 0.045 * bt);
          const ph = r7 * TAU;
          x = nx * sc + Math.sin(t * 3.1 + ph) * 0.014 * R * motion;
          y = cyw + ny * sc + Math.cos(t * 2.3 + ph * 1.3) * 0.02 * R * motion * (1 + 0.5 * bt);
          z = depth * sc * (0.55 - 0.85 * rho2) + Math.sin(t * 2.7 + ph * 0.7) * 0.045 * R * (0.45 + 0.55 * motion);
          const wave = ((t - TRACE_START) * 0.82) % 1;
          const near = Math.abs(((sp - wave + 1.5) % 1) - 0.5) < 0.075;
          if (bt > 0.55) role = r6 < 0.52 ? 'core' : r6 < 0.86 ? 'accent' : 'primary';
          else if (near) role = r6 < 0.62 ? 'core' : 'accent';
          else role = r6 < 0.17 ? 'core' : r6 < 0.45 ? 'accent' : r6 < 0.76 ? 'primary' : 'secondary';
          sizeMul = 0.86 + 0.28 * bt + 0.1 * Math.sin(t * 5 + ph);
        } else {
          const e = clamp01((t - RELEASE) / (DURATION - RELEASE));
          if (e >= 1) {
            live = false;
          } else {
            const er = ease.outCubic(e);
            const ox = nx + (r3 - 0.5) * 0.3;
            const oy = ny + 0.24 + (r4 - 0.5) * 0.3;
            const oz = (0.55 - 0.85 * rho2) + (r5 - 0.5) * 0.7;
            const ol = Math.hypot(ox, oy, oz) || 1;
            const reach = R * (0.45 + 0.5 * r2) * (0.85 + 0.15 * spread);
            x = tx + (ox / ol) * reach * er + wind * 0.015 * R * e * e;
            y = cyw + ty + (oy / ol) * reach * er - grav * 0.28 * R * e * e;
            z = tz + (oz / ol) * reach * er;
            role = r6 < 0.25 ? 'core' : r6 < 0.58 ? 'accent' : r6 < 0.84 ? 'primary' : 'secondary';
            sizeMul = Math.pow(1 - e, 0.65);
            if (soft) alpha = Math.pow(1 - e, 0.55);
          }
        }
        if (live) {
          if (floor && y < floor.y) y = floor.y + Math.min(R * 0.3, (floor.y - y) * 0.28);
          const size = moteSize * R * (0.7 + 0.55 * r3) * sizeMul;
          if (size > 1e-4 && alpha > 0.004) {
            pen.mark({ x, y, z, size, sprite: 'mote', color: role, alpha, glow: 0.85, rand: r0 });
          }
        }
      }
    },
  });

  // ---- Sparks shed from the rim on each beat and thrown off in 3D when the heart releases.
  fx.sim<Cloud>({
    name: 'sparks',
    init: (rng) => ({ r: seeded(rng, SPARK_SLOTS) }),
    step() {},
    draw(s: Cloud, pen: Pen, t: number, io) {
      const n = Math.min(SPARK_SLOTS, Math.max(1, Math.round(sparks * io.intensity * io.density)));
      for (let i = 0; i < n; i++) {
        const b = i * PER;
        const r0 = s.r[b]!; const r1 = s.r[b + 1]!; const r2 = s.r[b + 2]!; const r3 = s.r[b + 3]!;
        const r4 = s.r[b + 4]!; const r5 = s.r[b + 5]!; const r6 = s.r[b + 6]!; const r7 = s.r[b + 7]!;
        const cls = r0 < 0.28 ? 1 : r0 < 0.56 ? 2 : 3;
        const emit = cls === 1 ? BEAT1 + 0.02 + r1 * 0.14 : cls === 2 ? BEAT2 + 0.02 + r1 * 0.12 : RELEASE + r1 * 0.05;
        const age = t - emit;
        const life = cls === 3 ? 0.34 + 0.3 * r2 : 0.5 + 0.45 * r2;
        if (age >= 0 && age < life) {
          const u = age / life;
          const [nx, ny] = contour(r3);
          const rho2 = nx * nx + ny * ny;
          const [tx, ty, tz] = rimPoint(r3, R, depth);
          const dx = nx + (r4 - 0.5) * 0.7;
          const dy = ny + 0.3 + (r5 - 0.5) * 0.6;
          const dz = (0.55 - 0.85 * rho2) * 0.9 + (r6 - 0.5) * 1.1;
          const dl = Math.hypot(dx, dy, dz) || 1;
          const spd = R * (cls === 3 ? 1.1 + 0.9 * r7 : 0.55 + 0.85 * r7);
          const drag = cls === 3 ? 1.9 : 2.6;
          const travel = spd * (1 - Math.exp(-drag * age)) / drag;
          let x = tx + (dx / dl) * travel + io.wind * 0.02 * age * age;
          let y = ty + (dy / dl) * travel + (0.34 - 0.32 * io.gravity) * age * R;
          const z = tz + (dz / dl) * travel;
          if (io.floor && y < io.floor.y) y = io.floor.y + Math.min(R * 0.25, (io.floor.y - y) * 0.3);
          const pop = Math.min(1, age / 0.05);
          const shrink = Math.pow(1 - u, 0.6);
          const size = sparkBase * (0.55 + 0.5 * r5) * pop * shrink;
          const alpha = soft ? Math.min(1, age / 0.04) * Math.pow(1 - u, 0.5) : 1;
          if (size > 1e-4 && alpha > 0.004) {
            const flare = r6 < 0.34;
            const role: Role = u < 0.26 ? (r7 < 0.5 ? 'core' : 'accent')
              : u < 0.6 ? (r7 < 0.55 ? 'accent' : 'primary') : (r7 < 0.55 ? 'primary' : 'secondary');
            if (flare) {
              pen.mark({ x, y, z, size: size * 1.5, sprite: 'flare', color: role, alpha, rot: r4 * TAU + age * 2.4, glow: 0.95, rand: r0 });
            } else {
              pen.mark({ x, y, z, size, aspect: flat ? 1.5 : 1.9, sprite: 'spark', color: role, alpha,
                rot: Math.atan2(dy, dx), glow: 0.95, rand: r0 });
            }
          }
        }
      }
    },
  });

  // ---- Drifting dust in the volume around the heart, so the gather happens through space and not in a plane.
  fx.field({
    name: 'dust', sprite: 'mote', at: 0.2, count: Math.max(1, Math.round((flat ? 120 : 230) * fx.intensity)), emit: 1.1,
    life: [0.85, 1.35],
    from3d: { shape: 'sphere', at: [0, CY * R, 0], r: R * (0.62 + 0.36 * spread) },
    speed: [0.04, 0.26], gravity: 1.1, gravityZ: 0.03, drag: 4.2,
    size: flat ? [0.014 * R, 0.028 * R] : [0.022 * R, 0.046 * R],
    sizeOver: keys([0, 0], [0.1, 1], [0.8, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 0.9], [0.78, 0.9], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'primary'],
    glow: 0.85, flow: { strength: 0.22 * motion, z: 0.14 * motion, scale: 0.62 * R, scroll: 0.85 },
  });

  fx.sound('shimmer', { at: 0.1, volume: 0.3, pitch: 1.16 });
  fx.sound('chime', { at: TRACE_END, volume: 0.42, pitch: 1.24 });
  fx.sound('pop', { at: RELEASE, volume: 0.24, pitch: 0.96 });
  if (!calm) fx.feel({ at: BEAT1, zoom: 0.016 });
}

export default defineEffect({
  id: 'arcane.mote-heart',
  title: 'Motes gather into a heart',
  category: 'arcane',
  use: 'Play over a character when a charm or spell draws drifting motes through the air into a glowing heart outline that beats and then scatters.',
  find: {
    en: ['particles form glowing heart outline', 'motes gather into a heart', 'glowing heart outline of light', 'dust swirls into a heart shape', 'heart sigil formed by particles', 'light motes outline a heart'],
    zh: ['粒子汇聚成发光心形轮廓', '光点凝成发光爱心', '尘埃勾勒心形轮廓', '粒子汇聚成心', '发光心形法阵'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: DURATION, extent: 2.25, extentMax: 3.3, center: [0, 0.12],
  elemental: true, kind: 'motes', objects: [],
  params: {
    radius: { default: 1, min: 0.72, max: 1.32, about: 'Half-width of the glowing heart outline in units.' },
    count: { default: 420, min: 220, max: 660, about: 'Number of motes that fly in and form the outline.' },
    moteSize: { default: 0.062, min: 0.042, max: 0.09, about: 'Half-size of the motes along the rim, in units.' },
    gather: { default: 1.15, min: 0.8, max: 1.5, about: 'Seconds a mote spends flying in from the outer cloud.' },
    spread: { default: 1.55, min: 1.15, max: 2, about: 'Radius of the outer cloud the motes start from, in heart radii.' },
    depth: { default: 0.8, min: 0.25, max: 1.1, about: 'How far the heart rim and the cloud bow in depth.' },
    swirl: { default: 2.3, min: 0.6, max: 3.6, about: 'Radians a mote turns around the heart as it flies in.' },
    sparks: { default: 120, min: 50, max: 200, about: 'Sparkles shed from the rim on each beat and at the release.' },
  },
  variants: {
    ruby: {
      about: 'A classic ruby heart that gathers fast with broad warm glints and extra sparks.',
      colors: ['#ff3b6b', '#9c1147', '#ffe0e8'], params: { radius: 1.06, gather: 0.95, spread: 1.42, sparks: 160 }, speed: 1.06,
    },
    blossom: {
      about: 'A pale pink blossom heart whose motes spiral in slowly from far away.',
      colors: ['#ff9ad0', '#b2418f', '#fff2fa'], params: { radius: 0.86, spread: 1.92, swirl: 1.15, gather: 1.4, depth: 0.92, sparks: 150 }, speed: 0.9,
    },
    blaze: {
      about: 'A hot ember-orange heart with a wide swirling cloud and plentiful sparks.',
      colors: ['#ff6a1f', '#a82a12', '#ffe36b'], params: { radius: 1.18, swirl: 3.4, depth: 1, count: 300, sparks: 180 }, speed: 1.15,
    },
    midnight: {
      about: 'A cool blue-violet heart with many fine motes drifting in from a broad cloud.',
      colors: ['#7fd0ff', '#3a3aa6', '#e8fbff'], params: { radius: 0.92, spread: 1.95, gather: 0.92, count: 620, moteSize: 0.07, swirl: 1.6 }, speed: 1.05,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
