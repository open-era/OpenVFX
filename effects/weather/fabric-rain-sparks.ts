import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { rainCloth, rainGlint } from '../../shapes/fabric-rain-sparks.ts';

export default defineEffect({
  id: 'weather.fabric-rain-sparks',
  title: 'Raindrops sparking on fabric',
  category: 'weather',
  use: 'Place at the centre of a wet cloak or awning for a shower that strikes the weave and kicks up little sparks.',
  find: {
    en: ['raindrops sparking on fabric', 'rain striking cloth', 'sparkling drops on a cloak', 'wet canvas glints', 'rain on woven textile'],
    zh: ['雨滴落在布料上迸出火花', '雨打织物', '湿布闪光', '雨滴溅在披风上'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.7, extent: 2.25, extentMax: 3.05, center: [0, 0.65],
  kind: 'drops', objects: ['fabric'], elemental: true,
  params: {
    width: { default: 2, min: 1.45, max: 2.55, about: 'Scale of the cloth and the span of the shower.' },
    weave: { default: 8, min: 4, max: 13, about: 'Number of thread crossings per unit of cloth.' },
    fold: { default: 0.13, min: 0.045, max: 0.21, about: 'Depth of the rolling folds under the drops.' },
    count: { default: 11, min: 6, max: 16, about: 'Number of individual impacts across the swatch.' },
    height: { default: 1.85, min: 1.05, max: 2.35, about: 'Distance the drops fall before they strike.' },
    drop: { default: 0.075, min: 0.038, max: 0.098, about: 'Thickness of each falling streak.' },
    spark: { default: 0.51, min: 0.23, max: 0.68, about: 'Reach of the star that lights a wet thread.' },
    bounce: { default: 3.3, min: 2, max: 4.7, about: 'Speed of the spray rebounding from each hit.' },
  },
  variants: {
    mist: { about: 'Fine, slow drizzle leaves tiny glints on a tightly woven sleeve.', speed: 0.78, params: { count: 7, drop: 0.039, spark: 0.24, weave: 13, bounce: 2.1 } },
    downpour: { about: 'A dense shower hammers a broad, deeply folded awning.', params: { width: 2.45, count: 16, fold: 0.2, drop: 0.078, bounce: 4.4 }, speed: 1.2 },
    goldThread: { about: 'Wide amber stars pick out the coarse threads of a ceremonial sash.', colors: ['#bb6435', '#472454', '#ffcc59', '#fffad6'], params: { weave: 4, fold: 0.065, spark: 0.55, count: 8 } },
    wicker: { about: 'Raindrops flash in golden glints across a stiff, coarsely woven wicker panel.', colors: ['#b07a45', '#553116', '#ffe39a', '#fffaf0'], params: { width: 2.1, weave: 5, fold: 0.05, count: 15, height: 2, drop: 0.07, spark: 0.66, bounce: 3.8 }, speed: 1.05 },
  },
  build(fx) {
    const { width, weave, fold, count, height, drop, spark, bounce } = fx.p as Record<
      'width' | 'weave' | 'fold' | 'count' | 'height' | 'drop' | 'spark' | 'bounce', number>;
    const phase = fx.rand.range(-1.1, 1.1);
    const n = Math.max(1, Math.round(count * fx.intensity));
    const spread = Math.sqrt(fx.intensity);
    const open = keys([0, -0.05], [0.11, 1], [0.77, 1], [0.97, -0.06], [1, -0.06]);
    fx.shape(rainCloth, {
      name: 'fabric', size: width, dur: 1.65, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { weave, fold, phase, open },
    });
    fx.shape(rainCloth, {
      name: 'fabric', size: width, dur: 1.65, color: 'accent', color2: 'secondary', color3: 'core',
      p: { weave, fold, phase, open, hem: 1 },
    });
    for (let i = 0; i < n; i++) {
      // Visit separated lanes in succession rather than sweeping left to right.
      const lane = ((i * 0.618 + 0.5) % 1 - 0.5) * 1.5 + fx.rand.range(-0.048, 0.048);
      const wave = 3.7 * lane + phase;
      const x = lane * width * 0.91;
      const y = width * (fold * (Math.sin(wave) + 0.32 * Math.sin(2 * wave + 0.6)) + fx.rand.range(-0.075, 0.18));
      const start = 0.015 + 0.9 * (i + fx.rand.range(0, 0.4)) / n;
      const flight = fx.rand.range(0.24, 0.32);
      const hit = start + flight;
      const h = height * fx.rand.range(0.76, 1);
      const weight = fx.rand.range(0.82, 1.15);
      // The initial velocity covers three quarters of the drop, gravity the rest.
      const fall = {
        name: 'rain', at: start, count: 1, life: flight, dir: -Math.PI / 2, spread: 0,
        speed: 0.75 * h / flight, gravity: 0.5 * h / (flight * flight),
        sizeOver: keys([0, 0], [0.18, 0.9], [0.88, 1], [1, 0.62]),
      };
      fx.sprites({
        ...fall, from: { shape: 'point', at: [x, y + h + 0.16] }, sprite: 'spark',
        size: drop * weight, aspect: 4.6, color: ['accent', 'primary', 'core'], glow: 0.4,
      });
      fx.sprites({
        ...fall, from: { shape: 'point', at: [x, y + h] }, sprite: 'mote',
        size: 1.25 * drop * weight, aspect: 1.4, rot: Math.PI / 2, color: ['primary', 'core'], glow: 0.6,
      });
      fx.shape(rainGlint, {
        name: 'glints', at: hit, dur: 0.24, pos: [x, y], rot: fx.rand.range(-0.32, 0.32),
        size: keys([0, 0.03], [0.16, spark * weight * spread], [0.46, spark * 0.65 * spread], [1, 0]),
        color: 'core', color2: 'accent', glow: 0.78, p: { stretch: ramp(1.1, 0.35, ease.outCubic) },
      });
      fx.sprites({
        name: 'spray', at: hit, from: { shape: 'point', at: [x, y] }, count: 5, sprite: 'spark',
        life: [0.18, 0.34], dir: Math.PI / 2, spread: 2.7, speed: [0.55 * bounce, bounce], gravity: 15,
        size: [drop * 0.6, drop * 1.06], aspect: [1.1, 2.3], sizeOver: ramp(1, 0),
        color: ['core', 'accent', 'primary'], glow: 0.72,
      });
      if (i % 3 === 0) fx.sound('hit', { at: hit, volume: 0.14, pitch: fx.rand.range(1.45, 1.85) });
    }
  },
});
