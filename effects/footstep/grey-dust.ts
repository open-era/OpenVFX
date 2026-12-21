import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Particle } from '../../core/index.ts';

export default defineEffect({
  id: 'footstep.grey-dust',
  title: 'Grey footstep puff',
  category: 'footstep',
  use: 'Play at the heel as one shoe plants on a dusty surface, facing along the walk.',
  find: {
    en: ['footstep grey dust puff', 'footfall', 'heel strike', 'walking dust', 'gray powder kick'],
    zh: ['脚步扬灰', '落脚灰尘', '走路尘土'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 0.52,
  extent: 0.79,
  extentMax: 1.04,
  center: [-0.1, 0.23],
  kind: 'vapour',
  objects: [],
  params: {
    count: { default: 7, min: 4, max: 12, about: 'How many billows roll from the heel.' },
    radius: { default: 0.21, min: 0.14, max: 0.29, about: 'Radius of the largest dust curl.' },
    speed: { default: 3.2, min: 2, max: 4.6, about: 'How quickly the shoe pushes dust aside.' },
    spread: { default: 0.84, min: 0.35, max: 1.2, about: 'Opening angle of the heel plume in radians.' },
    grit: { default: 8, min: 3, max: 16, about: 'Number of loose grains flicked up by the tread.' },
    toe: { default: 0.55, min: 0.25, max: 0.9, about: 'Size of the toe puff relative to the heel.' },
    lift: { default: 2.4, min: 0.4, max: 4, about: 'Upward acceleration of suspended dust.' },
  },
  variants: {
    steel: {
      about: 'A thin spray of silver grey dust skims a steel floor with a sharp tap.',
      colors: ['#9ba2aa', '#555e69', '#e4e9ec'],
      params: { spread: 0.36, lift: 0.5, radius: 0.15, speed: 4.3, grit: 13 },
      speed: 1.25,
    },
    tiptoe: {
      about: 'A quiet, close puff follows a cautious step.',
      params: { count: 5, speed: 2.1, lift: 0.55, toe: 0.34, radius: 0.23 },
      parts: { grit: { off: true } },
    },
    clay: {
      about: 'A heavy boot sends broad curls of red earth over a dry path.',
      colors: ['#bd674b', '#843c32', '#fac387'],
      params: { radius: 0.28, count: 10, spread: 1.1, toe: 0.85 }, speed: 0.85,
    },
  },
  build(fx) {
    const { count, radius, speed, spread, grit, toe, lift } = fx.p;
    const soft = fx.look.edge > 0.2;
    const size = radius * (soft ? 1.35 : 1) / Math.sqrt(fx.look.chunk);
    // Bleach the local pigment while keeping the theme's values and any player dye.
    const powder = (part: string) => fx.recoloured(part) ? undefined : (p: Particle) => {
      const [r, g, b] = p.rgb;
      const grey = 0.3 * r + 0.52 * g + 0.18 * b;
      p.rgb = [grey + 0.06 * (r - grey), grey + 0.06 * (g - grey), grey + 0.06 * (b - grey)];
    };
    const swell = keys([0, 0.28], [0.28, 1], [0.56, 1.15], [0.86, 0.49], [1, 0]);
    // Built in 3D: the sole presses a footprint about a third of a unit long and a hand wide across the
    // dusty floor. Each puff layer is born from a shallow 3D ball over its patch of sole and rolls outward
    // with its own depth drag and drift, so the cloud has thickness across the walk instead of one card.
    // The planar `from` stays authored for the 2D projection, which projects the same action.
    const toeBall = 0.045 + 0.04 * toe;
    fx.sprites({
      name: 'tread', sprite: 'puff', count: 6 * fx.intensity, emit: 0.03,
      from: { shape: 'line', from: [-0.09, 0.04], to: [0.3, 0.04] },
      flight: { from3d: { shape: 'sphere', at: [0.105, 0.09, 0], r: 0.09 }, tilt: 0.1, dragZ: 6.2, flowZ: 0.05 },
      dir: Math.PI, spread: 0.3, speed: [speed * 0.1, speed * 0.35], gravity: -lift, drag: 6,
      life: [0.18, 0.27], size: [size * 0.34, size * 0.5], aspect: 1.7, rot: 0,
      sizeOver: swell, color: 'secondary', alphaOver: fade(0.06, 0.5),
      glow: 0, each: powder('tread'),
    });
    fx.sprites({
      name: 'heel', sprite: 'puff', count: count * fx.intensity, emit: 0.045,
      from: { shape: 'line', from: [-0.08, 0.04], to: [0.08, 0.04] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.09, 0], r: 0.085 }, tilt: 0.26, dragZ: 4.4, flowZ: 0.09 },
      dir: Math.PI - Math.max(0.48, spread * 0.5), spread,
      speed: [speed * 0.32, speed], drag: 5, gravity: -lift,
      life: [0.28, 0.43], size: [size * 0.54, size], sizeOver: swell, spin: [-3, 2],
      color: ['secondary', 'secondary', 'primary', 'accent'], alpha: soft ? 0.76 : 1,
      alphaOver: fade(0.04, 0.62), glow: 0, each: powder('heel'),
    });
    fx.sprites({
      name: 'toe', sprite: 'puff', count: 4 * fx.intensity, at: 0.055, emit: 0.04,
      from: { shape: 'point', at: [0.24, 0.02] },
      flight: { from3d: { shape: 'sphere', at: [0.24, 0.02 + toeBall, 0], r: toeBall }, tilt: 0.22, dragZ: 6, flowZ: 0.06 },
      dir: 0.32, spread: 0.54, speed: [speed * 0.38, speed * 0.78], drag: 6, gravity: -lift,
      life: [0.19, 0.32], size: [size * toe * 0.65, size * toe], sizeOver: swell,
      color: ['primary', 'accent', 'secondary'], alphaOver: fade(0.04, 0.5), glow: 0, each: powder('toe'),
    });
    fx.sprites({
      name: 'grit', sprite: 'mote', count: grit * fx.intensity, emit: 0.055,
      from: { shape: 'line', from: [-0.09, 0.02], to: [0.24, 0.02] },
      flight: { from3d: { shape: 'sphere', at: [0.09, 0.09, 0], r: 0.09 }, tilt: 0.24, dragZ: 2.6, flowZ: 0.14 },
      dir: 1.88, spread: 2.1, speed: [1.9, 3.6], drag: 2.8, gravity: 15,
      life: [0.13, 0.26], size: [0.038, 0.066], sizeOver: keys([0, 1], [0.44, 0.95], [1, 0]),
      color: ['accent', 'primary'], glow: 0, each: powder('grit'),
    });
    fx.sound('hit', { volume: 0.19, pitch: 0.79 });
    fx.sound('whoosh', { at: 0.035, volume: 0.11, pitch: 1.6 });
  },
});
