import { defineEffect, keys } from '../../core/index.ts';
import { hedgeSprigs } from '../../shapes/hedge-sprigs.ts';

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function rustle(fx: Brush, calm: boolean) {
  const p = fx.p as Record<'crossing' | 'shoots' | 'leafSize' | 'bend' | 'flutter' | 'wake' | 'thickness' | 'clippings', number>;
  const k = Math.sqrt(fx.intensity);
  const travel = p.crossing;
  const open = keys([0, 0], [0.08, 0.94], [0.14, 1], [0.71, 1], [0.82, 0.88], [0.95, 0]);
  for (let row = 0; row < 2; row++) {
    const zBack = row ? 0.04 * k : -0.22 * k;
    const zFront = row ? 0.18 * k : -0.08 * k;
    const sprigP = {
      row, open, span: 0.65, count: Math.round(p.shoots), leaf: p.leafSize,
      bend: p.bend * (calm ? 0.18 : 1), travel, flutter: calm ? 0.46 : p.flutter,
    };
    const alpha = keys([0, 0], [0.06, 1], [0.84, 1], [0.95, 0]);
    // Upright rear shrub layer gives the hedge real depth from oblique angles while 2D stays crisp.
    fx.shape(hedgeSprigs, {
      name: row ? 'lowerLeaves' : 'crown', facing: 'upright', pos: [0, 0, zBack], dur: 1.4, size: 2.35 * k,
      color: 'secondary', color2: 'secondary', color3: row ? 'primary' : 'secondary',
      glow: 0, alpha, p: sprigP,
    });
    fx.shape(hedgeSprigs, {
      name: row ? 'lowerLeaves' : 'crown', facing: 'upright', pos: [0, 0, zFront], dur: 1.4, size: 2.35 * k,
      color: 'secondary', color2: row ? 'accent' : 'primary', color3: row ? 'primary' : 'accent',
      glow: 0, alpha, p: sprigP,
    });
  }

  // A narrow pressure front skims the crown; two shorter wakes curl back around the hedge in 3D.
  for (let j = 0; j < 3; j++) {
    const lag = j * 0.043;
    const length = (j === 0 ? 0.42 : 0.28) * p.wake;
    const start = 0.055 + lag;
    const span = travel + 0.16;
    fx.ribbon({
      name: 'breeze', at: start * 1.4, dur: span * 1.4,
      color: j === 1 ? ['secondary', 'primary', 'accent'] : ['primary', 'core', 'core'],
      glow: 0.35,
      width: u => k * p.thickness * (j ? 0.6 : 1) * Math.sin(Math.PI * u) ** 0.65,
      taper: s => Math.sin(Math.PI * s) ** 0.7,
      path(s, u): [number, number, number] {
        const front = (u * span - 0.03) / travel;
        const phase = (calm ? 0.5 + (front - 0.5) * 0.35 : front) - (1 - s) * length - lag;
        // Compress the ends of the stroke as it enters and leaves the hedge.
        const x = 0.5 + 0.705 * Math.tanh((phase - 0.5) * 1.76);
        const y = 0.53 + (j === 1 ? 0.23 : j === 2 ? -0.38 : 0);
        const z = j === 1
          ? -0.26 * k + 0.14 * k * Math.cos(4.2 * x)
          : j === 2
            ? 0.26 * k + 0.12 * k * Math.sin(4.5 * x + 1)
            : 0.08 * k + 0.14 * k * Math.sin(s * Math.PI);
        return [k * (x - 0.5) * 3.06, k * (y + 0.15 * Math.sin(7 * x + j) + 0.14 * Math.sin(s * 4.8)), z];
      },
    });
  }
  for (let i = 0; i < 3; i++) {
    fx.sprites({
      name: 'clippings', at: (0.12 + travel * (0.19 + i * 0.28)) * 1.4,
      sprite: 'shard', count: p.clippings * fx.intensity / 3,
      from: { shape: 'point' }, life: [0.28, 0.51],
      dir: 1.08, spread: 0.54, speed: [2.2 * k, 3.6 * k], drag: 1.7, gravity: 6 * k,
      size: [0.05 * k, 0.085 * k], aspect: [1.5, 2.3], spin: [-10, 10],
      sizeOver: keys([0, 0], [0.13, 1], [0.57, 0.87], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.08,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * k * (0.3 + 0.7 * p.u) + (i === 1 ? -0.1 : 0.08) * k,
    });
  }
  fx.sound('whoosh', { at: 0.08, volume: 0.34 });
}

export default defineEffect({
  id: 'wind.hedge-ripple', title: 'Wind rippling through a hedge', category: 'wind',
  use: 'Place at the centre of a hedge when a passing gust shakes the leaves from left to right.',
  find: {
    en: ['air ripple shaking hedge leaves', 'breeze rustling a bush', 'gust through shrubbery', 'wind bending foliage', 'hedgerow shiver'],
    zh: ['气流掠过树篱', '风吹灌木', '枝叶颤动', '树叶沙沙作响'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.4, extent: 2.42, extentMax: 2.55,
  kind: 'wave', objects: ['crown', 'lowerLeaves'], elemental: true,
  params: {
    shoots: { default: 7, min: 5, max: 9, about: 'Number of leaf clusters along the crown.' },
    leafSize: { default: 1, min: 0.8, max: 1.15, about: 'Length and breadth of the individual sprigs.' },
    crossing: { default: 0.48, min: 0.38, max: 0.59, about: 'Fraction of the play taken to cross the hedge.' },
    bend: { default: 0.84, min: 0.35, max: 1.25, about: 'How far each shoot folds under the gust.' },
    flutter: { default: 1, min: 0.72, max: 1.42, about: 'Speed of the elastic rebound after the gust.' },
    thickness: { default: 0.13, min: 0.07, max: 0.21, about: 'Width of the leading wind stroke.' },
    wake: { default: 1, min: 0.62, max: 1.3, about: 'Length of the tapered air trails.' },
    clippings: { default: 9, min: 4, max: 18, about: 'How many leaf tips shake loose.' },
  },
  variants: {
    boxwood: { about: 'A dense garden hedge ripples gently in a light wind.', colors: ['#56b864', '#164e47', '#c8ed61'], params: { shoots: 9, bend: 0.47, clippings: 4, crossing: 0.57 } },
    autumn: { about: 'A brisk gust strips copper leaves from a loose row of bushes.', colors: ['#e46a24', '#832f3a', '#ffd762'], params: { shoots: 5, clippings: 18, bend: 1.2, wake: 1.18 } },
    slipstream: { about: 'A fast silver wake flattens the top of a frosted hedge.', colors: ['#7ddae5', '#24557e', '#dff9ff'], speed: 1.25, params: { crossing: 0.38, bend: 1.23, thickness: 0.21, wake: 1.28, clippings: 15 } },
    thistle: { about: 'A long rolling gust bows a dense hillside patch of purple thistles, shaking straw-coloured seed loose.', colors: ['#9b52e6', '#2f6040', '#f2cf78'], saturation: 1.15, speed: 0.9, params: { shoots: 9, leafSize: 1.15, crossing: 0.59, bend: 1.18, flutter: 1.38, thickness: 0.21, wake: 1.3, clippings: 15 } },
    clover: { about: 'A quick bright ripple sweeps a low patch of clover with pale blossom tips.', colors: ['#7ce06c', '#1d6b3f', '#ffe0ea'], saturation: 1.08, speed: 1.15, params: { shoots: 9, leafSize: 0.8, crossing: 0.52, bend: 0.62, flutter: 1.42, thickness: 0.1, wake: 0.65, clippings: 4 } },
  },
  build(fx) { rustle(fx, false); },
  reduced(fx) { rustle(fx, true); },
});
