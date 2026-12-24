import { defineEffect, fall, keys, ramp, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pumpFans, pumpRim, pumpTowers } from '../../shapes/ambient-terraforming.ts';

type Params = 'fans' | 'spacing' | 'towerHeight' | 'plumeDensity' | 'plumeSize' | 'plumeRise' | 'windTilt' | 'bank' | 'fanSpin';

// The rim line the towers stand on and each tower's height: the same numbers the shapes compute.
const rimY = (x: number): number => 0.06 * x + 0.14 * Math.sin(1.7 * x + 0.9);
const towerH = (i: number, h: number): number => h * (0.88 + 0.24 * Math.sin(i * 2.3 + 0.7));

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.min(6, Math.round(fx.p.fans)));
  const spacing = fx.p.spacing * k;
  const H = fx.p.towerHeight * k;
  const flat = fx.look.solid > 0;
  const tilt = fx.p.windTilt;
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * spacing);

  // The quad holds the whole row: from below the rim to above the tallest fan.
  const half = ((n - 1) * spacing) / 2 + 1.3;
  const bottom = -1.1;
  const top = H * 1.15 + 0.55;
  const yc = (top + bottom) / 2;
  const size: [number, number] = [half, (top - bottom) / 2];
  const base = { n, spacing, height: H, yc, spin: calm ? 0 : fx.p.fanSpin, solid: flat ? 1 : 0, life: 1 };
  // Shutting down: the towers sink back into the rim, fans folding in, and the rock thins away.
  const close = { alpha: keys([0, 1], [0.6, 0.6], [1, 0]), p: { life: keys([0, 1], [0.7, 0.3], [1, 0]) } };

  // The crater rim the towers stand on.
  fx.shape(pumpRim, { name: 'rim', pos: [0, yc], size, color: 'secondary', color2: 'accent', color3: 'secondary', glow: 0.3, close, p: base });

  // The towers, each with a lit vent under its fan housing.
  fx.shape(pumpTowers, {
    name: 'towers', pos: [0, yc], size, color: 'secondary', color2: 'accent', color3: 'core', glow: 0.5, close, p: { ...base, vent: 1 },
  });

  // The fans turning on top of them: whole turns per period so the loop is seamless.
  fx.shape(pumpFans, {
    name: 'fans', pos: [0, yc], size, color: 'primary', color2: 'core', color3: 'accent', glow: 0.6, close, p: { ...base, blade: 1 },
  });

  // Plumes: pale puffs exhaled from every tower top, rising and leaning with the wind, swelling as they thin out.
  const lean = Math.PI / 2 - tilt;
  const rise = fx.p.plumeRise;
  xs.forEach((x, i) => {
    fx.sprites({
      name: 'plumes', sprite: 'puff', rate: fx.p.plumeDensity * fx.intensity, life: [1.2, 2],
      from: { shape: 'point', at: [x, rimY(x) + towerH(i, H) + 0.18] }, dir: lean, spread: 0.3, speed: [0.9 * rise, 1.6 * rise],
      gravity: -0.15, drag: 0.5, size: [0.27 * fx.p.plumeSize, 0.4 * fx.p.plumeSize], sizeOver: ramp(0.6, 2.6, ease.outCubic),
      rot: [0, 6.28], spin: calm ? 0 : [-0.4, 0.4], color: ['core', 'accent', 'core', 'primary'],
      alpha: 0.7, alphaOver: keys([0, 0], [0.15, 1], [0.6, 0.6], [1, 0]), glow: 0.5, wobble: calm ? undefined : { amp: 0.05, freq: 1 },
      close: { size: fall(0) },
    });
  });

  // The cloud bank the plumes thicken into: broad slow puffs a little above the towers, all drifting the way the
  // wind leans, merging into one bank across the basin.
  if (fx.p.bank > 0) {
    const east = tilt >= 0;
    const drift = 0.35 + 1.1 * Math.abs(tilt);
    fx.sprites({
      name: 'bank', sprite: 'puff', rate: fx.p.bank * fx.intensity, life: [1.4, 2],
      from: { shape: 'box', w: half * 1.2, h: 0.4, at: [0, H * 1.05 + 1.9 * rise] }, dir: east ? 0.08 : Math.PI - 0.08, spread: 0.2,
      speed: [drift * 0.7, drift * 1.2], drag: 0.3, size: [0.9, 1.5], sizeOver: ramp(0.8, 1.4), rot: [0, 6.28], spin: calm ? 0 : [-0.2, 0.2],
      color: ['accent', 'core', 'primary', 'core'], alpha: 0.45, alphaOver: keys([0, 0], [0.3, 1], [0.7, 1], [1, 0]), glow: 0.35,
      close: { size: fall(0) },
    });
  }

  fx.light({ name: 'glow', pos: [0, yc], color: 'accent', radius: half * 1.4, intensity: keys([0, 0.6], [0.5, 0.8], [1, 0.6]) });
  fx.sound('whoosh', { loop: true, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.terraforming',
  title: 'Ridge pump towers',
  category: 'ambient',
  kind: 'vapour',
  objects: ['rim', 'towers', 'fans'],
  use: 'A terraforming site on a crater rim: tall fan towers exhale pale plumes that merge into a cloud bank. Play it at the middle of the rim, at the foot of the towers.',
  find: {
    en: ['terraforming', 'pump towers', 'atmosphere processor', 'steam towers', 'cooling towers', 'plumes', 'cloud bank', 'crater rim', 'industrial'],
    zh: ['地球化改造', '泵塔', '大气处理器', '蒸汽塔', '冷却塔', '烟柱', '云层', '环形山'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: 4,
  attack: 0.6,
  release: 0.8,
  source: 'terraforming/ridge-pump-towers',
  extent: 4.5,
  extentMax: 8.1,
  params: {
    fans: { default: 3, min: 1, max: 6, about: 'How many fan towers stand along the rim, each with its own plume. Rounded to a whole number.' },
    spacing: { default: 1.7, min: 1.2, max: 2.2, about: 'Distance between towers in units.' },
    towerHeight: { default: 1.8, min: 1.2, max: 2.6, about: 'Height of the towers above the rim, in units.' },
    plumeDensity: { default: 6, min: 2, max: 14, about: 'Puffs exhaled each second by each tower: a thin wisp to a thick column.' },
    plumeSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the puffs in each plume.' },
    plumeRise: { default: 1, min: 0.5, max: 1.6, about: 'How fast and how far the plumes climb before they spread.' },
    windTilt: { default: 0.3, min: -0.8, max: 0.8, about: 'How far the plumes lean and the bank drifts, in radians: 0 straight up, positive to the right, negative to the left.' },
    bank: { default: 7, min: 0, max: 12, about: 'Puffs a second feeding the cloud bank drifting over the basin; 0 for none.' },
    fanSpin: { default: 5, min: 0, max: 10, about: 'Whole turns each fan makes every 4 s; 0 holds the fans still.' },
  },
  variants: {
    dusty: {
      about: 'Rust-red dust towers on a dry world: ochre plumes and a heavy low bank of dust.',
      colors: ['#e0904a', '#8a3d1d', '#f3c98e', '#fff0d6'], params: { bank: 10, plumeSize: 1.3, windTilt: 0.5 },
    },
    toxic: {
      about: 'Acid-green exhaust: thick sickly plumes from tall fast fans, drifting left.',
      colors: ['#9dff4a', '#2f7d1c', '#e4ff9a', '#f4ffd9'], params: { plumeDensity: 11, fanSpin: 9, towerHeight: 2.3, windTilt: -0.45 },
    },
    still: {
      about: 'A calm dawn: fans barely turning and thin plumes standing straight up with no bank.',
      params: { plumeDensity: 2, fanSpin: 1, windTilt: 0, plumeRise: 0.6 }, parts: { bank: { off: true } },
    },
    array: {
      about: 'A long array of six towers, all fans spinning, venting into one huge bank.',
      params: { fans: 6, spacing: 1.3, bank: 11, fanSpin: 8, plumeSize: 0.8 },
    },
    roseGoldRim: {
      about: 'A glowing rose-gold rim breathing soft pink-gold vapor plumes and drifting sunset mist with towers and fans off.',
      colors: ['#eba08e', '#a84c5c', '#ffd199', '#ffecd0'],
      glow: 0.85,
      params: { fans: 6, spacing: 1.2, towerHeight: 1.2, plumeDensity: 7, plumeSize: 1.5, plumeRise: 0.8, windTilt: 0.35, bank: 12 },
      parts: {
        towers: { off: true },
        fans: { off: true },
        rim: { colors: ['#ee9c8c', '#ad4c5e', '#ffd49e', '#ffecd2'], saturation: 1.25, brightness: 1.15 },
        plumes: { offset: [0, -1.1], stretch: [1.35, 0.9], opacity: 0.6 },
        bank: { offset: [0, -1.75], size: 1.2, stretch: [1.15, 0.8], opacity: 0.9, colors: ['#f2a896', '#b85a68', '#ffd8a8', '#fff0db'] },
      },
    },
    spraySwirl: {
      about: 'Two squat cooling towers spraying dense pale blue-white water mist that rises fast and sweeps off downwind, with their fans at full spin under a heavy drifting bank.',
      colors: ['#7fd9ff', '#23557f', '#d8f6ff', '#ffffff'],
      glow: 0.85,
      params: { fans: 2, spacing: 2, towerHeight: 1.3, plumeDensity: 14, plumeSize: 0.95, plumeRise: 1.3, windTilt: 0.8, bank: 12, fanSpin: 10 },
      parts: {
        plumes: { colors: ['#eafaff', '#9fe3ff', '#ffffff', '#c4efff'], opacity: 0.9 },
        bank: { colors: ['#c4efff', '#ffffff', '#7fd9ff', '#eafaff'], opacity: 0.85, offset: [0, -0.45] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
