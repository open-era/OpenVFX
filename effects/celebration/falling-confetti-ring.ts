import { defineEffect, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'celebration.falling-confetti-ring',
  title: 'Expanding ring of falling confetti',
  category: 'celebration',
  use: 'Place the opening circle above a winner or prize so a hollow wreath of paper spreads out and flutters down around it.',
  find: {
    en: ['expanding ring of falling confetti', 'circular confetti burst', 'fluttering paper halo', 'falling confetti wreath', 'victory confetti circle'],
    zh: ['向外扩散的彩纸雨环', '环形彩纸飘落', '庆祝彩屑光环', '圆形礼花喷发'],
  },
  events: ['victory', 'level.complete', 'reward.big'],
  timing: 'once',
  duration: 1.65,
  center: [0, -0.78],
  extent: 3.15,
  extentMax: 4.35,
  kind: 'rings',
  objects: [],
  params: {
    count: { default: 90, min: 54, max: 144, about: 'Number of paper and foil pieces around the circle.' },
    radius: { default: 1.8, min: 1.25, max: 2.3, about: 'Radius in units the paper approaches as the burst slows.' },
    size: { default: 0.085, min: 0.068, max: 0.115, about: 'Half-width of a face-on scrap in units.' },
    length: { default: 2.1, min: 1.4, max: 3, about: 'Length of the long streamers relative to their width.' },
    fall: { default: 5, min: 2.5, max: 6.6, about: 'Downward pull on the whole wreath in units per second squared.' },
    tumble: { default: 1, min: 0.35, max: 1.6, about: 'Rate at which the strips spin and show their narrow edges.' },
    scatter: { default: 0.09, min: 0.025, max: 0.18, about: 'Fraction of the radius by which the scraps can lead or trail the rim.' },
  },
  variants: {
    tickerTape: {
      about: 'Long bright strips drift slowly around a winner on the podium.',
      colors: ['#ff4779', '#5ec6ff', '#ffe36a'], speed: 0.82, params: { length: 3, fall: 3, tumble: 0.65, count: 120 },
    },
    jackpot: {
      about: 'A wide and dense shower of gold foil for a large payout.',
      colors: ['#ffbe21', '#ff762d', '#fff49c'], params: { radius: 2.25, count: 144, size: 0.1, scatter: 0.17 },
    },
    miniPop: {
      about: 'A tight, quick circle of chunky paper for a small prize.',
      scale: 0.65, speed: 1.35, params: { count: 60, length: 1.45, size: 0.11, radius: 1.4, tumble: 1.45 },
    },
  },
  build(fx) {
    const { count, radius, size, length, fall, tumble, scatter } = fx.p;
    const width = size * (1 + 0.88 * fx.look.edge);
    const drag = 3.2;
    const start = fx.rand.angle();
    // Give each sector all three cuts of paper, so even a sparse burst keeps its open centre.
    const cuts = [
      { name: 'strips', color: 'primary', fraction: 0.4, aspect: length, weight: 0.86, delay: 0, reach: 1, life: 1.55 },
      { name: 'chips', color: 'secondary', fraction: 0.33, aspect: 1.1, weight: 1.12, delay: 0.035, reach: 0.93, life: 1.44 },
      { name: 'foil', color: 'accent', fraction: 0.27, aspect: 1.65, weight: 0.94, delay: 0.065, reach: 1.06, life: 1.49 },
    ] as const;
    for (const cut of cuts) {
      const speed = drag * radius * (cut.reach - 0.18);
      const w = width * cut.weight;
      const offset = cut.name === 'strips' ? 0 : cut.name === 'chips' ? 1 / 3 : 2 / 3;
      for (let sector = 0; sector < 8; sector++) {
        const a0 = start + (sector + offset) * TAU / 8;
        fx.sprites({
          name: cut.name, sprite: 'square', color: cut.color, at: cut.delay,
          count: count * cut.fraction * fx.intensity / 8, emit: 0.035,
          from: { shape: 'arc', r: 0.18 * radius, a0, a1: a0 + TAU / 8 },
          depth: radius * 0.62,
          depthOffset: p => (p.r[3] - 0.5) * radius * 0.68 + 0.12 * radius * Math.sin(p.r[0] * TAU + p.age * 3.2 * tumble),
          spread: 0, speed: [speed * (1 - scatter), speed * (1 + scatter)], drag,
          gravity: fall * (cut.name === 'strips' ? 0.81 : cut.name === 'chips' ? 1.15 : 1),
          life: [cut.life * 0.77, cut.life], size: [w * 0.78, w * 1.17],
          sizeOver: keys([0, 0.36], [0.09, 1], [0.72, 1], [0.88, 0.72], [1, 0]),
          aspect: [0.86 * cut.aspect, 1.15 * cut.aspect], rot: [0, TAU], spin: [-4 * tumble, 4 * tumble],
          glow: cut.name === 'foil' ? 0.32 : 0.06,
          each(p) {
            // Turn a strip edge-on without shortening it along its fold.
            const phase = p.r[0] * TAU + (5 + p.r[1] * 4) * p.age * tumble;
            const face = 0.32 + 0.68 * Math.abs(Math.cos(phase));
            p.size *= face;
            p.aspect /= face;
            p.rot += 0.45 * Math.sin(phase * 0.7);
          },
        });
      }
    }
    fx.sound('pop');
    fx.sound('sparkle', { at: 0.16, volume: 0.48 });
  },
  reduced(fx) {
    const { count, radius, size, length, fall, scatter } = fx.p;
    const w = size * (1 + 0.62 * fx.look.edge);
    // Start with the wreath already open and let it drift instead of spinning out.
    for (const [name, color, aspect] of [['strips', 'primary', length], ['chips', 'secondary', 1.1], ['foil', 'accent', 1.65]] as const) {
      fx.sprites({
        name, color, sprite: 'square', count: count * fx.intensity / 3,
        from: { shape: 'ring', r: radius * 0.74 },
        depth: radius * 0.62,
        depthOffset: p => (p.r[3] - 0.5) * radius * 0.68,
        speed: [radius * (0.45 - scatter), radius * (0.45 + scatter)],
        drag: 3.2, gravity: fall * 0.32, life: [1.22, 1.55], size: [w, w * 1.34],
        aspect, rot: [0, TAU], sizeOver: keys([0, 0], [0.19, 1], [0.68, 1], [1, 0]),
      });
    }
    fx.sound('pop');
    fx.sound('sparkle', { at: 0.16, volume: 0.48 });
  },
});
