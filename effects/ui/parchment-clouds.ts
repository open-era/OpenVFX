import { defineEffect, ease } from '../../core/index.ts';
import { cloudBrocade, cloudParchment } from '../../shapes/parchment-clouds.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'ui.parchment-clouds',
  title: 'Cloud motifs on parchment',
  category: 'ui',
  use: 'Play at the centre of a scroll when a map or chapter is unlocked and curling clouds appear in the paper.',
  find: {
    en: ['cloud motifs emerge from parchment', 'decorative cloud pattern', 'ink clouds on a scroll', 'auspicious cloud ornament', 'painted paper reveal'],
    zh: ['羊皮纸上浮现祥云纹', '卷轴展开', '如意云纹', '祥云图案显现', '纸上云纹'],
  },
  events: ['level.start', 'level.complete'],
  timing: 'once', duration: 2.4, extent: 2.2, extentMax: 2.9,
  kind: 'trace', objects: ['parchment'],
  params: {
    radius: { default: 2.1, min: 1.4, max: 2.75, about: 'Half width of the scroll including its finials.' },
    crest: { default: 0.65, min: 0.47, max: 0.73, about: 'Size of the centre cloud relative to the page.' },
    satellites: { default: 2, min: 1, max: 4, about: 'Number of smaller cloud stamps around the crest.' },
    curl: { default: 1, min: 0.74, max: 1.36, about: 'Tightness of the spiral inside each cloud.' },
    stroke: { default: 0.052, min: 0.031, max: 0.077, about: 'Brush width along the scallops and inner coils.' },
    drawTime: { default: 0.69, min: 0.38, max: 1.05, about: 'Seconds for the brush to cross the main cloud.' },
    grain: { default: 0.18, min: 0.04, max: 0.38, about: 'Contrast of the fibres and mottling in the paper.' },
  },
  variants: {
    cinnabar: { about: 'A large red seal and one companion cloud on warm paper.', colors: ['#ce4230', '#722c24', '#f2c46e', '#fff1c4'], params: { satellites: 1, crest: 0.72, stroke: 0.071 } },
    porcelain: { about: 'Four fine blue clouds around a tight central spiral for a chapter heading.', colors: ['#287db4', '#163467', '#88d3dc', '#fbf4da'], params: { satellites: 4, crest: 0.55, curl: 1.28, stroke: 0.034 } },
    quickStamp: { about: 'A small, brisk impression for a reward notification.', scale: 0.74, speed: 1.45, params: { drawTime: 0.4, satellites: 2, curl: 0.78 } },
    photoPrint: { about: 'Silver-grey clouds develop slowly on bright photographic paper with coarse film grain.', speed: 0.85, params: { drawTime: 1.02, grain: 0.36, satellites: 2, crest: 0.66, stroke: 0.058 }, colors: ['#45474a', '#85878a', '#e8e7e3', '#fbfbf8'] },
  },
  build(fx) {
    const { radius, crest, satellites, curl, stroke, drawTime, grain } = fx.p as Record<
      'radius' | 'crest' | 'satellites' | 'curl' | 'stroke' | 'drawTime' | 'grain', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const side = Math.sin(phase) < 0 ? -1 : 1;
    const roll = (u: number) => smooth(u / 0.19) * smooth((0.955 - u) / 0.2);
    const tuck = (u: number) => smooth(u / 0.07) * smooth((0.965 - u) / 0.095);
    fx.shape(cloudParchment, {
      name: 'parchment', dur: fx.duration, size: u => size * tuck(u),
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: { open: roll, grain, phase },
    });
    const count = Math.round(satellites);
    for (let i = 0; i <= count; i++) {
      const main = i === 0;
      const row = i % 2 === 1 ? 1 : -1;
      const hand = row * side * (i > 2 ? -1 : 1);
      const x = main ? 0 : hand * (0.352 + 0.035 * Math.sin(fx.rand.angle()));
      const y = main ? 0 : row * (0.358 + 0.013 * Math.cos(fx.rand.angle()));
      const span = main ? crest : 0.295 + 0.022 * Math.sin(fx.rand.angle());
      const start = main ? 0.29 : 0.46 + 0.128 * i;
      const finish = main ? 1.99 : 1.88 - 0.04 * i;
      const dur = finish - start;
      const draw = drawTime * (main ? 1 : 0.58);
      fx.shape(cloudBrocade, {
        name: main ? 'crest' : 'flourishes', at: start, dur,
        pos: [x * size, y * size], size: size * span, glow: 0,
        color: main ? 'primary' : 'secondary', color2: 'core', color3: main ? 'secondary' : 'primary',
        p: { facing: main ? side : hand, phase: phase + i, line: stroke, curl,
          reveal: u => smooth(u * dur / draw) * smooth((1 - u) * dur / (main ? 0.38 : 0.26)) },
      });
    }
    fx.sound('sweep', { volume: 0.32, pitch: 0.86 });
    fx.sound('sweep', { at: 0.29, volume: 0.16, pitch: 1.35 });
  },
});
