import { defineEffect } from '../../core/index.ts';
import { busWindow } from '../../shapes/bus-window-stripes.ts';

export default defineEffect({
  id: 'light.bus-window-stripes',
  title: 'Bus window stripes changing color',
  category: 'light',
  use: 'Center on a bus side window to cycle the colors of its horizontal safety stripes, with objects off for existing glass.',
  find: {
    en: ['bus window stripes changing color', 'bus glass color cycling stripes', 'coach window tint bands', 'color changing transit window decals'],
    zh: ['公交车窗条纹变色', '巴士车窗彩条', '客车玻璃变色条纹', '公交车窗彩色贴膜'],
  },
  events: ['objective'],
  timing: 'loop', duration: 4, release: 0.48,
  extent: 2.55, extentMax: 3.35,
  kind: 'sweep', objects: ['window', 'reflections'],
  params: {
    span: { default: 2.5, min: 1.7, max: 3.3, about: 'Half length of the window in world units.' },
    height: { default: 0.52, min: 0.4, max: 0.68, about: 'Window height as a fraction of its length.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of parallel strips on the glass.' },
    width: { default: 0.74, min: 0.45, max: 0.9, about: 'Share of each stripe spacing covered by tinted film.' },
    spread: { default: 0.95, min: 0.68, max: 1.12, about: 'Height of the striped area in window half-heights.' },
    stagger: { default: 0.29, min: 0.08, max: 0.44, about: 'Color cycle offset between neighboring stripes.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole palette rotations every four seconds.' },
    glint: { default: 0.095, min: 0.04, max: 0.18, about: 'Width of the slanted reflections in the pane.' },
  },
  variants: {
    express: { about: 'Two broad bands change quickly on a long express coach window.', params: { span: 3.15, count: 2, height: 0.41, width: 0.86, cycles: 2 } },
    nightRoute: { about: 'Five thin luminous lines run through violet and mint on a night bus.', colors: ['#20e2c3', '#6445d5', '#ff72bd', '#dcfffa'], params: { count: 5, width: 0.52, stagger: 0.17, glint: 0.05 } },
    shuttle: { about: 'A tall compact shuttle pane with closely synchronized warm stripes.', colors: ['#ff7055', '#a43367', '#ffcf54', '#ffecd0'], params: { height: 0.67, span: 1.85, stagger: 0.1, spread: 0.76, glint: 0.16 } },
  },
  build(fx) {
    const { span, height, count, width, spread, stagger, cycles, glint } = fx.p as Record<
      'span' | 'height' | 'count' | 'width' | 'spread' | 'stagger' | 'cycles' | 'glint', number>;
    const start = fx.rand.range(0, 1);
    const drift = fx.rand.range(-0.14, 0.14);
    const size = span * Math.sqrt(fx.intensity);
    const pane = {
      size: [size, size * height] as const, dur: fx.duration,
      close: { size: (u: number) => Math.max(0, 1 - 1.2 * u) ** 2 },
    };
    const film = {
      ratio: height, count: Math.round(count), coverage: width, spread, stagger, glint,
      phase: (u: number) => start + (fx.reduced ? 0.065 * Math.sin(2 * Math.PI * u) : u * Math.round(cycles)),
      drift: (u: number) => drift + (fx.reduced ? 0 : 0.1 * Math.sin(2 * Math.PI * (u + start))),
    };
    // Back housing, recessed glass pane, stacked hollow rubber-gasket frame, outer tinted stripes, and specular reflections.
    fx.shape(busWindow, { ...pane, name: 'window', facing: [0, 0, -1], pos: [0, 0, -0.055 * size], color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...film, layer: 0 } });
    fx.shape(busWindow, { ...pane, name: 'window', facing: 'upright', pos: [0, 0, -0.042 * size], color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...film, layer: 0 } });
    for (const zf of [-0.022, -0.002, 0.018, 0.038]) {
      fx.shape(busWindow, { ...pane, name: 'window', facing: 'upright', pos: [0, 0, zf * size], color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { ...film, layer: 3 } });
    }
    fx.shape(busWindow, { ...pane, name: 'stripes', facing: 'upright', pos: [0, 0, 0.056 * size], color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.08, p: { ...film, layer: 1 } });
    fx.shape(busWindow, { ...pane, name: 'reflections', facing: 'upright', pos: [0, 0, 0.088 * size], color: 'core', color2: 'primary', color3: 'accent', glow: 0.12, p: { ...film, layer: 2 } });
    fx.sound('sweep', { volume: 0.16, pitch: 0.88 });
  },
});
