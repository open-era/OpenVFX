import { defineEffect, ease, keys } from '../../core/index.ts';
import { hideBath, sinkingPelt } from '../../shapes/rawhide-sink.ts';

export default defineEffect({
  id: 'water.rawhide-sink',
  title: 'Rawhide sinks into cloudy water',
  category: 'water',
  use: 'Play at the waterline of a tanning bath when a fresh hide is lowered into the milky liquor.',
  find: {
    en: ['rawhide sinks into cloudy water', 'submerge a pelt', 'tannery hide soaking bath', 'leather disappears into murky water'],
    zh: ['生皮沉入浑水', '皮革浸泡', '兽皮没入水中', '制革浸灰池'],
  },
  events: ['water.splash', 'item.drop'],
  timing: 'once', duration: 2.4, extent: 2.25, extentMax: 2.8,
  kind: 'liquid', objects: ['hide'],
  params: {
    radius: { default: 2.05, min: 1.65, max: 2.55, about: 'Half-width of the cloudy bath and its wake.' },
    hideSize: { default: 1.04, min: 0.72, max: 1.2, about: 'Size of the rawhide before it buckles.' },
    plunge: { default: 1.68, min: 1.14, max: 1.9, about: 'Seconds for the last corner to pass below the surface.' },
    folds: { default: 0.92, min: 0.24, max: 1.35, about: 'Depth of the curling folds along the skin.' },
    silt: { default: 1, min: 0.48, max: 1.55, about: 'Cloudiness of the water and how quickly it obscures the hide.' },
    bubbles: { default: 14, min: 5, max: 26, about: 'Number of trapped air bubbles released by the folds.' },
    rippleWidth: { default: 0.095, min: 0.03, max: 0.14, about: 'Thickness of the broken wave crests.' },
  },
  variants: {
    limeBath: { about: 'Thick chalky liquor quickly swallows a broad hide.', colors: ['#91b9a1', '#436d70', '#b97c48', '#fff0c5'], params: { silt: 1.5, hideSize: 1.18, plunge: 1.32, bubbles: 22 } },
    stillPond: { about: 'A small skin slips slowly under still green water with a fine wake.', colors: ['#5e9785', '#184053', '#9c593a', '#ffdda4'], params: { bubbles: 5, rippleWidth: 0.03, folds: 0.38, hideSize: 0.8, plunge: 1.88 } },
    quickDunk: { about: 'A tight fold plunges into a narrow bath with a burst of air.', speed: 1.22, params: { radius: 1.7, plunge: 1.15, folds: 1.33, bubbles: 25, rippleWidth: 0.09 } },
  },
  build(fx) {
    const { radius, hideSize, plunge, folds, silt, bubbles, rippleWidth } = fx.p as Record<
      'radius' | 'hideSize' | 'plunge' | 'folds' | 'silt' | 'bubbles' | 'rippleWidth', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.4 : 1;
    const phase = fx.rand.angle();
    const lean = (fx.rand.next() - 0.5) * 0.25;
    const pool = radius * k;
    const h = hideSize * k;
    const settle = (u: number) => 1 - ease.smooth(Math.max(0, Math.min(1, (u - 0.69) / 0.27)));
    const level = (u: number) => 0.72 - 2.12 * (0.58 * u + 0.42 * ease.smooth(u));
    const height = (u: number) => h * (1 - 0.22 * u);
    fx.shape(hideBath, {
      name: 'bath', dur: fx.duration, size: [u => pool * settle(u), u => 0.39 * pool * settle(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, silt, stir: calm },
    });
    // The waterline stays at world y=0 as the skin bends and loses height.
    fx.shape(sinkingPelt, {
      name: 'hide', dur: plunge, color: 'core', color2: 'accent', color3: 'secondary', glow: 0,
      size: [u => h * (1.23 - 0.19 * ease.smooth(u)), height],
      pos: u => [h * 0.075 * calm * Math.sin(phase + 4 * u), level(u) * height(u)],
      p: { level, phase, fold: folds * calm, depth: 0.46 - 0.21 * silt, lean },
    });
    for (let i = 0; i < 3; i++) {
      const at = plunge * (0.04 + 0.28 * i);
      const dur = Math.min(1.04, 2.08 - at);
      for (const side of [-1, 1]) {
        const start = fx.rand.next() * 0.32;
        fx.ribbon({
          name: 'wake', at, dur, color: ['secondary', 'core', 'core', 'primary'],
          width: u => rippleWidth * k * Math.sin(Math.PI * u) * (1 - 0.32 * u),
          taper: s => Math.sin(Math.PI * s) ** 0.6,
          path: (s, u) => {
            const angle = start - 0.62 + 2.06 * s;
            const r = pool * (0.19 + 0.62 * ease.out(u)) * settle((at + u * dur) / fx.duration);
            return [side * r * Math.cos(angle), -0.28 * r * Math.sin(angle) + 0.018 * k * Math.sin(phase + 12 * s + 4 * u)];
          },
        });
      }
    }
    fx.sprites({
      name: 'bubbles', sprite: fx.look.solid > 0 ? 'disc' : 'ring', at: plunge * 0.24, emit: plunge * 0.52,
      count: bubbles * fx.intensity, life: [0.42, 0.68], size: [0.072 * k, 0.126 * k],
      from: { shape: 'box', w: 1.25 * h, h: 0.22 * h, at: [0, -0.17 * h] },
      speed: [0.08 * k, 0.35 * k], gravity: -2.4 * k * calm, drag: 1.3,
      sizeOver: keys([0, 0], [0.3, 1], [0.72, 0.82], [1, 0]), color: ['primary', 'core', 'accent'],
    });
    fx.sound('splash', { at: 0.08, volume: 0.36 });
    fx.sound('bubble', { at: plunge * 0.67, volume: 0.47 });
  },
});
