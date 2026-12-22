// Traffic inching forward in bursts: a stopped queue of cars at a crossing creeps ahead a short way in
// sudden lurches, brakes and rests, then surges again, with engine exhaust puffs and glowing brake lamps.
import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, RngLike, Role, Vec3 } from '../../core/index.ts';
import { carShadows, roadCrossing, tailLamp } from '../../shapes/vehicle-traffic-inching.ts';

type Params =
  | 'cars'
  | 'bursts'
  | 'creep'
  | 'lag'
  | 'rock'
  | 'puffs'
  | 'puffSize'
  | 'lampSize'
  | 'stripes';

const DURATION = 3.6;
const CAR_SIZE = 0.54;
const BODY_DEPTH = 0.82;
const SPACING = 1.32;
const FRONT_X = -0.24;
const CROSS = { cx: 0.98, hx: 0.64, ha: 0.48, stopX: 0.44, lineHalf: 0.038, bar0: 0.58, bar1: 1.50, lane: 0.42 };
const SHADOW = { hl: 0.50, hw: 0.10, ha: 0.18 };
const LAMP = { localX: -0.84, localZ: 0.50 };
const EXHAUST = { localX: -0.94, localZ: 0.16 };
const OUT_START = DURATION - 0.46;
const OUT_END = DURATION - 0.06;

type Pt = readonly [number, number];
const arcPts = (cx: number, cz: number, r: number, a0: number, a1: number, steps: number): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / steps;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as const;
  });

// Side profile of a car facing +x: bonnet, windscreen, roof, tail, with two wheel bumps below the sill.
const BODY_OUTLINE: readonly Pt[] = [
  [-1.0, 0.30],
  ...arcPts(-0.56, 0.28, 0.28, Math.PI, 2 * Math.PI, 6),
  [0.28, 0.28],
  ...arcPts(0.56, 0.28, 0.28, Math.PI, 2 * Math.PI, 6).slice(1),
  [1.0, 0.30], [1.0, 0.44], [0.93, 0.53], [0.48, 0.55], [0.24, 0.86],
  [-0.44, 0.88], [-0.76, 0.56], [-1.0, 0.54],
];
// Glazing band set slightly proud of the body sides so its darker colour reads from either side.
const CABIN_OUTLINE: readonly Pt[] = [[-0.62, 0.58], [0.26, 0.56], [0.20, 0.80], [-0.42, 0.82]];
const CAR_BODY = { kind: 'extrude', outline: BODY_OUTLINE, depth: BODY_DEPTH, bevel: 0.03 } as const;
const CAR_CABIN = { kind: 'extrude', outline: CABIN_OUTLINE, depth: BODY_DEPTH + 0.05, bevel: 0.018 } as const;

interface Puff {
  birth: number;
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  buoy: number;
  life: number;
  size: number;
  rot0: number;
  spin: number;
  depth: number;
  rnd: number;
}
interface ExhaustState {
  puffs: Puff[];
}

/** Shared builder for the full motion and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { cars, bursts, creep, lag, rock, puffs, puffSize, lampSize, stripes } = fx.p;
  const D = fx.duration;
  const nCars = Math.max(2, Math.min(4, Math.round(cars)));
  const nBursts = Math.max(2, Math.min(4, Math.round(bursts)));
  const nStripes = Math.max(2, Math.round(stripes));
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const rockAmt = rock * (calm ? 0.55 : 1);
  const lagEff = lag * (calm ? 1.12 : 1);
  const creepEff = creep * (calm ? 0.9 : 1);

  const appear = 0.14;
  const settle = 0.52;
  const burstSpan = Math.max(0.6, D - appear - settle - (nCars - 1) * lagEff);
  const period = burstSpan / nBursts;
  const lurch = Math.min(0.30, period * 0.46);
  const burstAt = (j: number): number => appear + j * period;
  const travel = nBursts * creepEff;

  const outShrink = (t: number): number => 1 - ease.smooth(clamp01((t - OUT_START) / (OUT_END - OUT_START)));
  const show = (t: number): number => ease.outCubic(clamp01(t / appear)) * outShrink(t);
  const exitFade = (u: number): number => outShrink(u * D);

  // Small seeded differences so two plays of the same effect are not identical.
  const creepMul: number[] = [];
  const jitter: number[] = [];
  for (let i = 0; i < nCars; i++) {
    creepMul.push(i === 0 ? 1 : fx.rand.range(0.9, 1.03));
    jitter.push(fx.rand.range(-0.02, 0.02));
  }

  const lurchProgress = (tau: number): number => (tau <= 0 ? 0 : tau >= lurch ? 1 : ease.outCubic(tau / lurch));
  const startX = (i: number): number => FRONT_X - i * SPACING + (jitter[i] ?? 0);
  const carX = (i: number, t: number): number => {
    let d = 0;
    for (let j = 0; j < nBursts; j++) d += lurchProgress(t - burstAt(j) - i * lagEff);
    return startX(i) + creepEff * (creepMul[i] ?? 1) * d;
  };
  // Pitch of car i: positive dips the nose. The nose lifts slightly as it pulls away, then dips and
  // bounces on the springs when the brakes bite at the end of the lurch.
  const carPitch = (i: number, t: number): number => {
    let th = 0;
    for (let j = 0; j < nBursts; j++) {
      const tau = t - burstAt(j) - i * lagEff;
      if (tau > 0 && tau < lurch) {
        th -= 0.28 * rockAmt * Math.sin((Math.PI * tau) / lurch);
      } else if (tau >= lurch) {
        const ts = tau - lurch;
        const env = Math.exp(-9 * ts) * (1 - ease.smooth(clamp01((ts - 0.36) / 0.24)));
        th += rockAmt * env * Math.sin(26 * ts);
      }
    }
    return th;
  };
  // Brake lamp level: held bright while waiting, released as the car pulls away, flaring as it stops.
  const brakeLevel = (i: number, t: number): number => {
    let lvl = 0.86;
    for (let j = 0; j < nBursts; j++) {
      const tau = t - burstAt(j) - i * lagEff;
      if (tau >= 0) {
        if (tau < lurch) {
          lvl = 0.86 - 0.58 * ease.smooth(clamp01(tau / Math.min(0.09, lurch * 0.5)));
        } else {
          const ts = tau - lurch;
          if (ts < 0.05) lvl = 0.28 + 0.94 * ease.outCubic(ts / 0.05);
          else lvl = 0.86 + 0.36 * Math.exp(-(ts - 0.05) / 0.14);
        }
      }
    }
    return calm ? 0.86 + (lvl - 0.86) * 0.6 : lvl;
  };

  // ---- 1. Painted crossing on the road ahead (object).
  fx.shape(roadCrossing, {
    name: 'crossing', space: 'ground', dur: D,
    pos: [CROSS.cx, 0, 0],
    size: [CROSS.hx, CROSS.ha],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.06,
    alpha: exitFade,
    p: {
      cx: CROSS.cx, hx: CROSS.hx, ha: CROSS.ha,
      stopX: CROSS.stopX, lineHalf: CROSS.lineHalf,
      bar0: CROSS.bar0, bar1: CROSS.bar1, lane: CROSS.lane, stripes: nStripes,
    },
  });

  // ---- 2. Contact shadows on the tarmac under the cars.
  const sLeft = FRONT_X - (nCars - 1) * SPACING - 0.03 - SHADOW.hl - 0.06;
  const sRight = FRONT_X + travel * 1.05 + SHADOW.hl + 0.06;
  const sCx = (sLeft + sRight) / 2;
  const sHx = (sRight - sLeft) / 2;
  fx.shape(carShadows, {
    name: 'shadows', space: 'ground', dur: D,
    pos: [sCx, 0, 0],
    size: [sHx, SHADOW.ha],
    color: 'dark', glow: 0,
    alpha: exitFade,
    p: {
      cx: sCx, hx: sHx, ha: SHADOW.ha, hl: SHADOW.hl, hw: SHADOW.hw,
      x0: (u: number) => (0 < nCars ? carX(0, u * D) : 99),
      x1: (u: number) => (1 < nCars ? carX(1, u * D) : 99),
      x2: (u: number) => (2 < nCars ? carX(2, u * D) : 99),
      x3: (u: number) => (3 < nCars ? carX(3, u * D) : 99),
    },
  });

  // ---- 3. Exhaust: puffs kicked out of each tailpipe when the car starts its lurch, drifting back and
  // rising, then thinning away. Analytic in the layer time so stepping and seeking always agree.
  const puffsPer = Math.max(1, Math.round(puffs * fx.intensity));
  fx.sim<ExhaustState>({
    name: 'exhaust',
    init(rng: RngLike): ExhaustState {
      const list: Puff[] = [];
      for (let j = 0; j < nBursts; j++) {
        for (let i = 0; i < nCars; i++) {
          const base = burstAt(j) + i * lagEff;
          for (let n = 0; n < puffsPer; n++) {
            const birth = base + rng.range(0, 0.16) + rng.range(0, 0.02);
            const jx = rng.range(-0.02, 0.02);
            const jy = rng.range(0, 0.035);
            const vx = -rng.range(0.25, 0.62) * (calm ? 0.65 : 1);
            const vy = rng.range(0.30, 0.85) * (calm ? 0.7 : 1);
            const buoy = rng.range(0.50, 0.90);
            let life = rng.range(0.45, 0.80) * (calm ? 0.85 : 1);
            life = Math.min(life, D - 0.10 - birth);
            const size = puffSize * k * rng.range(0.62, 1.08) * (calm ? 0.85 : 1);
            const rot0 = rng.range(0, TAU);
            const spin = rng.range(-1.4, 1.4);
            const depth = rng.range(-0.08, 0.08);
            const rnd = rng.next();
            const cx0 = carX(i, birth);
            if (life > 0.12) {
              list.push({
                birth,
                x0: cx0 + CAR_SIZE * EXHAUST.localX + jx,
                y0: CAR_SIZE * EXHAUST.localZ + jy,
                vx, vy, buoy, life, size, rot0, spin, depth, rnd,
              });
            }
          }
        }
      }
      list.sort((a, b) => a.birth - b.birth);
      return { puffs: list };
    },
    step() {},
    draw(state, pen, t, io) {
      const list = state.puffs;
      if (list.length === 0) return;
      const keep = Math.min(1, Math.max(0, io.density));
      const upto = Math.floor(list.length * keep);
      for (let idx = 0; idx < upto; idx++) {
        const p = list[idx]!;
        const age = t - p.birth;
        if (age > 0 && age < p.life) {
          const u = age / p.life;
          const x = p.x0 + p.vx * age + 0.5 * io.wind * age * age;
          const y = p.y0 + p.vy * age - 0.5 * p.buoy * io.gravity * age * age;
          const expansion = 0.55 + 0.65 * ease.outCubic(clamp01(u / 0.35));
          const collapse = 1 - ease.inCubic(clamp01((u - 0.5) / 0.5));
          const size = p.size * expansion * collapse;
          if (y >= 0.015 && size > 0.002) {
            const alpha = flat ? 1 : 0.66 * Math.min(1, u * 7) * (1 - u) ** 1.2;
            const color: Role = u < 0.16 ? 'core' : u < 0.5 ? 'primary' : 'secondary';
            pen.mark({
              x, y, z: p.depth, size, sprite: 'puff', color, alpha,
              rot: p.rot0 + p.spin * age, aspect: 1, glow: 0.14, rand: p.rnd,
            });
          }
        }
      }
    },
  });

  // ---- 4. The queue itself: extruded solid car bodies and their darker glazing bands.
  const bodyRoles: Role[] = ['primary', 'secondary', 'accent', 'primary'];
  const bodyShade: Role[] = ['secondary', 'primary', 'secondary', 'accent'];
  const cabinRoles: Role[] = ['accent', 'core', 'primary', 'accent'];
  for (let i = 0; i < nCars; i++) {
    const pos = (u: number): Vec3 => [carX(i, u * D), 0, 0];
    const tilt = (u: number): number => carPitch(i, u * D);
    const size = (u: number): number => CAR_SIZE * show(u * D);
    fx.mesh({
      name: 'traffic', geometry: CAR_BODY, size, pos, tilt, variation: 0,
      color: bodyRoles[i % bodyRoles.length] ?? 'primary',
      color2: bodyShade[i % bodyShade.length] ?? 'secondary',
      color3: 'accent', rim: 0.42, emissive: 0.05, fallback: 'none',
    });
    fx.mesh({
      name: 'traffic', geometry: CAR_CABIN, size, pos, tilt, variation: 0,
      color: cabinRoles[i % cabinRoles.length] ?? 'accent',
      color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.10, fallback: 'none',
    });
  }

  // ---- 5. Brake lamps on the rear flank of each car, flaring as it stops.
  const flank = (BODY_DEPTH * 0.5 + 0.14) * CAR_SIZE;
  const lampY = 0.866 * CAR_SIZE * LAMP.localZ;
  for (let i = 0; i < nCars; i++) {
    const pos = (u: number): Vec3 => {
      const t = u * D;
      const th = carPitch(i, t);
      const c = Math.cos(th), s = Math.sin(th);
      const wx = carX(i, t) + CAR_SIZE * (LAMP.localX * c + LAMP.localZ * s);
      return [wx, Math.max(0.04, lampY), flank];
    };
    fx.shape(tailLamp, {
      name: 'brakeLights', dur: D,
      pos,
      size: (u: number) => lampSize * k * (0.80 + 0.32 * brakeLevel(i, u * D)),
      color: 'core', color2: 'accent', glow: 0.85,
      alpha: (u: number) => ease.outCubic(clamp01((u * D) / 0.10)) * exitFade(u),
      p: { lit: (u: number) => brakeLevel(i, u * D) },
    });
  }

  // ---- 6. Sound timed to the picture.
  fx.sound('hum', { at: 0, volume: 0.3, pitch: 0.72 });
  for (let j = 0; j < nBursts; j++) fx.sound('tick', { at: burstAt(j), volume: 0.22, pitch: 0.55 + 0.06 * j });
}

export default defineEffect({
  id: 'vehicle.traffic-inching',
  title: 'Traffic inching forward',
  category: 'vehicle',
  use: 'Place on a road lane before a crossing when a stopped queue of cars creeps forward a short way in sudden bursts and stops again.',
  find: {
    en: [
      'traffic inching forward in bursts',
      'stop and go traffic queue',
      'cars creeping at a crossing',
      'traffic jam lurching forward',
      'queue of cars inching ahead',
    ],
    zh: ['堵车走走停停', '车流一阵阵向前挪', '路口排队缓行', '汽车一窜一停', '塞车缓慢蠕动'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 3.05,
  extentMax: 4.4,
  center: [-1.25, 0],
  kind: 'jolt',
  objects: ['crossing'],
  params: {
    cars: { default: 3, min: 2, max: 4, about: 'Cars waiting in the lane queue (2 to 4).' },
    bursts: { default: 3, min: 2, max: 4, about: 'Creep bursts the queue surges through.' },
    creep: { default: 0.32, min: 0.18, max: 0.45, about: 'Distance in units each car inches forward per burst.' },
    lag: { default: 0.12, min: 0.04, max: 0.2, about: 'Delay in seconds before the car behind starts its lurch.' },
    rock: { default: 0.08, min: 0.04, max: 0.16, about: 'Nose dip in radians as each car brakes to a stop.' },
    puffs: { default: 14, min: 6, max: 22, about: 'Exhaust puffs released behind each car at the start of a lurch.' },
    puffSize: { default: 0.16, min: 0.11, max: 0.22, about: 'Size of an exhaust puff in effect units.' },
    lampSize: { default: 0.22, min: 0.15, max: 0.30, about: 'Glow size of each brake lamp.' },
    stripes: { default: 5, min: 3, max: 8, about: 'Bars painted across the zebra crossing.' },
  },
  variants: {
    gridlock: {
      about: 'A packed four-car jam creeps in tiny frequent surges with heavy exhaust.',
      colors: ['#ff8a3c', '#5a2418', '#ffd98a'],
      params: { cars: 4, bursts: 4, creep: 0.22, lag: 0.09, puffs: 18, rock: 0.07, lampSize: 0.25 },
    },
    greenWave: {
      about: 'A light two-car queue takes longer confident surges with only a few puffs.',
      colors: ['#67e6a4', '#1c6b52', '#f2ffd9'],
      speed: 1.12,
      params: { cars: 2, bursts: 2, creep: 0.42, lag: 0.05, puffs: 8, rock: 0.06, lampSize: 0.25, stripes: 6 },
    },
    nightJam: {
      about: 'A slow night queue with big glowing brake lamps and thin rising exhaust.',
      colors: ['#4aa8ff', '#1d3f7a', '#e6f3ff'],
      speed: 0.9,
      params: { cars: 3, bursts: 3, creep: 0.26, lag: 0.17, puffs: 10, puffSize: 0.18, lampSize: 0.29, rock: 0.1 },
    },
    mini: {
      about: 'A compact two-car queue takes short tight hops on a narrower crossing.',
      speed: 1.08,
      params: { cars: 2, bursts: 3, creep: 0.2, lag: 0.08, puffs: 6, puffSize: 0.12, lampSize: 0.17, rock: 0.05, stripes: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
