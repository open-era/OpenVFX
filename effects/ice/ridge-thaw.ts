import { defineEffect, keys } from '../../core/index.ts';
import { ridgeThaw } from '../../shapes/ridge-thaw.ts';

type Control = 'radius' | 'count' | 'bank' | 'depth' | 'slope' | 'thawTime' | 'rim' | 'dropSize';

function smooth(t: number) {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'ice.ridge-thaw',
  title: 'Melting snow scallops on a ridge',
  category: 'ice',
  use: 'Centre on a rocky ledge as scallops of overhanging snow shrink and shed meltwater in a spring thaw.',
  find: {
    en: ['melting snow scallops on ridge', 'scalloped snow edge', 'dripping snow cornice', 'snow overhang thawing', 'meltwater dripping off a ledge'],
    zh: ['山脊积雪呈扇贝状消融', '波浪形雪檐融化', '雪檐滴水', '山脊融雪', '春融雪水滴落'],
  },
  events: ['spell.cast', 'achievement'],
  timing: 'once', duration: 3, extent: 2.65, extentMax: 3.4,
  kind: 'sweep', objects: ['ridge'], elemental: true,
  params: {
    radius: { default: 2.6, min: 1.9, max: 3.35, about: 'Half-size of the ledge and snow in world units.' },
    count: { default: 6, min: 3, max: 10, about: 'Number of rounded snow tongues along the ledge.' },
    bank: { default: 0.25, min: 0.14, max: 0.34, about: 'Depth of the continuous blanket in ridge radii.' },
    depth: { default: 0.22, min: 0.11, max: 0.32, about: 'Extra depth of each scallop in ridge radii.' },
    slope: { default: 0.12, min: -0.2, max: 0.3, about: 'Tilt of the crest, positive to raise the right shoulder.' },
    thawTime: { default: 0.68, min: 0.48, max: 0.8, about: 'Fraction of the play spent melting the snow.' },
    rim: { default: 0.052, min: 0.025, max: 0.086, about: 'Thickness of the wet edge in ridge radii.' },
    dropSize: { default: 0.035, min: 0.021, max: 0.055, about: 'Radius of a departing bead of water relative to the ledge.' },
  },
  variants: {
    deepDrift: {
      about: 'Three broad tongues of packed snow hang low and thaw slowly.',
      params: { count: 3, depth: 0.31, bank: 0.33, thawTime: 0.8, dropSize: 0.05 }, speed: 0.82,
    },
    sunlit: {
      about: 'Fine scallops turn to bright runoff on a sunlit, copper-coloured ridge.',
      colors: ['#92d7f4', '#553d56', '#fb975c', '#fff9e9'],
      params: { count: 9, slope: -0.16, bank: 0.17, rim: 0.075, thawTime: 0.5 },
    },
    snowTrim: {
      about: 'A level fringe of melting snow for the top of an existing platform.',
      parts: { ridge: { off: true } }, params: { slope: 0, count: 8, depth: 0.14, bank: 0.15, radius: 2.15 },
    },
  },
  build(fx) {
    const { radius, count, bank, depth, slope, thawTime, rim, dropSize } = fx.p as Record<Control, number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lobes = Math.round(count);
    const melt = (u: number) => smooth((u - 0.08) / thawTime);
    const size = (u: number) => scale * smooth(u / 0.105) * smooth((0.966 - u) / 0.19);
    const profile = { count: lobes, phase, bank, depth, slope, rim, melt };
    fx.shape(ridgeThaw, {
      name: 'ridge', size, dur: fx.duration, color: 'secondary', color2: 'accent', color3: 'primary',
      glow: 0, p: { ...profile, layer: 0 },
    });
    fx.shape(ridgeThaw, {
      name: 'snow', size, dur: fx.duration, color: 'core', color2: 'primary', color3: 'accent',
      glow: 0, p: { ...profile, layer: 1 },
    });
    fx.shape(ridgeThaw, {
      name: 'wetEdge', size, dur: fx.duration, color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.12, p: { ...profile, layer: 2 },
    });

    // Sample the low point of each scallop at release. Once detached, the game controls gravity and wind.
    for (let i = 0; i < lobes; i++) {
      const x = 1.82 * (i + 0.5) / lobes - 0.91;
      const crest = 0.34 - 0.36 * Math.abs(x + 0.19) + slope * x + 0.042 * Math.sin(8 * x + phase);
      const weight = 0.86 + 0.14 * Math.sin(i * 4.1 + phase);
      const delay = fx.rand.range(0.08, 0.38);
      for (let j = 0; j < 2; j++) {
        const u = 0.08 + thawTime * (delay + j * 0.4);
        const m = melt(u);
        const thaw = m + 0.13 * x * Math.sin(Math.PI * m);
        const y = crest - bank * (1 - 0.92 * thaw) - depth * weight * (1 - thaw * thaw);
        const bead = dropSize * scale * fx.rand.range(0.82, 1.16);
        fx.sprites({
          name: 'drops', at: u * fx.duration, from: { shape: 'point', at: [x * scale, y * scale] },
          sprite: 'drop', count: fx.intensity, life: 0.5, speed: 0, gravity: scale * Math.min(4.2, 7 * (0.94 + y)),
          size: bead, aspect: 1.1, rot: -Math.PI / 2, color: ['core', 'primary', 'accent'],
          sizeOver: keys([0, 0], [0.16, 1], [0.57, 0.95], [1, 0]), glow: 0.14,
        });
      }
    }
    fx.sound('chime', { at: 0.32, volume: 0.23, pitch: 1.2 });
  },
});
