import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { coilSpring, truckBody, truckWheel } from '../../shapes/truck-suspension.ts';

type Params = 'drop' | 'bounce' | 'coilTurns' | 'dust' | 'gravel' | 'fling' | 'ring' | 'dip' | 'firmness';

const DURATION = 2.0;
const REST_CY = 1.91;                 // body centre height at rest
const BODY_W = 2.32;                  // body quad half width
const BODY_H = 0.68;                  // body quad half height
const BODY_BOTTOM = 0.49;             // chassis sill below the body centre
const WHEEL_X = 1.42;
const WHEEL_R = 0.50;
const WHEEL_Y = 0.50;
const WHEEL_MARGIN = 0.06;
const SPRING_HALF = 0.25;
const SPRING_BOTTOM = 0.50;           // axle height
const SPRING_REST = REST_CY - BODY_BOTTOM - SPRING_BOTTOM;
const COMPRESS_T = 0.24;              // seconds to bottom out
const RING_DUR = 0.62;
const CLOSE_AT = 1.50;
const CLOSE_FOR = 0.42;
const REBOUND_OMEGA = 8.4;

const dustSize = keys([0, 0.32], [0.26, 1], [1, 0]);
const dustAlpha = keys([0, 0], [0.12, 0.9], [0.55, 0.62], [1, 0]);
const moteSize = keys([0, 0], [0.22, 1], [1, 0]);
const moteAlpha = keys([0, 0], [0.12, 0.85], [0.6, 0.55], [1, 0]);
const chipSize = keys([0, 0.7], [0.12, 1], [0.8, 0.85], [1, 0]);
const chipAlpha = keys([0, 0], [0.06, 1], [0.7, 0.9], [1, 0]);
const sparkSize = keys([0, 0.55], [0.15, 1], [1, 0]);
const sparkAlpha = keys([0, 0], [0.05, 1], [0.7, 0.85], [1, 0]);

function dropAt(t: number, drop: number, bounce: number, firmness: number, calm: boolean): number {
  if (t <= 0) return 0;
  if (t <= COMPRESS_T) return drop * ease.outCubic(clamp01(t / COMPRESS_T));
  const tau = t - COMPRESS_T;
  if (calm) return drop * (1 - ease.smooth(clamp01(tau / 0.95)));
  const omega = REBOUND_OMEGA * firmness;
  const k = 1.7 + (1 - bounce) * (1 - bounce) * 9.8;
  return drop * Math.exp(-k * tau) * (Math.cos(omega * tau) + (k / omega) * Math.sin(omega * tau));
}

function truck(fx: Fx<Params>, calm: boolean) {
  const { drop, bounce, coilTurns, dust, gravel, fling, ring: ringR, dip, firmness } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const turns = Math.max(2, Math.round(coilTurns));
  const soft = fx.look.solid <= 0;
  const dropC = (u: number) => dropAt(u * DURATION, drop, bounce, firmness, calm);
  const pitchC = (u: number) => {
    const amt = Math.max(-1.2, Math.min(1.2, dropC(u) / Math.max(drop, 0.001)));
    return -dip * (calm ? 0.35 : 1) * amt;
  };
  const bulgeC = (u: number) => clamp01(dropC(u) / Math.max(drop, 0.001));
  const closeT = (u: number) => clamp01((u * DURATION - CLOSE_AT) / CLOSE_FOR);
  const outC = (u: number) => (soft ? 1 : 1 - ease.in(closeT(u)));
  const fadeC = (u: number) => (soft ? 1 - ease.smooth(closeT(u)) : 1);

  // Ground contact: a raised thump wave on the floor plus a flat dust shock ring around the truck.
  fx.mesh({
    name: 'groundWave',
    geometry: 'ring3',
    at: 0.03,
    dur: RING_DUR,
    pos: [0, 0, 0.02],
    size: (u) => Math.max(0.001, ringR * ease.outCubic(u)),
    erode: (u) => ease.in(clamp01((u - 0.45) / 0.55)),
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.6, emissive: 0.35, variation: 0,
    fallback: {
      shape: ring,
      spec: {
        at: 0.03, dur: RING_DUR, space: 'ground',
        size: (u) => Math.max(0.001, ringR * ease.outCubic(u)),
        color: 'primary', color2: 'secondary', color3: 'core',
        alpha: (u) => (1 - u) * (1 - u),
        p: { radius: 0.7, width: 0.14, bloom: 0.2 }, glow: 0.12,
      },
    },
  });
  fx.shape(ring, {
    name: 'groundWave',
    space: 'ground',
    at: 0.07,
    dur: 0.74,
    size: (u) => Math.max(0.001, ringR * 1.05 * ease.outCubic(u)),
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: (u) => (1 - u) * (1 - u),
    glow: 0.12,
    p: { radius: 0.66, width: (u) => 0.03 + 0.12 * (1 - u), bloom: 0.2 },
  });

  // Coil springs compress between each axle and the chassis underside; the wheels cover their lower half.
  for (const side of [-1, 1]) {
    const wx = side * WHEEL_X;
    const lenC = (u: number) => {
      const cy = REST_CY - dropC(u);
      const rot = pitchC(u);
      const bottom = cy + wx * Math.sin(rot) - BODY_BOTTOM * Math.cos(rot);
      return Math.max(0.05, bottom - SPRING_BOTTOM);
    };
    fx.shape(coilSpring, {
      name: 'springs',
      pos: (u) => {
        const o = outC(u);
        return [wx * o, (SPRING_BOTTOM + lenC(u) * 0.5) * o];
      },
      size: [
        (u) => SPRING_HALF * outC(u),
        (u) => (lenC(u) * 0.5 / 0.84) * outC(u),
      ],
      alpha: fadeC,
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { turns, wire: 0.18, ratio: (u) => lenC(u) / SPRING_REST },
    });
  }

  // Tyres stay planted on the ground while the body and springs move.
  for (const side of [-1, 1]) {
    fx.shape(truckWheel, {
      name: 'wheels',
      pos: (u) => {
        const o = outC(u);
        return [side * WHEEL_X * o, WHEEL_Y * (1 - 0.045 * bulgeC(u)) * o];
      },
      size: [
        (u) => (WHEEL_R + WHEEL_MARGIN) * (1 + 0.055 * bulgeC(u)) * outC(u),
        (u) => (WHEEL_R + WHEEL_MARGIN) * (1 - 0.045 * bulgeC(u)) * outC(u),
      ],
      alpha: fadeC,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { bulge: bulgeC, phase: side > 0 ? phase : phase + 0.7 },
    });
  }

  // The chassis and cargo body, dropping onto the springs, rocking with the rebound and closing away.
  fx.shape(truckBody, {
    name: 'body',
    pos: (u) => [0, (REST_CY - dropC(u)) * outC(u)],
    size: [(u) => BODY_W * outC(u), (u) => BODY_H * outC(u)],
    rot: pitchC,
    alpha: fadeC,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
  });

  // Dust and grit kicked out from under each wheel, spreading in depth.
  for (const side of [-1, 1]) {
    const wx = side * WHEEL_X;
    const outDir = side > 0 ? 0 : Math.PI;
    fx.sprites({
      name: 'dust', sprite: 'puff',
      at: 0.10, emit: calm ? 0.36 : 0.30,
      count: Math.max(1, Math.round(dust * fx.intensity)),
      from: { shape: 'disc', r: 0.1, at: [wx, 0.08] },
      flight: { from3d: { shape: 'sphere', at: [wx, 0.10, 0], r: 0.16 }, dragZ: 2.6, flowZ: 0.1 },
      dir: outDir, spread: 0.85,
      speed: [fling * 0.35, fling * (calm ? 0.7 : 0.95)],
      drag: 2.6, gravity: -0.45,
      life: [0.5, 0.95],
      size: [0.13 * k, 0.26 * k],
      aspect: [0.85, 1.25],
      rot: [0, TAU], spin: [-1.4, 1.4],
      sizeOver: dustSize, alphaOver: dustAlpha,
      color: ['core', 'primary', 'secondary'], glow: 0.14,
    });
    fx.field({
      name: 'dust', sprite: 'mote',
      at: 0.05, emit: calm ? 0.30 : 0.34,
      count: Math.max(4, Math.round(dust * 3 * fx.intensity)),
      life: [0.45, 0.9],
      from3d: { shape: 'sphere', at: [wx, 0.16, 0], r: 0.14 },
      dir: side > 0 ? 0.3 : Math.PI - 0.3, spread: 1.0, tilt: 0.6,
      speed: [fling * 0.2, fling * (calm ? 0.5 : 0.7)],
      gravity: -0.3, drag: 2.2,
      size: [0.045 * k, 0.11 * k],
      sizeOver: moteSize, alphaOver: moteAlpha,
      color: ['core', 'primary', 'secondary'], glow: 0.25,
    });
    fx.sprites({
      name: 'gravel', sprite: 'shard',
      at: 0.05, emit: calm ? 0.18 : 0.11,
      count: Math.max(1, Math.round(gravel * fx.intensity)),
      from: { shape: 'disc', r: 0.09, at: [wx, 0.06] },
      flight: { from3d: { shape: 'sphere', at: [wx, 0.07, 0], r: 0.11 }, dragZ: 0.8 },
      dir: side > 0 ? 0.65 : Math.PI - 0.65, spread: 0.55,
      speed: [fling * 0.3, fling * (calm ? 0.55 : 0.8)],
      gravity: 5.0, drag: 1.6,
      life: [0.34, 0.56],
      size: [0.042 * k, 0.08 * k],
      aspect: [0.7, 1.2],
      rot: [0, TAU], spin: [-9, 9],
      sizeOver: chipSize, alphaOver: chipAlpha,
      color: ['accent', 'primary', 'secondary'], glow: 0.35,
    });
  }

  // Sparks pop off the spring seats at bottom-out, and again on the first rebound.
  const springY = SPRING_BOTTOM + SPRING_REST * 0.5;
  const sparkCount = Math.max(1, Math.round(gravel * 0.45 * fx.intensity));
  const reboundAt = COMPRESS_T + (calm ? 0.32 : Math.PI / (REBOUND_OMEGA * firmness));
  for (const side of [-1, 1]) {
    const wx = side * WHEEL_X;
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      at: COMPRESS_T - 0.01, emit: 0.05,
      count: sparkCount,
      from: { shape: 'line', from: [wx - 0.12, springY], to: [wx + 0.12, springY] },
      flight: { from3d: { shape: 'sphere', at: [wx, springY, 0], r: 0.14 }, dragZ: 1.5 },
      dir: Math.PI / 2, spread: 2.6,
      speed: [fling * 0.4, fling * (calm ? 0.7 : 0.95)],
      gravity: 3.2, drag: 2.8,
      life: [0.16, 0.3],
      size: [0.035 * k, 0.065 * k],
      aspect: [2.4, 4.0],
      rot: 'velocity',
      sizeOver: sparkSize, alphaOver: sparkAlpha,
      color: ['core', 'accent', 'primary'], glow: 0.95,
    });
    if (bounce > 0.15) {
      fx.sprites({
        name: 'sparks', sprite: 'spark',
        at: reboundAt, emit: 0.05,
        count: Math.max(1, Math.round(sparkCount * (0.35 + 0.65 * bounce) * 0.6)),
        from: { shape: 'line', from: [wx - 0.12, springY], to: [wx + 0.12, springY] },
        flight: { from3d: { shape: 'sphere', at: [wx, springY, 0], r: 0.14 }, dragZ: 1.5 },
        dir: Math.PI / 2, spread: 2.4,
        speed: [fling * 0.35, fling * (calm ? 0.55 : 0.8)],
        gravity: 2.8, drag: 2.8,
        life: [0.14, 0.26],
        size: [0.026 * k, 0.05 * k],
        aspect: [2.2, 3.6],
        rot: 'velocity',
        sizeOver: sparkSize, alphaOver: sparkAlpha,
        color: ['core', 'accent', 'primary'], glow: 0.9,
      });
    }
  }
  if (bounce > 0.15) fx.sound('pop', { at: reboundAt, pitch: 0.52, volume: calm ? 0.14 : 0.2 });

  fx.sound('hit', { at: 0.02, pitch: 0.66, volume: 0.28 });
  fx.sound('heavy', { at: COMPRESS_T, pitch: 0.58, volume: 0.52 });
  fx.feel({ at: COMPRESS_T, shake: 0.11 });
  fx.signal('bottomOut', COMPRESS_T);
}

export default defineEffect({
  id: 'vehicle.suspension-compress-rebound',
  title: 'Truck suspension compress and rebound',
  category: 'vehicle',
  use: 'Place at ground level under a truck when it lands, hits a bump or brakes hard and its chassis sinks onto the springs and bounces back.',
  find: {
    en: ['truck suspension compresses and rebounds', 'truck suspension bounce', 'chassis drops on springs', 'truck dips and rebounds', 'truck landing on its springs', 'truck suspension compression'],
    zh: ['卡车悬挂压缩回弹', '卡车避震压缩', '车架压下弹起', '卡车减震弹跳', '载重卡车下沉回弹'],
  },
  events: ['land.heavy', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.95],
  extent: 2.5,
  extentMax: 3.0,
  kind: 'jolt',
  objects: ['body', 'wheels', 'springs'],
  params: {
    drop: { default: 0.30, min: 0.16, max: 0.32, about: 'Depth in units the chassis sinks on its springs at full compression.' },
    bounce: { default: 0.82, min: 0, max: 1, about: 'Rebound of the springs after bottoming out; 0 for no bounce, settling flat.' },
    coilTurns: { default: 5, min: 3, max: 8, about: 'Number of coil turns on each spring.' },
    dust: { default: 10, min: 2, max: 18, about: 'Dust puffs blown out from under each wheel.' },
    gravel: { default: 10, min: 2, max: 18, about: 'Gravel chips kicked up from the wheel contacts.' },
    fling: { default: 2.2, min: 1.0, max: 3.4, about: 'Outward speed of the dust and gravel in units per second.' },
    ring: { default: 1.5, min: 0.8, max: 2.4, about: 'Radius the ground thump wave spreads to.' },
    dip: { default: 0.03, min: 0, max: 0.035, about: 'Nose dip in radians as the chassis compresses; 0 for a level chassis.' },
    firmness: { default: 1.0, min: 0.65, max: 1.5, about: 'How stiff the springs are: higher snaps back faster with tighter bounces.' },
  },
  variants: {
    slammed: {
      about: 'The chassis slams onto its bump stops with a heavy burst of dust and gravel and almost no rebound.',
      params: { drop: 0.32, bounce: 0.12, coilTurns: 8, dust: 18, gravel: 18, fling: 3.0, ring: 2.2, dip: 0.022, firmness: 1.3 },
    },
    springy: {
      about: 'A light unladen truck bounces back up and rocks on springy coils with only a little dust.',
      params: { drop: 0.22, bounce: 1, coilTurns: 3, dust: 3, gravel: 3, fling: 1.2, ring: 1.0, dip: 0.035, firmness: 1.15 },
    },
    loaded: {
      about: 'A loaded truck sinks low and slowly onto soft springs, then recovers with a low slow wobble and plenty of dust.',
      params: { drop: 0.29, bounce: 0.55, coilTurns: 7, dust: 14, gravel: 8, fling: 1.7, ring: 1.7, dip: 0.03, firmness: 0.68 },
    },
  },
  build(fx) { truck(fx, false); },
  reduced(fx) { truck(fx, true); },
});
