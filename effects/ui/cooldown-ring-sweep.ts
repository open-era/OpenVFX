import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { sextantBezel, sextantNeedle, sextantVeil } from '../../shapes/ui-cooldown-ring-sweep.ts';

type Param =
  | 'radius'
  | 'sweepArc'
  | 'wipeSpeed'
  | 'veilOpacity'
  | 'rimWidth'
  | 'ticks'
  | 'needleWidth'
  | 'sparks';

// 3 seconds: a whole number of drawings at both 15 fps (45) and 12 fps (36), so stepped themes loop with zero stutter.
const PERIOD = 3;
// Brief lock-in intro before the steady clockwise sweep takes over seamlessly.
const OPEN = 0.25;
// Ready-snap release when the game calls stop() as the cooldown finishes.
const RELEASE = 0.45;
// Ratio of the dial's outer rim radius inside its quad, leaving room for rim bloom and cardinal ticks.
const DIAL = 0.8;

/** Closing curve over the release: a crisp ready-pulse swell followed by a clean collapse to 0 with no ghosting. */
function closeSnap(e: number): number {
  if (e < 0.16) return 1 + 0.09 * ease.out(e / 0.16);
  return 1.09 * (1 - ease.in(Math.min(1, (e - 0.16) / 0.56)));
}

/**
 * Sextant dial cooldown wipe. `calm` is the reduced-motion version: the sextant bezel, veil wedge and pointer needle
 * hold steady with a soft breath instead of sweeping rapidly, and finish with a clean ready pulse on stop.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const arc = fx.p.sweepArc;
  const speedTurns = calm ? 0 : Math.round(fx.p.wipeSpeed);
  const veil = fx.p.veilOpacity;
  const rimMul = fx.p.rimWidth;
  const ticks = Math.round(fx.p.ticks);
  const needleMul = fx.p.needleWidth;
  const sparkRate = fx.p.sparks * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const quad = R / DIAL;
  const omega = -(TAU * speedTurns) / PERIOD;

  // When a game recolours one part on its own, paint its hot highlight with `primary` so a single colour given to
  // that part never washes out to white (or dark ink on a light backdrop).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const rimW = Math.max(0.068 * rimMul * Math.sqrt(chunk), pix ? 0.085 / quad : 0);
  const needleW = Math.max(0.052 * needleMul * Math.sqrt(chunk), pix ? 0.075 / quad : 0);
  const introSize = (u: number): number => quad * (0.28 + 0.72 * ease.outBack(u));
  const introAlpha = flat ? 1 : fade(0.18, 0);
  // Hand-off turn curve so the opening needle arrives seamlessly at turn = 0 and matching angular speed at OPEN.
  const introTurn = (u: number): number => speedTurns * (u - 1) * (OPEN / PERIOD);
  const closeScale = flat ? (e: number) => (closeSnap(e) < 0.24 ? 0 : closeSnap(e)) : closeSnap;
  const closeSpin = (e: number): number => 1 + speedTurns * (RELEASE / PERIOD) * (e + 1.4 * e * e);

  // ---- 1. Opening lock-in (0 .. OPEN): dial snaps cleanly over the icon and hands off seamlessly to the loop.
  fx.shape(sextantVeil, {
    name: 'cooldownVeil',
    loop: false,
    dur: OPEN,
    size: introSize,
    color: 'secondary',
    color2: 'primary',
    color3: hot('cooldownVeil'),
    alpha: introAlpha,
    glow: soft ? 0.25 : 0,
    p: { radius: DIAL - rimW * 0.45, arc, speed: 0, turn: introTurn, veil },
  });

  fx.shape(sextantBezel, {
    name: 'dialRim',
    loop: false,
    dur: OPEN,
    size: introSize,
    color: 'primary',
    color2: own('dialRim') ? 'secondary' : 'accent',
    color3: hot('dialRim'),
    alpha: introAlpha,
    glow: soft ? 0.7 : 0,
    p: { radius: DIAL, width: rimW, arc, speed: 0, turn: introTurn, ticks, bloom: soft ? 0.75 : 0 },
  });

  fx.shape(sextantNeedle, {
    name: 'needle',
    loop: false,
    dur: OPEN,
    size: introSize,
    color: own('needle') ? 'primary' : 'accent',
    color2: hot('needle'),
    color3: 'primary',
    alpha: introAlpha,
    glow: soft ? 0.85 : 0,
    p: { radius: DIAL * 0.96, width: needleW, speed: 0, turn: introTurn, bloom: soft ? 0.8 : 0 },
  });

  // Opening lock-in ring around the icon rim.
  const openRingR = R * 1.25;
  if (flat) {
    fx.shape(solidRing, {
      name: 'readyRing',
      loop: false,
      dur: 0.28,
      size: openRingR,
      color: own('readyRing') ? 'primary' : 'accent',
      color2: hot('readyRing'),
      glow: 0,
      p: { radius: ramp(0.45, 0.94, ease.outCubic), width: keys([0, 0.14], [0.3, 0.1], [0.88, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'readyRing',
      loop: false,
      dur: 0.28,
      size: openRingR * 1.12,
      color: own('readyRing') ? 'primary' : 'accent',
      color2: hot('readyRing'),
      alpha: fall(0.2, ease.out),
      glow: 0.8,
      p: {
        radius: ramp(0.45 / 1.12, 0.92 / 1.12, ease.outCubic),
        width: ramp(0.14 / 1.12, 0.025 / 1.12, ease.out),
        bloom: 0.7,
      },
    });
  }

  // ---- 2. Sustained clockwise sweep (at: OPEN, repeating seamlessly every PERIOD = 3 s).
  fx.shape(sextantVeil, {
    name: 'cooldownVeil',
    at: OPEN,
    size: quad,
    color: 'secondary',
    color2: 'primary',
    color3: hot('cooldownVeil'),
    glow: soft ? 0.25 : 0,
    p: { radius: DIAL - rimW * 0.45, arc, speed: speedTurns, turn: 1, veil },
    close: { size: closeScale, p: { turn: closeSpin } },
  });

  fx.shape(sextantBezel, {
    name: 'dialRim',
    at: OPEN,
    size: quad,
    color: 'primary',
    color2: own('dialRim') ? 'secondary' : 'accent',
    color3: hot('dialRim'),
    glow: soft ? 0.72 : 0,
    p: { radius: DIAL, width: rimW, arc, speed: speedTurns, turn: 1, ticks, bloom: soft ? 0.75 : 0 },
    close: { size: closeScale, p: { turn: closeSpin } },
  });

  fx.shape(sextantNeedle, {
    name: 'needle',
    at: OPEN,
    size: quad,
    color: own('needle') ? 'primary' : 'accent',
    color2: hot('needle'),
    color3: 'primary',
    glow: soft ? 0.88 : 0,
    p: { radius: DIAL * 0.96, width: needleW, speed: speedTurns, turn: 1, bloom: soft ? 0.82 : 0 },
    close: { size: closeScale, p: { turn: closeSpin } },
  });

  // Calibration sparks & drifting glints along the rim (longest life 1.0 s divides PERIOD = 3 s cleanly).
  if (fx.p.sparks >= 1) {
    const shrinkClose = { size: keys([0, 1], [0.32, 0]) };
    fx.sprites({
      name: 'sweepSparks',
      sprite: 'spark',
      rate: sparkRate * 0.65,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: R * 0.98 },
      speed: [0.35, 0.9],
      gravity: calm ? -0.6 : -1.6,
      drag: 1.8,
      orbit: calm ? 0 : [omega * 0.35, omega * 0.65],
      rot: 'velocity',
      size: [0.048, 0.082],
      aspect: pix ? [1.2, 1.8] : [2.0, 3.6],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.76, 0.75], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.32),
      color: own('sweepSparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.25,
      close: shrinkClose,
    });

    fx.sprites({
      name: 'sweepSparks',
      sprite: 'flare',
      rate: sparkRate * 0.35,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: R * 1.04 },
      speed: [0.2, 0.6],
      gravity: calm ? -0.5 : -1.2,
      drag: 2.0,
      size: soft ? [0.085, 0.145] : [0.06, 0.105],
      sizeOver: keys([0, 0.25], [0.24, 1], [0.74, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.32),
      color: own('sweepSparks') ? ['primary', 'secondary'] : ['accent', 'primary'],
      glow: soft ? 0.9 : 0.3,
      close: shrinkClose,
    });
  }

  // ---- 3. Cooldown complete ready snap (when: 'stop'): crisp expanding ready ring + celebratory flare burst.
  const readyR = R * 1.48;
  if (flat) {
    fx.shape(solidRing, {
      name: 'readyRing',
      when: 'stop',
      dur: RELEASE * 0.82,
      size: readyR,
      color: own('readyRing') ? 'primary' : 'accent',
      color2: hot('readyRing'),
      glow: 0,
      p: {
        radius: ramp(0.45, 0.95, ease.outCubic),
        width: keys([0, 0.18], [0.28, 0.14], [0.85, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'readyRing',
      when: 'stop',
      dur: RELEASE * 0.85,
      size: readyR * 1.12,
      color: own('readyRing') ? 'primary' : 'accent',
      color2: hot('readyRing'),
      alpha: fall(0.22, ease.out),
      glow: 0.95,
      p: {
        radius: ramp(0.45 / 1.12, 0.92 / 1.12, ease.outCubic),
        width: ramp(0.18 / 1.12, 0.025 / 1.12, ease.out),
        bloom: 0.85,
      },
    });
    fx.shape(glow, {
      name: 'readyRing',
      when: 'stop',
      dur: RELEASE * 0.65,
      size: R * 1.25,
      color: own('readyRing') ? 'primary' : 'accent',
      color2: hot('readyRing'),
      alpha: keys([0, 0], [0.22, 0.65], [1, 0]),
      glow: 1,
      p: { power: 1.8 },
    });
  }

  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'sweepSparks',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(4, Math.round(fx.p.sparks * 0.7 * fx.intensity)),
      emit: 0.04,
      life: [0.2, 0.34],
      from: { shape: 'ring', r: R * 0.95 },
      speed: calm ? [0.7, 1.5] : [1.4, 2.8],
      gravity: 3.2,
      drag: 3.0,
      size: soft ? [0.1, 0.17] : [0.075, 0.125],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.75, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.32),
      color: own('sweepSparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
      glow: soft ? 1 : 0.35,
    });
  }

  // ---- 4. Steady dial light + ready flash light and crisp mechanical/chime audio.
  fx.light({
    name: 'dialLight',
    color: 'primary',
    intensity: (u) => 0.55 + 0.18 * Math.sin(u * TAU * speedTurns),
    radius: (2.2 + R * 1.6) * k,
    close: { alpha: keys([0, 1], [0.18, 1.5], [0.75, 0]) },
  });

  fx.feel(calm ? { hitstop: 0 } : { shake: 0.05 });
  fx.sound('pop', { volume: 0.45 });
  fx.sound('charge', { loop: true, volume: 0.25 });
  fx.sound('sparkle', { when: 'stop', volume: 0.7 });
}

export default defineEffect({
  id: 'ui.cooldown-ring-sweep',
  title: 'Cooldown Ring Sweep',
  category: 'ui',
  kind: 'hud',
  objects: ['dialRim', 'needle'],
  use: 'An ability is on cooldown: a graduated brass sextant dial and sweeping needle wipe clockwise over the icon, uncovering the revealed arc while shading the remaining wait, then snap bright when stopped.',
  find: {
    en: ['cooldown ring', 'cooldown sweep', 'clock wipe', 'ability cooldown', 'sextant dial', 'radial timer', 'recharge ring', 'skill cooldown'],
    zh: ['冷却圆环', '技能冷却', '时钟扫描', '计时圆环', '技能充能', '六分仪指针'],
  },
  events: ['charge.gather', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.9,
  extentMax: 3.3,
  elemental: true,
  source: 'cooldown-ring-sweep/sextant-dial-wipe',
  params: {
    radius: {
      default: 1.05,
      min: 0.6,
      max: 1.75,
      about: 'Radius of the sextant cooldown dial in units; 1.05 frames a standard ability icon.',
    },
    sweepArc: {
      default: 0.62,
      min: 0.22,
      max: 0.9,
      about: 'Share of the dial covered by the shaded cooldown veil wedge ahead of the needle.',
    },
    wipeSpeed: {
      default: 1,
      min: -2,
      max: 3,
      about: 'Whole sweeps the sextant needle completes per 3 s cycle: positive sweeps clockwise, negative counter-clockwise, 0 holds steady; rounded to a whole number so the loop stays seamless.',
    },
    veilOpacity: {
      default: 0.72,
      min: 0.25,
      max: 1.0,
      about: 'Strength of the cooldown veil over the unrevealed sector: opacity on soft styles and wedge depth on flat styles.',
    },
    rimWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.9,
      about: 'Thickness of the graduated sextant bezel and illuminated revealed-progress arc.',
    },
    ticks: {
      default: 12,
      min: 4,
      max: 24,
      about: 'Number of graduated degree notches around the sextant bezel; rounded to a whole number.',
    },
    needleWidth: {
      default: 1.0,
      min: 0.5,
      max: 1.9,
      about: 'Width and visual weight of the clockwise-sweeping sextant pointer needle and central pivot.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 28,
      about: 'Calibration sparks and glints rising off the sweeping rim per second; 0 for none.',
    },
  },
  variants: {
    brassSextant: {
      about: 'A classic burnished-brass nautical sextant with a deep indigo veil, bold golden needle and sixteen degree ticks.',
      colors: ['#e6b85c', '#2b3a66', '#fff0a8'],
      params: { ticks: 16, needleWidth: 1.3, veilOpacity: 0.85 },
    },
    frostLock: {
      about: 'A frozen ability lock: icy cyan bezel, wide glacier veil crawling slowly around the dial and shimmering sparks.',
      colors: ['#7ce8ff', '#1c4d82', '#d9f8ff'],
      speed: 0.75,
      params: { sweepArc: 0.84, wipeSpeed: 1, rimWidth: 1.45, sparks: 18 },
    },
    arcaneTimer: {
      about: 'A luminous violet-magenta spell recharge dial spinning briskly with a wide glowing rim and lively sparks.',
      colors: ['#b86bff', '#3b1c7a', '#ff7ae2'],
      params: { wipeSpeed: 3, sweepArc: 0.45, rimWidth: 1.5, needleWidth: 0.7, sparks: 22 },
    },
    minimalHud: {
      about: 'A clean, compact tactical cooldown dial: fine bezel, slender needle, subtle veil and no sparks.',
      colors: ['#d8e6f2', '#3a4a5c', '#5ce1ff'],
      scale: 0.82,
      params: { rimWidth: 0.6, needleWidth: 0.65, veilOpacity: 0.4, ticks: 8, sparks: 0 },
      parts: { sweepSparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
