import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { pressBed, pressBevel } from '../../shapes/letterpress-dents.ts';

export default defineEffect({
  id: 'impact.letterpress-dents',
  title: 'Letterpress dents',
  category: 'impact',
  use: 'Centre on a line of paper when a die presses round dents that fade away one by one from left to right.',
  find: {
    en: ['round letterpress dents fading sequentially', 'row of debossed dots', 'circular impressions fading one by one', 'blind stamped paper', 'pressed dimples disappearing in order'],
    zh: ['一排圆形压痕依次淡出', '凸版印刷凹痕', '纸张盲压圆点', '逐个消失的圆形凹印'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.65,
  extent: 1.75,
  extentMax: 2.32,
  kind: 'deform',
  objects: [],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of circular dies on the press.' },
    radius: { default: 0.3, min: 0.21, max: 0.36, about: 'Radius of each die in effect units.' },
    spacing: { default: 2.3, min: 2.08, max: 2.62, about: 'Distance between centres in die radii.' },
    depth: { default: 0.76, min: 0.28, max: 1, about: 'Width of the cut wall and depth of the shadow on the paper.' },
    lip: { default: 0.13, min: 0.075, max: 0.22, about: 'Width of the raised lip as a share of the die radius.' },
    grain: { default: 0.68, min: 0.12, max: 1.5, about: 'Texture of the fibres along the cut and on the floor.' },
    sweep: { default: 0.89, min: 0.54, max: 1.02, about: 'Seconds between the first and last impressions beginning to fade.' },
    fade: { default: 0.32, min: 0.19, max: 0.44, about: 'Seconds for each individual depression to fade.' },
  },
  variants: {
    blindPress: {
      about: 'Three deep impressions in cream stock for an uninked seal.',
      colors: ['#d6ba91', '#63412e', '#fff5ce'], params: { count: 3, radius: 0.36, depth: 1, lip: 0.19, sweep: 0.67 },
    },
    carbonCopy: {
      about: 'Five close blue pinpricks vanish in a quick pass across a carbon slip.',
      colors: ['#516789', '#131830', '#97c4de'], params: { count: 5, radius: 0.22, spacing: 2.13, fade: 0.22, grain: 1.25 }, speed: 1.35,
    },
    foil: {
      about: 'Four widely spaced, shallow impressions catch the light on polished gold foil.',
      colors: ['#e3942f', '#813716', '#fff3ad'], params: { count: 4, depth: 0.38, spacing: 2.6, lip: 0.21, grain: 0.14, fade: 0.43 },
    },
  },
  build(fx) {
    const { count, radius, spacing, depth, lip, grain, sweep, fade } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'depth' | 'lip' | 'grain' | 'sweep' | 'fade', number
    >;
    const n = Math.round(count);
    const r = radius * Math.sqrt(fx.intensity);
    const cut = 0.92 * (1 - lip);
    const floor = cut - 0.09 - 0.21 * depth;
    const tilt = fx.rand.range(-0.16, 0.16);
    const flat = fx.look.solid > 0;
    for (let i = 0; i < n; i++) {
      const fraction = i / (n - 1);
      const pos: [number, number] = [(i - (n - 1) / 2) * spacing * r, r * fx.rand.range(-0.025, 0.025)];
      const at = fx.reduced ? 0 : fraction * 0.11;
      const dur = 1.56 - (1 - fraction) * sweep - at;
      const pressure = fx.rand.range(0.92, 1.04);
      const rot = tilt + fx.rand.range(-0.045, 0.045);
      const release = (u: number) => ease.smooth(clamp01((1 - u) * dur / fade));
      const size = (u: number) => {
        const down = fx.reduced ? 1 : 0.62 + 0.38 * ease.outBack(clamp01(u * dur / 0.135));
        const recovery = release(u);
        // Finish the flat cut before it spends a stepped frame as a stray pixel.
        const footprint = flat ? clamp01((recovery - 0.12) / 0.88) : 0.92 + 0.08 * recovery;
        return r / 0.92 * down * footprint;
      };
      const bedZ = 0.015;
      const lift = (u: number) => r * pressure * depth * release(u);
      const common = { space: 'ground' as const, at, dur, size, rot, glow: 0, alpha: flat ? 1 : release };
      const bevelAlpha = flat ? 1 : (u: number) => release(u) ** 1.6;
      fx.shape(pressBed, {
        ...common, pos: [pos[0], pos[1], bedZ], name: 'impressions', color: 'primary', color2: 'secondary', color3: 'accent',
        p: { radius: floor + 0.04, grain, depth: u => pressure * depth * release(u) },
      });
      fx.shape(pressBevel, {
        ...common, pos: (u: number) => [pos[0], pos[1], bedZ + 0.46 * lift(u)], alpha: bevelAlpha, name: 'walls', color: 'primary', color2: 'secondary', color3: 'accent',
        p: { inner: floor, outer: cut + 0.02, facing: -1, grain },
      });
      fx.shape(pressBevel, {
        ...common, pos: (u: number) => [pos[0], pos[1], bedZ + 0.01 + 0.78 * lift(u)], alpha: bevelAlpha, name: 'lips', color: 'accent', color2: 'secondary', color3: 'core',
        p: { inner: cut, outer: 0.92, facing: 1, grain },
      });
    }
    fx.sound('hit', { volume: 0.48, pitch: 0.84 });
    fx.sound('hit', { at: 0.105, volume: 0.21, pitch: 1.27 });
  },
});
