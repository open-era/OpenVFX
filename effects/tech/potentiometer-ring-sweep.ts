import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { brassWiper, carbonTrack, wiperTrail } from '../../shapes/tech-potentiometer-ring-sweep.ts';

type Params =
  | 'arcSpan'
  | 'dragSpeed'
  | 'glowTint'
  | 'radius'
  | 'trackWidth'
  | 'trailLength'
  | 'ticks'
  | 'crackle';

// Two seconds: exact whole number of frames in stepped themes (30 at 15 fps, 24 at 12 fps) and divisible by 1 s
// spark lives, so the sustained potentiometer sweep repeats seamlessly.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;
const TRACK_R = 0.68;

/**
 * Smooth wiper position along the horseshoe arc (-1 left stop .. +1 right stop) and its instantaneous direction.
 * Uses integer cycle counts per 2 s period so the loop never jumps, while continuous `speed` sharpens the sweep.
 */
function wiperMotion(speed: number, calm: boolean): { pos: (u: number) => number; dir: (u: number) => number } {
  const cycles = calm ? 1 : Math.max(1, Math.round(speed));
  const snap = 0.35 + 0.55 * clamp01((speed - 0.5) / 2);
  const pos = (u: number): number => {
    const ph = u * TAU * cycles;
    const s = -Math.cos(ph);
    // Subtle cubic shaping makes faster drag speeds linger crisply at the stops and whip through the middle.
    return clamp01((s + 1) * 0.5) * 2 - 1 + (snap * 0.18 * (s - s * s * s));
  };
  const dir = (u: number): number => (Math.sin(u * TAU * cycles) >= 0 ? 1 : -1);
  return { pos, dir };
}

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const span = fx.p.arcSpan;
  const spd = fx.p.dragSpeed;
  const tint = fx.p.glowTint;
  const R = fx.p.radius;
  const trackW = fx.p.trackWidth;
  const tail = fx.p.trailLength;
  const ticks = Math.round(fx.p.ticks);
  const crackle = fx.p.crackle;

  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const quad = R / 0.82;
  const trackWorldR = quad * TRACK_R;
  const halfArc = span * Math.PI;
  const motion = wiperMotion(spd, calm);

  const openGrow = (u: number): number => 0.24 + 0.76 * ease.outBack(u);
  const openAlpha = flat ? 1 : fade(0.14, 0);
  const closeRaw = (e: number): number => (e < 0.12 ? 1 + 0.06 * ease.out(e / 0.12) : 1.06 * (1 - ease.inCubic(Math.min(1, (e - 0.12) / 0.4))));
  const closeDial = flat
    ? { size: (e: number) => (closeRaw(e) < 0.26 ? 0 : closeRaw(e)) }
    : { size: closeRaw };
  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

  const trackWidthUv = 0.115 * trackW * Math.sqrt(chunk);
  const trailWidthUv = (flat ? 0.072 : 0.058) * trackW * Math.sqrt(chunk);

  // ---- 1. Curved horseshoe resistive carbon track & graduated outer scale ticks ----
  const trackParams = { radius: TRACK_R, width: trackWidthUv, span, ticks };
  fx.shape(carbonTrack, {
    name: 'track', loop: false, dur: OPEN, size: (u) => quad * openGrow(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1, alpha: openAlpha,
    p: trackParams,
  });
  fx.shape(carbonTrack, {
    name: 'track', at: OPEN, size: quad,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1,
    p: trackParams, close: closeDial,
  });

  // ---- 2. Thin warm line of light trailing behind the wiper contact along the carbon track ----
  const trailBase = { radius: TRACK_R, width: trailWidthUv, span, tail, glow: tint };
  fx.shape(wiperTrail, {
    name: 'trail', loop: false, dur: OPEN, size: (u) => quad * openGrow(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.95 : 0.18, alpha: openAlpha,
    p: { ...trailBase, pos: -1, dir: 1, tail: ramp(0.05, tail * 0.35, ease.out) },
  });
  fx.shape(wiperTrail, {
    name: 'trail', at: OPEN, size: quad,
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.95 : 0.18,
    p: { ...trailBase, pos: motion.pos, dir: motion.dir },
    close: {
      size: closeDial.size,
      p: { glow: keys([0, 1], [0.16, 1.8], [0.55, 0]), width: keys([0, 1], [0.16, 1.35], [0.55, 0]) },
    },
  });

  // ---- 3. Luminous contact sweep arc ribbon riding smoothly behind the wiper shoe ----
  const ribW = (0.048 + 0.024 * tint) * Math.sqrt(trackW) * Math.sqrt(chunk);
  const arcTailSpan = tail * halfArc * 1.45;
  fx.ribbon({
    name: 'arc', at: OPEN,
    path: (s, u) => {
      const curA = motion.pos(u) * halfArc;
      const dSign = motion.dir(u);
      // s = 0 at fading tail behind wiper, s = 1 right at the contact shoe.
      const ang = Math.max(-halfArc, Math.min(halfArc, curA - dSign * (1 - s) * arcTailSpan));
      return [Math.sin(ang) * trackWorldR, Math.cos(ang) * trackWorldR];
    },
    width: ribW,
    taper: (s) => Math.pow(s, 1.15) * Math.sin(s * Math.PI * 0.95),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : Math.min(0.95, 0.55 + 0.25 * tint),
    glow: soft ? 0.95 : 0.15,
    segments: 20,
    close: { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.38, 0]) },
  });

  // ---- 4. Central rotary knob cap & sweeping brass wiper spring arm ----
  const wiperBase = { radius: TRACK_R, hub: 0.29, span, glow: tint };
  fx.shape(brassWiper, {
    name: 'wiper', loop: false, dur: OPEN, size: (u) => quad * openGrow(u),
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.48 : 0.06, alpha: openAlpha,
    p: { ...wiperBase, pos: -1 },
  });
  fx.shape(brassWiper, {
    name: 'wiper', at: OPEN, size: quad,
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.48 : 0.06,
    p: { ...wiperBase, pos: motion.pos },
    close: closeDial,
  });

  // ---- 5. Fine contact crackle sparks & carbon dust flecks thrown off the track under real gravity ----
  if (crackle > 0) {
    // Sustained contact sparks spitting gently off the track ring and falling under gravity.
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: crackle * 0.65 * n, life: [0.32, 0.5],
      from: { shape: 'ring', r: trackWorldR },
      speed: [0.45 * R, 1.15 * R], gravity: 2.6, drag: 2.8,
      size: [0.05 * Math.sqrt(R), 0.085 * Math.sqrt(R)], aspect: [2.0, 3.4],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.75, 0.7], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: ['core', 'accent', 'primary'], glow: 1, close: shrinkOut,
    });
    // Fine carbon scuff specks lifting off the track and drifting down under gravity.
    fx.sprites({
      name: 'sparks', sprite: 'mote', rate: crackle * 0.35 * n, life: [0.45, 1],
      from: { shape: 'ring', r: trackWorldR * 0.96 },
      speed: [0.2 * R, 0.55 * R], gravity: 1.8, drag: 2.2,
      wobble: { amp: calm ? 0.02 : 0.08, freq: 2.2 },
      size: [0.048 * Math.sqrt(R), 0.082 * Math.sqrt(R)],
      sizeOver: pix ? keys([0, 0.4], [0.22, 1], [0.75, 0.7], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.12, 0.4),
      color: ['secondary', 'primary'], glow: 0.3, close: shrinkOut,
    });
    // Crisp release crackle when the knob is let go on stop().
    fx.sprites({
      name: 'sparks', when: 'stop', at: 0.02, sprite: 'spark', count: Math.max(4, crackle * 0.9) * k, emit: 0.05,
      life: [0.16, 0.28], from: { shape: 'ring', r: trackWorldR },
      speed: [0.9 * R, 2.0 * R], gravity: 3.4, drag: 3.0,
      size: [0.055 * Math.sqrt(R), 0.095 * Math.sqrt(R)], aspect: [2.2, 3.6],
      sizeOver: fall(0.35), alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'trail', when: 'stop', at: 0.02, dur: 0.24, size: R * 0.9,
      color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0.25], [0.28, 0.55 * Math.min(1.3, tint)], [1, 0]), p: { power: 1.6 },
    });
  }

  // ---- 6. Warm dial indicator light ----
  fx.light({
    name: 'light', loop: false, dur: OPEN, color: 'accent',
    intensity: ramp(0.15, 0.65 * tint, ease.out), radius: R * 2.2,
  });
  fx.light({
    name: 'light', at: OPEN, color: 'accent',
    intensity: (u) => (0.55 + 0.3 * Math.abs(motion.pos(u))) * tint, radius: R * 2.4,
    close: { alpha: keys([0, 1], [0.16, 1.4], [0.55, 0]) },
  });

  // ---- Tactile mechanical dial sounds & subtle click feel ----
  fx.sound('charge', { pitch: 1.15, volume: 0.35 });
  fx.sound('portal', { loop: true, pitch: 1.25, volume: 0.22 });
  fx.sound('pop', { when: 'stop', pitch: 1.45, volume: 0.5 });
  if (!calm) {
    fx.feel({ when: 'stop', shake: 0.04, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'tech.potentiometer-ring-sweep',
  title: 'Potentiometer Ring Sweep',
  category: 'tech',
  kind: 'trail',
  objects: ['track', 'wiper'],
  source: 'potentiometer-ring-sweep/potentiometer-wiper-arc-drag',
  use: 'A rotary brass wiper sweeps across a curved carbon track with graduated ticks, leaving a warm fading line of light behind its contact until stopped.',
  find: {
    en: ['potentiometer', 'rotary dial', 'knob sweep', 'wiper arc', 'carbon track', 'volume dial', 'analog gauge', 'ring sweep'],
    zh: ['电位器', '旋钮扫光', '碳膜轨道', '模拟表盘', '刻度环'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.2,
  extentMax: 3.6,
  elemental: true,
  params: {
    arcSpan: { default: 0.78, min: 0.35, max: 0.92, about: 'Share of a full circle spanned by the curved carbon track (0.78 is a classic 280-degree dial).' },
    dragSpeed: { default: 1, min: 0.5, max: 2.5, about: 'How briskly the brass wiper sweeps across the track; higher turns faster with tighter snap.' },
    glowTint: { default: 1, min: 0.2, max: 2, about: 'Warmth and brilliance of the contact light line left behind the wiper across the track.' },
    radius: { default: 1.35, min: 0.8, max: 2.2, about: 'Radius of the rotary potentiometer dial and outer scale ring in effect units.' },
    trackWidth: { default: 1, min: 0.5, max: 2, about: 'Width of the curved resistive carbon track and the glowing contact trace.' },
    trailLength: { default: 0.55, min: 0.2, max: 0.95, about: 'How much of the recent wiper path stays glowing behind the moving contact.' },
    ticks: { default: 11, min: 5, max: 17, about: 'Graduated scale tick marks around the outside of the carbon track; rounded to a whole number.' },
    crackle: { default: 12, min: 0, max: 30, about: 'Tiny contact crackle sparks and carbon flecks lifted per second as the wiper rides; 0 for none.' },
  },
  variants: {
    vintageBrass: {
      about: 'A warm benchtop brass potentiometer with amber contact light, wide track and gentle crackle.',
      colors: ['#e6ad45', '#5c3c18', '#ffe999'],
      params: { glowTint: 1.5, trackWidth: 1.3, trailLength: 0.75 },
    },
    consoleLed: {
      about: 'A crisp studio mixer dial with emerald-cyan illuminated ring, seventeen fine ticks and no crackle.',
      colors: ['#2ee8a5', '#154d59', '#9effe0'],
      params: { ticks: 17, trailLength: 0.85, crackle: 0, trackWidth: 0.85 },
      parts: { sparks: { off: true } },
    },
    overdrive: {
      about: 'A redlined amp knob swept fast across a wide span, throwing hot orange sparks off the worn track.',
      colors: ['#ff4b2b', '#66140c', '#ffd24c'],
      params: { dragSpeed: 2.2, glowTint: 1.9, crackle: 28, arcSpan: 0.9 },
      speed: 1.25,
    },
    trimPot: {
      about: 'A compact circuit-board trimmer pot with a narrow half-circle arc, five ticks and subtle light.',
      params: { radius: 0.85, arcSpan: 0.45, ticks: 5, trackWidth: 0.7, crackle: 6 },
      volume: 0.6,
    },
    wideGauge: {
      about: 'A large illuminated instrument dial with a broad track, slow sweeping arm and long afterglow.',
      params: { radius: 2.0, trackWidth: 1.6, dragSpeed: 0.65, trailLength: 0.92, glowTint: 1.6 },
    },
    heatGaugeNeedle: {
      about: 'A glowing red-orange needle sweeps across a semicircular heat gauge with a short amber trace at its tip.',
      colors: ['#ff8126', '#c41e10', '#ffb02e'],
      glow: 1.35,
      speed: 0.7,
      params: { radius: 1.65, arcSpan: 0.5, trackWidth: 0.65, ticks: 13, dragSpeed: 0.6, glowTint: 1.15, trailLength: 0.22, crackle: 0 },
      parts: { sparks: { off: true }, arc: { off: true } },
    },
    gaugeArc: {
      about: 'A glowing cyan gauge arc sweeping up a graduated scale with no central knob or sparks.',
      colors: ['#00a6ff', '#134278', '#5ce8ff'],
      glow: 1.15,
      params: { radius: 1.6, arcSpan: 0.66, trackWidth: 1.45, trailLength: 0.9, glowTint: 1.65, ticks: 13, dragSpeed: 1.2, crackle: 0 },
      parts: { wiper: { off: true }, sparks: { off: true } },
    },
    laggingNeedle: {
      about: 'A glowing cyan gauge sweep leads a warm orange needle that lags behind the rotation and catches up at each stop.',
      colors: ['#27b8ff', '#0d3450', '#d9f4ff'],
      glow: 1.15,
      params: { radius: 1.5, arcSpan: 0.62, trackWidth: 0.9, trailLength: 0.8, ticks: 15, dragSpeed: 1, glowTint: 1.1, crackle: 0 },
      parts: { wiper: { delay: 0.2, colors: ['#ffb347', '#6e4314', '#fff3cd'] }, sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
