import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { meterNeedle, meterPeak, meterScale } from '../../shapes/tech-multimeter-needle-sweep.ts';

type Params =
  | 'dialRadius'
  | 'swingDepth'
  | 'dampingRatio'
  | 'overshootGain'
  | 'arcSpan'
  | 'ticks'
  | 'trailWidth'
  | 'sparks';

const DURATION = 1.35;
// Brief probe-contact pause at left zero before the coil kicks hard across the dial.
const KICK_AT = 0.06;
// Moment the coil kick arrives at its overshoot apex before rebounding through hairspring oscillations.
const PEAK_AT = 0.34;

/**
 * Underdamped moving-coil hairspring deflection in 0..1.08 scale units at time `t` seconds.
 * Holds briefly at 0 (left zero peg), kicks hard past `target` by an overshoot controlled by `overshootGain` and
 * `dampingRatio`, rebounds visibly across the scale, and settles onto `target`. In calm (reduced-motion) mode,
 * glides smoothly straight to `target` with no rapid oscillation.
 */
function deflection(t: number, target: number, damping: number, overshootGain: number, calm: boolean): number {
  const s = t - KICK_AT;
  if (s <= 0) return 0;
  if (calm) return target * ease.outCubic(clamp01(s / 0.48));
  const over = Math.min(0.32, Math.max(0.06, target * 0.34 * overshootGain * (1.18 - 0.72 * damping)));
  const kickDur = PEAK_AT - KICK_AT;
  if (s < kickDur) {
    return (target + over) * ease.outCubic(clamp01(s / kickDur));
  }
  const dt = s - kickDur;
  const decay = 1.9 + 7.2 * damping;
  const omega = 13.5 + 8.5 * (1 - damping);
  const bounce = over * Math.exp(-decay * dt) * Math.cos(omega * dt);
  return Math.max(0, Math.min(1.08, target + bounce));
}

/** Shared builder for full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.dialRadius;
  const target = fx.p.swingDepth;
  const damping = fx.p.dampingRatio;
  const overGain = fx.p.overshootGain;
  const span = fx.p.arcSpan;
  const halfSpan = span * 0.5;
  const ticks = Math.round(fx.p.ticks);
  const trailScale = fx.p.trailWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onDark = fx.look.backdrop !== 'light';

  // Pivot sits slightly below the origin so the arched scale and swinging needle centre cleanly on the effect frame.
  const pivotY = -0.34 * R * 1.35;
  const scaleQuad = R * 1.35;
  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');

  // Map normalised deflection d (0 left zero .. 1 right full scale) to clockwise angle from +y (radians).
  const cwAngle = (d: number): number => -halfSpan + d * span;
  // Convert clockwise angle from +y to standard effect-space point at radius `rad` around the pivot.
  const dialPoint = (cw: number, rad: number): Vec2 => [Math.sin(cw) * rad, pivotY + Math.cos(cw) * rad];
  // Peak deflection reached at PEAK_AT, used by the peak-hold marker and overshoot spark timing.
  const peakDef = deflection(PEAK_AT, target, damping, overGain, calm);
  const peakCw = cwAngle(peakDef);

  // Smooth open/close shared by standing dial shapes in absolute layer seconds so scale, needle and peak marker stay
  // locked on the exact same pivot during open and close (flat themes stay solid and shrink cleanly with no ghost).
  const scaleDur = DURATION - 0.06;
  const dialScaleAt = (tNow: number): number => {
    const u = clamp01(tNow / scaleDur);
    if (u < 0.06) return 0.55 + 0.45 * ease.outBack(u / 0.06);
    if (u < 0.82) return 1;
    const x = clamp01((u - 0.82) / 0.14);
    const s = 1 - ease.in(x);
    return flat && s < 0.36 ? 0 : s;
  };

  // ---- 1. Scale (graduated backlit multimeter scale arc with live deflection sweep) ----
  fx.shape(meterScale, {
    name: 'scale',
    dur: scaleDur,
    // Keep the scale's internal pivot locked onto [0, pivotY] as it opens and closes.
    pos: (u) => [0, pivotY * (1 - dialScaleAt(u * scaleDur))],
    size: (u) => scaleQuad * dialScaleAt(u * scaleDur),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.68 : 0,
    alpha: flat ? (u) => (u < 0.96 ? 1 : 0) : keys([0, 0], [0.05, 0.96], [0.82, 0.94], [0.96, 0]),
    p: {
      radius: 0.74,
      span,
      ticks,
      width: Math.max(0.07 * Math.sqrt(chunk), pix ? 0.095 / scaleQuad : 0),
      sweep: (u) => clamp01(deflection(u * scaleDur, target, damping, overGain, calm)),
      backlit: flat ? 0 : 0.18,
      bloom: soft ? 0.84 : 0,
    },
  });

  // Backlit amber/primary lamp light behind the meter face.
  fx.light({
    name: 'scale',
    dur: scaleDur,
    pos: [0, 0.15 * R],
    color: 'primary',
    intensity: keys([0, 0.3], [0.16, 1.2], [0.78, 0.85], [1, 0]),
    radius: 2.2 * R + 0.8,
  });

  // ---- 2. Sweep (luminous phosphor sweep arc ribbon trailing behind the moving needle tip) ----
  // Trails the needle across the kick, overshoot, and rebounds, then thins to zero width and alpha before end.
  const sweepDur = 1.02;
  const sweepRad = R * 0.88;
  const baseSweepW = (0.15 + 0.11 * R) * trailScale * (flat ? 0.86 : 1);
  fx.ribbon({
    name: 'sweep',
    at: KICK_AT,
    dur: sweepDur,
    path: (s, u) => {
      const tNow = KICK_AT + u * sweepDur;
      // Trail lag spans the active swing & rebound whip so both forward kick and backward rebound paint vivid arcs.
      const lag = 0.16 * (1 - 0.45 * ease.out(u));
      const dTail = deflection(Math.max(KICK_AT, tNow - lag), target, damping, overGain, calm);
      const dHead = deflection(tNow, target, damping, overGain, calm);
      const d = lerp(dTail, dHead, s);
      return dialPoint(cwAngle(d), sweepRad);
    },
    head: 1,
    tail: 0,
    width: (u) => {
      const tNow = KICK_AT + u * sweepDur;
      const lag = 0.16 * (1 - 0.45 * ease.out(u));
      const dSpan = Math.abs(
        deflection(tNow, target, damping, overGain, calm) - deflection(Math.max(KICK_AT, tNow - lag), target, damping, overGain, calm),
      );
      const env = keys([0, 0], [0.06, 1], [0.74, 0.65], [0.9, 0], [1, 0])(u);
      const motionGain = clamp01(dSpan * 3.6 + 0.18);
      return baseSweepW * motionGain * env;
    },
    taper: (s) => 0.14 + 0.86 * ease.out(s),
    color: soft ? ['secondary', 'accent', hot('sweep')] : 'accent',
    alpha: flat ? (u) => (u < 0.91 ? 1 : 0) : keys([0, 0], [0.05, 0.9], [0.68, 0.7], [0.92, 0]),
    glow: soft ? 0.9 : 0.15,
    segments: 24,
  });

  // ---- 3. Needle (tapered moving-coil pointer with jewelled hub, driven live by the damped hairspring) ----
  const needleQuad = R * 1.28;
  fx.shape(meterNeedle, {
    name: 'needle',
    dur: scaleDur,
    pos: [0, pivotY],
    size: (u) => needleQuad * dialScaleAt(u * scaleDur),
    // In effect space +rot turns counter-clockwise, so negate clockwise deflection angle.
    rot: (u) => -cwAngle(deflection(u * scaleDur, target, damping, overGain, calm)),
    color: 'primary',
    color2: 'secondary',
    color3: hot('needle'),
    glow: soft ? 0.72 : 0,
    alpha: flat ? (u) => (u < 0.96 ? 1 : 0) : keys([0, 0], [0.05, 1], [0.82, 0.96], [0.96, 0]),
    p: {
      length: 0.78,
      baseW: 0.048 * Math.sqrt(chunk),
      tipW: Math.max(0.014, pix ? 0.04 / needleQuad : 0.015),
      hub: 0.105 * Math.sqrt(chunk),
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 4. Peak (inward-pointing drag marker pushed up to the overshoot apex and held on the outer scale) ----
  const peakRad = R * 1.07;
  const peakMarkerSize = (0.17 + 0.08 * R) * Math.sqrt(chunk);
  fx.shape(meterPeak, {
    name: 'peak',
    at: KICK_AT,
    dur: scaleDur - KICK_AT,
    pos: (u) => {
      const tNow = KICK_AT + u * (scaleDur - KICK_AT);
      const sc = dialScaleAt(tNow);
      const d = tNow < PEAK_AT ? deflection(tNow, target, damping, overGain, calm) : peakDef;
      return dialPoint(cwAngle(d), peakRad * sc);
    },
    rot: (u) => {
      const tNow = KICK_AT + u * (scaleDur - KICK_AT);
      const d = tNow < PEAK_AT ? deflection(tNow, target, damping, overGain, calm) : peakDef;
      return -cwAngle(d);
    },
    size: (u) => {
      const tNow = KICK_AT + u * (scaleDur - KICK_AT);
      const pop = Math.exp(-(((tNow - PEAK_AT) / 0.07) ** 2)) * 0.35;
      return peakMarkerSize * (1 + pop) * dialScaleAt(tNow);
    },
    color: 'accent',
    color2: 'secondary',
    color3: hot('peak'),
    glow: soft ? 0.88 : 0.1,
    alpha: flat ? (u) => (dialScaleAt(KICK_AT + u * (scaleDur - KICK_AT)) > 0 ? 1 : 0) : keys([0, 0], [0.06, 0.95], [0.8, 0.92], [0.96, 0]),
    p: {
      size: 0.56,
      bloom: soft ? 0.92 : 0,
    },
  });

  // ---- 5. Sparks (probe-contact kick sparks at pivot & overshoot rebound glints at the peak apex) ----
  if (fx.p.sparks > 0) {
    const spCount = fx.p.sparks * fx.intensity;
    const spSizeOver = flat ? keys([0, 0.4], [0.2, 1], [0.72, 0.5], [0.73, 0]) : fall(0.28);
    const spAlphaOver = flat ? fade(0, 0) : fade(0.05, 0.38);

    // Contact-kick sparks flicking off the jewelled coil pivot with real falling gravity.
    fx.sprites({
      name: 'sparks',
      at: KICK_AT,
      emit: 0.06,
      sprite: 'spark',
      count: Math.max(2, Math.round(spCount * 0.45)),
      life: [0.26, 0.44],
      from: { shape: 'ring', r: 0.14 * R, at: [0, pivotY] },
      dir: Math.PI / 2,
      spread: 1.8,
      speed: [1.1 * R, 2.2 * R],
      gravity: 3.4,
      drag: 2.2,
      size: pix ? [0.045, 0.07] : [0.048, 0.082],
      aspect: pix ? 1 : [1.8, 3.2],
      sizeOver: spSizeOver,
      alphaOver: spAlphaOver,
      color: [hot('sparks'), 'primary', 'secondary'],
      glow: 0.9,
    });

    // Overshoot rebound glints popping off the peak-hold marker at the exact apex, drifting gently upward.
    const peakPos = dialPoint(peakCw, R * 0.98);
    const peakOutDir = Math.atan2(peakPos[1] - pivotY, peakPos[0]);
    fx.sprites({
      name: 'sparks',
      at: PEAK_AT,
      emit: 0.06,
      sprite: 'mote',
      count: Math.max(2, Math.round(spCount * 0.55)),
      life: [0.3, 0.52],
      from: { shape: 'disc', r: 0.12 * R, at: peakPos },
      dir: peakOutDir,
      spread: 1.35,
      speed: [0.75 * R * (0.7 + 0.3 * overGain), 1.6 * R * (0.7 + 0.3 * overGain)],
      gravity: -1.2,
      drag: 1.9,
      size: pix ? [0.048, 0.075] : [0.06, 0.105],
      sizeOver: flat ? keys([0, 0.45], [0.18, 1], [0.74, 0.5], [0.75, 0]) : keys([0, 0.3], [0.18, 1], [0.75, 0.7], [1, 0]),
      alphaOver: spAlphaOver,
      color: onDark ? [hot('sparks'), 'accent', 'secondary'] : ['accent', 'secondary'],
      glow: 0.95,
    });
  }

  // ---- Signals, feel & sound ----
  fx.signal('peak', PEAK_AT);
  fx.signal('settled', 0.96);
  fx.feel({ at: KICK_AT, shake: Math.min(0.18, 0.07 * k), zoom: 0.015 });
  fx.feel({ at: PEAK_AT, shake: Math.min(0.24, 0.08 * overGain * k) });
  fx.sound('zap', { at: 0, pitch: 1.45, volume: 0.38 });
  fx.sound('sweep', { at: KICK_AT, pitch: 0.92 + 0.35 * target, volume: 0.65 });
  fx.sound('pop', { at: PEAK_AT, pitch: 1.35, volume: 0.48 });
}

export default defineEffect({
  id: 'tech.multimeter-needle-sweep',
  title: 'Analogue Meter Needle Sweep',
  category: 'tech',
  kind: 'hud',
  objects: ['scale', 'needle'],
  use: 'An analogue multimeter needle kicks hard across a backlit scale, overshoots the reading and settles through hairspring bounces: place it where a gauge, power surge or calibration readout triggers.',
  find: {
    en: ['multimeter', 'meter', 'needle', 'gauge', 'dial', 'overshoot', 'hairspring', 'analogue', 'voltmeter', 'tachometer', 'vu meter'],
    zh: ['万用表', '指针摆动', '模拟仪表', '仪表盘', '过冲', '游丝回弹', '电压表'],
  },
  events: ['ui.confirm', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  center: [0, 0.04],
  extentMax: 4.8,
  elemental: true,
  source: 'multimeter-needle-sweep/hairspring-overshoot-bounce',
  params: {
    dialRadius: {
      default: 1.45,
      min: 0.85,
      max: 2.25,
      about: 'Radius of the analogue meter scale arc and needle length, in units.',
    },
    swingDepth: {
      default: 0.68,
      min: 0.25,
      max: 0.9,
      about: 'Target reading along the scale arc as a fraction from left zero (0) to right full scale (1).',
    },
    dampingRatio: {
      default: 0.26,
      min: 0.12,
      max: 0.72,
      about: 'Hairspring damping: 0.12 rings back and forth several times, 0.72 settles nearly dead-beat.',
    },
    overshootGain: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'How far past the target reading the needle overshoots on its first swing before rebounding.',
    },
    arcSpan: {
      default: 1.9,
      min: 1.2,
      max: 2.5,
      about: 'Angular width of the graduated scale arc in radians; 1.9 is a classic wide bench gauge.',
    },
    ticks: {
      default: 11,
      min: 5,
      max: 17,
      about: 'Number of graduated tick divisions around the scale arc; rounded to a whole number.',
    },
    trailWidth: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'Thickness of the luminous phosphor sweep ribbon trailing behind the swinging needle tip.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Coil-kick sparks at launch and rebound glints at the overshoot peak marker; 0 for none.',
    },
  },
  variants: {
    overload: {
      about: 'An over-current redline surge: slams deep into the right scale with huge overshoot, ringing bounce and hot crimson-amber light.',
      colors: ['#ff4d38', '#7a1919', '#ffcf40'],
      params: { swingDepth: 0.88, overshootGain: 1.75, dampingRatio: 0.14, trailWidth: 1.6, sparks: 24 },
    },
    deadBeat: {
      about: 'A heavily damped precision bench reading: cool emerald-cyan dial that kicks crisply to mid-scale and locks with almost no bounce.',
      colors: ['#34e0a1', '#1a5e5c', '#c2ff70'],
      speed: 1.15,
      params: { swingDepth: 0.56, dampingRatio: 0.7, overshootGain: 0.3, trailWidth: 0.65, sparks: 4 },
    },
    amberBench: {
      about: 'A vintage backlit warm-amber workshop multimeter with a wide arc, fine tick divisions and springy settle.',
      colors: ['#ffb340', '#8c4a16', '#fff099'],
      speed: 0.85,
      params: { dialRadius: 1.75, arcSpan: 2.3, ticks: 15, dampingRatio: 0.2, overshootGain: 1.35 },
    },
    compact: {
      about: 'A small panel-mount VU gauge in bold cobalt and signal-orange: tighter arc, fewer ticks, crisp trail, no peak marker and no contact sparks.',
      colors: ['#2b68ff', '#162b6b', '#ff5b2e'],
      params: { dialRadius: 1.18, arcSpan: 1.5, ticks: 7, trailWidth: 1.15, sparks: 0 },
      parts: { peak: { off: true } },
    },
    twitchyProbe: {
      about: 'A dirty probe contact: a slow twitching needle rings and jitters across the scale while dense ice-blue sparks crackle off the contact point.',
      colors: ['#7fd8ff', '#1a3d5c', '#fff3b0'],
      speed: 0.72,
      intensity: 1.2,
      density: 1.4,
      particleSize: 1.35,
      glow: 1.2,
      params: { swingDepth: 0.58, dampingRatio: 0.12, overshootGain: 1.8, trailWidth: 0.6, sparks: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
