import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stereogramDepthFloat, stereogramDotPoster } from '../../shapes/ambient-hidden-depth-dot-stereogram.ts';

type Params =
  | 'dotDensity'
  | 'cellJitter'
  | 'tintSpread'
  | 'depthRelief'
  | 'posterScale'
  | 'gazeSway'
  | 'sheenCycles'
  | 'specks';

const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Smooth closing scale reaching 0 well before release ends with no flat-theme scraps or pop. */
function closePoster(e: number): number {
  if (e < 0.14) return 1 + 0.03 * ease.out(e / 0.14);
  return 1.03 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.62)));
}

/** Both normal and reduced-motion versions share one builder; `calm` removes parallax sway and gloss sweeps. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { dotDensity: density, cellJitter: jitter, tintSpread: tint, depthRelief: relief,
    posterScale: scale, gazeSway, sheenCycles, specks } = fx.p as Record<Params, number>;
  const sway = calm ? 0 : gazeSway;
  const sheen = calm ? 0 : Math.round(sheenCycles);
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Framed 4:3 stereogram poster dimensions in effect units.
  const pw = 2.12 * scale;
  const ph = 1.62 * scale;
  const reliefQuad = 1.24 * scale * (0.8 + 0.18 * relief);
  const reliefW = Math.min(0.11, (0.045 + 0.018 * relief) * (flat ? Math.min(1.4, chunk) : 1));

  const posterParams = { density, jitter, tint, relief, sway, sheen, phase };
  const reliefParams = { relief, sway, width: reliefW, phase };
  // Follow the shader's binocular lock: the crystal peaks halfway through the cycle.
  const lift = (u: number) => {
    const lock = calm ? 0.5 : 0.5 - 0.5 * Math.cos(TAU * u);
    return scale * (0.05 + (0.16 + relief * 0.25) * lock);
  };
  const moteDepth = (u: number, r: number) => scale * (0.02 + (0.18 + 0.54 * r) * u);

  // ---- Opening: poster sheet unrolls cleanly from a tight horizontal card, handing off seamlessly at OPEN.
  const openStep = (u: number): number => (u < 1 ? 1 : 0);
  const openX = (u: number): number => pw * (0.35 + 0.65 * ease.outCubic(u));
  const openY = (u: number): number => ph * (0.28 + 0.72 * ease.outBack(u));

  fx.shape(stereogramDotPoster, {
    name: 'dotCarpet',
    facing: 'upright',
    pos: [0, 0, 0],
    loop: false,
    dur: OPEN,
    size: [openX, openY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: openStep,
    glow: 0.14,
    p: posterParams,
  });

  fx.shape(stereogramDepthFloat, {
    name: 'hiddenRelief',
    facing: 'upright',
    pos: (u) => [0, 0, lift(u)],
    loop: false,
    dur: OPEN,
    size: (u) => reliefQuad * ease.outCubic(u),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: openStep,
    glow: 0.62,
    p: { ...reliefParams, width: (u) => reliefW * ease.out(u) },
  });

  // ---- Standing loop: framed dot-carpet poster, floating stereoscopic crystal relief,
  // twin converging optical gaze-guide ribbons, and buoyant coloured stereogram dot specks.
  fx.shape(stereogramDotPoster, {
    name: 'dotCarpet',
    facing: 'upright',
    pos: [0, 0, 0],
    at: OPEN,
    size: [pw, ph],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.14,
    p: posterParams,
    close: { size: closePoster },
  });

  fx.shape(stereogramDepthFloat, {
    name: 'hiddenRelief',
    facing: 'upright',
    pos: (u) => [0, 0, lift(u)],
    at: OPEN,
    size: reliefQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.62,
    p: reliefParams,
    close: {
      size: keys([0, 1], [0.12, 1.08], [0.64, 0]),
      p: { width: keys([0, 1], [0.58, 0]) },
    },
  });

  // Twin optical gaze-guide ribbons arcing gracefully from the upper alignment dots down to the emerging relief.
  const ribW = (0.042 + 0.016 * relief) * (flat ? Math.min(1.3, chunk) : 1);
  const ribClose = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 1], [0.38, 0]) };
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -1 : 1;
    const delay = OPEN + i * (PERIOD * 0.5);
    fx.ribbon({
      name: 'gazeGuides',
      at: delay,
      dur: PERIOD,
      path: (s: number, u: number): [number, number, number] => {
        const startX = side * 0.4 * scale;
        const startY = 0.76 * scale;
        const driftX = Math.sin(u * TAU + phase * TAU) * 0.1 * sway;
        const x = startX * (1 - s) + driftX * s + side * Math.sin(s * Math.PI) * 0.36 * scale;
        const y = startY * (1 - s) + (-0.06 * scale) * s + Math.sin(s * Math.PI) * 0.24 * scale;
        const z = s * lift(u + i * 0.5) + Math.sin(s * Math.PI) * 0.13 * scale;
        return [x, y, z];
      },
      head: (u) => ease.outCubic(Math.min(1, u * 1.4)),
      tail: (u) => ease.in(Math.max(0, (u - 0.18) / 0.82)),
      width: (u) => ribW * keys([0, 0], [0.16, 1], [0.76, 0.88], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.72,
      glow: 0.78,
      segments: 18,
      close: ribClose,
    });
  }

  // Buoyant coloured stereogram dot specks lifting softly off the poster field (real negative gravity).
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  if (specks > 0) {
    fx.sprites({
      name: 'depthSpecks',
      depthOffset: (p) => moteDepth(p.u, p.r[3]!),
      sprite: 'mote',
      rate: specks * fx.intensity,
      life: [0.55, 1],
      from: { shape: 'box', w: pw * 1.2, h: ph * 0.85 },
      dir: UP,
      spread: 0.6,
      speed: [calm ? 0.25 : 0.45, calm ? 0.55 : 1.05],
      gravity: calm ? -0.55 : -1.35,
      drag: 0.6,
      size: [0.06, 0.115],
      sizeOver: pix ? keys([0, 0.35], [0.18, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.78, 0.85], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      wobble: calm ? undefined : { amp: 0.1, freq: 1.4 },
      color: ['core', 'accent', 'secondary'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // Gallery lamp glow breathing with the stereoscopic depth lock.
  const breathe = pulse(1);
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, 0.1],
    color: 'primary',
    intensity: (u) => 0.65 + 0.35 * relief * breathe(u),
    radius: pw * 1.6 + 1.1,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN,
    pos: [0, 0.1],
    color: 'primary',
    intensity: ramp(0.15, 0.65, ease.out),
    radius: pw * 1.5 + 1.0,
  });

  // Ending: brief soft scatter of stereogram dot specks lifting as the poster folds away.
  if (specks > 0) {
    fx.sprites({
      name: 'depthSpecks',
      depthOffset: (p) => moteDepth(p.u, p.r[3]!),
      when: 'stop',
      sprite: 'flare',
      count: Math.max(4, specks * 0.4 * k),
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'box', w: pw * 0.9, h: ph * 0.7 },
      dir: UP,
      spread: 1.2,
      speed: [0.6, 1.4],
      gravity: -1.2,
      drag: 1.4,
      size: [0.07, 0.12],
      sizeOver: keys([0, 0.65], [0.25, 1], [0.72, 0.75], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.35) }),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  // Quiet gallery shimmer ambience, soft paper unroll whoosh, and subtle exit chime.
  fx.sound('whoosh', { volume: 0.45, pitch: 1.1 });
  fx.sound('portal', { loop: true, volume: 0.28, pitch: 1.35 });
  fx.sound('sparkle', { when: 'stop', volume: 0.42, pitch: 1.25 });
  if (!calm) {
    fx.feel({ zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'ambient.hidden-depth-dot-stereogram',
  title: 'Hidden depth dot stereogram',
  category: 'ambient',
  kind: 'peel',
  use: 'A 1990s hidden-picture stereogram poster shimmers on screen: fine multi-tint repeating dots fill the framed sheet while a floating 3D crystal relief emerges as the gaze relaxes.',
  find: {
    en: [
      'dot stereogram',
      'hidden depth',
      'magic eye',
      'autostereogram',
      'random dot poster',
      'optical illusion',
      'dot carpet',
      'stereo depth',
      'retro poster',
    ],
    zh: ['立体画', '随机点立体图', '隐藏深度', '三维视错觉', '彩点海报', '复古海报', '光学幻觉'],
  },
  events: ['ambient.dust', 'debuff.confuse'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.45,
  // At posterScale 1.4, depthRelief 2, specks 36, poster quad reaches 2.97 horizontally and rising specks ~3.2.
  extentMax: 3.7,
  center: [0, 0.12],
  elemental: true,
  source: 'hidden-depth-dot-stereogram/stereogram-dot-carpet-grid',
  params: {
    dotDensity: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Fineness of the repeating coloured dot carpet filling the poster; 0.45 is bold dots, 1.85 fine speckle.',
    },
    cellJitter: {
      default: 1,
      min: 0,
      max: 2,
      about: 'How far each dot nudges off its grid cell; 0 is a strict printed halftone grid, 2 organic random noise.',
    },
    tintSpread: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Colour spread across neighbouring dots in the stereogram field.',
    },
    depthRelief: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Strength and stereoscopic parallax pop of the hidden floating shape emerging from the dot carpet.',
    },
    posterScale: {
      default: 1,
      min: 0.65,
      max: 1.4,
      about: 'Overall size of the framed stereogram poster sheet, in units.',
    },
    gazeSway: {
      default: 1,
      min: 0,
      max: 2.2,
      about: 'Gentle horizontal parallax drift as the viewer relaxes their gaze; 0 holds the field still.',
    },
    sheenCycles: {
      default: 1,
      min: 0,
      max: 3,
      about: 'Coated-paper gloss sweeps crossing the poster each 2 s cycle; 0 holds steady. Rounded to a whole number.',
    },
    specks: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Coloured dot specks lifting gently off the poster surface per second; 0 for none.',
    },
  },
  variants: {
    ninetiesPrint: {
      about: 'Classic 1990s mall-kiosk stereogram poster in teal, violet and gold with fine jittered dots and strong depth pop.',
      colors: ['#00d4b8', '#7c2ae8', '#ffd23f'],
      params: { dotDensity: 1.35, cellJitter: 1.4, tintSpread: 1.6, depthRelief: 1.35 },
    },
    pastelDream: {
      about: 'Soft dreamy coral, periwinkle and mint autostereogram swaying slowly with abundant floating dot specks.',
      colors: ['#ff8fb1', '#6c7ae0', '#8cf5d2'],
      params: { dotDensity: 0.85, gazeSway: 1.6, specks: 30, depthRelief: 1.2 },
      speed: 0.75,
    },
    halftoneGrid: {
      about: 'Strict zero-jitter pop-art halftone dot grid in crimson, cobalt and lemon with bold dots and brisk gloss sweeps.',
      colors: ['#ff3b5c', '#1f3c88', '#ffe64d'],
      params: { dotDensity: 0.55, cellJitter: 0, tintSpread: 1.85, sheenCycles: 2 },
    },
    quietPoster: {
      about: 'Calm wall-hung gallery sheet with gentle depth lock and no gaze-guide ribbons or lifting specks.',
      params: { depthRelief: 0.45, gazeSway: 0.3, sheenCycles: 1 },
      parts: { gazeGuides: { off: true }, depthSpecks: { off: true } },
      volume: 0.5,
    },
    wideGallery: {
      about: 'Large exhibition-scale stereogram print with strong binocular relief pop, wide sway and rapid sheen.',
      params: { posterScale: 1.32, depthRelief: 1.85, gazeSway: 1.8, sheenCycles: 3, specks: 26 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
