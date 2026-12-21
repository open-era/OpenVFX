import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { pinholeBank, pinholeLight, pinholeLip } from '../../shapes/sand-pinholes.ts';

export default defineEffect({
  id: 'earth.sand-pinholes',
  title: 'Glowing row of sand pinholes',
  category: 'earth',
  use: 'Place at the midpoint of a buried seam to reveal it as tiny holes lighting up one by one in the sand.',
  find: {
    en: ['glowing row of sand pinholes', 'line of tiny lights in sand', 'sand vents lighting up in sequence', 'glowing holes in a dune'],
    zh: ['沙地上一排发光的针孔', '沙丘亮点连成线', '沙中小孔依次亮起', '发光沙眼'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.85,
  extent: 2.65,
  extentMax: 3.45,
  kind: 'lamprow',
  objects: ['sand', 'holes'],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of pinholes across the seam.' },
    span: { default: 3.7, min: 2.7, max: 4.8, about: 'Distance between the first and last holes.' },
    radius: { default: 0.43, min: 0.31, max: 0.55, about: 'Radius of the disturbed sand as a fraction of hole spacing.' },
    depth: { default: 0.84, min: 0.56, max: 1.12, about: 'Half-depth of the wind-rippled sand patch.' },
    ripples: { default: 5, min: 2, max: 8, about: 'Number of wind ridges across the sand.' },
    sweep: { default: 0.55, min: 0.15, max: 0.85, about: 'Seconds for the light to travel down the row.' },
    glint: { default: 0.82, min: 0.3, max: 1.2, about: 'Length of the star glint above each pinprick.' },
    grains: { default: 6, min: 2, max: 12, about: 'Grains tossed aside as each hole opens.' },
  },
  variants: {
    buriedEmbers: {
      about: 'Four wide, hot vents slowly break through coarse orange sand.',
      params: { count: 4, span: 3.1, radius: 0.54, sweep: 0.82, ripples: 3, grains: 11 },
      colors: ['#ffb037', '#842d24', '#ff5e1e', '#fff4ae'],
    },
    moonTrack: {
      about: 'A long dotted trail of cold light quickly reveals a hidden path.',
      params: { count: 10, span: 4.8, depth: 0.62, sweep: 0.22, glint: 0.4, grains: 3 },
      colors: ['#9bebff', '#394786', '#39c4ff', '#efffff'],
    },
    beacon: {
      about: 'Tall green glints mark a short row without disturbing any loose grains.',
      params: { count: 5, span: 2.8, depth: 1.07, glint: 1.2, radius: 0.49 },
      parts: { grit: { off: true } }, colors: ['#c8ff65', '#386145', '#39f6a3', '#ffffdd'],
    },
    wideLeak: {
      about: 'Four wide pinholes slowly open and glow brighter, letting broad warm light leak through the sand.',
      params: { count: 4, span: 2.7, radius: 0.55, depth: 0.78, ripples: 4, sweep: 0.85, glint: 1.2, grains: 2 },
      colors: ['#d9913f', '#33180b', '#ffa22e', '#fff8dd'],
      glow: 1.9,
      parts: { holes: { size: 1.35 }, lights: { size: 1.35 }, grit: { size: 0.8 } },
    },
  },
  build(fx) {
    const { count, span, radius, depth, ripples, sweep, glint, grains } = fx.p as Record<
      'count' | 'span' | 'radius' | 'depth' | 'ripples' | 'sweep' | 'glint' | 'grains', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const step = span / (n - 1);
    // Keep a readable aperture on dense rows without letting neighbouring lips overlap.
    const r = Math.min(0.56 * step, radius * (0.29 + 0.55 * Math.min(step, 0.92))) * k;
    const travel = fx.reduced ? 0.12 : sweep;
    const sandColor = fx.recoloured('sand') ? 'primary' : 'gold';
    fx.shape(pinholeBank, {
      name: 'sand', space: 'ground', dur: 1.79, size: [0.71 * span * k, depth * k],
      color: sandColor, color2: 'secondary', color3: 'accent', glow: 0,
      p: { ripples, shift: fx.rand.range(0, 9), dyed: fx.recoloured('sand') ? 1 : 0,
        bank: keys([0, 0], [0.12, 1], [0.76, 1], [1, 0]) },
    });

    const p = { count: n, pitch: step * k / r, travel, shift: fx.rand.range(1, 25), glint, calm: fx.reduced ? 1 : 0 };
    const size = [span * k * 0.5 + r, 2.45 * r] as const;
    const alpha = keys([0, 1], [0.94, 1], [1, 0]);
    fx.shape(pinholeLip, {
      name: 'holes', space: 'ground', dur: 1.7, size, p, alpha,
      color: 'secondary', color2: fx.recoloured('holes') ? 'primary' : 'gold', color3: 'accent', glow: 0,
    });
    fx.shape(pinholeLight, {
      name: 'lights', space: 'ground', dur: 1.66, size, p, alpha,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.76,
    });
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const at = 0.075 + travel * t;
      const pos = [(t - 0.5) * span * k, 0] as const;
      fx.sprites({
        name: 'grit', at, from: { shape: 'point', at: pos }, sprite: 'mote', count: grains * fx.intensity,
        dir: Math.PI / 2, spread: 1.04, speed: [1.85 * k, 3.95 * k], gravity: 12 * k, drag: 1.35,
        life: [0.31, 0.54], size: [0.034 * k, 0.061 * k], sizeOver: fall(0, ease.in),
        color: ['core', 'accent', 'primary'], glow: 0.3,
      });
    }
    fx.sound('sparkle', { at: 0.1, volume: 0.45 });
    fx.sound('sparkle', { at: 0.1 + travel, volume: 0.28, pitch: 1.35 });
  },
});
