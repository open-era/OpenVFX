import { defineEffect } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { dyeFilm } from '../../shapes/dye-film.ts';

export default defineEffect({
  id: 'water.dye-disc',
  title: 'Dye spreading on water',
  category: 'water',
  use: 'Place at the point where a drop of pigment touches still water and spreads into a thin disc of colour.',
  find: {
    en: ['thin colour disc spreading water', 'dye spreading on water', 'floating film of color', 'round ink bloom', 'pigment diffusion', 'marbled dye circle'],
    zh: ['水面色素扩散', '水中颜料晕开', '薄薄的彩色圆盘', '墨滴扩散', '漂浮染料薄膜'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2, extent: 2.1, extentMax: 2.95,
  kind: 'liquid', objects: [], elemental: true,
  params: {
    radius: { default: 1.65, min: 1, max: 2.3, about: 'How far the wet edge travels from the drop.' },
    spread: { default: 2.6, min: 1.4, max: 4.5, about: 'Higher values send the film out faster before it settles.' },
    curl: { default: 0.76, min: 0.18, max: 1.35, about: 'How deeply currents fold the seams of colour.' },
    bands: { default: 2.8, min: 1.2, max: 4.6, about: 'Number of pigment folds from the middle to the edge.' },
    clearAt: { default: 0.42, min: 0.24, max: 0.55, about: 'Fraction of the play before clear water begins eating through the film.' },
    glints: { default: 5, min: 2, max: 9, about: 'Number of small curved reflections around the leading edge.' },
    rippleWidth: { default: 0.036, min: 0.018, max: 0.075, about: 'Thickness of the low wave that runs ahead of the dye.' },
  },
  variants: {
    indiaInk: { about: 'A tight pool of midnight ink opens slowly into a few broad folds.', colors: ['#38569c', '#19133f', '#7696c2'], params: { radius: 1.25, spread: 1.6, bands: 1.4, glints: 2 }, speed: 0.8 },
    oilSlick: { about: 'Wide, tangled ribbons of turquoise, plum and rose ride a broad surface slick.', colors: ['#13d4be', '#502487', '#ff89af'], params: { radius: 2.1, curl: 1.32, bands: 4.2, clearAt: 0.53 }, stretch: [1, 0.72] },
    saffron: { about: 'A quick, smooth wash of golden dye disperses almost as soon as it lands.', colors: ['#ffa416', '#e33d0c', '#ffe47a'], params: { spread: 4.3, clearAt: 0.26, curl: 0.27, rippleWidth: 0.056 }, speed: 1.35 },
    roseBrine: { about: 'A smooth brine pool opens rose pink while red specks along its rim dissolve into the water.', colors: ['#ff9ed4', '#ee4a9c', '#ffd0e8'], params: { radius: 1.9, spread: 3.5, curl: 0.38, bands: 1.6, clearAt: 0.54, glints: 9, rippleWidth: 0.05 }, parts: { glints: { colors: ['#ff3030', '#ff3030', '#ff3030'], size: 2.6, glow: 0 } } },
  },
  build(fx) {
    const { radius, spread, curl, bands, clearAt, glints, rippleWidth } = fx.p as Record<'radius' | 'spread' | 'curl' | 'bands' | 'clearAt' | 'glints' | 'rippleWidth', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 6.28;
    const front = (u: number) => R * (1 - 0.96 * (1 - u) ** spread);
    const clear = (u: number) => Math.max(0, (u - clearAt) / (1 - clearAt));
    const flat = fx.look.solid > 0;

    fx.shape(ring, {
      name: 'ripple', space: 'ground', dur: 1.25, size: 1.22 * R,
      color: 'secondary', color2: 'primary', glow: 0.05,
      p: { radius: u => 0.055 + 0.85 * (1 - (1 - u) ** (spread * 0.79)), width: u => rippleWidth * (1 - u * u) },
      alpha: u => (flat ? 0.82 : 0.45) * (1 - u * u),
    });
    fx.shape(dyeFilm, {
      name: 'pigment', space: 'ground', dur: 2, size: u => front(u) / 0.84,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { phase, bands, curl, clear: u => clear(u) * 1.16, dilution: u => 0.27 + 0.56 * clear(u) },
      alpha: u => flat ? 1 : 0.93 * (1 - clear(u) ** 2),
    });
    // Short tangent strokes ride the film rather than drifting off as particles.
    const count = Math.round(glints);
    for (let i = 0; i < count; i++) {
      const start = phase + (i + fx.rand.next() * 0.42) * 6.283 / count;
      const span = (0.8 + fx.rand.next() * 1.9) / count;
      const reach = 0.84 + fx.rand.next() * 0.089;
      const at = 0.06 + fx.rand.next() * 0.16;
      const dur = 0.75 + fx.rand.next() * 0.46;
      fx.ribbon({
        name: 'glints', space: 'ground', at, dur, color: ['accent', 'core', 'primary'],
        path: (s, u) => {
          const a = start + span * s + 0.14 * u;
          const r = reach * front((at + dur * u) / 2);
          return [r * Math.cos(a), r * Math.sin(a)];
        },
        width: u => R * 0.061 * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s), glow: 0.25,
      });
    }
    fx.sound('hit', { volume: 0.12, pitch: 1.6 });
  },
});
