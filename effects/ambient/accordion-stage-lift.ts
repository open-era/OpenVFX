import { clamp01, defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { accordionBellows, stageDeck, stageDancer } from '../../shapes/accordion-stage.ts';

type Params = 'pleats' | 'radius' | 'height' | 'riseTime' | 'dancers' | 'stature' | 'fan' | 'confetti' | 'burst';

const D = 2.9;
const START = 0.05;
const RETRACT = 0.68;
const DECK_R = 1.08; // stage deck overhang over the bellows radius
const DECK_H = 0.115; // deck thickness in deck-radius units
const FLOOR_SQUASH = 0.44; // how flat the floor pool and ripple read in the upright projection

const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

/** Pleated bellows profile: a zigzag lathe from radius 1 at the foot to the same radius at the deck. */
function bellowsGeometry(pleats: number, ratio: number) {
  const n = Math.max(2, Math.round(pleats));
  const profile: [number, number][] = [[1, 0]];
  for (let k = 0; k < n; k += 1) {
    profile.push([0.68, ((k + 0.5) / n) * ratio]);
    profile.push([1, ((k + 1) / n) * ratio]);
  }
  return { kind: 'lathe' as const, profile, segments: 28 };
}

/** Flat round stage deck: a disc with a beveled lip, radius 1 and thickness DECK_H in local units. */
const DECK_SOLID = {
  kind: 'lathe' as const,
  segments: 28,
  profile: [[0, 0], [1, 0], [1, 0.085], [0.86, 0.115], [0, 0.115]] as [number, number][],
};

function liftStage(fx: Fx<Params>, calm: boolean): void {
  const { pleats, radius, height, riseTime, dancers, stature, fan, confetti, burst: burstSpeed } = fx.p as Record<Params, number>;
  const n = Math.min(6, Math.max(1, Math.round(dancers)));
  const deckR = radius * DECK_R;
  const ratio = height / radius;
  const lockAt = START + riseTime;
  const holdEnd = D - RETRACT;
  const phase = fx.rand.range(-0.4, 0.4);

  // Unfold factor in effect seconds: the bellows rises, settles with a small bounce, and folds back at the end.
  const sAt = (t: number): number => {
    const up = calm ? ease.smooth(clamp01((t - START) / riseTime)) : ease.outCubic(clamp01((t - START) / riseTime));
    const down = 1 - smooth((t - holdEnd) / RETRACT);
    const settle = calm || t <= lockAt ? 1 : 1 + 0.045 * Math.exp(-(t - lockAt) * 6.5) * Math.sin((t - lockAt) * 16);
    return Math.max(0, up * down * settle);
  };
  const sU = (u: number): number => sAt(u * D);
  // Height of the deck's top surface, where the dancers stand.
  const topAt = (t: number): number => {
    const v = sAt(t);
    return height * v + DECK_H * deckR * v;
  };
  const topU = (u: number): number => topAt(u * D);

  // ---- 1. Floor contact: a footlight pool under the riser, and a ripple that runs out as the deck locks.
  const poolSize = (u: number): number => deckR * 1.28 * Math.pow(sU(u), 0.65);
  fx.shape(disc, {
    name: 'footlight', space: 'ground', dur: D,
    size: [poolSize, (u: number): number => poolSize(u) * FLOOR_SQUASH],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.34,
    p: { radius: 0.84, hole: -0.1, bloom: 0.4 },
  });
  const ringDur = 0.82;
  const ringReach = (u: number): number => deckR * (1.04 + 0.68 * ease.outCubic(u));
  fx.shape(ring, {
    name: 'footlight', space: 'ground', at: lockAt, dur: ringDur, glow: 0.8,
    size: [ringReach, (u: number): number => ringReach(u) * FLOOR_SQUASH],
    color: 'core', color2: 'accent', color3: 'primary',
    p: { radius: 0.78, width: (u: number): number => 0.22 * (1 - u) * (1 - u), bloom: 0.85 },
  });

  // ---- 2. The pleated bellows riser: a solid pleated lathe in space, with the pleated face as its flat picture.
  fx.mesh({
    name: 'accordion', dur: D, geometry: bellowsGeometry(pleats, ratio),
    size: (u: number): number => radius * sU(u), pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.68, emissive: calm ? 0.1 : 0.22,
    fallback: {
      shape: accordionBellows,
      spec: {
        name: 'accordion', dur: D, pos: (u: number): [number, number] => [0, 0.5 * height * sU(u)],
        size: [(u: number): number => radius * sU(u), (u: number): number => 0.5 * height * sU(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
        p: { pleats: Math.round(pleats) },
      },
    },
  });

  // ---- 3. The round stage deck that carries the troupe, riding the top of the bellows.
  fx.mesh({
    name: 'stageDeck', dur: D, geometry: DECK_SOLID,
    size: (u: number): number => deckR * sU(u),
    pos: (u: number): [number, number, number] => [0, 0, height * sU(u)],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.7, emissive: calm ? 0.12 : 0.24,
    fallback: {
      shape: stageDeck,
      spec: {
        name: 'stageDeck', dur: D, pos: (u: number): [number, number] => [0, topU(u)],
        size: [(u: number): number => deckR * sU(u), (u: number): number => deckR * sU(u) * 0.34],
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.08,
        p: { sheen: 0.55 },
      },
    },
  });

  // ---- 4. A crown flash on the deck as the riser locks home.
  const flashDur = calm ? 0.5 : 0.4;
  fx.shape(burst, {
    name: 'sparkle', at: lockAt, dur: flashDur, glow: 0.78, rot: 0.22,
    pos: (u: number): [number, number, number] => [0, topAt(lockAt + u * flashDur) + 0.12, 0],
    size: (u: number): number => deckR * (0.38 + 0.55 * ease.outCubic(u)) * (1 - smooth((u - 0.78) / 0.22)),
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: keys([0, 0], [0.1, 1], [0.68, 0.85], [1, 0]),
    p: {
      spikes: 10, sharp: 1.5, inner: 0.16, jitter: 0.42,
      radius: (u: number): number => 0.35 + 0.62 * ease.outCubic(u),
    },
  });

  // ---- 5. Dancers on the deck: one upright figure per dancer, at staggered depths and spreading across the stage.
  const spacingX = Math.min(radius * 0.56, (deckR - 0.32 * stature) / Math.max(0.5, (n - 1) / 2));
  const order: number[] = [];
  for (let i = 0; i < n; i += 1) order.push(i);
  const depthOf = (i: number): number => (i % 2 === 0 ? 1 : -1) * radius * 0.34;
  order.sort((a, b) => depthOf(a) - depthOf(b));
  const armsCurve = (u: number): number => {
    const t = u * D;
    const upA = ease.outCubic(clamp01((t - (START + 0.08)) / Math.max(0.3, riseTime * 0.78)));
    const hit = calm ? 0 : 0.12 * Math.exp(-Math.max(0, t - lockAt) * 5.5) * Math.sin(Math.max(0, t - lockAt) * 15 + 0.8);
    const fold = 1 - 0.72 * smooth((t - (holdEnd + 0.04)) / (RETRACT * 0.78));
    return clamp01((0.18 + 0.82 * upA + hit) * fold);
  };
  for (const i of order) {
    const x = (i - (n - 1) / 2) * spacingX;
    const z = depthOf(i);
    const swayPhase = phase + i * 1.23;
    fx.shape(stageDancer, {
      name: 'dancers', dur: D, facing: 'upright',
      pos: (u: number): [number, number, number] => [x, topAt(u * D) + 0.5 * stature * sU(u), z],
      size: (u: number): number => 0.5 * stature * sU(u),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.04,
      p: {
        arms: armsCurve,
        sway: (u: number): number => {
          const t = u * D;
          const live = smooth((t - (lockAt - 0.28)) / 0.34) * smooth((holdEnd + 0.2 - t) / 0.34);
          return (calm ? 0.2 : 0.6) * live * Math.sin(2.45 * t + swayPhase);
        },
        fan,
      },
    });
  }

  // ---- 6. Confetti thrown up around the deck when the dancers reach their pose, falling back through space.
  const lockV = sAt(lockAt);
  const lockTop = topAt(lockAt);
  const lockDeckR = deckR * lockV;
  fx.sprites({
    name: 'confetti', sprite: 'spark', at: lockAt + 0.03, emit: calm ? 0.16 : 0.1,
    count: Math.max(1, Math.round(confetti * fx.intensity)), life: [0.88, 1.24],
    from: { shape: 'box', w: 1.35 * lockDeckR, h: 0.14, at: [0, lockTop + 0.12] },
    flight: { from3d: { shape: 'sphere', at: [0, lockTop + 0.12, 0], r: 0.62 * lockDeckR }, tilt: 0.12 },
    dir: Math.PI / 2, spread: calm ? 1.3 : 2.0,
    speed: [0.55 * burstSpeed, burstSpeed], gravity: 2.6, drag: 1.6,
    size: [0.075, 0.14], aspect: [1.4, 2.4],
    sizeOver: keys([0, 0.35], [0.12, 1], [0.72, 0.95], [1, 0]),
    alphaOver: fade(0.06, 0.36),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.45,
  });

  fx.feel({ at: lockAt, shake: calm ? 0.05 : 0.13 });
  fx.signal('lifted', lockAt);
  fx.sound('sweep', { at: START, volume: 0.5, pitch: 0.8 });
  fx.sound('pop', { at: lockAt, volume: 0.6, pitch: 0.72 });
  fx.sound('sparkle', { at: lockAt + 0.06, volume: 0.42, pitch: 1.18 });
}

export default defineEffect({
  id: 'ambient.accordion-stage-lift',
  title: 'Accordion stage lifting dancers',
  category: 'ambient',
  use: 'Place at centre stage when a pleated platform unfolds upward from the floor and lifts a troupe of dancers into a raised pose.',
  find: {
    en: ['accordion stage lifting dancers', 'pleated platform rising under dancers', 'folding riser stage lifts troupe', 'accordion podium unfolding upward', 'collapsible stage rising'],
    zh: ['手风琴舞台托起舞者', '褶皱升降台托起舞者', '折叠舞台升起', '伸缩舞台托起舞者'],
  },
  events: ['victory', 'level.complete'],
  timing: 'once',
  duration: D,
  center: [0, 0.66],
  extent: 2.1,
  extentMax: 3.1,
  kind: 'deform',
  objects: ['dancers'],
  params: {
    pleats: { default: 5, min: 3, max: 7, about: 'Number of accordion folds stacked in the riser.' },
    radius: { default: 1.05, min: 0.88, max: 1.6, about: 'Radius of the pleated riser and its stage deck.' },
    height: { default: 0.96, min: 0.78, max: 1.42, about: 'Height the accordion lifts the deck above the floor.' },
    riseTime: { default: 0.84, min: 0.52, max: 1.16, about: 'Seconds the pleated platform takes to unfold upward.' },
    dancers: { default: 3, min: 2, max: 5, about: 'Number of dancers lifted on the deck.' },
    stature: { default: 1.32, min: 1, max: 1.6, about: 'Height of each dancer.' },
    fan: { default: 1, min: 0.8, max: 1.4, about: 'Flare of the dancers\' pleated skirts.' },
    confetti: { default: 60, min: 14, max: 90, about: 'Pieces of confetti thrown up at the lift.' },
    burst: { default: 2.1, min: 1.1, max: 3.2, about: 'Launch speed of the confetti.' },
  },
  variants: {
    cameo: {
      about: 'A low narrow riser lifts two dancers with a light sprinkle of confetti.',
      params: { radius: 0.96, height: 0.82, pleats: 4, dancers: 2, stature: 1.1, confetti: 16, fan: 1.15 },
      speed: 1.12,
    },
    finale: {
      about: 'A tall wide seven-fold riser lifts five dancers under a thick shower of gold and scarlet confetti.',
      colors: ['#ffd166', '#ef476f', '#06d6a0', '#fff8e7'],
      params: { radius: 1.55, height: 1.38, pleats: 7, riseTime: 1.04, dancers: 5, stature: 1.45, confetti: 88 },
    },
    quickPop: {
      about: 'A fast three-fold pop lifts a pair of dancers with a quick burst of confetti.',
      params: { pleats: 3, radius: 1.05, height: 0.86, riseTime: 0.54, dancers: 2, stature: 1.2, confetti: 26, burst: 3.2, fan: 1.25 },
      speed: 1.25,
    },
    quietCall: {
      about: 'A slow quiet lift of three dancers on a tall six-fold riser with no confetti.',
      params: { pleats: 6, radius: 1.28, height: 1.24, riseTime: 1.12, stature: 1.36, confetti: 14 },
      parts: { confetti: { off: true } },
      speed: 0.9,
    },
  },
  build: (fx) => liftStage(fx, false),
  reduced: (fx) => liftStage(fx, true),
});
