import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Pen, RngLike, Role, SimIo, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { wreathBloom, wreathFlame } from '../../shapes/wreath-flame-race.ts';

type Params = 'count' | 'petals' | 'radius' | 'bloomSize' | 'laps' | 'flame' | 'tail' | 'rise' | 'embers';

/** One loop: 2 s is a whole number of drawings in the stepped themes (30 at 15 fps, 24 at 12 fps). */
const SPAN = 2;
/** Floats stored per analytic particle slot. */
const SLOT = 11;

function unit3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/** Seeded per-slot constants for the analytic particle sims: [phase, life, size, aspect, out, z, lag, rise, lean, density, rand]. */
function makeSlots(rng: RngLike, n: number, lifeMin: number, lifeMax: number): Float32Array {
  const out = new Float32Array(n * SLOT);
  for (let j = 0; j < n; j += 1) {
    const o = j * SLOT;
    out[o] = ((j + rng.next() * 0.8) / n) * SPAN;
    out[o + 1] = rng.range(lifeMin, lifeMax);
    out[o + 2] = rng.range(0.72, 1.18);
    out[o + 3] = rng.range(1.05, 1.85);
    out[o + 4] = rng.range(0.35, 1);
    out[o + 5] = rng.range(-1, 1);
    out[o + 6] = rng.range(0.66, 1.34);
    out[o + 7] = rng.range(0.55, 1.35);
    out[o + 8] = rng.range(-1, 1);
    out[o + 9] = rng.next();
    out[o + 10] = rng.next();
  }
  return out;
}

function build(fx: Fx<Params>): void {
  const { count, petals, radius, bloomSize, laps: lapsRaw, flame, tail, rise, embers } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const solid = fx.look.solid;
  const laps = lapsRaw >= 2 ? 3 : 1;
  const R = radius * k;
  const tube = 0.15 * k;
  const n = Math.min(14, Math.max(5, Math.round(count * k)));
  const startA = fx.rand.range(0, TAU);
  const bandPhase = fx.rand.range(0, TAU);
  const crestPhase = fx.rand.range(0, TAU);
  const auraPhase = fx.rand.range(0, TAU);
  const omega = (TAU * laps) / SPAN;
  const arc = clamp01(tail);
  const lagBase = (arc * 1.85) / laps;
  const closeSize = keys([0, 1], [0.34, 0], [1, 0]);
  const closeOut = { size: closeSize, alpha: closeSize };

  const onRing = (a: number, r: number, z: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  const wave = (u: number, ph: number): number => Math.sin(TAU * u + ph);
  const bandZ = (a: number, u: number): number => tube * 0.42 * Math.sin(4 * a + bandPhase + 0.55 * wave(u, bandPhase * 0.7));
  const bandR = (a: number, u: number): number => R + tube * 0.48 * Math.sin(8 * a + bandPhase * 1.7 + 0.6 + 0.5 * wave(u, bandPhase));
  const zRace = (a: number): number => tube * 0.9 * Math.sin(4 * a + bandPhase + 1.35);

  // ---- Soft aura behind the wreath: only in soft themes, where a smooth halo is not drawn as see-through paint.
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'glow', pos: [0, 0, -0.08 * k],
      size: (u) => R * 1.45 * (0.97 + 0.03 * Math.sin(TAU * 2 * u + auraPhase)),
      color: 'secondary', color2: 'primary',
      alpha: (u) => 0.2 + 0.07 * Math.sin(TAU * 2 * u + auraPhase), glow: 0.6,
      close: { size: closeSize, alpha: keys([0, 1], [0.6, 0], [1, 0]) },
    });
  }

  // ---- Wrought band: two twisted vines and tucked leaves. Every ribbon is one draw run.
  fx.ribbon({
    name: 'wreath', segments: 44, width: 0.2 * k, taper: () => 1, color: ['secondary', 'primary', 'secondary'],
    alpha: 1, glow: 0.12, close: closeOut,
    path: (s, u) => {
      const a = startA + TAU * s;
      return onRing(a, bandR(a, u) * (1 + 0.012 * wave(u, bandPhase)), bandZ(a, u));
    },
  });
  fx.ribbon({
    name: 'wreath', segments: 40, width: 0.135 * k, taper: () => 1, color: ['primary', 'secondary', 'primary'],
    alpha: 1, glow: 0.1, close: closeOut,
    path: (s, u) => {
      const a = startA + TAU * s;
      return onRing(a, 2 * R - bandR(a, u) * (1 + 0.012 * wave(u, bandPhase)), -bandZ(a, u));
    },
  });
  for (let i = 0; i < n; i += 1) {
    const gapA = startA + (i + 0.5) * TAU / n;
    for (const inner of [false, true]) {
      const offA = gapA + fx.rand.range(-0.16, 0.16) * TAU / n;
      const bAng = (inner ? -1 : 1) * fx.rand.range(0.5, 1.05);
      const baseRad = R + tube * Math.cos(bAng) * 0.8;
      const baseZ = tube * Math.sin(bAng) * 0.8;
      const dir = inner ? -1 : 1;
      const len = (inner ? 0.26 + 0.36 * bloomSize : 0.42 + 0.6 * bloomSize) * k;
      const cur = fx.rand.range(-0.55, 0.55);
      const zTilt = fx.rand.range(-0.34, 0.34) * k;
      const lw = (0.11 + 0.24 * bloomSize) * k * (inner ? 0.82 : 1);
      fx.ribbon({
        name: 'wreath', segments: 7, width: lw, taper: (q) => Math.pow(Math.sin(Math.PI * q), 0.75) * (0.85 + 0.15 * q),
        color: inner ? ['secondary', 'accent', 'secondary'] : ['secondary', 'primary', 'secondary'],
        alpha: 1, glow: 0.1, close: closeOut,
        path: (s, u) => {
          const r = baseRad + dir * len * s;
          const a = offA + cur * s * s * dir + 0.05 * Math.sin(TAU * u + offA * 2) * s;
          const z = baseZ + zTilt * s + (0.06 + 0.05 * Math.sin(TAU * u + offA * 3)) * k * Math.sin(Math.PI * s);
          return onRing(a, r, z);
        },
      });
    }
  }

  // ---- The racing fire band: a comet wrapping the band behind the moving front.
  const firePath = (s: number, u: number, dz: number): Vec3 => {
    const phi = startA + TAU * laps * u;
    const a = phi + TAU * arc * (s - 1);
    return onRing(a, R + 0.03 * k, zRace(a) + dz * k);
  };
  fx.ribbon({
    name: 'fireBand', segments: 46,
    width: (u) => (0.17 + 0.11 * flame) * k * (0.92 + 0.08 * Math.sin(TAU * 2 * u + crestPhase)),
    taper: (q) => 0.08 + 0.92 * Math.pow(q, 1.45),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: 1, glow: 0.8, close: closeOut,
    path: (s, u) => firePath(s, u, 0.06),
  });
  if (fx.look.edge > 0.2) {
    fx.ribbon({
      name: 'fireBand', segments: 46,
      width: (u) => (0.3 + 0.16 * flame) * k * (0.92 + 0.08 * Math.sin(TAU * 2 * u + crestPhase)),
      taper: (q) => 0.14 + 0.86 * Math.pow(q, 1.3),
      color: ['secondary', 'accent', 'primary'],
      alpha: 0.32, glow: 1, close: { size: closeSize, alpha: keys([0, 1], [0.34, 0], [1, 0]) },
      path: (s, u) => firePath(s, u, 0.02),
    });
  }

  // ---- Blossoms set on the tube of the wreath, alternating front and back.
  const petalCount = Math.round(petals);
  for (let i = 0; i < n; i += 1) {
    const jitter = i === 0 ? 0 : fx.rand.range(-0.16, 0.16) * TAU / n;
    const a = startA + i * TAU / n + jitter;
    const b = (i % 2 ? 1 : -1) * fx.rand.range(0.55, 1.05);
    const rad = R + tube * Math.cos(b) * 0.92;
    const zB = tube * Math.sin(b) * 0.92;
    const size = bloomSize * k * (i % 2 ? 0.86 : 1) * fx.rand.range(0.93, 1.09) * (1 + 0.08 * Math.cos(b));
    const tilt = fx.rand.range(-0.45, 0.45);
    const swayP = fx.rand.range(0, TAU);
    const heartR = fx.rand.range(0.2, 0.25);
    const plump = fx.rand.range(0.95, 1.1);
    const norm = unit3(0.42 * Math.cos(b) * Math.cos(a), 0.42 * Math.cos(b) * Math.sin(a), 1 + 0.42 * Math.sin(b));
    fx.shape(wreathBloom, {
      name: 'blooms', pos: [Math.cos(a) * rad, Math.sin(a) * rad, zB],
      facing: norm, rot: (u) => a + Math.PI / 2 + tilt + (calm ? 0.04 : 0.1) * Math.sin(TAU * u + swayP),
      size: (u) => size * (0.97 + 0.045 * Math.sin(TAU * 2 * u + swayP)),
      color: i % 2 ? 'accent' : 'primary', color2: i % 2 ? 'primary' : 'secondary', color3: 'core',
      glow: 0.16, p: { petals: petalCount, heart: heartR, plump },
      close: closeOut,
    });
  }

  // ---- Crest: the flame head itself rides the front as a shape, so it never drifts off its path.
  const crestW: Curve = (u) => 0.34 * k * flame * (0.9 + 0.1 * Math.sin(TAU * 2 * u + crestPhase));
  const crestH: Curve = (u) => 0.72 * k * flame * (0.9 + 0.12 * Math.sin(TAU * 3 * u + crestPhase * 1.7));
  fx.shape(wreathFlame, {
    name: 'flames',
    pos: (u): Vec3 => {
      const phi = startA + TAU * laps * u;
      const r = R + 0.08 * k;
      return [Math.cos(phi) * r, Math.sin(phi) * r, zRace(phi) + 0.18 * k];
    },
    rot: (u) => {
      const phi = startA + TAU * laps * u;
      const lean = 0.42 * flame;
      return Math.atan2(lean * Math.sin(phi), 1 + lean * Math.cos(phi));
    },
    size: [crestW, crestH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.95,
    p: { curl: calm ? 0.35 : 0.75 * flame, core: 0.9 },
    close: closeOut,
  });

  fx.light({
    name: 'glow', color: 'primary',
    intensity: (u) => 0.85 + 0.25 * Math.sin(TAU * 2 * u + auraPhase),
    radius: R * 2.9,
  });

  // ---- Flame tongues: analytic slots trailing behind the racing front around the wreath tube.
  const tongueCount = Math.max(10, Math.round(48 * SPAN * fx.intensity));
  const baseTongue = 0.2 * k * flame;
  const tongueSize = keys([0, 0], [0.16, 1], [0.56, 0.88], [1, 0]);
  const tongueLift = (rise * 0.68) / 2.2;
  fx.sim({
    name: 'flames', facing: 'upright',
    init: (rng: RngLike): Float32Array => makeSlots(rng, tongueCount, 0.26, 0.92),
    step() {},
    draw(state: Float32Array, pen: Pen, t: number, io: SimIo) {
      const ts = io.stopped ? t - io.sinceStop : t;
      const since = io.stopped ? io.sinceStop : 0;
      const front = startA + omega * t;
      const dens = io.density;
      const lift = tongueLift * io.gravity;
      const wind = io.wind;
      const fy = io.floor ? io.floor.y : -Infinity;
      const tFlick = calm ? 0.35 : 1;
      for (let j = 0; j < tongueCount; j += 1) {
        const o = j * SLOT;
        const ph = state[o]!;
        const life = state[o + 1]!;
        const a0 = (((ts - ph) % SPAN) + SPAN) % SPAN;
        const age = a0 + since;
        const u = age / life;
        const fade = age < life ? Math.min(1, u / 0.12) * Math.pow(Math.max(0, 1 - u), 0.85) * 0.94 : 0;
        if (state[o + 9]! <= dens && fade > 0.003) {
          const theta = front - omega * lagBase * state[o + 6]! * age;
          const wob = 0.028 * k * flame * tFlick * Math.sin(t * 9 + state[o + 10]! * 23 + age * 5);
          const rad = R + 0.03 * k + state[o + 4]! * 0.17 * k * flame * (0.45 + age) + wob;
          const up = lift * state[o + 7]! * k * (1 - Math.exp(-2.2 * age));
          const x = Math.cos(theta) * rad + 0.38 * wind * age * age * k;
          const y = Math.max(fy, Math.sin(theta) * rad + up);
          const z = zRace(theta) + (0.08 + 0.26 * (0.5 + 0.5 * state[o + 5]!) * (0.5 + age)) * flame * k + 0.03 * k * tFlick * Math.sin(t * 7 + state[o + 10]! * 17);
          const role: Role = u < 0.16 ? 'core' : u < 0.42 ? 'accent' : u < 0.72 ? 'primary' : 'secondary';
          const alpha = solid > 0 ? Math.pow(fade, 1 - solid) : fade;
          const flatS = solid > 0 ? Math.pow(fade, solid * 0.5) : 1;
          const rot = theta + Math.PI / 2 + state[o + 8]! * 0.45 * u + 0.18 * tFlick * Math.sin(t * 6 + state[o + 10]! * 31);
          pen.mark({
            x, y, z, size: baseTongue * state[o + 2]! * tongueSize(u) * flatS,
            aspect: state[o + 3]! * (0.88 + 0.32 * Math.min(1, age * 2.2)),
            sprite: 'spark', color: role, alpha, rot, glow: 0.85, rand: state[o + 10]!,
          });
        }
      }
    },
  });

  // ---- Embers: streaks shed from the fire, flung outward and lifted as they cool.
  const emberCount = Math.max(8, Math.round(embers * SPAN * fx.intensity));
  const baseEmber = 0.075 * k * (0.8 + 0.2 * flame);
  const emberSize = keys([0, 0.5], [0.16, 1], [0.72, 0.72], [1, 0.08]);
  const emberLift = (rise * 0.62) / 1.5;
  fx.sim({
    name: 'embers', facing: 'upright',
    init: (rng: RngLike): Float32Array => makeSlots(rng, emberCount, 0.55, 1.35),
    step() {},
    draw(state: Float32Array, pen: Pen, t: number, io: SimIo) {
      const ts = io.stopped ? t - io.sinceStop : t;
      const since = io.stopped ? io.sinceStop : 0;
      const front = startA + omega * t;
      const dens = io.density;
      const lift = emberLift * io.gravity;
      const wind = io.wind;
      const fy = io.floor ? io.floor.y : -Infinity;
      for (let j = 0; j < emberCount; j += 1) {
        const o = j * SLOT;
        const ph = state[o]!;
        const life = state[o + 1]!;
        const a0 = (((ts - ph) % SPAN) + SPAN) % SPAN;
        const age = a0 + since;
        const u = age / life;
        const fade = age < life ? Math.min(1, u / 0.08) * Math.pow(Math.max(0, 1 - u), 1.25) * 0.96 : 0;
        if (state[o + 9]! <= dens && fade > 0.003) {
          const theta = front - omega * lagBase * 1.15 * state[o + 6]! * age;
          const outR = state[o + 4]! * 1.05 * k * (1 - Math.exp(-1.35 * age)) / 1.35;
          const rad = R + 0.03 * k + outR;
          const up = lift * state[o + 7]! * k * (1 - Math.exp(-1.5 * age));
          const x = Math.cos(theta) * rad + 0.72 * wind * age * age * k;
          const y = Math.max(fy, Math.sin(theta) * rad + up);
          const z = zRace(theta) + (0.14 + 0.55 * age) * flame * k * (0.55 + 0.45 * state[o + 5]!);
          const role: Role = u < 0.22 ? 'core' : u < 0.5 ? 'accent' : u < 0.8 ? 'primary' : 'secondary';
          const alpha = solid > 0 ? Math.pow(fade, 1 - solid) : fade;
          const flatS = solid > 0 ? Math.pow(fade, solid * 0.5) : 1;
          const rot = theta + Math.PI / 2 + state[o + 8]! * 1.1 * u;
          pen.mark({
            x, y, z, size: baseEmber * state[o + 2]! * emberSize(u) * flatS,
            aspect: state[o + 3]! * 1.55 * (0.8 + 0.3 * u),
            sprite: 'spark', color: role, alpha, rot, glow: 1, rand: state[o + 10]!,
          });
        }
      }
    },
  });

  fx.sound('fire', { loop: true, volume: 0.3, pitch: 1.05 });
}

export default defineEffect({
  id: 'fire.wreath-flame-race',
  title: 'Racing flame wreath',
  category: 'fire',
  use: 'Play over a spellbound character or shrine as a wreath of blossoms carries a racing band of flame around its ring.',
  find: {
    en: ['fire racing around flower wreath', 'burning flower wreath', 'flaming wreath ring', 'fire running around blossoms', 'ring of flowers with racing fire'],
    zh: ['火焰绕着花环奔跑', '燃烧的花环', '火环花环', '围绕花朵奔跑的火焰', '花环火圈'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: SPAN,
  release: 0.5,
  extent: 2.45,
  extentMax: 3.9,
  kind: 'orbit',
  objects: ['wreath', 'blooms'],
  elemental: true,
  params: {
    count: { default: 8, min: 6, max: 9, about: 'Number of blossoms spaced around the wreath.' },
    petals: { default: 5, min: 4, max: 8, about: 'Petals on each blossom.' },
    radius: { default: 1.5, min: 1.15, max: 1.85, about: 'Radius of the wreath ring in units.' },
    bloomSize: { default: 0.48, min: 0.34, max: 0.58, about: 'Half-size of each blossom in units.' },
    laps: { default: 1, min: 1, max: 3, about: 'Laps the racing flame front runs around the wreath each loop: 1 or 3 whole laps.' },
    flame: { default: 1, min: 0.55, max: 1.5, about: 'Scale of the racing flame band, crest and tongues.' },
    tail: { default: 0.55, min: 0.25, max: 0.9, about: 'Share of the ring the comet tail trails behind the racing front.' },
    rise: { default: 1.8, min: 0.6, max: 3.2, about: 'Upward buoyancy of the flame tongues and embers.' },
    embers: { default: 34, min: 12, max: 64, about: 'Embers shed per second.' },
  },
  variants: {
    blueWisp: {
      about: 'A cold blue spirit fire circles a pale wreath in one slow lap.',
      colors: ['#4fb8e8', '#2a3f9e', '#9fe9ff', '#f0fdff'],
      params: { count: 7, laps: 1, flame: 0.9, rise: 1.5, tail: 0.5, embers: 26 },
    },
    roseGarden: {
      about: 'A dense wreath of big pink roses with a gentle rosy flame that runs slowly around.',
      colors: ['#ff7fb2', '#8f2a58', '#ffc2dc', '#fff4ef'],
      params: { count: 9, bloomSize: 0.58, petals: 7, laps: 1, flame: 0.82, tail: 0.75, rise: 1.2, embers: 22 },
    },
    wildfire: {
      about: 'A fast roaring orange blaze whips three laps around an autumn wreath with heavy embers.',
      colors: ['#ff8a22', '#a3270c', '#ffd35a', '#fff7dc'],
      params: { laps: 3, flame: 1.45, tail: 0.86, rise: 2.5, embers: 62, bloomSize: 0.42 },
    },
    mini: {
      about: 'A small quick green charm with tiny blossoms for a belt or hand-held spell.',
      colors: ['#8ce8a4', '#2c7a55', '#f6f1b0', '#fffbe6'],
      scale: 0.62,
      params: { radius: 1.15, count: 6, bloomSize: 0.38, flame: 0.8, embers: 20 },
    },
  },
  build,
});
