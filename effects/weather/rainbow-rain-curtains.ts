import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

const spectrum: readonly Role[] = ['bad', 'gold', 'good', 'primary', 'secondary', 'accent'];
const flatSpectrum: readonly Role[] = ['bad', 'secondary', 'gold', 'primary', 'good', 'accent'];
const palette: readonly Role[] = ['primary', 'secondary', 'accent', 'primary', 'secondary', 'accent'];
const tau = 2 * Math.PI;
type Knobs = 'width' | 'height' | 'sway' | 'folds' | 'count' | 'length' | 'thickness' | 'beads';

function build(fx: Fx<Knobs>): void {
  const { width, height, sway, folds, count, length, thickness, beads } = fx.p as Record<Knobs, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const life = calm ? 2 : 1;
  const phase = tau * fx.rand.int(10000) / 10000;
  const spacing = width / spectrum.length;
  const swing = sway * (calm ? 0.28 : 1);
  const size = thickness / Math.sqrt(fx.look.chunk);
  const close = { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.5, 0]) };
  const up = fx.look.gravity < 0 ? -1 : 1;
  const drag = 4 / life;

  for (let i = 0; i < spectrum.length; i++) {
    const x = (i - 2.5) * spacing;
    const angle = phase + i * 0.81;
    const z = Math.sin(angle) * spacing * 0.72;
    const span = height * (0.94 + 0.06 * Math.sin(angle * 2));
    const top = up * span * 0.5;
    const speed = span / life;
    const stripe = (flat ? flatSpectrum : spectrum)[i]!;
    const custom = palette[i]!;
    // Terminal velocity at birth keeps a regular spacing all the way down the pleat.
    const fall = {
      life, dir: -up * Math.PI / 2, spread: 0.034,
      speed: speed * Math.abs(fx.look.gravity), gravity: speed * drag, drag,
      alphaOver: fade(0.12, 0.17), close,
    };
    fx.sprites({
      ...fall, name: 'rain', sprite: fx.look.outline > 0 ? 'mote' : 'spark', rate: count * fx.intensity / life,
      from: { shape: 'box', at: [x, top], w: spacing * 0.68, h: 0.24 },
      flight: { from3d: { shape: 'sphere', at: [x, top, z], r: spacing * 0.34 }, flowZ: swing / life },
      wobble: { amp: swing * 0.33, freq: folds / life },
      size: [size * 0.92, size * 1.36], aspect: [length * 0.67, length * (flat ? 1 : 1.4)], rot: 'velocity',
      color: fx.recoloured('rain') ? custom : stripe, alpha: flat ? 0.9 : 0.8, glow: 0.46,
    });

    // Light caught along the folds travels across the curtain, not in lockstep with a drop.
    for (let j = 0; j < 2; j++) {
      const offset = (j - 0.5) * spacing * 0.3;
      const crest = angle + j * 0.23;
      fx.ribbon({
        name: 'folds', segments: 36, close,
        path: (s, u) => [x + offset + swing * Math.sin(crest + folds * s - tau * u), top * (1 - 2 * s)],
        width: size * (j ? 1.2 : 2.8), head: 1, tail: 0,
        taper: s => Math.sin(Math.PI * s) * (0.54 + 0.46 * Math.cos(crest + s * tau * 2)),
        color: fx.recoloured('folds') ? custom : stripe, alpha: flat ? 0.92 : 0.48, glow: 0.65,
      });
    }
    fx.sprites({
      ...fall, name: 'beads', sprite: 'mote', rate: beads * fx.intensity / life,
      from: { shape: 'box', at: [x, top], w: spacing * 0.92, h: 0.16 },
      flight: { from3d: { shape: 'sphere', at: [x, top, z + spacing * 0.47], r: spacing * 0.46 }, flowZ: swing * 0.64 / life },
      wobble: { amp: swing * 0.64, freq: folds / life },
      size: [size * 0.86, size * 1.6], aspect: [1.1, 2.1], rot: 'velocity',
      color: fx.recoloured('beads') ? [custom, 'core', custom] : [stripe, 'core', stripe], glow: 0.6,
    });
  }
  fx.sound('rain', { loop: true, volume: 0.24 + count / 150 });
}

export default defineEffect({
  id: 'weather.rainbow-rain-curtains', title: 'Waving curtains of rainbow rain', category: 'weather',
  use: 'Center on a magical shower to keep rippling bands of prismatic rain falling until stopped.',
  find: {
    en: ['waving curtains of rainbow rain', 'rippling prismatic downpour', 'falling bands of colored rain', 'rainbow shower'],
    zh: ['波动的彩虹雨幕', '七彩雨帘', '彩色雨丝', '流动的彩虹雨'],
  },
  events: ['weather.rain'], timing: 'loop', duration: 2, release: 0.55,
  extent: 4.1, extentMax: 5.7, kind: 'drops', objects: [],
  params: {
    width: { default: 6.6, min: 4.8, max: 8.4, about: 'Full width across the six colors.' },
    height: { default: 6.2, min: 4.3, max: 8, about: 'Distance a drop falls through the tallest fold.' },
    sway: { default: 0.39, min: 0.12, max: 0.68, about: 'Sideways reach of a travelling ripple.' },
    folds: { default: 5.8, min: 3, max: 9, about: 'Bend of each fold from top to bottom in radians.' },
    count: { default: 42, min: 22, max: 68, about: 'Rain streaks in flight per band.' },
    length: { default: 6.6, min: 3.2, max: 7.5, about: 'Stretch of the rain streaks relative to their width.' },
    thickness: { default: 0.052, min: 0.04, max: 0.068, about: 'Half width of a typical raindrop.' },
    beads: { default: 12, min: 6, max: 22, about: 'Bright beads of water in front of each stripe.' },
  },
  variants: {
    drizzle: { about: 'A quiet shower of short drops for a distant backdrop.', speed: 0.7, params: { count: 24, length: 3.3, thickness: 0.043, sway: 0.18 } },
    monsoon: { about: 'A wide, fast downpour with long streaks and deep folds.', speed: 1.25, params: { width: 8.2, count: 62, length: 7, sway: 0.6, folds: 8 } },
    moonbow: { about: 'A slender luminous shower with silvery beads for a moonlit clearing.', colors: ['#49a6ff', '#b383ff', '#4eeadf'], params: { width: 4.9, height: 7.6, beads: 20, folds: 4 } },
    fieldVeil: { about: 'A broad, slow-swaying veil of green and gold rain drifting over open fields.', colors: ['#8ed37a', '#e7cf6c', '#7fc8e8', '#fff1c9'], speed: 0.8, glow: 1.3, brightness: 1.08, params: { width: 8.3, height: 5.8, sway: 0.66, folds: 3.4, count: 58, length: 6.2, thickness: 0.062, beads: 10 } },
  },
  build, reduced: build,
});
