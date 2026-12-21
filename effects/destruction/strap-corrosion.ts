import { defineEffect, fall, keys } from '../../core/index.ts';
import { strapCorrosion } from '../../shapes/strap-corrosion.ts';

export default defineEffect({
  id: 'destruction.strap-corrosion',
  title: 'Orange corrosion creeping along straps',
  category: 'destruction',
  use: 'Center on a set of fastenings as rust eats from the keepers toward the punched ends.',
  find: {
    en: ['orange corrosion creeping along straps', 'rust spreading down metal bands', 'pitted belt straps', 'oxidation along fastenings'],
    zh: ['橙色锈蚀沿绑带蔓延', '金属带生锈', '皮带腐蚀', '带扣锈斑'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 3, extent: 2.65, extentMax: 3.45,
  kind: 'creep', objects: ['straps'],
  params: {
    length: { default: 4.5, min: 3.6, max: 5.6, about: 'Length of each band in units.' },
    width: { default: 0.43, min: 0.31, max: 0.55, about: 'Width of the punched webbing.' },
    gap: { default: 0.34, min: 0.17, max: 0.61, about: 'Clear space between adjacent straps.' },
    slant: { default: 0.28, min: -0.45, max: 0.6, about: 'Angle of the bands in radians.' },
    travel: { default: 1.72, min: 1.05, max: 1.95, about: 'Seconds for the rust to traverse a strap.' },
    grain: { default: 1, min: 0.56, max: 1.65, about: 'Frequency of the mottling and chipped edges.' },
    bite: { default: 0.6, min: 0.16, max: 1, about: 'How much of the oxide breaks into deep pits.' },
    crumbs: { default: 4, min: 2, max: 8, about: 'Loose flakes shed at each break in the crust.' },
  },
  variants: {
    iron: { about: 'Wide iron ties with coarse, dark orange scale for heavy cargo.', colors: ['#e76c22', '#562c24', '#ffac46'], params: { width: 0.55, grain: 0.6, slant: 0, bite: 0.92 } },
    verdigris: { about: 'Fine green oxidation creeps down narrow copper bindings.', colors: ['#379782', '#553b32', '#8de6ba'], params: { width: 0.32, slant: -0.36, grain: 1.5, travel: 1.93 } },
    brittle: { about: 'Fast decay sends a shower of chips off tightly spaced bands.', params: { travel: 1.08, gap: 0.18, bite: 1, crumbs: 8, slant: 0.56 } },
  },
  build(fx) {
    const { length, width, gap, slant, travel, grain, bite, crumbs } = fx.p as Record<
      'length' | 'width' | 'gap' | 'slant' | 'travel' | 'grain' | 'bite' | 'crumbs', number>;
    const hw = length / 1.88;
    const hh = width / 1.24;
    const cos = Math.cos(slant), sin = Math.sin(slant);
    const close = keys([0, 0], [0.055, 1], [0.8, 1], [0.91, 0.48], [0.975, 0]);
    const retract = keys([0, hw], [0.82, hw], [0.91, hw * 0.78], [0.975, 0]);
    const tinted = fx.recoloured('oxide');
    for (let i = 0; i < 3; i++) {
      const offset = (i - 1) * (gap + width);
      const shift = fx.rand.range(-0.12, 0.12);
      const x = shift * cos - offset * sin;
      const y = shift * sin + offset * cos;
      const delay = 0.065 + 0.105 * (2 - i) + fx.rand.range(0, 0.055);
      const salt = fx.rand.range(2, 46);
      const front = (u: number) => {
        const t = Math.max(0, Math.min(1, (u * 3 - delay) / travel));
        return -1.14 + 2.28 * (t + 0.025 * Math.sin(15 * t + salt) * Math.sin(t * Math.PI));
      };
      const p = { front, grain, bite, salt, gauge: hw / hh };
      const layer = { pos: [x, y] as [number, number], rot: slant, dur: 3,
        size: [(u: number) => 1.16 * retract(u), (u: number) => 1.16 * hh * close(u)] as const, glow: 0 };
      fx.shape(strapCorrosion, { ...layer, name: 'straps', color: 'secondary', color2: fx.recoloured('straps') ? 'primary' : 'core', color3: 'accent', p: { ...p, coat: 0 } });
      fx.shape(strapCorrosion, { ...layer, name: 'oxide', color: tinted ? 'secondary' : 'bad',
        color2: tinted ? 'primary' : 'gold', color3: tinted ? 'accent' : 'core', p: { ...p, coat: 1, patina: tinted ? 1 : 0 } });
      fx.shape(strapCorrosion, { ...layer, name: 'pits', color: 'secondary', color2: 'accent', p: { ...p, coat: 2 } });
      for (let j = 0; j < 4; j++) {
        const t = 0.18 + j * 0.2 + fx.rand.range(-0.04, 0.04);
        const along = hw * (2.28 * t - 1.14);
        fx.sprites({ name: 'flakes', sprite: 'shard', at: delay + t * travel + 0.07, emit: 0.105,
          from: { shape: 'point', at: [x + along * cos + width * sin * 0.49, y + along * sin - width * cos * 0.49] },
          count: crumbs * fx.intensity, life: [0.28, 0.48], size: [0.13 * width, 0.22 * width],
          sizeOver: fall(0.34), speed: [0.35, 1.05], spin: [-8, 8], gravity: 6.8,
          color: fx.recoloured('flakes') ? ['accent', 'primary', 'secondary'] : ['gold', 'bad'], glow: 0 });
      }
    }
    fx.sound('hit', { at: 0.14, pitch: 0.72, volume: 0.15 });
    fx.sound('hit', { at: travel * 0.67, pitch: 1.42, volume: 0.09 });
  },
});
