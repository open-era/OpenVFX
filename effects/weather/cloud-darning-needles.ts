import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  cloudStitches,
  cloudTearSeam,
  darningNeedle,
  seamBacklight,
} from '../../shapes/weather-cloud-darning-needles.ts';

type Params =
  | 'span'
  | 'fringeLength'
  | 'curlTightness'
  | 'edgeSoftness'
  | 'stitches'
  | 'threadWidth'
  | 'flakes'
  | 'sparks';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
// Opening split and needle entry before the standing loop hands over at OPEN.
const OPEN = 0.35;
// Sealing release after stop(): the torn seam pulls shut, flashes sealed, and clears cleanly.
const RELEASE = 0.7;
const GONE = 0.82;

/** Matches cloudSeamY in shapes/weather-cloud-darning-needles.ts so ribbons and needles stay locked to the tear. */
function seamYUv(nx: number, phase: number): number {
  return (
    0.13 * nx +
    0.065 * Math.sin(nx * Math.PI + phase * TAU) +
    0.028 * Math.sin(nx * TAU - phase * 4.0)
  );
}

/** Standing cloud close curve: swells subtly as the tear zips shut, then shrinks cleanly to 0 before GONE. */
function closeCloud(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.28) return 1 + 0.05 * ease.out(e / 0.28);
    if (e < 0.42) return 1.05 - 0.05 * ((e - 0.28) / 0.14);
    const x = Math.min(1, (e - 0.42) / (GONE - 0.42));
    const v = 1 - ease.in(x);
    return v < (flat ? 0.18 : 0.03) ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.span;
  const fringe = fx.p.fringeLength;
  const curl = fx.p.curlTightness;
  const softEdge = fx.p.edgeSoftness;
  const stitchCount = Math.round(fx.p.stitches);
  const threadScale = fx.p.threadWidth;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Quad half-dimensions for the torn cloud seam: bold horizontal cumulus framing.
  const halfW = S * 1.28;
  const halfH = S * 0.98;
  // Tear gap opens generously so the curling vapour fringes and cross-stitches both breathe clearly.
  const baseGap = 0.165 + 0.048 * fringe;
  const slitW = (0.032 + 0.013 * threadScale) * (flat ? 1.15 : 1);
  const stitchW = Math.max(0.0135 * threadScale * (flat ? 1.18 : 1), pix ? 0.038 / Math.max(S, 0.8) : 0);
  const ribbonW = (0.052 + 0.016 * S) * threadScale * (flat ? 1.15 : 1);
  const needleR = (0.56 + 0.12 * S) * (0.76 + 0.24 * threadScale);
  const needleThick = 0.084 * (0.76 + 0.24 * threadScale) * (flat ? 1.25 : 1);
  const eyeBack = 0.38 * needleR;
  const waveCycles = calm ? 0 : 1;

  // Breathing pulse over one period: 0 at both ends, 1 in the middle.
  const breathe = pulse(1);
  const introAlpha = (u: number): number => (u < 1 ? (flat ? 1 : fade(0.15, 0)(u)) : 0);
  const shutCloud = closeCloud(flat);

  // Close curves for seam sealing: gap pulls completely shut by 40% of release while light & stitches flash taut.
  const sealGap = keys([0, 1], [0.4, 0]);
  const sealSlitW = keys([0, 1], [0.22, 1.9], [0.56, 0]);
  const sealStitchW = keys([0, 1], [0.22, 1.45], [0.56, 0]);
  const sealRibbon = keys([0, 1], [0.16, 1.2], [0.44, 0]);
  const sealRibbonAlpha = keys([0, 1], [0.44, 1], [0.46, 0]);
  const sealNeedle = keys([0, 1], [0.16, 1.15], [0.46, 0]);
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };

  // Sweeping 3D helical sewing trajectory for needle `idx` (0 or 1, opposite phase), diving in front & behind the lips.
  const weaveAmp = baseGap + 0.24 + 0.055 * fringe;
  const weaveZ = 0.44 * S;
  const needlePoint = (idx: number, t: number): Vec3 => {
    const off = idx * 0.5;
    if (calm) {
      const side = idx === 0 ? -0.46 : 0.46;
      const dy = (idx === 0 ? 1 : -1) * (baseGap + 0.18 + 0.025 * Math.sin((t + off) * TAU));
      return [side * halfW, (seamYUv(side, phase) + dy) * halfH, (idx === 0 ? 1 : -1) * weaveZ * 0.65];
    }
    const nx = 0.56 * Math.sin((t + off) * TAU) + 0.095 * Math.cos((t + off) * TAU * 3);
    const dy = weaveAmp * Math.sin((t + off) * TAU * 3);
    const dz = weaveZ * Math.cos((t + off) * TAU * 3);
    return [nx * halfW, (seamYUv(nx, phase) + dy) * halfH, dz];
  };

  const needleAngle = (idx: number, t: number): number => {
    if (calm) {
      return idx === 0 ? -0.25 : Math.PI - 0.25;
    }
    const eps = 0.0025;
    const a = needlePoint(idx, t - eps);
    const b = needlePoint(idx, t + eps);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  // Position of the needle's glowing thread eye, so the ribbon feeds straight out of the eye hole.
  const needleEye = (idx: number, t: number): Vec3 => {
    const c = needlePoint(idx, t);
    const a = needleAngle(idx, t);
    return [c[0] - Math.cos(a) * eyeBack, c[1] - Math.sin(a) * eyeBack, c[2]];
  };

  // Smooth intro time & scale that arrive at t = 0 with the loop's exact pose at u = 1.
  const introT = (u: number): number => (u - 1) * (OPEN / PERIOD);
  const introReach = (u: number): number => 0.3 + 0.7 * ease.outCubic(u);

  // ---- 1. Backlit sky rift inside the tearing seam (`seamGlow`) ----
  const seamBase = { wave: waveCycles, phase };
  fx.shape(seamBacklight, {
    name: 'seamGlow',
    facing: 'upright',
    pos: [0, 0, -0.22 * S],
    loop: false,
    dur: OPEN,
    size: [(u) => halfW * (0.2 + 0.8 * ease.outCubic(u)), (u) => halfH * (0.2 + 0.8 * ease.outCubic(u))],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.95 : 0.25,
    alpha: introAlpha,
    p: { ...seamBase, gap: ramp(0.015, baseGap, ease.outCubic), width: ramp(0.01, slitW, ease.outCubic) },
  });
  fx.shape(seamBacklight, {
    name: 'seamGlow',
    facing: 'upright',
    pos: [0, 0, -0.22 * S],
    at: OPEN,
    size: [halfW, halfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.75 : 0.22,
    alpha: flat ? 1 : (u) => 0.62 + 0.2 * breathe(u),
    p: {
      ...seamBase,
      gap: (u) => baseGap * (1 + (calm ? 0.04 : 0.09) * breathe(u)),
      width: slitW,
    },
    close: { size: shutCloud, p: { gap: sealGap, width: sealSlitW } },
  });
  fx.light({
    name: 'seamGlow',
    at: OPEN,
    color: 'accent',
    intensity: (u) => 0.72 + 0.28 * breathe(u),
    radius: S * 2.8,
    close: { alpha: keys([0, 1], [0.22, 1.5], [0.64, 0]) },
  });

  // ---- 2. Torn cumulus cloud halves & curling frayed vapour fringes (`cloudSeam`) ----
  const cloudBase = { fringe, curl, soft: softEdge, wave: waveCycles, phase };
  const introCloudW = (u: number): number => halfW * (0.16 + 0.84 * ease.outBack(u));
  const introCloudH = (u: number): number => halfH * (0.16 + 0.84 * ease.outBack(u));
  fx.shape(cloudTearSeam, {
    name: 'cloudSeam',
    facing: 'upright',
    loop: false,
    dur: OPEN,
    size: [introCloudW, introCloudH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.26 : 0,
    alpha: introAlpha,
    p: { ...cloudBase, gap: ramp(0.01, baseGap, ease.outCubic) },
  });
  fx.shape(cloudTearSeam, {
    name: 'cloudSeam',
    facing: 'upright',
    at: OPEN,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.26 : 0,
    p: {
      ...cloudBase,
      gap: (u) => baseGap * (1 + (calm ? 0.04 : 0.09) * breathe(u)),
    },
    close: { size: shutCloud, p: { gap: sealGap } },
  });

  // ---- 3. Luminous criss-cross darning stitches & lock beads (`stitches`) ----
  const stitchBase = { count: stitchCount, wave: waveCycles, phase };
  fx.shape(cloudStitches, {
    name: 'stitches',
    facing: 'upright',
    pos: [0, 0, 0.14 * S],
    loop: false,
    dur: OPEN,
    size: [introCloudW, introCloudH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.95 : 0.25,
    alpha: introAlpha,
    p: { ...stitchBase, gap: ramp(0.02, baseGap, ease.outCubic), width: ramp(0.004, stitchW, ease.outCubic) },
  });
  fx.shape(cloudStitches, {
    name: 'stitches',
    facing: 'upright',
    pos: [0, 0, 0.14 * S],
    at: OPEN,
    size: [halfW, halfH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.95 : 0.25,
    p: {
      ...stitchBase,
      gap: (u) => baseGap * (1 + (calm ? 0.04 : 0.09) * breathe(u)),
      width: stitchW,
    },
    close: { size: shutCloud, p: { gap: sealGap, width: sealStitchW } },
  });

  // ---- 4. Luminous sewing thread ribbons trailing directly from each needle's eye (`threads`) ----
  const trailSpan = 0.28;
  const threadTaper = (s: number): number => Math.sin(s * Math.PI * 0.88) ** 0.55;
  for (let idx = 0; idx < 2; idx += 1) {
    const calmPath = (s: number, u: number): Vec3 => {
      const eye = needleEye(idx, u);
      const anchorX = (idx === 0 ? 0.08 : -0.08) * halfW;
      const anchorY = seamYUv(idx === 0 ? 0.08 : -0.08, phase) * halfH;
      const x = anchorX + (eye[0] - anchorX) * s;
      const sag = (idx === 0 ? 1 : -1) * 0.14 * halfH * Math.sin(s * Math.PI);
      const sway = 0.02 * halfH * Math.sin(u * TAU + s * 3);
      const y = anchorY + (eye[1] - anchorY) * s + sag + sway;
      const z = eye[2] * s + (idx === 0 ? 1 : -1) * 0.18 * S * Math.sin(s * Math.PI);
      return [x, y, z];
    };
    const activePath = (s: number, t: number): Vec3 => needleEye(idx, t - (1 - s) * trailSpan);

    // Intro ribbon unfurls smoothly from the seam into the standing loop at u = 1.
    fx.ribbon({
      name: 'threads',
      loop: false,
      dur: OPEN,
      path: (s, u) => {
        const pt = calm ? calmPath(s, 0) : activePath(s, introT(u));
        const sc = introReach(u);
        return [pt[0] * sc, pt[1] * sc, pt[2] * sc];
      },
      width: (u) => (u < 1 ? ribbonW * ease.outCubic(u) : 0),
      taper: threadTaper,
      color: ['primary', 'accent', 'core'],
      alpha: 1,
      glow: soft ? 0.95 : 0.25,
      segments: 28,
    });
    // Standing sewing thread ribbon.
    fx.ribbon({
      name: 'threads',
      at: OPEN,
      path: (s, u) => (calm ? calmPath(s, u) : activePath(s, u)),
      width: ribbonW,
      taper: threadTaper,
      color: ['primary', 'accent', 'core'],
      alpha: 1,
      glow: soft ? 0.95 : 0.25,
      segments: 36,
      close: { size: sealRibbon, alpha: sealRibbonAlpha },
    });
  }

  // ---- 5. Luminous darning needles weaving across the seam (`needles`) ----
  for (let idx = 0; idx < 2; idx += 1) {
    fx.shape(darningNeedle, {
      name: 'needles',
      facing: 'upright',
      loop: false,
      dur: OPEN,
      pos: (u) => {
        const pt = needlePoint(idx, introT(u));
        const sc = introReach(u);
        return [pt[0] * sc, pt[1] * sc, pt[2] * sc];
      },
      rot: (u) => needleAngle(idx, introT(u)),
      size: (u) => (u < 1 ? needleR * (0.18 + 0.82 * ease.outBack(u)) : 0),
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: soft ? 0.9 : 0.2,
      p: { thick: needleThick, glint: 0.95 },
    });
    fx.shape(darningNeedle, {
      name: 'needles',
      facing: 'upright',
      at: OPEN,
      pos: (u) => needlePoint(idx, u),
      rot: (u) => needleAngle(idx, u),
      size: needleR,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: soft ? 0.9 : 0.2,
      p: { thick: needleThick, glint: (u) => 0.72 + 0.52 * pulse(2)(u) },
      close: { size: sealNeedle },
    });
  }

  // ---- 6. Drifting cloud flakes & vapour wisps shed from the frayed fringes (`flakes`) ----
  // Real downward gravity lets the game's gravity & wind steer how the cloud flakes drift and fall.
  const flakeRate = fx.p.flakes * fx.intensity;
  const flakeScale = (0.86 + 0.24 * softEdge) * (0.88 + 0.14 * S);
  const flakeSizeOver = pix
    ? keys([0, 0.38], [0.15, 1], [0.74, 0.88], [1, 0])
    : keys([0, 0.28], [0.18, 1], [0.78, 0.82], [1, 0.12]);
  const flakeAlphaOver = pix ? undefined : fade(0.12, 0.32);
  const flakeWobble = { amp: calm ? 0.04 : 0.15 + 0.16 * curl, freq: calm ? 0.7 : 1.35 };

  if (flakeRate > 0) {
    const flakeDepth = (p: { r: readonly number[]; u: number }): number => (p.r[3]! - 0.5) * 1.15 * S * (0.3 + 0.7 * p.u);
    // Opening frayed cloud tufts shedding as the tear rips open.
    fx.sprites({
      name: 'flakes',
      depthOffset: flakeDepth,
      loop: false,
      sprite: 'puff',
      count: Math.max(4, 0.42 * flakeRate),
      emit: 0.2,
      life: [0.5, 0.85],
      from: { shape: 'box', w: halfW * 1.25, h: halfH * 0.36 },
      dir: -Math.PI / 2,
      spread: 2.1,
      speed: [0.6, 1.35],
      gravity: 0.9,
      drag: 1.0,
      size: [0.12 * flakeScale, 0.21 * flakeScale],
      sizeOver: flakeSizeOver,
      alphaOver: flakeAlphaOver,
      wobble: flakeWobble,
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.32 : 0,
    });
    // Standing stream: max life 1.0 s divides PERIOD (2 s) exactly for seamless looping.
    fx.sprites({
      name: 'flakes',
      depthOffset: flakeDepth,
      sprite: 'puff',
      rate: flakeRate * 0.68,
      life: [0.65, 1.0],
      from: { shape: 'box', w: halfW * 1.3, h: halfH * 0.38 },
      dir: -Math.PI / 2,
      spread: 1.85,
      speed: [0.5, 1.2],
      gravity: 0.95,
      drag: 0.9,
      size: [0.115 * flakeScale, 0.205 * flakeScale],
      sizeOver: flakeSizeOver,
      alphaOver: flakeAlphaOver,
      wobble: flakeWobble,
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.3 : 0,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'flakes',
      depthOffset: flakeDepth,
      sprite: 'mote',
      rate: flakeRate * 0.32,
      life: [0.55, 1.0],
      from: { shape: 'box', w: halfW * 1.25, h: halfH * 0.34 },
      dir: -Math.PI / 2,
      spread: 2.0,
      speed: [0.5, 1.2],
      gravity: 0.82,
      drag: 0.9,
      size: [0.065 * flakeScale, 0.098 * flakeScale],
      sizeOver: flakeSizeOver,
      alphaOver: flakeAlphaOver,
      wobble: flakeWobble,
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.65 : 0.15,
      close: shrinkOut,
    });
    // Final stray cloud flakes released as the seam pulls shut on stop().
    fx.sprites({
      name: 'flakes',
      depthOffset: flakeDepth,
      when: 'stop',
      sprite: 'puff',
      count: Math.max(5, 0.45 * flakeRate),
      emit: 0.14,
      life: [0.22, 0.34],
      from: { shape: 'line', from: [-halfW * 0.62, -0.08 * halfH], to: [halfW * 0.62, 0.08 * halfH] },
      dir: -Math.PI / 2,
      spread: 2.3,
      speed: [0.7, 1.5],
      gravity: 1.05,
      drag: 1.2,
      size: [0.105 * flakeScale, 0.18 * flakeScale],
      sizeOver: keys([0, 0.75], [0.2, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0),
      color: ['primary', 'secondary'],
      glow: soft ? 0.3 : 0,
    });
  }

  // ---- 7. Luminous stitch sparks & sealing glints (`sparks`) ----
  // Buoyant negative gravity lifts sparks softly above the stitched seam while flakes drift below.
  const sparkRate = fx.p.sparks * fx.intensity;
  const sparkSizeOver = pix
    ? keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0])
    : keys([0, 0.35], [0.16, 1], [1, 0.15]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.3);

  if (sparkRate > 0) {
    const sparkDepth = (p: { r: readonly number[]; u: number }): number => (p.r[3]! - 0.5) * 1.15 * S * (0.25 + 0.75 * p.u);
    fx.sprites({
      name: 'sparks',
      depthOffset: sparkDepth,
      loop: false,
      sprite: 'spark',
      count: Math.max(5, 0.55 * sparkRate),
      emit: 0.16,
      life: [0.26, 0.44],
      from: { shape: 'line', from: [-halfW * 0.6, -0.08 * halfH], to: [halfW * 0.6, 0.08 * halfH] },
      dir: Math.PI / 2,
      spread: 2.1,
      speed: [0.9, 1.9],
      gravity: -1.75,
      drag: 1.8,
      size: [0.052 * Math.sqrt(chunk), 0.082 * Math.sqrt(chunk)],
      aspect: [2.2, 3.8],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
    // Standing stream: max life 0.5 s divides PERIOD (2 s) cleanly.
    fx.sprites({
      name: 'sparks',
      depthOffset: sparkDepth,
      sprite: 'spark',
      rate: sparkRate,
      life: [0.32, 0.5],
      from: { shape: 'box', w: halfW * 1.18, h: halfH * 0.25 },
      dir: Math.PI / 2,
      spread: 1.95,
      speed: [0.65, 1.45],
      gravity: -1.75,
      drag: 1.65,
      size: [0.048 * Math.sqrt(chunk), 0.078 * Math.sqrt(chunk)],
      aspect: [2.2, 3.6],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
    // Crisp sealing burst along the newly mended seam when stop() closes the tear.
    fx.sprites({
      name: 'sparks',
      depthOffset: sparkDepth,
      when: 'stop',
      at: 0.08,
      sprite: 'spark',
      count: Math.max(6, 0.72 * sparkRate),
      emit: 0.1,
      life: [0.2, 0.3],
      from: { shape: 'line', from: [-halfW * 0.62, -0.08 * halfH], to: [halfW * 0.62, 0.08 * halfH] },
      dir: Math.PI / 2,
      spread: 2.4,
      speed: [1.0, 2.2],
      gravity: -1.8,
      drag: 1.75,
      size: [0.054 * Math.sqrt(chunk), 0.086 * Math.sqrt(chunk)],
      aspect: [2.4, 4.0],
      rot: 'velocity',
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- Sound & camera feel ----
  fx.feel({ shake: 0.07, zoom: 0.012 });
  fx.feel({ when: 'stop', at: 0.14, shake: 0.05, zoom: 0.015 });
  fx.sound('whoosh', { volume: 0.5 });
  fx.sound('sparkle', { loop: true, volume: 0.42 });
  fx.sound('heal', { when: 'stop', volume: 0.55 });
}

export default defineEffect({
  id: 'weather.cloud-darning-needles',
  title: 'Cloud Darning Needles',
  category: 'weather',
  objects: ['needles'],
  kind: 'trace',
  source: 'cloud-darning-needles/cloud-tear-fringe-curl',
  use: 'Luminous sewing threads and darning needles stitch across a frayed tearing cloud seam, curling soft vapour fringes and shedding drifting flakes until sealed on stop.',
  find: {
    en: [
      'cloud darning needles',
      'cloud tear',
      'cloud seam',
      'sky mending',
      'sewing thread magic',
      'weather magic',
      'curling vapour',
      'stitching light',
    ],
    zh: ['缝云针', '补天针', '云缝', '天气魔法', '缝合云层', '光丝缝纫', '云絮卷边'],
  },
  events: ['weather.fog', 'ambient.dust', 'heal'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  extentMax: 4.1,
  elemental: true,
  params: {
    span: {
      default: 1.5,
      min: 0.8,
      max: 2.6,
      about: 'Half-width of the torn cloud seam in units; 1.5 spans a wide sky rift.',
    },
    fringeLength: {
      default: 0.7,
      min: 0.15,
      max: 1.5,
      about: 'Length of the frayed vapour fringes curling outward along both torn cloud lips.',
    },
    curlTightness: {
      default: 0.65,
      min: 0.15,
      max: 1.4,
      about: 'How tightly the torn cloud fringes coil and roll: 0.15 gentle scallops, 1.4 tight scrolls.',
    },
    edgeSoftness: {
      default: 0.7,
      min: 0.15,
      max: 1.4,
      about: 'Softness and puffy mist bloom of the frayed cloud edges: 0.15 crisp tattered lips, 1.4 plush vapour.',
    },
    stitches: {
      default: 6,
      min: 2,
      max: 12,
      about: 'Number of luminous cross-stitches laced across the cloud tear; rounded to a whole number.',
    },
    threadWidth: {
      default: 1.0,
      min: 0.45,
      max: 2.0,
      about: 'Thickness of the luminous sewing threads, cross-stitches and darning needles.',
    },
    flakes: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Drifting cloud flakes and vapour tufts shed from the fringes per second; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Luminous stitch glints and needle sparks rising from the seam per second; 0 for none.',
    },
  },
  variants: {
    stormMending: {
      about: 'A frantic storm-rent repair: wide electric cyan-gold stitches, tight frantic curls and heavy spark showers.',
      colors: ['#5ce6ff', '#2a468a', '#ffd447'],
      speed: 1.35,
      params: { span: 2.1, curlTightness: 1.25, stitches: 10, threadWidth: 1.4, flakes: 24, sparks: 24 },
    },
    moonlightSilk: {
      about: 'Quiet night-sky darning: fine silver-violet threads, plush mist edges and drifting vapour flakes with no sparks.',
      colors: ['#c4b5ff', '#53458c', '#ffe8a3'],
      speed: 0.7,
      params: { fringeLength: 1.15, edgeSoftness: 1.3, stitches: 4, threadWidth: 0.65, flakes: 18, sparks: 0 },
    },
    dawnQuilt: {
      about: 'A warm sunrise hem: broad rose-amber threads lacing a compact, tightly fringed cloud patch.',
      colors: ['#ff8a7a', '#8c3f5d', '#ffe07d'],
      params: { span: 1.0, fringeLength: 1.2, curlTightness: 1.1, edgeSoftness: 0.35, stitches: 8, threadWidth: 1.6, flakes: 10, sparks: 12 },
    },
    gossamer: {
      about: 'A wide, delicate veil of vapour: long loose fringes, minimal stitches and soft billowing cloud flakes.',
      colors: ['#9ce8ff', '#5680a8', '#e6f7ff'],
      params: { span: 1.9, fringeLength: 1.4, curlTightness: 0.25, edgeSoftness: 1.35, stitches: 3, threadWidth: 0.55, flakes: 28, sparks: 4 },
      parts: { needles: { size: 0.8 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
