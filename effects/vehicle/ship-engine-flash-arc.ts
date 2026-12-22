import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type CustomSolid = { kind: 'custom'; positions: number[]; indices: number[] };

// Nacelle revolved around +x (z up) matching engineNacelle's pod and flared bell proportions.
function nacelleHull(aspect: number, segs = 20): CustomSolid {
  const rings: [number, number][] = [
    [-0.95, 0.01],
    [-0.93, 0.12],
    [-0.86, 0.19],
    [-0.22, 0.2],
    [-0.15, 0.22],
    [0.08, 0.26],
    [0.32, 0.34],
    [0.54, 0.43],
    [0.7, 0.48],
    [0.68, 0.43],
    [0.58, 0.35],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x, r] of rings) {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      positions.push(x, r * aspect * Math.cos(a), r * aspect * Math.sin(a));
    }
  }
  for (let row = 0; row < rings.length - 1; row++) {
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const a = row * segs + i;
      const b = row * segs + j;
      const c = (row + 1) * segs + j;
      const d = (row + 1) * segs + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices };
}

function nozzleThroat(aspect: number, segs = 18): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [x, r] of [[0.61, 0.32], [0.65, 0.32], [0.66, 0.01]] as const) {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      positions.push(x, r * aspect * Math.cos(a), r * aspect * Math.sin(a));
    }
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const a = row * segs + i;
      const b = row * segs + j;
      const c = (row + 1) * segs + j;
      const d = (row + 1) * segs + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom', positions, indices };
}

type Params = 'reach' | 'bend' | 'thickness' | 'ringRadius' | 'sparks' | 'sparkSpeed' | 'smoke' | 'engineSize';

const DURATION = 0.9;
const ENG_H = 1.0;
const ENG_INSET = ENG_H * (2 - Math.sqrt(3));

/** Shared builder for the full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, bend, thickness, ringRadius, sparks, sparkSpeed, smoke, engineSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.6 : 1;
  // Per-play variation: the arc leans and swells a little, the engine and flash sit at a small seeded angle.
  const tilt = fx.rand.range(-0.16, 0.16);
  const grow = fx.rand.range(0.92, 1.08);
  const lie = fx.rand.range(-0.05, 0.05);
  const spin = fx.rand.angle();

  // ---- 1. Expanding shock ring and a quieter inner echo, tilted around the nozzle axis (+x).
  const ringQuad = ringRadius * 1.16 * k;
  fx.shape(ring, {
    name: 'ring', at: 0.02, dur: 0.44, facing: [1, 0, 0.4], pos: [0.16, ENG_H, -ENG_INSET],
    size: [ringQuad, ringQuad],
    color: 'accent', color2: 'core', glow: soft ? 0.9 : 0.45,
    alpha: flat ? 1 : keys([0, 1], [0.25, 0.95], [0.82, 0], [1, 0]),
    p: {
      radius: ramp(0.10, 0.86, ease.outCubic),
      width: keys([0, 0.13], [0.15, 0.11], [0.55, 0.06], [0.84, 0], [1, 0]),
      bloom: soft ? 1 : 0.4,
    },
  });
  fx.shape(ring, {
    name: 'ring', at: 0.1, dur: 0.36, facing: [1, 0, 0.28], pos: [0.06, ENG_H + lie * 0.3, -ENG_INSET],
    size: [ringQuad * 0.72, ringQuad * 0.72],
    color: 'primary', color2: 'accent', glow: soft ? 0.7 : 0.35,
    alpha: flat ? 1 : keys([0, 1], [0.3, 0.8], [0.8, 0], [1, 0]),
    p: {
      radius: ramp(0.18, 0.84, ease.outCubic),
      width: keys([0, 0.085], [0.2, 0.07], [0.55, 0.04], [0.82, 0], [1, 0]),
      bloom: soft ? 0.8 : 0.3,
    },
  });

  // ---- 2. 3D engine nacelle object, its mouth anchored at the effect origin facing +x.
  const ew = 0.85 * engineSize;
  const aspect = 0.8;
  const engineOut = keys([0, 0.72], [1, 1]);
  const engineShrink = (u: number): number => (flat ? 1 - ease.in(engineOut(u)) : 1);
  const engineAlpha = flat ? 1 : keys([0, 1], [0.68, 1], [0.96, 0], [1, 0]);
  const finOutline: readonly Vec2[] = [
    [-0.82, 0.14 * aspect],
    [-0.3, 0.14 * aspect],
    [-0.66, 0.46 * aspect],
  ];
  const engMesh = {
    name: 'engine', fallback: 'none' as const, at: 0, dur: 0.7,
    pos: [-0.7 * ew, ENG_INSET, ENG_H] as Vec3, rot: 0, tilt: -tilt * 0.12, variation: 0,
    size: (u: number) => ew * engineShrink(u),
    alpha: engineAlpha, rim: 0.5, emissive: soft ? 0.05 : 0.02,
  };
  fx.mesh({ ...engMesh, geometry: { kind: 'extrude', outline: finOutline, depth: 0.07 * aspect, bevel: 0.012 }, color: 'primary', color2: 'secondary', color3: 'accent' });
  fx.mesh({ ...engMesh, geometry: nacelleHull(aspect), color: 'primary', color2: 'secondary', color3: 'accent' });
  fx.mesh({ ...engMesh, geometry: { kind: 'extrude', outline: [[-0.2, -0.25 * aspect], [-0.1, -0.25 * aspect], [-0.1, 0.25 * aspect], [-0.2, 0.25 * aspect]], depth: 0.42 * aspect, bevel: 0.03 }, color: 'secondary', color2: 'accent', color3: 'primary' });
  fx.mesh({ ...engMesh, geometry: nozzleThroat(aspect), color: 'accent', color2: 'core', color3: 'primary', emissive: soft ? 0.65 : 0.25 });

  // ---- 3. Ignition flash at the mouth: hot star body, soft halo on soft themes, and a point light.
  fx.shape(burst, {
    name: 'flash', at: 0, dur: 0.22, pos: [0.04, ENG_H, 0.06 - ENG_INSET], rot: spin,
    size: [u => (0.62 + 0.55 * ease.outExpo(u)) * k, u => (0.50 + 0.44 * ease.outExpo(u)) * k],
    color: 'accent', color2: 'core', glow: soft ? 0.95 : 0.65,
    alpha: keys([0, 1], [0.45, 1], [0.92, 0], [1, 0]),
    p: { radius: ramp(0.76, 1.05, ease.out), spikes: 9, sharp: 1.35, inner: 0.10, jitter: 0.55 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: 0, dur: 0.2, pos: [0.03, ENG_H, -ENG_INSET], size: [1.34 * k, 1.08 * k],
      color: 'primary', color2: 'core', glow: 0.9,
      alpha: keys([0, 1], [0.35, 0.7], [1, 0]),
      p: { radius: 0.95, power: 2.1 },
    });
  }
  fx.light({
    name: 'flash', at: 0.01, dur: 0.34, pos: [0.06, ENG_H], color: 'primary', radius: 3.3 * k,
    intensity: keys([0, 0], [0.06, 1.9 * k], [0.3, 0.6 * k], [1, 0]),
  });

  // ---- 4. Main flash arc: a crescent bow that snaps outward from the mouth around +x.
  const arcDur = 0.46;
  const arcWidth = (u: number): number =>
    thickness * k * keys([0, 0.86], [0.16, 1], [0.55, 0.84], [0.84, 0], [1, 0])(u);
  const arcPath = (extra: (u: number) => number, zOff = 0) => (s: number, u: number): Vec3 => {
    const ang = (s - 0.5) * 2 * bend + tilt;
    const open = 0.2 + 0.8 * ease.outCubic(Math.min(1, u / 0.62));
    const r = reach * grow * open + extra(u);
    const zBow = r * 0.22 * Math.cos((s - 0.5) * Math.PI) + zOff;
    return [Math.cos(ang) * r, ENG_H + lie + Math.sin(ang) * r, zBow - ENG_INSET];
  };
  const arcHead = keys([0, 0.38], [0.12, 1], [1, 1]);
  const arcAlpha = soft ? keys([0, 0.92], [0.3, 1], [0.78, 0.62], [0.95, 0], [1, 0]) : 1;
  // The cool outer sheath gives the hot arc a wide second-colour flank in every theme.
  const rimWidth = (u: number): number => arcWidth(u) * 1.4;
  fx.ribbon({
    name: 'arc', dur: arcDur, path: arcPath(() => 0, -0.08), head: arcHead, width: rimWidth,
    color: 'secondary', alpha: arcAlpha, glow: soft ? 0.55 : 0.25, segments: 30,
  });
  const bodyColors: readonly Role[] = soft
    ? ['primary', 'primary', 'accent', 'core', 'accent', 'primary', 'primary']
    : ['primary', 'primary', 'primary', 'core', 'primary', 'primary', 'primary'];
  fx.ribbon({
    name: 'arc', dur: arcDur, path: arcPath(() => 0, 0), head: arcHead, width: arcWidth,
    color: bodyColors, alpha: arcAlpha, glow: soft ? 0.85 : 0.55, segments: 30,
  });
  const edgeWidth = (u: number): number => arcWidth(u) * 0.34;
  const edgeColors: readonly Role[] = soft
    ? ['primary', 'accent', 'core', 'core', 'core', 'accent', 'primary']
    : ['primary', 'primary', 'core', 'core', 'core', 'primary', 'primary'];
  fx.ribbon({
    name: 'arc', dur: arcDur, path: arcPath(u => 0.34 * arcWidth(u), 0.1), head: arcHead, width: edgeWidth,
    color: edgeColors,
    alpha: arcAlpha, glow: 1, segments: 30,
  });

  // ---- 5. Hot sparks thrown along +x, and buoyant embers drifting up behind them.
  const sparkN = Math.max(2, Math.round(sparks * fx.intensity));
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: 0.01, emit: 0.05, count: sparkN,
    from: { shape: 'disc', r: 0.11 * engineSize, at: [0.03, ENG_H] },
    depthOffset: (pt) => (pt.r[3] - 0.5) * (0.25 + pt.u * 1.5) - ENG_INSET,
    dir: tilt * 0.4, spread: 1.15, speed: [0.42 * sparkSpeed * motion, sparkSpeed * motion],
    drag: 3.2, gravity: 2.4, life: [0.22, 0.46],
    size: [0.042 * k, 0.082 * k], aspect: [2.4, 4.2], rot: 'velocity',
    velocityStretch: { amount: 0.55, max: 4.5 },
    sizeOver: fall(0.22), alphaOver: fade(0.02, 0.45),
    color: ['core', 'primary', 'secondary'], glow: 0.88,
  });
  const emberN = Math.max(2, Math.round(sparks * 0.55 * fx.intensity));
  fx.sprites({
    name: 'embers', sprite: 'mote', at: 0.03, emit: 0.06, count: emberN,
    from: { shape: 'disc', r: 0.12 * engineSize, at: [0.02, ENG_H] },
    depthOffset: (pt) => (pt.r[3] - 0.5) * (0.25 + pt.u * 1.4) - ENG_INSET,
    dir: tilt * 0.3, spread: 1.6, speed: [0.6, 2.4 * motion], drag: 1.6,
    gravity: -1.1, life: [0.38, 0.62],
    size: [0.045 * k, 0.09 * k], sizeOver: keys([0, 0.2], [0.55, 1], [1, 0]),
    alphaOver: fade(0.05, 0.55), rot: [0, 6.28], spin: calm ? 0 : [-2, 2],
    color: ['core', 'primary', 'secondary'], glow: 0.72,
  });

  // ---- 6. Exhaust puffs rolling out of the nozzle and cooling behind the spark fan.
  const smokeN = Math.max(2, Math.round(smoke * fx.intensity));
  fx.sprites({
    name: 'smoke', sprite: 'puff', at: 0.02, emit: 0.12, count: smokeN,
    from: { shape: 'disc', r: 0.09 * engineSize, at: [0.04, ENG_H] },
    depthOffset: (pt) => (pt.r[3] - 0.5) * (0.22 + pt.u * 1.25) - ENG_INSET,
    dir: tilt * 0.4, spread: 1.25, speed: [2.2 * motion, 5.0 * motion], drag: 1.1,
    gravity: -0.5, life: [0.3, 0.5],
    size: [0.11 * k, 0.23 * k], sizeOver: keys([0, 0.3], [0.45, 1], [1, 1.5]),
    alpha: flat ? 1 : 0.42, alphaOver: keys([0, 0.8], [0.15, 1], [0.5, 0.55], [1, 0]),
    rot: [0, 6.28], spin: [-0.9, 0.9],
    color: ['accent', 'primary', 'secondary'], glow: 0.05,
  });

  fx.feel({ shake: 0.26, zoom: 0.028, hitstop: 28 });
  fx.sound('zap', { volume: 0.65, pitch: 0.9 });
  fx.sound('whoosh', { at: 0.03, volume: 0.5, pitch: 0.82 });
}

export default defineEffect({
  id: 'vehicle.ship-engine-flash-arc',
  title: 'Ship engine flash arc',
  category: 'vehicle',
  use: 'Play at a spaceship\'s engine mouth, facing right, when the engine ignites and throws a bright crescent flash arc and spark burst.',
  find: {
    en: ['ship engine flash arc', 'spaceship thruster flash', 'engine ignition arc', 'sci-fi engine burst', 'ship boost flash'],
    zh: ['飞船引擎闪光弧', '引擎点火弧光', '飞船推进闪现'],
  },
  events: ['dash', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  center: [0.22, ENG_H],
  extent: 2.05,
  extentMax: 3.0,
  kind: 'rings',
  objects: ['engine'],
  elemental: true,
  params: {
    reach: { default: 1.9, min: 1.1, max: 2.6, about: 'How far the flash arc bows out from the engine mouth in units.' },
    bend: { default: 0.82, min: 0.45, max: 1.25, about: 'Half-angle the flash arc wraps around the engine, in radians; larger opens the bow taller.' },
    thickness: { default: 0.34, min: 0.16, max: 0.56, about: 'Thickness of the flash arc at its middle in units.' },
    ringRadius: { default: 1.65, min: 0.9, max: 2.35, about: 'How far the shock ring expands from the engine mouth in units.' },
    sparks: { default: 28, min: 8, max: 56, about: 'How many hot sparks are thrown out; drifting embers follow at a little over half this many.' },
    sparkSpeed: { default: 7.5, min: 4, max: 11, about: 'Exit speed of the fastest sparks in units per second.' },
    smoke: { default: 7, min: 2, max: 14, about: 'How many exhaust puffs trail away from the nozzle.' },
    engineSize: { default: 1, min: 0.7, max: 1.3, about: 'Scale of the engine nacelle drawn at the mouth.' },
  },
  variants: {
    hyperjump: {
      about: 'A massive hyperjump burst: a huge white-cyan arc throws a storm of sparks inside a wide shock ring.',
      colors: ['#8ff6ff', '#2f7bff', '#f4ffff'],
      params: { reach: 2.6, bend: 1.25, thickness: 0.56, ringRadius: 2.35, sparks: 56, sparkSpeed: 9.8, engineSize: 1.3 },
    },
    ionCrackle: {
      about: 'A harsh ionic discharge: a thick electric-blue arc with dense, fast sparks and no exhaust smoke.',
      colors: ['#b9efff', '#4b5dff', '#fff3c4'],
      params: { thickness: 0.56, reach: 1.75, bend: 1.12, ringRadius: 1.5, sparks: 52, sparkSpeed: 10.5 },
      parts: { smoke: { off: true } },
    },
    ramjet: {
      about: 'A warm ramjet ignition: a broad low orange arc with heavy exhaust puffs and a slow ring, played at a slower pace.',
      colors: ['#ff9a3c', '#d23a1c', '#ffe482'],
      params: { reach: 2.15, bend: 0.62, thickness: 0.46, ringRadius: 1.9, sparks: 20, sparkSpeed: 6.5, smoke: 14 },
      speed: 0.85,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
