import { defineEffect } from '../../core/index.ts';
import { dryingTracks } from '../../shapes/drying-tracks.ts';

export default defineEffect({
  id: 'water.drying-rain-streaks',
  title: 'Layered rain streaks drying out',
  category: 'water',
  use: 'Centre on a window or lens after a shower or splash to let fine rain marks dry away before the thicker rivulets and beads.',
  find: {
    en: ['layered rain streaks drying out', 'evaporating raindrops on glass', 'rain trails receding', 'wet window clearing', 'drying rivulets'],
    zh: ['多层雨痕逐渐干涸', '玻璃上的雨滴蒸发', '雨后水痕消退', '窗户上的水珠变干'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.2,
  extent: 2.5, extentMax: 3.4,
  kind: 'drops', objects: [],
  params: {
    radius: { default: 2.5, min: 1.5, max: 3.4, about: 'Half the width of the wet patch in units.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of broad foreground runs, with finer tracks between them.' },
    length: { default: 1, min: 0.56, max: 1.28, about: 'Length of the wet trails above their last drops.' },
    breadth: { default: 1, min: 0.68, max: 1.32, about: 'Width of the water channels before they start thinning.' },
    bead: { default: 1, min: 0.65, max: 1.26, about: 'Size of the round beads left at the foot of each run.' },
    lean: { default: 0.1, min: -0.26, max: 0.26, about: 'Slant of the rain marks left by a crosswind.' },
    hold: { default: 0.11, min: 0.02, max: 0.36, about: 'Fraction of the play before the thickest tracks begin to dry.' },
  },
  variants: {
    drizzle: {
      about: 'Fine upright drizzle clears quickly from a sheltered pane.',
      speed: 1.4, params: { length: 0.62, count: 9, breadth: 0.73, lean: 0, hold: 0.04 },
    },
    squall: {
      about: 'Dense slanting rain leaves long overlapping tracks after a squall.',
      params: { lean: -0.24, count: 10, length: 1.24, breadth: 1.16, hold: 0.24 },
    },
    condensation: {
      about: 'A few thick, slow-drying droplets cling to cold glass.',
      speed: 0.74, params: { count: 4, breadth: 1.28, bead: 1.24, length: 0.57, lean: 0.02 },
      parts: { drizzle: { off: true } },
    },
  },
  build(fx) {
    const { radius, count, length, breadth, bead, lean, hold } = fx.p as Record<
      'radius' | 'count' | 'length' | 'breadth' | 'bead' | 'lean' | 'hold', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const scaleY = 0.87;
    const lanes = Math.round(count);
    // Each film stands upright in its own depth plane so drizzle, traces and rivulets separate with parallax.
    for (const [name, extra, weight, life, slant, zOff, body, edge, shine] of [
      ['drizzle', 7, 0.48, 0.56, 0.7, -0.75, 'secondary', 'primary', 'accent'],
      ['traces', 3, 0.77, 0.79, 1.16, 0, 'accent', 'secondary', 'primary'],
      ['rivulets', 0, 1.18, 1, 1, 0.75, 'primary', 'secondary', 'core'],
    ] as const) {
      fx.shape(dryingTracks, {
        name, pos: [0, 0, zOff], facing: 'upright', size: [size, size * scaleY], dur: fx.duration * life,
        color: body, color2: edge, color3: shine, glow: 0.07,
        alpha: u => fx.look.solid > 0 ? Math.min(1, (1 - u) * 12) : Math.min(1, (1 - u) * 6),
        p: { phase: fx.rand.next(), lanes: lanes + extra, lean: lean * slant,
          breadth: breadth * weight, bead, hold: hold * life * life, length: length * (0.58 + weight * 0.35), scaleY },
      });
    }
    fx.sound('rain', { volume: 0.13 });
  },
});
