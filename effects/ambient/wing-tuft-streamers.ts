import { bump, clamp01, defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  wingTapeGrid,
  wingUpperSkin,
  wingYarnTufts,
} from '../../shapes/ambient-wing-tuft-streamers.ts';

type Params =
  | 'tuftLength'
  | 'tuftSpacing'
  | 'gustStrength'
  | 'wingSpan'
  | 'airSpeed'
  | 'streamWidth'
  | 'tracerRate';

/** 2 s period = 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so loops close cleanly. */
const PERIOD = 2;
const ATTACK = 0.25;
const LIFT_DUR = 0.85;
const RELEASE = 0.55;

/**
 * 3D staging. The test wing stands in space as a panel whose face leans back to meet the default floor
 * viewer: upper skin, masking-tape tabs and yarn tufts sit as layers at increasing depth, the airflow
 * ribbons arc over the cambered skin with real [x, y, z] paths and the tracer streaks fan through depth
 * above it. The 0° view looks straight onto the upper skin; the 45° view sees the panel turned and layered.
 */
const WING_FACE: Vec3 = [0, 0.43, 0.9];
const TAPE_Z = 0.04;
const TUFT_Z = 0.065;
/** Depth the taped yarn tufts lift off the upper skin as the airflow builds, then flutter in gusts. */
const TUFT_LIFT_Z = 0.03;
/** Depth drop of the leaning wing panel per unit of height, so streams hover parallel to the skin. */
const WING_SLOPE = 0.43 / 0.9;
const STREAM_Z = 0.1;

/** Closing curve reaching 0 cleanly well before RELEASE ends, avoiding ghost specks in flat themes. */
function closeWing(e: number, flat: boolean): number {
  const s = 1 - ease.in(clamp01((e - 0.06) / 0.54));
  return flat && s < 0.16 ? 0 : s;
}

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const n = fx.intensity;

  const halfH = 1.12;
  const halfW = fx.p.wingSpan * 0.58;
  const wingWNorm = (fx.p.wingSpan * 0.49) / halfH;
  const spacingNorm = fx.p.tuftSpacing / halfH;
  const gust = calm ? fx.p.gustStrength * 0.18 : fx.p.gustStrength;
  const air = fx.p.airSpeed;

  const closeFlat = { size: (e: number): number => closeWing(e, true) };
  const closeSoft = {
    alpha: (e: number): number => closeWing(e, false),
    size: (e: number): number => 1 - 0.12 * ease.in(clamp01((e - 0.06) / 0.54)),
  };
  const closeBody = flat ? closeFlat : closeSoft;
  const shrinkParticles = { size: keys([0, 1], [0.36, 0]) };

  const growW = (u: number): number => halfW * (0.25 + 0.75 * ease.outCubic(u));
  const growH = (u: number): number => halfH * (0.25 + 0.75 * ease.outCubic(u));

  // 1. Swept alloy test-wing upper skin with airfoil camber and leading-edge flight-test stripe.
  if (flat) {
    fx.shape(wingUpperSkin, {
      name: 'wingSkin',
      pos: [0, 0, 0],
      facing: WING_FACE,
      loop: false,
      dur: ATTACK,
      size: [growW, growH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { wingW: wingWNorm, gust },
      close: closeFlat,
    });
  }
  fx.shape(wingUpperSkin, {
    name: 'wingSkin',
    pos: [0, 0, 0],
    facing: WING_FACE,
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.2 : 0,
    p: { wingW: wingWNorm, gust },
    close: closeBody,
  });
  fx.light({
    name: 'wingSkin',
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    pos: [-halfW * 0.25, 0.1],
    color: 'primary',
    intensity: (u) => 0.45 + 0.2 * pulse(1)(u),
    radius: fx.p.wingSpan * 1.05,
    close: { alpha: (e) => closeWing(e, false) },
  });

  // 2. Neat grid of bright masking-tape tabs holding the tufts onto the upper wing skin.
  if (flat) {
    fx.shape(wingTapeGrid, {
      name: 'tapeGrid',
      pos: [0, 0, TAPE_Z],
      facing: WING_FACE,
      loop: false,
      dur: ATTACK,
      size: [growW, growH],
      color: 'core',
      color2: 'accent',
      color3: 'secondary',
      glow: 0,
      p: { wingW: wingWNorm, spacing: spacingNorm },
      close: closeFlat,
    });
  }
  fx.shape(wingTapeGrid, {
    name: 'tapeGrid',
    pos: [0, 0, TAPE_Z],
    facing: WING_FACE,
    at: flat ? ATTACK : 0,
    dur: PERIOD,
    size: [halfW, halfH],
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.28 : 0,
    p: { wingW: wingWNorm, spacing: spacingNorm },
    close: closeBody,
  });

  // 3. Short dark yarn tufts: start drooped/slack as airspeed builds, lift into taut chordwise lines, then ripple in gusts.
  const tuftBase = {
    wingW: wingWNorm,
    spacing: spacingNorm,
    tuftLen: fx.p.tuftLength,
    gust,
    calm: calm ? 1 : 0,
  };
  if (flat) {
    fx.shape(wingYarnTufts, {
      name: 'yarnTufts',
      pos: [0, 0, TUFT_Z],
      facing: WING_FACE,
      loop: false,
      dur: ATTACK,
      size: [growW, growH],
      color: 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: 0,
      p: { ...tuftBase, lift: 0 },
      close: closeFlat,
    });
  }
  // Airspeed build phase: fades in smoothly with wingSkin in soft themes and lifts each tuft from slack (0) to taut (1).
  const liftStart = flat ? ATTACK : 0;
  fx.shape(wingYarnTufts, {
    name: 'yarnTufts',
    pos: (u) => [0, 0, TUFT_Z + TUFT_LIFT_Z * ease.outCubic(clamp01(u))],
    facing: WING_FACE,
    loop: false,
    at: liftStart,
    dur: LIFT_DUR,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: flat ? 1 : (u) => clamp01((u * LIFT_DUR) / ATTACK),
    glow: soft ? 0.25 : 0,
    p: { ...tuftBase, lift: ramp(0, 1, ease.outCubic) },
    close: closeBody,
  });
  // Sustained laminar & gusting stream phase.
  fx.shape(wingYarnTufts, {
    name: 'yarnTufts',
    pos: (u) => [0, 0, TUFT_Z + TUFT_LIFT_Z + (calm ? 0 : 0.012 * gust * Math.sin(u * 6.2831853))],
    facing: WING_FACE,
    at: liftStart + LIFT_DUR,
    dur: PERIOD,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.3 : 0,
    p: { ...tuftBase, lift: 1 },
    close: closeBody,
  });

  // 4. Three sleek chordwise airflow streamline ribbons sweeping left-to-right across the upper wing skin.
  const ribbonBaseW = (flat ? 0.055 : 0.075) * fx.p.streamWidth;
  const chordStart = -halfW * 0.88;
  const chordSpan = halfW * 1.78;
  for (let i = 0; i < 3; i += 1) {
    const laneY = (i - 1) * 0.34 + (fx.rand.next() - 0.5) * 0.08;
    const phaseOff = fx.rand.next() * 6.283 + i * 2.1;
    fx.ribbon({
      name: 'airflowLines',
      at: i * 0.34,
      dur: 1.0,
      segments: 18,
      path: (s, u) => {
        const x = chordStart + s * chordSpan;
        const sweep = (s - 0.5) * -0.09;
        const ripple = (calm ? 0.01 : 0.065 * gust) * Math.sin(s * 7.5 - u * 4.5 + phaseOff) * (0.3 + 0.7 * s);
        const y = laneY + sweep + ripple;
        // Arc just above the leaning upper skin in space, each streamline at its own depth, weaving in z.
        const depthWave = (calm ? 0.012 : 0.05 * gust) * Math.sin(s * 7.5 - u * 4.5 + phaseOff + 1.9) * (0.3 + 0.7 * s);
        const arch = 0.06 * Math.sin(Math.PI * s) * (0.65 + 0.18 * i);
        const z = -WING_SLOPE * y + STREAM_Z + (i - 1) * 0.07 + arch + depthWave;
        return [x, y, z];
      },
      head: (u) => ease.outCubic(clamp01(u * 1.15)),
      tail: (u) => ease.in(clamp01((u - 0.14) / 0.86)),
      width: (u) => {
        const env = flat
          ? keys([0, 0], [0.14, 1], [0.74, 0.82], [0.92, 0.38], [0.921, 0])(u)
          : bump(0.36)(u);
        return ribbonBaseW * env;
      },
      taper: (s) => Math.sin(s * Math.PI),
      color: ['primary', 'accent', 'core'],
      alpha: flat ? 1 : (u) => 0.72 * fade(0.12, 0.38)(u),
      glow: soft ? 0.65 : 0,
      close: {
        size: keys([0, 1], [0.36, 0]),
        alpha: flat ? keys([0, 1], [0.36, 1], [0.361, 0]) : keys([0, 1], [0.4, 0]),
      },
    });
  }

  // 5. Fine wind-tunnel airflow tracer streaks sweeping over the wing with gentle real downwash gravity.
  if (fx.p.tracerRate >= 0.5) {
    const tracerSizeOver = flat
      ? keys([0, 0.45], [0.18, 1], [0.74, 0.55], [0.741, 0])
      : bump(0.28);
    fx.sprites({
      name: 'airSpecks',
      sprite: 'spark',
      rate: fx.p.tracerRate * n * (pixel ? 0.8 : 1),
      life: [0.45, 1.0],
      from: { shape: 'line', from: [-halfW * 0.88, -0.46], to: [-halfW * 0.88, 0.46] },
      dir: -0.05,
      spread: 0.14 + 0.08 * gust,
      speed: [1.6 * air, 2.75 * air],
      drag: 1.35,
      gravity: 0.85,
      wobble: calm ? undefined : { amp: 0.06 * gust, freq: 2.0 },
      size: flat ? [0.046, 0.064] : [0.036, 0.056],
      aspect: pixel ? [1.4, 2.0] : [3.2, 5.2],
      sizeOver: tracerSizeOver,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.82 : 0.12,
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.4),
      close: shrinkParticles,
      // Streamlines fan through depth above the leaning wing skin, following its slope as they fall.
      depthOffset: (p) => -WING_SLOPE * p.y + STREAM_Z + 0.04 + (p.r[3] - 0.5) * 0.32 * (0.35 + 0.65 * p.u),
    });

    // Quiet final wind-down puff on stop, ending cleanly inside RELEASE.
    fx.sprites({
      name: 'airSpecks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(3, fx.p.tracerRate * 0.3 * n),
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'line', from: [-halfW * 0.6, -0.4], to: [halfW * 0.4, 0.4] },
      dir: -0.08,
      spread: 0.22,
      speed: [1.2 * air, 2.0 * air],
      drag: 2.2,
      gravity: 0.9,
      size: flat ? [0.046, 0.064] : [0.036, 0.056],
      aspect: pixel ? [1.3, 1.8] : [2.8, 4.4],
      sizeOver: keys([0, 1], [0.7, 0.72], [1, 0]),
      color: ['core', 'accent'],
      glow: soft ? 0.75 : 0.12,
      alphaOver: flat ? fade(0, 0) : fade(0.05, 0.35),
      depthOffset: (p) => -WING_SLOPE * p.y + STREAM_Z + 0.06 + (p.r[3] - 0.5) * 0.22 * (0.4 + 0.6 * p.u),
    });
  }

  fx.sound('whoosh', { volume: 0.48, pitch: 0.95 });
  fx.sound('rain', { volume: 0.28, pitch: 1.4, loop: true });
  fx.sound('sweep', { when: 'stop', volume: 0.4, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.wing-tuft-streamers',
  title: 'Wing Tuft Streamers',
  category: 'ambient',
  kind: 'strips',
  objects: ['wingSkin', 'tapeGrid'],
  source: 'wing-tuft-streamers/yarn-tuft-grid-taping',
  use: 'A neat grid of dark yarn tufts taped across a test wing upper skin lifts from slack and streams backward along the chord as airflow builds.',
  find: {
    en: ['wing tufts', 'yarn tufts', 'aerodynamic tufts', 'airflow grid', 'test wing', 'wind tunnel', 'chord streamers'],
    zh: ['机翼丝线', '气动毛线', '风洞气流', '翼面流线', '试飞丝带'],
  },
  events: ['buff.speed', 'slide', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.8,
  extentMax: 2.2,
  params: {
    tuftLength: {
      default: 0.72,
      min: 0.32,
      max: 1.05,
      about: 'Length of each taped yarn tuft streaming backward along the wing chord, as a share of cell spacing.',
    },
    tuftSpacing: {
      default: 0.42,
      min: 0.28,
      max: 0.65,
      about: 'Distance between neighbouring taped tufts across the wing skin; smaller values pack a denser grid.',
    },
    gustStrength: {
      default: 0.85,
      min: 0.1,
      max: 1.8,
      about: 'How strongly passing gusts ripple the yarn tufts and wave the chordwise airflow ribbons.',
    },
    wingSpan: {
      default: 2.5,
      min: 1.75,
      max: 3.3,
      about: 'Chordwise width of the test wing upper skin panel shown, in units.',
    },
    airSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'Speed of the laminar airflow tracer streaks sweeping across the test wing.',
    },
    streamWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.75,
      about: 'Thickness of the chordwise airflow streamline ribbons over the wing.',
    },
    tracerRate: {
      default: 14,
      min: 0,
      max: 32,
      about: 'How many fine wind-tunnel air tracer streaks sweep over the wing each second; 0 for none.',
    },
  },
  variants: {
    windTunnel: {
      about: 'A crisp high-speed wind-tunnel run in cobalt and cyan with dense tufts and brisk tracer streaks.',
      colors: ['#56ccf2', '#1f3b73', '#ff6b6b', '#f2fbff'],
      params: { tuftSpacing: 0.32, tuftLength: 0.85, airSpeed: 1.55, tracerRate: 28, gustStrength: 0.55 },
    },
    stallGust: {
      about: 'Heavy buffeting gusts whipping long amber-and-charcoal tufts across a wide swept test wing.',
      colors: ['#f2b84b', '#4a2b3d', '#ff5733', '#fff5dc'],
      speed: 1.2,
      params: { gustStrength: 1.7, tuftLength: 1.0, wingSpan: 3.1, streamWidth: 1.45, tracerRate: 22 },
    },
    gliderCalm: {
      about: 'A serene, slow laminar soar with sparse tidy tufts, thin silk streamlines and soft silver wing skin.',
      colors: ['#a3c9d9', '#3d5870', '#8cf0c8', '#ffffff'],
      speed: 0.78,
      params: { tuftSpacing: 0.58, tuftLength: 0.58, gustStrength: 0.25, airSpeed: 0.65, streamWidth: 0.65, tracerRate: 8 },
    },
    foilFlutter: {
      about: 'Silver foil ribbons flutter in gusts of air, flashing from steel blue to bright white.',
      colors: ['#42577a', '#9fbad4', '#ffffff', '#839fbe'],
      glow: 0.06,
      speed: 0.92,
      params: {
        gustStrength: 1.8,
        wingSpan: 2.75,
        streamWidth: 1.75,
        tuftSpacing: 0.64,
        tuftLength: 1.05,
        tracerRate: 0,
      },
      parts: {
        wingSkin: { off: true },
        tapeGrid: { off: true },
        airflowLines: { size: 2.3 },
      },
    },
    tapedOnly: {
      about: 'A clean bare-wing tuft inspection with no tracer streaks or airflow ribbons, showing only the taped yarn grid.',
      volume: 0.55,
      params: { tracerRate: 0, tuftLength: 0.88, tuftSpacing: 0.36, gustStrength: 1.1 },
      parts: { airflowLines: { off: true } },
    },
    dustyGlider: {
      about: 'A wide dusty glider wing streams broad sand-coloured airflow lines and drifting dust motes, with the taped tufts left off.',
      colors: ['#b9885a', '#5e422c', '#f2d4a0', '#fff6e6'],
      glow: 0.08,
      speed: 0.95,
      params: { gustStrength: 0.65, wingSpan: 2.85, airSpeed: 1.15, streamWidth: 1.7, tracerRate: 24 },
      parts: {
        tapeGrid: { off: true },
        yarnTufts: { off: true },
      },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
