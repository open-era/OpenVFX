import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { waterbedBounceArc, waterbedFrame, waterbedVinyl } from '../../shapes/water-waterbed-wobble-ripples.ts';

type Params =
  | 'ringSpacing'
  | 'settleTime'
  | 'bedWidth'
  | 'bedDepth'
  | 'dipDepth'
  | 'bounceStrength'
  | 'wobbleSpeed'
  | 'sheenGlints';

const DURATION = 2.2;
const UP = Math.PI / 2;

/** Both standard and reduced-motion versions share one builder so timing and parts never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spacing = fx.p.ringSpacing;
  const settle = fx.p.settleTime;
  const bedW = fx.p.bedWidth;
  const bedD = fx.p.bedDepth;
  const dip = fx.p.dipDepth;
  const bounce = fx.p.bounceStrength;
  const wSpeed = fx.p.wobbleSpeed;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const bodyAt = 0.05;
  const bodyDur = 2.0;

  const shrinkCurve = flat
    ? calm
      ? keys([0, 0.52], [0.1, 1], [0.84, 1], [0.94, 0])
      : keys([0, 0.42], [0.1, 1.04], [0.18, 1], [0.84, 1], [0.94, 0])
    : calm
      ? keys([0, 0.9], [0.12, 1], [0.85, 1], [0.97, 0.8])
      : keys([0, 0.68], [0.1, 1.04], [0.18, 1], [0.85, 1], [0.97, 0.76]);

  const bodyAlpha = flat ? 1 : keys([0, 0], [0.08, 1], [0.84, 0.96], [0.96, 0]);

  // Wavefront progression & settling envelope: slow dip, outward roll, headboard bounce, smooth flatten
  const settleEnd = 0.24 + 0.68 * settle;
  const energyCurve = (u: number): number => {
    const rise = ease.outCubic(clamp01((u - 0.04) / 0.14));
    const decay = 1 - ease.inOut(clamp01((u - 0.22) / Math.max(0.16, settleEnd - 0.22)));
    return rise * decay;
  };
  const wavePos = (u: number): number => {
    const t = clamp01((u - 0.05) / 0.85);
    return 0.08 + (calm ? 1.65 : 2.35) * wSpeed * ease.out(t);
  };
  // Gentle headboard sway pulse when the leading ripple meets the top rail
  const headHitU = clamp01(0.05 + 0.34 / Math.max(0.55, wSpeed));
  const frameWobble = (u: number): number => {
    if (calm) return 0;
    const dt = u - headHitU;
    if (dt <= 0 || dt > 0.45) return 0;
    return Math.sin((dt / 0.45) * Math.PI * 2) * (1 - dt / 0.45) * bounce;
  };

  // ---- Wooden waterbed frame with bevelled headboard along the top (+y) edge
  fx.shape(waterbedFrame, {
    name: 'bedFrame',
    space: 'ground',
    at: bodyAt,
    dur: bodyDur,
    size: [bedW, bedD],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.36,
    alpha: bodyAlpha,
    p: {
      shrink: shrinkCurve,
      wobble: frameWobble,
    },
  });

  // ---- Glossy vinyl mattress surface with sit-edge crescent dip, rolling rings & headboard bounce
  fx.shape(waterbedVinyl, {
    name: 'vinylSurface',
    space: 'ground',
    at: bodyAt,
    dur: bodyDur,
    size: [bedW, bedD],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.68,
    alpha: bodyAlpha,
    p: {
      wavePos,
      spacing,
      dip: (u) => dip * (0.4 + 0.6 * energyCurve(u)),
      bounce,
      energy: energyCurve,
      shrink: shrinkCurve,
    },
  });

  // ---- Sculpted slow crescent dip ribbon bowing along the bottom sit edge
  const dipDur = Math.min(1.75, 0.65 + 1.1 * settle);
  fx.ribbon({
    name: 'crescentDip',
    space: 'ground',
    at: 0.08,
    dur: dipDur,
    path: (s, u) => {
      const e = ease.outCubic(clamp01(u / 0.22)) * (1 - ease.inOut(clamp01((u - 0.35) / 0.6)));
      const x = lerp(-bedW * 0.44, bedW * 0.44, s);
      const arch = Math.sin(s * Math.PI);
      const bow = (0.12 + 0.14 * dip) * bedD * arch * (0.35 + 0.65 * e);
      const y = -bedD * 0.62 + bow;
      return [x, y];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.18)),
    tail: (u) => (u < 0.72 ? 0 : ease.inOut(clamp01((u - 0.72) / 0.24))),
    width: (u) => (0.12 + 0.06 * dip) * (flat ? 1.3 : 1) * (u > 0.8 ? clamp01((0.94 - u) / 0.14) : 1),
    taper: (s) => 0.28 + 0.72 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.94], [0.68, 0.82], [0.95, 0]),
    glow: 0.85,
    segments: 22,
  });

  // ---- Two reflected bounce crest arcs peeling softly off the headboard back across the vinyl
  const bounceBaseAt = Math.min(1.0, bodyAt + headHitU * bodyDur);
  for (let b = 0; b < 2; b += 1) {
    const bAt = Math.min(1.34, bounceBaseAt + b * spacing * 0.45);
    const bDur = Math.min(1.94 - bAt, (0.52 + 0.46 * settle) * (1 - 0.12 * b));
    if (bDur > 0.18) {
      fx.shape(waterbedBounceArc, {
        name: 'bounceCrests',
        space: 'ground',
        at: bAt,
        dur: bDur,
        pos: [0, -bedD * 0.05],
        size: [bedW * 0.72, bedD * 0.58],
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        glow: 0.85,
        alpha: flat ? 1 : keys([0, 0], [0.14, 0.94 * Math.min(1, 0.65 + 0.35 * bounce)], [0.68, 0.78], [0.96, 0]),
        p: {
          radius: calm ? ramp(0.42, 0.96, ease.outCubic) : ramp(0.32, 1.28, ease.outCubic),
          width: flat
            ? keys([0, 0.17 * Math.min(1.35, bounce)], [0.24, 0.15 * Math.min(1.35, bounce)], [0.76, 0.095], [0.93, 0])
            : ramp(0.14 * Math.min(1.35, bounce), 0.05, ease.out),
          span: ramp(0.68, 0.92, ease.out),
        },
      });
    }
  }

  // ---- Specular bedside-lamp glint specks lifted as the vinyl edge dips and rebounds under real gravity
  if (fx.p.sheenGlints > 0) {
    const glintCount = Math.max(4, Math.round(fx.p.sheenGlints * fx.intensity * (calm ? 0.45 : 1)));
    const glintSize = pix ? keys([0, 0.4], [0.16, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.78, 0.72], [1, 0]);
    const glintAlpha = pix ? undefined : fade(0.08, 0.34);

    fx.sprites({
      name: 'glintBeads',
      sprite: calm ? 'mote' : 'spark',
      at: 0.14,
      count: glintCount,
      emit: 0.85,
      life: [0.42, 0.68],
      from: { shape: 'box', w: bedW * 1.25, h: bedD * 0.9, at: [0, -bedD * 0.12] },
      dir: UP,
      spread: calm ? 0.4 : 1.05,
      speed: calm ? [0.45, 0.85] : [0.95, 1.65],
      gravity: calm ? 1.1 : 3.1,
      drag: 0.7,
      size: [0.065, 0.105],
      aspect: calm ? 1 : [1.3, 2.0],
      sizeOver: glintSize,
      alphaOver: glintAlpha,
      color: ['core', 'accent', 'primary'],
      glow: 0.92,
    });
  }

  // ---- Soft bedside-lamp sheen light over the waterbed
  fx.light({
    name: 'lampGlow',
    at: bodyAt,
    dur: 1.88,
    color: 'primary',
    intensity: keys([0, 0], [0.18, 0.88], [0.72, 0.65], [0.95, 0]),
    radius: Math.max(bedW, bedD) * 2.1 + 1.0,
  });

  // ---- Audio & subtle tactile sit-bounce feel
  fx.sound('whoosh', { at: 0.1, pitch: 0.78, volume: 0.36 });
  fx.sound('pop', { at: 0.16, pitch: 0.82, volume: 0.3 });
  fx.sound('sweep', { at: Math.min(1.1, bounceBaseAt), pitch: 0.95, volume: 0.32 });

  if (!calm) {
    fx.feel({ at: 0.12, shake: 0.05 });
  }
}

export default defineEffect({
  id: 'water.waterbed-wobble-ripples',
  title: 'Waterbed Wobble Ripples',
  category: 'water',
  kind: 'rings',
  objects: ['bedFrame', 'vinylSurface'],
  source: 'waterbed-wobble-ripples/waterbed-sit-edge-rings',
  use: 'A glossy framed waterbed dips in a slow crescent along its front edge, rolling concentric wave rings outward to bounce softly off the headboard before flattening out.',
  find: {
    en: ['waterbed', 'wobble ripples', 'vinyl rings', 'headboard bounce', 'mattress wave', 'crescent dip', 'water rings', 'bed ripples'],
    zh: ['水床涟漪', '晃动波纹', '乙烯基波浪', '床头回波', '水床起伏', '柔和涟漪'],
  },
  events: ['water.splash', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.95,
  elemental: true,
  params: {
    ringSpacing: { default: 0.42, min: 0.24, max: 0.72, about: 'Spacing between consecutive waterbed ripple crests, in units; smaller values pack tighter rings.' },
    settleTime: { default: 0.62, min: 0.3, max: 0.92, about: 'How long the ripples keep rolling and bouncing before the vinyl flattens, as a share of the play.' },
    bedWidth: { default: 1.85, min: 1.25, max: 2.55, about: 'Half-width of the waterbed frame and vinyl mattress, in units.' },
    bedDepth: { default: 1.35, min: 0.9, max: 1.9, about: 'Half-depth of the waterbed from the sit edge to the headboard, in units.' },
    dipDepth: { default: 1.0, min: 0.45, max: 1.65, about: 'Depth and curvature of the crescent dip pressed into the front vinyl edge.' },
    bounceStrength: { default: 0.85, min: 0.3, max: 1.4, about: 'Strength and thickness of the reflected ripple arcs bouncing off the headboard.' },
    wobbleSpeed: { default: 1.0, min: 0.55, max: 1.65, about: 'Roll speed of the waves travelling across the vinyl surface.' },
    sheenGlints: { default: 16, min: 0, max: 36, about: 'Specular bedside-lamp glint specks lifted as the edge dips and rebounds; 0 for none.' },
  },
  variants: {
    aquaVinyl: {
      about: 'A classic blue vinyl waterbed in a warm oak frame with coral lamp highlights and lively headboard rebounds.',
      colors: ['#1da8e8', '#8b5a2b', '#ff6b6b'],
      params: { ringSpacing: 0.36, dipDepth: 1.25, bounceStrength: 1.15 },
    },
    heavyBounce: {
      about: 'A wide deep-plunge waterbed with slow heavy waves, strong headboard reflection and a long settle time.',
      colors: ['#2563eb', '#6d28d9', '#f59e0b'],
      speed: 0.82,
      params: { bedWidth: 2.3, bedDepth: 1.68, dipDepth: 1.55, settleTime: 0.86, bounceStrength: 1.35 },
    },
    gentleNap: {
      about: 'A smaller calm waterbed with wide soft ring spacing, quick flatten-out and no sheen glints.',
      colors: ['#0d9488', '#3f6212', '#d97706'],
      speed: 0.9,
      params: { bedWidth: 1.45, ringSpacing: 0.62, settleTime: 0.42, sheenGlints: 0 },
    },
    glossyWax: {
      about: 'Slow ripples carry glossy ivory highlights across a pool of melted beeswax.',
      colors: ['#edb356', '#c17e30', '#ffe8ac', '#fffbed'],
      speed: 0.88,
      glow: 0.08,
      params: {
        bedWidth: 2.22, bedDepth: 1.75, ringSpacing: 0.36, settleTime: 0.92,
        dipDepth: 0.48, bounceStrength: 0.3, wobbleSpeed: 0.65, sheenGlints: 4,
      },
      parts: {
        bedFrame: { off: true }, crescentDip: { off: true }, bounceCrests: { off: true },
        lampGlow: { off: true }, glintBeads: { size: 0.48 },
      },
    },
    greenWaterSheen: {
      about: 'Mint highlights flicker across close ripples on a broad patch of emerald water.',
      colors: ['#04643b', '#034832', '#38ec79', '#d5ffde'],
      speed: 1.32,
      glow: 0.24,
      params: {
        bedWidth: 2.42, bedDepth: 1.18, ringSpacing: 0.27, settleTime: 0.92,
        dipDepth: 0.45, bounceStrength: 0.3, wobbleSpeed: 0.76, sheenGlints: 34,
      },
      parts: {
        bedFrame: { off: true }, crescentDip: { off: true }, bounceCrests: { off: true },
        lampGlow: { off: true }, glintBeads: { size: 0.58 },
      },
    },
    retroLamp: {
      about: 'Vivid sunset-magenta bedside lamp reflections over brisk, tightly packed rings and extra glint specks.',
      colors: ['#ec4899', '#4c1d95', '#06b6d4'],
      speed: 1.25,
      params: { ringSpacing: 0.28, wobbleSpeed: 1.45, sheenGlints: 30 },
    },
    riverWallEcho: {
      about: 'River ripples roll across dark water and rebound clearly off a stone embankment wall.',
      colors: ['#0c5064', '#6a737c', '#a6eaef', '#e8faf6'],
      speed: 0.88,
      params: {
        bedWidth: 2.55, bedDepth: 1.05, ringSpacing: 0.44, settleTime: 0.92,
        dipDepth: 0.45, bounceStrength: 1.4, wobbleSpeed: 0.85, sheenGlints: 0,
      },
      parts: {
        bedFrame: { colors: { secondary: '#6a737c', accent: '#3f474e', core: '#c4cdd4' }, glow: 0.1 },
        vinylSurface: { glow: 0.6 },
        crescentDip: { off: true }, glintBeads: { off: true }, lampGlow: { off: true },
      },
    },
    shorelineEcho: {
      about: 'Open lake ripples roll in and bounce back off a warm sandy natural shoreline with soft foam crests.',
      colors: ['#1c8090', '#dccba3', '#d7f7ee', '#ffffff'],
      speed: 0.84,
      params: {
        bedWidth: 2.48, bedDepth: 1.76, ringSpacing: 0.48, settleTime: 0.92,
        dipDepth: 0.45, bounceStrength: 1.4, wobbleSpeed: 0.78, sheenGlints: 5,
      },
      parts: {
        bedFrame: { colors: { secondary: '#dccba3', accent: '#a68d63', core: '#f7f0dc' }, glow: 0.05 },
        vinylSurface: { glow: 0.52 },
        bounceCrests: { glow: 1 },
        crescentDip: { off: true },
        glintBeads: { size: 0.42, sprite: 'glow' },
        lampGlow: { off: true },
      },
    },
    glassyCalm: {
      about: 'Open glassy clear water ripples slowly outward and settles flat into a quiet icy sheen with no bed frame.',
      colors: ['#0e6d8c', '#084c63', '#6fd8ee', '#dff8ff'],
      speed: 0.8,
      glow: 0.22,
      params: {
        bedWidth: 2.4, bedDepth: 1.55, ringSpacing: 0.46, settleTime: 0.92,
        dipDepth: 0.45, bounceStrength: 0.3, wobbleSpeed: 0.8, sheenGlints: 10,
      },
      parts: {
        bedFrame: { off: true }, crescentDip: { off: true }, bounceCrests: { off: true },
        lampGlow: { off: true }, glintBeads: { size: 0.38 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
