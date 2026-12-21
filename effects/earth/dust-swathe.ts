import { defineEffect } from '../../core/index.ts';
import { dustSwathe } from '../../shapes/dust-swathe.ts';

function smooth(t: number) {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'earth.dust-swathe',
  title: 'Dust clearing in a curved swathe',
  category: 'earth',
  use: 'Centre on a dusty surface to reveal the ground in a single arcing sweep from left to right.',
  find: {
    en: ['dust clearing in curved swathe', 'sweep dust aside', 'arc wiped through powder', 'brush away sand', 'curved clean streak'],
    zh: ['弧形扫除灰尘', '拂去尘土', '扫开沙尘', '弯曲的擦痕'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 1.25,
  extent: 2.15,
  extentMax: 3.05,
  kind: 'grains',
  objects: [],
  params: {
    radius: { default: 1.6, min: 1, max: 2.25, about: 'Half-span of the patch of loose dust.' },
    depth: { default: 0.67, min: 0.54, max: 0.84, about: 'Depth of the bed relative to its span.' },
    bend: { default: 0.58, min: 0.29, max: 0.81, about: 'Height of the bow at the middle of the sweep.' },
    width: { default: 0.19, min: 0.11, max: 0.26, about: 'Half-width of the clean path through the powder.' },
    sweep: { default: 0.57, min: 0.37, max: 0.69, about: 'Share of the play spent brushing across the patch.' },
    bank: { default: 0.088, min: 0.048, max: 0.14, about: 'Thickness of the dust rolled up on either side.' },
    grain: { default: 13, min: 8, max: 20, about: 'Number of scattered grains per patch radius.' },
  },
  variants: {
    broom: { about: 'A broad, shallow pass through ochre floor dust.', colors: ['#c59561', '#87523b', '#f7d79a'], params: { width: 0.26, bend: 0.33, bank: 0.13 } },
    finger: { about: 'A narrow, slow fingertip mark in a small patch of fine powder.', scale: 0.7, speed: 0.8, params: { width: 0.11, grain: 19, bank: 0.05 } },
    ash: { about: 'A quick high arc flicks coarse grey ash into two ridges.', colors: ['#a59d97', '#605b62', '#ede0c9'], speed: 1.35, params: { bend: 0.8, grain: 8, sweep: 0.4 } },
    roadSpray: { about: 'A broad sheet of white road spray sweeps across the view and washes the ground clean.', colors: ['#ffffff', '#d4e9f4', '#f7fdff'], scale: 1.2, speed: 1.15, params: { radius: 2.1, width: 0.26, bend: 0.29, sweep: 0.4, bank: 0.14, grain: 16 } },
  },
  build(fx) {
    const { radius, depth, bend, width, sweep, bank, grain } = fx.p;
    const span = 1.32 * radius * Math.sqrt(fx.intensity);
    const front = (u: number) => 2.72 * smooth((u - 0.025) / sweep) - 1.36;
    const size = (u: number) => span * (1 - smooth((u - 0.86) / 0.12));
    const shared = { depth, bend, gap: width, grain, front, bank };
    fx.shape(dustSwathe, {
      name: 'dust', space: 'ground', dur: 1.25, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...shared, layer: 0, erosion: u => smooth((u - 0.61) / 0.32) },
    });
    fx.shape(dustSwathe, {
      name: 'ridges', space: 'ground', dur: 1.25, size, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { ...shared, layer: 1, drift: 0.065, erosion: u => smooth((u - 0.66) / 0.3) * 0.42 },
    });
    fx.shape(dustSwathe, {
      name: 'grit', space: 'ground', dur: 1.25, size, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0,
      p: { ...shared, layer: 2, drift: 0.13, erosion: u => smooth((u - 0.7) / 0.27) * 0.86 },
    });
    fx.sound('whoosh');
  },
});
