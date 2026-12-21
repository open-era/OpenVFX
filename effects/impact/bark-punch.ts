import { defineEffect, keys } from '../../core/index.ts';
import { bruisedBark, wrappedFist } from '../../shapes/bark-punch.ts';

export default defineEffect({
  id: 'impact.bark-punch',
  title: 'Punch denting tree bark',
  category: 'impact',
  use: 'Place on the near edge of a tree trunk when a fist drives into the bark and leaves a splintered dent.',
  find: {
    en: ['denting tree bark punch', 'fist hits a tree', 'crushed bark', 'knuckle dent in wood', 'punching a trunk', 'splintering bark impact'],
    zh: ['拳击树干', '一拳打凹树皮', '树皮凹痕', '木屑飞溅', '拳头砸树'],
  },
  events: ['hit.heavy', 'hit.light'],
  timing: 'once', duration: 1, extent: 1.95, extentMax: 2.55,
  kind: 'deform', objects: ['bark', 'fist'], elemental: true,
  params: {
    depth: { default: 0.28, min: 0.14, max: 0.35, about: 'Depth of the crushed pocket as a fraction of the trunk half-height.' },
    span: { default: 0.33, min: 0.23, max: 0.44, about: 'Vertical spread of the dent across the bark.' },
    grain: { default: 8, min: 4, max: 13, about: 'Number of raised grain ridges across the trunk.' },
    fistSize: { default: 0.72, min: 0.52, max: 0.87, about: 'Size of the clenched fist and cuff in units.' },
    windup: { default: 0.18, min: 0.1, max: 0.28, about: 'Seconds from the first approach to knuckle contact.' },
    chips: { default: 15, min: 5, max: 28, about: 'Number of bark splinters thrown back at the punch.' },
    speed: { default: 4.2, min: 2.6, max: 5.8, about: 'Launch speed of the broken fibres in units per second.' },
  },
  variants: {
    tap: { about: 'A quick small jab scuffs the surface and lifts just a few flakes.',
      params: { depth: 0.14, span: 0.23, fistSize: 0.53, windup: 0.11, chips: 5, speed: 2.7 }, speed: 1.2 },
    oak: { about: 'A heavy strike buries the fist in coarse oak and sprays golden heartwood.',
      colors: ['#bd743c', '#48222a', '#ffcd76', '#fff1cf'], params: { depth: 0.35, span: 0.42, grain: 5, fistSize: 0.86, chips: 25, windup: 0.26 } },
    frostSplit: { about: 'Brittle frozen bark splits into fast flakes around a narrow blue notch.',
      colors: ['#69acdd', '#203d6e', '#adf5ff', '#ffffff'], params: { grain: 13, span: 0.24, speed: 5.8, chips: 27 }, speed: 0.85 },
    goldNotch: { about: 'A punch cuts a clean notch into green bamboo and the fresh notch lights up bright gold.',
      colors: ['#74a44a', '#2f4a26', '#ffd700', '#fff6b8'],
      parts: {
        dent: { colors: ['#ffd700', '#a86700', '#ffd700', '#fffbe0'], blend: 'add' },
        fist: { colors: ['#d09660', '#4d3526', '#e8c98a'] },
      },
      params: { depth: 0.28, span: 0.3, grain: 13, fistSize: 0.66, windup: 0.14, chips: 8, speed: 3.6 }, speed: 1.1 },
  },
  build(fx) {
    const { depth, span, grain, fistSize, windup, chips, speed } = fx.p as Record<
      'depth' | 'span' | 'grain' | 'fistSize' | 'windup' | 'chips' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 8;
    const calm = fx.reduced;
    const force = keys([0, 0], [windup, 0], [windup + 0.055, 1], [windup + 0.16, 0.77], [windup + 0.23, 0.82], [1, 0.82]);
    const radius = 1.82 * k;
    const retire = keys([0, 1], [0.72, 1], [0.86, 0.8], [0.96, 0], [1, 0]);
    const woodSize = (u: number) => radius * retire(u);
    const wood = {
      phase, span, grain, depth: (u: number) => depth * force(u),
      trim: keys([0, 0.32], [0.08, 0], [0.68, 0], [0.94, 0.96], [1, 1]),
    };
    fx.shape(bruisedBark, {
      name: 'bark', dur: 1, size: woodSize, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: wood,
    });
    fx.shape(bruisedBark, {
      name: 'bark', dur: 1, size: woodSize, color: 'secondary', glow: 0, p: { ...wood, grooves: 1 },
    });
    fx.shape(bruisedBark, {
      name: 'dent', at: windup, dur: 1 - windup, size: u => woodSize(windup + u * (1 - windup)),
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: { ...wood, cut: 1, depth: u => wood.depth(windup + u * (1 - windup)), trim: u => wood.trim(windup + u * (1 - windup)) },
    });

    // The front two knuckles follow the retreating surface until the glove pulls away.
    const end = windup + 0.36;
    const pull = keys([0, 0.58], [windup * 0.42, 0.64], [windup, 0], [windup + 0.10, 0], [windup + 0.25, 0.54], [end, 0.92]);
    const glove = keys([0, 0.66], [windup * 0.46, 1], [windup + 0.17, 1], [end, 0]);
    const size = (t: number) => k * fistSize * glove(t);
    const gap = (t: number) => k * pull(t) * (calm ? 0.22 : 1);
    fx.shape(wrappedFist, {
      name: 'fist', dur: end, size: u => size(u * end), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => {
        const t = u * end;
        return [radius * (-0.085 + depth * force(t)) - (0.75 - 0.075 * force(t)) * size(t) - gap(t), -0.11 * gap(t)];
      },
      rot: u => 0.12 * pull(u * end), p: { clench: u => force(u * end) },
    });
    // Splinters escape at the shoulders of the dent, clear of the knuckles.
    for (const side of [-1, 1]) {
      const launch = speed * (calm ? 0.5 : 1);
      fx.sprites({
        name: 'chips', sprite: 'shard', at: windup + 0.018, count: chips * fx.intensity / 2,
        from: { shape: 'point', at: [-0.09 * k, side * span * radius * 0.63] },
        dir: side * 2.42, spread: 1.65, speed: [launch * 0.5, launch], gravity: 6.5, drag: 4.5,
        life: [0.23, 0.45], size: [0.046 * k, 0.088 * k], aspect: [1.1, 2.25],
        sizeOver: keys([0, 0.65], [0.18, 1], [0.48, 0.8], [1, 0]),
        color: ['core', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.feel({ at: windup, shake: depth, hitstop: 38 });
    fx.sound('hit', { at: windup });
  },
});
