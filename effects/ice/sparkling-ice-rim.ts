import { defineEffect, keys, TAU } from '../../core/index.ts';
import { iceBevel, iceCatch } from '../../shapes/sparkling-ice-rim.ts';

export default defineEffect({
  id: 'ice.sparkling-ice-rim',
  title: 'Sparkling ice rim shedding flakes',
  category: 'ice',
  use: 'Centre on a frozen target or round opening as a ring of frost catches the light and sheds icy flakes.',
  find: {
    en: ['sparkling ice rim shedding flakes', 'glittering frost edge', 'ice ring flaking away', 'twinkling frozen border', 'snow falling from an icy halo'],
    zh: ['闪闪发光的冰环飘落冰屑', '冰霜边缘闪光', '冰圈剥落', '冰晶光环', '霜花飘落'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.25, center: [0, -0.32], extent: 2.65, extentMax: 3.35,
  kind: 'rim', objects: [], elemental: true,
  params: {
    radius: { default: 1.18, min: 0.78, max: 1.58, about: 'Radius of the frozen lip around the target.' },
    width: { default: 0.13, min: 0.08, max: 0.17, about: 'Thickness of the bevel relative to its drawing box.' },
    cuts: { default: 35, min: 18, max: 54, about: 'Number of crystal faces around the edge.' },
    relief: { default: 0.92, min: 0.32, max: 1.23, about: 'How far the pointed facets reach beyond the lip.' },
    glints: { default: 18, min: 8, max: 32, about: 'Number of reflections that wink on along the rim.' },
    shine: { default: 0.34, min: 0.20, max: 0.46, about: 'Length of the rays on each reflection.' },
    flakes: { default: 54, min: 22, max: 100, about: 'Number of flakes that come loose from the rim.' },
    flakeSize: { default: 0.088, min: 0.043, max: 0.11, about: 'Half-width of the largest falling flakes.' },
    speed: { default: 1.08, min: 0.35, max: 1.48, about: 'Outward speed as flakes break free before falling.' },
  },
  variants: {
    hoarfrost: { about: 'Fine needles and a slow dusting of powder for a delicate frost enchantment.', params: { cuts: 54, width: 0.086, flakeSize: 0.043, flakes: 94, speed: 0.38 }, speed: 0.78 },
    floes: { about: 'A heavy lip breaks into large chips around a frozen barrier.', params: { cuts: 19, width: 0.17, relief: 1.2, flakes: 36, flakeSize: 0.092, speed: 1.06 }, scale: 1.16 },
    moonlight: { about: 'Long silver glints play over violet ice for a moonlit spell.', colors: ['#988bff', '#4935b9', '#98ecff', '#f4fcff'], params: { glints: 30, shine: 0.36, flakes: 26, relief: 0.45 } },
    backlit: { about: 'Blue glass lit from behind glows at the rim while fine frost falls away.', colors: ['#0080ff', '#0a3bd0', '#9be9ff', '#f2fcff'], params: { radius: 1.24, width: 0.16, cuts: 42, relief: 0.6, glints: 32, shine: 0.46, flakes: 100, flakeSize: 0.1, speed: 0.8 }, glow: 2.5, intensity: 1.3 },
  },
  build(fx) {
    const { radius, width, cuts, relief, glints, shine, flakes, flakeSize, speed } = fx.p as Record<
      'radius' | 'width' | 'cuts' | 'relief' | 'glints' | 'shine' | 'flakes' | 'flakeSize' | 'speed', number>;
    const phase = fx.rand.range(0, TAU);
    const box = radius / 0.685;
    const freeze = keys([0, 0], [0.06, 0.78], [0.15, 1], [0.68, 1], [0.8, 0.82], [0.93, 0.36], [1, 0]);
    fx.shape(iceBevel, {
      name: 'rim', dur: 1.88, size: box, rot: phase,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.14,
      p: { cuts: Math.round(cuts), width, relief, phase, freeze },
    });

    const scale = flakeSize * (fx.look.solid > 0 ? 0.94 : 1.52);
    const peel = keys([0, 0], [0.14, 0.86], [0.49, 1], [0.75, 0.84], [1, 0]);
    fx.sprites({
      name: 'flakes', sprite: 'diamond', at: 0.14, emit: 1.36, count: flakes * fx.intensity,
      from: { shape: 'ring', r: radius + box * width * 0.44 }, life: [0.42, 0.7],
      speed: [speed * 0.65, speed], spread: 0.46, drag: 0.85, gravity: 3.45,
      size: [scale * 0.62, scale], aspect: [1, 1.75], rot: [0, TAU], spin: [-5, 5],
      sizeOver: peel, color: ['accent', 'core', 'primary'], glow: 0.28,
    });
    fx.sprites({
      name: 'powder', sprite: 'mote', at: 0.33, emit: 1.31, count: flakes * 1.25 * fx.intensity,
      from: { shape: 'ring', r: radius }, life: [0.25, 0.52], gravity: 2.15, drag: 1.6,
      speed: [speed * 0.56, speed * 1.45], spread: 0.62, size: [scale * 0.24, scale * 0.5],
      sizeOver: peel, color: ['core', 'accent'], glow: 0.62,
    });

    // Stride across the circle so consecutive reflections catch distant facets.
    const count = Math.max(1, Math.round(glints * Math.sqrt(fx.intensity)));
    const wink = keys([0, 0], [0.28, 1], [0.46, 0.92], [0.72, 0.45], [1, 0]);
    for (let i = 0; i < count; i++) {
      const a = phase + i * 2.4 + fx.rand.range(-0.18, 0.18);
      const r = radius + box * width * fx.rand.range(-0.28, 0.46);
      const size = shine * fx.rand.range(0.58, 1.27);
      fx.shape(iceCatch, {
        name: 'glints', pos: [Math.cos(a) * r, Math.sin(a) * r],
        at: 0.07 + 1.42 * (i + fx.rand.next()) / count, dur: fx.rand.range(0.24, 0.41),
        size: u => size * wink(u), rot: u => 0.34 * u - 0.17, color: 'core', color2: 'primary', glow: 0.9,
      });
    }
    fx.sound('sparkle', { at: 0.1, volume: 0.33, pitch: 1.24 });
    fx.sound('sparkle', { at: 1.31, volume: 0.17, pitch: 1.55 });
  },
});
