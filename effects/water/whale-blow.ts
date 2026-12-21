import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.whale-blow',
  title: 'Twin whale vapor plumes',
  category: 'water',
  use: 'Place between the blowholes of a surfacing whale for a forked breath of mist and falling seawater.',
  find: {
    en: ['twin whale vapor plumes rising', 'whale blow', 'double blowhole spray', 'V-shaped whale spout', 'surfacing whale breath', 'two jets of sea mist'],
    zh: ['鲸鱼喷水', '鲸鱼呼气', '双股水雾上升', '鲸鱼浮出水面喷气', 'V形鲸喷雾'],
  },
  events: ['water.splash'], kind: 'vapour', objects: [], elemental: true,
  timing: 'once', duration: 1.85, center: [0, 1.38], extent: 2.05, extentMax: 3.2,
  params: {
    gap: { default: 0.32, min: 0.14, max: 0.85, about: 'Distance between the two blowholes.' },
    angle: { default: 0.32, min: 0.19, max: 0.51, about: 'Outward tilt of each plume in radians.' },
    speed: { default: 7.4, min: 5.6, max: 8.9, about: 'Exit speed of the first rush of air.' },
    breadth: { default: 0.32, min: 0.22, max: 0.43, about: 'Radius of the billows at the top of each jet.' },
    breath: { default: 0.45, min: 0.24, max: 0.57, about: 'Seconds before the last weak puff escapes.' },
    count: { default: 36, min: 21, max: 54, about: 'Number of vapor puffs in each plume.' },
    drops: { default: 21, min: 9, max: 36, about: 'Beads of water cast off by each jet.' },
    ripple: { default: 1.25, min: 0.68, max: 1.75, about: 'Reach of the wake around the blowholes.' },
  },
  variants: {
    calf: { about: 'A calf gives a short, low puff with a few beads of spray.', scale: 0.72, speed: 1.22,
      params: { gap: 0.2, speed: 5.8, breath: 0.26, breadth: 0.25, count: 25, drops: 10, ripple: 0.79 } },
    rightWhale: { about: 'A broad V of frosty breath hangs over the back of a right whale.',
      params: { angle: 0.5, breadth: 0.39, gap: 0.46, breath: 0.55, count: 49 }, speed: 0.84,
      colors: ['#b7e5ef', '#548ba2', '#d8f8ff', '#f9ffff'] },
    geyser: { about: 'Two tall narrow spouts throw a heavy shower of seawater.',
      params: { gap: 0.7, angle: 0.2, speed: 8.8, breadth: 0.23, drops: 36, ripple: 1.7 },
      colors: ['#51b9ec', '#24579b', '#9ff9fd', '#e2ffff'] },
  },
  build(fx) {
    const { gap, angle, speed, breadth, breath, count, drops, ripple } = fx.p as Record<
      'gap' | 'angle' | 'speed' | 'breadth' | 'breath' | 'count' | 'drops' | 'ripple', number>;
    const soft = fx.look.edge > 0.2;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const breeze = (fx.rand.next() - 0.5) * 0.09;
    const lift = speed * (calm ? 0.72 : 1);
    const radius = breadth * (soft ? 1.42 : 0.78) * k;

    for (let i = 0; i < 2; i++) {
      fx.shape(ring, {
        name: 'wake', space: 'ground', at: 0.03 + i * 0.17, dur: 0.83 + breath * 0.5,
        size: [ripple * (1 - i * 0.2), ripple * (0.26 - i * 0.05)],
        color: i ? 'primary' : 'secondary', color2: 'core', glow: 0.08,
        p: { radius: ramp(0.16, 0.9, ease.outCubic), width: keys([0, 0.19], [0.55, 0.105], [1, 0.01]) },
        alpha: keys([0, 0.25], [0.12, 0.92], [0.55, 0.73], [1, 0]),
      });
    }

    for (const side of [-1, 1]) {
      const x = side * gap * 0.5;
      const at = side < 0 ? 0 : 0.025 + fx.rand.next() * 0.035;
      const dir = Math.PI / 2 - side * angle + breeze;
      const rush = lift * (0.95 + 0.1 * fx.rand.next());
      // The front of the breath travels furthest. The last air stalls near the water.
      for (let band = 0; band < 3; band++) {
        const depth = (band - 1) * 0.105;
        const jet = rush * (1 - band * 0.185);
        const r = radius * (1 - 0.12 * band);
        fx.sprites({
          name: band === 0 ? 'crowns' : 'breath', sprite: 'puff',
          at: at + band * breath * 0.31, emit: breath * 0.38, count: count * fx.intensity / 3,
          from: { shape: 'disc', at: [x, 0.04], r: 0.045 },
          flight: { from3d: { shape: 'sphere', at: [x, 0.04, depth * 0.24], r: 0.045 }, tilt: depth, dragZ: 2, flowZ: 0.16 },
          dir, spread: 0.26 - band * 0.04, speed: [jet * 0.83, jet * 1.04],
          drag: 2.85, gravity: -0.85, life: [0.99 - 0.14 * band, 1.46 - 0.16 * band],
          wobble: { amp: calm ? 0.025 : r * 0.24, freq: 4.5 }, spin: [-1.3, 1.3],
          size: [r * 0.65, r * 1.13], sizeOver: keys([0, 0.14], [0.22, 0.56], [0.58, 1.1], [0.82, 1.22], [1, 0]),
          material: 'steam', color: band === 0 ? ['primary', 'accent', 'core', 'core']
            : band === 1 ? ['secondary', 'secondary', 'primary', 'accent'] : ['secondary', 'primary', 'accent', 'core'],
          alpha: soft ? 0.7 : 0.66, alphaOver: keys([0, 0.3], [0.14, 1], [0.43, 0.9], [0.76, 0.3], [1, 0]), glow: 0.04,
        });
      }
      fx.sprites({
        name: 'jets', sprite: 'mote', at, count: 17 * fx.intensity, emit: breath, life: [0.23, 0.39],
        from: { shape: 'disc', at: [x, 0.04], r: 0.038 },
        flight: { from3d: { shape: 'sphere', at: [x, 0.04, 0], r: 0.038 }, tilt: 0.02, flowZ: 0.07 },
        dir, spread: 0.13, speed: [rush * 0.68, rush], drag: 3.1, gravity: 1.8,
        size: [0.045 * k, 0.088 * k], rot: 'velocity', aspect: [1.8, 3.6],
        sizeOver: keys([0, 0.75], [0.26, 1], [0.64, 0.72], [1, 0]), color: ['core', 'primary', 'secondary', 'secondary'], glow: 0.18,
      });
      fx.sprites({
        name: 'droplets', sprite: 'mote', at: at + 0.04, count: drops * fx.intensity, emit: breath * 0.75,
        from: { shape: 'disc', at: [x, 0.065], r: 0.055 },
        flight: { from3d: { shape: 'sphere', at: [x, 0.065, 0], r: 0.055 }, tilt: -0.12 * side, flowZ: 0.32 },
        dir: dir - side * 0.085, spread: 0.76, speed: [rush * 0.65, rush * 0.94], drag: 1.65,
        gravity: 1.19 * rush, life: [0.46, 0.72], size: [0.025 * k, 0.06 * k],
        velocityStretch: { amount: 0.23, max: 2.5 }, sizeOver: keys([0, 0.4], [0.33, 1], [0.68, 0.85], [1, 0]),
        color: ['accent', 'core', 'primary', 'secondary'], glow: 0.12,
      });
    }
    fx.sound('whoosh', { volume: 0.48, pitch: 0.78 });
  },
});
