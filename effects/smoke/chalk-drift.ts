import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'width' | 'density' | 'settle' | 'drift' | 'tuft' | 'grains' | 'curl';

function drift(fx: Fx<Params>, calm: boolean) {
  const { width, density, settle, tuft, grains, curl } = fx.p;
  const flat = fx.look.solid > 0;
  const light = fx.look.backdrop === 'light';
  const motion = calm ? 0.45 : 1;
  const billow = tuft * (flat ? 0.45 : 1) * (calm ? 1.12 : 1);
  const weight = density * fx.intensity;
  const haze = 1 / Math.sqrt(Math.max(1, density));
  const sink = settle * motion;
  const breeze = fx.p.drift * motion;
  const roll = curl * (calm ? 0.16 : 1);

  // A thin streak left by the eraser, with a slower torn edge behind the falling folds.
  fx.sprites({
    name: 'veil', sprite: 'puff', count: 10 * weight, emit: 0.21,
    life: [1.55, 2.32], from: { shape: 'box', w: width, h: 0.18 },
    dir: 0, spread: 0, speed: 0, gravity: [0.38 * breeze, -0.44 * sink], drag: 1.5,
    size: [0.23 * billow, 0.37 * billow], aspect: [1.8, 2.6],
    rot: [-0.14, 0.14], spin: [-0.23 * roll, 0.23 * roll],
    sizeOver: keys([0, 0], [0.15, 1], [0.59, 1.23], [0.94, 0]),
    color: ['core', 'primary', 'secondary'], alpha: flat ? 1 : light ? 0.36 : 0.24,
    alphaOver: flat ? 1 : fade(0.12, 0.6), glow: 0,
  });

  // Uneven pockets along the streak separate as the denser middle overtakes the ends.
  for (const side of [-1, 0, 1]) {
    const depth = side === 0 ? 1 : side < 0 ? 0.57 : 0.79;
    const stretch = billow * (0.76 + 0.24 * depth);
    fx.sprites({
      name: 'folds', sprite: 'puff', at: 0.1 + 0.05 * side, emit: 0.32,
      count: (flat ? 5 : 8) * weight, life: [1.84, 2.72],
      from: { shape: 'box', w: width * 0.31, h: 0.32, at: [side * width * 0.33, -0.1 * depth] },
      dir: side < 0 ? Math.PI : 0, spread: 0.45, speed: [0.12 * motion, 0.46 * motion],
      drag: 1.65, gravity: [breeze * depth, -1.6 * sink * depth],
      wobble: { amp: 0.12 * roll, freq: 0.46 },
      size: [0.35 * stretch, 0.6 * stretch], aspect: [1.08, 1.64],
      rot: [-0.48, 0.48], spin: [-0.72 * roll, 0.72 * roll],
      sizeOver: keys([0, 0], [0.21, 1], [0.54, 1.19], [0.8, flat ? 0.52 : 1.34], [1, 0]),
      color: side === 0 ? ['primary', 'core', 'core', 'primary'] : ['secondary', 'secondary', 'primary', 'core'],
      alpha: flat ? 1 : (light ? 0.48 : 0.34) * haze, alphaOver: flat ? 1 : fade(0.14, 0.59), glow: 0,
    });
  }

  fx.sprites({
    name: 'wisps', sprite: 'puff', at: 0.24, emit: 0.42, count: 14 * weight,
    life: [1.36, 2.58], from: { shape: 'box', w: width * 0.82, h: 0.35, at: [0, -0.15] },
    dir: breeze < 0 ? Math.PI : 0, spread: 0.25, speed: [0.12 * motion, 0.42 * motion],
    gravity: [1.14 * breeze, -1.23 * sink], drag: 1.7,
    wobble: { amp: 0.19 * roll, freq: 0.61 },
    size: [0.105 * billow, 0.21 * billow], aspect: [1.5, 2.35],
    rot: [-0.45, 0.45], spin: [-0.86 * roll, 0.86 * roll],
    sizeOver: keys([0, 0], [0.28, 1], [0.58, 1.18], [0.95, 0]),
    color: ['core', 'core', 'primary'], alpha: flat ? 1 : 0.54, alphaOver: flat ? 1 : fade(0.21, 0.51), glow: 0,
  });

  fx.sprites({
    name: 'grains', sprite: 'mote', at: 0.06, emit: 0.54, count: grains * fx.intensity,
    life: [0.88, 2.14], from: { shape: 'box', w: width * 1.05, h: 0.35, at: [0, -0.17] },
    speed: [0.04 * motion, 0.59 * motion], spread: Math.PI,
    gravity: [breeze * 0.8, -2.36 * sink], drag: 1.45,
    size: flat ? [0.021, 0.046] : [0.034, 0.073],
    sizeOver: keys([0, 0], [0.13, 1], [0.62, 0.92], [1, 0]),
    color: ['core', 'core', 'primary'], alpha: flat ? 1 : 0.82, alphaOver: flat ? 1 : fade(0.06, 0.35), glow: 0,
  });
  fx.sound('sweep', { volume: 0.18, pitch: 1.24 });
}

export default defineEffect({
  id: 'smoke.chalk-drift',
  title: 'Drifting chalk dust',
  category: 'smoke',
  kind: 'vapour',
  objects: [],
  use: 'Place at the end of an eraser stroke or a climber’s handhold for a faint chalk cloud that drifts down and disperses.',
  find: {
    en: ['faint chalk cloud drifting down', 'chalk dust settling', 'falling chalk powder', 'blackboard eraser dust', 'climbing chalk puff'],
    zh: ['粉笔灰飘落', '粉尘缓缓下沉', '擦黑板扬尘', '攀岩镁粉'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: 3.3,
  extent: 2.28,
  center: [0.24, -0.98],
  extentMax: 3.9,
  params: {
    width: { default: 1.85, min: 0.75, max: 2.85, about: 'Width of the initial chalk streak in units.' },
    density: { default: 1, min: 0.55, max: 1.7, about: 'Number of overlapping folds of powder.' },
    settle: { default: 1, min: 0.18, max: 1.42, about: 'How quickly the cloud sinks under gravity.' },
    drift: { default: 0.46, min: -1.15, max: 1.35, about: 'Sideways drift, left for negative values and right for positive values.' },
    tuft: { default: 1, min: 0.68, max: 1.42, about: 'Size of individual powder tufts.' },
    grains: { default: 54, min: 0, max: 110, about: 'Loose chalk grains that sift ahead of the cloud, 0 for none.' },
    curl: { default: 1, min: 0, max: 1.75, about: 'How strongly the hanging wisps roll and sway.' },
  },
  variants: {
    vapor: {
      about: 'A single pearly vapor cloud floats sideways with a slow curling wake.',
      colors: ['#acced9', '#7292bc', '#f3fcff'],
      params: { settle: 0.22, drift: 1.26, grains: 0, curl: 1.52, tuft: 1.28, width: 1.28 },
    },
    handprint: {
      about: 'A compact spill of climbing chalk drops from a handhold.',
      colors: ['#edeada', '#aba492', '#fffefa'],
      params: { width: 0.82, settle: 1.38, drift: -0.32, grains: 86, tuft: 0.78 },
    },
    pastel: {
      about: 'A broad stroke sheds fine rose and lavender powder to the left.',
      colors: ['#f2aac0', '#947bc3', '#fff4d9'],
      params: { width: 2.7, drift: -0.94, settle: 0.78, density: 1.32, curl: 0.64 },
    },
    shimmerPowder: {
      about: 'Fine powder glints gold and silver as it drifts down through a faint haze.',
      colors: ['#bc9a65', '#846799', '#ffedbe'],
      intensity: 1.95,
      params: { width: 2.15, settle: 1.16, drift: 0.21, density: 0.62, tuft: 0.78, grains: 110, curl: 0.48 },
      parts: {
        veil: { off: true },
        folds: { off: true },
        wisps: { size: 0.62 },
        grains: {
          size: 1.19,
          colors: [
            { at: 0, color: '#996639' }, { at: 0.16, color: '#fffbd9' },
            { at: 0.26, color: '#58361f' }, { at: 0.4, color: '#edfaff' },
            { at: 0.5, color: '#523453' }, { at: 0.64, color: '#ffed92' },
            { at: 0.78, color: '#a78259' }, { at: 1, color: '#fffefa' },
          ],
        },
      },
    },
    goldWipe: {
      about: 'A broad gold-flecked chalk streak sweeps across the board, wiping a row of score marks away to the right.',
      colors: ['#e6b23c', '#b47c1e', '#fff3c7'],
      speed: 1.08,
      intensity: 1.12,
      params: { width: 2.85, density: 1.55, settle: 0.4, drift: 1.3, tuft: 0.8, grains: 96, curl: 0.22 },
      parts: {
        veil: { size: 0.84 },
        folds: { size: 0.93 },
        grains: {
          size: 1.05,
          colors: [
            { at: 0, color: '#d19a26' }, { at: 0.2, color: '#fff2b8' },
            { at: 0.42, color: '#eebc42' }, { at: 0.66, color: '#fbe9b5' },
            { at: 1, color: '#fffdf2' },
          ],
        },
      },
    },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
