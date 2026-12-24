import { defineEffect, keys } from '../../core/index.ts';
import { clingingBeads, windowMist } from '../../shapes/center-defog.ts';

type Controls = 'radius' | 'height' | 'clearTime' | 'oval' | 'roughness' | 'feather' | 'grain' | 'dropSize';

export default defineEffect({
  id: 'water.center-defog',
  title: 'Condensation clearing from the center',
  category: 'water',
  use: 'Place over a steamed window or mirror as the glass warms to reveal the view from the middle outward.',
  find: {
    en: ['condensation clearing from center', 'window defogging from the middle', 'expanding clear patch on fogged glass', 'steam evaporates off a mirror', 'windshield demister'],
    zh: ['玻璃水雾从中心散开', '车窗除雾', '镜面水汽蒸发', '雾面玻璃从中间变清晰'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.8,
  extent: 2.15, extentMax: 2.9,
  kind: 'fog', objects: [],
  params: {
    radius: { default: 2.15, min: 1.35, max: 2.9, about: 'Half width of the misted area in world units.' },
    height: { default: 0.72, min: 0.48, max: 0.92, about: 'Height of the fogged glass relative to its width.' },
    clearTime: { default: 2.12, min: 1.35, max: 2.18, about: 'Seconds for the clear spot to reach the far corners.' },
    oval: { default: 1.14, min: 0.78, max: 1.56, about: 'Width divided by height of the expanding dry spot.' },
    roughness: { default: 0.18, min: 0.04, max: 0.34, about: 'Unevenness of the evaporating edge.' },
    feather: { default: 0.19, min: 0.07, max: 0.36, about: 'Width of the thinning band at the rim of the opening.' },
    grain: { default: 4.5, min: 3.1, max: 8, about: 'Number of droplet cells across half the glass.' },
    dropSize: { default: 0.285, min: 0.16, max: 0.36, about: 'Radius of the largest water beads relative to their spacing.' },
  },
  variants: {
    warmBreath: {
      about: 'A small oval of breath evaporates quickly, leaving a fine mist.',
      colors: ['#d6c6bf', '#865973', '#ffeccd'], params: { radius: 1.45, clearTime: 1.4, grain: 8, feather: 0.31, oval: 0.88 },
    },
    windshield: {
      about: 'A low, wide defroster patch spreads through blue morning haze.',
      colors: ['#80c6d1', '#35557a', '#dceef5'], params: { height: 0.5, oval: 1.53, roughness: 0.07, grain: 7.2 },
    },
    showerSteam: {
      about: 'Slow drying leaves large pearls of water on a tall bathroom mirror.',
      colors: ['#79ceb9', '#24768b', '#dcfff2'], params: { height: 0.91, grain: 4.1, dropSize: 0.31, clearTime: 2.17, roughness: 0.29 },
    },
    stainedGlass: {
      about: 'Jewel-coloured panes brighten from the middle in a smooth ring of golden light.',
      colors: ['#e81e5a', '#7a2fd6', '#ffe07a'], glow: 1.8,
      params: { radius: 2.6, height: 0.9, clearTime: 1.7, oval: 0.82, roughness: 0.06, feather: 0.34, grain: 5.6, dropSize: 0.17 },
    },
    ballImpact: {
      about: 'A round, crisp dry patch knocks the condensation off cold glass in a sudden fast burst.',
      colors: ['#cfeaf7', '#2f5575', '#ffffff'], speed: 2,
      params: { radius: 1.85, height: 0.78, clearTime: 1.7, oval: 1.04, roughness: 0.04, feather: 0.07, grain: 5.2, dropSize: 0.34 },
    },
    condenseInward: {
      about: 'Pale condensation creeps in from the window edges and closes over the centre until the glass is fully misted.',
      colors: ['#dfeaf2', '#5d7d96', '#ffffff'], speed: 0.9, reverse: true,
      params: { radius: 2.15, height: 0.86, clearTime: 2, oval: 1.06, roughness: 0.26, feather: 0.27, grain: 5.8, dropSize: 0.27 },
    },
    wordFog: {
      about: 'A quick breath of soft uneven mist closes over the glass with fine beads, as if each spoken word fogs the cold window.',
      colors: ['#dbe6ec', '#6c7f93', '#fff4e2'], speed: 1.85, reverse: true,
      params: { radius: 2.25, height: 0.78, clearTime: 2.18, oval: 1.28, roughness: 0.3, feather: 0.36, grain: 7.2, dropSize: 0.18 },
    },
  },
  build(fx) {
    const { radius, height, clearTime, oval, roughness, feather, grain, dropSize } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const salt = fx.rand.range(1, 12);
    const start = 0.23;
    const dur = start + clearTime + 0.29;
    const corner = Math.hypot(0.93, height * oval);
    const spread = keys([0, -0.09], [0.16, 0.085], [0.39, 0.31], [0.69, 0.57], [0.89, 0.79], [1, 0.98]);
    const front = (u: number) => {
      const t = (u * dur - start) / clearTime;
      return corner * (calm ? 0.1 + 0.9 * spread(t) : spread(t)) + Math.max(0, t - 0.99) * 3.2;
    };
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * Math.min(1, (1 - u) * dur / 0.14);
    const pane = { height, salt, front, oval, rough: calm ? roughness * 0.4 : roughness };
    fx.shape(windowMist, {
      name: 'mist', size, dur, material: 'steam', color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
      p: { ...pane, softness: feather },
    });
    fx.shape(clingingBeads, {
      name: 'dew', size, dur, material: 'water', color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { ...pane, cells: grain * 2.1, radius: dropSize * 0.56, lag: 0.015 },
    });
    fx.shape(clingingBeads, {
      name: 'droplets', size, dur, material: 'water', color: 'core', color2: 'accent', color3: 'secondary', glow: 0,
      p: { ...pane, cells: grain, radius: dropSize, lag: 0.105 },
    });
    fx.sound('sweep', { at: start, pitch: 0.76, volume: 0.18 });
  },
});
