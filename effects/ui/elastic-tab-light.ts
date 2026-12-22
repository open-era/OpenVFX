import { defineEffect } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function envelope(u: number) {
  return smooth(u / 0.1) * smooth((0.94 - u) / 0.23);
}

function labels(text: string) {
  const [source, target] = text.split('|');
  return target === undefined ? ['MAP', 'LOG'] as const : [source || 'MAP', target || 'LOG'] as const;
}

export default defineEffect({
  id: 'ui.elastic-tab-light',
  title: 'Stretchy light bar between labels',
  category: 'ui',
  use: 'Place midway between two tab underlines on selection, with text like MAP|LOG or objects off for your own labels.',
  find: {
    en: ['stretchy light bar between labels', 'elastic tab underline', 'sliding menu selection', 'glowing navigation indicator', 'springy tab switch'],
    zh: ['标签之间伸缩的光条', '弹性下划线', '菜单选中光标', '滑动切换标签', '发光导航条'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 0.84, extent: 2.25, extentMax: 3.15,
  kind: 'hud', needs: ['text'], objects: ['labels'],
  params: {
    gap: { default: 2.28, min: 1.65, max: 3.35, about: 'Distance between the two label centres.' },
    length: { default: 1.47, min: 0.85, max: 1.95, about: 'Resting length of the underline.' },
    width: { default: 0.27, min: 0.15, max: 0.43, about: 'Thickness of the bar at rest.' },
    lag: { default: 0.22, min: 0.08, max: 0.31, about: 'Fraction of the play before the trailing edge follows the tip.' },
    spring: { default: 0.18, min: 0.04, max: 0.34, about: 'How far the ends bounce beyond their stops.' },
    lettering: { default: 0.56, min: 0.32, max: 0.72, about: 'Cap height for short labels; longer names shrink to fit.' },
    halo: { default: 0.44, min: 0.22, max: 0.62, about: 'Radius of the pool of light riding the leading edge.' },
  },
  variants: {
    hairline: { about: 'A quick thin mint stroke for compact menus.', colors: ['#38efbd', '#116e81', '#92ffc8'], speed: 1.35, params: { width: 0.15, gap: 1.8, length: 1.1, spring: 0.06 } },
    taffy: { about: 'A thick pink band pulls tight and springs back with an extra bounce.', colors: ['#ff589d', '#932779', '#ffd175'], speed: 0.83, params: { width: 0.41, lag: 0.31, spring: 0.33, halo: 0.55 } },
    wide: { about: 'A broad amber underline crosses widely spaced navigation headings.', colors: ['#ffba35', '#d14c22', '#fff193'], params: { gap: 3.15, length: 1.92, lag: 0.14, lettering: 0.47 } },
    rifflePop: { about: 'A fast blue riffle slides the bar across labels and springs the chosen one forward with a bright halo pop.', colors: ['#6ad8ff', '#4a5cff', '#e8ffff'], speed: 1.35, params: { gap: 2.7, length: 1.3, width: 0.32, lag: 0.09, spring: 0.34, lettering: 0.68, halo: 0.62 }, parts: { radiance: { size: 1.42, glow: 1.55 }, labels: { size: 1.12, speed: 1.15 } } },
  },
  build(fx) {
    const { gap, length, width, lag, spring, lettering, halo } = fx.p as Record<'gap' | 'length' | 'width' | 'lag' | 'spring' | 'lettering' | 'halo', number>;
    const weight = width * Math.sqrt(fx.intensity);
    const lead = fx.rand.range(0.27, 0.32);
    const shine = fx.rand.range(0.64, 0.85);
    // The front reaches its stop while the back is still anchored to the old tab.
    const travel = (t: number) => gap * (smooth(t) - 0.5) + spring * Math.sin(Math.PI * 2 * smooth((t - 0.76) / 0.83)) * smooth(t);
    const right = (u: number) => travel((u - 0.07) / lead);
    const left = (u: number) => travel((u - 0.07 - lag) / lead);
    const point = (s: number, u: number) => left(u) * (1 - s) + right(u) * s + length * (s - 0.5) * envelope(u);
    const thickness = (u: number) => weight * envelope(u) / Math.sqrt(1 + Math.max(0, right(u) - left(u)) / length);
    const cap = (s: number) => Math.sqrt(1 - Math.max(0, 1 - 14 * Math.min(s, 1 - s)) ** 2);
    const names = labels(fx.label);
    for (const i of [0, 1] as const) {
      const name = names[i];
      const size = Math.min(lettering, gap * 0.82 / Math.max(1, Array.from(name).length));
      fx.text({ name: 'labels', text: name, pos: [(i - 0.5) * gap, 0.32 + lettering * 0.6],
        size: u => size * envelope(u) * (0.84 + 0.16 * (i ? smooth((u - 0.23) / 0.23) : 1 - smooth((u - 0.14) / 0.23))),
        color: i ? 'accent' : 'primary' });
    }
    const gleam = (u: number) => halo * envelope(u) * (0.38 + 0.62 * smooth((u - 0.1) / 0.18) * smooth((0.74 - u) / 0.28));
    if (fx.look.solid === 0) {
      fx.shape(glow, { name: 'radiance', pos: u => [point(shine, u), 0],
        size: [u => halo * 1.24 * envelope(u), u => halo * envelope(u)],
        color: 'primary', alpha: 0.78, glow: 0.9 });
    }
    fx.ribbon({ alpha: envelope, name: 'radiance', path: (s, u) => [point(shine, u) + (s - 0.5) * gleam(u) * 0.32, (s - 0.5) * gleam(u) * 1.65],
      width: u => gleam(u) * 0.6, taper: s => (1 - Math.abs(2 * s - 1)) ** 1.45, segments: 12,
      color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0.35 });
    fx.ribbon({ alpha: envelope, name: 'bar', path: (s, u) => [point(s, u), 0], segments: 40,
      width: thickness, taper: cap, color: ['secondary', 'primary', 'accent'], glow: 0.22 });
    fx.ribbon({ alpha: envelope, name: 'filament', path: (s, u) => [point(0.045 + 0.91 * s, u), thickness(u) * 0.07], segments: 28,
      width: u => thickness(u) * 0.36, taper: cap, color: ['primary', 'core', 'core', 'accent'], glow: 0.8 });
    fx.sound('hit', { at: fx.duration * (0.07 + lead + lag), volume: 0.13, pitch: 1.65 });
  },
  reduced(fx) {
    const { gap, length, width, lettering, halo } = fx.p as Record<'gap' | 'length' | 'width' | 'lettering' | 'halo', number>;
    const names = labels(fx.label);
    const spot = fx.rand.range(0.1, 0.32) * length;
    for (const i of [0, 1] as const) {
      const name = names[i];
      fx.text({ name: 'labels', text: name, pos: [(i - 0.5) * gap, 0.32 + lettering * 0.6],
        size: u => Math.min(lettering, gap * 0.82 / Math.max(1, Array.from(name).length)) * envelope(u), color: i ? 'accent' : 'primary' });
    }
    fx.shape(glow, { name: 'radiance', pos: [gap / 2 + spot, 0], size: u => halo * envelope(u), color: 'primary', alpha: 0.45, glow: 0.6 });
    fx.ribbon({ alpha: envelope, name: 'bar', path: s => [gap / 2 + length * (s - 0.5), 0], width: u => width * envelope(u), color: ['secondary', 'primary', 'accent'] });
    fx.ribbon({ alpha: envelope, name: 'filament', path: s => [gap / 2 + length * (s - 0.5) * 0.87, 0], width: u => width * 0.32 * envelope(u), color: 'core' });
    fx.sound('hit', { at: 0.48, volume: 0.13, pitch: 1.65 });
  },
});
