import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { butterflySpatter, butterflySpine, butterflyWash } from '../../shapes/liquid-inkblot-butterfly.ts';

type Controls = 'radius' | 'soakTime' | 'blot' | 'fibres' | 'veins' | 'hindwing' | 'weight' | 'flecks';
const duration = 2.4;

function grow(t: number, start: number, end: number): number {
  return ease.smooth(clamp01((t - start) / (end - start)));
}

function build(fx: Fx<Controls>): void {
  const { radius, soakTime, blot, fibres, veins, hindwing, weight, flecks } = fx.p as Record<Controls, number>;
  const R = radius * Math.sqrt(fx.intensity);
  const grain = fx.rand.range(0.2, 3.8);
  const soak = fx.reduced ? 1.24 : soakTime;
  const stamp = (u: number) => grow(u * duration, 0, fx.reduced ? 0.36 : 0.15);
  const dry = (u: number) => 1 - grow(u * duration, 1.78, 2.32);
  const front = (u: number) => grow(u * duration, 0.18, 0.18 + soak);
  const size = (u: number) => R * stamp(u) * dry(u);
  const print = {
    dur: duration, size, glow: 0, space: 'ground' as const,
    p: { front, blot, fibre: fibres, grain, veins, spread: hindwing,
      cells: (u: number) => grow(u * duration, 0.27, 0.39 + soak) },
  };
  // Lay the ink print flat on the receiving surface with subtle relief between wash, cells, body and flecks.
  fx.shape(butterflyWash, { ...print, name: 'inkblot', pos: [0, 0, 0.015], color: 'secondary', color2: 'primary', color3: 'accent' });
  fx.shape(butterflyWash, {
    ...print, name: 'wingCells', pos: [0, 0, 0.038], color: 'primary', color2: 'accent', color3: 'core', p: { ...print.p, cut: 1 },
  });
  fx.shape(butterflySpine, {
    name: 'body', space: 'ground', pos: [0, 0, 0.068], dur: duration, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    size: u => size(u) * 0.63 * grow(front(u), 0.08, 0.9),
    p: { weight, reach: u => grow(u * duration, 0.18 + soak * 0.64, 0.43 + soak) },
  });

  // Little satellite stains appear in reflected pairs as the ink reaches their distance.
  fx.shape(butterflySpatter, {
    name: 'splatter', space: 'ground', pos: [0, 0, 0.024], at: 0.25, dur: 1.9, size: u => R * 1.06 * (1 - grow(u, 0.96, 1)),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { count: Math.max(1, Math.round(flecks * Math.min(fx.intensity, 1.5))), grain, soak, age: u => 0.25 + u * 1.9 },
  });
  fx.sound('pop', { pitch: 0.74, volume: 0.35 });
  fx.sound('sparkle', { at: 0.18 + soak, volume: 0.18, pitch: 0.88 });
}

export default defineEffect({
  id: 'liquid.inkblot-butterfly', category: 'liquid', title: 'Inkblot butterfly',
  use: 'Play at the centre of a page or seal when a single drop of ink spreads into a mirrored butterfly print.',
  find: {
    en: ['inkblot spreads into butterfly shape', 'ink blot butterfly', 'folded paper ink print', 'mirrored ink stain', 'watercolour wings emerge', 'Rorschach butterfly'],
    zh: ['墨迹晕染成蝴蝶', '墨滴化蝶', '对称墨斑', '折纸拓印蝴蝶', '水墨蝶翼'],
  },
  events: ['ui.confirm', 'ui.select'], kind: 'deform', objects: [], elemental: true,
  timing: 'once', duration, extent: 1.7, extentMax: 2.3,
  params: {
    radius: { default: 1.6, min: 1.05, max: 2.15, about: 'Half-width of the print including the outer flecks.' },
    soakTime: { default: 1.03, min: 0.62, max: 1.36, about: 'Seconds for ink to wick out to the wing tips.' },
    blot: { default: 0.21, min: 0.13, max: 0.31, about: 'Radius of the first wet blot relative to the print.' },
    fibres: { default: 1, min: 0.2, max: 1.55, about: 'Roughness of the bleeding edge and its fine tendrils.' },
    veins: { default: 4.8, min: 3, max: 7, about: 'Number of radial wing cells per radian.' },
    hindwing: { default: 1, min: 0.72, max: 1.2, about: 'Fullness of the two rounded lower wings.' },
    weight: { default: 1, min: 0.7, max: 1.45, about: 'Brush weight of the central body and antenna tips.' },
    flecks: { default: 9, min: 3, max: 15, about: 'Pairs of little ink stains around the butterfly.' },
  },
  variants: {
    sumi: { about: 'A broad, ragged brush print in smoky indigo for light paper.', colors: ['#445573', '#14152a', '#8499ad'], params: { fibres: 1.5, veins: 3.3, blot: 0.3, flecks: 14 } },
    monarch: { about: 'Amber cells open quickly between dark fine veins.', colors: ['#f07d1f', '#482231', '#ffce58'], params: { veins: 6.2, soakTime: 0.69, fibres: 0.42, hindwing: 1.15 } },
    seal: { about: 'A compact vermilion silhouette with no interior wash for a stamped seal.', colors: ['#ff673d', '#bd203f', '#ff9963'], parts: { wingCells: { off: true } }, params: { radius: 1.16, flecks: 3, weight: 1.34 } },
  },
  build, reduced: build,
});
