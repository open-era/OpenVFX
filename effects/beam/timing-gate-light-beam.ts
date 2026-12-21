import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { lensHalo, photocellPost, timingBeam } from '../../shapes/beam-timing-gate-light-beam.ts';

type Params =
  | 'pulseRate'
  | 'postGlow'
  | 'lensSize'
  | 'gateSpan'
  | 'postHeight'
  | 'beamWidth'
  | 'snowflakes'
  | 'lensSparks';

// Two-second period: whole frames in both 12 fps and 15 fps themes, and every particle max life (0.5 s) divides it evenly.
const PERIOD = 2;
const RELEASE = 0.65;
// Post snow collar bottom is at local uv.y = -0.74; lift default gate so posts stand flush on z = 0 in 3D.
const BASE_LIFT = 0.74 * 1.25 * 0.92;

const POST_PROFILE: readonly [number, number][] = [
  [0, 0],
  [0.34, 0],
  [0.30, 0.08],
  [0.19, 0.16],
  [0.106, 0.21],
  [0.106, 1.30],
  [0.060, 1.31],
  [0.080, 1.35],
  [0.058, 1.39],
  [0, 1.405],
];

const BAND1_PROFILE: readonly [number, number][] = [
  [0.110, 0.55],
  [0.110, 0.69],
];

const BAND2_PROFILE: readonly [number, number][] = [
  [0.110, 0.34],
  [0.110, 0.46],
];

function headOutline(dir: 1 | -1): [number, number][] {
  const pts: [number, number][] = [
    [-0.14 * dir, 0.82],
    [0.21 * dir, 0.82],
    [0.21 * dir, 1.12],
    [0.30 * dir, 1.12],
    [0.30 * dir, 1.20],
    [-0.14 * dir, 1.20],
  ];
  return dir < 0 ? pts.reverse() : pts;
}

/** Closed cylinder aligned along the X axis so emitter/receiver lenses scale with the post origin on close. */
function sideCylinder(
  xA: number,
  xB: number,
  zc: number,
  r: number,
  segs = 12,
): { kind: 'custom'; positions: number[]; indices: number[] } {
  const x0 = Math.min(xA, xB);
  const x1 = Math.max(xA, xB);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < segs; i += 1) {
    const t = (i / segs) * Math.PI * 2;
    const cy = r * Math.cos(t);
    const cz = zc + r * Math.sin(t);
    positions.push(x0, cy, cz, x1, cy, cz);
  }
  const c0 = segs * 2;
  const c1 = c0 + 1;
  positions.push(x0, 0, zc, x1, 0, zc);
  for (let i = 0; i < segs; i += 1) {
    const j = (i + 1) % segs;
    const a = i * 2;
    const b = a + 1;
    const d = j * 2;
    const c = d + 1;
    indices.push(a, c, b, a, d, c);
    indices.push(c0, d, a);
    indices.push(c1, b, c);
  }
  return { kind: 'custom', positions, indices };
}

const EMITTER_HEAD = headOutline(1);
const RECEIVER_HEAD = headOutline(-1);

/** Staged power-down close: optical beam & halo extinguish first (0..0.52), then the posts retract cleanly (0.28..0.84). */
const beamShut = (e: number): number => (e >= 0.52 ? 0 : 1 - ease.in(e / 0.52));
const beamQuadShut = keys([0, 1], [0.50, 1], [0.58, 0]);
const postShut = (e: number): number => (e <= 0.26 ? 1 : e >= 0.84 ? 0 : 1 - ease.in((e - 0.26) / 0.58));
const postShutAlpha = keys([0, 1], [0.80, 1], [0.88, 0]);

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const beats = Math.round(fx.p.pulseRate);
  const glowStr = fx.p.postGlow;
  const lens = fx.p.lensSize;
  const span = fx.p.gateSpan;
  const postH = fx.p.postHeight;
  const beamW = fx.p.beamWidth;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const halfSpan = span * 0.5;
  const postQuad = postH * 0.92;
  const postLift = 0.74 * postQuad;
  // Optical lens sits at z = 0.97 in 3D (projected ~0.84 in flat mesh silhouette); 0.905 stays inside the lens in both views.
  const lensY = postQuad * 0.905;
  const emitterX = -halfSpan;
  const receiverX = halfSpan;
  const emitterLensX = emitterX + postQuad * 0.135;
  const receiverLensX = receiverX - postQuad * 0.135;

  // Periodic photocell pulse: sharp surge on each beat, then settles cleanly back to dim standby shine.
  const pulseAt = (phaseOffset: number) => (u: number): number => {
    if (calm) return 0.35;
    const b = (((u * beats - phaseOffset) % 1) + 1) % 1;
    if (b < 0.14) return ease.out(b / 0.14);
    if (b < 0.56) return 1 - ease.inOut((b - 0.14) / 0.42);
    return 0;
  };
  const emitterPulse = pulseAt(0);
  const receiverPulse = pulseAt(0.12);
  const ringPos = (u: number): number => (calm ? 0.34 : (((u * beats) % 1) + 1) % 1);
  const beamPhase = (u: number): number => (calm ? 0.25 : u * beats);

  // 1. Horizontal infrared photocell timing beam bridging the left emitter lens and right receiver lens.
  const beamLen = Math.max(0.55, receiverLensX - emitterLensX);
  const beamHalfW = beamLen * 0.60;
  const beamHalfH = Math.max(0.24, 0.36 * Math.sqrt(postH) * (0.65 + 0.35 * beamW));
  fx.shape(timingBeam, {
    name: 'lightBeam',
    dur: PERIOD,
    facing: 'upright',
    pos: [0, lensY, 0],
    size: [beamHalfW, beamHalfH],
    color: 'primary',
    color2: hot('lightBeam'),
    color3: own('lightBeam') ? 'primary' : 'accent',
    glow: soft ? 0.85 : 0,
    p: {
      phase: beamPhase,
      pulse: emitterPulse,
      width: beamW,
      open: 1,
    },
    close: {
      size: beamQuadShut,
      alpha: beamQuadShut,
      p: { width: beamShut, open: beamShut },
    },
  });

  // 2. Left slim emitter photocell post standing in a snow collar, lens facing right (+x).
  fx.mesh({
    name: 'emitterPost',
    dur: PERIOD,
    pos: [emitterX, 0, 0],
    size: postQuad,
    geometry: { kind: 'lathe', profile: POST_PROFILE, segments: 12 },
    color: own('emitterPost') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: own('emitterPost') ? 'primary' : 'accent',
    rim: 0.34,
    emissive: 0.22,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: {
      shape: photocellPost,
      spec: {
        name: 'emitterPost',
        dur: PERIOD,
        pos: [emitterX, postLift],
        size: postQuad,
        color: 'primary',
        color2: own('emitterPost') ? 'primary' : 'secondary',
        color3: own('emitterPost') ? 'primary' : 'accent',
        glow: soft ? 0.25 : 0,
        p: {
          side: -1,
          pulse: emitterPulse,
          glow: glowStr,
          lens,
        },
        close: {
          size: postShut,
          alpha: postShutAlpha,
        },
      },
    },
  });
  fx.mesh({
    name: 'emitterPost',
    dur: PERIOD,
    pos: [emitterX, 0, 0],
    size: postQuad,
    geometry: { kind: 'extrude', outline: EMITTER_HEAD, depth: 0.28, bevel: 0.025 },
    color: own('emitterPost') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: own('emitterPost') ? 'primary' : 'accent',
    rim: 0.32,
    emissive: 0.20,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });
  fx.mesh({
    name: 'emitterPost',
    dur: PERIOD,
    pos: [emitterX, 0, 0],
    size: postQuad,
    geometry: { kind: 'lathe', profile: BAND1_PROFILE, segments: 12 },
    color: 'primary',
    color2: hot('emitterPost'),
    color3: own('emitterPost') ? 'primary' : 'accent',
    rim: 0.35,
    emissive: 0.30,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });
  fx.mesh({
    name: 'emitterPost',
    dur: PERIOD,
    pos: [emitterX, 0, 0],
    size: postQuad,
    geometry: { kind: 'lathe', profile: BAND2_PROFILE, segments: 12 },
    color: own('emitterPost') ? 'primary' : 'accent',
    color2: 'primary',
    color3: hot('emitterPost'),
    rim: 0.35,
    emissive: 0.28,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });
  fx.mesh({
    name: 'emitterPost',
    dur: PERIOD,
    pos: [emitterX, 0, 0],
    size: postQuad,
    geometry: sideCylinder(0.18, 0.25, 0.97, 0.108 * lens, 12),
    color: 'primary',
    color2: hot('emitterPost'),
    color3: own('emitterPost') ? 'primary' : 'accent',
    rim: 0.55,
    emissive: 0.90,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });

  // 3. Right slim receiver photocell post across the piste, lens facing left (-x) and catching each pulse.
  fx.mesh({
    name: 'receiverPost',
    dur: PERIOD,
    pos: [receiverX, 0, 0],
    size: postQuad,
    geometry: { kind: 'lathe', profile: POST_PROFILE, segments: 12 },
    color: own('receiverPost') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: own('receiverPost') ? 'primary' : 'accent',
    rim: 0.34,
    emissive: 0.22,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: {
      shape: photocellPost,
      spec: {
        name: 'receiverPost',
        dur: PERIOD,
        pos: [receiverX, postLift],
        size: postQuad,
        color: 'primary',
        color2: own('receiverPost') ? 'primary' : 'secondary',
        color3: own('receiverPost') ? 'primary' : 'accent',
        glow: soft ? 0.25 : 0,
        p: {
          side: 1,
          pulse: receiverPulse,
          glow: glowStr * 0.88,
          lens,
        },
        close: {
          size: postShut,
          alpha: postShutAlpha,
        },
      },
    },
  });
  fx.mesh({
    name: 'receiverPost',
    dur: PERIOD,
    pos: [receiverX, 0, 0],
    size: postQuad,
    geometry: { kind: 'extrude', outline: RECEIVER_HEAD, depth: 0.28, bevel: 0.025 },
    color: own('receiverPost') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: own('receiverPost') ? 'primary' : 'accent',
    rim: 0.32,
    emissive: 0.20,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });
  fx.mesh({
    name: 'receiverPost',
    dur: PERIOD,
    pos: [receiverX, 0, 0],
    size: postQuad,
    geometry: { kind: 'lathe', profile: BAND1_PROFILE, segments: 12 },
    color: 'primary',
    color2: hot('receiverPost'),
    color3: own('receiverPost') ? 'primary' : 'accent',
    rim: 0.35,
    emissive: 0.30,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });
  fx.mesh({
    name: 'receiverPost',
    dur: PERIOD,
    pos: [receiverX, 0, 0],
    size: postQuad,
    geometry: { kind: 'lathe', profile: BAND2_PROFILE, segments: 12 },
    color: own('receiverPost') ? 'primary' : 'accent',
    color2: 'primary',
    color3: hot('receiverPost'),
    rim: 0.35,
    emissive: 0.28,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });
  fx.mesh({
    name: 'receiverPost',
    dur: PERIOD,
    pos: [receiverX, 0, 0],
    size: postQuad,
    geometry: sideCylinder(-0.25, -0.18, 0.97, 0.108 * lens, 12),
    color: 'primary',
    color2: hot('receiverPost'),
    color3: own('receiverPost') ? 'primary' : 'accent',
    rim: 0.55,
    emissive: 0.90,
    close: { size: postShut, alpha: postShutAlpha },
    fallback: 'none',
  });

  // 4. Emitter lens standby-to-pulse optical halo centered right over the left emitter lens + dynamic lamp light.
  const haloSize = (0.48 + 0.26 * glowStr) * (0.68 + 0.32 * lens) * Math.sqrt(postH);
  fx.shape(lensHalo, {
    name: 'lensHalo',
    dur: PERIOD,
    facing: 'upright',
    pos: [emitterLensX, lensY, 0.03],
    size: haloSize,
    color: 'primary',
    color2: hot('lensHalo'),
    color3: own('lensHalo') ? 'primary' : 'accent',
    glow: soft ? 0.92 : 0,
    p: {
      pulse: emitterPulse,
      ringPos,
      glow: glowStr,
      open: 1,
    },
    close: {
      size: beamShut,
      alpha: beamQuadShut,
      p: { open: beamShut },
    },
  });

  fx.light({
    name: 'lensHalo',
    dur: PERIOD,
    pos: [emitterLensX, lensY],
    color: own('lensHalo') ? 'primary' : 'accent',
    intensity: (u) => (0.45 + 1.25 * emitterPulse(u)) * glowStr * k,
    radius: Math.max(1.8, span * 1.45),
    close: { alpha: beamShut },
  });

  // 5. Falling alpine snowflakes drifting down across the timing beam and catching its light (real gravity!).
  const flakeRate = fx.p.snowflakes * k * (calm ? 0.45 : 1);
  if (flakeRate > 0) {
    fx.sprites({
      name: 'snowflakes',
      dur: PERIOD,
      sprite: 'star',
      rate: flakeRate,
      life: [0.36, 0.5],
      from: {
        shape: 'line',
        from: [emitterLensX + 0.08, lensY + 0.46 * postH],
        to: [receiverLensX - 0.08, lensY + 0.46 * postH],
      },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1,
      dir: -Math.PI / 2,
      spread: 0.45,
      speed: calm ? [0.35, 0.7] : [0.65, 1.25],
      gravity: 1.55,
      drag: 0.85,
      spin: calm ? [-1, 1] : [-4.5, 4.5],
      size: [0.062 * Math.sqrt(postH), 0.108 * Math.sqrt(postH)],
      sizeOver: keys([0, 0.25], [0.28, 1], [0.78, 0.85], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0], [0.22, 1], [0.76, 0.85], [1, 0]),
      color: own('snowflakes') ? ['primary'] : [hot('snowflakes'), 'accent', 'secondary'],
      glow: soft ? 0.85 : 0,
    });
  }

  // 6. Optical emitter lens calibration sparks flicking out along the timing beam on each pulse.
  const sparkRate = fx.p.lensSparks * k * (calm ? 0.4 : 1);
  if (sparkRate > 0) {
    fx.sprites({
      name: 'lensSparks',
      dur: PERIOD,
      sprite: 'spark',
      rate: sparkRate,
      life: [0.24, 0.5],
      from: { shape: 'ring', r: 0.08 * lens, at: [emitterLensX, lensY] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.42 * p.u,
      dir: 0,
      spread: 0.52,
      speed: calm ? [0.9, 1.8] : [1.8, 3.4],
      drag: 2.8,
      gravity: -0.45,
      rot: 'velocity',
      size: [0.045 * Math.sqrt(lens), 0.082 * Math.sqrt(lens)],
      aspect: flat ? [1.2, 1.7] : [2.4, 4.2],
      sizeOver: keys([0, 0.85], [0.2, 1], [0.82, 0.25], [1, 0]),
      alphaOver: flat ? 1 : fall(0.35, ease.out),
      color: own('lensSparks') ? ['primary'] : [hot('lensSparks'), 'primary', 'accent'],
      glow: soft ? 0.95 : 0,
    });
  }

  // Quiet opening click, continuous photocell hum and crisp stop sound.
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.04 });
  }
  fx.sound('charge', { loop: true, pitch: 0.95 + 0.12 * beats, volume: 0.42 });
  fx.sound('pop', { when: 'stop', pitch: 0.88, volume: 0.58 });
}

export default defineEffect({
  id: 'beam.timing-gate-light-beam',
  title: 'Timing Gate Light Beam',
  category: 'beam',
  source: 'timing-gate-light-beam/infrared-photocell-post-pulse',
  use: 'Place across a ski piste, race track or finish line: twin photocell posts project a pulsing infrared timing beam while falling snow catches its glow.',
  find: {
    en: ['timing gate', 'photocell', 'infrared beam', 'ski gate', 'finish line', 'laser tripwire', 'piste timer', 'race sensor', 'emitter post'],
    zh: ['计时门', '光电计时', '红外光束', '滑雪终点线', '赛道感应门', '激光门'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.0,
  center: [0, BASE_LIFT],
  extentMax: 3.3,
  kind: 'lightcast',
  objects: ['emitterPost', 'receiverPost'],
  elemental: true,
  params: {
    pulseRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of emitter lens halo pulses and beam surges per 2 s loop; rounded to a whole number so the loop wraps cleanly.',
    },
    postGlow: {
      default: 1,
      min: 0.35,
      max: 1.9,
      about: 'Brightness and halo reach of the photocell emitter lens, standby shine and snow-base glow.',
    },
    lensSize: {
      default: 1,
      min: 0.55,
      max: 1.7,
      about: 'Diameter of the optical emitter and receiver lenses mounted on the timing gate posts.',
    },
    gateSpan: {
      default: 2.1,
      min: 1.2,
      max: 3.0,
      about: 'Distance across the piste between the left emitter post and right receiver post, in units.',
    },
    postHeight: {
      default: 1.25,
      min: 0.75,
      max: 1.75,
      about: 'Height of the slim alpine photocell timing posts standing in the snow, in units.',
    },
    beamWidth: {
      default: 1,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the infrared optical line and traveling pulse wave running between the two lenses.',
    },
    snowflakes: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Falling snowflakes per second that drift across the beam and light up as they pass through it; 0 for none.',
    },
    lensSparks: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Optical calibration sparks per second flicking off the pulsing emitter lens along the beam; 0 for none.',
    },
  },
  variants: {
    alpineFinish: {
      about: 'High-altitude crimson finish-line photocell: wide piste span, tall posts, brisk triple pulses and lively snow.',
      colors: ['#ff2e4c', '#d8e6f5', '#ff9f1c'],
      params: { gateSpan: 2.65, postHeight: 1.5, pulseRate: 3, postGlow: 1.35, beamWidth: 1.25, snowflakes: 26 },
    },
    slalomSplit: {
      about: 'Compact alpine slalom split timer in ice cyan and cobalt: narrow gate, bold lenses and crisp double pulse.',
      colors: ['#1ec8ff', '#b8d4ee', '#70ffdf'],
      params: { gateSpan: 1.48, postHeight: 1.05, lensSize: 1.45, pulseRate: 2, beamWidth: 0.85, lensSparks: 16 },
    },
    nightSlalom: {
      about: 'Floodlit amber-gold night-race timing gate: blazing post halo, wide beam, quad pulses and thick falling snow.',
      colors: ['#ffaa1d', '#98aac4', '#ffe966'],
      params: { pulseRate: 4, postGlow: 1.7, beamWidth: 1.55, snowflakes: 34, lensSparks: 18 },
    },
    standbyIdle: {
      about: 'Quiet between-run emerald standby gate: single slow breath per loop, low dim halo, slender beam and clear air.',
      colors: ['#26d984', '#c2d1dc', '#72f5c8'],
      speed: 0.8,
      params: { pulseRate: 1, postGlow: 0.55, beamWidth: 0.6, snowflakes: 0, lensSparks: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
