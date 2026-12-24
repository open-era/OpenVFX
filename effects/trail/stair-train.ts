import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { gatheredTrain, trainStairs } from '../../shapes/stair-train.ts';

const duration = 2.8;

function build(fx: Fx) {
  const { run, rise, length, height, bounce, lag, folds, trim, beat } = fx.p as Record<
    'run' | 'rise' | 'length' | 'height' | 'bounce' | 'lag' | 'folds' | 'trim' | 'beat', number>;
  const span = Math.max(3.5 * run + 0.32, 4.5 * rise + 0.54, height + rise + bounce * 0.5);
  const finish = keys([0, 0.84], [0.065, 1], [0.82, 1], [0.9, 0.63], [0.97, 0]);
  const size = (u: number) => span * finish(u) * Math.sqrt(fx.intensity);
  const start = 0.18;
  const travel = (u: number) => (duration * u - start) / beat;
  const drape = {
    span, run, rise, length, height, travel, lag, folds, trim,
    bounce: fx.reduced ? bounce * 0.16 : bounce, phase: fx.rand.angle(),
  };
  for (const z of [-0.245, -0.21, -0.175, -0.14, -0.105, -0.07, -0.035, 0]) {
    fx.shape(trainStairs, {
      name: 'stairs', facing: 'upright', pos: u => [0, 0, z * size(u)], dur: duration, size,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { span, run, rise }, glow: 0,
    });
  }
  for (const [i, z] of [-0.12, -0.097, -0.074, -0.051, -0.028, -0.005, 0.018].entries()) {
    fx.shape(gatheredTrain, {
      name: 'silk', facing: 'upright', pos: u => [0, 0, z * size(u)], dur: duration, size,
      color: 'primary', color2: 'accent', color3: 'core', p: { ...drape, border: 0 }, glow: i === 6 ? 0.05 : 0,
    });
  }
  fx.shape(gatheredTrain, {
    name: 'embroidery', facing: 'upright', pos: u => [0, 0, 0.028 * size(u)], dur: duration, size,
    color: 'accent', color2: 'primary', color3: 'core', p: { ...drape, border: 1 }, glow: 0.18,
  });
  for (let i = 1; i <= 4; i++) {
    fx.sound('hit', { at: start + i * beat, volume: 0.13, pitch: 1.55 - i * 0.09 });
  }
}

export default defineEffect({
  id: 'trail.stair-train', category: 'trail', title: 'Bouncing cloth train down stairs',
  use: 'Place at the centre of a staircase as a gown sweeps down to the right and its long hem skips over the steps.',
  find: {
    en: ['bouncing cloth train down stairs', 'bridal train skipping down steps', 'flowing gown on staircase', 'dress hem bouncing downstairs'],
    zh: ['裙摆在楼梯上弹跳', '婚纱拖尾下楼梯', '长裙拖过台阶', '飘动的礼服裙摆'],
  },
  events: ['victory'], timing: 'once', duration, extent: 2.84, extentMax: 3.4,
  kind: 'strips', objects: ['stairs', 'silk', 'embroidery'],
  params: {
    run: { default: 0.72, min: 0.64, max: 0.87, about: 'Distance between adjacent stair edges.' },
    rise: { default: 0.38, min: 0.28, max: 0.49, about: 'Height of each riser.' },
    length: { default: 2.18, min: 1.25, max: 2.8, about: 'Length of fabric trailing behind the waist.' },
    height: { default: 1.48, min: 1.15, max: 1.95, about: 'Height at which the gown is gathered above the step.' },
    bounce: { default: 0.44, min: 0.16, max: 0.68, about: 'Peak lift of the train above each tread.' },
    lag: { default: 0.88, min: 0.3, max: 1.33, about: 'Delay in beats before a bounce reaches the tip of the train.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of pleats in the silk.' },
    trim: { default: 0.09, min: 0.055, max: 0.15, about: 'Width of the embroidered border along the hem.' },
    beat: { default: 0.39, min: 0.3, max: 0.44, about: 'Seconds between steps in the descent.' },
  },
  variants: {
    bridal: { about: 'A slow ivory train spreads in soft folds with a fine gold edge.', colors: ['#fff5e7', '#8981ab', '#fba93a', '#ffffff'], params: { length: 2.8, folds: 4, trim: 0.062, bounce: 0.23, beat: 0.44 } },
    velvet: { about: 'A heavy wine-red court gown trails a broad band of gold.', colors: ['#ce2353', '#461038', '#ffc251', '#ffd2ac'], params: { trim: 0.15, height: 1.86, lag: 1.24, bounce: 0.18 } },
    skipping: { about: 'A short pleated overskirt bounds quickly down steeper steps.', params: { length: 1.36, folds: 6, rise: 0.48, bounce: 0.66, lag: 0.45, beat: 0.31 } },
    billow: {
      about: 'The gown billows upward above the level steps while the staircase stays put.',
      parts: { silk: { rotation: -1.0 }, embroidery: { rotation: -1.0 } },
      params: { bounce: 0.68, height: 1.75, lag: 1.15, length: 1.6, folds: 7, trim: 0.1 },
    },
    canopy: {
      about: 'A broad teal canvas canopy folds flat down over the steps in wide pleats with a gold hem.',
      colors: ['#5fc4bf', '#1c4553', '#f6cf7a', '#e8fff9'],
      parts: { silk: { rotation: 0.34 }, embroidery: { rotation: 0.34 } },
      params: { height: 1.15, length: 2.8, bounce: 0.16, lag: 1.31, folds: 8, trim: 0.15, beat: 0.44 },
    },
  },
  build, reduced: build,
});
