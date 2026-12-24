import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { courtNet, snowCourt } from '../../shapes/ice-snow-volleyball-sprays.ts';

type Params =
  | 'lineBrightness'
  | 'lineWidth'
  | 'courtWidth'
  | 'courtDepth'
  | 'sunSweep'
  | 'netHeight'
  | 'sprayCount'
  | 'glintCount';

const DURATION = 1.55;

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), the lines press in smoothly without rapid spray burst jitter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bright = fx.p.lineBrightness;
  const lineW = fx.p.lineWidth;
  const courtW = fx.p.courtWidth;
  const courtD = fx.p.courtDepth;
  const sweep = fx.p.sunSweep;
  const netH = fx.p.netHeight;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');

  const courtHalfW = courtW * 0.5;
  const courtHalfD = courtD * 0.5;
  const courtY = -0.18;

  // ---- 1. Court (3/4 perspective packed snow court pad with pressed chalk lines, low-sun gleam & crust-over fade) ----
  const courtDur = 1.38;
  const lineUvWidth = 0.046 * lineW;
  const courtScale = (u: number): number => {
    if (u < 0.15) return 0.12 + 0.88 * ease.outBack(u / 0.15);
    if (flat && u > 0.68) {
      const f = 1 - ease.in(clamp01((u - 0.68) / 0.26));
      return f < 0.22 ? 0 : f;
    }
    return 1;
  };
  const courtAlpha = flat
    ? (u: number) => (u < 0.94 ? 1 : 0)
    : keys([0, 0], [0.1, 1], [0.68, 0.96], [0.9, 0.36], [1, 0]);

  fx.shape(snowCourt, {
    name: 'court',
    dur: courtDur,
    space: 'ground',
    pos: [0, courtY],
    size: [(u) => courtW * courtScale(u), (u) => courtD * courtScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: courtAlpha,
    glow: soft ? Math.min(1, 0.45 + 0.28 * bright) : 0,
    p: {
      lineWidth: lineUvWidth,
      brightness: bright,
      reveal: (u) => ease.outCubic(clamp01(u / 0.28)),
      glint: (u) => ease.inOut(clamp01((u - 0.16) / 0.56)),
      crust: (u) => ease.inOut(clamp01((u - 0.56) / 0.44)),
      bloom: soft ? Math.min(1.1, 0.54 + 0.34 * bright) : 0,
    },
  });

  // ---- 2. Net (frosted centre-line volleyball net & twin posts planted directly on the centre-line sidelines) ----
  const netDur = 1.18;
  // Width keeps both posts planted on the court's centre-line sideline markers; height rises & folds cleanly into the snow.
  const netW = courtW * 0.74;
  const netScale = (u: number): number => {
    if (u < 0.18) return 0.12 + 0.88 * ease.outBack(u / 0.18);
    if (u > 0.68) {
      const f = 1 - ease.in(clamp01((u - 0.68) / 0.26));
      return flat && f < 0.22 ? 0 : f;
    }
    return 1;
  };
  const netAlpha = flat
    ? (u: number) => (u < 0.94 ? 1 : 0)
    : keys([0, 0], [0.12, 1], [0.7, 0.92], [1, 0]);

  fx.shape(courtNet, {
    name: 'net',
    at: 0.08,
    dur: netDur,
    pos: (u) => [0, courtY + netH * 0.37 * netScale(u)],
    size: [(u) => netW * courtScale(clamp01((0.08 + u * netDur) / courtDur)), (u) => netH * netScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: netAlpha,
    glow: soft ? Math.min(0.95, 0.4 + 0.26 * bright) : 0,
    p: {
      glint: (u) => ease.inOut(clamp01((u - 0.12) / 0.6)),
      brightness: bright,
      bloom: soft ? Math.min(1, 0.48 + 0.28 * bright) : 0,
    },
  });

  // ---- 3. SunGleam (low winter sun beam catching and sweeping across the freshly pressed chalk edges) ----
  const gleamWidth = (0.11 + 0.085 * sweep) * (0.75 + 0.25 * lineW) * (flat ? 0.9 : 1.15);
  fx.ribbon({
    name: 'sunGleam',
    at: 0.2,
    dur: 0.82,
    path: (s) => {
      const x = lerp(-courtHalfW * 0.86, courtHalfW * 0.86, s);
      const y = courtY + lerp(courtHalfD * 0.34, -courtHalfD * 0.36, s) + Math.sin(s * Math.PI) * (0.16 * sweep);
      return [x, y];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.62)),
    tail: (u) => ease.inOut(clamp01((u - 0.22) / 0.72)),
    width: gleamWidth,
    taper: (s) => Math.max(0.08, Math.sin(s * Math.PI)),
    color: soft ? [hot('sunGleam'), 'accent', 'primary'] : 'accent',
    alpha: flat ? (u) => (u > 0.04 && u < 0.9 ? 1 : 0) : keys([0, 0], [0.18, 0.9], [0.74, 0.72], [1, 0]),
    glow: soft ? Math.min(1, 0.68 + 0.22 * bright) : 0.15,
    segments: 22,
  });

  // ---- 4. PowderSpray (wet-powder snow spray fans arching outward and up off the pressed court sidelines under gravity) ----
  const sprayN = Math.round(fx.p.sprayCount * k);
  const spraySizeOver = pix ? keys([0, 0.5], [0.16, 1], [0.76, 0.7], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.8, 0.65], [1, 0.12]);
  const sprayAlphaOver = pix ? undefined : fade(0.08, 0.35);

  if (sprayN > 0) {
    const halfSpray = Math.max(1, Math.round(sprayN * 0.5));
    // Left sideline & near-left corner powder spray fan arching up-left out of the court.
    fx.sprites({
      name: 'powderSpray',
      at: 0.05,
      emit: calm ? 0.24 : 0.18,
      sprite: 'mote',
      count: halfSpray,
      life: [0.38, 0.68],
      from: {
        shape: 'line',
        from: [-courtHalfW * 0.74, courtY - courtHalfD * 0.36],
        to: [-courtHalfW * 0.54, courtY + courtHalfD * 0.36],
      },
      dir: Math.PI * 0.72,
      spread: 0.68,
      speed: calm ? [1.05, 1.85] : [1.75, 3.2],
      gravity: 5.0,
      drag: 1.5,
      size: pix ? [0.06, 0.095] : [0.08, 0.155],
      sizeOver: spraySizeOver,
      alphaOver: sprayAlphaOver,
      color: onDark ? ['primary', 'accent', 'secondary'] : ['primary', 'secondary'],
      glow: soft ? 0.84 : 0.08,
    });
    // Right sideline & far-right corner powder spray fan arching up-right out of the court.
    fx.sprites({
      name: 'powderSpray',
      at: 0.07,
      emit: calm ? 0.24 : 0.18,
      sprite: 'mote',
      count: Math.max(1, sprayN - halfSpray),
      life: [0.38, 0.68],
      from: {
        shape: 'line',
        from: [courtHalfW * 0.74, courtY - courtHalfD * 0.36],
        to: [courtHalfW * 0.54, courtY + courtHalfD * 0.36],
      },
      dir: Math.PI * 0.28,
      spread: 0.68,
      speed: calm ? [1.05, 1.85] : [1.75, 3.2],
      gravity: 5.0,
      drag: 1.5,
      size: pix ? [0.06, 0.095] : [0.08, 0.155],
      sizeOver: spraySizeOver,
      alphaOver: sprayAlphaOver,
      color: onDark ? ['primary', 'accent', 'secondary'] : ['primary', 'secondary'],
      glow: soft ? 0.84 : 0.08,
    });
  }

  // ---- 5. FrostGlints (sunlit ice crystal sparkles twinkling along the pressed lines as the snow crusts over) ----
  const glintN = Math.round(fx.p.glintCount * k);
  const glintSizeOver = pix ? keys([0, 0.5], [0.2, 1], [0.72, 0.5], [1, 0]) : keys([0, 0.25], [0.25, 1], [0.78, 0.6], [1, 0]);

  if (glintN > 0) {
    fx.sprites({
      name: 'frostGlints',
      at: 0.24,
      emit: 0.36,
      sprite: 'spark',
      count: glintN,
      life: [0.34, 0.62],
      from: {
        shape: 'box',
        w: courtW * 0.8,
        h: courtD * 0.48,
        at: [0, courtY + 0.08],
      },
      dir: Math.PI * 0.5,
      spread: 1.9,
      speed: calm ? [0.35, 0.75] : [0.55, 1.35],
      gravity: 1.9,
      drag: 1.4,
      rot: 'velocity',
      size: pix ? [0.048, 0.078] : [0.055, 0.095],
      aspect: pix ? 1 : flat ? [1.2, 1.8] : [1.8, 2.8],
      sizeOver: glintSizeOver,
      alphaOver: sprayAlphaOver,
      color: [hot('frostGlints'), 'accent', 'primary'],
      glow: Math.min(1, 0.72 + 0.22 * bright),
    });
  }

  // ---- 6. SunLight (low winter sun rim light glowing across the court lines before fading into frost crust) ----
  fx.light({
    name: 'sunLight',
    at: 0.1,
    dur: 1.15,
    pos: [0, courtY + 0.15],
    color: 'accent',
    intensity: keys([0, 0], [0.32, 0.95 * bright], [0.7, 0.6 * bright], [1, 0]),
    radius: courtW * 1.15 + 0.9,
  });

  // ---- Feel & sound ----
  fx.feel({ at: 0.04, shake: Math.min(0.18, 0.06 * k), zoom: 0.015 });
  fx.sound('whoosh', { at: 0, pitch: 1.18, volume: 0.5 });
  fx.sound('sparkle', { at: 0.24, pitch: 1.35, volume: 0.45 });
  fx.sound('sweep', { at: 0.75, pitch: 1.05, volume: 0.38 });
}

export default defineEffect({
  id: 'ice.snow-volleyball-sprays',
  title: 'Snow Volleyball Sprays',
  category: 'ice',
  kind: 'trace',
  objects: ['court', 'net'],
  use: 'Bright chalk-coloured lines press into a packed snow volleyball court with a frosted centre net, wet-powder spray fans and a low winter sun edge glint before softening into frost crust.',
  find: {
    en: ['snow volleyball', 'chalk lines', 'snow court', 'powder spray', 'winter sun', 'frost crust', 'volleyball net', 'court markings'],
    zh: ['雪地排球', '雪场白线', '粉雪喷溅', '冬日低阳', '冰霜结壳', '雪地标线'],
  },
  events: ['level.start', 'land'],
  timing: 'once',
  duration: DURATION,
  attack: 0.18,
  extent: 2.6,
  center: [0, 0.08],
  extentMax: 4.5,
  elemental: true,
  source: 'snow-volleyball-sprays/snow-court-chalk-lines',
  params: {
    lineBrightness: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Brightness and low-sun edge glow intensity of the pressed chalk court lines and net tape.',
    },
    lineWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Thickness of the chalk boundary, attack and centre lines pressed into the wet snow.',
    },
    courtWidth: {
      default: 2.35,
      min: 1.35,
      max: 3.3,
      about: 'Width of the packed snow volleyball court pad in units.',
    },
    courtDepth: {
      default: 1.5,
      min: 0.85,
      max: 2.25,
      about: 'Depth of the snow court footprint from near to far sideline in units.',
    },
    sunSweep: {
      default: 1.0,
      min: 0.25,
      max: 1.9,
      about: 'Width and arc height of the low winter sun glint sweeping across the wet chalk edges.',
    },
    netHeight: {
      default: 0.72,
      min: 0.35,
      max: 1.2,
      about: 'Height of the frosted volleyball net and twin posts above the centre line, in units.',
    },
    sprayCount: {
      default: 24,
      min: 0,
      max: 52,
      about: 'Wet-powder snow spray droplets thrown up as the chalk lines press in; 0 for none.',
    },
    glintCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Sunlit ice crystal sparkles twinkling along the pressed court edges as they crust over; 0 for none.',
    },
  },
  variants: {
    alpineGold: {
      about: 'Low golden-hour winter sun catching bright amber-white chalk lines over a deep glacier-blue snow court with sunlit spray.',
      colors: ['#ffe066', '#28588c', '#ff9642'],
      params: { lineBrightness: 1.65, sunSweep: 1.7, sprayCount: 40, glintCount: 28 },
    },
    freshPowder: {
      about: 'Thick cyan-chalk court lines stamped boldly into a wide soft snow pad, throwing a dense burst of icy powder.',
      colors: ['#7cf0ff', '#2c4c7a', '#d8faff'],
      params: { lineWidth: 1.65, courtWidth: 2.95, courtDepth: 1.9, sprayCount: 48, netHeight: 0.95 },
    },
    duskCrust: {
      about: 'Cool violet-rose twilight court lines crusting slowly over a compact snow pitch with fine frost sparkles and no spray.',
      colors: ['#ff88c8', '#3e2d6e', '#a8c8ff'],
      speed: 0.78,
      params: { lineBrightness: 1.25, courtWidth: 1.85, sprayCount: 0, glintCount: 30, sunSweep: 0.65 },
    },
    practiceLines: {
      about: 'Clean high-contrast lime-chalk boundary markings pressed flat into snow with crisp corner glints and no net.',
      colors: ['#7bff6b', '#1f5448', '#e6ff6e'],
      params: { lineWidth: 1.45, lineBrightness: 1.4, sprayCount: 16, glintCount: 14 },
      parts: { net: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
