import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import {
  duskLampCone,
  groomerCombBar,
  pisteCorduroySwath,
} from '../../shapes/ice-piste-groomer-corduroy-lines.ts';

type Params =
  | 'swathWidth'
  | 'ridgeSpacing'
  | 'ridgeDepth'
  | 'stripeShade'
  | 'slopeAngle'
  | 'combSpeed'
  | 'snowPlume'
  | 'frostGlints';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
// Opening snow swath reveal before the seamless grooming loop hands over at OPEN.
const OPEN = 0.35;
// Smooth settle and shrink after stop().
const RELEASE = 0.65;
const GONE = 0.82;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Matches pisteCombPhase/pisteCombX/pisteCombLift in shapes/ice-piste-groomer-corduroy-lines.ts. */
function combState(u: number, passes: number, phase: number): { x: number; lift: number } {
  const ph = (Math.floor(passes + 0.5) * u + phase) % 1;
  const x = -0.74 + 1.48 * ph;
  const lift = smoothstep(0, 0.085, ph) * (1 - smoothstep(0.915, 1, ph));
  return { x, lift };
}

/** Standing close curve: holds briefly as the last comb pass settles, then shrinks cleanly to 0 before GONE. */
function closeSlope(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.16) return 1 + 0.03 * ease.out(e / 0.16);
    const x = Math.min(1, (e - 0.16) / (GONE - 0.16));
    const v = 1.03 * (1 - ease.in(x));
    return v < (flat ? 0.18 : 0.025) ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.swathWidth;
  const spacing = fx.p.ridgeSpacing;
  const depth = fx.p.ridgeDepth;
  const shade = fx.p.stripeShade;
  const tilt = fx.p.slopeAngle;
  const passes = calm ? 0 : Math.round(fx.p.combSpeed);
  // Seeded starting phase kept inside [0.24, 0.74] so the comb is poised cleanly on the slope at intro & static plays.
  const phase = 0.24 + 0.5 * fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Sweeping alpine piste swath half-dimensions in world units.
  const halfW = W * 1.18;
  const halfH = W * 0.88;

  const breathe = pulse(1);
  const introAlpha = (u: number): number => (u < 1 ? (flat ? 1 : fade(0.14, 0)(u)) : 0);
  const introW = (u: number): number => halfW * (0.2 + 0.8 * ease.outCubic(u));
  const introH = (u: number): number => halfH * (0.2 + 0.8 * ease.outCubic(u));
  const shut = closeSlope(flat);

  const sealThin = keys([0, 1], [0.18, 1.15], [0.48, 0]);
  const sealRibbon = keys([0, 1], [0.16, 1.15], [0.46, 0]);
  const sealRibbonAlpha = keys([0, 1], [0.46, 1], [0.48, 0]);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  // Match GLSL rot2(-p_tilt) column-major rotation sign so ribbons align flush with the tilted corduroy furrows.
  const cosT = Math.cos(tilt);
  const sinT = -Math.sin(tilt);
  const rotTilt = (xUv: number, yUv: number): Vec2 => [
    (xUv * cosT - yUv * sinT) * halfW,
    (xUv * sinT + yUv * cosT) * halfH,
  ];

  // ---- 1. Alpine snow slope & carved parallel corduroy ridges (`corduroySlope`) ----
  fx.shape(pisteCorduroySwath, {
    name: 'corduroySlope',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0.015],
    size: [introW, introH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.18 : 0,
    alpha: introAlpha,
    p: { spacing, depth: ramp(0.25, depth, ease.outCubic), shade, tilt, passes: 0, phase },
  });
  fx.shape(pisteCorduroySwath, {
    name: 'corduroySlope',
    space: 'ground',
    at: OPEN,
    pos: [0, 0, 0.015],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.18 : 0,
    p: { spacing, depth, shade, tilt, passes, phase },
    close: { size: shut },
  });

  // ---- 2. Sweeping twin-beam dusk groomer headlamp fan ahead of the comb (`headlampWash`) ----
  fx.shape(duskLampCone, {
    name: 'headlampWash',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0.025],
    size: [introW, introH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.78 : 0.16,
    alpha: flat ? introAlpha : (u) => (u < 1 ? 0.62 * ease.outCubic(u) : 0),
    p: { tilt, passes: 0, phase, beam: ramp(0.15, 1, ease.outCubic) },
  });
  fx.shape(duskLampCone, {
    name: 'headlampWash',
    space: 'ground',
    at: OPEN,
    pos: [0, 0, 0.025],
    size: [halfW, halfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.78 : 0.16,
    alpha: flat ? 1 : (u) => 0.56 + 0.18 * breathe(u),
    p: { tilt, passes, phase, beam: 1 },
    close: { size: shut, p: { beam: sealThin } },
  });
  fx.light({
    name: 'headlampWash',
    at: OPEN,
    color: 'accent',
    intensity: (u) => 0.68 + 0.32 * breathe(u),
    radius: W * 2.5,
    close: { alpha: keys([0, 1], [0.2, 1.3], [0.64, 0]) },
  });

  // ---- 3. Comb-shaped snow-groomer finishing drag bar (`combDrag`) ----
  fx.shape(groomerCombBar, {
    name: 'combDrag',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, 0, 0.055],
    size: [introW, introH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.52 : 0.1,
    alpha: introAlpha,
    p: { spacing, depth, tilt, passes: 0, phase, width: ramp(0.2, 1, ease.outCubic) },
  });
  fx.shape(groomerCombBar, {
    name: 'combDrag',
    space: 'ground',
    at: OPEN,
    pos: [0, 0, 0.055],
    size: [halfW, halfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.52 : 0.1,
    p: { spacing, depth, tilt, passes, phase, width: 1 },
    close: { size: shut, p: { width: sealThin } },
  });

  // ---- 4. Luminous corduroy ridge-crest highlight lines trailing the comb (`crestRibbons`) ----
  const ribbonW = (0.026 + 0.016 * depth) * (0.72 + 0.28 * W) * (flat ? 1.05 : 1);
  const introReach = (u: number): number => 0.25 + 0.75 * ease.outCubic(u);
  const laneOffsets = [-0.21, 0.0, 0.21] as const;

  for (let i = 0; i < laneOffsets.length; i += 1) {
    const laneY = laneOffsets[i] ?? 0;
    const ribbonColor: readonly ('secondary' | 'primary' | 'accent' | 'core')[] =
      i === 1 ? ['primary', 'accent', 'core'] : ['secondary', 'primary', 'core'];
    const crestSpan = (t: number): { tailX: number; headX: number; vis: number } => {
      const { x: cx, lift } = combState(t, passes, phase);
      const tailX = Math.max(-0.7, cx - 0.62);
      const headX = Math.min(0.68, cx - 0.05);
      const span = Math.max(0, headX - tailX);
      const vis = lift * smoothstep(0.03, 0.14, span);
      return { tailX, headX: Math.max(tailX + 0.02, headX), vis };
    };
    const crestPath = (s: number, t: number): Vec2 => {
      const { tailX, headX } = crestSpan(t);
      const x = tailX + (headX - tailX) * s;
      return rotTilt(x, laneY * (1 - 0.12 * x));
    };

    fx.ribbon({
      name: 'crestRibbons',
      space: 'ground',
      loop: false,
      dur: OPEN,
      path: (s, u): Vec3 => {
        const pt = crestPath(s, 0);
        const sc = introReach(u);
        return [pt[0] * sc, pt[1] * sc, 0.045 + 0.02 * depth * Math.sin(s * Math.PI)];
      },
      width: (u) => (u < 1 ? ribbonW * crestSpan(0).vis * ease.outCubic(u) : 0),
      taper: (s) => Math.sin(s * Math.PI * 0.9) ** 0.65,
      color: ribbonColor,
      alpha: 1,
      glow: soft ? 0.82 : 0.16,
      segments: 18,
    });
    fx.ribbon({
      name: 'crestRibbons',
      space: 'ground',
      at: OPEN,
      path: (s, u): Vec3 => {
        const pt = crestPath(s, u);
        return [pt[0], pt[1], 0.045 + 0.02 * depth * Math.sin(s * Math.PI)];
      },
      width: (u) => ribbonW * crestSpan(u).vis,
      taper: (s) => Math.sin(s * Math.PI * 0.9) ** 0.65,
      color: ribbonColor,
      alpha: 1,
      glow: soft ? 0.82 : 0.16,
      segments: 18,
      close: { size: sealRibbon, alpha: sealRibbonAlpha },
    });
  }

  // ---- 5. Fine kicked-up snow powder plume settling onto the corduroy (`snowPlume`) ----
  // Real downward gravity lets the game's gravity & wind steer how the fine snow plume settles onto the ridges.
  const plumeRate = fx.p.snowPlume * fx.intensity;
  const pixScale = pix ? 0.76 : 1;
  const plumeSizeOver = pix
    ? keys([0, 0.36], [0.16, 1], [0.74, 0.85], [1, 0])
    : keys([0, 0.26], [0.18, 1], [0.78, 0.8], [1, 0.12]);
  const plumeAlphaOver = pix ? undefined : fade(0.12, 0.34);

  const plumeLift = (p: { r: readonly number[]; u: number }): number =>
    0.08 + p.r[3]! * 0.28 + Math.sin(p.u * Math.PI) * 0.44;
  if (plumeRate > 0) {
    fx.sprites({
      name: 'snowPlume',
      space: 'ground',
      loop: false,
      sprite: 'puff',
      count: Math.max(4, 0.4 * plumeRate),
      emit: 0.18,
      life: [0.45, 0.75],
      from: { shape: 'box', w: halfW * 1.15, h: halfH * 0.62 },
      depthOffset: plumeLift,
      dir: Math.PI * 0.75,
      spread: 1.5,
      speed: [0.45, 1.15],
      gravity: 1.05,
      drag: 1.3,
      size: [0.09 * (0.8 + 0.2 * W) * pixScale, 0.16 * (0.8 + 0.2 * W) * pixScale],
      sizeOver: plumeSizeOver,
      alphaOver: plumeAlphaOver,
      wobble: { amp: calm ? 0.03 : 0.1, freq: 1.1 },
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.28 : 0,
    });
    // Standing stream: max life 1.0 s divides PERIOD (2 s) cleanly.
    fx.sprites({
      name: 'snowPlume',
      space: 'ground',
      sprite: 'puff',
      rate: plumeRate * 0.68,
      life: [0.6, 1.0],
      from: { shape: 'box', w: halfW * 1.18, h: halfH * 0.64 },
      depthOffset: plumeLift,
      dir: Math.PI * 0.78,
      spread: 1.45,
      speed: [0.4, 1.05],
      gravity: 1.08,
      drag: 1.25,
      size: [0.085 * (0.8 + 0.2 * W) * pixScale, 0.155 * (0.8 + 0.2 * W) * pixScale],
      sizeOver: plumeSizeOver,
      alphaOver: plumeAlphaOver,
      wobble: { amp: calm ? 0.03 : 0.11, freq: 1.15 },
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.26 : 0,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'snowPlume',
      space: 'ground',
      sprite: 'mote',
      rate: plumeRate * 0.32,
      life: [0.5, 1.0],
      from: { shape: 'box', w: halfW * 1.16, h: halfH * 0.62 },
      depthOffset: plumeLift,
      dir: Math.PI * 0.8,
      spread: 1.6,
      speed: [0.45, 1.1],
      gravity: 0.92,
      drag: 1.2,
      size: [0.05 * Math.sqrt(chunk) * pixScale, 0.082 * Math.sqrt(chunk) * pixScale],
      sizeOver: plumeSizeOver,
      alphaOver: plumeAlphaOver,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.58 : 0.14,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'snowPlume',
      space: 'ground',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, 0.42 * plumeRate),
      emit: 0.12,
      life: [0.22, 0.34],
      from: { shape: 'box', w: halfW * 1.05, h: halfH * 0.55 },
      depthOffset: plumeLift,
      dir: Math.PI * 0.78,
      spread: 1.8,
      speed: [0.5, 1.2],
      gravity: 1.1,
      drag: 1.35,
      size: [0.085 * (0.8 + 0.2 * W) * pixScale, 0.15 * (0.8 + 0.2 * W) * pixScale],
      sizeOver: keys([0, 0.8], [0.2, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0),
      color: ['primary', 'secondary'],
      glow: soft ? 0.28 : 0,
    });
  }

  // ---- 6. Sparkling ridge-crest frost crystal glints (`frostGlints`) ----
  // Buoyant negative gravity lifts fine diamond frost sparkles softly above the freshly combed ridge edges.
  const glintRate = fx.p.frostGlints * fx.intensity;
  const glintSizeOver = pix
    ? keys([0, 0.44], [0.18, 1], [0.74, 0.84], [1, 0])
    : keys([0, 0.28], [0.2, 1], [0.76, 0.72], [1, 0.1]);
  const glintAlphaOver = pix ? undefined : fade(0.12, 0.34);
  const glintLift = (p: { r: readonly number[]; u: number }): number => 0.1 + p.r[3]! * 0.24 + p.u * 0.48;

  if (glintRate > 0) {
    fx.sprites({
      name: 'frostGlints',
      space: 'ground',
      loop: false,
      sprite: 'flare',
      count: Math.max(4, 0.42 * glintRate),
      emit: 0.18,
      life: [0.24, 0.42],
      from: { shape: 'box', w: halfW * 1.12, h: halfH * 0.58 },
      depthOffset: glintLift,
      dir: Math.PI / 2,
      spread: 2.0,
      speed: [0.25, 0.75],
      gravity: -1.15,
      drag: 1.6,
      size: [0.056 * Math.sqrt(chunk) * pixScale, 0.094 * Math.sqrt(chunk) * pixScale],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
    // Standing stream: max life 0.5 s divides PERIOD (2 s) cleanly.
    fx.sprites({
      name: 'frostGlints',
      space: 'ground',
      sprite: 'flare',
      rate: glintRate,
      life: [0.3, 0.5],
      from: { shape: 'box', w: halfW * 1.16, h: halfH * 0.62 },
      depthOffset: glintLift,
      dir: Math.PI / 2,
      spread: 1.9,
      speed: [0.22, 0.65],
      gravity: -1.15,
      drag: 1.55,
      size: [0.052 * Math.sqrt(chunk) * pixScale, 0.09 * Math.sqrt(chunk) * pixScale],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'frostGlints',
      space: 'ground',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(5, 0.5 * glintRate),
      emit: 0.12,
      life: [0.18, 0.28],
      from: { shape: 'box', w: halfW * 1.0, h: halfH * 0.54 },
      depthOffset: glintLift,
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.35, 0.95],
      gravity: -1.25,
      drag: 1.6,
      size: [0.056 * Math.sqrt(chunk) * pixScale, 0.094 * Math.sqrt(chunk) * pixScale],
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- Sound & camera feel ----
  fx.feel({ shake: 0.04, zoom: 0.008 });
  fx.sound('whoosh', { volume: 0.42 });
  fx.sound('rain', { loop: true, pitch: 1.35, volume: 0.28 });
  fx.sound('sweep', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'ice.piste-groomer-corduroy-lines',
  title: 'Piste Groomer Corduroy Lines',
  category: 'ice',
  kind: 'trace',
  source: 'piste-groomer-corduroy-lines/corduroy-comb-stripes',
  use: 'A broad snow slope turns into crisp parallel corduroy ridges as a comb-shaped groomer drag rolls across it, catching low alpine light along every crest and casting shadows in each furrow until settled on stop.',
  find: {
    en: [
      'piste groomer corduroy lines',
      'ski slope corduroy',
      'snow groomer',
      'corduroy ridges',
      'snow comb',
      'alpine piste',
      'groomed snow',
      'winter ridges',
    ],
    zh: ['压雪机灯芯绒雪纹', '雪道梳纹', '压雪车', '平行雪脊', '高山雪道', '雪面沟槽', '晨光雪纹'],
  },
  events: ['weather.snow', 'slide', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.4,
  extentMax: 4.1,
  elemental: true,
  params: {
    swathWidth: {
      default: 1.65,
      min: 0.9,
      max: 2.5,
      about: 'Half-width of the groomed alpine ski slope swath in units.',
    },
    ridgeSpacing: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'Spacing between parallel corduroy ridges carved by the comb drag: 0.5 fine tight ribs, 1.8 broad furrows.',
    },
    ridgeDepth: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Carved depth and relief sharpness of each corduroy ridge and comb tiller tooth.',
    },
    stripeShade: {
      default: 1.0,
      min: 0.25,
      max: 1.75,
      about: 'Contrast between the sunlit ridge edge and the deep shadow in each corduroy furrow.',
    },
    slopeAngle: {
      default: -0.14,
      min: -0.45,
      max: 0.45,
      about: 'Tilt of the groomed ski piste run in radians; negative slopes downhill right, positive uphill.',
    },
    combSpeed: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Comb grooming passes per 2 s loop; 0 holds the drag poised steadily on the snow. Rounded to a whole number.',
    },
    snowPlume: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Fine snow powder puffs and motes lifted behind the rolling comb drag per second; 0 for none.',
    },
    frostGlints: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Sparkling ice-crystal glints catching low light along the ridge crests per second; 0 for none.',
    },
  },
  variants: {
    alpineDawn: {
      about: 'First-chair sunrise corduroy: crisp glacier-blue furrow shadows, pale sunlit crests and sparkling morning frost.',
      colors: ['#d6f0ff', '#2c5b9e', '#ffe08a'],
      params: { ridgeSpacing: 0.85, ridgeDepth: 1.25, stripeShade: 1.35, snowPlume: 18, frostGlints: 26 },
    },
    nightGroomer: {
      about: 'Late-night floodlit piste: deep indigo snow shadows cut by a blazing amber headlamp cone and heavy powder plume.',
      colors: ['#7bb8ff', '#1b275c', '#ffaa38'],
      speed: 0.85,
      params: { swathWidth: 2.1, ridgeSpacing: 1.3, stripeShade: 1.65, snowPlume: 32, frostGlints: 12 },
    },
    velvetSpring: {
      about: 'Soft warm-afternoon snow: wide shallow corduroy furrows on a compact gentle slope with delicate mist and no frost glints.',
      colors: ['#ffcdb8', '#6e4366', '#fff2b2'],
      params: { swathWidth: 1.1, ridgeSpacing: 1.6, ridgeDepth: 0.48, stripeShade: 0.55, slopeAngle: 0.22, snowPlume: 14, frostGlints: 0 },
    },
    glacierRace: {
      about: 'Steep race-prep hardpack: razor-fine tightly spaced icy ribs combed briskly with intense crystal sparks and no plume.',
      colors: ['#66e6ff', '#1a3b6e', '#ffffff'],
      speed: 1.3,
      params: { ridgeSpacing: 0.55, ridgeDepth: 1.65, stripeShade: 1.5, slopeAngle: -0.32, combSpeed: 2, snowPlume: 0, frostGlints: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
