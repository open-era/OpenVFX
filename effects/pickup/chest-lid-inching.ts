import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'chestSize' | 'steps' | 'angle' | 'openTime' | 'seam' | 'motes' | 'rise' | 'dust';

/** The whole play, in seconds. */
const DURATION = 2.3;
/** When the first nudge starts, in seconds. */
const OPEN_AT = 0.12;

// Chest model in effect units at chestSize 1. Model local x runs from the back hinge (0) to the front, local y is
// the width across the chest and local z stands up. Every solid is turned -90 deg on the floor so the hinge line
// runs left to right across the scene; the lid then tilts up around that hinge while the box stays upright.
const BODY_D = 0.52;
const BODY_W = 0.96;
const BODY_H = 0.46;
const LID_L = 0.56;
const LID_W = 1.0;
const LID_GAP = 0.004;

const bodyGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[0, 0], [BODY_D, 0], [BODY_D, BODY_H], [0, BODY_H]],
  depth: BODY_W,
  bevel: 0.03,
};

const beltGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.016, 0.225], [BODY_D + 0.016, 0.225], [BODY_D + 0.016, 0.295], [-0.016, 0.295]],
  depth: BODY_W + 0.036,
  bevel: 0.012,
};

const latchGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[BODY_D - 0.02, 0.235], [BODY_D + 0.045, 0.235], [BODY_D + 0.045, 0.375], [BODY_D - 0.02, 0.375]],
  depth: 0.17,
  bevel: 0.012,
};

const lidGeometry: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [0, 0], [LID_L, 0], [LID_L, 0.065], [LID_L * 0.86, 0.105], [LID_L * 0.62, 0.14],
    [LID_L * 0.36, 0.145], [LID_L * 0.12, 0.115], [0, 0.075],
  ],
  depth: LID_W,
  bevel: 0.015,
};

function make(fx: Fx<Params>): void {
  const p = fx.p;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const steps = Math.max(2, Math.round(p.steps));
  const S = p.chestSize * (1 + 0.02 * fx.rand.range(-1, 1));
  const seamK = p.seam;
  const rise = p.rise;
  const openT = p.openTime;
  const openEnd = OPEN_AT + openT;
  const stepDt = openT / steps;
  const fadeEnd = DURATION - 0.06;
  const fadeStart = Math.max(openEnd + 0.22, fadeEnd - 0.42);
  const fadeSpan = fadeEnd - fadeStart;
  const finalAngle = (p.angle * Math.PI) / 180 * (1 + 0.035 * fx.rand.range(-1, 1));
  const lifeMax = Math.max(0.3, Math.min(0.82, DURATION - 0.14 - openEnd));
  const lifeMin = Math.min(0.34, lifeMax * 0.7);
  const dustLifeMax = Math.max(0.28, Math.min(0.62, DURATION - 0.14 - openEnd));
  const dustLifeMin = Math.min(0.3, dustLifeMax * 0.75);

  const tOf = (u: number): number => u * DURATION;
  const shrink = (u: number): number => 1 - ease.inCubic(clamp01((tOf(u) - fadeStart) / fadeSpan));
  // How far the lid has crept open so far, 0..1: a staircase of small nudges, each holding before the next.
  const openAmount = (u: number): number => {
    const t = tOf(u);
    if (calm) return ease.inOut(clamp01((t - OPEN_AT) / openT));
    const q = clamp01((t - OPEN_AT) / openT) * steps;
    const i = Math.min(steps - 1, Math.floor(q));
    const local = clamp01(q - i);
    return (i + ease.outCubic(clamp01(local / 0.45))) / steps;
  };
  // A brief flare right as each nudge lands, settling while the lid holds.
  const tick = (u: number): number => {
    if (calm) return 0;
    const q = ((tOf(u) - OPEN_AT) / openT) * steps;
    if (q < 0 || q >= steps) return 0;
    return Math.exp(-3.5 * (q - Math.floor(q)));
  };
  const lidTilt = (u: number): number => -finalAngle * openAmount(u);
  const posY = -BODY_D * 0.5 * S;
  const frontZ = (BODY_D * 1.5 - 0.06) * S;
  // The opening is at the chest's front rim: local +x is the front in the side view and the right half of the
  // front edge in the floor view, so the seam and its dust sit in the gap in both.
  const gapX = 0.16 * S;
  const seamY = (u: number): number => (0.48 + 0.06 * openAmount(u)) * S * (1 + 0.04 * tick(u));
  const seamStrength = (u: number): number => clamp01(seamK * openAmount(u));

  // A warm pool of light on the floor under the chest, growing as the seam opens.
  fx.shape(glow, {
    name: 'seam', dur: DURATION, space: 'ground', pos: [0.06 * S, -0.12 * S],
    size: [
      (u) => S * (0.3 + 0.2 * seamK) * (0.4 + 0.6 * openAmount(u)) * shrink(u),
      (u) => S * (0.13 + 0.09 * seamK) * (0.4 + 0.6 * openAmount(u)) * shrink(u),
    ],
    color: 'primary', color2: 'core', alpha: (u) => seamStrength(u) * (flat ? 0.32 : 0.5), glow: 0.4,
  });

  // The chest itself: wooden body, metal belt and latch, and the domed lid that hinges upward.
  fx.mesh({
    name: 'chest', geometry: bodyGeometry, dur: DURATION,
    size: (u) => S * shrink(u), pos: [0, posY, 0], rot: -Math.PI / 2,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.55, emissive: 0.08, fallback: 'none',
  });
  fx.mesh({
    name: 'chest', geometry: beltGeometry, dur: DURATION,
    size: (u) => S * shrink(u), pos: [0, posY, 0], rot: -Math.PI / 2,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.75, emissive: 0.12, fallback: 'none',
  });
  fx.mesh({
    name: 'chest', geometry: latchGeometry, dur: DURATION,
    size: (u) => S * shrink(u), pos: [0, posY, 0], rot: -Math.PI / 2,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.8, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'lid', geometry: lidGeometry, dur: DURATION,
    size: (u) => S * shrink(u), pos: [0, posY, (BODY_H + LID_GAP) * S],
    rot: -Math.PI / 2, tilt: lidTilt,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: 0.07, fallback: 'none',
  });

  // The light seam: a bright band along the front rim of the opening, bulging with each tick.
  fx.ribbon({
    name: 'seam', dur: DURATION,
    path: (s, u) => [(0.05 + s * 0.21) * S, seamY(u), frontZ],
    width: (u) => S * seamK * openAmount(u) * (0.085 + 0.055 * tick(u)) * shrink(u),
    alpha: (u) => (seamK * openAmount(u) * shrink(u) > 0.015 ? 1 : 0),
    taper: (s) => 0.55 + 0.45 * s,
    color: ['primary', 'core', 'accent'],
    glow: 0.85,
  });
  fx.shape(glow, {
    name: 'seam', dur: DURATION,
    pos: (u) => [gapX, seamY(u) + 0.02 * S, frontZ],
    size: [
      (u) => S * (0.5 + 0.4 * seamK) * (0.1 + 0.27 * openAmount(u)) * shrink(u) * (1 + 0.15 * tick(u)),
      (u) => S * (0.5 + 0.4 * seamK) * (0.1 + 0.27 * openAmount(u)) * 0.5 * shrink(u) * (1 + 0.15 * tick(u)),
    ],
    color: 'primary', color2: 'core',
    alpha: (u) => clamp01(seamK * openAmount(u) * (0.55 + 0.25 * tick(u))) * shrink(u),
    glow: 0.55,
  });
  fx.light({
    name: 'seam', dur: DURATION, color: 'accent', radius: 1.5 * S, pos: [0, 0.55 * S],
    intensity: (u) => clamp01(0.3 + 0.9 * seamK * openAmount(u) * (0.7 + 0.3 * tick(u))) * shrink(u),
  });

  // Motes of dust drifting up out of the opening through the light.
  fx.field({
    name: 'motes', sprite: 'mote', at: OPEN_AT, count: p.motes * fx.intensity, emit: openT * 0.85,
    life: [lifeMin, lifeMax],
    from3d: { shape: 'box', at: [gapX, 0.52 * S, 0.7 * S], w: 0.24 * S, h: 0.09 * S, d: 0.08 * S },
    from: { shape: 'box', at: [gapX, 0.47 * S], w: 0.24 * S, h: 0.06 * S },
    dir: Math.PI / 2, spread: 1.15, tilt: 0.5,
    speed: [0.22 * rise * S, 0.8 * rise * S],
    gravity: -0.12, gravityZ: 0.06, drag: 0.5, dragZ: 0.8,
    size: [0.022 * S, 0.052 * S],
    sizeOver: keys([0, 0.5], [0.15, 1], [0.7, 0.85], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.1], [0.12, 1], [0.72, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.85,
    flow: { strength: 0.08, scale: 0.35, scroll: 0.5, z: 0.08 },
  });

  // Small puffs of dusty air squeezed out along the rim as the lid nudges.
  fx.field({
    name: 'dust', sprite: 'puff', at: OPEN_AT, count: p.dust * steps * fx.intensity, emit: openT * 0.95,
    life: [dustLifeMin, dustLifeMax],
    from3d: { shape: 'box', at: [gapX, 0.5 * S, 0.72 * S], w: 0.26 * S, h: 0.05 * S, d: 0.07 * S },
    from: { shape: 'box', at: [gapX, 0.47 * S], w: 0.26 * S, h: 0.04 * S },
    dir: Math.PI / 2, spread: 1.25, tilt: 0.35,
    speed: [0.12 * S, 0.42 * S],
    gravity: -0.05, gravityZ: 0.05, drag: 1.6, dragZ: 1.2,
    size: [0.045 * S, 0.09 * S],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.65, 0.8], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.25], [0.18, 1], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: flat ? 0 : 0.1,
  });

  fx.sound('sweep', { at: OPEN_AT, volume: 0.35, pitch: 0.7 });
  for (let i = 0; i < steps; i += 1) {
    fx.sound('click', { at: OPEN_AT + i * stepDt, volume: 0.22 + 0.035 * i, pitch: 0.82 + 0.045 * i });
  }
}

export default defineEffect({
  id: 'pickup.chest-lid-inching',
  title: 'Chest lid inching up',
  category: 'pickup',
  use: 'A chest or loot box creaks open slowly: play it where the chest stands while the lid nudges upward a little at a time and the box stays upright.',
  find: {
    en: ['chest lid inching upward', 'chest lid creeping up', 'lid slowly lifting', 'chest opening slowly', 'creaky chest lid'],
    zh: ['箱盖缓缓抬起', '宝箱盖一点点上移', '箱盖慢慢打开', '宝箱缓缓开启', '箱盖吱呀抬起'],
  },
  events: ['chest.open'],
  timing: 'once',
  duration: DURATION,
  extent: 1.15,
  extentMax: 1.15,
  center: [0, 0.5],
  kind: 'peel',
  objects: ['chest', 'lid'],
  params: {
    chestSize: { default: 1, min: 0.75, max: 1.35, about: 'Size of the chest in the scene.' },
    steps: { default: 5, min: 2, max: 9, about: 'How many small nudges the lid creeps up in; rounded to a whole number.' },
    angle: { default: 26, min: 8, max: 46, about: 'How far the lid lifts at its highest, in degrees: small stays nearly shut.' },
    openTime: { default: 1.25, min: 0.7, max: 1.6, about: 'Seconds the lid takes to creep to its final angle.' },
    seam: { default: 1, min: 0.3, max: 1.6, about: 'Strength of the light leaking through the opening.' },
    motes: { default: 12, min: 3, max: 42, about: 'How many dust motes drift up out of the chest.' },
    rise: { default: 0.65, min: 0.35, max: 1.1, about: 'How quickly the motes drift upward.' },
    dust: { default: 4, min: 0, max: 10, about: 'How many puffs of dust each nudge lets out; 0 for none.' },
  },
  variants: {
    cautious: {
      about: 'A wary chest: many tiny cautious nudges, the lid barely lifting, in dim light with few motes.',
      params: { steps: 8, angle: 16, openTime: 1.55, seam: 0.7, motes: 10, dust: 2 },
    },
    eager: {
      about: 'An eager chest: a few quick big nudges throw the lid higher with a bright seam and a spray of dust.',
      params: { steps: 3, angle: 40, openTime: 0.78, seam: 1.5, motes: 30, dust: 8, rise: 0.9 },
    },
    dusty: {
      about: 'An old dusty chest: bigger and clouded with motes and puffs, with only a dim seam.',
      params: { chestSize: 1.2, steps: 6, angle: 28, seam: 0.55, motes: 34, dust: 10, rise: 0.85 },
    },
    gilded: {
      about: 'A golden chest with a warm bright seam and slow drifting motes.',
      colors: ['#ffcf4a', '#7c4a16', '#fff0a0'],
      params: { angle: 34, seam: 1.35, motes: 24, rise: 0.6 },
    },
    mini: {
      about: 'A small quick chest: a compact, fast little creep with light dust.',
      scale: 0.78,
      params: { chestSize: 0.82, steps: 4, angle: 20, openTime: 0.85, seam: 0.9, motes: 8, dust: 2 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
