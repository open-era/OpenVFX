import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { joltBrackets } from '../../shapes/vehicle-fuel-tank-jolt.ts';

type Param = 'jolt' | 'rock' | 'cameraShake' | 'freq' | 'damping' | 'sparks' | 'dust' | 'fuel' | 'ring';

/** Whole play, seconds: a whole number of drawings at 15 and 12 frames a second. */
const DURATION = 2.0;
/** Tank dimensions in effect units (right, up, depth). */
const TANK_HALF = 0.78;
const TANK_R = 0.5;
/** Height of the tank centre above the ground at rest. */
const TANK_Y = 1.12;
const CRADLE_HALF = 1.36;
const CRADLE_DEPTH = 1.28;
const SADDLE_X = 0.62;
const BAND_X = 0.62;
const CAP_X = 0.42;
const CAP_H = 0.33;
/** A flat 2D host shows ground solids from 30 degrees above, shortening height by cos(30 deg). */
const GROUND_TILT = Math.sqrt(0.75);
/** Point where the impact lands, on the left saddle seam. */
const HIT_X = -SADDLE_X;
const HIT_H = 0.7;
/** Centre height of the camera-jolt brackets. */
const FRAME_Y = 1.05;

/** One ground skid: a low base with two concave saddles that cradle the tank barrel. */
function cradleOutline(): Vec2[] {
  const base = 0.18;
  const side = 0.32;
  const wall = 0.7;
  const arcHalf = 0.22;
  const arcR = TANK_R + 0.025;
  const pts: Vec2[] = [[-CRADLE_HALF, 0], [CRADLE_HALF, 0], [CRADLE_HALF, base]];
  const saddle = (cx: number): void => {
    pts.push([cx + side, base], [cx + side, wall]);
    for (let i = 0; i <= 6; i += 1) {
      const dx = arcHalf - (2 * arcHalf * i) / 6;
      pts.push([cx + dx, TANK_Y - Math.sqrt(arcR * arcR - dx * dx)]);
    }
    pts.push([cx - side, wall], [cx - side, base]);
  };
  saddle(SADDLE_X);
  saddle(-SADDLE_X);
  pts.push([-CRADLE_HALF, base]);
  return pts;
}

type CustomMesh = { kind: 'custom'; positions: number[]; indices: number[] };

/** A horizontal fuel tank barrel: a cylinder along x closed by two ellipsoidal domes. */
function tankSolid(): CustomMesh {
  const seg = 16;
  const dome = 0.44;
  const R = TANK_R;
  const steps = 5;
  const rings: Vec2[] = [];
  for (let k = 1; k <= steps; k += 1) {
    const t = (k / steps) * (Math.PI / 2);
    rings.push([-(TANK_HALF + dome) + dome * (1 - Math.cos(t)), R * Math.sin(t)]);
  }
  for (let k = 0; k < steps; k += 1) {
    const t = (1 - k / steps) * (Math.PI / 2);
    rings.push([TANK_HALF + dome - dome * (1 - Math.cos(t)), R * Math.sin(t)]);
  }
  const positions: number[] = [-(TANK_HALF + dome), 0, 0];
  const base = (i: number): number => 1 + i * seg;
  for (const [x, r] of rings) {
    for (let j = 0; j < seg; j += 1) {
      const a = (j / seg) * TAU;
      positions.push(x, Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  const tipR = positions.length / 3;
  positions.push(TANK_HALF + dome, 0, 0);
  const indices: number[] = [];
  for (let j = 0; j < seg; j += 1) {
    const j2 = (j + 1) % seg;
    indices.push(0, base(0) + j2, base(0) + j);
  }
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < seg; j += 1) {
      const j2 = (j + 1) % seg;
      const a = base(i) + j, b = base(i) + j2, c = base(i + 1) + j2, d = base(i + 1) + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const lastBase = base(rings.length - 1);
  for (let j = 0; j < seg; j += 1) {
    const j2 = (j + 1) % seg;
    indices.push(tipR, lastBase + j, lastBase + j2);
  }
  return { kind: 'custom', positions, indices };
}

/** A raised strap ring that wraps around the tank barrel at `cx`. */
function bandSolid(cx: number): CustomMesh {
  const seg = 14;
  const hw = 0.08;
  const rIn = TANK_R - 0.03;
  const rEdge = TANK_R + 0.008;
  const rOut = TANK_R + 0.055;
  const prof: Vec2[] = [[cx - hw, rEdge], [cx - hw * 0.62, rOut], [cx + hw * 0.62, rOut], [cx + hw, rEdge]];
  const positions: number[] = [];
  const pushRing = (x: number, r: number): void => {
    for (let j = 0; j < seg; j += 1) {
      const a = (j / seg) * TAU;
      positions.push(x, Math.cos(a) * r, Math.sin(a) * r);
    }
  };
  for (const [x, r] of prof) pushRing(x, r);
  pushRing(cx - hw, rIn);
  pushRing(cx + hw, rIn);
  const innerBase = prof.length * seg;
  const indices: number[] = [];
  const base = (i: number): number => i * seg;
  for (let i = 0; i < prof.length - 1; i += 1) {
    for (let j = 0; j < seg; j += 1) {
      const j2 = (j + 1) % seg;
      const a = base(i) + j, b = base(i) + j2, c = base(i + 1) + j2, d = base(i + 1) + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  for (let j = 0; j < seg; j += 1) {
    const j2 = (j + 1) % seg;
    const a = innerBase + j, b = innerBase + j2, c = innerBase + seg + j2, d = innerBase + seg + j;
    indices.push(a, c, b, a, d, c);
  }
  for (let j = 0; j < seg; j += 1) {
    const j2 = (j + 1) % seg;
    const oL = base(0), oR = base(prof.length - 1);
    const iL = innerBase, iR = innerBase + seg;
    indices.push(oL + j, iL + j, iL + j2, oL + j, iL + j2, oL + j2);
    indices.push(oR + j, oR + j2, iR + j2, oR + j, iR + j2, iR + j);
  }
  return { kind: 'custom', positions, indices };
}

const TANK_GEOM = tankSolid();
const CRADLE_GEOM = { kind: 'extrude' as const, outline: cradleOutline(), depth: CRADLE_DEPTH, bevel: 0.025 };
const BAND_GEOMS = [bandSolid(-BAND_X), bandSolid(BAND_X)];
const CAP_GEOM = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [[0.17, 0], [0.17, 0.09], [0.105, 0.13], [0.105, 0.22], [0.15, 0.25], [0.15, 0.3], [0.055, 0.33]] as Vec2[],
};

function play(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Readonly<Record<Param, number>>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  // Each play jolts a little off-axis and out of step, so two hits never look stamped.
  const seedPhase = fx.rand.range(-0.16, 0.16);
  const seedLead = fx.rand.sign();
  const ampJolt = p.jolt * (calm ? 0.28 : 1);
  const ampRock = p.rock * (calm ? 0.25 : 1) * seedLead;
  const omega = TAU * p.freq * (calm ? 0.72 : 1);
  const damp = p.damping * (calm ? 1.35 : 1);
  const throwK = k * (calm ? 0.5 : 1);

  // Damped bounce: the tank lifts off its saddles, lands, and rebounds smaller until it rests.
  const envAt = (t: number): number => {
    if (t <= 0 || t >= 1.5) return 0;
    return Math.exp(-damp * t) * (1 - ease.smooth(clamp01((t - 0.95) / 0.5)));
  };
  const heaveAt = (t: number): number => ampJolt * envAt(t) * 0.5 * (1 - Math.cos(omega * t));
  const tiltAt = (t: number): number => ampRock * envAt(t) * Math.sin(omega * t + seedPhase);
  const lurchAt = (t: number): number => -ampJolt * 0.55 * envAt(t) * Math.sin(omega * 0.5 * t + seedPhase * 0.5);

  const tankPos = (u: number): Vec3 => {
    const t = u * DURATION;
    return [lurchAt(t), 0, TANK_Y + heaveAt(t)];
  };
  const tankTilt = (u: number): number => tiltAt(u * DURATION);
  const capPos = (u: number): Vec3 => {
    const t = u * DURATION;
    const b = tiltAt(t);
    return [lurchAt(t) + CAP_X * Math.cos(b) + TANK_R * Math.sin(b), 0,
      TANK_Y + heaveAt(t) - CAP_X * Math.sin(b) + TANK_R * Math.cos(b)];
  };

  // Camera-jolt brackets rattle around the tank, slowing with the same impact.
  const shakeScale = p.cameraShake * (calm ? 0.2 : 1);
  const shakeDur = 1.2;
  const shakeEnvAt = (t: number): number => {
    if (t <= 0 || t >= shakeDur) return 0;
    return Math.exp(-2.8 * t) * (1 - ease.smooth(clamp01((t - 0.62) / 0.5)));
  };
  const wf = omega * 1.85;
  const jxAt = (t: number): number => 0.22 * shakeScale * shakeEnvAt(t) * Math.sin(wf * t + 0.55);
  const jyAt = (t: number): number => 0.16 * shakeScale * shakeEnvAt(t) * Math.sin(wf * 1.13 * t + 1.7);
  const jrAt = (t: number): number => 0.085 * shakeScale * shakeEnvAt(t) * Math.sin(wf * 0.93 * t + 2.5);
  const capTop3 = TANK_Y + TANK_R + CAP_H * 0.82;
  const capTop2 = capTop3 * GROUND_TILT;
  // Everything standing collapses to nothing before the end, so no theme ends on a pop.
  const showAt = (u: number): number => 1 - ease.inCubic(clamp01((u * DURATION - 1.5) / 0.44));

  // 1. Ground shock ring rolling out from under the skid.
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: 0.01, dur: 0.85, pos: [0, 0, 0.02],
    size: (u: number) => p.ring * (0.32 + 0.68 * ease.outCubic(u)) * k,
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: keys([0, 0.05], [0.12, 0.95], [0.55, 0.65], [1, 0]),
    glow: soft ? 0.5 : 0.06,
    p: { radius: 0.72, width: (u: number) => 0.16 * (1 - 0.45 * u), bloom: 0.9 },
  });

  // 2. The ground skid stays planted while the tank hops and rocks on its saddles.
  fx.mesh({
    name: 'cradle', geometry: CRADLE_GEOM, dur: DURATION, size: showAt, variation: 0, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'tank', geometry: TANK_GEOM, dur: DURATION, size: showAt, variation: 0, pos: tankPos, tilt: tankTilt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.08, fallback: 'none',
  });
  for (const geometry of BAND_GEOMS) {
    fx.mesh({
      name: 'tank', geometry, dur: DURATION, size: showAt, variation: 0, pos: tankPos, tilt: tankTilt,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.14, fallback: 'none',
    });
  }
  fx.mesh({
    name: 'tank', geometry: CAP_GEOM, dur: DURATION, size: showAt, variation: 0, pos: capPos, tilt: tankTilt,
    color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.6, emissive: 0.1, fallback: 'none',
  });

  // 3. Dust kicked out from both ends of the skid.
  for (const side of [-1, 1] as const) {
    const sx = side * 1.4;
    fx.sprites({
      name: 'dust', sprite: 'puff', at: 0.02, emit: 0.16,
      count: Math.max(1, Math.round(p.dust * 0.5 * fx.intensity)),
      from: { shape: 'disc', at: [sx, 0.08], r: 0.18 },
      flight: { from3d: { shape: 'sphere', at: [sx, 0.26, 0.05], r: 0.26 }, dragZ: 2.4 },
      dir: side > 0 ? 0.14 : Math.PI - 0.14, spread: 0.8,
      speed: [0.75 * throwK, 2.3 * throwK],
      drag: 2.3, gravity: -0.55, life: [0.55, 1.08],
      size: [0.17 * k, 0.33 * k],
      sizeOver: keys([0, 0.35], [0.25, 0.85], [0.65, 1], [1, 0]),
      alphaOver: keys([0, 0.05], [0.1, 0.9], [0.6, 0.6], [1, 0]),
      color: ['primary', 'accent', 'secondary'], glow: soft ? 0.2 : 0,
    });
  }

  // 4. Fuel slosh spits from the filler cap, with a breath of vapour over it.
  fx.sprites({
    name: 'fuel', sprite: 'puff', at: 0.07, emit: 0.34,
    count: Math.max(1, Math.round(p.fuel * 0.45 * fx.intensity)),
    from: { shape: 'disc', at: [CAP_X, capTop2 - 0.06], r: 0.11 },
    flight: { from3d: { shape: 'sphere', at: [CAP_X, capTop3 - 0.08, 0], r: 0.13 }, dragZ: 1.8 },
    dir: Math.PI / 2, spread: 0.95,
    speed: [0.4 * k * (calm ? 0.6 : 1), 1.15 * k * (calm ? 0.6 : 1)],
    drag: 2.2, gravity: -0.9, life: [0.55, 1.08],
    size: [0.16 * k, 0.32 * k],
    sizeOver: keys([0, 0.4], [0.25, 0.85], [0.7, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 0.85], [0.55, 0.55], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: soft ? 0.25 : 0,
  });
  fx.sprites({
    name: 'fuel', sprite: 'drop', at: 0.04, emit: 0.36,
    count: Math.max(1, Math.round(p.fuel * fx.intensity)),
    from: { shape: 'disc', at: [CAP_X, capTop2], r: 0.14 },
    flight: { from3d: { shape: 'sphere', at: [CAP_X, capTop3, 0], r: 0.17 }, tilt: 0.22, dragZ: 1.1 },
    dir: Math.PI / 2, spread: 1.5,
    speed: [1.05 * throwK, 3.0 * throwK],
    gravity: 5.4, drag: 0.9, life: [0.4, 0.82],
    size: [0.065 * k, 0.12 * k], aspect: [1.35, 2.1],
    sizeOver: keys([0, 0.7], [0.15, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.68, 0.85], [1, 0]),
    color: ['accent', 'primary', 'core'], glow: soft ? 0.35 : 0,
  });

  // 5. Sparks burst from the saddle seam where the hit lands.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: 0, emit: 0.07,
    count: Math.max(1, Math.round(p.sparks * fx.intensity)),
    from: { shape: 'disc', at: [HIT_X, HIT_H * GROUND_TILT], r: 0.18 },
    flight: { from3d: { shape: 'sphere', at: [HIT_X, HIT_H, 0.68], r: 0.16 }, tilt: 0.14, dragZ: 1.5 },
    dir: Math.PI / 2, spread: 2.3,
    speed: [1.4 * throwK, 4.6 * throwK],
    gravity: 7.5, drag: 2.0, life: [0.3, 0.62],
    size: [0.055 * k, 0.115 * k], aspect: [2.2, 4.2],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.72, 0.75], [1, 0]),
    alphaOver: keys([0, 0.6], [0.08, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.75 : 0.1,
  });
  fx.shape(burst, {
    name: 'sparks', at: 0, dur: 0.24, pos: [HIT_X, HIT_H - 0.02, 0.78], size: 0.74 * k, rot: 0.3 + seedPhase,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 1], [0.35, 0.85], [1, 0]),
    glow: soft ? 0.8 : 0.08,
    p: { radius: keys([0, 0.95], [0.45, 0.78], [1, 0.55]), spikes: 8, sharp: 1.7, inner: 0.18, jitter: 0.45 },
  });

  // 6. Camera-jolt brackets rattling around the tank.
  fx.shape(joltBrackets, {
    name: 'shake', dur: shakeDur,
    pos: (u: number): Vec3 => {
      const t = u * shakeDur;
      return [jxAt(t), FRAME_Y + jyAt(t), 0.75];
    },
    size: [2.0 * k, 1.32 * k], rot: (u: number) => jrAt(u * shakeDur),
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: keys([0, 1], [0.55, 0.9], [1, 0]),
    glow: soft ? 0.45 : 0.08,
    p: {
      span: 0.78,
      arm: 0.3,
      thick: 0.075,
      pulse: keys([0, 1], [0.55, 0.8], [1, 0]),
      wobble: (u: number) => 0.075 * shakeScale * Math.sin(wf * u * shakeDur + 0.55),
    },
  });

  fx.light({
    name: 'sparks', at: 0, dur: 0.5, color: 'accent',
    intensity: (u: number) => 2.2 * k * Math.pow(1 - u, 2), radius: 2.3,
  });
  fx.feel({ at: 0.005, shake: p.cameraShake * 0.92, zoom: 0.055 * p.cameraShake, hitstop: 35 });
  fx.sound('hit', { at: 0.005, pitch: 0.62, volume: 0.8 });
  fx.sound('heavy', { at: 0.02, pitch: 0.8, volume: 0.42 });
  fx.sound('hit', { at: 0.31, pitch: 1.12, volume: 0.22 });
}

export default defineEffect({
  id: 'vehicle.fuel-tank-jolt',
  title: 'Fuel tank jolt',
  category: 'vehicle',
  use: 'Play at a mounted fuel tank on its skid when a hit jolts it on its saddles and shakes the camera.',
  find: {
    en: ['fuel tank jolt camera shake', 'fuel tank jolt', 'tanker tank rattle', 'fuel skid jolt', 'gas tank camera shake', 'fuel drum recoil'],
    zh: ['油罐震动', '燃油箱震动镜头抖动', '油箱冲击晃动', '燃料罐抖动', '油罐车颠簸'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: DURATION, extent: 2.3, extentMax: 2.6, center: [0, 0.7],
  kind: 'jolt', objects: ['tank', 'cradle'],
  params: {
    jolt: { default: 0.4, min: 0.12, max: 0.52, about: 'Height the tank lifts off its saddles in effect units.' },
    rock: { default: 0.28, min: 0.08, max: 0.4, about: 'Tilt of the tank rocking on its cradle in radians.' },
    cameraShake: { default: 0.85, min: 0.3, max: 1, about: 'Strength of the camera shake and the rattling brackets.' },
    freq: { default: 2, min: 1.3, max: 3.4, about: 'Bounces per second as the tank settles on its saddles.' },
    damping: { default: 1.6, min: 1, max: 4, about: 'How quickly the rocking dies away, in inverse seconds.' },
    sparks: { default: 20, min: 4, max: 34, about: 'Number of sparks flung from the saddle seam.' },
    dust: { default: 16, min: 4, max: 30, about: 'Number of dust puffs kicked out from the skid ends.' },
    fuel: { default: 14, min: 3, max: 24, about: 'Number of fuel droplets and vapour puffs spitting from the filler cap.' },
    ring: { default: 1.8, min: 0.9, max: 2.4, about: 'Reach of the ground shock ring in effect units.' },
  },
  variants: {
    fullLoad: {
      about: 'A heavy full tanker lurches harder, rocks lower and slower, and kicks up a wide ring of dust.',
      colors: ['#ffb347', '#8a4212', '#ffe7a8', '#fff6d6'],
      params: { jolt: 0.5, rock: 0.4, freq: 1.5, damping: 1.2, sparks: 12, dust: 26, fuel: 22, ring: 2.3, cameraShake: 0.95 },
    },
    dryRattle: {
      about: 'An almost empty drum rattles quickly, throws a hard fan of sparks and barely spills a drop.',
      colors: ['#9fd8ff', '#2e5f92', '#e8f6ff', '#ffffff'],
      params: { jolt: 0.2, rock: 0.4, freq: 3.3, damping: 3.8, sparks: 34, dust: 6, fuel: 4, ring: 1.1, cameraShake: 0.95 },
    },
    slowBump: {
      about: 'A gentle low-speed knock rocks the tank once and settles slowly with a broad soft dust cloud.',
      colors: ['#b9f0a4', '#3f6b3a', '#eaffd8', '#f4fff0'],
      params: { jolt: 0.24, rock: 0.16, freq: 1.4, damping: 1.1, sparks: 7, dust: 30, fuel: 9, ring: 2.2, cameraShake: 0.4 },
      speed: 0.82,
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
