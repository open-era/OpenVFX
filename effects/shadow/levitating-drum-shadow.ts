import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { drumCast } from '../../shapes/drum-cast.ts';

type Keys = 'radius' | 'hover' | 'reach' | 'rise' | 'sway' | 'softness' | 'bob' | 'motes' | 'dust';

/** The whole play, in seconds. */
const DURATION = 2.6;
/** Half-height of the drum model in its own units (the lathe profile runs -0.43 .. 0.43). */
const HALF_H = 0.43;
/** When the lift-off dust blooms, in seconds. */
const LIFT_AT = 0.1;
/** The last stretch, where the drum and its shadow grow thin and vanish. */
const FADE_FROM = DURATION - 0.6;
const FADE_TO = DURATION - 0.08;

// A barrel drum turned on a lathe: heads and rims at both ends, two hoops, a belly at the equator.
// Local coordinates are right, away, up; the profile is [radius, height] from the bottom head to the top.
const bodyGeometry: MeshSpec['geometry'] = {
  kind: 'lathe',
  segments: 20,
  profile: [
    [0.30, -0.43], [0.36, -0.40], [0.42, -0.32], [0.45, -0.265], [0.47, -0.245], [0.445, -0.20],
    [0.475, -0.07], [0.50, 0.0], [0.475, 0.07], [0.445, 0.20], [0.47, 0.245], [0.45, 0.265],
    [0.42, 0.32], [0.36, 0.40], [0.30, 0.43],
  ],
};

// Two accent hoops round the barrel, one below and one above the belly.
const hoopProfile = (mid: number): readonly [number, number][] => [
  [0.49, mid - 0.045], [0.505, mid - 0.034], [0.505, mid + 0.034], [0.49, mid + 0.045],
];
const lowHoopGeometry: MeshSpec['geometry'] = { kind: 'lathe', segments: 18, profile: hoopProfile(-0.24) };
const highHoopGeometry: MeshSpec['geometry'] = { kind: 'lathe', segments: 18, profile: hoopProfile(0.24) };

function cast(fx: Fx<Keys>): void {
  const { radius, hover, reach, rise, sway, softness, bob, motes, dust } = fx.p;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const L = reach * k;
  const Hover = hover * k;
  const riseDur = Math.max(0.24, rise);
  const phase = fx.rand.range(0, TAU);
  const bobPhase = fx.rand.range(0, TAU);
  const grain = fx.rand.range(0, 17);
  const side = fx.rand.sign();
  const tOf = (u: number) => u * DURATION;

  // Appear at the start and close away at the end, by size only, so flat styles close cleanly.
  const appear = (u: number) => ease.outCubic(clamp01(tOf(u) / 0.14));
  const shrink = (u: number) => 1 - ease.smooth(clamp01((tOf(u) - FADE_FROM) / (FADE_TO - FADE_FROM)));
  const comb = (u: number) => appear(u) * shrink(u);
  const lift = (u: number) => ease.smooth(clamp01((tOf(u) - LIFT_AT) / riseDur));

  const drumHalf = HALF_H * 2 * R;
  const h0 = drumHalf + 0.08 * k;
  const xDrum = (u: number) => (calm ? 0.22 : 1) * sway * k * side * Math.sin(TAU * 0.62 * (tOf(u) - LIFT_AT) + phase) * lift(u);
  const hDrum = (u: number) => {
    const p = lift(u);
    const bobNow = calm ? 0 : bob * k * Math.sin(TAU * 0.85 * (tOf(u) - LIFT_AT) + bobPhase) * p;
    return h0 + (Hover - h0) * p + bobNow;
  };

  // The floor shadow is detached from the drum and stretches as the drum floats higher.
  const shadowLen = (u: number) => L * (calm ? 0.6 + 0.4 * lift(u) : 0.44 + 0.56 * lift(u)) * comb(u);
  const gapX = 0.45 * R;
  const shadowX = (u: number) => xDrum(u) * 0.72 + gapX + shadowLen(u);
  const shadowY = (u: number) => -0.16 - 0.16 * (1 - lift(u));
  const shadowW = (u: number) => R * 1.16 * comb(u);
  const shadowTilt = (u: number) => (calm ? 0 : 0.035 * side * Math.sin(TAU * 0.62 * (tOf(u) - LIFT_AT) + phase + 0.8) * lift(u));

  // The long cast shadow of the drum on the floor: dark umbra with a soft penumbra that widens with distance.
  fx.shape(drumCast, {
    name: 'shadow', space: 'ground', dur: DURATION, glow: 0,
    pos: (u) => [shadowX(u), shadowY(u)],
    size: [shadowLen, shadowW],
    rot: shadowTilt,
    color: fx.recoloured('shadow') ? 'primary' : 'dark',
    color2: 'secondary', color3: 'accent',
    p: { soft: (u) => softness * (0.78 + 0.22 * lift(u)), grain },
  });

  // The dust wave that lifts off the floor as the drum breaks free and spreads around its foot.
  fx.shape(ring, {
    name: 'dust', space: 'ground', at: LIFT_AT - 0.02, dur: 0.64, glow: 0.25,
    pos: [0, 0],
    size: (u) => R * (0.55 + 1.05 * ease.outCubic(u)),
    color: 'secondary', color2: 'primary',
    p: { radius: 0.7, bloom: 0.6, width: (u) => 0.13 * (1 - 0.6 * u) + 0.012 },
    alpha: (u) => (1 - u) * (1 - u),
  });

  // Small puffs of dust thrown outward along the floor from the lift-off ring.
  fx.field({
    name: 'dust', sprite: 'puff', space: 'ground', at: LIFT_AT, count: dust * fx.intensity,
    life: [0.46, 0.82],
    from: { shape: 'ring', r: R * 0.72 },
    from3d: { shape: 'box', at: [0, 0, 0.05], w: R * 2.1, h: R * 2.1, d: 0.08 },
    speed: [R * 0.8, R * 2.4], drag: 2.2, dragZ: 2.2,
    size: [R * 0.2, R * 0.4],
    sizeOver: keys([0, 0.45], [0.22, 1], [0.78, 0.95], [1, 0]),
    alphaOver: flat ? keys([0, 1], [0.66, 0.85], [1, 0]) : keys([0, 0.2], [0.1, 0.9], [0.65, 0.55], [1, 0]),
    color: ['secondary', 'primary', 'core'], glow: flat ? 0 : 0.25,
    flow: { strength: 0.12, scale: 0.6, scroll: 0.8, z: 0.05 },
  });

  // Motes of dust drifting upward around the hovering drum.
  const emitDur = Math.min(1.35, DURATION - 1.05);
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.08, count: motes * fx.intensity, emit: emitDur,
    life: [0.55, 0.98],
    from3d: { shape: 'box', at: [0, 0.45 + R * 0.4, 0], w: R * 2.6, h: R * 1.3, d: R * 1.9 },
    from: { shape: 'box', at: [0, 0.45 + R * 0.4], w: R * 2.6, h: R * 1.3 },
    dir: Math.PI / 2, spread: 1.1, tilt: 0.55,
    speed: [R * 0.55, R * 1.9], gravity: -0.34, gravityZ: 0.02,
    drag: 0.65, dragZ: 0.55,
    size: [R * 0.09, R * 0.19],
    sizeOver: keys([0, 0.55], [0.15, 1], [0.7, 0.85], [1, 0]),
    alphaOver: flat ? keys([0, 1], [0.66, 0.9], [1, 0]) : keys([0, 0.1], [0.1, 0.95], [0.65, 0.65], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: flat ? 0 : 0.85,
    flow: { strength: 0.09, scale: 0.4, scroll: 0.7, z: 0.06 },
  });

  // The drum itself: a solid barrel that hovers upright and bobs gently in place.
  fx.mesh({
    name: 'drum', geometry: bodyGeometry, dur: DURATION,
    size: (u) => 2 * R * comb(u),
    pos: (u) => [xDrum(u), 0, hDrum(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.1,
    fallback: 'none',
  });
  fx.mesh({
    name: 'drum', geometry: lowHoopGeometry, dur: DURATION,
    size: (u) => 2 * R * comb(u),
    pos: (u) => [xDrum(u), 0, hDrum(u)],
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.7, emissive: 0.12,
    fallback: 'none',
  });
  fx.mesh({
    name: 'drum', geometry: highHoopGeometry, dur: DURATION,
    size: (u) => 2 * R * comb(u),
    pos: (u) => [xDrum(u), 0, hDrum(u)],
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.7, emissive: 0.12,
    fallback: 'none',
  });

  fx.feel({ at: LIFT_AT, shake: 0.08 });
  fx.sound('rise', { at: 0.02, pitch: 0.62, volume: 0.5 });
  fx.sound('whoosh', { at: LIFT_AT, pitch: 0.7, volume: 0.32 });
  fx.sound('hum', { at: LIFT_AT + riseDur * 0.7, pitch: 0.55, volume: 0.24 });
}

export default defineEffect({
  id: 'shadow.levitating-drum-shadow',
  title: 'Levitating drum casts long shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['drum'],
  use: 'Place on open ground where a drum breaks free of the floor, floats up and throws a long detached shadow across it.',
  find: {
    en: ['levitating drum casts long shadow', 'floating drum with long shadow', 'hovering war drum shadow', 'drum lifting off the ground', 'detached long cast shadow'],
    zh: ['悬浮的鼓投下长长的影子', '漂浮的鼓', '鼓离地升起长影', '悬浮鼓长投影'],
  },
  events: ['spawn', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  center: [1.38, 0.57],
  extent: 2.1,
  extentMax: 3.3,
  params: {
    radius: { default: 0.52, min: 0.38, max: 0.66, about: 'Half the width of the drum and the width of its shadow.' },
    hover: { default: 1.04, min: 0.68, max: 1.38, about: 'Height the drum floats at once it has risen, in units.' },
    reach: { default: 1.55, min: 1.12, max: 2.0, about: 'Half the length the detached shadow stretches to across the floor.' },
    rise: { default: 0.7, min: 0.35, max: 1.15, about: 'Seconds the drum takes to lift off the ground.' },
    sway: { default: 0.16, min: 0, max: 0.4, about: 'Sideways drift of the hovering drum and its shadow in units; 0 for a steady hover.' },
    bob: { default: 0.055, min: 0, max: 0.12, about: 'Gentle up-and-down bobbing in units; 0 for a still float.' },
    softness: { default: 0.16, min: 0.06, max: 0.34, about: 'Width of the soft penumbra around the dark shadow.' },
    motes: { default: 26, min: 8, max: 56, about: 'Number of dust motes drifting upward around the drum.' },
    dust: { default: 18, min: 6, max: 36, about: 'Number of dust puffs thrown from the floor as the drum lifts off.' },
  },
  variants: {
    warDrum: {
      about: 'A broad low war drum rises slowly over a long soft russet shadow.',
      colors: ['#ff9a4d', '#8a2f2f', '#ffd27a'],
      params: { radius: 0.64, hover: 0.86, reach: 1.92, rise: 1.0, softness: 0.27, bob: 0.03, motes: 16, dust: 28 },
      speed: 0.85,
    },
    moonlit: {
      about: 'A small pale drum floats high on moonlit air with a narrow blue shadow and many faint motes.',
      colors: ['#9fb8dc', '#39477a', '#e6f2ff'],
      params: { radius: 0.4, hover: 1.34, reach: 1.2, rise: 0.55, softness: 0.3, sway: 0.05, bob: 0.09, motes: 44, dust: 6 },
      speed: 0.9,
    },
    stomp: {
      about: 'A heavy drum jerks off the floor in a burst of dust under a short hard golden shadow.',
      colors: ['#ffd24a', '#7a3b12', '#fff3c4'],
      params: { radius: 0.66, hover: 0.78, reach: 1.72, rise: 0.36, softness: 0.07, sway: 0.28, bob: 0.02, motes: 12, dust: 36 },
      speed: 1.15,
    },
    drift: {
      about: 'A medium drum drifts far to the side with a very long shadow and slow lazy bobbing.',
      colors: ['#a6e8c8', '#2f6a63', '#f4fff0'],
      params: { radius: 0.5, hover: 1.2, reach: 2.0, rise: 1.15, sway: 0.4, bob: 0.12, softness: 0.12, motes: 30, dust: 14 },
      speed: 0.8,
    },
  },
  build(fx) { cast(fx); },
});
