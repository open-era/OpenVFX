import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  moonHollowHalo, moonHollowMoon, moonHollowSky, moonHollowTrees, moonHollowTrunk,
} from '../../shapes/cosmic-moon-through-hollow.ts';

type Param = 'moonSize' | 'riseHeight' | 'hollowSize' | 'warmth' | 'glowSize' | 'treeHeight' | 'stars' | 'motes';

/** The effect's length in seconds. */
const DURATION = 5.6;

/** Share of the time the Moon spends climbing; the rest it hangs, then the scene fades. */
const RISE = 0.74;

/** The hollow in the trunk, in world units at size 1. */
const HOLE_Y = 0.35;
const HOLE_RX = 2.05;
const HOLE_RY = 2.65;

/**
 * Moon through a tree hollow. A close foreground trunk fills the frame, its irregular hollow framing a night sky: the
 * Moon rises out of the hollow's low edge, clears a distant line of pines and turns from warm to pale while its halo
 * spreads; fireflies drift in the opening and stars twinkle above. `calm` is the reduced-motion version: the same
 * rise and colours, with still stars and slow, barely drifting fireflies.
 */
function scene(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const R = p.moonSize;
  const H = p.hollowSize;
  const holeRx = HOLE_RX * H;
  const holeRy = HOLE_RY * H;
  const holeBottom = HOLE_Y - holeRy;
  const phase = fx.rand.range(0, TAU);
  const turn = fx.rand.range(-0.28, 0.28);
  const drift = fx.rand.range(0.9, 1.1);
  const y0 = holeBottom + 0.1 * R;
  const climb = (u: number): number => ease.smooth(clamp01(u / RISE));
  const y = (u: number): number => y0 + p.riseHeight * climb(u);
  const maxPale = 1 - 0.45 * p.warmth;
  const pale = (u: number): number => maxPale * ease.smooth(clamp01((climb(u) - 0.08) / (0.6 + 0.25 * p.warmth)));
  const gone = calm
    ? keys([0, 0], [0.16, 1], [0.68, 1], [0.985, 0], [1, 0])
    : keys([0, 1], [0.86, 1], [0.955, 0], [1, 0]);
  const haloR = R * (1.1 * p.glowSize + 0.55);
  const quad = R / 0.78;

  // The night sky inside the hollow: gradient, clouds and a twinkling star field.
  fx.shape(moonHollowSky, {
    name: 'sky', pos: [0, 0.05], size: 4.9, color: 'secondary', color2: 'accent', color3: 'primary',
    glow: 0.12, alpha: gone,
    p: { edge: 0.96, starDensity: clamp01(p.stars / 60) * 0.72, twinkle: calm ? 0 : 1, clouds: 0.35 },
  });

  // The halo round the Moon; in flat themes it is a solid graded disc behind the disc.
  fx.shape(moonHollowHalo, {
    name: 'halo', pos: (u) => [0, y(u)], size: haloR, color: 'accent', color2: 'primary', color3: 'core',
    glow: 0.85, alpha: gone, p: { radius: 0.96, power: 1.9, inner: 0.65 },
  });

  // The Moon itself, climbing from the bottom of the hollow.
  fx.shape(moonHollowMoon, {
    name: 'moon', pos: (u) => [0, y(u)], size: quad, color: 'primary', color2: 'core', color3: 'accent',
    glow: 0.3, alpha: gone,
    p: { radius: 0.78, relief: 1, turn, pale, maria: 0.85 },
  });

  // The distant pines, drawn over the Moon's lower limb so it clears them as it climbs.
  const wT = holeRx * 1.55;
  const yT = holeBottom + 0.95 * H;
  const hT = 1.25 * H + 0.15;
  fx.shape(moonHollowTrees, {
    name: 'treeline', pos: [0, yT], size: [wT, hT], color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, alpha: gone,
    p: { height: p.treeHeight, spacing: 0.42, base: -0.75, phase, far: 0.6 },
  });

  // Fireflies drifting in the hollow light. Drawn under the trunk so the wood clips what leaves the opening.
  const moteSpring: readonly [number, number] = calm ? [0.015, 0.06] : [0.05, 0.24];
  const moteFall = (calm ? -0.03 : -0.2) * drift;
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.round(p.motes * fx.intensity), at: 0.2, emit: 2.2, life: [1.1, 2.0],
    from: { shape: 'box', w: holeRx * 1.15, h: holeRy * 0.95, at: [0, HOLE_Y - 0.1] },
    dir: 0, spread: TAU, speed: moteSpring, gravity: moteFall, drag: 0.35,
    size: [0.05, 0.11], color: ['accent', 'core', 'primary'], glow: 1,
    alphaOver: calm ? fade(0.2, 0.4) : (u) => fade(0.2, 0.4)(u) * (0.72 + 0.28 * Math.sin(TAU * 2 * u)),
  });

  // The close trunk, in front of everything, with its hollow opening framing the scene.
  fx.shape(moonHollowTrunk, {
    name: 'trunk', pos: [0, 0], size: 5, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, alpha: gone,
    p: { cx: 0, cy: HOLE_Y / 5, rx: (HOLE_RX / 5) * H, ry: (HOLE_RY / 5) * H, wobble: 1, phase, rim: 0.06, depth: 0.46, edge: 0.95 },
  });

  fx.light({
    name: 'halo', at: 0.05, pos: [0, 0.5], color: 'accent', radius: R * 4 * p.glowSize,
    intensity: keys([0, 0], [0.25, 0.4], [RISE, 1.05], [0.86, 0.85], [0.96, 0]),
  });
  fx.sound('rise', { volume: 0.3 });
}

export default defineEffect({
  id: 'cosmic.moon-through-hollow',
  title: 'Moon through the hollow',
  category: 'cosmic',
  kind: 'sky',
  objects: ['trunk', 'treeline'],
  use: 'The Moon climbs through the hollow of a close foreground tree trunk and clears a distant line of pines: play it on a night scene or as a story beat.',
  find: {
    en: ['moon rising through tree hollow', 'moon through hollow', 'moon through tree trunk', 'hollow tree moonrise', 'moon clearing pines', 'night tree hollow'],
    zh: ['树洞里的月亮', '月亮从树洞升起', '月升树洞', '树洞月光', '满月穿林'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 5,
  center: [0, 0],
  elemental: true,
  params: {
    moonSize: { default: 1.05, min: 0.75, max: 1.45, about: 'Radius of the Moon in units.' },
    riseHeight: { default: 2.8, min: 1.8, max: 3.4, about: 'How far the Moon climbs above its low start in the hollow, in units.' },
    hollowSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the hollow opening and the scene seen through it.' },
    warmth: { default: 0.55, min: 0.1, max: 1, about: 'How warm the Moon stays as it climbs: high turns pale slowly and stays orange, low turns pale at once.' },
    glowSize: { default: 1, min: 0.5, max: 1.6, about: 'How far the Moon\'s glow spreads round it, a multiple of the usual size.' },
    treeHeight: { default: 1, min: 0.35, max: 1.35, about: 'Height of the distant pines seen through the hollow.' },
    stars: { default: 26, min: 0, max: 60, about: 'How many stars show in the night sky; 0 for none.' },
    motes: { default: 12, min: 4, max: 28, about: 'How many fireflies drift in the hollow light.' },
  },
  variants: {
    harvest: {
      about: 'A huge amber harvest moon that stays deep orange as it clears the pines, wrapped in a broad warm glow.',
      colors: { primary: '#ffb347', secondary: '#b84a1f', accent: '#ffd27a', core: '#fff3cf' },
      params: { moonSize: 1.4, riseHeight: 2.2, hollowSize: 1.05, warmth: 0.95, glowSize: 1.45, treeHeight: 1.1, stars: 12, motes: 16 },
    },
    silver: {
      about: 'A small cold silver moon climbs quickly through a wide hollow under a dense field of stars.',
      colors: { primary: '#c9dcff', secondary: '#5b6fb8', accent: '#9fc2ff', core: '#f2f7ff' },
      params: { moonSize: 0.82, riseHeight: 3.2, hollowSize: 1.2, warmth: 0.12, glowSize: 1.15, treeHeight: 0.7, stars: 56, motes: 8 },
      speed: 1.2,
    },
    ember: {
      about: 'A blood-red moon rises slowly through a narrow hollow with heavy pine silhouettes and dim drifting embers.',
      colors: { primary: '#e0432f', secondary: '#6e1620', accent: '#ff8a5c', core: '#ffd0b0' },
      params: { moonSize: 1.15, riseHeight: 2.5, hollowSize: 0.78, warmth: 1, glowSize: 0.75, treeHeight: 1.35, stars: 8, motes: 22 },
      speed: 0.85, glow: 0.8,
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
