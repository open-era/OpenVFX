import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { concourseLane, drySheen, stencilArrows } from '../../shapes/ui-airport-floor-arrows.ts';

type Params =
  | 'stencilSpeed'
  | 'paintWear'
  | 'ochreTint'
  | 'arrowCount'
  | 'stripLength'
  | 'stripWidth'
  | 'sheenWidth'
  | 'scuffDust';

const UP = Math.PI / 2;
const DURATION = 1.25;

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spd = fx.p.stencilSpeed;
  const wear = fx.p.paintWear;
  const tint = fx.p.ochreTint;
  const count = Math.round(fx.p.arrowCount);
  const len = fx.p.stripLength;
  const wid = fx.p.stripWidth;
  const sheenW = fx.p.sheenWidth;
  const dustCount = fx.p.scuffDust;

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Corridor starts at origin (0, 0) and runs forward along +x to `len`.
  const midX = len * 0.5;
  const halfX = len * 0.58;
  const halfY = wid * 0.64;

  // How quickly the sequential tip-to-tail stencil fill completes (as share of DURATION).
  const fillEnd = clamp01(0.56 / Math.sqrt(spd));
  const sheenAt = Math.min(DURATION * 0.52, DURATION * Math.max(0.28, fillEnd * 0.84));
  const sheenDur = Math.min(DURATION - sheenAt - 0.16, 0.42);

  // ---- 1. Open parallel concourse floor guide rails ----
  fx.shape(concourseLane, {
    name: 'lane', space: 'ground', dur: DURATION * 0.9,
    pos: [midX, 0], size: [halfX, halfY],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.2 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.92], [0.76, 0.88], [1, 0]),
    p: {
      reveal: (u) => ease.outCubic(clamp01(u / Math.max(0.18, fillEnd * 0.68))),
      wear,
      fade: keys([0, 0.1], [0.12, 1], [0.76, 1], [0.95, 0]),
    },
  });

  // ---- 2. Sequentially stencilled floor arrows filling tip-to-tail along +x ----
  fx.shape(stencilArrows, {
    name: 'arrows', space: 'ground', dur: DURATION * 0.92,
    pos: [midX, 0], size: [halfX, halfY],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.48 : 0.05,
    alpha: flat ? 1 : keys([0, 0.98], [0.76, 0.98], [1, 0]),
    p: {
      count,
      progress: (u) => ease.out(clamp01(u / Math.max(0.24, fillEnd))),
      wear,
      tint,
      exit: (u) => (u < 0.76 ? 0 : ease.in(clamp01((u - 0.76) / 0.22))),
    },
  });

  // ---- 3. Thin diagonal dry-paint sheen crossing the laid arrows ----
  fx.shape(drySheen, {
    name: 'sheen', space: 'ground', at: sheenAt, dur: sheenDur,
    pos: [midX, 0], size: [halfX, halfY],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.95 : 0.15,
    alpha: flat ? 1 : keys([0, 0], [0.18, 0.96], [0.82, 0.9], [1, 0]),
    p: {
      count,
      sweep: calm ? 0.5 : ramp(0, 1, ease.inOut),
      width: 0.19 * sheenW * Math.sqrt(chunk),
      strength: 0.9 + 0.25 * sheenW,
    },
  });

  // ---- 4. Sleek directional guide-stroke ribbon tracing the corridor axis as the arrows lay down ----
  const ribW = (0.036 + 0.016 * sheenW) * Math.sqrt(wid) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'guide', space: 'ground', dur: DURATION * 0.76,
    path: (s) => [len * (0.05 + 0.92 * s), 0],
    head: (u) => ease.outCubic(clamp01(u / Math.max(0.24, fillEnd * 0.9))),
    tail: (u) => (u < 0.28 ? 0 : ease.in(clamp01((u - 0.28) / 0.62))),
    width: (u) => ribW * keys([0, 0.2], [0.16, 1], [0.68, 0.75], [0.94, 0])(u),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? keys([0, 1], [0.86, 1], [0.94, 0]) : keys([0, 0.56], [0.68, 0.56], [0.95, 0]),
    glow: soft ? 0.8 : 0.08,
    segments: 18,
  });

  // ---- 5. Stencil chalk flecks & foot-traffic scuff dust lifting along the floor under real gravity ----
  if (dustCount > 0) {
    // Crisp stencil spray flecks along the fresh arrows.
    fx.sprites({
      name: 'scuff', at: 0.04, sprite: 'spark', count: Math.max(3, dustCount * 0.45) * k, emit: DURATION * fillEnd * 0.68,
      life: [0.2, 0.34], from: { shape: 'box', w: len * 0.88, h: wid * 0.6, at: [midX, 0.06] },
      dir: UP, spread: 1.8, speed: [0.45, 1.05], gravity: 2.6, drag: 2.8,
      size: [0.052, 0.088], aspect: [1.8, 3.0],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.7], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.1, 0.42),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.8 : 0,
    });
    // Foot-traffic scuff dust puffs rising off the arrow edges after the sheen passes and settling back down.
    fx.sprites({
      name: 'scuff', at: sheenAt + 0.04, sprite: 'mote', count: Math.max(3, dustCount * 0.55) * k, emit: 0.16,
      life: [0.18, 0.3], from: { shape: 'box', w: len * 0.92, h: wid * 0.68, at: [midX, 0.04] },
      dir: UP, spread: 2.1, speed: [0.35, 0.95], gravity: 2.2, drag: 2.4,
      wobble: { amp: calm ? 0.02 : 0.09, freq: 2.2 },
      size: [0.055, 0.095],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.7], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.12, 0.42),
      color: ['secondary', 'primary', 'accent'], glow: soft ? 0.45 : 0,
    });
  }

  // ---- 6. Overhead concourse floor sheen light ----
  fx.light({
    name: 'light', at: 0.05, dur: DURATION * 0.86, pos: [midX, 0.25], color: 'accent',
    intensity: keys([0, 0.15], [0.4, 0.65], [0.65, 0.95 * Math.min(1.4, sheenW)], [1, 0]),
    radius: len * 1.15,
  });

  // ---- Crisp stencil sweep & dry-sheen audio ----
  fx.sound('sweep', { pitch: 1.15, volume: 0.42 });
  fx.sound('sparkle', { at: sheenAt + 0.05, pitch: 1.35, volume: 0.36 });
  if (!calm) {
    fx.feel({ at: sheenAt, zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'ui.airport-floor-arrows',
  title: 'Airport Floor Arrows',
  category: 'ui',
  kind: 'glyph',
  objects: ['lane', 'guide'],
  source: 'airport-floor-arrows/ochre-arrow-stencil-fill',
  use: 'Directional wayfinding arrows stencil onto the floor one after another from tip to tail, catch a thin dry sheen and scuff lightly along the edges; point along the route.',
  find: {
    en: ['floor arrows', 'wayfinding arrows', 'airport arrows', 'stencil arrows', 'direction guide', 'concourse path', 'painted arrows', 'route marker'],
    zh: ['地面箭头', '机场指引', '导向箭头', '喷漆箭头', '路线标记'],
  },
  events: ['ui.select', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [1.5, 0],
  extentMax: 4.1,
  elemental: true,
  params: {
    stencilSpeed: { default: 1, min: 0.55, max: 1.8, about: 'How briskly each floor arrow fills in from tip to tail before the dry sheen crosses.' },
    paintWear: { default: 0.65, min: 0, max: 1.5, about: 'How heavily the arrow edges scuff and weather under passing feet after drying; 0 keeps crisp fresh paint.' },
    ochreTint: { default: 0.55, min: 0, max: 1, about: 'Warm tint balance across the stencilled arrow face, shifting from clean primary paint to rich accented contrast.' },
    arrowCount: { default: 3, min: 2, max: 5, about: 'Number of wayfinding arrows laid in sequence along the floor corridor; rounded to a whole number.' },
    stripLength: { default: 3.0, min: 1.8, max: 4.2, about: 'Length of the painted concourse arrow strip along the forward axis, in units.' },
    stripWidth: { default: 1.35, min: 0.8, max: 1.9, about: 'Width of the painted floor arrows and concourse corridor lane, in units.' },
    sheenWidth: { default: 1, min: 0.35, max: 2, about: 'Width and brightness of the thin dry sheen that sweeps across the finished arrows.' },
    scuffDust: { default: 16, min: 0, max: 36, about: 'Loose chalky spray flecks and foot-scuff dust lifted along the corridor; 0 for none.' },
  },
  variants: {
    ochre: {
      about: 'Classic terminal wayfinding paint: warm ochre-gold arrows on a slate concourse floor with a crisp cream sheen.',
      colors: ['#e59f24', '#4d5259', '#ffea8a'],
      params: { ochreTint: 0.7, paintWear: 0.85, sheenWidth: 1.3 },
    },
    runway: {
      about: 'A long five-arrow departure lane painted in signal cyan with a brisk stencil sweep and wide sheen.',
      colors: ['#26d9ff', '#2b3d54', '#d9fbff'],
      params: { arrowCount: 5, stripLength: 3.9, stencilSpeed: 1.5, sheenWidth: 1.6 },
      speed: 1.2,
    },
    weathered: {
      about: 'Heavily trodden terminal paint with deep scuffed edges, slow fading strokes and thick passing dust.',
      colors: ['#d4883b', '#524942', '#f2cf8d'],
      params: { paintWear: 1.45, scuffDust: 32, stencilSpeed: 0.7 },
      speed: 0.85,
    },
    hazard: {
      about: 'A short, wide caution marker in vivid warning orange and yellow with two bold arrows.',
      colors: ['#ff5a1f', '#3d2c28', '#ffe63b'],
      params: { arrowCount: 2, stripWidth: 1.8, stripLength: 2.2, ochreTint: 0.9 },
    },
    clean: {
      about: 'Freshly painted crisp stencil arrows with zero scuff wear, no loose dust and no floor corridor border.',
      params: { paintWear: 0, scuffDust: 0, sheenWidth: 0.7 },
      parts: { lane: { off: true }, scuff: { off: true } },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
