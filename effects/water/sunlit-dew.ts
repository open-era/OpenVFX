import { defineEffect } from '../../core/index.ts';
import { dewBead, dewLeaf, dewStar } from '../../shapes/sunlit-dew.ts';

// Positions along the blade, signed distances from its midrib and relative bead sizes.
const drops: [number, number, number][] = [
  [-0.13, 0.24, 1], [0.41, -0.32, 0.72], [-0.57, -0.2, 0.61],
  [0.19, 0.54, 0.45], [-0.31, -0.59, 0.42], [0.71, 0.15, 0.4],
  [0.09, -0.37, 0.33], [-0.76, 0.1, 0.3], [-0.39, 0.56, 0.32],
  [0.51, 0.53, 0.29], [0.28, 0.04, 0.27], [-0.04, -0.72, 0.25],
];

export default defineEffect({
  id: 'water.sunlit-dew',
  title: 'Sparkling dewdrops in warm light',
  category: 'water',
  use: 'Place at the centre of a wet leaf to catch the morning sun in beads of dew, or hide the leaf over your own foliage.',
  find: {
    en: ['sparkling dewdrops in warm light', 'morning dew on a leaf', 'golden sunlight glinting on water droplets', 'sunlit beads of moisture'],
    zh: ['暖阳下闪闪发光的露珠', '叶片上的晨露', '水珠反射金色阳光', '晶莹的露水'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.56,
  extent: 1.8, extentMax: 2.45,
  kind: 'glints', objects: ['leaf'],
  params: {
    count: { default: 9, min: 4, max: 12, about: 'How many beads collect on the blade.' },
    length: { default: 1.65, min: 1.32, max: 2.28, about: 'Half the span of the leaf and its dew.' },
    breadth: { default: 0.39, min: 0.32, max: 0.55, about: 'Width of the leaf and spacing between the rows of drops.' },
    slope: { default: 0.29, min: -0.38, max: 0.5, about: 'Rise of the leaf from stem to tip.' },
    radius: { default: 0.185, min: 0.13, max: 0.21, about: 'Radius of the largest bead relative to the blade.' },
    rays: { default: 1.55, min: 0.85, max: 2.2, about: 'Length of the light rays relative to each drop.' },
    linger: { default: 0.17, min: 0.1, max: 0.29, about: 'Fraction of a cycle that each passing glint stays bright.' },
  },
  variants: {
    mist: { about: 'Many fine droplets reflect the sky on a wide, nearly level leaf.', colors: ['#74e2ee', '#144961', '#cffdfa'], params: { count: 12, radius: 0.13, breadth: 0.51, slope: 0.02 }, speed: 0.7 },
    macro: { about: 'A close view of four heavy beads with long golden flares.', params: { count: 4, radius: 0.21, rays: 2.13, linger: 0.23 }, scale: 1.35 },
    roseDawn: { about: 'Pink dawn glances down a narrow leaf leaning the other way.', colors: ['#ffad70', '#632b65', '#fff2b8'], params: { slope: -0.36, breadth: 0.33, count: 7 }, speed: 1.25 },
    sunsetStone: {
      about: 'Deep amber sunset light glints on heavy dew beads across a broad, dark stone slab.',
      colors: ['#6b5e58', '#1f1817', '#a8734c'],
      params: { count: 7, length: 1.66, breadth: 0.55, slope: 0.04, radius: 0.205, rays: 1.92, linger: 0.26 },
      parts: {
        dew: { colors: ['#ffc07a', '#ff6a2e', '#fff0cc'] },
        sparkles: { colors: ['#ffd98c', '#fff7e0'] },
      },
      speed: 0.8,
      glow: 1.15,
    },
    candyBerries: {
      about: 'Plump glossy candy berries in bright berry pink sparkle with dew in sweet morning light.',
      params: { count: 12, length: 1.32, breadth: 0.55, slope: 0, radius: 0.21, rays: 2.2, linger: 0.26 },
      parts: {
        leaf: { off: true },
        dew: { size: 1.45, rotation: 0.22, colors: ['#ff4f86', '#8c0f3f', '#fff4fa'] },
        sparkles: { size: 1.4, glow: 1.4, rotation: 0.22, colors: ['#fff7fb', '#ffd9e8'] },
      },
      speed: 0.85,
      glow: 1.15,
    },
    ironRail: {
      about: 'Sunlit dew beads gather in overlapping warm glints along a long level dawn iron rail.',
      colors: ['#47535f', '#131a22', '#e6edf2'],
      stretch: [1.1, 0.33],
      params: { count: 12, length: 2.28, breadth: 0.32, slope: 0, radius: 0.16, rays: 2, linger: 0.28 },
      parts: {
        dew: { colors: ['#ffdf9a', '#b85f20', '#fff7df'], size: 1.15 },
        sparkles: { colors: ['#ffe6a8', '#fffbe8'] },
      },
      speed: 0.55,
      glow: 1.15,
    },
    spinningFringe: {
      about: 'A spinning fringe of glass beads flashes bead by bead like the hem of a dancer\'s skirt.',
      stretch: [1, 0.4],
      params: { count: 12, length: 1.75, breadth: 0.5, slope: 0, radius: 0.19, rays: 1.7, linger: 0.1 },
      parts: {
        leaf: { off: true },
        dew: { size: 1.2, colors: ['#9fe8ff', '#2a6a8a', '#ffffff'] },
        sparkles: { size: 1.35, glow: 1.3, colors: ['#d9f6ff', '#ffffff'] },
      },
      spin: 2.0943951023931953,
      speed: 0.8,
      glow: 1.15,
    },
  },
  build(fx) {
    const { count, length, breadth, slope, radius, rays, linger } = fx.p as Record<'count' | 'length' | 'breadth' | 'slope' | 'radius' | 'rays' | 'linger', number>;
    const n = Math.min(drops.length, Math.max(3, Math.round(count * fx.intensity)));
    const tau = 2 * Math.PI;
    const phase = fx.rand.range(0, 1);
    const close = { size: (u: number) => Math.max(0, 1 - (u / 0.36) ** 2) ** 2 };
    fx.shape(dewLeaf, {
      name: 'leaf', size: length, color: fx.recoloured('leaf') ? 'primary' : 'good', color2: 'secondary', color3: fx.recoloured('leaf') ? 'accent' : 'gold',
      close: { size: u => Math.max(0, 1 - (Math.max(0, u - 0.29) / 0.6) ** 2) ** 2 },
      p: { breadth, slope, sun: u => 1.3 * Math.sin(tau * (u + phase)) },
    });
    for (let i = 0; i < n; i++) {
      const [s, v, weight] = drops[i]!;
      const x = s + 0.05 * (fx.rand.range(0, 1) - 0.5);
      const y = slope*x + 0.08 - 0.14*x*x + (v + 0.1 * (fx.rand.range(0, 1) - 0.5)) * breadth * (1 - (x / 0.94) ** 2);
      const r = radius * length * weight * (0.93 + 0.14 * fx.rand.range(0, 1));
      // The returning beam crosses each bead at pi minus the outbound angle.
      const crossing = Math.asin((x + 0.37*(y - slope*x)) / 1.3) / tau;
      const offset = phase - (i % 2 === 0 ? crossing : 0.5 - crossing);
      const glint = (u: number) => Math.pow(0.5 + 0.5 * Math.cos(tau * (u + offset)), 0.28 / (linger * linger));
      const px = length*x;
      const py = length*y;
      fx.shape(dewBead, {
        name: 'dew', pos: [px, py], size: r, color: 'gold', color2: 'accent', color3: 'core', close,
        p: { tilt: 0.12 * slope + 0.12 * (fx.rand.range(0, 1) - 0.5), gleam: glint },
      });
      // Smaller beads catch the beam in their lens without casting long rays.
      if (i < 3) fx.shape(dewStar, {
        name: 'sparkles', pos: [px - 0.23*r, py + 0.33*r], rot: u => 0.16 + 0.28 * Math.sin(tau * (u + offset)),
        size: u => r * rays * (0.17 + 0.83 * glint(u)), color: 'gold', color2: 'core', glow: 0.72,
        close: { size: u => Math.max(0, 1 - 3*u) ** 2 },
      });
    }
    fx.sound('hit', { volume: 0.04, pitch: 1.8 });
  },
});
