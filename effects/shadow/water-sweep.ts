import { defineEffect, fade } from '../../core/index.ts';
import { waterSweep } from '../../shapes/water-sweep.ts';

const duration = 2.4;

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function sweep(fx: Builder, calm: boolean) {
  const { radius, span, lean, rows, swell, current, crossing } = fx.p as Record<'radius' | 'span' | 'lean' | 'rows' | 'swell' | 'current' | 'crossing', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const offset = fx.rand.range(-0.16, 0.16);
  const envelope = fade(0.16, 0.22);
  const open = (u: number) => envelope(Math.min(1, u / 0.975));
  const field = {
    span, lean, rows, swell,
    front: (u: number) => (u - 0.5) * crossing * (calm ? 0.23 : 1) + offset,
    phase: (u: number) => current * u * (calm ? 0.17 : 1),
    open: (u: number) => 0.55 + 0.45 * open(u),
  };
  const base = { dur: duration, size: (u: number) => size * open(u), glow: 0, space: 'ground' as const, facing: 'floor' as const };
  fx.shape(waterSweep, {
    ...base, name: 'water', color: 'primary', color2: 'secondary', color3: 'accent',
    pos: [0, 0, 0],
    p: { ...field, pass: 0 },
  });
  fx.shape(waterSweep, {
    ...base, name: 'shadow', color: 'secondary', color2: 'primary', color3: 'accent',
    pos: u => [0, 0, 0.012 * size * open(u)],
    p: { ...field, pass: 1 },
  });
  fx.shape(waterSweep, {
    ...base, name: 'glitter', color: 'core', color2: 'accent',
    pos: u => [0, 0, 0.035 * size * open(u)],
    p: { ...field, pass: 2 },
  });
  fx.sound('sweep', { at: 0.28 });
}

export default defineEffect({
  id: 'shadow.water-sweep',
  title: 'Sweeping shadow across water',
  category: 'shadow',
  use: 'Place on a lake or river where a passing cloud blots out a path of sunlight on the waves.',
  find: {
    en: ['sweeping shadow across water', 'cloud shadow over waves', 'shade crossing a lake', 'ocean glints darken', 'river surface shadow'],
    zh: ['阴影掠过水面', '云影扫过湖面', '波光变暗', '海面阴影', '河面倒影'],
  },
  events: ['level.start'],
  timing: 'once',
  duration,
  extent: 3.2,
  extentMax: 4.6,
  kind: 'shadow',
  objects: [],
  params: {
    radius: { default: 3.2, min: 1.8, max: 4.6, about: 'Half the width of the water patch in world units.' },
    span: { default: 0.36, min: 0.18, max: 0.56, about: 'Width of the shadow as a fraction of the surface.' },
    lean: { default: 0.42, min: -0.65, max: 0.85, about: 'Tilt the shadow across the crests in either direction.' },
    rows: { default: 12, min: 7, max: 17, about: 'Number of ripples per radius of water.' },
    swell: { default: 0.028, min: 0.008, max: 0.045, about: 'Bend in each crest and in the reflected shadow.' },
    current: { default: 4.5, min: 1.2, max: 8, about: 'How far the travelling ripples advance during the pass.' },
    crossing: { default: 3.7, min: 2.5, max: 5, about: 'Distance swept in water radii, controlling the time spent in shade.' },
  },
  variants: {
    lagoon: {
      about: 'A small slow shadow drifts across clear turquoise shallows.',
      colors: ['#30cdb7', '#116390', '#a5ffde'], speed: 0.72,
      params: { rows: 8, swell: 0.014, span: 0.24, current: 2.1 },
    },
    squall: {
      about: 'A wide storm front sweeps quickly over steep steel-blue chop.',
      colors: ['#578eae', '#293d68', '#b9dbe5'], speed: 1.32,
      params: { lean: -0.52, span: 0.53, rows: 15, swell: 0.042, current: 7.5 },
    },
    sunset: {
      about: 'A long oblique shadow breaks the copper reflections of a low sun.',
      colors: ['#f58a4a', '#753d71', '#ffd383'],
      params: { lean: 0.83, span: 0.31, swell: 0.022, crossing: 2.8 },
    },
    mirror: {
      about: 'A narrow blade shadow slides slowly across the pale silver of a polished mirror.',
      colors: ['#93badb', '#0d1a2b', '#ffffff'], speed: 0.86,
      params: { rows: 7, swell: 0.008, span: 0.18, lean: 0.85, current: 1.4, crossing: 4.4 },
    },
    eclipse: {
      about: 'A broad velvety umbra rimmed with pale corona light drifts slowly over dim indigo water.',
      colors: ['#5268a8', '#0a0d1e', '#ffe3aa'], speed: 0.78,
      params: { lean: 0.8, span: 0.47, rows: 9, swell: 0.014, current: 1.5, crossing: 4.6 },
    },
    feathery: {
      about: 'Fine narrow shadows fray and riffle across bright ocean crests as the shade passes.',
      colors: ['#6cc4e6', '#0a2a47', '#f2fdff'], speed: 1.04,
      params: { rows: 17, swell: 0.045, span: 0.18, lean: 0.66, current: 5.2, crossing: 3.2 },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
