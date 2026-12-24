import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, RngLike, Role, SimIo, Vec3 } from '../../core/index.ts';
import { jetSweepRipples } from '../../shapes/water-parallel-jet-sweep.ts';

type Params = 'jets' | 'span' | 'height' | 'sweep' | 'width' | 'drops' | 'spread' | 'ripple';

const DURATION = 2;
const FLIGHT = 0.24;
const SWEEP_START = 0.12;
const SWEEP_END = 1.52;
const CUT_AT = 1.58;
const GRAVITY = 8.5;
const DRAG = 0.32;
const UP = Math.PI / 2;

interface Drop {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number; size: number; aspect: number;
  r: number; kind: number; rested: boolean;
}
interface Spray { drops: Drop[]; acc: number }

/** Shared sideways sweep in -1..1, eased at both ends so the bank rocks sideways and settles. */
const sweepAt = (t: number): number => -Math.cos(Math.PI * clamp01((t - SWEEP_START) / (SWEEP_END - SWEEP_START)));

/** Sideways speed of the sweep in units of sweep fraction per second. */
const sweepVel = (t: number): number => {
  const u = (t - SWEEP_START) / (SWEEP_END - SWEEP_START);
  if (u <= 0 || u >= 1) return 0;
  return Math.PI * Math.sin(Math.PI * u) / (SWEEP_END - SWEEP_START);
};

function make(fx: Fx<Params>, calm: boolean): void {
  const { jets, span, height, sweep, width, drops, spread, ripple } = fx.p as Record<Params, number>;
  const D = fx.duration;
  const N = Math.max(2, Math.round(jets));
  const H = height;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phaseSeed = fx.rand.range(0, Math.PI * 2);
  const jetX = (i: number): number => (i / (N - 1) - 0.5) * span;
  const arcH = (s: number): number => 4 * H * s * (1 - s);

  // ---- 1. Nozzle bank: an extruded manifold rail with a short turned stub under each jet, standing on the floor.
  const railHalf = span / 2 + 0.28;
  const outline: [number, number][] = [[-railHalf, 0], [railHalf, 0], [railHalf, 0.136]];
  for (let i = N - 1; i >= 0; i -= 1) {
    const x = jetX(i);
    outline.push(
      [x + 0.09, 0.136], [x + 0.075, 0.24], [x + 0.095, 0.275], [x + 0.055, 0.33],
      [x - 0.055, 0.33], [x - 0.095, 0.275], [x - 0.075, 0.24], [x - 0.09, 0.136],
    );
  }
  outline.push([-railHalf, 0.136]);
  fx.mesh({
    name: 'nozzleBar', pos: [0, 0, 0],
    geometry: { kind: 'extrude', outline, depth: 0.34 },
    size: keys([0, 1], [0.88, 1], [0.975, 0], [1, 0]),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.4, emissive: 0.12, fallback: 'none',
  });

  // ---- 2. Parallel jets: identical 3D arcs over the floor, shifted along the row, all leaning with the sweep.
  // In the floor view the ground-space path is (right, away, height); the same (x, y) is the side projection, so
  // the streams bow away into depth exactly as much as they rise, and every point keeps one shared arc height.
  const flow = keys([0, 0], [0.06, 1], [0.82, 0.95], [0.9, 0.55], [0.958, 0], [1, 0]);
  const head = (u: number): number => clamp01((u * D) / FLIGHT);
  const tail = (u: number): number => clamp01((u * D - CUT_AT) / FLIGHT);
  const wob = calm ? 0.004 : 0.012;
  for (let j = 0; j < N; j += 1) {
    const x0 = jetX(j);
    const phase = phaseSeed + j * 1.37;
    const body = (s: number, u: number): Vec3 => {
      const t = u * D;
      const a = sweepAt(t);
      const h = arcH(s);
      const flick = wob * Math.sin(s * 19 + phase + t * 8) * s * (1 - s);
      return [x0 + sweep * a * s, h + flick, h + flick];
    };
    const crest = (s: number, u: number): Vec3 => {
      const t = u * D;
      const a = sweepAt(t);
      const h = arcH(s);
      const lift = width * 0.42 * (0.45 + 0.55 * Math.sin(Math.PI * Math.sqrt(s)));
      const flick = wob * 1.15 * Math.sin(s * 17 + phase + 1.3 + t * 7) * s * (1 - s);
      return [x0 + sweep * a * s - width * 0.1 * s * (1 - s), h + lift + flick, h + lift + flick];
    };
    const taperBody = (s: number): number => {
      const neck = 0.58 + 0.42 * clamp01(s / 0.1);
      const breakup = 1 - 0.55 * s * s * s;
      const bead = 1 + 0.07 * Math.sin(s * 23 + phase);
      return Math.max(0.12, neck * breakup * bead);
    };
    const taperCrest = (s: number): number => {
      const neck = 0.4 + 0.6 * clamp01(s / 0.1);
      return Math.max(0.1, neck * (1 - 0.72 * s * s));
    };
    fx.ribbon({
      name: 'jets', space: 'ground', dur: D, segments: 32,
      path: body, head, tail,
      width: (u: number) => width * flow(u),
      taper: taperBody,
      color: ['core', 'primary', 'accent', 'secondary'],
      alpha: 1, glow: flat ? 0 : 0.55,
    });
    fx.ribbon({
      name: 'jets', space: 'ground', dur: D, segments: 26,
      path: crest, head, tail,
      width: (u: number) => width * 0.36 * flow(u),
      taper: taperCrest,
      color: ['core', 'accent', 'primary'],
      alpha: 1, glow: flat ? 0 : 0.8,
    });
  }

  // ---- 3. Floor contact: a row of expanding ripple rings and foam caps tracking the landing points on the floor.
  const halfW = span / 2 + sweep + ripple + 0.05;
  const spacing = N > 1 ? span / (N - 1) : 0;
  const settle = keys([0, 0], [0.08, 0], [0.14, 1], [0.88, 1], [0.97, 0], [1, 0]);
  fx.shape(jetSweepRipples, {
    name: 'ripples', space: 'ground', pos: [0, 0, 0], dur: D,
    size: [halfW, 1],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: keys([0, 1], [0.9, 1], [0.965, 0], [1, 0]),
    glow: flat ? 0 : 0.3,
    p: {
      jets: N,
      step: spacing,
      sweep: (u: number) => sweep * sweepAt(u * D),
      aspect: halfW,
      size: ripple,
      active: settle,
    },
  });

  // ---- 4. Light mist: soft puffs lifted off the moving arcs across the bank in space, falling gently back.
  fx.field({
    name: 'mist', sprite: 'puff', at: 0.06, emit: 1.26,
    count: Math.max(6, Math.round((calm ? 20 : 56) * fx.intensity)),
    from3d: { shape: 'box', at: [0, 0.4, -0.55], w: span + 0.6, h: 0.5, d: 1.4 },
    dir: UP, spread: 0.95, tilt: 0.24, speed: [0.5, 1.25], gravity: 2.6, drag: 0.85,
    life: [0.34, 0.56], size: [0.08, 0.16], sizeOver: keys([0, 0.7], [0.3, 1], [1, 1.25]),
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.7], [1, 0]),
    color: ['primary', 'core', 'accent'], glow: flat ? 0 : 0.14,
  });

  // ---- 5. Spray droplets: 3D drops shed along the arcs with real gravity, following the sideways sweep.
  const dropK = 0.72 + 0.28 * (H / 1.55);
  const emitUntil = CUT_AT - 0.18;
  fx.sim<Spray>({
    name: 'spray',
    init: (): Spray => ({ drops: [], acc: 0 }),
    step(state: Spray, dt: number, t: number, rng: RngLike, io: SimIo) {
      const rate = drops * (calm ? 0.42 : 1) * io.intensity * io.density;
      const cap = Math.max(10, Math.round(drops * (calm ? 0.5 : 1.08) * io.intensity * io.density));
      if (!io.stopped && t < emitUntil) {
        state.acc += rate * dt;
        let guard = 0;
        while (state.acc >= 1 && state.drops.length < cap && guard < 12) {
          state.acc -= 1;
          guard += 1;
          const j = rng.int(N);
          const s = rng.range(0.08, 0.55);
          const a = sweepAt(t);
          const px = jetX(j) + sweep * a * s;
          const h = arcH(s);
          const tx = sweep * a;
          const ty = 4 * H * (1 - 2 * s);
          const tz = -4 * H * (1 - 2 * s);
          const tl = Math.hypot(tx, ty, tz) || 1;
          const v = rng.range(1.15, 2.45) * dropK;
          const sv = sweep * sweepVel(t) * s;
          state.drops.push({
            x: px + rng.range(-0.5, 0.5) * width * 0.8,
            y: h + rng.range(-0.5, 0.5) * width,
            z: -h + rng.range(-0.5, 0.5) * width * 0.7,
            vx: (tx / tl) * v + sv + rng.range(-1, 1) * spread * 0.75,
            vy: (ty / tl) * v + rng.range(-0.15, 1.1) * spread,
            vz: (tz / tl) * v + rng.range(-1, 1) * spread * 0.8,
            age: 0,
            life: rng.range(0.3, 0.52),
            size: rng.range(0.055, 0.105),
            aspect: rng.range(1.25, 2.3),
            r: rng.next(),
            kind: rng.next() < 0.34 ? 1 : 0,
            rested: false,
          });
        }
        if (state.drops.length >= cap) state.acc = Math.min(state.acc, 0.95);
      }
      const g = GRAVITY * io.gravity;
      const fy = io.floor ? io.floor.y : 0;
      const bounce = io.floor ? io.floor.bounce : 0.22;
      const fric = io.floor ? io.floor.friction : 0.55;
      for (let i = state.drops.length - 1; i >= 0; i -= 1) {
        const d = state.drops[i]!;
        d.age += dt;
        if (d.age >= d.life) {
          state.drops.splice(i, 1);
        } else {
          d.vx += (io.wind - DRAG * d.vx) * dt;
          d.vy += (-g - DRAG * d.vy) * dt;
          d.vz -= DRAG * d.vz * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.y < fy) {
            d.y = fy;
            if (!d.rested && Math.abs(d.vy) > 0.7 && bounce > 0.01) {
              d.vy = -d.vy * bounce;
              d.vx *= fric;
              d.vz *= 0.6;
            } else {
              d.rested = true;
              d.vy = 0;
              d.vx *= fric;
              d.vz *= fric;
              d.age = Math.max(d.age, d.life * 0.72);
            }
          }
        }
      }
    },
    draw(state: Spray, pen, _t: number, _io: SimIo) {
      for (const d of state.drops) {
        const u = clamp01(d.age / d.life);
        const grow = clamp01(u / 0.12);
        const shrink = 1 - ease.in(clamp01((u - 0.62) / 0.38));
        const sz = d.size * grow * shrink;
        if (sz > 0.006) {
          const col: Role = d.kind === 1 ? 'accent' : d.r > 0.72 ? 'core' : 'primary';
          pen.mark({
            x: d.x, y: d.y, z: d.z, size: sz,
            sprite: d.kind === 1 ? 'mote' : 'spark',
            color: col,
            alpha: flat ? 1 : clamp01(1 - u * 0.78),
            rot: pix ? undefined : Math.atan2(d.vy, d.vx),
            aspect: d.aspect,
            glow: flat ? 0 : 0.65,
            rand: d.r,
          });
        }
      }
    },
  });

  fx.sound('water', { at: 0.16, volume: 0.5, pitch: 1.1 });
  fx.sound('splash', { at: 0.26, volume: 0.4, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.parallel-jet-sweep',
  title: 'Parallel sweeping water jets',
  category: 'water',
  use: 'Place the nozzle bank on a plaza floor or stage: a row of parallel water jets rises in unison and sweeps sideways in one pass across the ground.',
  find: {
    en: ['parallel water jets sweeping sideways', 'sweeping water jet bank', 'row of fountains sweeping sideways', 'oscillating water jet array', 'parallel fountains panning', 'water cannon bank sweep'],
    zh: ['平行水柱横扫', '成排水柱横向扫射', '多股喷泉齐扫', '水炮阵列横扫', '并排水柱'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  extentMax: 4.4,
  center: [0, 0.5],
  kind: 'liquid',
  objects: ['nozzleBar'],
  elemental: true,
  params: {
    jets: { default: 5, min: 3, max: 7, about: 'Number of parallel jets on the nozzle bank.' },
    span: { default: 2.7, min: 1.4, max: 3.4, about: 'Width of the nozzle row along the floor.' },
    height: { default: 1.55, min: 0.9, max: 2, about: 'Peak height of each jet arc in units.' },
    sweep: { default: 1.05, min: 0.35, max: 1.45, about: 'Sideways reach of the sweep on either side of centre.' },
    width: { default: 0.19, min: 0.11, max: 0.28, about: 'Thickness of each water stream.' },
    drops: { default: 90, min: 24, max: 130, about: 'Droplets shed per second across the bank.' },
    spread: { default: 0.55, min: 0.25, max: 0.95, about: 'Angular spread of the shed droplets in radians.' },
    ripple: { default: 0.62, min: 0.4, max: 0.85, about: 'Reach of the landing ripples on the floor.' },
  },
  variants: {
    lowFan: { about: 'A low, wide bank of seven jets sweeping across a broad stage.', params: { jets: 7, span: 3.2, height: 0.95, sweep: 1.4, width: 0.16, ripple: 0.75 } },
    tallCrown: { about: 'Three tall narrow jets arching high and leaning gently as they sweep.', params: { jets: 3, span: 1.5, height: 2, sweep: 0.5, width: 0.14, ripple: 0.5, drops: 55 } },
    heavySpray: { about: 'Thick streams shedding a dense spray of droplets and mist across the bank.', params: { width: 0.28, drops: 130, spread: 0.95, height: 1.7, ripple: 0.85 } },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
