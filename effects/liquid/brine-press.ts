import { defineEffect, keys } from '../../core/index.ts';
import { brineFan, brinePool, pressDrums } from '../../shapes/brine-press.ts';

export default defineEffect({
  id: 'liquid.brine-press',
  title: 'Heavy rollers squeezing dark brine',
  category: 'liquid',
  use: 'Place the nip at the centre of a mill to show one crushing stroke wringing dark brine into a pool.',
  find: {
    en: ['heavy rollers squeezing dark brine', 'roller press', 'saltwater wringer', 'crushing mill runoff', 'dark liquid squeezed out', 'twin drums draining sludge'],
    zh: ['重型轧辊挤出深色卤水', '双辊压榨机', '轧辊挤水', '盐水飞溅', '深色液体流出'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2,
  extent: 2.2,
  extentMax: 2.45,
  kind: 'liquid',
  objects: ['rollers'],
  params: {
    radius: { default: 0.325, min: 0.235, max: 0.36, about: 'Radius of each drum relative to the press.' },
    depth: { default: 0.45, min: 0.28, max: 0.56, about: 'Length of the grooved working surface.' },
    travel: { default: 0.105, min: 0.05, max: 0.14, about: 'How far each drum closes before liquid breaks through.' },
    turn: { default: 2.7, min: 1, max: 4.8, about: 'Radians of rotation during the crushing stroke.' },
    spread: { default: 0.25, min: 0.15, max: 0.37, about: 'Width of the three streams leaving the nip.' },
    pool: { default: 0.55, min: 0.4, max: 0.78, about: 'Final reach of the spreading brine pool.' },
    count: { default: 24, min: 8, max: 46, about: 'Number of beads expelled from the nip.' },
    kick: { default: 2.5, min: 1.4, max: 3.35, about: 'Launch speed of the beads squeezed out between the rollers.' },
  },
  variants: {
    tar: { about: 'A slow press extrudes thick black tar in a narrow rope.', speed: 0.72, colors: ['#8198b0', '#211735', '#ffb457'], params: { spread: 0.16, turn: 1.3, count: 9, radius: 0.36 } },
    flood: { about: 'A broad rush of seawater scatters spray across a wide pool.', colors: ['#45ceda', '#1c4487', '#ffce89'], params: { pool: 0.76, spread: 0.36, count: 44, kick: 3.3 } },
    handMill: { about: 'Small brass rollers pinch out a quick measure of juice.', scale: 0.78, speed: 1.3, colors: ['#f1b65c', '#903649', '#ffea9a'], params: { depth: 0.3, radius: 0.245, travel: 0.14, pool: 0.41, kick: 1.9 } },
    laundry: { about: 'Clean pale water is squeezed from washed sheets in a broad, bright fan and spray.', speed: 1.1, scale: 0.94, colors: ['#d6e8ef', '#5fb8dd', '#f4fbff'], params: { depth: 0.56, radius: 0.25, travel: 0.13, turn: 4.4, spread: 0.37, pool: 0.72, count: 46, kick: 3 } },
    paste: {
      about: 'A slow heavy press swells a thick pale paste bulge between the rollers, with no thin splash.',
      speed: 0.62, scale: 1.14, colors: ['#f7ecd3', '#c9a06a', '#fffaf0'],
      params: { radius: 0.34, travel: 0.14, turn: 1.15, pool: 0.78 },
      parts: {
        brine: { off: true }, spray: { off: true },
        pool: { offset: [0, 1.11], stretch: [0.4, 0.88] },
      },
    },
  },
  build(fx) {
    const { radius, depth, travel, turn, spread, pool, count, kick } = fx.p as Record<
      'radius' | 'depth' | 'travel' | 'turn' | 'spread' | 'pool' | 'count' | 'kick', number>;
    const unit = 2.2 * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.11, 1], [0.78, 1], [0.96, 0]);
    const pressure = keys([0, 0], [0.12, 0], [0.22, 1], [0.26, 0.94], [0.34, 1], [0.63, 1], [0.79, 0]);
    const roll = keys([0, 0], [0.14, 0.06], [0.25, 0.28], [0.61, 0.89], [0.78, 1]);
    const flow = keys([0, 0], [0.19, 0], [0.24, 0.16], [0.34, 1], [0.68, 1], [0.75, 0.52], [0.81, 0]);
    const collect = keys([0, 0], [0.295, 0], [0.36, 0.48], [0.61, 0.89], [0.77, 1], [0.83, 0.96], [0.95, 0]);
    fx.shape(pressDrums, {
      name: 'rollers', size: u => unit * size(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { radius, depth, gap: u => 0.009 + travel * (1 - pressure(u)), turn: u => turn * roll(u) },
    });
    fx.shape(brinePool, {
      name: 'pool', size: u => collect(u) > 0 ? unit : 0, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { breadth: u => pool * collect(u), wave: u => u * 27, tone: fx.recoloured('pool') ? 0.72 : 0.24 },
    });
    fx.shape(brineFan, {
      name: 'brine', size: u => unit * Math.min(1, flow(u)*5), color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { jet: u => (0.67 - 0.15 * spread) * flow(u), width: u => spread * (0.45+0.55*pressure(u)), wave: u => 32*u, tone: fx.recoloured('brine') ? 0.73 : 0.22 },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'spray', at: 0.47, emit: 0.83, count: count * 0.5 * fx.intensity, life: [0.32, 0.54],
        from: { shape: 'disc', r: 0.08 },
        dir: -Math.PI/2 + side*0.94, spread: 0.38, gravity: 5.1, drag: 1.1, speed: [kick*0.62, kick],
        sprite: 'mote', size: [0.042, 0.095], aspect: [1, 1.6], color: ['core', 'primary', 'secondary'],
        sizeOver: keys([0, 0.54], [0.2, 1], [0.6, 0.87], [1, 0]), glow: 0,
      });
    }
    fx.feel({ at: 0.44, shake: 0.08 });
    fx.sound('hit', { at: 0.44 });
  },
});
