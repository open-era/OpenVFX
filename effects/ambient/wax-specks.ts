import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'count' | 'drops' | 'area' | 'rise' | 'size' | 'sway' | 'glow' | 'stretch';

/** Four seconds: a whole number of drawings at 15 and 12 a second, and every stream's longest life divides it. */
const PERIOD = 4;
const ATTACK = 0.3;
const RELEASE = 0.7;

/**
 * Shared builder for the normal and reduced-motion versions.
 * Warm, buoyant wax flecks and slow heavy drops lift off a low band and float upward through a column,
 * glowing hot at birth and cooling toward deeper wax as they climb and fade.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, drops, area, rise, size, sway, glow, stretch } = fx.p;
  const motion = calm ? 0.3 : 1;
  const weave = calm ? 0.35 : 1;
  const float = Math.PI / 2;
  // Soft styles draw a crisp light core in the middle of each mark; grow the marks so that core reads at game scale.
  const soften = fx.look.edge > 0.2 ? 1.38 : 1;

  // On stop: soft themes fade and sink the specks away; flat themes shrink them cleanly to nothing.
  const ending =
    fx.look.solid > 0
      ? { size: keys([0, 0.4], [1, 0]) }
      : { size: keys([0, 1], [0.9, 0.4]), alpha: keys([0, 1], [0.9, 0]) };

  // ---- 1. Wax specks: the main glowing flecks, lifting from the low band and cooling from white-hot to deep wax.
  fx.sprites({
    name: 'specks',
    sprite: 'mote',
    rate: count * fx.intensity,
    life: [2, 4],
    from: { shape: 'box', w: area * 2, h: 0.42, at: [0, -0.98] },
    dir: float,
    spread: 0.5,
    speed: [0.05 * rise * motion, 0.16 * rise * motion],
    gravity: -0.4 * rise * motion,
    drag: 0.35,
    wobble: { amp: 0.13 * sway * weave, freq: (0.9 + 0.55 * sway) * (calm ? 0.4 : 1) },
    size: [0.06 * size * soften, 0.1 * size * soften],
    sizeOver: keys([0, 0.14], [0.55, 1], [0.82, 0.95], [1, 0.55]),
    aspect: stretch,
    rot: 'velocity',
    alpha: 0.75 + 0.25 * glow,
    alphaOver: fade(0.12, 0.2),
    material: 'fire',
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: Math.min(1, glow * 1.1),
    close: ending,
  });

  // ---- 2. Wax drops: larger, slower teardrops that carry the heat up in heavy beads.
  fx.sprites({
    name: 'beads',
    sprite: 'drop',
    rate: drops * fx.intensity,
    life: [2.8, 4],
    from: { shape: 'box', w: area * 1.85, h: 0.28, at: [0, -1.04] },
    dir: float,
    spread: 0.32,
    speed: [0.04 * rise * motion, 0.12 * rise * motion],
    gravity: -0.36 * rise * motion,
    drag: 0.4,
    wobble: { amp: 0.09 * sway * weave, freq: (0.7 + 0.35 * sway) * (calm ? 0.45 : 1) },
    size: [0.08 * size * soften, 0.13 * size * soften],
    sizeOver: keys([0, 0.15], [0.55, 1], [0.84, 0.96], [1, 0.6]),
    aspect: [1.05, 1.32],
    rot: 'velocity',
    alpha: 0.78 + 0.22 * glow,
    alphaOver: fade(0.14, 0.22),
    material: 'fire',
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: Math.min(1, glow * 0.95),
    close: ending,
  });

  // ---- 3. Glints: tiny hot sparks that blink and turn as the wax climbs past them.
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: count * 0.45 * fx.intensity,
    life: [1, 2],
    from: { shape: 'box', w: area * 1.9, h: 1.25, at: [0, -0.45] },
    dir: float,
    spread: 0.7,
    speed: [0.05 * rise * motion, 0.16 * rise * motion],
    gravity: -0.32 * rise * motion,
    drag: 0.4,
    wobble: { amp: 0.1 * sway * weave, freq: (1.2 + 0.5 * sway) * (calm ? 0.4 : 1) },
    size: [0.06 * Math.max(0.78, size) * soften, 0.092 * Math.max(0.78, size) * soften],
    sizeOver: keys([0, 0.12], [0.12, 1], [0.55, 0.72], [0.86, 1], [1, 0.35]),
    rot: [0, TAU],
    spin: calm ? [-0.5, 0.5] : [-2.4, 2.4],
    alpha: 0.75 + 0.25 * glow,
    alphaOver: fade(0.15, 0.26),
    material: 'embers',
    color: ['core', 'accent', 'primary'],
    glow: Math.min(1, glow * 1.15),
    close: ending,
  });

  // ---- 4. Warm light for lit hosts, pooling low where the wax lifts off.
  fx.light({
    name: 'warmLight',
    pos: [0, -0.7],
    color: 'primary',
    intensity: (u: number) => 0.28 + 0.06 * Math.cos(u * TAU * 2),
    radius: area * 1.35,
    close: { alpha: keys([0, 1], [0.9, 0]) },
  });

  // Low, warm hush that loops seamlessly and stops with the effect.
  fx.sound('hum', { loop: true, volume: 0.13, pitch: 1.18 });
}

export default defineEffect({
  id: 'ambient.wax-specks',
  title: 'Glowing wax specks floating upward',
  category: 'ambient',
  use: 'Play over a candle, brazier or pool of melted wax to show glowing wax flecks and drops lifting slowly into the air; stop it when the warmth dies down.',
  find: {
    en: ['glowing wax specks floating upward', 'glowing wax specks', 'molten wax flecks rising', 'hot wax drops drifting up', 'floating wax embers', 'candle wax sparks rising'],
    zh: ['发光的蜡粒向上飘浮', '熔蜡微粒上升', '蜡屑向上飘', '漂浮的发光蜡滴', '烛蜡光点上升'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.55,
  extentMax: 2.35,
  kind: 'motes',
  objects: [],
  params: {
    count: { default: 12, min: 4, max: 26, about: 'Wax specks that lift off per second.' },
    drops: { default: 2, min: 0, max: 5, about: 'Large slow wax drops per second: 0 for none.' },
    area: { default: 1, min: 0.55, max: 1.55, about: 'Half-width of the column the specks rise through.' },
    rise: { default: 1, min: 0.5, max: 1.25, about: 'How strongly the warm wax lifts upward; 0.5 drifts slowly, 1.25 climbs briskly.' },
    size: { default: 1, min: 0.7, max: 1.45, about: 'Size of the specks, drops and glints.' },
    sway: { default: 1, min: 0.2, max: 1.7, about: 'How widely the specks wander side to side as they rise; 0.2 is nearly straight.' },
    glow: { default: 0.9, min: 0.2, max: 1, about: 'How much light each speck glows with.' },
    stretch: { default: 1.35, min: 1, max: 1.7, about: 'How far each speck stretches into a drop along its path; 1 keeps it round.' },
  },
  variants: {
    honey: {
      about: 'Thick golden wax drops and few specks float up slowly in a deep amber glow.',
      colors: ['#ffc24a', '#a84a12', '#fff0c4'],
      params: { count: 8, drops: 4, rise: 0.62, size: 1.3, sway: 0.6, stretch: 1.6, glow: 1 },
      speed: 0.85,
    },
    emberDrift: {
      about: 'A brisk updraft of small red-orange wax sparks with no heavy drops.',
      colors: ['#ff5a2a', '#7a1522', '#ffd07a'],
      params: { count: 20, rise: 1.22, size: 0.72, sway: 1.6, stretch: 1.65, glow: 0.95 },
      parts: { beads: { off: true } },
    },
    moonlit: {
      about: 'Pale blue-white wax flecks drift upward in a cool, quiet glow.',
      colors: ['#7fd0ff', '#2b4b9e', '#eaf9ff'],
      params: { count: 16, drops: 1.2, rise: 0.55, size: 0.85, sway: 1.4, stretch: 1.15, glow: 0.72 },
      speed: 0.75,
    },
    glimmer: {
      about: 'Tiny wax specks thick with bright glints twinkling in a pale, low glow.',
      colors: ['#ffe2ad', '#a8643a', '#fffbe8'],
      params: { count: 15, drops: 0.9, size: 0.95, rise: 0.9, sway: 1.3, glow: 1, stretch: 1.1 },
      speed: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
