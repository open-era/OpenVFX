import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { focusBarrel, focusGear, focusPointer } from '../../shapes/tech-rack-focus-blur-shift.ts';

type Params =
  | 'markSpacing'
  | 'wheelSpeed'
  | 'barrelSize'
  | 'gearSize'
  | 'gearTeeth'
  | 'blurDepth'
  | 'bokehAmount'
  | 'glintAmount';

const UP = Math.PI / 2;
// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) for a stutter-free seamless loop.
const PERIOD = 2;
// Opening lock-on duration; standing looping layers take over seamlessly at OPEN.
const OPEN = 0.35;
// Release duration after stop(): focus snaps sharp and the rig retracts cleanly with zero ghosts.
const RELEASE = 0.55;
const ROOM = 1.25;

/** Clean release size curve: crisp focus-lock swell, then swift collapse to 0 before the release ends. */
function rigCloseSize(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.06 * ease.out(e / 0.12);
    if (e >= 0.58) return 0;
    const s = 1.06 * (1 - ease.in((e - 0.12) / 0.46));
    return flat && s < 0.28 ? 0 : s;
  };
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const marks = Math.round(fx.p.markSpacing);
  const turns = calm ? 0 : Math.round(fx.p.wheelSpeed);
  const barrelR = fx.p.barrelSize;
  const gearR = fx.p.gearSize;
  const teeth = Math.round(fx.p.gearTeeth);
  const blurDepth = fx.p.blurDepth;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const softBoost = soft ? 1.4 : 1;

  const phase = fx.rand.next();
  const barrelQuad = barrelR / 0.84;
  const gearQuad = gearR / 0.72;

  // Place the meshed follow-focus gear snugly against the lower-right rim of the lens barrel (-34 deg).
  const meshAngle = -0.6;
  const meshDist = barrelR + gearR * 0.78;
  const gearPos: [number, number] = [Math.cos(meshAngle) * meshDist, Math.sin(meshAngle) * meshDist];
  // Counter-rotating whole turns per period for the smaller drive gear.
  const gearTurns = calm ? 0 : -turns * 2;
  // Stamped index pointer sits cleanly at 12 o'clock on top of the lens barrel.
  const pointerPos: [number, number] = [0, barrelR * 1.05];
  const pointerQuad = Math.max(0.26, barrelR * 0.34);

  const closeSize = rigCloseSize(flat);
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };

  // Smooth intro hand-off: intro rotates into phase at OPEN with matching angular velocity.
  const introBarrelOffset = (u: number): number => turns * (u - 1) * (OPEN / PERIOD) - (calm ? 0 : 0.14 * (1 - u) ** 2);
  const introGearOffset = (u: number): number => gearTurns * (u - 1) * (OPEN / PERIOD) + (calm ? 0 : 0.28 * (1 - u) ** 2);

  // ---- Opening (0 .. OPEN): lens barrel, meshed gear and index pointer grow open together as one coupled rig.
  const introScale = (u: number): number => 0.35 + 0.65 * ease.outCubic(u);
  fx.shape(focusGear, {
    name: 'gear',
    loop: false,
    dur: OPEN,
    pos: (u) => [gearPos[0] * introScale(u), gearPos[1] * introScale(u)],
    size: (u) => gearQuad * introScale(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.35 : 0,
    p: { radius: 0.72, teeth, turns: 0, turnOffset: introGearOffset, solid: flat ? 1 : 0, phase: (phase + 0.3) % 1 },
  });
  fx.shape(focusBarrel, {
    name: 'barrel',
    loop: false,
    dur: OPEN,
    size: (u) => barrelQuad * introScale(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.4 : 0,
    p: { radius: 0.84, marks, turns: 0, turnOffset: introBarrelOffset, blurDepth, solid: flat ? 1 : 0, phase },
  });
  fx.shape(focusPointer, {
    name: 'pointer',
    loop: false,
    dur: OPEN,
    pos: (u) => [0, pointerPos[1] * introScale(u)],
    size: (u) => pointerQuad * introScale(u),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.75 : 0,
    p: { size: 0.72, ticks: 1, phase: 0, solid: flat ? 1 : 0, pulseAmt: 0 },
  });

  // Opening optical focus-lock ring.
  if (flat) {
    fx.shape(solidRing, {
      name: 'glints',
      loop: false,
      dur: 0.34,
      size: barrelR * 1.28,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.32, 0.94, ease.outCubic), width: ramp(0.12 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'glints',
      loop: false,
      dur: 0.36,
      size: barrelR * 1.24 * ROOM,
      color: 'accent',
      color2: 'core',
      glow: 0.85,
      alpha: keys([0, 0.15], [0.22, 0.85], [1, 0]),
      p: { radius: ramp(0.28 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out) },
    });
    fx.shape(glow, {
      name: 'glints',
      loop: false,
      dur: 0.24,
      pos: pointerPos,
      size: pointerQuad * 1.5,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: ramp(0.65, 0, ease.out),
      p: { power: 1.6 },
    });
  }

  // ---- Standing hold (at: OPEN, seamless PERIOD loop): meshed gear drives focus ring, distance marks flash at pointer.
  fx.shape(focusGear, {
    name: 'gear',
    at: OPEN,
    pos: gearPos,
    size: gearQuad,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.35 : 0,
    p: { radius: 0.72, teeth, turns: gearTurns, turnOffset: 0, solid: flat ? 1 : 0, phase: (phase + 0.3) % 1 },
    close: { size: closeSize },
  });
  fx.shape(focusBarrel, {
    name: 'barrel',
    at: OPEN,
    size: barrelQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.4 : 0,
    p: { radius: 0.84, marks, turns, turnOffset: 0, blurDepth, solid: flat ? 1 : 0, phase },
    close: { size: closeSize },
  });
  fx.shape(focusPointer, {
    name: 'pointer',
    at: OPEN,
    pos: pointerPos,
    size: pointerQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.8 : 0,
    p: {
      size: 0.72,
      ticks: Math.max(1, Math.abs(marks * turns)),
      phase: (marks * phase) % 1,
      solid: flat ? 1 : 0,
      pulseAmt: calm ? 0 : 1,
    },
    close: { size: closeSize },
  });

  // Drifting out-of-focus optical bokeh motes rising softly through the lens aperture (negative gravity = buoyancy).
  if (fx.p.bokehAmount > 0) {
    const bokehLift = (calm ? 0.5 : 1) * (0.7 + 0.3 * blurDepth);
    fx.sprites({
      name: 'bokeh',
      sprite: 'mote',
      rate: fx.p.bokehAmount * n,
      life: [0.55, 1],
      from: { shape: 'disc', r: barrelR * 0.72 },
      dir: UP,
      spread: 0.85,
      speed: [0.25 * bokehLift, 0.75 * bokehLift],
      gravity: -1.6 * bokehLift,
      drag: 0.65,
      size: [0.075 * softBoost * (0.75 + 0.25 * blurDepth), 0.145 * softBoost * (0.75 + 0.25 * blurDepth)],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.3], [0.22, 1], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.14, 0.35),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.8 },
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
      close: shrinkOut,
    });
  }

  // Crisp pointer alignment glint ticks and fine falling gear-tooth dust sparks (max life divides PERIOD = 2).
  if (fx.p.glintAmount > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: fx.p.glintAmount * 0.6 * n,
      life: [0.24, 0.5],
      from: { shape: 'disc', r: pointerQuad * 0.4, at: pointerPos },
      speed: [0.15, 0.55],
      drag: 3,
      size: [0.095 * softBoost, 0.165 * softBoost],
      sizeOver: bump(0.3),
      alphaOver: pix ? undefined : bump(0.3),
      spin: calm ? 0 : [-2.5, 2.5],
      color: ['core', 'accent', 'primary'],
      glow: 1,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'dust',
      sprite: 'spark',
      rate: fx.p.glintAmount * 0.55 * n,
      life: [0.28, 0.5],
      from: { shape: 'ring', r: gearR * 0.85, at: gearPos },
      dir: -UP,
      spread: 1.6,
      speed: [calm ? 0.3 : 0.65, calm ? 0.65 : 1.45],
      gravity: 2.2,
      drag: 1.4,
      size: [0.055 * softBoost, 0.085 * softBoost],
      aspect: [1.5, 2.5],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: ['core', 'accent', 'secondary'],
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // Subtle focus-plane lamp pulsing at alignment ticks.
  const tickPulse = pulse(Math.max(1, Math.min(4, Math.abs(turns) * 2)));
  fx.light({
    name: 'light',
    at: OPEN,
    pos: pointerPos,
    color: 'accent',
    intensity: (u) => 0.6 + (calm ? 0 : 0.3 * tickPulse(u)),
    radius: barrelR * 3.2,
    close: { alpha: keys([0, 1], [0.18, 1.3], [0.74, 0]) },
  });

  // ---- Focus-lock ending (when: 'stop'): crisp optical snap ring and final gear click sparks.
  if (flat) {
    fx.shape(solidRing, {
      name: 'glints',
      when: 'stop',
      dur: 0.28,
      size: barrelR * 1.24,
      color: 'core',
      color2: 'accent',
      glow: 0,
      p: { radius: ramp(0.92, 0.35, ease.outCubic), width: ramp(0.11 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'glints',
      when: 'stop',
      dur: 0.3,
      size: barrelR * 1.22 * ROOM,
      color: 'core',
      color2: 'accent',
      glow: 1,
      alpha: keys([0, 0.8], [0.25, 1], [1, 0]),
      p: { radius: ramp(0.9 / ROOM, 0.32 / ROOM, ease.outCubic), width: ramp(0.1 / ROOM, 0.025 / ROOM, ease.out) },
    });
    fx.shape(glow, {
      name: 'glints',
      when: 'stop',
      at: 0.04,
      dur: 0.26,
      pos: pointerPos,
      size: pointerQuad * 1.7,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.75 * bump(0.3)(u),
      p: { power: 1.5 },
    });
  }

  if (fx.p.glintAmount > 0) {
    fx.sprites({
      name: 'dust',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(4, fx.p.glintAmount * 0.65) * k,
      emit: 0.06,
      life: [0.16, 0.26],
      from: { shape: 'ring', r: gearR * 0.85, at: gearPos },
      speed: [calm ? 0.6 : 1.2, calm ? 1.2 : 2.4],
      gravity: 2.5,
      drag: 2.4,
      size: [0.06 * softBoost, 0.095 * softBoost],
      aspect: [1.5, 2.5],
      sizeOver: keys([0, 1], [0.55, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // Tactile cinema-rig sound cues and micro-click feel.
  fx.sound('sweep', { volume: 0.4, pitch: 1.15 });
  fx.sound('charge', { loop: true, volume: 0.28, pitch: 1.35 });
  fx.sound('sparkle', { when: 'stop', volume: 0.55, pitch: 1.25 });
  fx.sound('pop', { when: 'stop', at: 0.04, volume: 0.4, pitch: 1.3 });
  if (!calm) {
    fx.feel({ shake: 0.03 });
    fx.feel({ when: 'stop', shake: 0.05, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'tech.rack-focus-blur-shift',
  title: 'Rack Focus Blur Shift',
  category: 'tech',
  kind: 'hud',
  objects: ['gear', 'barrel', 'pointer'],
  source: 'rack-focus-blur-shift/follow-focus-gear-tooth-marks',
  use: 'A toothed follow-focus gear drives a rotating lens barrel as radial distance marks flash past a stamped index pointer while optical bokeh drifts in and out of focus until locked.',
  find: {
    en: [
      'rack focus blur shift',
      'follow focus gear',
      'lens focus ring',
      'camera rack focus',
      'distance marks',
      'optical reticle',
      'depth of field shift',
      'focus puller',
      'aperture gear',
    ],
    zh: ['跟焦齿轮变焦', '镜头对焦环', '焦点切换', '景深虚实转换', '刻度对焦', '电影镜头齿轮'],
  },
  events: ['ui.target', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.4,
  center: [0.25, 0.1],
  extentMax: 3.9,
  elemental: true,
  params: {
    markSpacing: {
      default: 12,
      min: 6,
      max: 20,
      about: 'Number of radial distance marks around the lens focus ring; fewer gives wider mark spacing. Rounded to a whole number.',
    },
    wheelSpeed: {
      default: 1,
      min: -2,
      max: 3,
      about: 'Turns the lens focus barrel completes per 2 s loop; negative racks focus in reverse, 0 holds still. Rounded to a whole number.',
    },
    barrelSize: {
      default: 1.15,
      min: 0.65,
      max: 1.6,
      about: 'Radius of the rotating cinema lens focus barrel and distance scale ring, in units.',
    },
    gearSize: {
      default: 0.64,
      min: 0.34,
      max: 0.85,
      about: 'Radius of the meshed follow-focus drive gear wheel on its horizontal rail rod, in units.',
    },
    gearTeeth: {
      default: 10,
      min: 6,
      max: 16,
      about: 'Number of mechanical teeth around the follow-focus drive gear; rounded to a whole number.',
    },
    blurDepth: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Depth of the inner optical focus-plane ring shift and bokeh swelling as the barrel turns.',
    },
    bokehAmount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Buoyant out-of-focus bokeh motes drifting across the lens plane per second; 0 for none.',
    },
    glintAmount: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Pointer alignment glint ticks and falling gear dust sparks per second; 0 for none.',
    },
  },
  variants: {
    brassCinema: {
      about: 'Warm antique brass follow-focus gear and fine ivory distance ticks on a deep cinema lens barrel.',
      colors: ['#ffe8a3', '#3d2c1e', '#e5a93c'],
      params: { markSpacing: 16, gearTeeth: 14, gearSize: 0.66, blurDepth: 1.35 },
    },
    telephotoSnap: {
      about: 'A fast, wide telephoto focus pull with dense cyan distance markings and brisk optical bokeh.',
      colors: ['#5cf2ff', '#163859', '#ff5ea8'],
      params: { barrelSize: 1.4, wheelSpeed: 3, markSpacing: 18, bokehAmount: 28, glintAmount: 22 },
    },
    macroPull: {
      about: 'Slow reverse macro rack-focus with broad tick spacing, chunky gear teeth and deep soft bokeh.',
      colors: ['#b8ff6b', '#1b4735', '#ffd24d'],
      params: { wheelSpeed: -1, markSpacing: 8, gearTeeth: 8, blurDepth: 1.7, bokehAmount: 24 },
      speed: 0.7,
    },
    minimalHud: {
      about: 'A compact, clean lens reticle with no drifting bokeh for crisp tactical target locking.',
      params: { barrelSize: 0.78, gearSize: 0.42, bokehAmount: 0, glintAmount: 4 },
      parts: { bokeh: { off: true } },
      volume: 0.5,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
