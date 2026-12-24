import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { COUNTER_WHEEL_SOLID, INDEX_SOLID, PAWL_SOLID, counterGearFace, counterIndex, counterPawl, lockFlare } from '../../shapes/counter-gear-stop-flash.ts';

type Param = 'size' | 'turns' | 'stopAt' | 'flare' | 'ring' | 'sparks' | 'speed' | 'kick';

const D = 1.5;
const TAU = Math.PI * 2;
const TOOTH = 12;
/** Pivot of the detent pawl relative to the wheel centre, in wheel radii, with the locked tooth at 45 degrees. */
const PAWL_PIVOT: Vec2 = [1.45, 1.11];
/** Tilt that points the pawl's tip from that pivot at the tooth centre at 45 degrees. */
const PAWL_BASE = Math.atan2(PAWL_PIVOT[1] - Math.SQRT1_2, Math.SQRT1_2 - PAWL_PIVOT[0]);

/** Shared builder for the normal and reduced-motion plays. Calm turns the wheel less and settles gently. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, turns, stopAt, flare, ring: ringReach, sparks: sparkCount, speed: sparkSpeed, kick } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const R = 0.86 * S; // outer tooth radius of the counter wheel
  const H = R + 0.18 * S; // wheel hub height above the floor
  const stopU = clamp01(stopAt);
  const tStop = D * stopU;
  const drift = fx.rand.range(-0.1, 0.1);
  const phi = Math.PI / 4 + drift;
  const cd = Math.cos(drift);
  const sd = Math.sin(drift);
  const Px = R * (PAWL_PIVOT[0] * cd - PAWL_PIVOT[1] * sd);
  const Py = H + R * (PAWL_PIVOT[0] * sd + PAWL_PIVOT[1] * cd);
  const Tx = R * Math.cos(phi);
  const Ty = H + R * Math.sin(phi);
  const pawlBase = PAWL_BASE - drift;
  const spinTurns = calm ? Math.min(0.4, turns) : turns;
  const kickK = kick * (calm ? 0.25 : 1);
  const spinAt = (u: number): number => {
    const x = stopU > 1e-4 ? clamp01(u / stopU) : 1;
    return 1 - (1 - x) ** 3;
  };
  const reboundAt = (u: number): number => {
    if (u <= stopU) return 0;
    const tt = (u - stopU) * D;
    return kickK * 0.16 * Math.exp(-tt * 15) * Math.sin(tt * 42);
  };
  const angleOf = (u: number): number => -phi + TAU * spinTurns * (1 - spinAt(u)) + reboundAt(u);
  const liftAt = (u: number): number => {
    if (u < stopU) {
      const x = stopU > 1e-4 ? clamp01(u / stopU) : 1;
      const fade = (1 - x) ** 1.6;
      const chatter = 0.055 * (0.5 + 0.5 * Math.cos(TOOTH * (phi + angleOf(u))));
      return ((calm ? 0.15 : 0.24) + chatter) * fade;
    }
    if (u <= stopU) return 0;
    const tt = (u - stopU) * D;
    return kickK * 0.1 * Math.exp(-tt * 17) * Math.abs(Math.sin(tt * 38));
  };
  const pawlAngle = (u: number): number => pawlBase + liftAt(u);
  const fadeIn = Math.min(0.82, stopU + 0.34);
  const endAt = (u: number): number => 1 - ease.smooth(clamp01((u - fadeIn) / 0.13));
  const vanish = (u: number): number => clamp01(1 - endAt(u));

  // 1. Floor contact marks: the ring the stopped wheel throws across the ground and a brief pool at its foot.
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: tStop, dur: 0.52, pos: [0, 0, 0.004],
    size: ringReach * S * 1.05, color: 'primary', color2: 'core', color3: 'accent', glow: 0.42,
    alpha: keys([0, 0], [0.1, 1], [0.55, 0.75], [1, 0]),
    p: { radius: u => 0.16 + 0.76 * ease.outCubic(u), width: u => 0.13 * (1 - u) + 0.015 },
  });
  fx.shape(disc, {
    name: 'ring', space: 'ground', at: tStop, dur: 0.24, pos: [0, 0, 0.003],
    size: u => 0.72 * R * keys([0, 0.25], [0.16, 1], [1, 0])(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.45,
    alpha: keys([0, 0.8], [0.2, 1], [1, 0]),
    p: { radius: 0.82, hole: -0.1, bloom: 1 },
  });

  // 2. The counter wheel and its detent pawl: solid parts standing in the scene at distinct depths.
  //    The wheel spins down and locks with a tooth at the pawl; the pawl rides the passing teeth and snaps in.
  fx.mesh({
    name: 'wheel', geometry: COUNTER_WHEEL_SOLID, pos: [0, 0, H], size: R,
    tilt: angleOf, count: 1, variation: 0, erode: vanish,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.12,
    fallback: {
      shape: counterGearFace,
      spec: { name: 'wheel', dur: D, pos: [0, H], size: R / 0.95, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2, alpha: endAt, p: { angle: angleOf } },
    },
  });
  fx.mesh({
    name: 'wheel', geometry: INDEX_SOLID, pos: [0, 0, H], size: R,
    tilt: angleOf, count: 1, variation: 0, erode: vanish,
    color: 'core', color2: 'accent', color3: 'primary', rim: 0.7, emissive: 0.5,
    fallback: {
      shape: counterIndex,
      spec: { name: 'wheel', dur: D, pos: [0, H], size: R / 0.95, color: 'accent', color2: 'core', color3: 'primary', glow: 0.45, alpha: endAt, p: { angle: angleOf } },
    },
  });
  fx.mesh({
    name: 'pawl', geometry: PAWL_SOLID, pos: [Px, -0.17 * R, Py], size: R,
    tilt: pawlAngle, count: 1, variation: 0, erode: vanish,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.14,
    fallback: {
      shape: counterPawl,
      spec: { name: 'pawl', dur: D, pos: [Px, Py], size: R, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.2, alpha: endAt, p: { angle: pawlAngle } },
    },
  });

  // 3. The single flash at the engagement tooth, in front of the wheel face.
  const pop = keys([0, 0], [0.15, 1], [0.45, 0.74], [1, 0]);
  const flareTilt = fx.rand.range(-0.22, 0.22);
  fx.shape(lockFlare, {
    name: 'flash', at: tStop, dur: 0.24, pos: [Tx, Ty, 0.2 * R],
    size: u => R * flare * 1.3 * pop(u),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.95,
    alpha: keys([0, 0.7], [0.2, 1], [0.6, 0.55], [1, 0]),
    p: { tilt: flareTilt },
  });
  fx.shape(ring, {
    name: 'flash', at: tStop, dur: 0.3, pos: [Tx, Ty, 0.15 * R],
    size: R * flare * 1.3,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.85,
    alpha: keys([0, 0], [0.18, 1], [0.6, 0.65], [1, 0]),
    p: { radius: u => 0.14 + 0.72 * ease.outCubic(u), width: u => 0.17 * (1 - u) + 0.015 },
  });
  fx.light({
    name: 'flash', at: tStop, dur: 0.2, color: 'core', pos: [Tx, Ty, 0.2 * R],
    intensity: u => 2.6 * (1 - u), radius: 2.6 * S,
  });

  // 4. Sparks snapping off the engaged tooth: a spatial burst that also throws a sharp planar spray.
  fx.field({
    name: 'sparks', sprite: 'spark', at: tStop, count: Math.max(1, Math.round(sparkCount * fx.intensity)), emit: 0.04,
    life: [0.22, 0.45],
    from: { shape: 'disc', at: [Tx, Ty], r: 0.05 * R },
    from3d: { shape: 'sphere', at: [Tx, Ty, 0.16 * R], r: 0.06 * R },
    speed: [0.35 * sparkSpeed * S, sparkSpeed * S],
    gravity: 4.6, drag: 2.8, gravityZ: -0.6, dragZ: 2.6,
    size: [0.042 * S, 0.072 * S], sizeOver: keys([0, 1], [0.55, 0.9], [1, 0]),
    aspect: [2.2, 3.6], rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 1], [0.7, 0.9], [1, 0]),
    glow: 0.9,
  });

  fx.feel({ at: tStop, shake: 0.1, zoom: 0.03, hitstop: 18 });
  fx.sound('tick', { at: 0.02, pitch: 1.2, volume: 0.32 });
  fx.sound('tick', { at: tStop * 0.42, pitch: 1.05, volume: 0.34 });
  fx.sound('click', { at: tStop, pitch: 0.9, volume: 0.5 });
  fx.sound('hit', { at: tStop, pitch: 1.25, volume: 0.42 });
}

export default defineEffect({
  id: 'tech.counter-gear-stop-flash',
  title: 'Counter gear stop flash',
  category: 'tech',
  use: 'Play on a mechanical counter or dial as its gear wheel finishes counting and locks, flashing once at the stop.',
  find: {
    en: ['counter gear flashes on stop', 'gear stops and flashes', 'counter wheel locking flash', 'odometer gear stops with a flash', 'counter locks with a snap'],
    zh: ['计数器齿轮停下闪光', '计数器齿轮停下', '齿轮停转闪光', '里程表齿轮锁停', '计数器锁停闪光'],
  },
  events: ['ui.confirm', 'score.gain'],
  timing: 'once',
  duration: D,
  extent: 1.8,
  extentMax: 3.4,
  center: [0, 0.7],
  kind: 'orbit',
  objects: ['wheel', 'pawl'],
  params: {
    size: { default: 1, min: 0.8, max: 1.3, about: 'Scale of the counter wheel, pawl and flash.' },
    turns: { default: 2.25, min: 0.75, max: 3.5, about: 'Turns the counter wheel makes before it locks.' },
    stopAt: { default: 0.46, min: 0.28, max: 0.6, about: 'Share of the play by which the wheel has come to rest.' },
    flare: { default: 0.68, min: 0.42, max: 0.95, about: 'Reach of the flash star at the engagement tooth.' },
    ring: { default: 1.15, min: 0.75, max: 1.7, about: 'Radius of the floor ring when the wheel stops.' },
    sparks: { default: 16, min: 5, max: 28, about: 'Sparks thrown off the tooth as it locks.' },
    speed: { default: 4, min: 1.8, max: 5.6, about: 'Launch speed of those sparks in units per second.' },
    kick: { default: 0.6, min: 0, max: 1, about: 'How hard the wheel kicks back and the pawl bounces after locking; 0 for a dead stop.' },
  },
  variants: {
    quickSnap: {
      about: 'A short fast count that slams to a stop with a hard kick and a bright snap.',
      params: { turns: 1, stopAt: 0.28, flare: 0.86, ring: 1, sparks: 22, speed: 5.4, kick: 1 },
    },
    slowTally: {
      about: 'A long deliberate count that eases to a standstill with a broad soft ring and few sparks.',
      params: { turns: 3.4, stopAt: 0.6, flare: 0.78, ring: 1.65, sparks: 7, speed: 2.4, kick: 0.25 },
    },
    brassCounter: {
      about: 'Warm brass colours on the counter with a wide ring and a dense spark shower.',
      colors: ['#f0b04a', '#8a4a1c', '#ffe6a0', '#fff8e0'],
      params: { ring: 1.45, flare: 0.72, sparks: 20, speed: 4.4, kick: 0.85 },
    },
    quietLock: {
      about: 'A clean stop with the sparks switched off and a wide bright ring for a quiet counter.',
      params: { ring: 1.65, flare: 0.78, sparks: 5, speed: 2.8, kick: 0.4 },
      parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
