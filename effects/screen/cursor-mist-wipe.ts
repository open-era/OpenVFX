import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { cursorMist } from '../../shapes/cursor-mist.ts';

type Param = 'width' | 'density' | 'ridge' | 'grain' | 'beads' | 'delay';

export default defineEffect({
  id: 'screen.cursor-mist-wipe',
  title: 'Rectangular mist wipe',
  category: 'screen',
  use: 'Play at the cursor or touch point to clear a growing rectangle through a misted view.',
  find: {
    en: ['rectangular mist wipe from cursor', 'pointer fog reveal', 'clear a box in condensation', 'touch to defog glass', 'expanding rectangular wipe'],
    zh: ['从光标处矩形擦雾', '指针除雾', '矩形开窗', '触摸擦开水汽', '雾面玻璃显现'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: 1.65,
  extent: 4,
  kind: 'fog',
  objects: [],
  params: {
    width: { default: 1.55, min: 0.55, max: 2.6, about: 'Width relative to height of the opening before the last sweep to the edges.' },
    density: { default: 0.81, min: 0.38, max: 1, about: 'Opacity of the unbroken mist around the clearing.' },
    ridge: { default: 0.095, min: 0.035, max: 0.19, about: 'Depth of the bank of displaced vapour in units of half the screen height.' },
    grain: { default: 3.2, min: 1.4, max: 6.5, about: 'Number of broad mist folds per half screen height.' },
    beads: { default: 8, min: 4, max: 15, about: 'Condensation cells per half screen height, with finer drops in a denser grid.' },
    delay: { default: 0.17, min: 0.08, max: 0.33, about: 'Fraction of the play spent misting up before the pointer starts clearing it.' },
  },
  variants: {
    letterbox: { about: 'A long slit opens quickly through a thin film for a panoramic reveal.', params: { width: 2.55, density: 0.55, ridge: 0.045, delay: 0.1 }, speed: 1.35 },
    shower: { about: 'A tall opening parts dense shower steam and coarse drops.', colors: ['#93d2d8', '#476584', '#cef7f0'], params: { width: 0.63, beads: 4.8, ridge: 0.17, density: 0.96 } },
    dawn: { about: 'A slow square reveal through peach and violet morning haze.', colors: ['#e2a1ac', '#685788', '#ffe3ba'], params: { grain: 1.6, width: 1, delay: 0.28, beads: 13 }, speed: 0.78 },
  },
  build(fx) {
    const { width, density, ridge, grain, beads, delay } = fx.p as Record<Param, number>;
    const seed = fx.rand.range(0, 39);
    const k = Math.sqrt(fx.intensity);
    const progress = (u: number) => clamp01((u - delay) / (0.94 - delay));
    const film = (u: number) => ease.smooth(clamp01(u / delay)) * (1 - ease.smooth(clamp01((u - 0.71) / 0.24)));
    const p = { width, ridge: ridge * k, grain, beads, seed, progress, drift: (u: number) => u * 0.32 };
    fx.post(cursorMist, {
      name: 'mist', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, layer: 0 }, alpha: u => film(u) * Math.min(1, density * k),
    });
    fx.post(cursorMist, {
      name: 'dew', anchored: true, color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...p, layer: 1 }, alpha: u => film(u) * Math.min(1, 0.87 * k),
    });
    fx.post(cursorMist, {
      name: 'wetEdge', anchored: true, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...p, layer: 2 }, alpha: u => film(u) * ease.smooth(clamp01(progress(u) * 10)),
    });
    fx.sound('sweep', { at: delay * fx.duration, pitch: 0.83, volume: 0.42 });
  },
  reduced(fx) {
    const { width, density, ridge, grain, beads, delay } = fx.p as Record<Param, number>;
    const p = { width, ridge, grain, beads, seed: fx.rand.range(0, 39), progress: 0.42, drift: 0 };
    const peak = 0.34 + delay * 0.5;
    const alpha = (u: number) => 0.38 * density * ease.smooth(clamp01(u / peak)) * (1 - ease.smooth(clamp01((u - peak) / (0.94 - peak))));
    fx.post(cursorMist, { name: 'mist', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0 }, alpha });
    fx.post(cursorMist, { name: 'dew', anchored: true, color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 1 }, alpha });
    fx.post(cursorMist, { name: 'wetEdge', anchored: true, color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 2 }, alpha });
    fx.sound('sweep', { at: delay * fx.duration, pitch: 0.83, volume: 0.42 });
  },
});
