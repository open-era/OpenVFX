import { defineEffect, type Fx } from '../../core/index.ts';
import { glassGlide, glassGlints, passingFields, roadside, windowFrame } from '../../shapes/bus-window-fields.ts';

type Params =
  | 'height' | 'bands' | 'width' | 'angle' | 'softness' | 'slide' | 'strips' | 'scroll' | 'posts' | 'glints';

/** Whole number helper: parameters that count bands, strips or posts are rounded to a whole number. */
const whole = (n: number): number => Math.max(1, Math.round(n));

/** The window and everything in it, shared by the full play and the calm reduced-motion version. */
function windowView(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const ratio = Math.max(0.3, Math.min(0.95, p.height));
  const k = Math.sqrt(fx.intensity);
  const size = [2.6 * k, 2.6 * ratio * k] as const;
  // Standing parts shrink away over the release, so nothing is left as a ghost in the flat themes.
  const close = { size: (u: number) => Math.max(0, 1 - 1.15 * u) ** 2 };
  const phaseFields = fx.rand.range(0, 1);
  const phaseRoad = fx.rand.range(0, 1);
  const phaseGlide = fx.rand.range(0, 1);
  const phaseGlint = fx.rand.range(0, 1);
  const scroll = calm ? 1 : whole(p.scroll);
  const slide = calm ? 1 : whole(p.slide);

  // The object: a rounded coach window with gasket, trim and tinted glass.
  fx.shape(windowFrame, {
    name: 'window', size, dur: fx.duration, close,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ratio },
  });
  // The object: farmland scrolling past behind the glass.
  fx.shape(passingFields, {
    name: 'fields', size, dur: fx.duration, close,
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { ratio, strips: whole(p.strips), scroll, phase: phaseFields },
  });
  // The object: the roadside hedgerow and its fence posts sweeping past in the foreground.
  fx.shape(roadside, {
    name: 'roadside', size, dur: fx.duration, close,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ratio, posts: whole(p.posts), scroll, phase: phaseRoad },
  });
  // The effect: slanted reflections of sky light gliding across the pane.
  fx.shape(glassGlide, {
    name: 'reflections', size, dur: fx.duration, close,
    color: 'core', color2: 'primary', color3: 'accent',
    p: { ratio, bands: whole(p.bands), width: p.width, angle: p.angle, softness: p.softness, slide, phase: phaseGlide },
  });
  // The effect: sunlit glints twinkling on the glass.
  if (p.glints > 0.5) {
    fx.shape(glassGlints, {
      name: 'glints', size, dur: fx.duration, close,
      color: 'core', color2: 'accent', color3: 'primary',
      p: { ratio, glints: Math.max(1, Math.round(p.glints * k)), scroll, phase: phaseGlint },
    });
  }
  fx.sound('wind', { loop: true, volume: 0.22, pitch: 0.85 });
}

export default defineEffect({
  id: 'vehicle.bus-window-fields',
  title: 'Bus window over passing fields',
  category: 'vehicle',
  kind: 'sweep',
  objects: ['window', 'fields', 'roadside'],
  use: 'Play over a seat-side coach window while the bus rolls past open farmland: sunlit reflections glide across the glass over scrolling field strips, hedges and fence posts. Stop it when the bus stops.',
  find: {
    en: ['bus window reflection', 'passing fields from a bus', 'coach window farmland', 'bus ride window view', 'glass reflection over fields', 'countryside through bus glass'],
    zh: ['公交车窗倒影', '车窗外的田野', '大巴窗玻璃反光', '车窗外掠过的田野', '客车玻璃反射农田'],
  },
  events: [],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  attack: 0.25,
  extent: 2.7,
  params: {
    height: { default: 0.62, min: 0.42, max: 0.85, about: 'Height of the coach window relative to its width.' },
    bands: { default: 2, min: 1, max: 4, about: 'Reflection bands crossing the glass at once, rounded to a whole number.' },
    width: { default: 0.24, min: 0.14, max: 0.56, about: 'Width of each reflection band as a share of the spacing between bands.' },
    angle: { default: 0.3, min: -0.6, max: 0.6, about: 'Slant of the reflection bands across the pane, in radians; negative leans them the other way.' },
    softness: { default: 0.55, min: 0, max: 1, about: 'Softness of the reflection bands: 0 for crisp hard bands, 1 for faint wide sheen.' },
    slide: { default: 2, min: 1, max: 4, about: 'How many band spacings the reflections glide across each loop, rounded to a whole number.' },
    strips: { default: 5, min: 3, max: 8, about: 'Field strips running across the passing farmland, rounded to a whole number.' },
    scroll: { default: 2, min: 1, max: 4, about: 'How many field widths pass across the window each loop, rounded to a whole number.' },
    posts: { default: 8, min: 4, max: 14, about: 'Number of roadside fence posts that pass the window each loop, rounded to a whole number.' },
    glints: { default: 8, min: 0, max: 16, about: 'Sunlit glints twinkling on the glass, rounded to a whole number; 0 for none.' },
  },
  variants: {
    goldenHour: {
      about: 'Warm low sun: golden strips, wide soft glare and slow passing fields.',
      colors: ['#ffb347', '#7c3f1c', '#ffe2a6', '#fff8e0'],
      params: { strips: 4, width: 0.34, softness: 0.78, scroll: 1, slide: 1, glints: 12 },
    },
    rainGlass: {
      about: 'A grey rainy ride: cool washed colour, slim crisp slanted reflections and few glints.',
      colors: ['#6d93b0', '#243b52', '#c4dceb', '#f3fbff'],
      params: { bands: 3, width: 0.16, angle: 0.52, softness: 0.12, scroll: 3, glints: 2 },
    },
    nightCoach: {
      about: 'Night travel: deep blue glass with broad bright reflection bands and sparkling glints.',
      colors: ['#3f5cc2', '#111a36', '#a5bcff', '#f4f7ff'],
      params: { bands: 3, width: 0.34, angle: 0.18, softness: 0.35, slide: 3, glints: 16 },
    },
    expressRide: {
      about: 'A fast express coach: green fields, a crowded hedge and reflections racing by.',
      colors: ['#a6e25a', '#245a33', '#f2ffb4', '#fbffe6'],
      speed: 1.35,
      params: { bands: 3, strips: 7, scroll: 4, slide: 4, posts: 12 },
    },
  },
  build(fx) {
    windowView(fx, false);
  },
  // Reduced motion: the same window and scenery, with the fields and reflections moving slowly.
  reduced(fx) {
    windowView(fx, true);
  },
});
