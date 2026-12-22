import { defineEffect, ease } from '../../core/index.ts';
import { yamPull } from '../../shapes/yam-stretch.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'ambient.yam-stretch', title: 'Glossy mashed yam stretch', category: 'ambient',
  use: 'Play over a serving of pounded yam when a spoon pulls a sticky strand from the mash and folds it back in.',
  find: {
    en: ['mashed yam stretches and shines', 'pounded yam', 'sticky mash spoon pull', 'glossy elastic food strand', 'stretchy yam paste'],
    zh: ['山药泥拉丝', '捣山药', '芋泥拉伸发亮', '黏稠食物拉丝', '勺子舀起薯泥'],
  },
  events: ['ui.select', 'ui.confirm'], kind: 'deform', objects: ['bowl', 'spoon'],
  timing: 'once', duration: 1.85, extent: 1.6, extentMax: 1.6, center: [0, 1.38],
  params: {
    height: { default: 0.76, min: 0.48, max: 0.84, about: 'How high the spoon lifts the yam above the mound.' },
    reach: { default: 0.32, min: 0.08, max: 0.4, about: 'Sideways reach of the spoon during the pull.' },
    thickness: { default: 0.087, min: 0.052, max: 0.145, about: 'Half-width of the waist of the stretched strand.' },
    folds: { default: 3, min: 2, max: 5, about: 'Number of ridges folded into the mashed yam.' },
    gloss: { default: 1, min: 0.45, max: 1.55, about: 'Width of wet reflections on the spoonful and the strand.' },
    peak: { default: 0.49, min: 0.36, max: 0.6, about: 'Fraction of the play when the spoon reaches its highest point.' },
    fullness: { default: 1, min: 0.78, max: 1.13, about: 'Width of the helping heaped over the rim.' },
  },
  variants: {
    ube: { about: 'Purple yam stretches into a tall fine thread with a bright glaze.', colors: ['#b17cdb', '#613880', '#e5b4fd', '#fff4ff'], params: { height: 0.84, thickness: 0.054, gloss: 1.4 } },
    buttery: { about: 'A generous golden helping folds slowly over the spoon.', colors: ['#ffce68', '#a94e21', '#ffa435', '#fff7cf'], speed: 0.8, params: { fullness: 1.13, thickness: 0.14, reach: 0.13, folds: 2 } },
    quickTaste: { about: 'A small, quick scoop shows a short pull and close ridges.', scale: 0.8, speed: 1.32, params: { height: 0.5, fullness: 0.8, folds: 5, peak: 0.37 } },
  },
  build(fx) {
    const { height, reach, thickness, folds, gloss, peak, fullness } = fx.p as Record<'height' | 'reach' | 'thickness' | 'folds' | 'gloss' | 'peak' | 'fullness', number>;
    const drift = fx.rand.range(-0.045, 0.045);
    const curl = fx.rand.range(0.045, 0.105);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const lift = 1.38 * k;
    const size = (u: number) => 1.6 * k * ease.outCubic(Math.min(u / 0.16, 1)) * (1 - smooth((u - 0.77) / 0.21));
    const pull = (u: number) => smooth((u - 0.09) / (peak - 0.09)) * (1 - smooth((u - peak - 0.06) / (0.77 - peak)));
    const p = {
      lift: (u: number) => height * (calm ? 0.38 + 0.22 * pull(u) : pull(u)),
      offset: (u: number) => drift + reach * (calm ? 0.38 : pull(u)) + (calm ? 0 : 0.07 * Math.sin(6.28 * u)),
      curl, thickness, folds: Math.round(folds), fullness, gloss,
      shine: (u: number) => calm ? 0.55 : smooth((u - peak + 0.23) / 0.41),
    };
    const bowlProfile: readonly (readonly [number, number])[] = [
      [0, -0.851],
      [0.332, -0.851],
      [0.332, -0.78],
      [0.48, -0.71],
      [0.63, -0.58],
      [0.72, -0.45],
      [0.767, -0.396],
      [0.72, -0.37],
      [0, -0.37],
    ];
    const moundProfile: readonly (readonly [number, number])[] = [
      [0, -0.37],
      [0.69, -0.37],
      [0.63, -0.31],
      [0.45, -0.25],
      [0.2, -0.21],
      [0, -0.2],
    ];
    // Solid glazed lathe bowl filled with a domed mash mound, with the pulling strand and spoon rising above it.
    fx.mesh({
      name: 'bowl', pos: [0, 0, lift], size, fallback: 'none',
      geometry: { kind: 'lathe', profile: bowlProfile, segments: 24 },
      color: 'accent', color2: 'secondary', color3: 'core', emissive: 0.12,
    });
    fx.mesh({
      name: 'mash', pos: [0, 0, lift], size, fallback: 'none',
      geometry: { kind: 'lathe', profile: moundProfile, segments: 24 },
      color: 'primary', color2: 'secondary', color3: 'core', emissive: 0.18,
    });
    for (const dz of [-0.07, -0.035]) {
      fx.shape(yamPull, {
        name: 'spoon', pos: [0, lift, dz * k], facing: 'upright', size,
        color: 'secondary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, pass: 0 },
      });
    }
    fx.shape(yamPull, {
      name: 'spoon', pos: [0, lift, 0], facing: 'upright', size,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 0 },
    });
    for (const dz of [-0.24, -0.12, 0.12]) {
      fx.shape(yamPull, {
        name: 'mash', pos: [0, lift, dz * k], facing: 'upright', size,
        color: 'primary', color2: 'secondary', color3: 'secondary', glow: 0, p: { ...p, pass: 1 },
      });
    }
    fx.shape(yamPull, {
      name: 'mash', pos: [0, lift, 0], facing: 'upright', size,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 1 },
    });
    fx.shape(yamPull, {
      name: 'shine', pos: [0, lift, 0.16 * k], facing: 'upright', size,
      color: fx.recoloured('shine') ? 'core' : 'light', color2: 'primary', glow: 0.13, p: { ...p, pass: 2 },
    });
    fx.sound('pop', { at: 0.2, volume: 0.25, pitch: 0.78 });
    fx.sound('sparkle', { at: fx.duration * peak, volume: 0.16 });
  },
});
