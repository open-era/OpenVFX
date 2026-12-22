import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { borrowedWindow, glassEdge, glassSkim } from '../../shapes/drifting-glass-reflection.ts';

type Control = 'radius' | 'height' | 'drift' | 'lean' | 'span' | 'columns' | 'split' | 'rim' | 'streak';

function reflection(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, height, drift, lean, span, columns, split, rim, streak } = fx.p as Record<Control, number>;
    const width = radius * Math.sqrt(fx.intensity);
    const size = [width, width * height] as const;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(-Math.PI, Math.PI);
    const level = fx.rand.range(-0.09, 0.09);
    const travel = drift * (calm ? 0.08 : 1);
    const angle = (u: number) => u * 2 * Math.PI + phase;
    const close = { size: keys([0, 1], [0.21, 0.93], [0.73, 0], [1, 0]) };
    fx.shape(glassEdge, {
      name: 'pane', pos: [0, 0, -0.06], facing: 'upright', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { rim }, alpha: flat ? 1 : 0.57, glow: 0,
    });
    // Light from the back surface is displaced along the viewing angle, not delayed in time.
    for (const echo of [1, 0]) {
      fx.shape(borrowedWindow, {
        name: echo ? 'echo' : 'reflection', pos: [0, 0, echo ? -0.22 - split * 1.6 : 0], facing: 'upright', size, close,
        color: echo ? 'accent' : 'primary', color2: 'secondary', color3: echo ? 'primary' : 'accent',
        p: {
          offset: u => travel * Math.sin(angle(u)) + echo * split,
          rise: u => level + 0.22 * travel * Math.cos(angle(u)) - echo * split * 0.48,
          lean, span, columns: Math.round(columns), echo,
        },
        alpha: flat ? 1 : u => (echo ? 0.17 : 0.38) * (1 - 0.23 * travel * Math.sin(angle(u))),
        glow: flat ? 0 : 0.12,
      });
    }
    fx.shape(glassSkim, {
      name: 'streaks', pos: [0, 0, 0.06], facing: 'upright', size, close, color: 'accent', color2: 'core', glow: 0.14,
      p: { breadth: streak, lean: lean + 0.25, offset: u => -travel * 0.18 * Math.sin(angle(u)) },
      alpha: flat ? 1 : 0.36,
    });
    fx.sound('hit', { when: 'stop', volume: 0.045, pitch: 1.6 });
  };
}

export default defineEffect({
  id: 'light.drifting-glass-reflection',
  title: 'Drifting dim reflection in glass',
  category: 'light', kind: 'reflect', objects: ['pane'],
  use: 'Center on a glass surface to let the faint, doubled reflection of a distant window drift across it.',
  find: {
    en: ['drifting dim reflection in glass', 'faint window reflection', 'double glazing ghost image', 'moving reflection on a pane', 'soft light sliding over glass'],
    zh: ['玻璃上缓缓移动的暗淡倒影', '微弱的窗户倒影', '双层玻璃重影', '玻璃表面反光', '游移的窗影'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 8, release: 0.65,
  extent: 2.2, extentMax: 3,
  params: {
    radius: { default: 2.2, min: 1.4, max: 3, about: 'Half-width of the glass and its reflected image.' },
    height: { default: 0.79, min: 0.52, max: 1, about: 'Height of the pane relative to its width.' },
    drift: { default: 0.36, min: 0.12, max: 0.58, about: 'Sideways travel of the image on either side of center.' },
    lean: { default: 0.29, min: 0.06, max: 0.49, about: 'Slant of the reflected window uprights.' },
    span: { default: 0.46, min: 0.28, max: 0.64, about: 'Width of the reflected window relative to the pane.' },
    columns: { default: 3, min: 2, max: 5, about: 'Number of lights across the reflected window.' },
    split: { default: 0.061, min: 0.03, max: 0.145, about: 'Distance between the front and back reflections.' },
    rim: { default: 0.024, min: 0.013, max: 0.056, about: 'Thickness of the beveled glass edge.' },
    streak: { default: 0.055, min: 0.027, max: 0.105, about: 'Width of the surface highlights.' },
  },
  variants: {
    trainWindow: { about: 'Low, wide carriage glass with a passing row of warm lights.', speed: 1.65,
      params: { height: 0.57, columns: 5, span: 0.61, drift: 0.56 }, colors: ['#ebb46a', '#754571', '#ffdeac'] },
    thickGlass: { about: 'A thick blue bevel separates two widely spaced images on heavy glass.',
      params: { rim: 0.05, split: 0.14, lean: 0.42, streak: 0.1, columns: 2 }, colors: ['#65c6cc', '#334380', '#afbff3'] },
    moonlight: { about: 'A small, almost still patch of moonlight drifts on an existing surface.', speed: 0.55,
      parts: { pane: { off: true } }, params: { span: 0.32, lean: 0.11, drift: 0.16, height: 0.96, streak: 0.032 } },
  },
  build: reflection(false), reduced: reflection(true),
});
