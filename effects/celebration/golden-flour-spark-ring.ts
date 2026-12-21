import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'celebration.golden-flour-spark-ring',
  title: 'Golden flour spark ring',
  category: 'celebration',
  use: 'Centre on a finished pastry when a perfect bake scores a bonus, leaving the pastry visible through the flour.',
  find: {
    en: ['golden flour spark ring', 'baking bonus', 'flour dust burst', 'powdered sugar halo', 'gold sparks and flour', 'perfect bake'],
    zh: ['金色面粉火花环', '烘焙奖励', '面粉飞扬', '糖粉光环', '完美烘焙'],
  },
  events: ['score.gain'],
  timing: 'once', duration: 0.95, extent: 2.3, extentMax: 3.15,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.5, about: 'Radius of the open gold rim in units.' },
    width: { default: 0.09, min: 0.045, max: 0.16, about: 'Thickness of the rim relative to its radius.' },
    flour: { default: 46, min: 18, max: 78, about: 'Number of soft flour clumps in the wreath.' },
    puff: { default: 0.19, min: 0.11, max: 0.27, about: 'Half size of the largest flour clump in units.' },
    grains: { default: 115, min: 45, max: 200, about: 'How many fine grains scatter past the edge.' },
    sparks: { default: 26, min: 10, max: 48, about: 'Number of gold streaks thrown out through the flour.' },
    speed: { default: 9, min: 5, max: 12, about: 'Fastest spark launch speed in units per second.' },
    glint: { default: 0.16, min: 0.09, max: 0.24, about: 'Half size of the brightest glints in the settling powder.' },
  },
  variants: {
    dusting: { about: 'A small ring with fine flour and a few short sparks for a single cookie.',
      params: { radius: 0.75, width: 0.055, puff: 0.12, sparks: 12, speed: 5.5 }, speed: 1.25 },
    sugar: { about: 'A thick, slow halo of pink and white sugar for frosted treats.',
      colors: ['#ff86ad', '#fff1df', '#ffc8d9', '#ffffff'], params: { flour: 70, puff: 0.25, grains: 175, sparks: 14 }, speed: 0.8 },
    grandPrize: { about: 'A broad double handful of gold sparks with large glints for a winning bake.',
      params: { radius: 1.4, width: 0.14, sparks: 46, speed: 11.5, glint: 0.23, flour: 32 }, glow: 1.3 },
  },
  build(fx) {
    const { radius, width, flour, puff, grains, sparks, speed, glint } = fx.p as Record<
      'radius' | 'width' | 'flour' | 'puff' | 'grains' | 'sparks' | 'speed' | 'glint', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const turn = fx.rand.angle();
    const flat = fx.look.solid > 0;
    const cloud = puff * k * (flat ? 0.86 : 1.55);
    const star = glint * k * (flat ? 1 : 1.65);
    const pale = fx.look.backdrop === 'light' ? 'gold' : 'core';

    // The rim lies flat as a golden halo around the pastry, races out through the launch circle, then disappears into the flour.
    fx.shape(ring, {
      name: 'rim', dur: 0.4, size: 1.2 * r, glow: 0.52, pos: [0, 0, 0], facing: 'floor',
      color: 'gold', color2: fx.recoloured('rim') ? 'accent' : pale,
      p: { radius: ramp(0.39, 0.84, ease.outExpo), width: ramp(width, 0, ease.out), bloom: 0.18 },
      alpha: fall(0.44),
    });
    fx.sprites({
      name: 'flour', sprite: 'puff', at: 0.035, emit: 0.1, count: flour * fx.intensity,
      from: { shape: 'ring', r: 0.73 * r }, spread: 0.6, speed: [1.1 * r, 2.8 * r], drag: 5.6, gravity: 1.8,
      life: [0.4, 0.73], size: [cloud * 0.56, cloud], spin: [-2.4, 2.4],
      depthOffset: p => (p.r[3] - 0.5) * 1.55 * k * (0.35 + 0.65 * p.u) + Math.sin(Math.atan2(p.y, p.x) + turn) * 0.42 * r * k,
      sizeOver: keys([0, 0.22], [0.26, 1], [0.55, 0.92], [1, 0]), alphaOver: fade(0.08, 0.68),
      color: fx.recoloured('flour') ? ['core', 'secondary', 'secondary'] : [pale, pale, 'gold'],
      alpha: flat ? 0.82 : 0.92, glow: 0,
    });
    fx.sprites({
      name: 'grains', sprite: 'mote', at: 0.065, emit: 0.15, count: grains * fx.intensity,
      from: { shape: 'ring', r: 0.78 * r }, speed: [0.55 * r, 4.2 * r], spread: 1.35, drag: 4, gravity: 2.5,
      life: [0.28, 0.68], size: [0.018 * k, 0.052 * k], sizeOver: fall(0.46), alphaOver: fade(0.08, 0.47),
      depthOffset: p => (p.r[3] - 0.5) * 2.3 * k * p.u + Math.sin(Math.atan2(p.y, p.x) + turn) * 0.5 * r * k,
      color: fx.recoloured('grains') ? ['secondary', 'accent'] : [pale, 'gold'], glow: 0.12,
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.02, count: sparks * fx.intensity, emit: 0.085,
      from: { shape: 'ring', r: 0.78 * r }, speed: [speed * 0.6 * k, speed * k], drag: 5, gravity: 2.8,
      life: [0.24, 0.46], size: [0.048 * k, 0.09 * k], aspect: [2.5, 4.8], sizeOver: fall(0.19),
      depthOffset: p => (p.r[3] - 0.5) * 2.2 * k * (0.3 + 0.7 * p.u) + Math.sin(Math.atan2(p.y, p.x) + turn) * 0.36 * r * k,
      color: fx.recoloured('sparks') ? ['core', 'accent', 'primary'] : [pale, 'gold', 'gold'], glow: 0.84,
    });
    // Short arcs keep the late twinkles spaced apart even in a sparse burst.
    for (let i = 0; i < 5; i++) {
      const a = turn + i * Math.PI * 0.8;
      fx.sprites({
        name: 'glints', sprite: 'flare', at: 0.14 + i * 0.063, count: fx.intensity, life: 0.34,
        from: { shape: 'arc', r: 1.14 * r, a0: a, a1: a + 0.38 }, speed: [0.4, 1.15], drag: 2, gravity: 1.4,
        size: [star * 0.8, star], sizeOver: keys([0, 0], [0.22, 1], [0.55, 0.73], [1, 0]),
        depthOffset: p => Math.sin(a) * 0.4 * r * k + (i - 2) * 0.07 * r * k + (p.r[3] - 0.5) * 0.14 * r * k * p.u,
        color: fx.recoloured('glints') ? ['accent', 'primary'] : ['gold', pale, 'gold'], glow: 0.78,
      });
    }
    fx.sound('hit', { volume: 0.28, pitch: 1.55 });
  },
});
