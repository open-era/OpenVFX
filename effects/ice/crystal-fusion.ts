import { defineEffect, fall } from '../../core/index.ts';
import { frostSeal, frostSpines, heartCrystal } from '../../shapes/crystal-fusion.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ice.crystal-fusion',
  title: 'Ice crystals fusing together',
  category: 'ice',
  use: 'Place at the centre of a frost strike as separate ice prisms lock into a single branching snow crystal.',
  find: {
    en: ['ice crystals fusing together', 'ice shards merging', 'snowflake assembly', 'frost prisms joining', 'crystal fusion'],
    zh: ['冰晶融合', '冰晶聚合', '冰片合并', '雪花凝结', '冰晶拼合'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.5,
  elemental: true,
  extent: 2.75,
  extentMax: 3.6,
  kind: 'growth',
  objects: [],
  params: {
    radius: { default: 2, min: 1.45, max: 2.55, about: 'Reach of the gathering ice crystals.' },
    width: { default: 0.09, min: 0.065, max: 0.125, about: 'Half width of the six faceted spines relative to the reach.' },
    join: { default: 0.61, min: 0.42, max: 0.77, about: 'Seconds until the inner points weld together.' },
    branches: { default: 0.88, min: 0.55, max: 1.12, about: 'Length of the paired branches that sprout from each seam.' },
    heart: { default: 0.24, min: 0.16, max: 0.34, about: 'Size of the cut hexagon sealing the joint.' },
    count: { default: 18, min: 6, max: 38, about: 'Number of flecks of rime released on contact.' },
    scatter: { default: 1, min: 0.55, max: 1.3, about: 'How far the loose frost sprays past the joint.' },
  },
  variants: {
    needle: { about: 'Slender blue needles snap together for a quick ice strike.', speed: 1.35,
      colors: ['#52dfff', '#2350ac', '#e2fffc'], params: { width: 0.065, join: 0.43, branches: 0.57, heart: 0.17 } },
    glacier: { about: 'Broad slow slabs weld around a large frozen heart for a heavy hit.', speed: 0.78,
      params: { radius: 2.45, width: 0.125, heart: 0.33, join: 0.76, count: 32 } },
    roseFrost: { about: 'A compact rose snowflake grows long forks with a dusting of frost.',
      colors: ['#ff87bb', '#8c397d', '#fff2da'], params: { radius: 1.52, branches: 1.1, count: 8, scatter: 0.6 } },
  },
  build(fx) {
    const { radius, width, join, branches, heart, count, scatter } = fx.p as Record<
      'radius' | 'width' | 'join' | 'branches' | 'heart' | 'count' | 'scatter', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const dur = 1.43;
    const settle = (t: number) => 1 - smooth((t - 1.02) / 0.34);
    const travel = (t: number) => smooth((t - 0.07) / (join - 0.07));
    const grow = (t: number) => smooth((t - join) / 0.23);
    const rotation = Math.PI / 6;
    fx.shape(frostSpines, {
      name: 'prisms', dur, rot: rotation, space: 'ground',
      pos: u => [0, 0, 0.06 + 0.34 * (1 - travel(u * dur))],
      size: u => r * settle(u * dur),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
      p: {
        gap: u => 0.68 - 0.36 * travel(u * dur) + 0.055 * grow(u * dur),
        length: u => 0.21 + 0.12 * travel(u * dur) + 0.055 * grow(u * dur),
        breadth: u => width * (0.8 + 0.2 * travel(u * dur)),
        branching: u => branches * grow(u * dur),
        shine: u => 1.5 - 3 * travel(u * dur) + 3.1 * smooth((u * dur - join) / 0.46),
      },
    });
    const jointAt = join - 0.08;
    const jointDur = dur - jointAt;
    const jointSize = (u: number) => {
      const t = u * jointDur;
      return r * heart * smooth(t / 0.18) * settle(t + jointAt);
    };
    fx.mesh({
      name: 'joint', at: jointAt, dur: jointDur, rot: rotation, variation: 0,
      size: u => jointSize(u) * 0.9,
      geometry: heartCrystal,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.12, fallback: 'none',
    });
    fx.shape(frostSeal, {
      name: 'joint', at: jointAt, dur: jointDur, rot: rotation, space: 'ground',
      pos: u => [0, 0, 0.08 + 0.1 * smooth((u * jointDur) / 0.18)],
      size: jointSize,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { cut: u => 0.43 + 0.19 * smooth(u * 3) },
    });
    fx.sprites({
      name: 'rime', at: join, sprite: 'shard', space: 'ground', count: Math.round(count * fx.intensity),
      from: { shape: 'ring', r: r * heart * 0.92 }, life: [0.28, 0.5], emit: 0.045,
      speed: [r * scatter * 1.7, r * scatter * 3.1], drag: 3.6, gravity: r * 1.35,
      size: [r * 0.022, r * 0.044], aspect: [1.2, 2.2], sizeOver: fall(0.28),
      depthOffset: p => 0.08 + (0.45 + 0.85 * p.r[3]) * 4 * p.u * (1 - p.u),
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
    fx.signal('fused', join);
    fx.feel({ at: join, shake: 0.06 });
    fx.sound('hit', { at: join });
  },
});
