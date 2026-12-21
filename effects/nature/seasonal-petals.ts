import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { seasonalWhorl } from '../../shapes/seasonal-whorl.ts';

function opening(u: number, bloom: number): number {
  return ease.outCubic(clamp01(u / bloom)) * ease.smooth(clamp01((0.985 - u) / 0.23));
}

export default defineEffect({
  id: 'nature.seasonal-petals',
  title: 'Seasonal petals',
  category: 'nature',
  use: 'Place at the heart of a garden or over a regenerating character as a blossom changes through the seasons and sheds its petals.',
  find: {
    en: ['seasonal color changing petals', 'four seasons flower', 'blossom shifting hues', 'petals changing colour', 'season change bloom'],
    zh: ['四季变色花瓣', '季节交替', '花瓣渐变', '花开花落'],
  },
  events: ['pickup.health'],
  kind: 'growth', objects: [], elemental: true,
  timing: 'once', duration: 3.6, extent: 2.25, extentMax: 3.25,
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.2, about: 'Reach of the open flower in units.' },
    petals: { default: 6, min: 4, max: 9, about: 'Number of petals in each whorl.' },
    breadth: { default: 0.89, min: 0.62, max: 1.06, about: 'Width of the lobes relative to their spacing.' },
    bloom: { default: 0.26, min: 0.14, max: 0.46, about: 'Fraction of the year it takes the flower to open.' },
    wave: { default: 0.21, min: 0.08, max: 0.36, about: 'Seasonal delay from a petal base to its tip in cycles.' },
    curl: { default: 0.24, min: 0.06, max: 0.52, about: 'Bend of the petal tips in radians.' },
    heart: { default: 0.16, min: 0.09, max: 0.25, about: 'Pollen center as a share of flower radius.' },
    shed: { default: 14, min: 6, max: 26, about: 'Number of loose petals drifting away late in the year.' },
    drift: { default: 0.84, min: 0.4, max: 1.2, about: 'Outward drift of detached petals in flower radii per second.' },
  },
  variants: {
    fourSeasons: {
      about: 'A broad orchard bloom turns from spring pink through leaf green to harvest gold with a frosty center.',
      colors: ['#fc91bf', '#6dc984', '#ff9b3c', '#d8f5ff'], params: { petals: 5, breadth: 1.02, wave: 0.28 },
    },
    firstFrost: {
      about: 'A slow pale blue flower with slender lobes drops just a few petals at the first frost.',
      colors: ['#99cfff', '#6177cc', '#c7fff8', '#f1fcff'], speed: 0.78, params: { petals: 8, breadth: 0.66, curl: 0.08, shed: 6 },
    },
    harvest: {
      about: 'A curling copper and crimson bloom scatters a dense flurry for the autumn harvest.',
      colors: ['#ffbc43', '#bc3743', '#fc7739', '#fff3b2'], params: { curl: 0.5, shed: 25, drift: 1.12, heart: 0.23 },
    },
  },
  build(fx) {
    const { radius, petals, breadth, bloom, wave, curl, heart, shed, drift } = fx.p as Record<
      'radius' | 'petals' | 'breadth' | 'bloom' | 'wave' | 'curl' | 'heart' | 'shed' | 'drift', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const angle = fx.rand.angle();
    const n = Math.round(petals);
    const motion = fx.reduced ? 0.18 : 1;
    const full = (u: number) => r * opening(u, bloom);
    const season = (u: number) => 0.04 + 1.12 * u;
    fx.shape(seasonalWhorl, {
      name: 'petals', size: u => 1.25 * full(u), rot: u => angle + motion * 0.22 * Math.sin(4.8 * u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { count: n, breadth, season, delay: wave, curl: u => curl * (1 - motion * 0.5 * Math.sin(5 * u)) },
    });
    fx.shape(seasonalWhorl, {
      name: 'innerPetals', at: 0.12, dur: 3.33, size: u => full(u) * 0.775,
      rot: u => angle + Math.PI / n - motion * 0.12 * Math.sin(5 * u),
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.06,
      p: { count: n, breadth: breadth * 0.96, season: u => season(u) + 0.055, delay: wave * 0.62, curl: -0.6 * curl },
    });
    fx.shape(disc, {
      name: 'pollen', at: 0.2, dur: 3.12, size: u => full(u) * heart * 1.5,
      color: 'accent', color2: 'core', glow: 0.22, p: { radius: 0.63, hole: -0.1, bloom: 0.45 },
    });
    fx.sprites({
      name: 'loosePetals', sprite: 'petal', at: 1.82, emit: 0.82, count: shed * fx.intensity,
      from: { shape: 'ring', r: r * 0.87 }, speed: [0.64 * drift * r * motion, drift * r * motion],
      drag: 2, gravity: 1.3 * motion, rot: [-3.14, 3.14], spin: [-4 * motion, 4 * motion],
      size: [0.068 * r, 0.11 * r], aspect: [0.86, 1.2], sizeOver: fade(0.18, 0.43),
      life: [0.56, 0.9], color: ['secondary', 'accent', 'primary', 'core'], glow: 0.12,
    });
    fx.sound('shimmer', { at: 0.16, volume: 0.32 });
  },
});
