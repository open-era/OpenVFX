import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { whaleGlow } from '../../shapes/glowing-whale-outline.ts';

type Params = 'length' | 'sink' | 'drift' | 'girth' | 'curl' | 'fluke' | 'width' | 'bloom' | 'sweep' | 'motes';

const DURATION = 2.4;
const START_Y = 0.55;

/** Shared builder; `calm` keeps the whale almost still for reduced motion while the outline still draws in and glows. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length, sink, drift, girth, curl, fluke, width, bloom, sweep, motes } = fx.p;
  const S = length * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const halfW = S * 1.28;
  const halfH = S * 0.84;
  const phase = fx.rand.next() * Math.PI * 2;
  const crest = sweep * (0.94 + 0.12 * fx.rand.next());
  const travel = calm ? 0.22 : 1;
  const sway = (u: number): number => ease.smooth(u) * Math.sin(u * 4.6 + phase);
  const descend = keys([0, 0], [0.1, 0.015], [0.55, 0.4], [0.92, 0.97], [1, 1]);
  const pos = (u: number): Vec2 => [drift * sway(u) * (calm ? 0 : 1), START_Y - sink * travel * descend(u)];
  const rot = (u: number): number => -0.09 * descend(u) * travel;
  const shrink = keys([0, 1], [0.84, 1], [0.96, 0]);
  const sx = (u: number): number => halfW * (flat ? shrink(u) : 1);
  const sy = (u: number): number => halfH * (flat ? shrink(u) : 1);
  const size: [typeof sx, typeof sy] = [sx, sy];
  const glide = keys([0, 0], [0.1, 1], [0.86, 1], [0.97, 0]);
  const marks = keys([0, 0], [0.14, 1], [0.85, 1], [0.95, 0]);
  const veil = keys([0, -0.04], [0.16, 1.08], [1, 1.08]);
  const pass = keys([0, 0], [0.12, 0.08], [crest, 1.06], [1, 1.06]);
  const shapeP = { girth, fluke, curl, width, bloom, sweep: pass, veil };

  fx.shape(whaleGlow, {
    name: 'halo', size, pos, rot, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.85,
    alpha: glide, p: { ...shapeP, layer: 0 },
  });
  fx.shape(whaleGlow, {
    name: 'outline', size, pos, rot, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
    alpha: glide, p: { ...shapeP, layer: 1 },
  });
  fx.shape(whaleGlow, {
    name: 'outline', size, pos, rot, dur: DURATION,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.45,
    alpha: glide, p: { ...shapeP, layer: 2 },
  });
  fx.shape(whaleGlow, {
    name: 'markings', size, pos, rot, dur: DURATION,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.3,
    alpha: marks, p: { ...shapeP, layer: 3 },
  });
  const count = Math.round(motes * fx.intensity);
  const first = Math.ceil(count * 0.45);
  const lateAt = 0.6;
  const lateU = lateAt / DURATION;
  const lateX = drift * sway(lateU) * (calm ? 0 : 1);
  const lateY = START_Y - sink * travel * descend(lateU);
  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: 0.36, count: first,
    life: [0.68, 1.25], emit: 0.5,
    from: { shape: 'line', from: [-0.42 * S, START_Y + 0.11 * S], to: [0.55 * S, START_Y + 0.16 * S] },
    dir: Math.PI * 0.5, spread: 2.4, speed: [0.06, 0.42],
    gravity: -0.26, drag: 2.5,
    size: [0.028, 0.062], sizeOver: u => 1 - 0.5 * u * u,
    alphaOver: u => (1 - u) ** 1.3,
    color: ['core', 'primary', 'secondary'], glow: 1,
  });
  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: lateAt, count: count - first,
    life: [0.6, 1.1], emit: 0.5,
    from: { shape: 'line', from: [lateX - 0.4 * S, lateY + 0.11 * S], to: [lateX + 0.52 * S, lateY + 0.16 * S] },
    dir: Math.PI * 0.5, spread: 2.4, speed: [0.06, 0.42],
    gravity: -0.26, drag: 2.5,
    size: [0.028, 0.062], sizeOver: u => 1 - 0.5 * u * u,
    alphaOver: u => (1 - u) ** 1.3,
    color: ['core', 'primary', 'secondary'], glow: 1,
  });
  fx.sound('bubble', { at: 0.08, volume: 0.32, pitch: 0.82 });
  fx.sound('whoosh', { at: 0.32, volume: 0.18, pitch: 0.66 });
}

export default defineEffect({
  id: 'water.glowing-whale-outline',
  title: 'Glowing whale outline sinking down',
  category: 'water',
  use: 'Place at a spot where a glowing whale spirit outline draws in and sinks slowly down out of the scene.',
  find: {
    en: ['glowing whale outline sinking down', 'sinking whale spirit outline', 'luminous whale silhouette descending', 'ghost whale glow sink'],
    zh: ['发光鲸鱼轮廓下沉', '沉没的发光鲸影', '鲸鱼描边下沉', '灵鲸下潜'],
  },
  events: ['death.enemy', 'water.splash'],
  timing: 'once', duration: DURATION, extent: 1.55, extentMax: 1.9, center: [0, -0.2],
  kind: 'rim', objects: ['markings'], elemental: true,
  params: {
    length: { default: 1.05, min: 0.78, max: 1.32, about: 'Half-size of the whale in world units.' },
    sink: { default: 1.3, min: 0.7, max: 1.9, about: 'How far the whale sinks down in world units.' },
    drift: { default: 0.12, min: 0, max: 0.35, about: 'Side-to-side sway in world units; 0 for a straight descent.' },
    girth: { default: 1, min: 0.8, max: 1.2, about: 'Thickness of the whale body.' },
    curl: { default: 0.45, min: 0.15, max: 0.85, about: 'How much the tail arches up and the nose bends.' },
    fluke: { default: 0.8, min: 0.55, max: 1.15, about: 'How wide the tail flukes open.' },
    width: { default: 0.045, min: 0.03, max: 0.065, about: 'Thickness of the glowing outline.' },
    bloom: { default: 0.12, min: 0.07, max: 0.17, about: 'Spread of the soft halo around the outline.' },
    sweep: { default: 0.45, min: 0.2, max: 0.75, about: 'Fraction of the play before the bright gleam reaches the head.' },
    motes: { default: 14, min: 4, max: 28, about: 'Number of glowing motes rising off the whale.' },
  },
  variants: {
    deepDive: {
      about: 'A cold blue whale plunges deeper and faster, kicking up more motes.',
      colors: ['#7cf0ff', '#3f6dff', '#e6fbff'], speed: 1.3,
      params: { sink: 1.75, curl: 0.7, motes: 22, bloom: 0.15 },
    },
    goldenWhale: {
      about: 'A large amber whale descends slowly in a broad warm glow for a boss departure.',
      colors: ['#ffd25a', '#e08a2b', '#fff6cf'],
      params: { length: 1.22, sink: 1.0, bloom: 0.16, motes: 22, sweep: 0.62 },
    },
    paleGhost: {
      about: 'A small violet spirit outline drifts down faintly with its markings gone.',
      colors: ['#d6b8ff', '#7c5bd6', '#f4e8ff'], scale: 0.78, speed: 0.82,
      params: { width: 0.034, sink: 0.9, motes: 6, bloom: 0.09 },
      parts: { markings: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
