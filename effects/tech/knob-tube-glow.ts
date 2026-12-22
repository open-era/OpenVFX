import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { floorPool, knobScale, tubeFilament, tubeHalo } from '../../shapes/knob-tube-glow.ts';

type Control = 'twist' | 'dimLevel' | 'tubeSize' | 'knobSize' | 'glowReach' | 'flicker' | 'ticks' | 'motes';

// Two seconds: six steps at 1/3 s, so toon (15 fps) and pixel (12 fps) loop cleanly.
const PERIOD = 2;
const RELEASE = 0.6;
// The dial scale spans 240 degrees centred on the pointer at rest: -120 deg .. +120 deg measured clockwise from up.
const HALF_SPAN = 2.0943951;
const SCALE_SPAN = 4.1887902;
// Knob and tube rest side by side on the same floor plane.
const TUBE_X = 0.72;
const KNOB_X = -1.02;
const KNOB_R = 0.50;

const CLOSE_SOLID = { alpha: keys([0, 1], [0.42, 1], [0.88, 0], [1, 0]) };
const CLOSE_SHAPE = { alpha: keys([0, 1], [0.45, 1], [0.86, 0], [1, 0]) };

/** Closed round outline of `n` points for an extruded solid. */
function circleOutline(r: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** A rotary knob outline: a round body with a pointer tab pointing up (+up at rest). */
function knobOutline(r: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  const start = (106 * Math.PI) / 180;
  const sweep = (328 * Math.PI) / 180;
  for (let i = 0; i <= n; i += 1) {
    const a = start + (sweep * i) / n;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  // Pointer tab shoulders and tip, then the outline closes back to the first arc point.
  pts.push([0.22 * r, 1.30 * r]);
  pts.push([-0.22 * r, 1.30 * r]);
  return pts;
}

function make(fx: Fx<Control>, calm: boolean): void {
  const twist = fx.p.twist;
  const dimLevel = fx.p.dimLevel;
  const tubeSize = fx.p.tubeSize;
  const knobSize = fx.p.knobSize;
  const glowReach = fx.p.glowReach;
  const flicker = fx.p.flicker;
  const tickCount = Math.max(2, Math.round(fx.p.ticks));
  const moteRate = fx.p.motes;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const onDark = fx.look.backdrop !== 'light';
  const phase = fx.rand.next() * TAU;

  // The knob clicks up through three detents, holds at full, then returns to low before the loop wraps.
  const stepUp = (u: number, t0: number, t1: number): number =>
    u <= t0 ? 0 : u >= t1 ? 1 : ease.outCubic((u - t0) / (t1 - t0));
  const frac = (u: number): number => {
    if (u < 0.12) return 0;
    if (u < 0.26) return stepUp(u, 0.12, 0.26) / 3;
    if (u < 0.32) return 1 / 3;
    if (u < 0.46) return (1 + stepUp(u, 0.32, 0.46)) / 3;
    if (u < 0.52) return 2 / 3;
    if (u < 0.66) return (2 + stepUp(u, 0.52, 0.66)) / 3;
    if (u < 0.80) return 1;
    return 1 - ease.smooth(clamp01((u - 0.80) / 0.18));
  };
  // Heat shimmer: two whole-number harmonics per period, so the flicker never jumps at the loop seam.
  const wave = (u: number): number => 0.6 * Math.sin(u * TAU * 11 + phase) + 0.4 * Math.sin(u * TAU * 17 + phase * 1.7);
  const level = (u: number): number => {
    const lv = dimLevel + (1 - dimLevel) * frac(u);
    const jitter = flicker * 0.34 * lv * (calm ? 0.3 : 1) * wave(u);
    return clamp01(lv + jitter);
  };
  // Knob pointer roll; the lit scale arc ends exactly under the pointer.
  const tilt = (u: number): number => -HALF_SPAN + twist * frac(u);
  const arc = (u: number): number => Math.min(1, (frac(u) * twist) / SCALE_SPAN);

  // ---- 0. Halo behind the tube: soft glow in soft styles, crisp ray burst in flat styles.
  const haloSize = 1.05 * tubeSize * glowReach;
  fx.shape(tubeHalo, {
    name: 'halo', pos: [TUBE_X, 0.95 * tubeSize, 0], facing: 'camera',
    size: (u) => haloSize * (0.78 + 0.22 * level(u)),
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.85 : 0.2,
    p: { level },
    close: CLOSE_SHAPE,
  });

  // ---- 1. Pool of warm light on the floor around the tube base (contact mark).
  fx.shape(floorPool, {
    name: 'floorGlow', space: 'ground', pos: [TUBE_X, 0, 0],
    size: 1.22 * tubeSize * glowReach,
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.55 : 0.15,
    p: { level },
    close: CLOSE_SHAPE,
  });

  // ---- 2. The vacuum tube: solid glass envelope and pin base standing on the floor.
  const glassGeo = {
    kind: 'lathe' as const, segments: 16,
    profile: [[0.26, 0.28], [0.34, 0.38], [0.38, 0.60], [0.39, 0.98], [0.375, 1.34], [0.335, 1.64], [0.26, 1.86], [0.15, 1.99], [0, 2.06]] as const,
  };
  const baseGeo = {
    kind: 'lathe' as const, segments: 16,
    profile: [[0.43, 0], [0.43, 0.06], [0.37, 0.12], [0.34, 0.26], [0.30, 0.30]] as const,
  };
  fx.mesh({
    name: 'tube', geometry: baseGeo, pos: [TUBE_X, 0, 0], size: tubeSize,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.1,
    fallback: 'none', close: CLOSE_SOLID,
  });
  fx.mesh({
    name: 'tube', geometry: glassGeo, pos: [TUBE_X, 0, 0], size: tubeSize,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.2,
    fallback: 'none', close: CLOSE_SOLID,
  });

  // ---- 3. Glowing filament and anode plate inside the glass, brightening with the knob.
  fx.shape(tubeFilament, {
    name: 'filament', pos: [TUBE_X, 0.93 * tubeSize, 0], facing: 'camera',
    size: 1.0 * tubeSize,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.95 : 0.15,
    p: { level },
    close: CLOSE_SHAPE,
  });

  // ---- 4. The rotary knob: a solid extruded pointered wheel in a small floor socket, rolling as it is turned.
  const R = KNOB_R * knobSize;
  const knobGeo = { kind: 'extrude' as const, outline: knobOutline(KNOB_R, 24), depth: 0.28, bevel: 0.04 };
  const capGeo = { kind: 'extrude' as const, outline: circleOutline(0.26, 22), depth: 0.36, bevel: 0.025 };
  const socketGeo = { kind: 'lathe' as const, segments: 14, profile: [[0.43, 0], [0.44, 0.04], [0.38, 0.10], [0.30, 0.14], [0, 0.15]] as const };
  fx.mesh({
    name: 'knob', geometry: socketGeo, pos: [KNOB_X, 0, 0], size: knobSize,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.08,
    fallback: 'none', close: CLOSE_SOLID,
  });
  fx.mesh({
    name: 'knob', geometry: knobGeo, pos: [KNOB_X, 0, R], size: knobSize, tilt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.14,
    fallback: 'none', close: CLOSE_SOLID,
  });
  fx.mesh({
    name: 'knob', geometry: capGeo, pos: [KNOB_X, 0, R], size: knobSize, tilt,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.18,
    fallback: 'none', close: CLOSE_SOLID,
  });

  // ---- 5. Graduated dial scale on the knob's face, its lit arc following the knob pointer.
  const dialR = 1.30 * R;
  fx.shape(knobScale, {
    name: 'knob', pos: [KNOB_X, 0.90 * R, 0.20 * knobSize], facing: 'upright',
    size: dialR,
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: soft ? 0.6 : 0.2,
    p: { ticks: tickCount, arc },
    close: CLOSE_SHAPE,
  });

  // ---- 6. Warm motes and tiny sparks lifting off the hot tube, with real spatial depth.
  if (moteRate > 0) {
    const moteColors: readonly Role[] = onDark ? ['core', 'accent', 'primary'] : ['accent', 'secondary', 'primary'];
    fx.sprites({
      name: 'motes', sprite: 'mote', rate: moteRate * fx.intensity, life: [0.5, 1.0],
      from: { shape: 'box', w: 0.66 * tubeSize, h: 0.95 * tubeSize, at: [TUBE_X, 0.95 * tubeSize] },
      dir: Math.PI / 2, spread: 0.8, speed: [0.22, 0.72], gravity: -0.85, drag: 1.5,
      wobble: { amp: calm ? 0.05 : 0.15, freq: calm ? 1 : 2 },
      size: [0.055, 0.10], sizeOver: keys([0, 0.25], [0.18, 1], [0.82, 0.72], [1, 0]),
      alphaOver: fade(0.12, 0.42),
      color: moteColors, glow: soft ? 0.92 : 0.12,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.6 * tubeSize,
    });
    fx.sprites({
      name: 'motes', sprite: 'spark', rate: moteRate * 0.32 * fx.intensity, life: [0.25, 0.5],
      from: { shape: 'box', w: 0.5 * tubeSize, h: 0.85 * tubeSize, at: [TUBE_X, 0.95 * tubeSize] },
      dir: Math.PI / 2, spread: 1.25, speed: [0.4, 1.15], gravity: -0.5, drag: 1.8,
      size: [0.05, 0.08], aspect: [1.5, 2.6], sizeOver: keys([0, 0.3], [0.2, 1], [1, 0]),
      alphaOver: fade(0.08, 0.35),
      color: moteColors, glow: soft ? 1 : 0.14,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.6 * tubeSize,
    });
  }

  // ---- 7. Warm light thrown from the lit tube.
  fx.light({
    name: 'halo', color: 'primary',
    intensity: (u) => 0.25 + 0.75 * level(u),
    radius: 1.7 * tubeSize * glowReach,
    pos: [TUBE_X, 0.95 * tubeSize, 0.05],
  });

  // ---- Detent clicks as the knob passes each step, and the low hum of the tube.
  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.85 });
  fx.sound('click', { at: 0.52, volume: 0.42, pitch: 1.25 });
  fx.sound('click', { at: 0.92, volume: 0.46, pitch: 1.35 });
  fx.sound('click', { at: 1.32, volume: 0.5, pitch: 1.5 });
  fx.sound('tick', { at: 1.83, volume: 0.3, pitch: 0.8 });
}

export default defineEffect({
  id: 'tech.knob-tube-glow',
  title: 'Knob Tube Glow',
  category: 'tech',
  kind: 'glow',
  objects: ['tube', 'knob'],
  use: 'Place on a workbench beside a valve amplifier: the rotary knob clicks up through its detents and the tube filament brightens with it before the knob returns to low.',
  find: {
    en: ['knob adjusts vacuum tube glow', 'knob turns up tube glow', 'rotary knob filament dimmer', 'valve tube brightness dial', 'tube amp volume knob glow'],
    zh: ['旋钮调节电子管辉光', '转动旋钮调亮电子管', '电子管亮度旋钮', '胆机旋钮调光'],
  },
  events: ['charge.gather', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.06,
  extent: 1.95,
  center: [0.08, 0.7],
  extentMax: 2.6,
  elemental: true,
  params: {
    twist: {
      default: 3.0, min: 0.8, max: 3.8,
      about: 'How far the knob turns up from its low setting, in radians.',
    },
    dimLevel: {
      default: 0.12, min: 0.04, max: 0.45,
      about: 'Glow level of the tube at the knob low setting.',
    },
    tubeSize: {
      default: 1.0, min: 0.7, max: 1.15,
      about: 'Height and width scale of the vacuum tube.',
    },
    knobSize: {
      default: 1.0, min: 0.7, max: 1.15,
      about: 'Radius scale of the rotary knob and its dial scale.',
    },
    glowReach: {
      default: 1.0, min: 0.6, max: 1.25,
      about: 'Reach of the halo and floor light pool.',
    },
    flicker: {
      default: 0.2, min: 0, max: 0.6,
      about: 'How much the hot filament and halo shimmer; 0 for a steady burn.',
    },
    ticks: {
      default: 8, min: 4, max: 12,
      about: 'Number of detent ticks around the knob dial.',
    },
    motes: {
      default: 10, min: 0, max: 20,
      about: 'Warm motes rising off the tube per second; 0 for none.',
    },
  },
  variants: {
    amberBench: {
      about: 'A warm amber valve amp on a wooden bench with a wide slow dial and gentle flicker.',
      colors: ['#ffb347', '#8a3d12', '#ffe9a8'],
      params: { twist: 3.6, ticks: 10, flicker: 0.3, glowReach: 1.05, motes: 16 },
    },
    coldBench: {
      about: 'A cool blue laboratory tube with a bright dim floor and few motes.',
      colors: ['#5ec8ff', '#1a3d8f', '#d6f4ff'],
      params: { dimLevel: 0.3, glowReach: 1.2, motes: 0, flicker: 0.05, ticks: 12 },
    },
    overdrive: {
      about: 'A red-hot overdriven tube that surges faster, bigger and shakier with dense sparks.',
      colors: ['#ff5a2e', '#7a1a12', '#ffd166'],
      speed: 1.25,
      params: { twist: 3.8, dimLevel: 0.2, tubeSize: 1.15, glowReach: 1.2, flicker: 0.55, motes: 20, ticks: 6 },
    },
    pocketAmp: {
      about: 'A compact quiet pocket amp with a small knob and a tight, calm glow.',
      colors: ['#c58bff', '#4a2a8f', '#fff0c8'],
      speed: 0.8,
      params: { tubeSize: 0.75, knobSize: 0.72, glowReach: 0.75, motes: 0, flicker: 0, ticks: 4, twist: 2.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
