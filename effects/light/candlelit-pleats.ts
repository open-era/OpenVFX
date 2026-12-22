import { defineEffect } from '../../core/index.ts';
import { pleatedLeaf, pleatTaper } from '../../shapes/candlelit-pleats.ts';

const duration = 2.4;
function smooth(x: number) {
  const t = Math.max(0, Math.min(x, 1));
  return t * t * (3 - 2 * t);
}

function unfold(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, spread, folds, depth, opening, beam, flame, girth } = fx.p as Record<'radius' | 'spread' | 'folds' | 'depth' | 'opening' | 'beam' | 'flame' | 'girth', number>;
  const phase = fx.rand.range(0, 6.28);
  const size = (u: number) => radius * Math.sqrt(fx.intensity) * smooth(u / 0.13) * smooth((0.98 - u) / 0.24);
  const open = (u: number) => smooth((u - 0.065) / opening) * smooth((0.96 - u) / 0.21);
  const arc = (u: number) => spread * (calm ? 0.84 + 0.16 * open(u) : 0.13 + 0.87 * open(u));
  const flutter = (u: number) => (calm ? 0.09 : 1) * (0.62 * Math.sin(31 * u + phase) + 0.38 * Math.sin(53 * u - phase));
  const ray = (u: number) => arc(u) * ((calm ? 0 : 0.82 * Math.sin(7.4 * u - 1.82)) + 0.12 * flutter(u));
  const paper = { arc, folds: Math.round(folds), depth, ray, pool: (u: number) => beam * (1 + 0.15 * flutter(u)) };
  const taper = { lean: (u: number) => 0.067 * flutter(u), height: (u: number) => flame * (1 + 0.16 * flutter(u)), girth };

  const fanZ = -0.11 * radius;
  const candleZ = 0.16 * radius;
  fx.shape(pleatedLeaf, {
    name: 'fan', pos: [0, 0, fanZ], facing: 'upright', size, dur: duration, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: paper,
  });
  fx.shape(pleatedLeaf, {
    name: 'candlelight', pos: [0, 0, fanZ + 0.03 * radius], facing: 'upright', size, dur: duration, color: 'gold', color2: 'core', glow: 0.42,
    p: { ...paper, shine: 1 },
  });
  fx.shape(pleatTaper, {
    name: 'wax', pos: [0, 0, candleZ], facing: 'camera', size, dur: duration, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: taper,
  });
  fx.shape(pleatTaper, {
    name: 'flame', pos: [0, 0, candleZ], facing: 'upright', size, dur: duration, color: 'gold', color2: 'accent', color3: 'core', glow: 0.32,
    p: { ...taper, fire: 1 },
  });
  fx.shape(pleatTaper, {
    name: 'flame', pos: [0, 0, candleZ], facing: [1, 0, 0], size, dur: duration, color: 'gold', color2: 'accent', color3: 'core', glow: 0.28, alpha: 0.62,
    p: { ...taper, fire: 1 },
  });
  fx.sound('whoosh', { at: 0.16, volume: 0.24 });
}

export default defineEffect({
  id: 'light.candlelit-pleats',
  title: 'Candlelight along unfolding pleats',
  category: 'light',
  use: 'Play at the centre of a reveal to open a paper fan as a candle picks out its ridges in turn.',
  find: {
    en: ['candlelight along unfolding pleats', 'folding fan opening', 'flickering light on folded paper', 'candlelit fan reveal'],
    zh: ['烛光掠过展开的褶皱', '折扇展开', '烛火映扇面', '纸扇反光'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.35, extentMax: 3,
  kind: 'lightcast', objects: ['fan', 'wax'],
  params: {
    radius: { default: 2.35, min: 1.6, max: 3, about: 'Length of the opened fan from hinge to hem in units.' },
    spread: { default: 1.27, min: 0.81, max: 1.49, about: 'Angle in radians from the upright to either outer stick.' },
    folds: { default: 11, min: 6, max: 16, about: 'Number of crests in the paper.' },
    depth: { default: 0.07, min: 0.025, max: 0.14, about: 'Depth of each valley at the outer hem.' },
    opening: { default: 0.41, min: 0.25, max: 0.62, about: 'Share of the play spent spreading the folds apart.' },
    beam: { default: 0.49, min: 0.24, max: 0.85, about: 'Angular width of the candle reflection in radians.' },
    flame: { default: 0.36, min: 0.23, max: 0.51, about: 'Height of the flame relative to the fan radius.' },
    girth: { default: 0.079, min: 0.055, max: 0.12, about: 'Half the candle thickness relative to the fan radius.' },
  },
  variants: {
    lacquer: { about: 'Broad red lacquer folds catch a wide gold reflection for a festival reveal.', colors: ['#ff7051', '#7e1434', '#ffc452', '#fff5b3'], params: { folds: 7, beam: 0.75, spread: 1.46 } },
    moonSilk: { about: 'Fine silver pleats open slowly around a small blue flame.', colors: ['#a6daf2', '#303c85', '#c6afff', '#fffdef'], speed: 0.78, params: { folds: 15, flame: 0.26, opening: 0.58 } },
    votive: { about: 'A tall flame lights a narrow fan for a quiet shrine offering.', params: { spread: 0.88, flame: 0.49, girth: 0.11, depth: 0.12 }, scale: 0.82 },
    coralFanBlush: {
      about: 'A wide coral fan spreads its dense ribs as a soft pink blush creeps along them, with no candle.',
      colors: ['#ff8cbe', '#d95f92', '#ffd3e4', '#fff3f9'],
      speed: 0.82,
      params: { folds: 16, depth: 0.1, spread: 1.44, beam: 0.58, radius: 2.5 },
      parts: { wax: { off: true }, flame: { off: true } },
    },
    lipstickSwatches: {
      about: 'Warm candlelight sweeps across a dense row of lipstick-red and rosy swatches.',
      colors: ['#ff4a63', '#961539', '#ffb3a8', '#fff1ee'],
      speed: 1.08,
      intensity: 1.08,
      params: { folds: 13, depth: 0.12, spread: 1.12, beam: 0.78, radius: 2.15, flame: 0.4 },
    },
  },
  build(fx) { unfold(fx, false); },
  reduced(fx) { unfold(fx, true); },
});
