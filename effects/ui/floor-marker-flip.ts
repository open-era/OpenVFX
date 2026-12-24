import { defineEffect, ease, keys } from '../../core/index.ts';
import { floorMarker } from '../../shapes/floor-marker-flip.ts';

// Clockwise segments from the top, then the crossbar.
const digits = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];

export default defineEffect({
  id: 'ui.floor-marker-flip', title: 'Numbered floor marker flipping up', category: 'ui',
  use: 'Place the hinge at a checkpoint on the floor to flip its number upright when a player reaches it.',
  find: {
    en: ['numbered floor marker flipping up', 'hinged number sign', 'pop up checkpoint', 'flip up lane number', 'number plate rising from floor'],
    zh: ['地面数字标牌翻起', '翻起号码牌', '地板弹出数字', '赛道号码标记', '检查点翻牌'],
  },
  events: ['checkpoint'], kind: 'glyph', objects: ['socket', 'plate', 'hinge'],
  timing: 'once', duration: 1.8, center: [0, 0.6], extent: 1.95, extentMax: 2.6,
  params: {
    number: { default: 27, min: 0, max: 99, about: 'Number on the plate, rounded to the nearest integer.' },
    height: { default: 2, min: 1.4, max: 2.6, about: 'Height of the standing sign in game units.' },
    span: { default: 0.49, min: 0.38, max: 0.56, about: 'Half the plate width relative to its height.' },
    depth: { default: 0.36, min: 0.23, max: 0.46, about: 'Projected length of the floor recess relative to the plate height.' },
    flip: { default: 0.42, min: 0.24, max: 0.72, about: 'Seconds it takes the spring to raise the sign.' },
    glyph: { default: 1, min: 0.78, max: 1.13, about: 'Size of the digit stencils inside the frame.' },
    trim: { default: 0.058, min: 0.028, max: 0.095, about: 'Width of the coloured enamel border in plate heights.' },
    teeth: { default: 5, min: 2, max: 8, about: 'Number of grooves on each end of the hinge.' },
  },
  variants: {
    firstPlace: { about: 'A narrow gold number one snaps up at the finish line.', colors: ['#ffbd35', '#73322a', '#ffee9a'], params: { number: 1, span: 0.38, flip: 0.25, trim: 0.085 } },
    pitLane: { about: 'A broad red pit number unfolds slowly from a deep socket.', colors: ['#ff5233', '#31243e', '#ffd367'], params: { number: 48, span: 0.56, depth: 0.46, flip: 0.69 } },
    mini: { about: 'A low blue marker with a fine rim fits a small puzzle square.', colors: ['#78ddff', '#214bb5', '#8dffee'], params: { number: 5, height: 1.4, trim: 0.028, teeth: 2 } },
    poolLane: { about: 'A wide white pool-deck tile with a lane-blue rim and a deep blue number flips up quickly.', colors: ['#26b0ff', '#e9f8ff', '#04215e'], brightness: 1.35, params: { number: 6, height: 1.4, span: 0.56, depth: 0.38, flip: 0.28, glyph: 1.05, trim: 0.085, teeth: 3 } },
  },
  build(fx) {
    const { number, height, span, depth, flip, glyph, trim, teeth } = fx.p as Record<
      'number' | 'height' | 'span' | 'depth' | 'flip' | 'glyph' | 'trim' | 'teeth', number>;
    const n = Math.round(number);
    const left = n >= 10 ? digits[Math.floor(n / 10)]! : 0;
    const right = digits[n % 10]!;
    const reflection = fx.rand.range(-0.09, 0.46);
    const latch = 0.14 + flip;
    const fold = keys([0, 0], [1.24, 0], [1.56, 1]);
    const tilt = (u: number) => {
      const t = u * fx.duration;
      const f = ease.inOut(Math.min(1, Math.max(0, (t - 0.14) / flip)));
      if (fx.reduced) return 1.38 + 0.19 * f;
      const rebound = Math.max(0, t - latch);
      return 0.5 * Math.PI * (f - ease.inOut(fold(t))) + 0.24 * Math.sin(31 * rebound) * Math.exp(-11 * rebound);
    };
    const scale = keys([0, 0], [0.064, 1], [0.846, 1], [0.933, 0]);
    const h = (u: number) => height * scale(u) * Math.sqrt(fx.intensity);
    const common = {
      pos: (u: number) => [0, 0.30 * h(u)] as const,
      size: (u: number) => 0.9 * h(u), glow: 0,
    };
    const shine = (u: number) => reflection + (fx.reduced ? 0 : 0.65 * (u - 0.4));
    const p = { tilt, span, depth, trim, left, right, glyph, shine, teeth: Math.round(teeth) };
    fx.shape(floorMarker, { ...common, name: 'socket', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(floorMarker, { ...common, name: 'plate', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 1 } });
    fx.shape(floorMarker, { ...common, name: 'digits', color: 'accent', color2: 'core', glow: 0.18 * fx.look.edge, p: { ...p, layer: 2 } });
    fx.shape(floorMarker, { ...common, name: 'hinge', color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 3 } });
    fx.sound('pop', { at: 0.14, volume: 0.32 });
    fx.sound('hit', { at: latch, volume: 0.23 });
    fx.signal('upright', latch);
  },
});
