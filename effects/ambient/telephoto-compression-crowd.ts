import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { crowdRow, telephotoHaze } from '../../shapes/ambient-telephoto-compression-crowd.ts';

type Params =
  | 'rowSpacing'
  | 'crowdDensity'
  | 'fadeDepth'
  | 'umbrellas'
  | 'queueWidth'
  | 'sway'
  | 'bokeh'
  | 'mist';

// Two seconds: exact whole frame count in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const OPEN = 0.34;
const RELEASE = 0.6;

/** Smooth closing scale over release (0 at stop, 1 at end): shrinks cleanly to 0 by e = 0.78. */
function closeScale(e: number): number {
  if (e < 0.1) return 1 + 0.04 * ease.out(e / 0.1);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.1) / 0.68)));
}

/** Smooth closing thin curve for the tram-stop curb ribbon. */
function closeThin(e: number): number {
  return 1 - ease.in(Math.min(1, e / 0.74));
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spacing = fx.p.rowSpacing;
  const density = Math.round(fx.p.crowdDensity);
  const fadeDepth = fx.p.fadeDepth;
  const umbrellas = fx.p.umbrellas;
  const width = fx.p.queueWidth;
  const sway = calm ? 0 : fx.p.sway;
  const bokeh = fx.p.bokeh;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  const flatClose = { size: (e: number) => (closeScale(e) < 0.26 ? 0 : closeScale(e)) };
  const softClose = { size: closeScale, alpha: keys([0, 1], [0.76, 0]) };

  // Depth-plane layout: far -> mid -> near stacked tightly like cut-out cards under a long lens.
  const farY = 0.18 + spacing * 0.95;
  const midY = 0.02 + spacing * 0.22;
  const nearY = -0.14 - spacing * 0.42;

  // ---- 1. Distant Avenue Streetlamp Bokeh & Pale Telephoto Haze ----
  const hazeSize: readonly [number, number] = [width * 1.06, 0.98 + spacing * 0.65];
  const hazePos: Vec2 = [0, farY + 0.22];
  const hazeParams = { bokeh, wash: fadeDepth, sway, solid: flat ? 1 : 0, phase: seed };
  fx.shape(telephotoHaze, {
    name: 'haze',
    loop: false,
    dur: OPEN,
    pos: hazePos,
    size: [
      (u) => hazeSize[0] * (0.4 + 0.6 * ease.outCubic(u)),
      (u) => hazeSize[1] * (0.4 + 0.6 * ease.outCubic(u)),
    ],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.55 : 0,
    alpha: flat ? 1 : fade(0.4, 0),
    p: hazeParams,
  });
  fx.shape(telephotoHaze, {
    name: 'haze',
    at: OPEN,
    pos: hazePos,
    size: hazeSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.55 : 0,
    alpha: 1,
    p: hazeParams,
    close: flat ? flatClose : softClose,
  });

  // Helper to place one depth-plane commuter row (smooth cut-out card rise intro + standing loop + clean close).
  const addRow = (
    name: string,
    delay: number,
    y: number,
    scaleW: number,
    scaleH: number,
    rowDensity: number,
    depth: number,
    coatRole: Role,
    umbRole: Role,
    washRole: Role,
    rowSeed: number,
  ): void => {
    const rowParams = {
      density: Math.min(10, rowDensity),
      umbrellas,
      depth,
      sway,
      solid: flat ? 1 : 0,
      seed: rowSeed,
    };
    const introDur = Math.max(0.14, OPEN - delay);
    fx.shape(crowdRow, {
      name,
      loop: false,
      at: delay,
      dur: introDur,
      pos: (u) => [0, y - 0.16 * (1 - ease.outCubic(u))],
      size: [
        (u) => scaleW * (0.42 + 0.58 * ease.outCubic(u)),
        (u) => scaleH * (0.28 + 0.72 * ease.outBack(u)),
      ],
      color: coatRole,
      color2: umbRole,
      color3: washRole,
      glow: soft ? 0.05 : 0,
      alpha: flat ? 1 : fade(0.3, 0),
      p: rowParams,
    });
    fx.shape(crowdRow, {
      name,
      at: OPEN,
      pos: [0, y],
      size: [scaleW, scaleH],
      color: coatRole,
      color2: umbRole,
      color3: washRole,
      glow: soft ? 0.05 : 0,
      alpha: 1,
      p: rowParams,
      close: flat ? flatClose : softClose,
    });
  };

  // ---- 2. Far Commuter Row: dense, compressed, softened into a pale wash of coats and umbrellas ----
  const farWash: Role = onLight ? 'primary' : 'core';
  addRow(
    'farRows',
    0,
    farY,
    width * 0.88,
    0.68,
    density + 2,
    fadeDepth,
    'secondary',
    'accent',
    farWash,
    (seed + 0.17) % 1,
  );

  // ---- 3. Middle Commuter Row: intermediate scale and partial atmospheric softening ----
  addRow(
    'midRows',
    0.06,
    midY,
    width * 0.95,
    0.78,
    density + 1,
    fadeDepth * 0.48,
    'primary',
    'secondary',
    'accent',
    (seed + 0.53) % 1,
  );

  // ---- 4. Near Commuter Row: crispest foreground cut-out cards in coats and bright umbrellas ----
  addRow(
    'nearRows',
    0.12,
    nearY,
    width * 1.02,
    0.90,
    density,
    0,
    'primary',
    'accent',
    'secondary',
    (seed + 0.81) % 1,
  );

  // ---- 5. Tram-Stop Platform Curb Rail anchoring the stacked queue along the foreground baseline ----
  const curbY = nearY - 0.74;
  const curbW = (pix ? 0.11 : 0.085) * Math.max(0.85, Math.sqrt(chunk));
  const curbPath = (s: number, u: number): Vec2 => {
    const x = -width * 0.94 + s * width * 1.88;
    const ripple = calm ? 0 : 0.012 * Math.sin(u * TAU + s * 3.5);
    return [x, curbY + ripple];
  };
  fx.ribbon({
    name: 'curb',
    loop: false,
    dur: OPEN,
    path: curbPath,
    head: (u) => 0.5 + 0.5 * ease.outCubic(u),
    tail: (u) => 0.5 - 0.5 * ease.outCubic(u),
    width: curbW,
    taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.45,
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : fade(0.2, 0),
    glow: soft ? 0.38 : 0,
    segments: 16,
  });
  fx.ribbon({
    name: 'curb',
    at: OPEN,
    path: curbPath,
    width: curbW,
    taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.45,
    color: ['secondary', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.38 : 0,
    segments: 16,
    close: flat
      ? {
          size: (e) => (closeThin(e) < 0.38 ? 0 : closeThin(e)),
          alpha: (e) => (closeThin(e) < 0.38 ? 0 : 1),
        }
      : { size: closeThin, alpha: keys([0, 1], [0.76, 0]) },
  });

  // ---- 6. Falling Avenue Mist & Fine Rain Motes drifting down across the telephoto depth ----
  // Longest life (1 s) divides PERIOD (2 s) cleanly; real downward gravity (2.4) responds to Styling.gravity & wind.
  const mistRate = fx.p.mist * fx.intensity;
  const mistPaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'primary', 'secondary'];
  const mistSizeOver = pix
    ? keys([0, 0.35], [0.16, 1], [0.74, 0.85], [1, 0])
    : keys([0, 0.2], [0.16, 1], [0.76, 0.78], [1, 0.12]);
  const mistAlphaOver = pix ? undefined : fade(0.14, 0.36);

  if (mistRate > 0) {
    fx.sprites({
      name: 'mist',
      sprite: 'mote',
      rate: mistRate,
      life: [0.5, 1],
      from: { shape: 'box', w: width * 1.75, h: 0.75, at: [0, farY + 0.45] },
      dir: -Math.PI / 2,
      spread: 0.22,
      speed: [0.35, 0.85],
      gravity: 2.4,
      drag: 0.85,
      wobble: { amp: calm ? 0.01 : 0.05, freq: 1.2 },
      size: [0.055, 0.095],
      sizeOver: mistSizeOver,
      alphaOver: mistAlphaOver,
      color: mistPaint,
      glow: 0.82,
      close: { size: keys([0, 1], [0.32, 0]) },
    });

    // Parting mist drift when stopped.
    fx.sprites({
      name: 'mist',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.mist * 0.3 * k)),
      emit: 0.12,
      life: [0.22, 0.32],
      from: { shape: 'box', w: width * 1.4, h: 0.8, at: [0, midY] },
      dir: -Math.PI / 2,
      spread: 0.5,
      speed: [0.5, 1.1],
      gravity: 2.4,
      drag: 1.2,
      size: [0.055, 0.085],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: mistPaint,
      glow: 0.82,
    });
  }

  // ---- 7. Warm Avenue Streetlamp Light ----
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, farY],
    color: 'primary',
    intensity: (u) => 0.72 + 0.2 * Math.sin(u * TAU),
    radius: width * 2.4,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // Subtle telephoto lens compression pull-in and hushed rainy avenue ambience.
  fx.feel({ at: 0.04, zoom: 0.02 });
  fx.sound('rain', { loop: true, volume: 0.28, pitch: 0.85 });
  fx.sound('whoosh', { when: 'stop', volume: 0.32, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.telephoto-compression-crowd',
  title: 'Telephoto Compression Crowd',
  category: 'ambient',
  kind: 'fog',
  objects: ['farRows', 'midRows', 'nearRows', 'curb'],
  source: 'telephoto-compression-crowd/telephoto-tram-queue-stack',
  use: 'Stacked rows of commuter silhouettes in coats and umbrellas seen through a long lens, with distant rows softening into a pale atmospheric wash; place it at a street or tram-stop backdrop and stop it when the scene cuts away.',
  find: {
    en: [
      'telephoto crowd', 'tram queue', 'commuters', 'umbrellas', 'stacked crowd',
      'long lens', 'depth compression', 'street crowd', 'silhouette queue', 'avenue haze',
    ],
    zh: ['长焦人群', '电车站队列', '通勤人群', '雨伞人群', '景深压缩', '剪影人群', '街道人群'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.4,
  center: [0, 0.15],
  extentMax: 3.4,
  elemental: true,
  params: {
    rowSpacing: {
      default: 0.42, min: 0.16, max: 0.85,
      about: 'Vertical gap between the stacked commuter rows: 0.16 squeezes them tight like flat cards, 0.85 opens up the avenue depth.',
    },
    crowdDensity: {
      default: 5, min: 3, max: 8,
      about: 'Number of commuter figures across the front row; rounded to a whole number, with deeper rows packed denser.',
    },
    fadeDepth: {
      default: 0.62, min: 0.15, max: 1,
      about: 'How strongly the far rows soften and dissolve into a pale atmospheric wash of coats and umbrellas.',
    },
    umbrellas: {
      default: 0.55, min: 0.15, max: 1,
      about: 'Share of commuters holding domed umbrellas across the stacked rows.',
    },
    queueWidth: {
      default: 1.95, min: 1.1, max: 2.8,
      about: 'Horizontal span of the tram-stop queue and platform curb, in units.',
    },
    sway: {
      default: 1, min: 0.2, max: 2.2,
      about: 'Amount of gentle shifting and umbrella bobbing among the waiting commuters.',
    },
    bokeh: {
      default: 1, min: 0.2, max: 1.8,
      about: 'Size and prominence of the distant avenue streetlamp bokeh orbs behind the crowd.',
    },
    mist: {
      default: 18, min: 0, max: 44,
      about: 'Fine rain and mist motes drifting down across the compressed avenue per second; 0 for none.',
    },
  },
  variants: {
    rushHour: {
      about: 'A packed twilight commute: tightly squeezed rows, dense umbrellas, warm amber-and-teal streetlamps and steady drizzle.',
      colors: ['#4ec5d4', '#1d3b5c', '#ffb84d'],
      params: { rowSpacing: 0.22, crowdDensity: 8, umbrellas: 0.85, mist: 30 },
    },
    monsoon: {
      about: 'A drenched rainy avenue in slate-blue and bright yellow umbrellas: deep pale wash, wide queue and heavy falling mist.',
      colors: ['#4a8fe7', '#263859', '#ffe14d'],
      params: { fadeDepth: 0.95, umbrellas: 1, queueWidth: 2.5, mist: 40, bokeh: 1.5 },
    },
    sparseWait: {
      about: 'A quiet late-night tram stop: few lone commuters spaced well apart under dim rose-violet lamps, with no mist.',
      colors: ['#a87dff', '#36235c', '#ff7eb6'],
      params: { rowSpacing: 0.72, crowdDensity: 3, umbrellas: 0.25, mist: 0, fadeDepth: 0.35 },
    },
    cardStack: {
      about: 'A crisp graphic paper-theatre cut-out stack: extreme flat compression, bold coral-and-mint contrast and no backdrop haze.',
      colors: ['#ff6b5b', '#2b2d42', '#52e3c2'],
      params: { rowSpacing: 0.18, crowdDensity: 6, fadeDepth: 0.2, sway: 0.5 },
      parts: { haze: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
