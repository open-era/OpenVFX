import { defineEffect, keys } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { crystalSlices, frostSlices, postParts, railParts, ridgeHeight, toSolid } from '../../shapes/rail-rime.ts';

export default defineEffect({
  id: 'ice.rail-rime',
  title: 'Frost creeping along wooden rails',
  category: 'ice',
  use: 'Place at the centre of a fence as a cold spell coats both rails from left to right.',
  find: {
    en: ['creeping frost along wooden rails', 'freeze fence', 'rime on timber', 'icy railing'],
    zh: ['木栏杆结霜', '冰霜蔓延', '冻结栅栏', '木头覆冰'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.4,
  extent: 1.6,
  extentMax: 2.12,
  center: [0, 1.014],
  kind: 'creep',
  objects: ['timber'],
  params: {
    span: { default: 1.55, min: 1, max: 2.05, about: 'Half length of the fence in world units.' },
    spacing: { default: 0.29, min: 0.2, max: 0.4, about: 'Distance from the centre to either rail.' },
    thickness: { default: 0.1, min: 0.06, max: 0.14, about: 'Half thickness of the wooden slats.' },
    travel: { default: 0.57, min: 0.32, max: 0.73, about: 'Fraction of the play spent freezing the rails.' },
    clusters: { default: 10, min: 6, max: 16, about: 'Number of branching frost sprays along each edge.' },
    needles: { default: 0.21, min: 0.1, max: 0.32, about: 'Length of the tallest ice needles.' },
  },
  variants: {
    hardFreeze: {
      about: 'A fast freeze leaves tall blue crystals along thick planks.',
      params: { travel: 0.34, needles: 0.32, thickness: 0.13, clusters: 15 },
      colors: ['#6dbbff', '#3158ba', '#efffff'],
    },
    morning: {
      about: 'Fine, pale rime creeps slowly over a short garden fence.',
      colors: ['#d2f6ff', '#7296b9', '#ffffff'],
      params: { span: 1.18, travel: 0.72, needles: 0.11, thickness: 0.07 },
    },
    bareIce: {
      about: 'Two widely spaced bands of frost for a fence already drawn by the game.',
      parts: { timber: { off: true } },
      params: { spacing: 0.38, clusters: 7, needles: 0.28 },
    },
    glowingCrystals: {
      about: 'Luminous cyan and violet crystals bloom and glow along dark wooden fence rails.',
      colors: ['#4ff8ff', '#a855f7', '#f0abfc'],
      glow: 3.5,
      intensity: 1.25,
      params: { span: 1.55, travel: 0.44, clusters: 12, needles: 0.32, thickness: 0.1 },
      parts: {
        timber: { colors: ['#754b2c', '#3d2211', '#9e6940'], brightness: 0.78 },
        frost: { colors: ['#38f2ff', '#9333ea', '#e879f9'], brightness: 1.15 },
        crystals: { colors: ['#5cf8ff', '#c026d3', '#f0abfc'], brightness: 1.35 },
      },
    },
  },
  build(fx) {
    const { span, spacing, thickness, travel, clusters, needles } = fx.p;
    const size = keys([0, 0], [0.065, span], [0.84, span], [1, 0]);
    const dur = 2.4;
    const strength = Math.sqrt(fx.intensity);
    const k = Math.max(0.001, travel);
    const rand = (): number => fx.rand.next();
    // Each solid is authored in its structural unit and scaled by its layer's own size curve.
    const unitT = thickness * spacing;
    const unitF = thickness * spacing;
    const unitC = thickness * spacing * Math.max(0.02, needles);
    const scaled = (unit: number) => (u: number): number => size(u) * unit;
    const wood0 = fx.recoloured('timber') ? 'primary' : 'gold';
    const wood1 = fx.recoloured('timber') ? 'secondary' : 'gold';
    const wood2 = fx.recoloured('timber') ? 'accent' : 'gold';
    const timber: Omit<MeshSpec, 'geometry'> = {
      dur, size, name: 'timber', fallback: 'none',
      color: wood0, color2: wood1, color3: wood2, emissive: 0.5, rim: 0.42,
    };

    // The fence stands in space: two timber posts behind two split rails, each a solid beam with real depth.
    const posts: Omit<MeshSpec, 'geometry'> = {
      ...timber, color: fx.recoloured('timber') ? 'secondary' : 'gold',
    };
    for (const part of postParts(spacing, thickness)) {
      fx.mesh({ ...posts, geometry: toSolid(part, unitT), size: scaled(unitT) });
    }
    for (const part of railParts(spacing, thickness)) {
      fx.mesh({ ...timber, geometry: toSolid(part, unitT), size: scaled(unitT) });
    }
    // Rime creeps along both rails from left to right; each rail is cut into three crust slices that coat in turn.
    const front = (x: number, row: number): number => 0.035 + (1 - row) * 0.06 + ((x + 0.98) * k) / 2.3;
    const frontX = (u: number, row: number): number => -0.98 + 2.3 * (u - 0.035 - (1 - row) * 0.06) / k;
    const ramp = (a0: number, a1: number) => (u: number): number =>
      Math.max(0, Math.min(1, (u - a0) / Math.max(1e-4, a1 - a0)));
    for (const slice of frostSlices(spacing, thickness, strength, [-0.95, -0.3167, 0.3167, 0.95], rand)) {
      fx.mesh({
        name: 'frost', dur, size: scaled(unitF), geometry: toSolid(slice.part, unitF), fallback: 'none',
        color: 'primary', color2: 'core', color3: 'secondary', emissive: 0.08, rim: 0.55,
        alpha: ramp(front(slice.xs, slice.row), front(slice.xe, slice.row)),
      });
    }

    // Forked crystal needles grow from the rime in space: solid shards standing proud of the timber.
    for (const slice of crystalSlices(spacing, thickness, clusters, needles, rand)) {
      const grow = (0.25 * k) / 2.3;
      fx.mesh({
        name: 'crystals', dur, size: scaled(unitC), geometry: toSolid(slice.part, unitC), fallback: 'none',
        color: 'accent', color2: 'primary', color3: 'core', emissive: 0.23, rim: 0.8,
        alpha: ramp(front(slice.first, slice.row), front(slice.last, slice.row) + grow),
      });
    }

    // The bright icy ridge along each rail top: it creeps with the frost front, glinting on the crust.
    for (const row of [1, 0]) {
      const sign = row === 1 ? 1 : -1;
      fx.ribbon({
        name: 'frost', segments: 10, color: 'core', glow: 0.08,
        width: (u: number): number => 0.07 * size(u),
        taper: () => 1,
        // The bright ridge fades out just before the crust finishes shrinking.
        alpha: (u: number): number => Math.max(0, Math.min(1, (0.95 - u) / 0.08)),
        head: (u: number): number => Math.max(0, Math.min(1, (frontX(u, row) + 0.95) / 1.9)),
        path: (q: number, u: number): [number, number, number] => {
          const env = size(u);
          const x = -0.95 + 1.9 * q;
          return [env * x, env * ridgeHeight(spacing, thickness, sign, x), env * thickness * 1.24];
        },
      });
    }
    fx.sound('sweep', { at: 0.1, pitch: 1.28, volume: 0.24 });
    fx.sound('sparkle', { at: travel * 2.1, pitch: 1.6, volume: 0.43 });
  },
});
