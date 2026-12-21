import { bump, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Particle } from '../../core/index.ts';
import { dugout, rippleFan } from '../../shapes/ambient-river.ts';

/** One period: two seconds hold one, two or three paddle strokes, each a whole number of frames apart. */
const PERIOD = 2;
const RELEASE = 1.2;
const ATTACK = 0.5;
/** Most strokes in one period. */
const MOST = 3;

/** Mist is pale and soft whatever the theme paints its roles: the painted colour is greyed and lightened. */
const pale = (p: Particle): void => {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  p.rgb[0] = p.rgb[0] + (l - p.rgb[0]) * 0.75;
  p.rgb[1] = p.rgb[1] + (l - p.rgb[1]) * 0.75;
  p.rgb[2] = p.rgb[2] + (l - p.rgb[2]) * 0.75;
};

export default defineEffect({
  id: 'ambient.amazonian',
  title: 'Canoe on the river',
  category: 'ambient',
  kind: 'rings',
  objects: ['canoe'],
  use: 'A dugout canoe glides over dark river water at first light, its paddle dipping at a steady beat in fans of ripples that the mist swallows; play it on the water and stop it when the scene changes.',
  find: {
    en: ['canoe', 'paddle', 'river', 'amazon', 'jungle river', 'dugout', 'ripples', 'mist', 'first light', 'boat wake'],
    zh: ['独木舟', '划桨', '河流', '亚马逊', '雨林', '涟漪', '晨雾'],
  },
  source: 'amazonian/canoe-at-first-light',
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 3.7,
  center: [-1.3, -0.5],
  extentMax: 8.5,
  params: {
    paddle: { default: 2, min: 1, max: MOST, about: 'Paddle strokes every two seconds, rounded to a whole number: 1 a slow glide, 3 a brisk pull.' },
    wake: { default: 3, min: 1, max: 5, about: 'Length of the silver wake trailing behind the canoe, in units.' },
    mist: { default: 1, min: 0, max: 1.6, about: 'How deep the mist lies over the water; 0 for none.' },
    ripple: { default: 1, min: 0.6, max: 1.6, about: 'How far each stroke\'s fan of ripples spreads, against the canoe.' },
    fan: { default: 0.9, min: 0.4, max: 1.4, about: 'Half-angle of each fan of ripples, in radians: narrow is a ray, wide nearly a half ring.' },
    rings: { default: 3, min: 2, max: 5, about: 'How many ripples run one behind another in each fan, rounded to a whole number.' },
    splash: { default: 6, min: 0, max: 14, about: 'Silver droplets thrown up by each stroke; 0 for none.' },
    canoe: { default: 1, min: 0.6, max: 1.5, about: 'Size of the canoe.' },
    rock: { default: 1, min: 0, max: 2.5, about: 'How much the canoe sways with each stroke; 0 holds it still.' },
  },
  variants: {
    dawn: {
      about: 'A rose-gold dawn: warm light on the bow, pink-silver ripples and a deep mist.',
      colors: ['#ffb36b', '#7a5a8c', '#ffd9c0', '#fff0dc'], params: { mist: 1.5, ripple: 1.2 },
    },
    night: {
      about: 'A moonlit crossing: blue-silver ripples, a thin mist and a slower paddle.',
      colors: ['#7fa8ff', '#2a3f8f', '#cfe0ff', '#f2f6ff'], params: { paddle: 1, mist: 0.5, wake: 4 },
    },
    swamp: {
      about: 'A green swamp channel: murky green water, a thick mist and a sluggish canoe.',
      colors: ['#8bd44a', '#2f6b2a', '#d4f0a0', '#f0ffd0'], params: { mist: 1.6, wake: 1.5, rock: 0.4, splash: 2 },
    },
    race: {
      about: 'A hard paddle: three quick strokes, wide fans, a long wake and a spray of droplets.',
      params: { paddle: 3, wake: 5, fan: 1.2, splash: 12, ripple: 1.3, rock: 1.8 },
    },
    clearingMist: {
      about: 'Pale mist drifting and lifting over gentle river ripples before clearing away, with no boat.',
      colors: ['#7ec8d9', '#3f6e8a', '#b6dbe6', '#e6f4f8'],
      speed: 0.85,
      gravity: 1.5,
      wind: -0.5,
      params: { mist: 1.6, paddle: 2, ripple: 1.5, fan: 1.4, rings: 3, splash: 0, canoe: 1.4 },
      parts: {
        canoe: { off: true },
        wake: { off: true },
        splash: { off: true },
        ripples: { opacity: 0.65, glow: 0.5, stretch: [1.55, 0.55], offset: [-1.7, -0.15], colors: ['#4f9bb5', '#2a5f78', '#89c4d6', '#c6e7f2'] },
        mist: { size: 1.2, stretch: [1.4, 0.85], density: 1.5, opacity: 0.9, offset: [0, -0.3], colors: ['#c8e2eb', '#7aa2b5', '#dceef5', '#f2f9fc'] },
      },
    },
    hullDrips: {
      about: 'Steady pale silver drips stretch away from the hull side and fall down it, with no wake, ripples or mist.',
      colors: ['#a9d6e5', '#2b4a58', '#e6f6fb', '#ffffff'],
      params: { paddle: 2, wake: 1, mist: 0, ripple: 0.6, fan: 0.4, rings: 2, splash: 14, canoe: 1.35, rock: 0.25 },
      parts: {
        wake: { off: true },
        mist: { off: true },
        splash: { size: 2.2, delay: 0.8, stretch: [0.55, 2.4], offset: [0, 0.08], colors: ['#eaf8ff', '#a9d6e5', '#ffffff', '#79b5c7'], glow: 0.9 },
      },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const strokes = Math.min(MOST, Math.max(1, Math.round(fx.p.paddle)));
    const rings = Math.min(5, Math.max(2, Math.round(fx.p.rings)));
    const { wake, canoe, ripple, fan, rock } = fx.p;
    const chunk = Math.sqrt(fx.look.chunk);
    const flat = fx.look.solid > 0;
    // The canoe is 3.2 units long at size 1, bow to +x; the quad's half-size is its half-length over 0.9.
    const half = 1.6 * canoe;
    const quad = half / 0.9;
    const gap = PERIOD / strokes;
    // The paddle dips on the canoe's near side, a little behind its middle, and each stroke a little further back.
    const dip = (k: number): readonly [number, number] => [(0.5 - 0.35 * (k / Math.max(1, strokes - 1))) * half, -0.38 * canoe];
    const sway = (u: number): number => rock * Math.sin(u * Math.PI * 2 * strokes);

    // The water is dark and flat: everything lies on it.
    // The wake: two silver lines running back from the stern, spreading a little and shivering as they go.
    const wakeLine = (side: number) => ({
      name: 'wake', space: 'ground' as const, head: 1, tail: 0, segments: 16,
      path: (s: number, u: number): readonly [number, number] => [
        -0.9 * half - wake * (1 - s),
        side * (0.2 * canoe + 0.28 * wake * (1 - s) ** 1.2) + 0.05 * Math.sin((u * strokes * 2 + s * 4) * Math.PI),
      ] as const,
      width: (u: number): number => (0.11 + 0.02 * Math.sin(u * Math.PI * 2 * strokes)) * chunk * (0.8 + 0.2 * canoe),
      taper: (s: number): number => 0.15 + 0.85 * s,
      color: ['core', 'accent', 'accent'] as const, alpha: 0.9, glow: 0.7,
      close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.8, 0]) },
    });
    fx.ribbon({ ...wakeLine(1), color: ['core', 'accent', 'accent'] });
    fx.ribbon({ ...wakeLine(-1), color: ['core', 'accent', 'accent'] });

    // The canoe rides the water, rocking a little with each stroke.
    fx.shape(dugout, {
      name: 'canoe', space: 'ground', pos: (u) => [0, 0.05 * sway(u)], rot: (u) => 0.04 * sway(u), size: quad,
      color: 'secondary', color2: 'accent', color3: 'primary', alpha: 1, glow: 0.3, p: { dim: 0.4, light: 1 },
      close: { size: keys([0, 1], [0.5, 0]) },
    });

    // One fan of ripples and one throw of droplets for each stroke of the period. A fan opens outward from the paddle,
    // runs for most of the period and is gone, so the next stroke's fan starts over a thinner one.
    for (let k = 0; k < strokes; k += 1) {
      const at = k * gap;
      const [px, py] = dip(k);
      // A fan can only be as long as there is room before the same stroke comes round again.
      const fanSize = (u: number): number => 1.6 * ripple * ease.outCubic(clamp01(u / 0.62));
      fx.shape(rippleFan, {
        name: 'ripples', space: 'ground', at, dur: PERIOD, pos: [px, py], rot: -Math.PI / 2 + 0.25, size: (u) => Math.max(0.05, fanSize(u)) * 1.15,
        color: 'accent', color2: 'core', alpha: keys([0, 0], [0.08, 1], [0.5, 0.65], [0.65, 0]),
        glow: 0.8, p: { radius: 0.87, width: flat ? 0.1 : 0.06, spread: fan, rings, gap: 0.18 },
        close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.7, 0]) },
      });
      if (fx.p.splash >= 1) {
        fx.sprites({
          name: 'splash', sprite: 'mote', at, dur: PERIOD, count: fx.p.splash * n, emit: 0.08, life: [0.3, 0.5], from: { shape: 'disc', r: 0.1, at: [px, py] },
          dir: Math.PI / 2, spread: 1.2, speed: [1.5, 3.2], gravity: 8, drag: 0.4, size: [0.04, 0.08], sizeOver: ramp(1, 0.3),
          alphaOver: fade(0.05, 0.4), color: ['core', 'accent', 'primary', 'accent'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
        });
      }
    }

    // The mist lies low over the water, drifting past, and swallows the ripples: broad pale puffs.
    if (fx.p.mist > 0) {
      fx.sprites({
        name: 'mist', sprite: 'puff', rate: (flat ? 4 : 9) * fx.p.mist * n, life: [1.3, PERIOD], from: { shape: 'box', w: 7, h: 1.2, at: [-1, 0.2] },
        dir: Math.PI, spread: 0.5, speed: [0.15, 0.45], gravity: -0.15, drag: 0.2, size: [0.9 / chunk, 1.6 / chunk], sizeOver: ramp(0.7, 1.4),
        rot: [0, 6.28], spin: [-0.2, 0.2], color: ['accent', 'accent', 'secondary', 'accent', 'core'], alpha: 0.4,
        alphaOver: bump(0.4), glow: 0.05, each: pale, close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.8, 0]) },
      });
    }

    fx.sound('whoosh', { volume: 0.35 });
    fx.sound('sweep', { when: 'stop', volume: 0.25 });
  },
});
