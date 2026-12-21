import { defineEffect, ease, keys } from '../../core/index.ts';
import { steamRug, suctionFoot } from '../../shapes/carpet-steam-clean.ts';

export default defineEffect({
  id: 'ambient.carpet-steam-clean', title: 'Steam cleaning a faded carpet', category: 'ambient',
  use: 'Play at the centre of a worn rug when the player runs a steam extractor over it to bring back the colours.',
  find: {
    en: ['steam cleaning faded carpet colors', 'restore rug colours with steam', 'steam cleaner pass', 'revive a washed out carpet pattern'],
    zh: ['蒸汽清洗褪色地毯', '地毯恢复鲜艳色彩', '蒸汽洗地机', '清洁花纹地毯'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.6, extent: 2.65, extentMax: 3.3,
  kind: 'sweep', objects: ['carpet', 'extractor'],
  params: {
    length: { default: 2.12, min: 1.55, max: 2.65, about: 'Half length of the carpet including the fringe.' },
    breadth: { default: 1.48, min: 1.05, max: 1.88, about: 'Half width of the carpet and steam bar.' },
    motifs: { default: 3, min: 2, max: 5, about: 'Number of stepped medallions woven along the rug.' },
    wear: { default: 0.85, min: 0.42, max: 1, about: 'How much of the dye is hidden by dull pile before cleaning.' },
    travel: { default: 0.52, min: 0.39, max: 0.59, about: 'Fraction of the play taken by the cleaning stroke.' },
    count: { default: 9, min: 4, max: 16, about: 'Steam jets released across the mouth at each station.' },
    puff: { default: 0.25, min: 0.15, max: 0.36, about: 'Radius of the largest rolling puff of vapour.' },
    lift: { default: 6, min: 2, max: 9, about: 'Buoyant acceleration of steam above the pile.' },
  },
  variants: {
    runner: { about: 'A quick pass over a long narrow runner with five little diamonds.', params: { length: 2.6, breadth: 1.05, motifs: 5, travel: 0.41, count: 5 } },
    deepClean: { about: 'Heavy vapour lifts a dense veil of grime from two large medallions.', params: { wear: 1, motifs: 2, count: 15, puff: 0.34, travel: 0.59 }, hue: 62 },
    delicate: { about: 'A small silk rug gets a light rinse with fine low mist.', params: { length: 1.62, breadth: 1.22, wear: 0.5, lift: 2.8, puff: 0.16 }, colors: ['#e96863', '#432545', '#f3bd64'] },
  },
  build(fx) {
    const { length, breadth, motifs, wear, travel, count, puff, lift } = fx.p as Record<
      'length' | 'breadth' | 'motifs' | 'wear' | 'travel' | 'count' | 'puff' | 'lift', number>;
    const salt = fx.rand.range(1, 24);
    const start = 0.12;
    const end = start + travel;
    const fold = keys([0, 0.04], [0.065, 0.94], [0.1, 1], [0.8, 1], [0.86, 0.9], [0.96, 0]);
    const progress = (u: number) => Math.min(1, Math.max(0, (u-start)/travel));
    const front = (u: number) => {
      const v = progress(u);
      return fx.reduced ? -0.46 + 1.28*v : -0.94 + 1.9*(0.65*v + 0.35*ease.smooth(v));
    };
    const head = keys([0, 0], [0.05, 0], [start, 1], [end-0.06, 1], [end+0.025, 0]);
    const shoe = (u: number) => (0.22+0.1*breadth)*head(u);
    fx.shape(steamRug, {
      name: 'carpet', space: 'ground', size: [u => 1.12*length*fold(u), u => 1.12*breadth*fold(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { front, salt, wear, motifs: Math.round(motifs) },
    });
    fx.shape(suctionFoot, {
      name: 'extractor', space: 'ground', pos: u => [length*front(u)*fold(u)+0.53*shoe(u), 0],
      size: [shoe, u => breadth*head(u)], color: 'core', color2: 'secondary', color3: 'primary',
      p: { ports: Math.round(3+breadth*3) },
    });

    // Emit from three ports along the depth of the shoe; project their offsets onto the flat rug too.
    const stations = 10;
    const radius = 1.55*puff/(1+1.35*fx.look.solid);
    for (let i = 0; i < stations; i++) {
      const u = start + travel*(i+0.45)/stations;
      const x = length*front(u) - 0.09*shoe(u);
      for (const port of [-1, 0, 1]) {
        const row = port*0.56*breadth*head(u);
        fx.sprites({
          name: 'steam', at: u*fx.duration, emit: 0.45*travel*fx.duration/stations,
          sprite: 'puff', count: count*fx.intensity/3, life: [0.31, 0.56],
          from: { shape: 'disc', at: [x, row], r: 0.14*breadth },
          flight: { from3d: { shape: 'sphere', at: [x, 0.1, row], r: 0.12 }, flowZ: 0.32 },
          dir: 1.86, spread: 1.2, speed: [0.42, 1.05], drag: 1.2, gravity: -lift*(fx.reduced ? 0.36 : 1),
          wobble: { amp: fx.reduced ? 0.03 : 0.1, freq: 2.2 },
          size: [radius*0.68, radius], sizeOver: keys([0, 0.42], [0.22, 1.1], [0.61, 1.34], [1, 0]),
          color: ['primary', 'core', 'core', 'accent'], rot: [-3, 3], spin: [-1.8, 1.8],
          alphaOver: keys([0, 0.54], [0.12, 0.98], [0.52, 0.74], [1, 0]), glow: 0.07,
        });
      }
    }
    fx.sound('sweep', { at: start*fx.duration, volume: 0.44 });
  },
});
