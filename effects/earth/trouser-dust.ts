import { defineEffect, keys } from '../../core/index.ts';
import { dustCarrier } from '../../shapes/dust-carrier.ts';

export default defineEffect({
  id: 'earth.trouser-dust',
  title: 'Pale dust falling from trousers',
  category: 'earth',
  use: 'Place at the centre of a pair of trousers as a quick shake spills powder from both cuffs.',
  find: {
    en: ['pale dust falling from trouser', 'powder shaken from pants', 'dusty trouser cuffs', 'chalk sifting out of pant legs'],
    zh: ['裤脚落下浅色灰尘', '抖落裤腿上的粉尘', '裤边掉粉'],
  },
  events: ['land', 'footstep'],
  timing: 'once',
  duration: 1.5,
  center: [0, -0.67],
  extent: 1.64,
  extentMax: 2.25,
  kind: 'grains',
  objects: ['source'],
  params: {
    count: { default: 62, min: 28, max: 100, about: 'Number of pale grains loosened in the shake.' },
    grain: { default: 0.053, min: 0.035, max: 0.082, about: 'Radius of a typical dust grain.' },
    scatter: { default: 0.73, min: 0.28, max: 1.24, about: 'Sideways speed of the loosest powder.' },
    weight: { default: 4.2, min: 2.6, max: 5.2, about: 'Acceleration of the falling grit.' },
    release: { default: 0.43, min: 0.2, max: 0.59, about: 'Seconds for the hems to shake free of dust.' },
    cloud: { default: 0.14, min: 0.085, max: 0.22, about: 'Width of the crumbling puffs under the hems.' },
    width: { default: 0.81, min: 0.62, max: 1.02, about: 'Size of the source and spacing of the streams.' },
    claws: { default: 0, min: 0, max: 1, about: 'Choose turned-up cuffs at 0 or hooked claws at 1.' },
  },
  variants: {
    claws: { about: 'Three curled talons shed fine pale dust after a dig.', params: { claws: 1, scatter: 0.46, count: 78 }, colors: ['#977c65', '#463849', '#ddc097', '#fff4db'] },
    desert: { about: 'Wide cuffs scatter a heavy shower of ochre sand.', colors: ['#bc6b35', '#643945', '#e9a64d', '#ffe5b6'], params: { width: 1, weight: 5, scatter: 1.2, grain: 0.076, release: 0.26 } },
    flour: { about: 'A slow floury spill hangs in soft clumps below a baker’s trousers.', colors: ['#7e98b5', '#41425a', '#c4dbde', '#fffdec'], speed: 0.78, params: { cloud: 0.21, weight: 2.7, count: 38, release: 0.58 } },
    tins: { about: 'Three rims shake loose pale grey dust in a slow fall, with no trouser legs drawn.', colors: ['#a9a596', '#57534c', '#e2dcc8', '#fffbee'], params: { claws: 1, width: 0.86, count: 90, grain: 0.05, scatter: 0.66, weight: 3.2, cloud: 0.15, release: 0.5 }, parts: { source: { off: true }, crumbs: { off: true } } },
  },
  build(fx) {
    const { width, count, grain, scatter, weight, cloud, release, claws } = fx.p;
    const toes = claws >= 0.5;
    const outlets = toes ? [-0.55, -0.08, 0.4] : [-0.42, 0.42];
    const flat = fx.look.solid > 0;
    const amount = fx.intensity / outlets.length;
    const shake = keys([0, 0], [0.15, 0.096], [0.37, -0.09], [0.64, 0.053], [1, 0]);
    const hold = release + 0.48;
    fx.shape(dustCarrier, {
      name: 'source', dur: hold, size: width, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: keys([0, 0.78], [0.08, 1], [release / hold, 1], [1, 0]),
      p: { claws, flick: u => shake(Math.min(1, u * hold / release)) },
    });
    for (const outlet of outlets) {
      const x = outlet * width;
      const y = width * (toes ? (Math.abs(outlet) < 0.1 ? -0.76 : -0.64) : -0.84);
      const span = width * (toes ? 0.06 : 0.19);
      const from = { shape: 'line' as const, from: [x - span, y] as [number, number], to: [x + span, y] as [number, number] };
      fx.sprites({
        name: 'powder', sprite: 'puff', from, count: 15 * amount, emit: release, life: [0.38, 0.71],
        speed: [0.12 * scatter, scatter], gravity: weight * 0.68, size: [cloud * 0.5, cloud],
        sizeOver: keys([0, 0.23], [0.35, 1], [0.65, 1.24], [1, 0]), alpha: flat ? 0.5 : 0.66,
        color: ['core', 'accent', 'accent'], glow: 0,
      });
      fx.sprites({
        name: 'grains', sprite: 'mote', from, count: count * amount, emit: release, life: [0.53, 0.86],
        speed: [0.08, scatter], gravity: weight, size: [grain * 0.65, grain * (flat ? 1.28 : 1.72)],
        sizeOver: keys([0, 0.5], [0.16, 1], [0.61, 0.9], [1, 0]), color: ['core', 'core', 'accent'], glow: 0,
      });
      fx.sprites({
        name: 'crumbs', sprite: 'shard', from, count: 12 * amount, emit: release * 0.72, life: [0.48, 0.75],
        speed: [0.22, scatter * 1.12], gravity: weight * 1.24, size: [grain, grain * 1.55],
        sizeOver: keys([0, 0.83], [0.37, 1], [1, 0]), color: ['accent', 'core', 'primary'], glow: 0,
      });
    }
    fx.sound('whoosh', { volume: 0.2 });
  },
});
