import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { dustDensity, dustSurvey } from '../../shapes/dust-density.ts';

function build(fx: Fx) {
  const { radius, peaks, drift, spread, bands, eddy, cells, grains, grainSize } = fx.p as Record<
    'radius' | 'peaks' | 'drift' | 'spread' | 'bands' | 'eddy' | 'cells' | 'grains' | 'grainSize', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const motion = fx.reduced ? 0.12 : 1;
  const phase = fx.rand.next() * Math.PI * 2;
  const close = { size: (u: number) => Math.max(0, 1 - 1.25 * u * u) ** 2 };
  fx.shape(dustSurvey, {
    name: 'surveyGrid', space: 'ground', size, color: 'secondary', color2: 'primary',
    p: { cells: Math.round(cells) }, close,
  });
  fx.shape(dustDensity, {
    name: 'hotspots', space: 'ground', size, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { phase, motion, spread, drift: drift * motion, bands: Math.round(bands), eddy: eddy * motion, peaks: Math.round(peaks) },
    close,
  });
  // Shallow pockets along each bank's orbit feed the suspended grains.
  const sources = Math.round(peaks);
  for (let i = 0; i < sources; i++) {
    const angle = phase + i * 2.39996;
    const distance = size * (0.27 + i * 0.055);
    const x = Math.cos(angle) * distance, y = Math.sin(angle) * distance;
    const pocket = size * (0.6 * spread + 0.48 * drift);
    fx.sprites({
      name: 'dust', space: 'ground', sprite: 'mote', rate: grains * fx.intensity / sources, life: [0.65, 1],
      from: { shape: 'disc', at: [x, y], r: pocket },
      flight: { from3d: { shape: 'sphere', at: [x, y, pocket], r: pocket }, flowZ: size * 0.025 * motion },
      dir: phase, spread: 0.75, speed: [0.06 * size * motion, 0.15 * size * motion], drag: 1.2,
      color: ['primary', 'core', 'accent'], size: [grainSize * size * 0.46, grainSize * size],
      sizeOver: u => Math.sin(Math.PI * u), glow: 0.3, close: { size: u => Math.max(0, 1 - 3 * u) },
    });
  }
  fx.sound('wind', { loop: true, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.dust-heatmap', title: 'Dust heatmap with drifting hotspots', category: 'ambient',
  use: 'Center on a surveyed patch of ground to show dust concentrations drifting and merging over a sampling grid.',
  find: {
    en: ['dust heatmap with drifting hotspots', 'airborne dust density map', 'moving dust concentration contours', 'particulate pollution overlay'],
    zh: ['热点漂移的粉尘热力图', '浮尘浓度分布图', '沙尘密度等高线', '颗粒物污染监测'],
  },
  events: ['weather.fog'], timing: 'loop', duration: 6, release: 0.6,
  extent: 3.2, extentMax: 4.5, kind: 'hud', objects: [],
  params: {
    radius: { default: 3, min: 1.8, max: 4.2, about: 'Half-width of the surveyed area in world units.' },
    peaks: { default: 4, min: 2, max: 6, about: 'Number of dust sources contributing to the map.' },
    drift: { default: 0.21, min: 0.06, max: 0.32, about: 'Travel of each hotspot as a fraction of the map radius.' },
    spread: { default: 0.3, min: 0.19, max: 0.39, about: 'Width of each dust bank relative to the map radius.' },
    bands: { default: 5, min: 3, max: 8, about: 'Number of equal concentration intervals on the map.' },
    eddy: { default: 0.045, min: 0.01, max: 0.09, about: 'How far local eddies bend the contours.' },
    cells: { default: 10, min: 6, max: 16, about: 'Sampling grid divisions across the survey.' },
    grains: { default: 96, min: 30, max: 180, about: 'Airborne dust grains emitted per second.' },
    grainSize: { default: 0.027, min: 0.016, max: 0.037, about: 'Largest grain radius relative to the survey radius.' },
  },
  variants: {
    dustStorm: { about: 'Dense, fast-moving banks run together during a sandstorm.', params: { peaks: 6, spread: 0.37, drift: 0.3, grains: 165 }, speed: 1.35 },
    trace: { about: 'Two isolated fine plumes mark a faint leak on a dense sampling grid.', params: { peaks: 2, spread: 0.22, cells: 14, grains: 42, eddy: 0.02 } },
    warning: { about: 'Broad amber and red danger zones signal hazardous dust levels.', colors: ['#ffac25', '#891339', '#fff4aa'], params: { bands: 3, spread: 0.35, eddy: 0.08, cells: 6 } },
  },
  build, reduced: build,
});
