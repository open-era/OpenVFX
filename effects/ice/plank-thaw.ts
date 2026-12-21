import { defineEffect, ease } from '../../core/index.ts';
import { plankSnow, thawBoards } from '../../shapes/plank-thaw.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

export default defineEffect({
  id: 'ice.plank-thaw',
  title: 'Melting snow patches on wood',
  category: 'ice',
  use: 'Centre on a deck or wooden walkway as the snow thaws, with objects off if the game already draws the planks.',
  find: {
    en: ['melting snow patches on wood', 'snow melting on wooden planks', 'patchy snow on a deck', 'spring thaw on a boardwalk', 'slush soaking into timber'],
    zh: ['木板上的积雪融化', '木地板上斑驳的积雪', '栈道上的融雪', '木露台春雪消融'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.8,
  extent: 2.15, extentMax: 2.85,
  kind: 'creep', objects: ['planks'],
  params: {
    radius: { default: 2.15, min: 1.35, max: 2.85, about: 'Half width of the snow-covered deck.' },
    depth: { default: 0.76, min: 0.52, max: 0.96, about: 'Depth of the deck relative to its width.' },
    boards: { default: 4, min: 3, max: 6, about: 'Number of planks across the thawing area.' },
    grain: { default: 5, min: 2, max: 8, about: 'Density of the growth lines around each knot.' },
    coverage: { default: 1, min: 0.68, max: 1.19, about: 'Initial size of each island of snow.' },
    roughness: { default: 1, min: 0.44, max: 1.42, about: 'Depth of the notches left by uneven melting.' },
    meltTime: { default: 1.85, min: 1.12, max: 2.24, about: 'Seconds for the deepest patch to turn to water.' },
    spread: { default: 0.075, min: 0.025, max: 0.14, about: 'How far the wet edges seep beyond the snow.' },
  },
  variants: {
    cedar: {
      about: 'Deep, slow-melting snow on three wide boards of warm cedar.',
      parts: { planks: { colors: { secondary: '#9e4825', accent: '#efab5d', primary: '#ffd996' } } },
      colors: ['#70bde9', '#245078', '#bee5fa', '#ffffff'],
      params: { boards: 3, grain: 4, coverage: 1.18, meltTime: 2.23 },
    },
    lastFlurries: {
      about: 'Small ragged patches disappear quickly from a narrow row of slats.',
      params: { coverage: 0.7, roughness: 1.35, spread: 0.045, depth: 0.56, boards: 6, meltTime: 1.15 },
    },
    soaked: {
      about: 'Broad pools of blue meltwater linger on heavily grained dark timber.',
      colors: ['#48bce0', '#203550', '#92867b', '#eefcff'],
      params: { depth: 0.94, grain: 7.8, spread: 0.14, meltTime: 1.35, roughness: 0.6 },
    },
  },
  build(fx) {
    const { radius, depth, boards, grain, coverage, roughness, meltTime, spread } = fx.p as Record<
      'radius' | 'depth' | 'boards' | 'grain' | 'coverage' | 'roughness' | 'meltTime' | 'spread', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0.35, 8.2);
    const area = [r, r * depth] as const;
    const width = (u: number) => r * smooth((1 - u) / 0.17);
    const drainAt = meltTime * 0.71;
    const dryTime = 2.34;
    const thaw = (u: number) => u * (0.28 + 0.83 * u * u);
    // The last pocket of water cannot drain faster than its snowcap melts.
    const drain = (u: number) => Math.min(
      0.74 * smooth((u * dryTime - drainAt) / (dryTime - drainAt)),
      0.47 * thaw(u * dryTime / meltTime) + spread * 0.5,
    );
    fx.shape(thawBoards, {
      name: 'planks', space: 'ground', dur: 2.68, size: [width, u => width(u) * depth],
      color: fx.recoloured('planks') ? 'secondary' : 'gold', color2: fx.recoloured('planks') ? 'accent' : 'secondary', color3: 'primary', glow: 0,
      p: { seed, boards: Math.round(boards), grain },
    });
    fx.shape(plankSnow, {
      name: 'pools', space: 'ground', dur: dryTime, size: area,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { seed, coverage, roughness, water: 1,
        spread: u => spread * smooth(u * dryTime / (meltTime * 0.47)),
        dry: drain },
    });
    fx.shape(plankSnow, {
      name: 'snow', space: 'ground', dur: meltTime, size: area, material: 'ice',
      color: 'core', color2: 'accent', color3: 'primary', glow: 0,
      p: { seed, coverage, roughness, melt: thaw },
    });
    fx.sound('hit', { at: meltTime * 0.51, pitch: 1.8, volume: 0.065 });
  },
});
