import { defineEffect, keys } from '../../core/index.ts';
import { vaporFold, vaporLamp, vaporLight, vaporLoop } from '../../shapes/lamplit-vapor.ts';

function steam(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const size = 1.65 * Math.sqrt(fx.intensity);
  const dur = 4;
  const close = { size: keys([0, 1], [0.24, 0.88], [0.78, 0]) };
  const phase = 0.5;
  const warm = fx.recoloured('beam') ? 'primary' : 'gold';
  fx.shape(vaporLight, {
    name: 'beam', dur, size, color: warm, color2: 'secondary', glow: 0.45,
    p: { spread: p.spread!, span: p.shade!, power: p.power! }, close,
  });
  fx.shape(vaporLamp, {
    name: 'lamp', dur, size, color: 'primary', color2: 'secondary', color3: 'core',
    p: { span: p.shade! }, close,
  });
  for (const sign of [-1, 1]) {
    const front = sign > 0;
    fx.shape(vaporFold, {
      name: front ? 'wisp' : 'plume', dur, size,
      color: front ? 'primary' : 'secondary', color2: front ? 'core' : 'accent', color3: front ? 'accent' : 'primary',
      glow: 0.18, close,
      p: {
        shift: sign * p.breadth! * 0.5, height: p.height! * (front ? 0.9 : 1),
        curl: p.curl! * (front ? 0.8 : 1), breadth: p.breadth! * (front ? 0.65 : 1),
        travel: u => phase + sign * 0.15 + (calm ? 0.036 * Math.sin(u * Math.PI * 2) : u),
      },
    });
  }
  const count = Math.max(1, Math.round(p.count! * fx.intensity));
  for (let i = 0; i < count; ++i) {
    const start = (i + phase) / count;
    fx.shape(vaporLoop, {
      name: 'curls', dur, size, color: i % 2 ? 'secondary' : 'primary', color2: 'accent', glow: 0.24,
      p: {
        age: u => (start + (calm ? 0.02 * Math.sin(u * Math.PI * 2) : u)) % 1,
        radius: p.radius!, height: p.height!, curl: p.curl! * 1.25, angle: i * 2.4,
      }, close,
    });
  }
  fx.sprites({
    name: 'mist', sprite: 'puff', rate: p.mist! * fx.intensity, life: [1.5, 2],
    gravity: calm ? -0.12 : -p.height! * 0.32, speed: [0.02, 0.085],
    size: [0.055, 0.12], sizeOver: keys([0, 0.15], [0.48, 1.3], [1, 0]),
    color: ['primary', 'accent', 'secondary'], alpha: 0.36, glow: 0.14,
    alphaOver: keys([0, 0], [0.18, 1], [0.65, 0.84], [1, 0]),
    close: { size: keys([0, 1], [0.34, 0]) },
  });
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.14 });
}

export default defineEffect({
  id: 'light.lamplit-vapor',
  title: 'Rising vapor in lamplight',
  category: 'light',
  use: 'Place at the middle of a pendant lamp’s beam to catch rising steam in the light.',
  find: {
    en: ['rising vapor in lamp light', 'lamplit steam', 'vapour drifting under a lamp', 'backlit wisps', 'steam in a light shaft'],
    zh: ['灯光下升腾的水汽', '灯下蒸汽', '光柱中的薄雾', '逆光烟缕'],
  },
  events: [],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 1.72, extentMax: 1.8,
  kind: 'vapour', objects: ['lamp'],
  params: {
    spread: { default: 0.57, min: 0.35, max: 0.8, about: 'Width of the pool cast by the lamp.' },
    shade: { default: 0.29, min: 0.2, max: 0.42, about: 'Width of the pendant shade at its rolled lip.' },
    power: { default: 1, min: 0.55, max: 1.6, about: 'Strength of the light shaft and its rays.' },
    breadth: { default: 0.145, min: 0.08, max: 0.21, about: 'Thickness and separation of the two steam folds.' },
    height: { default: 1.17, min: 0.81, max: 1.32, about: 'Rise of the steam before it dissipates.' },
    curl: { default: 0.17, min: 0.065, max: 0.27, about: 'Sideways sweep of each rising curl.' },
    radius: { default: 0.14, min: 0.085, max: 0.26, about: 'Size of the drifting smoke rings.' },
    count: { default: 3, min: 2, max: 6, about: 'Number of steam rings at a time.' },
    mist: { default: 6, min: 3, max: 12, about: 'Fine droplets shed by the plume each second.' },
  },
  variants: {
    dissolvingCircles: {
      about: 'Hollow vapor circles drift up and dissolve into wisps without a light fixture.',
      parts: { lamp: { off: true }, beam: { off: true }, plume: { off: true }, wisp: { off: true } },
      params: { count: 5, radius: 0.235, curl: 0.15, mist: 3 }, colors: ['#a9dce8', '#7691bd', '#d3fff8'],
    },
    nightMarket: {
      about: 'A broad amber light catches dense rolling steam over a food stall.',
      colors: ['#ffad54', '#a84d56', '#ffe59c'], params: { spread: 0.77, breadth: 0.205, shade: 0.4, power: 1.4, mist: 10 },
    },
    coldDraft: {
      about: 'A narrow blue beam picks out thin, windblown wisps in a cold room.',
      colors: ['#7be9ef', '#3756aa', '#c1dcff'], params: { curl: 0.26, spread: 0.37, breadth: 0.082, count: 2 }, speed: 0.75,
    },
    windStreak: {
      about: 'A long pale streak of vapor sweeps sideways across the amber lamp beam, flaring bright where it crosses the light.',
      colors: ['#ffd27a', '#d9823c', '#fff2cc'],
      params: { spread: 0.5, shade: 0.26, power: 1.6, breadth: 0.1, curl: 0.09, height: 1.32, mist: 3 },
      speed: 1.5,
      parts: {
        wisp: {
          rotation: -Math.PI / 2, stretch: [0.5, 1.12], offset: [0.14, -0.02], glow: 2.5, brightness: 1.2,
          colors: ['#eaf8ff', '#9fd8ff', '#ffffff'],
        },
        plume: {
          rotation: -Math.PI / 2, stretch: [0.5, 1.1], offset: [0.14, -0.11], glow: 2, brightness: 0.85,
          colors: ['#bfe4ff', '#7fb3e0', '#eaf8ff'],
        },
        mist: { colors: ['#f2fbff', '#cfeaff', '#ffffff'] },
        curls: { off: true },
      },
    },
    glazedBuns: {
      about: 'Gentle warm steam rises low and slow to glaze fresh buns under a soft amber light.',
      colors: ['#fff0cf', '#ecc78c', '#fffdf6'],
      params: { spread: 0.68, shade: 0.31, power: 0.72, breadth: 0.205, height: 0.84, curl: 0.08, radius: 0.2, count: 2, mist: 12 },
      speed: 0.72,
      glow: 1.12,
      parts: {
        curls: { off: true },
        mist: { density: 1.3, size: 1.15, brightness: 1.05, glow: 1.3 },
        lamp: { brightness: 0.95 },
      },
    },
  },
  build(fx) { steam(fx, false); },
  reduced(fx) { steam(fx, true); },
});
