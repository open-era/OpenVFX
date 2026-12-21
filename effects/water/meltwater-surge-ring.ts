import { defineEffect, ease, keys } from '../../core/index.ts';
import { meltwaterFront } from '../../shapes/meltwater-front.ts';

export default defineEffect({
  id: 'water.meltwater-surge-ring',
  title: 'Meltwater surge ring',
  category: 'water',
  use: 'Place at the breach in thawing ice to send one foaming wave rushing out across the water.',
  find: {
    en: ['turquoise meltwater surge ring', 'glacial outburst wave', 'expanding wall of water', 'foaming water shockwave'],
    zh: ['青绿融水冲击环', '冰川融水爆发', '向外扩散的浪圈', '环形水浪'],
  },
  events: ['water.splash', 'hit.heavy'],
  timing: 'once', duration: 1.05, extent: 2.85, extentMax: 3.75,
  elemental: true, kind: 'rings', objects: [],
  params: {
    radius: { default: 2.26, min: 1.45, max: 2.95, about: 'Distance from the breach to the breaking front.' },
    width: { default: 0.22, min: 0.13, max: 0.31, about: 'Depth of the rushing sheet as a fraction of its radius.' },
    chop: { default: 1, min: 0.32, max: 1.45, about: 'Unevenness of the breaking edge.' },
    rush: { default: 2.6, min: 1.65, max: 4, about: 'How strongly the surge spends its speed in the initial push.' },
    count: { default: 100, min: 38, max: 156, about: 'Number of airborne drops thrown by the crest.' },
    lift: { default: 1.04, min: 0.36, max: 1.28, about: 'Launch angle of the spray above the water in radians.' },
    bead: { default: 0.093, min: 0.055, max: 0.126, about: 'Size of the largest beads of spray.' },
  },
  variants: {
    turquoise: {
      about: 'A broad blue-green break with a pale lip for a glacial lake bursting its banks.',
      colors: ['#19dcca', '#086781', '#26a5b2', '#e4ffff'], params: { width: 0.28, lift: 0.85, count: 138 },
    },
    slush: {
      about: 'A slow, close break with coarse beads of icy slush.',
      colors: ['#9be4fa', '#366ead', '#659ed2', '#f6ffff'], speed: 0.78,
      params: { radius: 1.55, rush: 1.7, chop: 1.44, count: 56, bead: 0.086 },
    },
    flashFlood: {
      about: 'A fast, low sheet that races across a wide flooded area.',
      speed: 1.22, params: { radius: 2.9, width: 0.16, rush: 3.75, lift: 0.36, count: 152 },
    },
  },
  build(fx) {
    const { radius, width, chop, rush, count, lift, bead } = fx.p as Record<
      'radius' | 'width' | 'chop' | 'rush' | 'count' | 'lift' | 'bead', number>;
    const k = Math.sqrt(fx.intensity);
    const size = radius * k / 0.84;
    const phase = fx.rand.range(1, 23);
    const calm = fx.reduced;
    const travel = (u: number) => calm ? 0.47 + 0.22 * ease.outCubic(u) : 0.12 + 0.72 * (1 - (1 - u) ** rush);
    const front = {
      phase, radius: travel, chop: calm ? chop * 0.5 : chop,
      width: keys([0, width * 0.29], [0.19, width], [0.46, width * 0.81], [0.85, width * 0.28], [1, 0]),
      drain: keys([0, 0], [0.48, 0], [0.78, 0.43], [0.96, 1], [1, 1]),
    };
    const fade = keys([0, 0.72], [0.11, 1], [0.51, 1], [0.96, 0], [1, 0]);
    fx.shape(meltwaterFront, {
      name: 'surge', space: 'ground', dur: 1, size, p: front,
      color: 'primary', color2: 'accent', color3: 'secondary', material: 'water', alpha: fade, glow: 0.14,
    });
    fx.shape(meltwaterFront, {
      name: 'foam', space: 'ground', dur: 1, size, p: { ...front, lip: 1 },
      color: 'core', color2: 'primary', color3: 'accent', alpha: fade, glow: 0.35,
    });

    // Break at scattered points along the advancing rim. The later jets have less momentum.
    const start = fx.rand.angle();
    for (let i = 0; i < 10; i++) {
      const angle = start + i * 2.4 + fx.rand.range(-0.16, 0.16);
      const at = fx.rand.range(0.07, 0.13) + i * 0.035;
      const r = size * (travel(at) - 0.018);
      const speed = (calm ? 0.54 : 2.28 - at * 2.65) * radius * k;
      fx.field({
        name: 'spray', space: 'ground', at, emit: 0.085, count: Math.round(count * fx.intensity / 10),
        sprite: 'disc', from3d: { shape: 'sphere', at: [r * Math.cos(angle), r * Math.sin(angle), 0.085 * k], r: 0.08 * k },
        dir: angle, spread: 0.76, tilt: lift, speed: [speed * 0.7, speed * 1.45], drag: 1.35,
        gravityZ: -speed * Math.sin(lift) * 4.6, dragZ: 0.65, life: [0.24, 0.43],
        size: [0.56 * bead * k, bead * k], sizeOver: keys([0, 0.55], [0.25, 1], [0.68, 0.8], [1, 0]),
        color: ['core', 'primary', 'accent'], material: 'water', glow: 0.28,
      });
    }
    fx.feel({ shake: 0.16 });
    fx.sound('whoosh', { pitch: 0.74, volume: 0.75 });
    fx.sound('rain', { at: 0.1, pitch: 1.15, volume: 0.62 });
  },
});
