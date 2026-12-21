import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { woolLocks } from '../../shapes/aura-breathing-wool.ts';

type Params = 'radius' | 'locks' | 'loft' | 'breath' | 'inhale' | 'curl' | 'fuzz' | 'strand';
const period = 4;

function fleece(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { radius, locks, loft, breath, inhale, curl, fuzz, strand } = fx.p as Record<Params, number>;
    const strength = Math.sqrt(fx.intensity);
    const amplitude = breath * (calm ? 0.12 : 1);
    const seed = fx.rand.next() * TAU;
    // A shorter inhale and a long settling exhale. The loose tips follow the band a little late.
    const air = (u: number) => 0.5 - 0.5 * Math.cos(TAU * u + inhale * (1 - Math.cos(TAU * u)));
    const size = (u: number) => radius * strength * (1 + amplitude * (air(u) - 0.5)) / 0.62;
    const common = {
      count: Math.round(locks), depth: loft, twist: curl, fuzz, seed, strokeSize: strand,
      swell: (u: number) => amplitude * 5 * air(u - 0.045),
    };
    const close = { size: keys([0, 1], [0.14, 0.96], [0.38, 0.68], [0.68, 0]) };
    // The fleece halo is a ring lying on the receiving floor around the resting character's feet, so the whole
    // breathing ring lives in the ground plane in 3D and its 2D projection stays the same circle around the origin.
    const band = { size, dur: period, close, pos: [0, 0] as const, space: 'ground' as const };
    fx.shape(woolLocks, {
      ...band, name: 'undercoat', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { ...common, row: 0 }, glow: 0.08,
    });
    fx.shape(woolLocks, {
      ...band, name: 'fleece', color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...common, row: 1 }, glow: 0.12,
    });
    fx.shape(woolLocks, {
      ...band, name: 'curls', color: 'accent', color2: 'core',
      p: { ...common, row: 2 }, glow: 0.22,
    });
    fx.sound('whoosh', { loop: true, volume: 0.065, pitch: 0.54 });
  };
}

export default defineEffect({
  id: 'aura.breathing-wool',
  title: 'Soft breathing wool aura',
  category: 'aura',
  use: 'Place at a resting character’s feet to surround them with a halo of curly fleece that swells and settles with each breath.',
  find: {
    en: ['soft breathing wool aura', 'fluffy fleece halo', 'curling wool buff', 'cozy sheep aura', 'sleepy breathing ring'],
    zh: ['柔软呼吸羊毛光环', '蓬松羊毛光晕', '绵羊毛卷', '随呼吸起伏的光圈', '温暖守护光环'],
  },
  events: ['buff.defense', 'buff.regen'],
  timing: 'sustained', duration: period, release: 0.84,
  extent: 1.95, extentMax: 2.68, center: [0, 0],
  kind: 'deform', objects: [], elemental: true,
  params: {
    radius: { default: 1.08, min: 0.72, max: 1.42, about: 'Radius in units along the middle of the outer fleece.' },
    locks: { default: 14, min: 10, max: 26, about: 'Number of curled locks around each row of wool.' },
    loft: { default: 0.135, min: 0.09, max: 0.17, about: 'Thickness of the fluffy pile relative to the halo.' },
    breath: { default: 0.2, min: 0.06, max: 0.3, about: 'Fraction of the radius added between exhale and inhale.' },
    inhale: { default: 0.35, min: -0.45, max: 0.65, about: 'Bias the cycle toward a shorter inhale or a slower one at negative values.' },
    curl: { default: 1.22, min: 0.65, max: 1.8, about: 'How tightly the strands spiral inside each tuft.' },
    fuzz: { default: 0.022, min: 0.005, max: 0.04, about: 'Roughness of stray fibers at the edge of each lock.' },
    strand: { default: 0.38, min: 0.1, max: 0.64, about: 'Thickness of the curled yarn highlights.' },
  },
  variants: {
    lamb: { about: 'Ivory lambswool with large loose curls for a sleepy companion.', colors: ['#ffdfac', '#b06d59', '#fff1d6'], speed: 0.75, params: { locks: 12, loft: 0.16, curl: 0.92, strand: 0.34 } },
    cashmere: { about: 'A fine lilac halo barely stirs around a meditating character.', colors: ['#c89bdc', '#725184', '#ffcfef'], params: { locks: 25, loft: 0.09, breath: 0.08, fuzz: 0.012, radius: 0.87 } },
    stormFleece: { about: 'Deep blue fleece heaves in quick breaths under a storm ward.', colors: ['#527298', '#25316a', '#65ecdf'], speed: 1.35, params: { breath: 0.3, radius: 1.3, fuzz: 0.036, curl: 1.6, inhale: 0.6 } },
  },
  build: fleece(false),
  reduced: fleece(true),
});
