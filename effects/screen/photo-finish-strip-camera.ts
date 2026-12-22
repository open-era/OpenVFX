import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { slitExposureBand, stripCameraFrame } from '../../shapes/screen-photo-finish-strip-camera.ts';

type Params =
  | 'columnWidth'
  | 'advanceSpeed'
  | 'edgeGlow'
  | 'frameWidth'
  | 'frameHeight'
  | 'columns'
  | 'streaks'
  | 'dust';

/** Two seconds: exact whole frames in 15 fps (toon: 30) and 12 fps (pixel: 24), so the sustained loop never stutters. */
const PERIOD = 2;
/** Clean shutter-close release time after stop(). */
const RELEASE = 0.55;
/** Opening aperture grow-in duration; held layers start here at exact matching state. */
const OPEN = 0.25;

/** Clean shutter-aperture shrink curve over release (0 at stop, 1 at end). */
function closeShut(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.68)));
}

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: the hairwire sweeps at a gentle single-pass pace with minimal sparkle jitter,
 * preserving the slit-exposure column read and keeping all camera audio intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.frameWidth;
  const halfW = W * 0.5;
  const H = fx.p.frameHeight;
  const halfH = H * 0.5;
  const colW = fx.p.columnWidth;
  const sweeps = calm ? 1 : Math.round(fx.p.advanceSpeed);
  const edgeGlow = fx.p.edgeGlow;
  const cols = Math.round(fx.p.columns);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const hot: Role = 'core';

  const closeFlat = (e: number): number => {
    const s = closeShut(e);
    return s < 0.32 ? 0 : s;
  };
  // Hairwire & carriage pips tuck away quickly at shutter close so they never float outside the shrinking bezel
  const closeWire = (e: number): number => {
    const s = Math.max(0, 1 - ease.in(Math.min(1, e / 0.36)));
    return flat && s < 0.32 ? 0 : s;
  };
  const closeSize = flat ? closeFlat : closeShut;
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };

  // Seamless scan coordinate in [0, 1): sweeps left-to-right `sweeps` whole times per 2 s period.
  const scanPhase = (u: number): number => (u * sweeps) % 1;
  // World x-coordinate of the sliding metal hairwire inside the aperture window [-0.71, +0.71] of the quad
  const frameQuadW = halfW * 1.24;
  const frameQuadH = halfH * 1.32;
  const wireXAt = (u: number): number => (-0.71 + 1.42 * scanPhase(u)) * frameQuadW;

  // ---- 1. Optical Viewfinder Frame & Timing Ruler (`cameraFrame`): extruded 3D bezel housing, lane guides and timing ticks.
  const frameSlices = [
    { z: -0.24, w: 0.42, front: false },
    { z: -0.18, w: 0.46, front: false },
    { z: -0.12, w: 0.52, front: false },
    { z: -0.06, w: 0.62, front: false },
    { z: 0, w: 1, front: true },
  ];
  for (const sl of frameSlices) {
    fx.shape(stripCameraFrame, {
      name: 'cameraFrame',
      loop: false,
      dur: OPEN,
      size: [frameQuadW, frameQuadH],
      facing: 'upright',
      pos: (u) => [0, 0, sl.z * (0.38 + 0.62 * ease.outBack(u))],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft && sl.front ? 0.35 + 0.2 * edgeGlow : 0,
      alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.94 * sl.w * ease.out(u) : 0),
      p: {
        scan: 0,
        ticks: cols,
        scale: (u) => 0.38 + 0.62 * ease.outBack(u),
        glowAmt: sl.front ? edgeGlow : 0,
      },
    });
    fx.shape(stripCameraFrame, {
      name: 'cameraFrame',
      at: OPEN,
      size: [frameQuadW, frameQuadH],
      facing: 'upright',
      pos: [0, 0, sl.z],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft && sl.front ? 0.38 + 0.2 * edgeGlow : 0,
      alpha: flat ? 1 : 0.94 * sl.w,
      p: {
        scan: scanPhase,
        ticks: cols,
        scale: 1,
        glowAmt: sl.front ? edgeGlow : 0,
      },
      close: { size: closeSize },
    });
  }

  // ---- 2. Slit-Exposed Track Columns (`exposedColumns`): recessed inside the optical housing so parallax separates glass and bezel.
  const colSlices = [
    { z: -0.14, w: 0.48, front: false },
    { z: -0.05, w: 1, front: true },
  ];
  for (const sl of colSlices) {
    fx.shape(slitExposureBand, {
      name: 'exposedColumns',
      loop: false,
      dur: OPEN,
      size: [frameQuadW, frameQuadH],
      facing: 'upright',
      pos: (u) => [0, 0, sl.z * (0.38 + 0.62 * ease.outBack(u))],
      color: 'primary',
      color2: hot,
      color3: 'accent',
      glow: soft && sl.front ? 0.85 : 0,
      alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.95 * sl.w * ease.out(u) : 0),
      p: {
        scan: 0,
        columns: cols,
        colWidth: colW,
        edgeGlow: sl.front ? edgeGlow : 0,
        scale: (u) => 0.38 + 0.62 * ease.outBack(u),
      },
    });
    fx.shape(slitExposureBand, {
      name: 'exposedColumns',
      at: OPEN,
      size: [frameQuadW, frameQuadH],
      facing: 'upright',
      pos: [0, 0, sl.z],
      color: 'primary',
      color2: hot,
      color3: 'accent',
      glow: soft && sl.front ? 0.88 : 0,
      alpha: flat ? 1 : 0.96 * sl.w,
      p: {
        scan: scanPhase,
        columns: cols,
        colWidth: colW,
        edgeGlow: sl.front ? edgeGlow : 0,
        scale: 1,
      },
      close: { size: closeSize },
    });
  }

  // ---- 3. Sliding Metal Hairwire (`hairwire`): razor-fine vertical scanner wire gliding steadily in front of the aperture.
  const wireSpanY = frameQuadH * 0.56;
  const wireBaseW = (0.042 + 0.022 * edgeGlow) * (flat ? Math.sqrt(chunk) : 1);
  fx.ribbon({
    name: 'hairwire',
    at: OPEN,
    segments: 12,
    path: (s, u) => [wireXAt(u), (-1 + 2 * s) * wireSpanY, 0.12 + 0.06 * Math.sin(s * Math.PI)],
    head: 1,
    tail: 0,
    width: (u) => {
      const p = scanPhase(u);
      // Smooth entry/exit fade at left/right frame thresholds so the loop wrap is seamless
      const env = keys([0, 0], [0.05, 1], [0.95, 1], [1, 0])(p);
      return wireBaseW * env;
    },
    taper: (s) => 0.72 + 0.28 * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
    color: ['accent', hot, 'primary'],
    alpha: flat ? 1 : 0.96,
    glow: soft ? 0.96 : 0,
    close: { size: closeWire, alpha: flat ? keys([0, 1], [0.36, 1], [0.46, 0]) : closeWire },
  });

  // ---- 4. Scanner Head Carriage Index Pips & Slit Glow (`carriageTicks`): top & bottom rail index glints tracking the wire.
  const pipSize = (0.16 + 0.08 * edgeGlow) * k * (flat ? Math.sqrt(chunk) : 1);
  for (let side = -1; side <= 1; side += 2) {
    const pipY = side * frameQuadH * 0.62;
    fx.shape(burst, {
      name: 'carriageTicks',
      at: OPEN,
      facing: 'upright',
      pos: (u) => [wireXAt(u), pipY, 0.14],
      size: (u) => {
        const env = keys([0, 0], [0.06, 1], [0.94, 1], [1, 0])(scanPhase(u));
        return pipSize * env;
      },
      rot: Math.PI / 4,
      color: 'accent',
      color2: hot,
      glow: soft ? 0.95 : 0,
      alpha: flat ? 1 : 0.94,
      p: {
        radius: 0.82,
        spikes: 4,
        sharp: 2.5,
        inner: 0.2,
        jitter: 0.08,
      },
      close: { size: closeWire },
    });
  }

  if (soft) {
    fx.shape(glow, {
      name: 'carriageTicks',
      at: OPEN,
      facing: 'upright',
      pos: (u) => [wireXAt(u), 0, 0.06],
      size: [0.36 * colW + 0.16, wireSpanY * 1.15],
      color: 'accent',
      color2: hot,
      glow: 0.92,
      alpha: (u) => (0.28 + 0.24 * edgeGlow) * keys([0, 0], [0.08, 1], [0.92, 1], [1, 0])(scanPhase(u)),
      p: { power: 1.75 },
      close: { alpha: closeWire },
    });
  }

  fx.light({
    name: 'carriageTicks',
    at: OPEN,
    pos: [0, 0],
    color: 'primary',
    intensity: 0.85 + 0.25 * edgeGlow,
    radius: W * 1.4 + 1,
    close: { alpha: closeShut },
  });

  // ---- 5. Photo-Finish Motion Streaks (`scanStreaks`): horizontal finish-line blur streaks peeling off the exposure slit.
  const streakRate = fx.p.streaks * fx.intensity;
  if (streakRate > 0) {
    fx.sprites({
      name: 'scanStreaks',
      sprite: 'spark',
      rate: streakRate,
      // Max life 1.0 divides PERIOD = 2.0 exactly so the sustained loop closes seamlessly!
      life: [0.5, 1.0],
      from: { shape: 'box', w: W * 0.72, h: H * 0.62, at: [-halfW * 0.15, 0] },
      dir: 0,
      spread: 0.18,
      speed: [0.7 + 0.25 * sweeps, 1.35 + 0.35 * sweeps],
      // Real gentle buoyant drift so gravity: 0 noticeably changes particle motion (forces-kept).
      gravity: -1.5,
      drag: 1.4,
      size: flat ? [0.028, 0.044] : [0.036, 0.056],
      aspect: [1.5, 2.5],
      depthOffset: (p) => (p.r[3] - 0.5) * 0.48 + 0.06,
      sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.76, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      color: [hot, 'accent', 'primary'],
      glow: 0.94,
      close: shrinkOut,
    });
  }

  // ---- 6. Optical Slit Lens Dust (`lensDust`): fine illuminated motes catching the scanning slit beam.
  const dustRate = fx.p.dust * fx.intensity;
  if (dustRate > 0) {
    fx.sprites({
      name: 'lensDust',
      sprite: 'mote',
      rate: dustRate,
      life: [0.6, 1.0],
      from: { shape: 'box', w: W * 0.82, h: H * 0.72, at: [0, 0] },
      dir: 0.25,
      spread: 0.65,
      speed: [0.35, 0.85],
      gravity: -1.85,
      drag: 1.6,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.8 },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72,
      size: flat ? [0.034, 0.052] : [0.046, 0.076],
      sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.74, 0.82], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.74, 0.8], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      color: ['accent', 'secondary', hot],
      glow: 0.88,
      close: shrinkOut,
    });
  }

  // Quiet scanner motor hum while sustained, plus a crisp shutter snap on stop()
  fx.sound('portal', { loop: true, volume: 0.32, pitch: 1.4 });
  fx.sound('pop', { when: 'stop', volume: 0.52, pitch: 1.2 });
}

export default defineEffect({
  id: 'screen.photo-finish-strip-camera',
  title: 'Photo Finish Strip Camera',
  category: 'screen',
  use: 'A slit-camera hairwire sweeps across a viewfinder frame exposing vertical columns in sequence; stop when the finish is captured.',
  find: {
    en: [
      'photo finish',
      'strip camera',
      'slit scan',
      'hairwire scanner',
      'race finish',
      'column sweep',
      'viewfinder scan',
      'timing camera',
    ],
    zh: ['终点摄影', '狭缝扫描', '冲线相机', '扫描线框', '逐列曝光', '赛跑终点'],
  },
  events: ['ui.target', 'objective', 'graze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.15,
  center: [0.08, 0.12],
  // At frameWidth 3.6, frameHeight 2.35, advanceSpeed 4, streaks 32, dust 28: frame & buoyant streaks stay inside 3.95 units.
  extentMax: 3.95,
  elemental: true,
  params: {
    columnWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.9,
      about: 'Width of the brightly exposed vertical track column trailing the hairwire, as a share of default width.',
    },
    advanceSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Full left-to-right hairwire sweeps per 2 s period; rounded to a whole number so the loop never jumps.',
    },
    edgeGlow: {
      default: 0.8,
      min: 0.2,
      max: 1.4,
      about: 'Strength of the luminous edge glow along the hairwire slit and column exposure border.',
    },
    frameWidth: {
      default: 2.65,
      min: 1.6,
      max: 3.6,
      about: 'Horizontal width of the photo-finish camera viewfinder frame, in units.',
    },
    frameHeight: {
      default: 1.65,
      min: 0.95,
      max: 2.35,
      about: 'Vertical height of the photo-finish camera viewfinder frame, in units.',
    },
    columns: {
      default: 16,
      min: 8,
      max: 28,
      about: 'Number of discrete vertical slit-exposure columns across the frame; rounded to a whole number.',
    },
    streaks: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Horizontal finish-line motion streaks peeling off the exposure slit per second; 0 for none.',
    },
    dust: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Fine illuminated optical dust motes drifting across the slit beam per second; 0 for none.',
    },
  },
  variants: {
    highSpeedSlit: {
      about: 'A rapid cyan-white championship sprint scan with quadruple-speed wire sweeps, narrow precision slit and heavy motion streaks.',
      colors: ['#47e8ff', '#1b3566', '#d8fcff'],
      params: { advanceSpeed: 4, columnWidth: 0.55, columns: 26, streaks: 28, edgeGlow: 1.2 },
    },
    amberDrum: {
      about: 'A warm vintage amber-film drum scan with wide glowing columns, unhurried single-pass pace and drifting lens dust without streaks.',
      colors: ['#ffb847', '#5c2e12', '#fff0b8'],
      speed: 0.75,
      params: { advanceSpeed: 1, columnWidth: 1.75, edgeGlow: 1.35, columns: 10, streaks: 0, dust: 24 },
    },
    crimsonFinish: {
      about: 'A dramatic crimson-and-gold dead-heat finish line sweep with triple-speed hairwire, broad frame and crisp streaks.',
      colors: ['#ff4766', '#4a1228', '#ffd84a'],
      params: { advanceSpeed: 3, frameWidth: 3.3, edgeGlow: 1.25, streaks: 24, dust: 8 },
    },
    compactView: {
      about: 'A compact optical slit readout suited to small replay insets: narrow frame, eight bold columns and no dust motes.',
      params: { frameWidth: 1.7, frameHeight: 1.05, columns: 8, streaks: 6, dust: 0 },
    },
  },
  source: 'photo-finish-strip-camera/hairwire-column-advance',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
