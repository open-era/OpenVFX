import { defineEffect, keys } from '../../core/index.ts';
import { fabricRoll } from '../../shapes/fabric-roll.ts';

export default defineEffect({
  id: 'ambient.fabric-loop', category: 'ambient', title: 'Unrolling wavy fabric loop',
  use: 'Center this looping bolt of striped cloth over a textile display to show its colors as it unfurls and winds back up.',
  find: {
    en: ['unrolling wavy colored fabric loop', 'rippling cloth roll', 'striped silk unfurling', 'winding fabric bolt', 'billowing textile loop'],
    zh: ['彩色布匹波浪展开循环', '绸缎卷展开', '飘动的条纹布', '布料反复收卷'],
  },
  events: ['ambient.dust'], kind: 'peel', objects: [],
  timing: 'loop', duration: 4, attack: 0.12, release: 0.48, extent: 2.55, extentMax: 3.3,
  params: {
    span: { default: 2.5, min: 1.8, max: 3.25, about: 'Half-span of the display in effect units.' },
    width: { default: 0.33, min: 0.21, max: 0.44, about: 'Width of the cloth relative to its length.' },
    wave: { default: 0.155, min: 0.065, max: 0.22, about: 'Depth of the billows traveling down the fabric.' },
    folds: { default: 2.2, min: 1.15, max: 3.1, about: 'Number of folds along the opened length.' },
    radius: { default: 0.175, min: 0.115, max: 0.225, about: 'Radius of the wound end before it opens.' },
    payout: { default: 0.57, min: 0.38, max: 0.72, about: 'Fraction of each cycle spent unrolling before the return.' },
    fibers: { default: 11, min: 5, max: 22, about: 'Stray fibers lifted from the selvage per second.' },
  },
  variants: {
    satin: { about: 'A narrow bright sash with small quick folds for a festive display.', colors: ['#ed386e', '#85288e', '#ffc552'], params: { width: 0.22, folds: 3, wave: 0.12 }, speed: 1.25 },
    canvas: { about: 'A broad heavy bolt that rolls slowly with a single low swell.', colors: ['#d59048', '#973e32', '#ffe2a3'], params: { width: 0.44, folds: 1.2, wave: 0.08, radius: 0.22 }, speed: 0.7 },
    surf: { about: 'Deep blue and green cloth heaves in high waves and snaps back quickly.', colors: ['#137ccc', '#133165', '#38efcd'], params: { wave: 0.22, payout: 0.71, folds: 1.7 }, parts: { fibers: { off: true } } },
  },
  build(fx) {
    const { span, width, wave, folds, radius, payout, fibers } = fx.p as Record<'span' | 'width' | 'wave' | 'folds' | 'radius' | 'payout' | 'fibers', number>;
    const size = span * Math.sqrt(fx.intensity);
    const seed = fx.rand.angle();
    const calm = fx.reduced;
    const open = (u: number) => {
      const t = u < payout ? u / payout : (1 - u) / (1 - payout);
      const travel = t * t * (3 - 2 * t);
      return calm ? 0.87 + 0.13 * travel : travel;
    };
    const phase = (u: number) => seed + (calm ? 0.35 * Math.sin(2 * Math.PI * u) : 4 * Math.PI * u);
    const close = { size: keys([0, 1], [0.2, 0.88], [0.7, 0]) };
    const surface = {
      open, phase, width, folds, radius, wave: wave * (calm ? 0.52 : 1),
      // Integrate edge speed over the decreasing roll radius for a no-slip seam.
      turn: (u: number) => seed + (2 * 1.24 / (0.68 * radius)) * (1 - Math.sqrt(1 - 0.68 * open(u))),
    };
    fx.shape(fabricRoll, { name: 'cloth', size, close, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...surface, layer: 0 } });
    fx.shape(fabricRoll, { name: 'binding', size, close, color: 'accent', color2: 'primary', p: { ...surface, layer: 1 } });
    fx.shape(fabricRoll, { name: 'roll', size, close, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...surface, layer: 2 } });
    fx.sprites({
      name: 'fibers', sprite: 'streak', rate: fibers * fx.intensity, life: [0.48, 1],
      from: { shape: 'disc', at: [-0.72 * size, width * size * 0.83], r: 0.075 * size },
      flight: { from3d: { shape: 'sphere', at: [-0.72 * size, width * size * 0.83, 0], r: 0.075 * size }, tilt: 0.32 },
      dir: 0.24, spread: 1.6, speed: [0.22 * size, 0.46 * size], gravity: -0.25 * size, drag: 1.1,
      size: [size * 0.009, size * 0.016], aspect: [2, 3.8], spin: [-3, 3], rot: [-1, 1],
      sizeOver: keys([0, 0], [0.24, 1], [0.68, 0.72], [1, 0]), color: ['accent', 'primary', 'secondary'],
      close: { size: keys([0, 1], [0.32, 0]) },
    });
    fx.sound('hit', { volume: 0.09, pitch: 0.76 });
  },
});
