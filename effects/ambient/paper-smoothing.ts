import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pressedLeaf } from '../../shapes/paper-smoothing.ts';

type Control = 'size' | 'aspect' | 'waves' | 'height' | 'settle' | 'rows' | 'fold';

function press(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { size, aspect, waves, height, settle, rows, fold } = fx.p as Record<Control, number>;
    const salt = fx.rand.angle();
    const rot = fx.rand.range(-0.15, -0.055);
    const span = size * Math.sqrt(fx.intensity);
    const front = (u: number) => {
      const t = clamp01((u - 0.045) / settle);
      return -0.16 + 1.44 * t * (0.87 + 0.13 * t);
    };
    const p = { front, salt, aspect, waves, rows: Math.round(rows), fold,
      height: height * (calm ? 0.55 : 1), drift: calm ? 0.06 : 0.42 };
    const sheet = {
      rot, glow: 0, dur: fx.duration,
      size: (u: number) => span * (0.91 + 0.09 * ease.outCubic(clamp01(u / 0.17)))
        * (1 - ease.smooth(clamp01((u - 0.76) / 0.22))),
    };
    // The page stands in space as a fixed upright surface, reclined just enough to face the raised camera of a
    // lit floor view; turning the scene shows the same sheet from the side instead of a billboard. Its drawing is
    // the sheet face, with the printed rules, the turned corner and the wrinkle highlights sitting at increasing
    // depths in front of the stock. The wrinkle layer bows proud of the page while the ridges are high and lays
    // back onto it as the press runs them out. Flat hosts ignore z and facing, so the 2D view is unchanged.
    const k = span / 2;
    const face: [number, number, number] = [0, 0.47, 1];
    const depth = (z: (u: number) => number) => (u: number): [number, number, number] => [0, 0, z(u)];
    const relax = (u: number) => 1 - ease.smooth(clamp01((u - 0.03) / settle));
    const stockZ = () => 0;
    const rippleZ = (u: number) => (0.020 + 0.045 * relax(u)) * k;
    const ruleZ = () => 0.072 * k;
    const cornerZ = (u: number) => (0.088 + 0.040 * relax(u)) * k;
    fx.shape(pressedLeaf, { ...sheet, facing: face, pos: depth(stockZ), name: 'paper', color: fx.recoloured('paper', true) ? 'primary' : 'core',
      color2: 'primary', color3: 'secondary', p: { ...p, layer: 0 } });
    fx.shape(pressedLeaf, { ...sheet, facing: face, pos: depth(rippleZ), name: 'ripples', color: 'secondary', color2: 'primary',
      color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(pressedLeaf, { ...sheet, facing: face, pos: depth(ruleZ), name: 'ruling', color: 'secondary', color2: 'accent',
      p: { ...p, layer: 2 } });
    fx.shape(pressedLeaf, { ...sheet, facing: face, pos: depth(cornerZ), name: 'corner', color: 'accent', color2: 'primary',
      p: { ...p, layer: 3 } });
    fx.sound('whoosh', { volume: 0.16, pitch: 1.32, at: 0.045 * fx.duration });
  };
}

export default defineEffect({
  id: 'ambient.paper-smoothing', category: 'ambient', title: 'Paper ripples flattening outward',
  use: 'Centre this on a loose note as a press smooths the wrinkled paper from the middle to its edges.',
  find: {
    en: ['paper ripples flattening outward', 'smooth a wrinkled sheet', 'press creases out of paper', 'ruled page settling flat', 'flatten a crumpled note'],
    zh: ['纸张波纹向外抚平', '压平皱纸', '纸页从中心向外展平', '抚平纸张褶皱', '横线纸变平'],
  },
  events: ['ui.select'], kind: 'deform', objects: ['paper', 'ruling', 'corner'],
  timing: 'once', duration: 1.65, extent: 2.1, extentMax: 2.75,
  params: {
    size: { default: 2, min: 1.35, max: 2.6, about: 'Overall size of the sheet and its creases.' },
    aspect: { default: 0.63, min: 0.46, max: 0.78, about: 'Half-height of the page relative to its drawing area.' },
    waves: { default: 3.2, min: 1.8, max: 4.5, about: 'Number of ridges per unit of page radius.' },
    height: { default: 0.066, min: 0.032, max: 0.095, about: 'Buckle height of the loose paper ahead of the press.' },
    settle: { default: 0.62, min: 0.39, max: 0.73, about: 'Fraction of the play taken to smooth the last corner.' },
    rows: { default: 7, min: 4, max: 10, about: 'Number of ink rules across the page.' },
    fold: { default: 0.235, min: 0.14, max: 0.36, about: 'Width of the turned upper corner.' },
  },
  variants: {
    memo: { about: 'A short memo snaps flat in two broad waves.', speed: 1.32, params: { size: 1.55, rows: 4, aspect: 0.48, waves: 2, settle: 0.43 } },
    parchment: { about: 'A warm unlined parchment relaxes slowly under a gentle press.', colors: ['#e4b56a', '#875238', '#cd713e', '#fff4cb'],
      speed: 0.8, params: { aspect: 0.74, height: 0.048, settle: 0.71, fold: 0.16 }, parts: { ruling: { off: true } } },
    crumpled: { about: 'Tight high wrinkles roll out of a heavily dog-eared page.', params: { waves: 4.4, height: 0.091, fold: 0.35, rows: 9, size: 2.35 } },
    inkSoaked: { about: 'A damp ink-stained sheet bucks high and then settles slowly flat.', colors: ['#6b8ba4', '#2f506b', '#071420', '#9ab4c7'],
      speed: 0.86, params: { size: 2.15, waves: 3.4, height: 0.095, settle: 0.7, fold: 0.28, rows: 8 } },
    stickerLiner: { about: 'A pale glossy sticker backing puckers in fine ripples and then flattens smooth.', colors: ['#e9f2f4', '#b4c8d2', '#5e86a3', '#f8fcfd'],
      speed: 1.05, params: { size: 2.1, aspect: 0.62, waves: 3.9, height: 0.082, settle: 0.64, rows: 10, fold: 0.14 } },
  },
  build: press(false), reduced: press(true),
});
