import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hexBodyOutline } from '../../shapes/pulsing-hex-body-outline.ts';

type Controls = 'height' | 'width' | 'cells' | 'girth' | 'beats' | 'reach' | 'count' | 'rise';

// Shape geometry: the silhouette sits in body space y -0.846..0.777 and x +/-0.489, mapped to uv with ROOM margin.
const ROOM = 1.18;
const SPAN = 1.608;
const BOTTOM = 0.833;

/** Normal and reduced-motion versions share one builder; `calm` keeps the outline steady and slow. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { height, width, cells, girth, beats, reach, count, rise } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const Q = (H * ROOM) / SPAN;
  const cy = (H * BOTTOM) / SPAN;
  const cycles = calm ? 1 : Math.max(1, Math.round(beats));
  const phase = fx.rand.next();
  const sweepPhase = fx.rand.next();
  const beatAt = (u: number): number => {
    const x = u * cycles + phase;
    if (calm) return 0.48 + 0.14 * Math.sin(TAU * x);
    const w = 0.5 - 0.5 * Math.cos(TAU * x);
    return w * w * w;
  };
  const sweepAt = (u: number): number => (calm ? 0.52 : (u * cycles + sweepPhase) % 1);
  const profile = {
    girth,
    freq: 7.5 * cells,
    width,
    cellLine: 0.016,
    spread: 0.05 * reach,
    band: 0.06 * reach,
  };
  const close = {
    size: keys([0, 1], [0.3, 1.06], [0.62, 0.62], [0.84, 0.14], [0.9, 0]),
  };
  const body = { size: Q, pos: [0, cy] as [number, number], close };

  // Outer halo first, then the honeycomb body, then the bright outline on top.
  fx.shape(hexBodyOutline, {
    ...body, name: 'halo', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.8,
    p: { ...profile, layer: 1, beat: beatAt, sweep: sweepAt },
  });
  fx.shape(hexBodyOutline, {
    ...body, name: 'cells', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.15,
    p: { ...profile, layer: 0, beat: beatAt, sweep: sweepAt },
  });
  fx.shape(hexBodyOutline, {
    ...body, name: 'outline', color: 'primary', color2: 'accent', color3: 'core', glow: 0.55,
    p: { ...profile, layer: 2, beat: beatAt, sweep: sweepAt },
  });

  // Motes rise off the body on its own buoyancy; the game's gravity and wind still move them.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: count * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 0.72 * Q, h: 1.3 * Q, at: [0, cy] },
    dir: Math.PI / 2, spread: 0.55, speed: [0.06 * rise, 0.26 * rise],
    gravity: -0.42 * rise, drag: 0.8,
    size: [0.028 * k, 0.05 * k], sizeOver: keys([0, 0.55], [0.18, 1], [0.72, 0.62], [1, 0]),
    alphaOver: fade(0.14, 0.36), color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  fx.sound('shield', { volume: 0.45 });
  fx.sound('pop', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'aura.pulsing-hex-body-outline',
  title: 'Pulsing hex body outline',
  category: 'aura',
  use: 'Place at a character’s feet while they are marked, warded or scanned: a pulsing hexagonal outline wraps their silhouette until you stop it.',
  find: {
    en: ['pulsing hexagonal body outline', 'hex body outline', 'pulsing hexagon silhouette', 'hexagonal character outline', 'glowing six-sided body aura'],
    zh: ['脉动六边形身体轮廓', '六边形身体描边', '六角人形轮廓', '脉冲六边形轮廓'],
  },
  events: ['ui.target', 'buff.defense'],
  timing: 'sustained',
  duration: 2,
  attack: 0.16,
  release: 0.5,
  center: [0, 1.06],
  extent: 1.55,
  extentMax: 2.4,
  kind: 'rim',
  objects: [],
  elemental: true,
  params: {
    height: { default: 2.05, min: 1.5, max: 2.7, about: 'Height of the outlined figure from feet to crown, in units.' },
    width: { default: 1, min: 0.6, max: 1.6, about: 'Thickness of the outline and its honeycomb lines.' },
    cells: { default: 1, min: 0.65, max: 1.5, about: 'Density of the honeycomb cells; higher draws more, smaller hexagons.' },
    girth: { default: 1, min: 0.82, max: 1.25, about: 'Width of the body silhouette: 1.25 is broader, 0.82 slimmer.' },
    beats: { default: 2, min: 1, max: 4, about: 'Pulses of the outline per two second cycle, rounded to a whole number.' },
    reach: { default: 1, min: 0.6, max: 1.6, about: 'Reach of the soft halo and the chain of hexagons around the outline.' },
    count: { default: 16, min: 0, max: 36, about: 'Motes per second rising off the body; 0 for none.' },
    rise: { default: 1, min: 0.4, max: 1.8, about: 'Upward speed of the rising motes, as a multiplier.' },
  },
  variants: {
    target: {
      about: 'A hot amber lock-on outline that pulses faster for a marked enemy.',
      colors: ['#ff8a1e', '#8f2208', '#ffd166'], params: { beats: 3, width: 1.12 },
    },
    ward: {
      about: 'A broad cyan hexagonal ward with a thick halo for a protected ally.',
      colors: ['#35e0ff', '#0f5f96', '#b8f4ff'], params: { width: 1.4, reach: 1.35, girth: 1.12, beats: 1 },
    },
    surge: {
      about: 'A dense magenta honeycomb that pulses four times a cycle for an overloaded body.',
      colors: ['#ff4fa3', '#7a1fa8', '#ffe08a'], params: { cells: 1.45, beats: 4, width: 0.85, count: 26, rise: 1.3 },
    },
    clean: {
      about: 'A plain thin outline without rising motes, for a quiet status marker.',
      parts: { motes: { off: true } }, params: { width: 0.82, reach: 0.75, cells: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
