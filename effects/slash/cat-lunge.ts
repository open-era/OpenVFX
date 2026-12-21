import { clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { clawRake, clawTip, lungeCat } from '../../shapes/cat-lunge.ts';

type Param = 'reach' | 'arc' | 'claws' | 'clawLength' | 'width' | 'curve' | 'tail' | 'lunge' | 'dust' | 'sparks';

const DURATION = 1.2;
/** Seconds of crouch before the cat springs. */
const TAKEOFF = 0.14;
/** Everything drawn is gone by this time, so the tail of the play stays empty in every theme. */
const END = DURATION - 0.18;
/** Where the cat starts and the half-size of its drawing quad, in units. */
const X0 = -0.85;
const CAT_W = 0.95;
const CAT_H = 0.68;
/** Floor line inside the cat drawing, in q units (quad half-height is 1). */
const FLOOR_Q = -0.95;

/** One shared builder so the normal and reduced-motion versions cannot drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const reach = p.reach;
  const arc = p.arc * (calm ? 0.55 : 1);
  const claws = Math.max(2, Math.min(4, Math.round(p.claws)));
  const clawLength = p.clawLength * (calm ? 0.85 : 1);
  const width = p.width;
  const curve = p.curve;
  const tailP = p.tail;
  const dustN = Math.round(p.dust);
  const sparkN = Math.round(p.sparks);
  const lungeT = Math.min(0.72, Math.max(0.34, p.lunge * (calm ? 1.1 : 1)));

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const HH = CAT_H;
  const REST_Y = -FLOOR_Q * HH;
  const x1 = X0 + reach;
  const tLand = TAKEOFF + lungeT;
  const tUns = TAKEOFF + 0.36 * lungeT;
  const tFull = Math.min(DURATION - 0.24, tUns + 0.16);
  const tPose = TAKEOFF + 0.54 * lungeT;
  const tRake = TAKEOFF + 0.5 * lungeT;
  const tStrike = Math.min(END - 0.22, tRake + 0.22);
  const tCatOut = tLand + 0.04;
  const outDur = Math.max(0.11, Math.min(0.26, END - tCatOut));

  const flightT = (t: number): number => clamp01((t - TAKEOFF) / lungeT);
  const air = (t: number): number => Math.sin(Math.PI * flightT(t));
  const catX = (t: number): number => X0 + reach * flightT(t);
  const catY = (t: number): number =>
    REST_Y + arc * 4 * flightT(t) * (1 - flightT(t))
    - 0.09 * (1 - ease.smooth(clamp01(t / TAKEOFF)))
    - (t >= tLand ? 0.03 * Math.sin(Math.PI * clamp01((t - tLand) / 0.16)) : 0);
  const rotAt = (t: number): number => {
    const f = flightT(t);
    if (f <= 0 || f >= 1) return 0;
    const slope = (arc * 4 * (1 - 2 * f)) / Math.max(reach, 0.05);
    return Math.max(-0.42, Math.min(0.42, Math.atan(slope) * 0.45 * (calm ? 0.6 : 1)));
  };
  const stretchAt = (t: number): number => {
    if (t <= TAKEOFF) return 0.04;
    if (t < tLand) return 0.04 + 0.78 * ease.outCubic(clamp01((t - TAKEOFF) / (0.43 * lungeT)));
    return 0.82 - 0.62 * ease.smooth(clamp01((t - tLand) / 0.14));
  };
  const archAt = (t: number): number => {
    if (t <= TAKEOFF) return 0.9;
    if (t < tLand) return 0.9 - 0.7 * ease.outCubic(clamp01((t - TAKEOFF) / (0.35 * lungeT)));
    return 0.2 + 0.62 * ease.smooth(clamp01((t - tLand) / 0.14));
  };
  const pawAt = (t: number): number => {
    if (t <= TAKEOFF) return 0.82;
    if (t >= tLand) return 0.86;
    const f = (t - TAKEOFF) / lungeT;
    if (f < 0.26) return lerp(0.82, 0.04, ease.outCubic(f / 0.26));
    if (f < 0.74) return 0.04;
    return lerp(0.04, 0.86, ease.in((f - 0.74) / 0.26));
  };
  const hindAt = (t: number): number => {
    if (t <= TAKEOFF) return 0.14;
    if (t >= tLand) return 0.14 + 0.2 * ease.smooth(clamp01((t - tLand) / 0.2));
    const f = (t - TAKEOFF) / lungeT;
    if (f < 0.22) return lerp(0.14, 0.88, ease.outCubic(f / 0.22));
    if (f < 0.78) return 0.88;
    return lerp(0.88, 0.14, ease.smooth((f - 0.78) / 0.22));
  };
  const tailAt = (t: number): number =>
    Math.max(0.06, Math.min(0.98, tailP * (0.55 + 0.55 * Math.sin(Math.PI * flightT(t)))));
  const outAt = (t: number): number => ease.smooth(clamp01((t - tCatOut) / outDur));

  /** A point of the drawing's q space at time t, as effect-space coordinates: mirrors the shape's own transform. */
  const qToEffect = (qx: number, qy: number, t: number): [number, number] => {
    const lx = qx * HH;
    const ly = qy * HH;
    const r = rotAt(t);
    const c = Math.cos(r);
    const sn = Math.sin(r);
    return [catX(t) + lx * c - ly * sn, catY(t) + lx * sn + ly * c];
  };
  /** The near forepaw's centre in effect coordinates, from the same formulas as lungeCat. */
  const pawPos = (t: number): [number, number] => {
    const s = stretchAt(t);
    const pw = pawAt(t);
    const qx = lerp(0.96 + 0.12 * s, 0.64 + 0.08 * s, pw);
    const qy = lerp(0.0, -0.86, pw);
    return qToEffect(qx, qy, t);
  };

  // ---- 1. Ground cast shadow, sliding under the pouncing cat and tightening as it lands.
  const shadowRole: Role = fx.recoloured('shadow') ? 'secondary' : 'dark';
  const shadowK = 0.96 + 0.04 * k;
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: DURATION,
    pos: (u) => { const t = u * DURATION; return [catX(t) + 0.04, 0.02]; },
    size: [
      (u) => { const t = u * DURATION; return (0.86 - 0.26 * air(t)) * shadowK; },
      (u) => { const t = u * DURATION; return (0.42 - 0.12 * air(t)) * shadowK; },
    ],
    color: shadowRole, color2: shadowRole,
    alpha: (u) => {
      const t = u * DURATION;
      const base = 0.5 - 0.17 * air(t);
      const inA = ease.smooth(clamp01(t / 0.05));
      const outA = 1 - ease.smooth(clamp01((t - tLand - 0.02) / Math.max(0.1, END - tLand - 0.04)));
      return base * inA * outA;
    },
    glow: soft ? 0.14 : 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.32 },
  });

  // ---- 2. Dust kicked back by the hind paws at push-off (spatial in 3D, planar box in 2D).
  const takeX = X0 - 0.26;
  const takeY = 0.09;
  const dCount = Math.round(dustN * fx.intensity * (calm ? 0.45 : 1));
  const room = (start: number, emit: number): number => Math.max(0.1, END - start - emit);
  if (dCount > 0) {
    const at = TAKEOFF - 0.03;
    const emit = 0.045;
    const lifeMax = Math.min(0.5, room(at, emit) * 0.95);
    fx.sprites({
      name: 'dust', at, sprite: 'puff', count: Math.max(1, Math.round(dCount * 0.7)), emit,
      life: [lifeMax * 0.55, lifeMax],
      from: { shape: 'box', w: 0.36, h: 0.1, at: [takeX, takeY] },
      flight: { from3d: { shape: 'sphere', at: [takeX, 0.11, 0], r: 0.16 }, tilt: 0.32, dragZ: 2.2 },
      dir: Math.PI, spread: 0.85,
      speed: calm ? [0.5, 1.5] : [0.9, 2.6],
      gravity: 1.1, drag: 2.4,
      size: [0.085 * (0.85 + 0.15 * k), 0.19 * (0.85 + 0.15 * k)],
      sizeOver: keys([0, 0.6], [0.18, 1], [0.66, 0.88], [0.92, 0], [1, 0]),
      alpha: flat ? 0.9 : 0.6,
      alphaOver: keys([0, 0.25], [0.14, 1], [0.62, 0.84], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.24 : 0.04,
    });
  }

  // ---- 3. Motion trail ribbon behind the cat along its leap arc.
  const tTrailAt = TAKEOFF * 0.6;
  const tTrailDur = DURATION - tTrailAt - 0.01;
  const trailW = 0.34 * (0.85 + 0.15 * k);
  const settleTrail = (t: number): number => ease.smooth(clamp01((t - tLand) / 0.14));
  const trailTail = (t: number): number => {
    const p = flightT(t);
    return lerp(Math.max(0, p - 0.5), 1, settleTrail(t));
  };
  fx.ribbon({
    name: 'trail', at: tTrailAt, dur: tTrailDur, segments: 26,
    path: (s) => [X0 + reach * s, REST_Y + arc * 4 * s * (1 - s) + 0.06],
    head: (u) => flightT(tTrailAt + u * tTrailDur),
    tail: (u) => trailTail(tTrailAt + u * tTrailDur),
    width: (u) => trailW * (0.65 + 0.35 * air(tTrailAt + u * tTrailDur)),
    taper: (s) => Math.sin(Math.PI * clamp01(s)) ** 0.8 + 0.05,
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : fall(0.5),
    glow: soft ? 0.85 : 0.15,
  });

  // ---- 4. The cat itself: a drawn figure standing upright in the scene, leaping along the arc.
  fx.shape(lungeCat, {
    name: 'cat', dur: DURATION,
    pos: (u) => { const t = u * DURATION; return [catX(t), catY(t)]; },
    rot: (u) => rotAt(u * DURATION),
    size: [CAT_W, CAT_H],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: (u) => 1 - ease.smooth(clamp01((u * DURATION - (END - 0.08)) / 0.08)),
    glow: soft ? 0.22 : 0.05,
    p: {
      stretch: (u) => stretchAt(u * DURATION),
      arch: (u) => archAt(u * DURATION),
      paw: (u) => pawAt(u * DURATION),
      hind: (u) => hindAt(u * DURATION),
      tail: (u) => tailAt(u * DURATION),
      out: (u) => outAt(u * DURATION),
    },
  });

  // ---- 5. Claw rake: parallel hooked tears sweeping down in front of the strike point.
  const rakeX = x1 + 0.22;
  const rakeY = 0.7;
  const rakeHalf = 0.76 * (0.94 + 0.06 * k);
  const rakeDur = DURATION - tRake - 0.01;
  const sweepU = clamp01((tStrike - tRake) / rakeDur);
  const holdT = Math.min(END - 0.14, tStrike + 0.12);
  const holdU = clamp01((holdT - tRake) / rakeDur);
  const endU = clamp01((END - tRake) / rakeDur);
  fx.shape(clawRake, {
    name: 'rake', at: tRake, dur: rakeDur,
    pos: [rakeX, rakeY],
    rot: fx.rand.range(-0.06, 0.06) + (calm ? 0 : 0.04),
    size: [rakeHalf, rakeHalf],
    color: 'core', color2: 'secondary', color3: 'accent',
    alpha: (u) => 1 - ease.smooth(clamp01((tRake + u * rakeDur - (END - 0.12)) / 0.12)),
    glow: soft ? 0.9 : 0.18,
    p: {
      claws,
      bow: 0.1 + 0.42 * curve,
      width,
      sweep: (u) => calm ? ease.outCubic(clamp01(u / 0.25)) : ease.outCubic(clamp01(u / Math.max(0.05, sweepU))),
      out: (u) => ease.in(clamp01((u - holdU) / Math.max(0.05, endU - holdU))),
      glow: 1,
    },
  });

  // ---- 6. Unsheathing claws: solid 3D spikes sliding out of both forepaws at distinct depths.
  const [pawX, pawY] = pawPos(tPose);
  const clawDur = DURATION - tUns - 0.01;
  const growU = Math.max(0.06, (tFull - tUns) / clawDur);
  const tE0 = Math.min(tStrike + 0.12, END - 0.16);
  const e0u = clamp01((tE0 - tUns) / clawDur);
  const e1u = clamp01((END - tUns) / clawDur);
  const grow = (u: number): number => ease.outCubic(clamp01(u / growU));
  const erodeC = (u: number): number => ease.in(clamp01((u - e0u) / Math.max(0.04, e1u - e0u)));
  const clawLen = clawLength * (0.94 + 0.06 * k);
  const mid = (claws - 1) / 2;
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < claws; i += 1) {
      const lat = side * 0.18 + (i - mid) * 0.1;
      const rot = -side * 0.12 + (i - mid) * 0.1 + fx.rand.range(-0.02, 0.02);
      fx.mesh({
        name: 'claws', geometry: 'spikes', at: tUns, dur: clawDur, count: 1,
        pos: [pawX + 0.04, lat, pawY * 0.93],
        rot,
        tilt: Math.PI / 2 + 0.44,
        size: (u) => clawLen * grow(u),
        speed: 0.62, lift: 0.25, gravity: 2.4, drag: 0.6, spin: 0, variation: 0,
        color: 'accent', color2: 'primary', color3: 'core', rim: 0.6, emissive: soft ? 0.36 : 0.16,
        erode: erodeC, alpha: 1,
        fallback: {
          shape: clawTip,
          spec: {
            at: tUns, dur: clawDur,
            pos: [pawX + 0.1 + 0.03 * side, pawY * 0.96 - 0.05 + lat * 0.55],
            rot,
            size: (u) => 0.5 * p.clawLength * grow(u),
            color: 'accent', color2: 'primary', color3: 'core',
            alpha: (u) => 1 - erodeC(u),
            glow: soft ? 0.6 : 0.1,
            p: { bend: 0.3 },
          },
        },
      });
    }
  }

  // ---- 7. Landing dust burst around the paws as the cat strikes.
  if (dCount > 0) {
    const landX = x1 + 0.2;
    const landY = 0.09;
    const at = tLand - 0.02;
    const emit = 0.05;
    const lifeMax = Math.min(0.55, room(at, emit) * 0.95);
    fx.sprites({
      name: 'dust', at, sprite: 'puff', count: dCount, emit,
      life: [lifeMax * 0.5, lifeMax],
      from: { shape: 'box', w: 0.62, h: 0.14, at: [landX, landY] },
      flight: { from3d: { shape: 'sphere', at: [landX, 0.13, 0], r: 0.24 }, tilt: 0.36, dragZ: 2.4 },
      dir: Math.PI, spread: 1.7,
      speed: calm ? [0.5, 1.6] : [1.0, 3.2],
      gravity: 1.3, drag: 2.6,
      size: [0.09 * (0.85 + 0.15 * k), 0.2 * (0.85 + 0.15 * k)],
      sizeOver: keys([0, 0.62], [0.15, 1], [0.62, 0.88], [0.9, 0], [1, 0]),
      alpha: flat ? 0.92 : 0.62,
      alphaOver: keys([0, 0.25], [0.12, 1], [0.6, 0.85], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.26 : 0.04,
    });
  }

  // ---- 8. Bright flecks flung off the claw rake at the strike.
  if (sparkN > 0) {
    const strikeX = x1 + 0.26;
    const strikeY = 0.6;
    const at = tStrike - 0.05;
    const emit = 0.1;
    const lifeMax = Math.min(0.36, room(at, emit) * 0.95);
    fx.sprites({
      name: 'sparks', at, sprite: 'spark', count: Math.max(1, Math.round(sparkN * fx.intensity * (calm ? 0.45 : 1))), emit,
      life: [lifeMax * 0.5, lifeMax],
      from: { shape: 'disc', r: 0.16, at: [strikeX, strikeY] },
      flight: { from3d: { shape: 'sphere', at: [strikeX, strikeY, 0], r: 0.16 }, tilt: 0.38, dragZ: 1.8 },
      speed: calm ? [1.0, 2.6] : [2.2, 5.6],
      gravity: 4.6, drag: 1.6,
      size: [0.032 * (0.9 + 0.1 * k), 0.062 * (0.9 + 0.1 * k)],
      aspect: [2.0, 3.6],
      sizeOver: fall(0.35),
      alphaOver: flat ? keys([0, 1], [0.5, 1], [1, 0]) : fall(0.45),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0.22,
      velocityStretch: calm ? 0 : 0.45,
    });
  }

  // ---- 9. Strike light, camera feel and sounds.
  fx.light({
    name: 'rake', at: tStrike, dur: Math.min(0.26, DURATION - tStrike - 0.05),
    pos: [x1 + 0.24, 0.62], color: 'accent',
    intensity: keys([0, 0.9 * k], [0.2, 1.5 * k], [0.65, 0.8 * k], [1, 0]),
    radius: rakeHalf * 2.2 + 0.8,
  });
  fx.feel(calm ? { at: tStrike, hitstop: 20 } : { at: tStrike, shake: 0.16, hitstop: 28, zoom: 0.013 });
  fx.sound('whoosh', { at: TAKEOFF - 0.02, pitch: 1.12, volume: 0.45 });
  fx.sound('slash', { at: tUns + 0.04, pitch: 1.42, volume: 0.5 });
  fx.sound('slash', { at: tStrike - 0.06, pitch: 1.2, volume: 0.85 });
  fx.sound('step', { at: tLand, pitch: 0.82, volume: 0.5 });
}

export default defineEffect({
  id: 'slash.cat-lunge',
  title: 'Lunging cat unsheathes claws',
  category: 'slash',
  use: 'Play when a cat or clawed beast pounces at a target in front of it (+x): it crouches, leaps forward, unsheathes its claws in mid-air and rakes across the target, kicking dust up at take-off and landing. Place it on the cat, at its feet.',
  find: {
    en: ['cat lunge', 'cat pounce', 'pouncing cat', 'unsheathe claws', 'claws unsheathing', 'claw rake lunge', 'feline pounce', 'beast pounce'],
    zh: ['猫扑', '猫扑爪', '猫科扑击', '利爪伸出', '亮爪扑击', '猫突袭'],
  },
  events: ['attack.slash', 'attack.melee'],
  timing: 'once',
  duration: DURATION,
  extent: 1.86,
  center: [0.16, 0.74],
  extentMax: 2.15,
  elemental: true,
  kind: 'figure',
  objects: ['cat'],
  params: {
    reach: { default: 1.6, min: 1.0, max: 2.1, about: 'How far the cat lunges forward, in units.' },
    arc: { default: 0.58, min: 0.22, max: 0.92, about: 'Peak height of the leap arc above the floor, in units.' },
    claws: { default: 3, min: 2, max: 4, about: 'Unsheathed claws on each forepaw, and matching tears in the rake; rounded to a whole number.' },
    clawLength: { default: 0.5, min: 0.28, max: 0.78, about: 'Length of each claw when fully unsheathed, in units.' },
    width: { default: 0.115, min: 0.065, max: 0.175, about: 'Thickness of each claw tear in the rake.' },
    curve: { default: 0.42, min: 0.15, max: 0.7, about: 'How hooked the claw tears bow forward: 0.15 nearly straight, 0.7 deeply hooked.' },
    tail: { default: 0.55, min: 0.1, max: 0.95, about: 'How high the cat tail streams and curls as it pounces.' },
    lunge: { default: 0.58, min: 0.4, max: 0.68, about: 'Seconds the leap takes from push-off to landing.' },
    dust: { default: 14, min: 0, max: 32, about: 'Number of dust puffs each push-off and landing kicks up; 0 for none.' },
    sparks: { default: 12, min: 0, max: 32, about: 'Number of bright flecks flung from the claw rake; 0 for none.' },
  },
  variants: {
    panther: {
      about: 'A huge dark panther pounce: longer leap, high arc, four heavy claws and a thick hooked rake.',
      colors: ['#7b5cff', '#21124d', '#f1e6ff', '#ffffff'],
      params: { reach: 1.95, arc: 0.78, claws: 4, clawLength: 0.7, width: 0.165, curve: 0.6, lunge: 0.66 },
      speed: 0.9,
    },
    kitten: {
      about: 'A quick little-kitten hop: short low leap, two tiny claws, a thin rake and lots of sparks.',
      params: { reach: 1.15, arc: 0.32, claws: 2, clawLength: 0.32, width: 0.08, dust: 8, sparks: 28, lunge: 0.42, curve: 0.28 },
      speed: 1.25,
    },
    shredder: {
      about: 'A frantic shredding rake: four wide hooked tears, heavy dust and a slow landing.',
      params: { claws: 4, curve: 0.68, width: 0.16, dust: 30, sparks: 30, lunge: 0.64, tail: 0.8 },
      speed: 0.86,
    },
    ghost: {
      about: 'A pale spectral cat that pounces in rising blue-white light with barely a dust puff.',
      colors: ['#bfe9ff', '#27456e', '#e8f7ff', '#ffffff'],
      params: { dust: 0, sparks: 8, tail: 0.9 },
      opacity: 0.92,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
