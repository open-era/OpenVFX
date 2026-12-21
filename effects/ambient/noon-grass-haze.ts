import { defineEffect, keys, bump } from '../../core/index.ts';
import { heatBlur } from '../../shapes/lens.ts';

const tau = Math.PI * 2;
const settle = keys([0, 1], [0.32, 0.8], [0.85, 0], [1, 0]);
const cool = keys([0, 1], [0.55, 0], [1, 0]);

export default defineEffect({
  id: 'ambient.noon-grass-haze',
  title: 'Noon heat over still grass',
  category: 'ambient',
  use: 'Place at the roots of a sunbaked meadow to hang a wavering mirage over grass untouched by wind.',
  find: {
    en: ['midday heat stillness over grass', 'windless meadow', 'summer heat shimmer', 'noon haze', 'parched grassland', 'hot prairie air'],
    zh: ['正午草地热浪', '无风的草丛', '盛夏草原', '暑气蒸腾', '草尖上的热雾'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'loop', duration: 4, release: 0.8,
  extent: 3.5, extentMax: 4.8, center: [0, 1.45],
  kind: 'shimmer', objects: ['grass', 'seedHeads'], needs: ['scene-image'],
  params: {
    span: { default: 5.6, min: 3.8, max: 7.6, about: 'Width of the strip of meadow in units.' },
    tufts: { default: 10, min: 6, max: 14, about: 'Number of rooted fans of grass across the strip.' },
    height: { default: 1.16, min: 0.7, max: 1.65, about: 'Height of the grass, with the tallest seed heads above it.' },
    spread: { default: 0.46, min: 0.23, max: 0.68, about: 'How far the outside leaves arch away from each root.' },
    layers: { default: 7, min: 4, max: 11, about: 'Number of glancing reflections suspended in the hot air.' },
    depth: { default: 1.55, min: 0.85, max: 2.15, about: 'Vertical depth of the shimmering air above the blades.' },
    ripple: { default: 0.085, min: 0.03, max: 0.17, about: 'How deeply each mirage bends and refracts the scene.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole ripples through the air per four seconds.' },
  },
  variants: {
    straw: { about: 'Short dry stubble with a thick blanket of heat over a harvested field.',
      colors: ['#e3a742', '#975329', '#ffde81', '#fff4c2'], params: { height: 0.72, tufts: 14, layers: 10, depth: 1.1 } },
    longGrass: { about: 'Tall green blades under a faint slow shimmer at the edge of a pasture.',
      colors: ['#8ab838', '#236746', '#f2d954', '#fff6b8'], params: { height: 1.6, span: 4.4, cycles: 1, layers: 4, spread: 0.34 } },
    saltFlat: { about: 'A wide silver mirage over a few isolated clumps on dry ground.',
      colors: ['#84c2cc', '#746f8b', '#fbb77d', '#fff0c8'], params: { span: 7.4, tufts: 6, ripple: 0.15, depth: 2, cycles: 3 }, parts: { seedHeads: { off: true } } },
    tautLatex: { about: 'Strong heat ripples waver over a long taut strip of stretched red latex under strain.',
      colors: ['#e02840', '#5e0d22', '#ff9a52', '#fff2d0'],
      params: { span: 7.6, tufts: 7, height: 0.7, spread: 0.23, layers: 11, depth: 1.35, ripple: 0.17, cycles: 4 },
      parts: { seedHeads: { off: true } } },
  },
  build(fx) {
    const { span, tufts, height, spread, layers, depth, ripple, cycles } = fx.p as Record<
      'span' | 'tufts' | 'height' | 'spread' | 'layers' | 'depth' | 'ripple' | 'cycles', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(tufts);
    const count = Math.round(layers);
    const beats = Math.round(cycles);
    const flat = fx.look.solid > 0;
    const rand = () => fx.rand.next();

    const ridge = tau * rand();
    const ground = (x: number) => 0.12 * Math.sin(x * 1.9 + ridge) + 0.052 * Math.sin(x * 4.7);
    fx.ribbon({ name: 'grass', segments: 24, width: 0.19 * k,
      path: s => { const x = (s - 0.5) * (span + 0.36); return [x, ground(x)]; },
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.45) * (0.84 + 0.16 * Math.sin(6 * tau * s)),
      color: ['primary', 'secondary', 'primary', 'secondary'], glow: 0, close: { size: settle, alpha: settle },
    });
    // A staggered row of fans. Only the air moves, even at the tips of the seed heads.
    for (let i = 0; i < n; i++) {
      const x = span * ((i + 0.2 + 0.6 * rand()) / n - 0.5);
      const y = ground(x) + 0.045 * rand();
      const h = height * (0.72 + 0.42 * rand());
      const lean = (rand() - 0.5) * 0.28;
      for (let j = 0; j < 5; j++) {
        const side = (j - 2) * 0.5;
        const reach = spread * side * (0.78 + 0.48 * rand());
        const tip = h * (0.86 + rand() * 0.25 - 0.4 * Math.abs(side));
        const foot = x + side * 0.08;
        fx.ribbon({ name: 'grass', segments: 3, width: (0.105 + rand() * 0.065) * k,
          alpha: u => 0.91 + 0.09 * Math.cos(tau * u + x + side),
          path: s => [foot + lean * s + reach * s * s, y + tip * s * (1.42 - 0.42 * s)],
          taper: s => (1 - s) * (0.8 + 1.35 * s),
          color: j % 2 ? ['secondary', 'primary', 'accent'] : ['secondary', 'secondary', 'primary'],
          glow: 0.05, close: { size: settle, alpha: settle },
        });
      }
      if (i % 3 !== 1) {
        const top = h * (1.18 + 0.35 * rand());
        const bend = lean + spread * (rand() - 0.5);
        fx.ribbon({ name: 'seedHeads', segments: 8, width: (flat ? 0.15 : 0.13) * k,
          alpha: u => 0.86 + 0.14 * Math.sin(tau * u + x + top),
          path: s => [x + bend * s * s, y + top * s],
          taper: s => s < 0.75 ? 0.43 : 0.43 * (1 - (s - 0.75) * 4) + 0.92 * Math.sin((s - 0.75) * Math.PI * 4),
          color: ['secondary', 'primary', 'accent', 'accent', 'core'], glow: 0.18, close: { size: settle, alpha: settle },
        });
      }
    }

    // Broken horizontal glints catch successive folds of the same hot air column.
    const origin = rand();
    for (let i = 0; i < count; i++) {
      const level = (i + rand() * 0.5) / count;
      const length = span * (0.19 + 0.21 * rand());
      const lane = (origin + i * 0.618 + 0.065 * rand()) % 1;
      const cx = (lane - 0.5) * (span - length);
      const cy = height * 0.86 + depth * level;
      const phase = tau * rand();
      const wave = (u: number) => tau * beats * u + phase;
      fx.ribbon({ name: 'heat', segments: 9,
        path: (s, u) => [cx + (s - 0.5) * length + ripple * Math.cos(wave(u)),
          cy + ripple * (0.68 * Math.sin(tau * s + wave(u)) + 0.55 * Math.sin(phase + tau * u))],
        width: u => k * (0.112 + ripple * 0.44) * (0.76 + 0.24 * Math.cos(wave(u))),
        taper: s => Math.sin(Math.PI * s), color: ['secondary', i % 2 ? 'accent' : 'core', 'primary'],
        alpha: flat ? 1 : 0.86, glow: 0.4, close: { size: cool, alpha: cool },
      });
    }
    fx.post(heatBlur, { name: 'heat', anchored: true, fallback: 'none',
      p: { width: span * 0.48, height: height + depth, grain: 0.28, rise: beats * 0.42, strength: ripple * k },
      close: { alpha: cool },
    });
    fx.sprites({ name: 'pollen', rate: 3 * fx.intensity, life: 2, sprite: 'mote',
      from: { shape: 'box', w: span * 0.86, h: depth * 0.7, at: [0, height + depth * 0.38] },
      speed: 0, gravity: -0.19, size: [0.045, 0.075], sizeOver: bump(0.5),
      color: ['accent', 'core', 'primary'], glow: 0.68, close: { size: keys([0, 1], [0.32, 0]) },
    });
    fx.sound('rise', { volume: 0.08 });
  },
});
