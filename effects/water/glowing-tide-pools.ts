import { defineEffect } from '../../core/index.ts';
import { ebbWater, tidalBasin } from '../../shapes/glowing-tide-pools.ts';

// Centres and basin radii as fractions of the flooded beach. Frontmost pools drain first.
const hollows: [number, number, number][] = [
  [-0.19, -0.35, 0.32], [0.37, -0.08, 0.34], [-0.39, 0.18, 0.29],
  [0.07, 0.42, 0.25], [0.23, -0.46, 0.15], [-0.63, -0.12, 0.16], [0.57, 0.29, 0.16],
];

function smooth(x: number) {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'water.glowing-tide-pools', title: 'Glowing tide pools', category: 'water',
  use: 'Play on a stretch of shore as the sea draws back to reveal luminous water trapped in hollows.',
  find: {
    en: ['receding sea exposes glowing pools', 'ebb tide', 'bioluminescent tide pools', 'surf retreats leaving luminous rock pools', 'low tide reveal'],
    zh: ['海水退去露出发光水洼', '退潮', '荧光潮池', '海浪退去', '发光潮间带'],
  },
  events: ['water.splash'], kind: 'liquid', objects: [], elemental: true,
  timing: 'once', duration: 3.2, extent: 3, extentMax: 3.6,
  params: {
    reach: { default: 2.85, min: 2, max: 3.5, about: 'Half-width of the stretch of shore in units.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of hollows that retain water as the tide goes out.' },
    basin: { default: 1, min: 0.72, max: 1.16, about: 'Size of each pool relative to its hollow.' },
    retreat: { default: 2.15, min: 1.5, max: 2.5, about: 'Seconds for the foam line to clear the beach.' },
    chop: { default: 0.088, min: 0.035, max: 0.14, about: 'Depth of the scallops along the receding wave.' },
    foam: { default: 0.085, min: 0.04, max: 0.15, about: 'Width of the frothy edge in shore radii.' },
    shelf: { default: 0.2, min: 0.1, max: 0.36, about: 'Width of the luminous shallows around each pool.' },
  },
  variants: {
    lagoon: { about: 'A lazy blue tide leaves three large pools in the shallows.', colors: ['#18e6da', '#105baf', '#57fffa', '#edffff'], params: { count: 3, basin: 1.16, retreat: 2.5, chop: 0.04 } },
    starShore: { about: 'A quick withdrawal reveals a scatter of small violet pools.', colors: ['#9978ff', '#392392', '#ee87ff', '#fff3fd'], params: { count: 7, basin: 0.76, retreat: 1.5, shelf: 0.31 } },
    breakers: { about: 'A wide ragged foam line rolls off a rough coast.', params: { chop: 0.14, foam: 0.15, reach: 3.45, count: 6 }, speed: 1.25 },
  },
  build(fx) {
    const { reach, count, basin, retreat, chop, foam, shelf } = fx.p as Record<'reach' | 'count' | 'basin' | 'retreat' | 'chop' | 'foam' | 'shelf', number>;
    const R = reach * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.next() * 6.28;
    const depth = 0.84 * R;
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const [x, y, r] = hollows[i]!;
      const seed = fx.rand.next() * 6.28;
      const radius = R * r * basin * (0.94 + 0.11 * fx.rand.next());
      const at = Math.max(0, retreat * (0.28 + y * 0.43) - 0.19);
      const dur = fx.duration - at - 0.1 - (0.34 - r) * 1.45 - fx.rand.next() * 0.09;
      const pos: [number, number] = [(x + 0.02 * Math.sin(seed)) * R, y * depth];
      // Reserve space beyond the irregular shelf for its halo, even as the basin shrinks.
      const level = (u: number) => smooth(u * dur / 0.28) * smooth((1 - u) * dur / 0.68);
      const size = (u: number) => radius * (level(u) + 0.3);
      const p = { phase: seed, shelf, level, drift: (u: number) => u * dur * (calm ? 0.45 : 3.4) };
      const shape = {
        space: 'ground' as const, pos, at, dur, rot: 0.18 * Math.sin(seed),
        size: [size, (u: number) => 0.68 * size(u)] as const,
      };
      fx.shape(tidalBasin, { ...shape, name: 'pools', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.48, p });
      fx.shape(tidalBasin, { ...shape, name: 'ripples', color: 'core', color2: 'accent', glow: 0.78, p: { ...p, reflection: 1 } });
    }
    // Occlusion, not a second animation clock, reveals the pools from the near side.
    const water = {
      space: 'ground' as const, dur: retreat, size: [R, depth] as const,
      p: { phase, chop: calm ? chop * 0.36 : chop, foam,
        front: (u: number) => (calm ? -0.3 : -0.48) + (calm ? 1.34 : 1.62) * smooth(u),
        drift: (u: number) => u * (calm ? 0.38 : 3.9) },
    };
    fx.shape(ebbWater, { ...water, name: 'sea', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06 });
    fx.shape(ebbWater, { ...water, name: 'foam', color: 'core', color2: 'accent', glow: 0.33, p: { ...water.p, crest: 1 } });
    fx.sound('rain', { volume: 0.32, pitch: 0.72 });
    fx.sound('pop', { at: retreat * 0.47, volume: 0.16, pitch: 1.3 });
  },
});
