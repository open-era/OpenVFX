import { defineEffect, keys, TAU } from '../../core/index.ts';
import { curtainMist, curtainPanel, curtainSwag } from '../../shapes/mist-curtains.ts';

type Controls = 'span' | 'length' | 'folds' | 'gather' | 'breeze' | 'float' | 'mist' | 'curl';

export default defineEffect({
  id: 'ambient.mist-curtains',
  title: 'Floating curtains with mist',
  category: 'ambient',
  use: 'Centre on a stage entrance or haunted doorway to hang a pair of billowing curtains above drifting mist.',
  find: {
    en: ['floating curtains with mist', 'billowing fabric drapes', 'haunted theatre curtains', 'floating silk curtains in fog', 'misty stage entrance'],
    zh: ['薄雾中飘浮的窗帘', '飘动的舞台幕布', '雾气缭绕的帷幔', '悬浮纱帘'],
  },
  events: ['weather.fog'], elemental: true,
  timing: 'loop', duration: 5, release: 0.85,
  extent: 2.35, extentMax: 2.95,
  kind: 'fog', objects: ['curtains', 'valance'],
  params: {
    span: { default: 1, min: 0.72, max: 1.24, about: 'Width of the opening and its curtains.' },
    length: { default: 2, min: 1.55, max: 2.42, about: 'Length of the fabric from the centre to either end of its frame.' },
    folds: { default: 4, min: 2, max: 6, about: 'Number of pleats across each panel.' },
    gather: { default: 0.68, min: 0.26, max: 0.88, about: 'How tightly the sides are drawn back at the waist.' },
    breeze: { default: 0.16, min: 0.045, max: 0.23, about: 'Sideways sweep and rippling of the loose hems.' },
    float: { default: 0.13, min: 0.04, max: 0.22, about: 'Vertical travel of the suspended fabric in units.' },
    mist: { default: 0.52, min: 0.29, max: 0.75, about: 'Depth of the banks of mist under the fabric.' },
    curl: { default: 0.36, min: 0.1, max: 0.55, about: 'Amount of turbulence in the fog.' },
  },
  variants: {
    theatre: { about: 'Deep red velvet draws back around a wide stage entrance.', colors: ['#c52243', '#500b36', '#ffca66'], params: { span: 1.2, gather: 0.86, breeze: 0.06, mist: 0.3 } },
    shroud: { about: 'Pale, loose veils hover close together in dense fog.', colors: ['#8bbedc', '#475683', '#eefff8'], params: { span: 0.79, gather: 0.28, folds: 3, mist: 0.73 }, speed: 0.68 },
    gust: { about: 'Short curtains whip in a brisk draft without a valance.', params: { length: 1.59, breeze: 0.23, float: 0.21, curl: 0.52 }, parts: { valance: { off: true } }, speed: 1.4 },
    veils: { about: 'Pale sheer veils hang long and loose, billowing one after another in a passing gust.', colors: ['#e8f1fa', '#a9c4de', '#fff6e2'], params: { span: 0.72, length: 2.42, folds: 3, gather: 0.28, breeze: 0.23, float: 0.22, mist: 0.29, curl: 0.12 }, parts: { valance: { off: true }, curtains: { opacity: 0.88, glow: 1.3 } }, speed: 1.2 },
  },
  build(fx) {
    const { span, length, folds, gather, breeze, float, mist, curl } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.16 : 1;
    const phase = fx.rand.next() * TAU;
    const sway = (u: number) => phase + TAU*u;
    const hover = (u: number) => k * float * motion * Math.sin(sway(u));
    const close = { size: keys([0, 1], [0.12, 0.96], [0.68, 0]) };
    const dissipate = { size: keys([0, 1], [0.23, 0.9], [0.71, 0]) };
    const flat = fx.look.solid > 0;
    fx.shape(curtainMist, {
      name: 'mist', dur: fx.duration, size: [2.13*span*k, mist*k],
      pos: u => [0.14*k*motion*Math.cos(sway(u)), -0.71*length*k],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22,
      p: { phase: fx.reduced ? phase : sway, curl }, close: dissipate,
    });
    // Keep both panels and the valance centred on the opening during release.
    const offset = 0.84 + fx.rand.next()*0.38;
    fx.shape(curtainPanel, {
      name: 'curtains', dur: fx.duration, size: [2.014*span*k, length*k],
      pos: u => [0, hover(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { offset, phase: sway, folds, gather, breeze: breeze*motion }, close,
    });
    fx.shape(curtainSwag, {
      name: 'valance', dur: fx.duration, size: [1.48*span*k, length*k],
      pos: u => [0, hover(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { sag: u => 0.84 + 0.14*motion*Math.sin(sway(u)+0.7) }, close,
    });
    for (const side of [-1, 1]) {
      const start = phase + side*1.74;
      fx.shape(curtainMist, {
        name: 'wisps', dur: fx.duration, size: [1.26*span*k, mist*k*0.64],
        pos: u => [span*k*(0.84*side + 0.17*motion*Math.sin(start+TAU*u)), k*(-0.81*length + 0.09*motion*Math.cos(start+TAU*u))],
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.18, alpha: flat ? 1 : 0.85,
        p: { phase: fx.reduced ? start : u => start - TAU*u, curl }, close: dissipate,
      });
    }
    fx.sound('shield', { volume: 0.12, pitch: 0.64 });
  },
});
