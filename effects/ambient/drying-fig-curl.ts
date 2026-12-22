import { defineEffect, ease } from '../../core/index.ts';
import { figSection } from '../../shapes/drying-fig-curl.ts';

type Controls = 'radius' | 'breadth' | 'curl' | 'shrink' | 'folds' | 'seeds' | 'dryTime';

export default defineEffect({
  id: 'ambient.drying-fig-curl', title: 'Drying fig edges curling', category: 'ambient',
  use: 'Centre on a halved fig as it dries on a rack and its skin rolls in over the seeded pulp.',
  find: {
    en: ['drying fig edges curling', 'fig skin rolling inward', 'fruit shrivelling', 'dehydrating fig half', 'wrinkling fruit rind'],
    zh: ['无花果晾干边缘内卷', '无花果干收缩', '果皮卷曲', '果肉脱水起皱'],
  },
  kind: 'deform', objects: ['pulp', 'seeds'], events: ['pickup.item'],
  timing: 'once', duration: 2.4, extent: 1.85, extentMax: 2.4,
  params: {
    radius: { default: 1.8, min: 1.2, max: 2.35, about: 'Half-size of the fresh cut fruit in units, including the stalk.' },
    breadth: { default: 0.69, min: 0.52, max: 0.8, about: 'Width of the swollen base relative to the length of the fig.' },
    curl: { default: 0.31, min: 0.13, max: 0.42, about: 'How far the rolled lip reaches across the cut face.' },
    shrink: { default: 0.19, min: 0.08, max: 0.29, about: 'Fraction of the outer radius lost to dehydration.' },
    folds: { default: 9, min: 5, max: 15, about: 'Number of gathers around the leathery skin.' },
    seeds: { default: 9, min: 6, max: 13, about: 'Number of seed pockets per radius of flesh.' },
    dryTime: { default: 0.63, min: 0.38, max: 0.73, about: 'Fraction of the play needed for the last fold to turn in.' },
  },
  variants: {
    honey: { about: 'A broad golden fig with a soft shallow curl and large seeds.',
      colors: ['#d97029', '#735225', '#f3b341', '#fff4be'], params: { breadth: 0.8, seeds: 6, curl: 0.15, shrink: 0.1 } },
    mission: { about: 'A long purple fig with a dark pleated rind and densely seeded ruby flesh.',
      colors: ['#d44355', '#42203e', '#b07899', '#ffdfb0'], params: { breadth: 0.56, folds: 14, seeds: 12, dryTime: 0.72 } },
    sunDried: { about: 'A small russet fig shrivels quickly into a few deep folds.',
      colors: ['#b74524', '#55212b', '#dc7b32', '#ffdfa2'], params: { radius: 1.42, folds: 6, dryTime: 0.4, shrink: 0.28, curl: 0.41 } },
  },
  build(fx) {
    const { radius, breadth, curl, shrink, folds, seeds, dryTime } = fx.p as Record<Controls, number>;
    const phase = fx.rand.angle();
    const rot = fx.rand.range(-0.26, 0.09);
    const size = radius * Math.sqrt(fx.intensity);
    const dry = (u: number) => Math.min(1, Math.max(0, (u - 0.065) / dryTime));
    const p = { breadth, phase, curl, shrink, folds: Math.round(folds), seeds,
      dry: (u: number) => fx.reduced ? 0.34 + 0.46 * dry(u) : dry(u) };
    const open = (u: number) => (0.84 + 0.16 * ease.outCubic(Math.min(1, u / 0.12)))
      * ease.smooth(Math.min(1, Math.max(0, (0.975 - u) / 0.195)));
    const pose = { rot, glow: 0, dur: fx.duration, space: 'ground' as const,
      size: (u: number) => size * open(u) };
    // Lay the halved fig on the drying rack with a rounded underside and a rind that curls upward as it dries.
    const pulpDome: readonly (readonly [number, number])[] = [[0.01, 0.8], [0.08, 0.92], [0.145, 0.975], [0.21, 1]];
    for (const [zH, scale] of pulpDome) {
      fx.shape(figSection, {
        ...pose, name: 'pulp', color: 'primary', color2: 'secondary', color3: 'core',
        pos: (u: number) => [0, 0, zH * size * open(u)],
        size: scale === 1 ? pose.size : (u: number) => size * open(u) * scale,
        p: { ...p, layer: 0 },
      });
    }
    fx.shape(figSection, {
      ...pose, name: 'seeds', color: 'core', color2: 'accent', color3: 'secondary',
      pos: (u: number) => [0, 0, 0.222 * size * open(u)], p: { ...p, layer: 1 },
    });
    const rindLayers: readonly (readonly [number, number])[] = [[0.215, 0], [0.23, 0.025], [0.245, 0.05]];
    for (const [baseZ, dryLift] of rindLayers) {
      fx.shape(figSection, {
        ...pose, name: 'rind', color: 'secondary', color2: 'accent', color3: 'core',
        pos: (u: number) => [0, 0, (baseZ + dryLift * p.dry(u)) * size * open(u)],
        p: { ...p, layer: 2 },
      });
    }
    fx.sound('hit', { at: fx.duration * (0.065 + dryTime * 0.76), volume: 0.09, pitch: 1.55 });
  },
});
