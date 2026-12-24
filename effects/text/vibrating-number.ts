import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Params = 'rise' | 'numberSize' | 'vibration' | 'frequency' | 'tilt' | 'hold' | 'burst' | 'sparks' | 'motes';

const DURATION = 1.4;
/** Height of the number's centre when it pops out of the hit point, in units. */
const Y0 = 0.12;
/** Seconds over which the number pops up to full size. */
const POP_TIME = 0.12;
/** Share of the fade window by which the fade is complete, leaving a clean tail before the end. */
const FADE_DONE = 0.82;
/** Tremor lines end a step early so no ribbon vertex is left for the last frame of any stepped theme. */
const RIBBON_DURATION = DURATION - 0.08;

/** Approximate advance width of a label in cap-height units, so long numbers and wide scripts still fit. */
function labelUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    if (ch === ' ') units += 0.45;
    else if (ch.charCodeAt(0) > 255) units += 1.2;
    else if (/[0-9]/.test(ch)) units += 0.69;
    else if (/[.,:;'|!il]/.test(ch)) units += 0.42;
    else units += 0.88;
  }
  return Math.max(0.7, units);
}

/**
 * Shared builder for normal and reduced-motion plays. `calm` shortens the float and softens the tremor while the
 * number keeps all of its parts and sounds.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    rise: rawRise, numberSize, vibration: rawVib, frequency: rawFreq,
    tilt: rawTilt, hold, burst: burstAmt, sparks, motes,
  } = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.36 : 1;

  // Fit the label inside the frame while keeping cap height at numberSize where it fits.
  const label = fx.label.trim() || '+25';
  const units = labelUnits(label);
  const cap = Math.min(numberSize * k, 3.1 / units);
  const halfW = cap * units * 0.5;
  const rise = rawRise * (calm ? 0.4 : 1);
  const effAmp = rawVib * motion;
  const tilt = rawTilt * motion;
  const freq = rawFreq * (calm ? 0.55 : 1);
  const w = TAU * freq;

  // Per-play phases so two plays never shake in step.
  const ph0 = fx.rand.range(0, TAU);
  const ph1 = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  const ph3 = fx.rand.range(0, TAU);
  const riseJit = fx.rand.range(0.97, 1.03);

  // ---- Timing envelopes ----
  const fadeP = (u: number): number => clamp01((u - hold) / Math.max(0.04, 1 - hold));
  const fadeDone = (u: number): number => clamp01(fadeP(u) / FADE_DONE);
  const fadeOut = (u: number): number => 1 - ease.smooth(fadeDone(u));
  // The tremor rises in quickly and keeps buzzing until the number has faded away.
  const vibEnv = (u: number): number => clamp01(u / 0.05) * (1 - 0.55 * fadeDone(u));

  // ---- Smooth float, trembling while intact ----
  const yBase = (u: number): number => Y0 + rise * riseJit * ease.outCubic(u);
  const shakeX = (u: number): number => {
    const t = u * DURATION;
    return effAmp * vibEnv(u) * (0.62 * Math.sin(w * t + ph0) + 0.38 * Math.sin(w * 0.618 * t + ph1));
  };
  const shakeY = (u: number): number => {
    const t = u * DURATION;
    return effAmp * 0.4 * vibEnv(u) * (0.55 * Math.sin(w * 1.17 * t + ph2) + 0.45 * Math.cos(w * 0.74 * t + ph3));
  };
  const shakeZ = (u: number): number => {
    const t = u * DURATION;
    return effAmp * 0.55 * vibEnv(u) * Math.sin(w * 0.83 * t + ph1 + 1.1);
  };
  const rock = (u: number): number => {
    const t = u * DURATION;
    return tilt * vibEnv(u) * (0.62 * Math.sin(w * t + ph2 + 0.8) + 0.38 * Math.sin(w * 0.57 * t + ph3));
  };
  const swap = (u: number): number => Math.sin(w * 0.215 * u * DURATION + ph0 * 0.7 + 0.6);
  const ghostSep = (u: number): number => (cap * 0.045 + effAmp * 1.35) * vibEnv(u) * (1 + 0.42 * swap(u));

  const pop = (u: number): number => ease.outBack(clamp01((u * DURATION) / POP_TIME));
  const numberSizeAt = (u: number): number => {
    const s = cap * pop(u);
    if (!flat) return s * (1 - 0.1 * ease.in(fadeP(u)));
    return s * (1 - ease.in(clamp01(fadeP(u) / 0.82)));
  };
  const numberAlpha = (u: number): number => (flat ? 1 : clamp01(u / 0.03) * fadeOut(u));
  const ghostSizeAt = (u: number): number => {
    const s = cap * 0.86 * pop(u);
    if (!flat) return s * (1 - 0.1 * ease.in(fadeP(u)));
    return s * (1 - ease.in(clamp01(fadeP(u) / 0.78)));
  };
  const ghostAlpha = (u: number): number => (flat ? 1 : 0.72 * clamp01(u / 0.03) * fadeOut(u));
  const ghostPos = (u: number, side: number): [number, number, number] => [
    shakeX(u) * 0.6 + side * ghostSep(u),
    yBase(u) + shakeY(u) * 0.6 + side * ghostSep(u) * 0.36 * swap(u),
    shakeZ(u) * 0.7 - side * 0.02,
  ];
  const ghostRot = (u: number, side: number): number => rock(u) * 0.6 + side * tilt * 0.5 * swap(u) * vibEnv(u);

  const b = burstAmt * k * (0.55 + 0.45 * Math.min(1.4, cap));
  const yMid = Y0 + rise * 0.5;
  const lineW = (0.055 + 0.4 * effAmp) * (0.85 + 0.15 * k) * (flat ? 1.15 : 1);

  // ---- 1. Soft pop flash behind the point where the number appears ----
  if (soft) {
    fx.shape(glow, {
      name: 'burst', at: 0, dur: 0.24, pos: [0, Y0], size: ramp(0.45 * b, 0.95 * b, ease.outExpo),
      color: 'secondary', color2: 'primary', glow: 0.92, alpha: fall(0.12, ease.out), p: { radius: 1, power: 1.9 },
    });
  }

  // ---- 2. Shock ring expanding from the hit point: a two-tone ribbon band curling through depth ----
  fx.ribbon({
    name: 'burst', at: 0.01, dur: 0.32, segments: 28, head: 1, tail: 0,
    path: (s, u) => {
      const a = s * TAU;
      const r = (0.2 + 0.78 * ease.outCubic(u)) * 0.95 * b;
      return [r * Math.cos(a), Y0 + 0.04 + r * Math.sin(a), r * 0.26 * Math.sin(a)];
    },
    width: (u) => (0.15 + 0.045 * b) * b * keys([0, 0.25], [0.2, 1], [0.72, 0.55], [1, 0])(u),
    taper: () => 1,
    color: ['secondary', 'accent', 'secondary'],
    alpha: flat ? 1 : fall(0.25, ease.out),
    glow: soft ? 0.8 : 0,
  });
  fx.light({
    name: 'burst', at: 0, dur: 0.3, pos: [0, Y0], color: 'primary',
    intensity: ramp(0.95 * k * burstAmt, 0, ease.out), radius: 2.2 * b,
  });

  // ---- 3. Pulsing halo: a spiky vibration burst that shudders behind the number the whole time it is intact ----
  const haloW = halfW + cap * 0.24 + 0.12;
  const haloH = cap * 0.68 + 0.16;
  const haloScale = (u: number): number => {
    const t = u * DURATION;
    const grow = ease.outBack(clamp01(t / 0.18));
    const pulse = 1 + 0.07 * vibEnv(u) * Math.sin(w * 0.47 * t + ph1);
    const fade = flat ? 1 - ease.in(clamp01(fadeP(u) / 0.82)) : 1 - 0.35 * ease.in(fadeP(u));
    return grow * pulse * fade;
  };
  if (soft) {
    fx.shape(glow, {
      name: 'halo', dur: DURATION, facing: 'upright',
      pos: (u) => [shakeX(u), yBase(u) + shakeY(u), shakeZ(u) - 0.06],
      size: [(u) => haloW * 1.12 * haloScale(u), (u) => haloH * 1.22 * haloScale(u)],
      color: 'secondary', color2: 'accent', glow: 0.82,
      alpha: (u) => clamp01(u / 0.04) * 0.42 * fadeOut(u) * (1 + 0.22 * Math.sin(w * 0.47 * u * DURATION + ph1)),
      p: { radius: 1, power: 1.7 },
    });
  }
  fx.shape(burst, {
    name: 'halo', dur: DURATION, facing: 'upright',
    pos: (u) => [shakeX(u) * 0.85, yBase(u) + shakeY(u) * 0.85, shakeZ(u) * 0.85 - 0.04],
    rot: (u) => rock(u) * 1.4,
    size: [(u) => haloW * haloScale(u), (u) => haloH * haloScale(u)],
    color: 'secondary', color2: 'accent',
    alpha: flat ? 1 : (u) => clamp01(u / 0.03) * 0.74 * fadeOut(u),
    glow: soft ? 0.8 : 0,
    p: { spikes: 10, sharp: 1.55, inner: 0.5, jitter: 0.34 },
  });

  // ---- 4. Tremor lines: wavy shiver strokes flanking the number, curving in depth around it ----
  const tremorW = (ue: number): number => {
    const up = ease.outCubic(clamp01((ue - 0.03) / 0.09));
    const out = clamp01(fadeP(ue) / 0.62);
    return lineW * up * (1 - ease.in(out));
  };
  const ribbonU = (lu: number): number => (lu * RIBBON_DURATION) / DURATION;
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'tremor', dur: RIBBON_DURATION, segments: 14, head: 1, tail: 0,
      path: (s, u) => {
        const ue = ribbonU(u);
        const t = ue * DURATION;
        const y = yBase(ue) + (s - 0.5) * cap * 1.12 + shakeY(ue) * 0.7;
        const buzz = effAmp * 0.55 * vibEnv(ue) * Math.sin(w * 0.9 * t + side * 1.2 + s * Math.PI * 2);
        const jag = effAmp * 0.5 * Math.sin(s * Math.PI * 4 + side);
        const x = shakeX(ue) + side * (halfW + cap * 0.2 + 0.08 + effAmp * 0.35 * vibEnv(ue) + buzz + jag);
        const z = shakeZ(ue) + side * (0.16 + 0.1 * Math.sin(s * Math.PI));
        return [x, y, z];
      },
      width: (u) => tremorW(ribbonU(u)),
      taper: (s) => Math.sin(Math.PI * s) ** 0.7,
      color: side < 0 ? ['secondary', 'accent', 'secondary'] : ['accent', 'secondary', 'accent'],
      alpha: flat ? 1 : 0.9,
      glow: soft ? 0.8 : 0,
    });
  }

  // ---- 5. Sparks: chips rattled loose off the trembling number, thrown out in 3D ----
  const sparkCount = Math.round(sparks * fx.intensity);
  if (sparkCount >= 1) {
    const sizeScale = (flat && !pixel ? 1.05 : 1) * (0.85 + 0.15 * Math.min(1.4, cap));
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.03, emit: 0.42, count: sparkCount,
      life: [0.2, 0.42],
      from: { shape: 'ring', r: halfW * 0.72 + 0.1, at: [0, yMid] },
      flight: { from3d: { shape: 'sphere', at: [0, yMid, 0], r: Math.max(0.16, cap * 0.55) }, tilt: 0.34, dragZ: 2.4 },
      speed: [(calm ? 0.35 : 0.6) * (1 + 0.5 * effAmp), (calm ? 0.9 : 1.7) + 0.9 * cap],
      drag: 2.8, gravity: 3.4,
      size: flat && !pixel ? [0.095 * sizeScale, 0.145 * sizeScale] : [0.06 * sizeScale, 0.11 * sizeScale],
      aspect: [1.9, 3.4], rot: 'velocity',
      sizeOver: keys([0, 0.66], [0.14, 1], [0.76, 0.8], [1, 0]),
      color: ['secondary', 'core', 'accent'],
      alphaOver: flat ? 1 : fade(0.04, 0.38),
      glow: soft ? 0.9 : 0,
    });
  }

  // ---- 6. Motes: buoyant glints shaken up around the number, spread through depth ----
  const moteCount = Math.round(motes * fx.intensity);
  if (moteCount >= 1) {
    fx.sprites({
      name: 'motes', sprite: 'mote', at: 0.05, emit: 0.46, count: moteCount,
      life: [0.34, 0.62],
      from: { shape: 'box', w: halfW * 1.5 + 0.2, h: cap * 0.75, at: [0, yMid] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.45 + 0.55 * p.u) * (0.55 + 0.5 * cap),
      dir: Math.PI / 2, spread: 1.15,
      speed: [calm ? 0.12 : 0.22, (calm ? 0.45 : 0.8) + 0.25 * cap],
      gravity: -1.05, drag: 1.2,
      wobble: calm ? undefined : { amp: 0.055, freq: 1.7 },
      size: flat && !pixel ? [0.075, 0.13] : [0.05, 0.095],
      sizeOver: keys([0, 0.3], [0.14, 1], [0.78, 0.72], [1, 0]),
      color: ['core', 'secondary', 'accent'],
      alphaOver: flat ? 1 : fade(0.1, 0.36),
      glow: soft ? 0.85 : 0,
    });
  }

  // ---- 7. Afterimages: two coloured echoes that swap sides and breathe with the tremor ----
  fx.text({
    name: 'afterimage', text: label, dur: DURATION, color: 'secondary', facing: 'upright',
    pos: (u) => ghostPos(u, -1), rot: (u) => ghostRot(u, -1),
    size: ghostSizeAt, alpha: ghostAlpha,
  });
  fx.text({
    name: 'afterimage', text: label, dur: DURATION, color: 'accent', facing: 'upright',
    pos: (u) => ghostPos(u, 1), rot: (u) => ghostRot(u, 1),
    size: ghostSizeAt, alpha: ghostAlpha,
  });

  // ---- 8. The intact floating number: pops at the hit point, rises smoothly, trembles, then fades ----
  fx.text({
    name: 'number', text: label, dur: DURATION, color: 'primary', facing: 'upright',
    pos: (u) => [shakeX(u), yBase(u) + shakeY(u), shakeZ(u)],
    rot: rock,
    size: numberSizeAt, alpha: numberAlpha,
  });

  // ---- 9. Sound and subtle tactile feel ----
  fx.feel({ shake: Math.min(0.3, (0.03 + 0.12 * rawVib) * fx.intensity) });
  fx.sound('pop', { pitch: 1.04, volume: Math.min(1.2, 0.75 * k) });
  fx.sound('sparkle', { at: 0.1, pitch: 1.3, volume: Math.min(1, 0.4 * k) });
}

export default defineEffect({
  id: 'text.vibrating-number',
  title: 'Vibrating number',
  category: 'text',
  kind: 'glyph',
  objects: [],
  needs: ['text'],
  use: 'Play at the point of impact to float a damage or score number that visibly trembles while intact, then fades away.',
  find: {
    en: [
      'floating number vibrates and fades',
      'vibrating damage number',
      'trembling number',
      'shaking floating number',
      'floating combat number vibration',
      'shuddering number popup',
    ],
    zh: ['浮动数字震动淡出', '抖动数字', '震颤伤害数字', '飘动数字振动', '震动数字消失'],
  },
  events: ['hit.light', 'hit.heavy', 'hit.crit', 'player.hurt'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0, 0.7],
  extentMax: 3.1,
  params: {
    rise: { default: 1.2, min: 0.35, max: 2.2, about: 'How far the number floats upward from the hit point, in units.' },
    numberSize: { default: 1.05, min: 0.55, max: 1.6, about: 'Cap height of the floating number; long labels shrink to fit the frame.' },
    vibration: { default: 0.085, min: 0.02, max: 0.16, about: 'Sideways tremor of the intact number in units: larger shakes harder and spreads the echoes further.' },
    frequency: { default: 19, min: 9, max: 34, about: 'Vibrations per second while the number floats.' },
    tilt: { default: 0.09, min: 0.025, max: 0.18, about: 'Rocking tilt of the number in radians at the peaks of its tremor.' },
    hold: { default: 0.62, min: 0.38, max: 0.82, about: 'Share of the play the number stays intact before it starts to fade.' },
    burst: { default: 1, min: 0.4, max: 1.8, about: 'Size of the shock ring, pop flash and light around the number as it appears.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Sparks rattled loose off the trembling number; 0 for none.' },
    motes: { default: 10, min: 0, max: 24, about: 'Buoyant glints shaken up around the number; 0 for none.' },
  },
  variants: {
    crit: {
      about: 'A critical strike in molten gold: oversized digits that shudder hard and high with a bright burst and extra sparks.',
      colors: ['#ffd23f', '#e8681a', '#fff4a8'],
      params: { numberSize: 1.45, rise: 1.65, vibration: 0.13, frequency: 24, tilt: 0.14, hold: 0.66, burst: 1.6, sparks: 20, motes: 14 },
      pitch: 1.16, volume: 1.2,
    },
    poison: {
      about: 'A sluggish toxic tick in acid green: compact digits trembling slowly with drifting fumes and a weak pop.',
      colors: ['#9be622', '#3f6e08', '#e6ff73'],
      params: { numberSize: 0.86, rise: 0.8, vibration: 0.06, frequency: 11, tilt: 0.06, hold: 0.74, burst: 0.65, sparks: 6, motes: 20 },
      speed: 0.84, volume: 0.85,
    },
    heal: {
      about: 'A gentle green healing number that floats softly with a light slow tremor, no burst and upward glints.',
      colors: ['#4ce88a', '#12704a', '#c8ffdc'],
      params: { numberSize: 1, rise: 1.35, vibration: 0.045, frequency: 13, tilt: 0.055, hold: 0.72, burst: 0.6, sparks: 0, motes: 18 },
      parts: { burst: { off: true } },
      speed: 0.9, pitch: 1.2, volume: 0.85,
    },
    quake: {
      about: 'A heavy ground-shaking tremor in crimson and violet: broad slow shudders with wide tremor lines and a strong burst.',
      colors: ['#ff245b', '#6c1cff', '#ffb84d'],
      params: { numberSize: 1.3, rise: 0.95, vibration: 0.155, frequency: 9.5, tilt: 0.17, hold: 0.7, burst: 1.45, sparks: 16, motes: 12 },
      speed: 0.88, scale: 1.12, volume: 1.25,
    },
    fizzle: {
      about: 'A quick small fizzle in icy cyan: tight rapid jitter that fades early with many sparks and few glints.',
      colors: ['#8ff7ff', '#2b5fd9', '#e8fdff'],
      params: { numberSize: 0.86, rise: 1.5, vibration: 0.055, frequency: 31, tilt: 0.06, hold: 0.44, burst: 0.6, sparks: 14, motes: 5 },
      speed: 1.14, volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
