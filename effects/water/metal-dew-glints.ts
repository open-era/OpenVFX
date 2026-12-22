import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { buildSteelPlateSolid, dewLens, dewStar, dewSteel } from '../../shapes/metal-dew-glints.ts';

type Param = 'span' | 'count' | 'radius' | 'roundness' | 'reach' | 'linger' | 'tilt' | 'grain';

// Large drops first, then fine satellites in the gaps. Coordinates are fractions of the plate half-width.
const sites = [
  [-0.17, 0.06, 1], [0.42, -0.23, 0.86], [0.58, 0.28, 0.67], [-0.62, -0.29, 0.7],
  [-0.54, 0.34, 0.59], [0.16, 0.34, 0.48], [-0.05, -0.41, 0.55], [0.75, -0.06, 0.36],
  [-0.76, 0.08, 0.41], [0.2, 0.01, 0.38], [-0.3, -0.26, 0.32], [-0.23, 0.45, 0.31],
  [0.64, -0.4, 0.24], [0.36, 0.21, 0.25], [-0.48, -0.01, 0.27], [0.15, -0.29, 0.22],
  [0.03, 0.21, 0.21], [-0.45, -0.41, 0.21], [0.35, 0.45, 0.23], [0.59, 0.018, 0.2],
  [0.13, -0.47, 0.19], [-0.61, 0.14, 0.19], [-0.38, 0.2, 0.2], [0.36, -0.47, 0.18],
] as const;

function dew(fx: Fx<Param>, calm: boolean) {
  const { span, count, radius, roundness, reach, linger, tilt, grain } = fx.p;
  const width = span * Math.sqrt(fx.intensity);
  const turn = Math.PI * 2;
  const drift = (u: number) => (calm ? 0.012 : 0.072) * Math.sin(turn * u);
  const steelClose = { size: keys([0, 1], [0.36, 1], [0.86, 0]) };
  const steelMeshClose = { size: keys([0, 1], [0.36, 0.85], [0.68, 0]) };
  fx.mesh({
    name: 'steel', size: width, dur: fx.duration, pos: [0, 0.12 * width, 0], rot: 0, variation: 0,
    geometry: buildSteelPlateSolid(), close: steelMeshClose,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.05, fallback: 'none',
  });
  fx.shape(dewSteel, {
    name: 'steel', size: width, dur: fx.duration, facing: 'upright', pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { tilt, grain, drift, enamel: fx.recoloured('steel') ? 1 : 0 }, glow: 0, close: steelClose,
  });
  const total = Math.max(3, Math.min(sites.length, Math.round(count * Math.sqrt(fx.intensity))));
  // Four positions and radii share one lens pass and one highlight pass.
  for (let i = 0; i < total; i += 4) {
    const group: Record<string, number> = { squash: roundness, calm: calm ? 1 : 0, linger };
    const taper = keys([0, 1], [i === 0 ? 0.4 : 0.3, 0]);
    const close = { size: keys([0, 1], [0.4, 1], [0.68, 0]), p: { r0: taper, r1: taper, r2: taper, r3: taper } };
    for (let j = 0; j < 4; ++j) {
      const [x, y, scale] = sites[i + j]!;
      group[`x${j}`] = x + fx.rand.range(-0.027, 0.027);
      group[`y${j}`] = y + fx.rand.range(-0.025, 0.025);
      group[`r${j}`] = i + j < total ? scale * radius * fx.rand.range(0.94, 1.04) : 0;
    }
    const lift = (i / 4) * 0.008;
    fx.shape(dewLens, {
      name: 'droplets', size: width, dur: fx.duration, facing: 'upright', pos: [0, 0, 0.045 + lift],
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { ...group, reach }, glow: 0, close,
    });
    fx.shape(dewStar, {
      name: 'glints', size: width, dur: fx.duration, facing: 'upright', pos: [0, 0, 0.095 + lift],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.32,
      p: { ...group, reach }, close,
    });
  }
  fx.sound('sparkle', { volume: 0.19 });
}

export default defineEffect({
  id: 'water.metal-dew-glints',
  title: 'Glinting droplets on metal',
  category: 'water',
  use: 'Centre on a chilled metal surface for beads of condensation that catch the light one at a time.',
  find: {
    en: ['cool glinting droplets on metal', 'condensation on brushed steel', 'cold chrome water beads', 'twinkling dew drops', 'wet metal panel'],
    zh: ['金属表面闪烁的水珠', '冷凝水滴', '拉丝钢板露珠', '冷光水珠闪耀'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.52,
  extent: 2.1, extentMax: 2.85,
  kind: 'glints', objects: ['steel'],
  params: {
    span: { default: 2, min: 1.3, max: 2.7, about: 'Half-width of the field of condensation in units.' },
    count: { default: 16, min: 6, max: 24, about: 'Number of droplets including the small satellite beads.' },
    radius: { default: 0.21, min: 0.135, max: 0.246, about: 'Size of each water lens relative to the panel.' },
    roundness: { default: 0.91, min: 0.63, max: 1, about: 'Height of the drops relative to their width.' },
    reach: { default: 0.69, min: 0.34, max: 0.78, about: 'Length of the four glint rays on each droplet.' },
    linger: { default: 0.1, min: 0.045, max: 0.25, about: 'Share of a cycle spent near peak brilliance.' },
    tilt: { default: 0.47, min: -0.85, max: 0.94, about: 'Slant of the reflected bands in the steel.' },
    grain: { default: 1, min: 0.15, max: 2, about: 'Contrast of fine horizontal brushing on the metal.' },
  },
  variants: {
    chilled: {
      about: 'Fine blue condensation gathers densely on a chilled drinks cooler.',
      colors: ['#77dafa', '#274977', '#c1faff'], params: { count: 24, radius: 0.15, roundness: 1, tilt: -0.58 },
    },
    rain: {
      about: 'Large isolated raindrops sparkle slowly across a dark polished surface.',
      colors: ['#95bbff', '#1c2c51', '#9bffeb'], speed: 0.65, params: { count: 7, radius: 0.245, linger: 0.21, grain: 0.2 },
    },
    brass: {
      about: 'Low amber beads catch sharp glints on a heavily brushed brass fitting.',
      colors: ['#fdac51', '#753124', '#fff5a0'], params: { roundness: 0.67, reach: 0.77, grain: 1.87, tilt: 0.1 },
    },
    rainbow: {
      about: 'Prismatic dew beads flash cyan, magenta and gold glints across dark iridescent steel.',
      colors: [
        { at: 0, color: '#ffd86b' }, { at: 0.25, color: '#ff5fc8' },
        { at: 0.5, color: '#55e0ff' }, { at: 1, color: '#2a1b5e' },
      ],
      speed: 0.9,
      params: { reach: 0.78, linger: 0.24, radius: 0.22, count: 18 },
      parts: {
        steel: { colors: ['#4b4fe0', '#101a38', '#36d6c4'] },
        droplets: {
          colors: [
            { at: 0, color: '#ff9a55' }, { at: 0.25, color: '#ff5fb5' },
            { at: 0.5, color: '#24a08c' }, { at: 1, color: '#3a1f8a' },
          ],
        },
        glints: {
          colors: [
            { at: 0, color: '#ff4fb0' }, { at: 0.25, color: '#ffc94a' },
            { at: 0.5, color: '#1c35e6' }, { at: 1, color: '#7a3cff' },
          ],
          glow: 1.6, size: 1.2,
        },
      },
    },
  },
  build: fx => dew(fx, false),
  reduced: fx => dew(fx, true),
});
