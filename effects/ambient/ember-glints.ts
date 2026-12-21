import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { emberCurrent } from '../../shapes/ember-current.ts';

type Param = 'density' | 'size' | 'speed' | 'curl' | 'stretch' | 'wave' | 'glint';

// The 2D preview frames the effect in a square of `extent` plus the 8% room every sheet gives it.
// The three ember sheets cover that square exactly and their quads reach a little past it, so the
// procedural field can fade out before the quad edge and the 2D view stays the same picture.
const EXTENT = 4;
const VISIBLE_HALF = EXTENT * 1.08;
const QUAD_HALF = 4.6;
const SPAN = QUAD_HALF / VISIBLE_HALF;

function current(fx: Fx<Param>, calm: boolean): void {
  const { density, size, speed, curl, stretch, wave, glint } = fx.p;
  const motion = calm ? 0.055 : 1;
  const field = Math.sqrt(density * fx.intensity);
  const drift = fx.look.wind * 0.035;
  const rise = (0.27 * fx.look.gravity + fx.look.lift * 0.03) * motion;
  // Gold and the warning red supply the heat only in a plain theme. An element or
  // a palette, including one given to just one plane, takes over the entire coal.
  function plane(name: string, depth: number, cells: number, weight: number, tint: number, z: number, yaw: number): void {
    const palette = fx.recoloured(name) || fx.look.element !== null;
    const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
    fx.shape(emberCurrent, {
      name, color: palette ? 'primary' : 'gold', color2: palette ? 'secondary' : 'bad',
      alpha: keys([0, 0], [0.1, 1], [0.8, 1], [0.96, 0], [1, 0]),
      color3: palette ? 'accent' : 'core',
      // Each sheet of embers stands upright in space on its own depth plane: the fine far flecks
      // behind, the cinders in the middle, the brightest glints nearest the camera, the outer two
      // turned a little so they fan apart as the camera moves. In 2D all three project onto the
      // same square as before.
      pos: [0, 0, z], facing, size: QUAD_HALF, glow: 0,
      p: {
        cells: cells * field, radius: weight * size * (1 + 0.22 * fx.look.solid),
        travel: (speed * depth + drift) * motion, rise: rise * depth,
        curl: curl * depth * motion, band: calm ? 0 : wave, tail: stretch,
        phase: fx.rand.next(), glint: glint * (calm ? 0.25 : 1), heat: depth,
        calm: calm ? 1 : 0, tint, span: SPAN,
      },
    });
  }
  plane('flecks', 0.46, 6.1, 0.077, 0.02, -0.8, -0.22);
  plane('cinders', 0.85, 4.2, 0.101, 0.06, 0, 0);
  plane('glints', 1.24, 2.75, 0.112, 0.17, 0.8, 0.22);
  fx.sound('whoosh', { volume: 0.15, pitch: 0.77 });
  fx.sound('sparkle', { at: 0.32, volume: 0.09, pitch: 1.31 });
}

export default defineEffect({
  id: 'ambient.ember-glints',
  title: 'Ember glints across the screen',
  category: 'ambient',
  use: 'Play over the whole view when a gust carries tiny glowing embers past the camera.',
  find: {
    en: ['tiny ember glints across screen', 'windblown cinders', 'embers drifting past camera', 'fire sparks overlay'],
    zh: ['满屏细小火星闪烁', '余烬随风飘过屏幕', '飞舞的火屑', '火星前景'],
  },
  events: ['explode.large', 'barrel.explode'],
  timing: 'once', duration: 2.4, extent: EXTENT,
  kind: 'glints', objects: [], elemental: true,
  params: {
    density: { default: 1, min: 0.4, max: 1.8, about: 'How many flecks cross the view together.' },
    size: { default: 1, min: 0.65, max: 1.45, about: 'Width of the glowing coal in each fleck.' },
    speed: { default: 1.36, min: 0.4, max: 2.5, about: 'Sideways travel of the current in half screen widths.' },
    curl: { default: 0.09, min: 0.015, max: 0.19, about: 'How far eddies bend the path of a fleck.' },
    stretch: { default: 1.32, min: 0.8, max: 2.2, about: 'Length of each glowing sliver relative to its width.' },
    wave: { default: 0, min: 0, max: 1, about: 'Gather the field into a passing crest, with 0 for an even drift.' },
    glint: { default: 1.25, min: 0.4, max: 2, about: 'Span of the glint when a coal turns edge-on.' },
  },
  variants: {
    emberWave: {
      about: 'A dense crest of hot embers sweeps from left to right after a blast.',
      params: { wave: 1, speed: 2.45, curl: 0.14, size: 1.32, density: 1.65, stretch: 1.78 },
      speed: 1.28,
    },
    bankedCoals: {
      about: 'Sparse red coals tumble slowly past a dying fire.',
      colors: ['#ff6329', '#b02413', '#ffb039'], params: { speed: 0.47, density: 0.48, stretch: 0.84, glint: 0.6 },
      speed: 0.72,
    },
    blueDraft: {
      about: 'Long blue sparks race through a sudden furnace draft.',
      colors: ['#36adff', '#5258df', '#c9ffff'], params: { speed: 2.3, stretch: 2.12, curl: 0.04, size: 1.22 },
      speed: 1.5, parts: { flecks: { off: true } },
    },
  },
  build(fx) { current(fx, false); },
  reduced(fx) { current(fx, true); },
});
