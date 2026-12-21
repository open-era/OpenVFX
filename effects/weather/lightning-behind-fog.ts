import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { fogBank, fogBolt, fogGround } from '../../shapes/fog-lightning.ts';

type Param =
  | 'fogWidth' | 'fogHeight' | 'fogDensity' | 'gapWidth' | 'boltSpread'
  | 'boltJag' | 'flashGap' | 'flashPower' | 'drift' | 'motes';

/** Total play length in seconds: three strikes, their fading glow and the drifting mist all finish before it. */
const DURATION = 2.7;
/** Seconds from the start to the first flash. */
const BEAT0 = 0.06;
/** Length in seconds of each strike's pulse, and its relative strength. */
const DURS = [0.42, 0.5, 0.66] as const;
const STRENGTH = [0.76, 0.9, 1.16] as const;
/** Relative depth scale of the three strikes: far, mid, close. */
const DEPTH = [0.86, 0.94, 1.1] as const;

/** One quick strike pulse: snaps on, decays smoothly to nothing, never a strobing double flicker. */
const PULSE = keys([0, 0], [0.045, 1], [0.18, 0.72], [0.46, 0.32], [1, 0]);
/** Reduced-motion pulse: a calm single swell per beat with no sharp attack. */
const CALM_PULSE = keys([0, 0], [0.26, 0.78], [0.6, 0.55], [1, 0]);

/** Shared builder for the full and reduced-motion plays; in calm the fog drifts slowly and each beat is a soft swell. */
function compose(fx: Fx<Param>, calm: boolean): void {
  const { fogWidth, fogHeight, fogDensity, gapWidth, boltSpread, boltJag, flashGap, flashPower, drift, motes } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const W = fogWidth * k;
  const H = fogHeight * k;
  const soft = fx.look.edge > 0.2;

  const phase = fx.rand.next();
  const t0 = BEAT0;
  const t1 = t0 + flashGap;
  const t2 = t0 + 2 * flashGap;
  const beatTimes = [t0, t1, t2];

  // The three clefts sit across the fog; the strikes happen at the same places behind them.
  const gxA = -0.55 * boltSpread;
  const gxB = 0.52 * boltSpread;
  const gxC = 0.02 * boltSpread;

  const pulse = calm ? CALM_PULSE : PULSE;
  // The bolt layer keeps its channel thick longer in flat styles, where a fade thins it, and drops out under half.
  const boltAlpha = soft ? pulse : (t: number): number => Math.min(1, pulse(t) * 2.1);
  const amount = (i: number, u: number): number => {
    const beat = beatTimes[i]!;
    const dur = DURS[i]!;
    const v = (u * DURATION - beat) / dur;
    if (v <= 0 || v >= 1) return 0;
    return pulse(v) * STRENGTH[i]! * flashPower;
  };

  // The fog rolls in over the first blink and thins away cleanly at the end.
  const fogFade = keys([0, 0.92], [0.06, 1], [0.82, 1], [0.95, 0]);
  // Flat styles dissolve inside the shape's own shader, so the layer alpha only has to be empty at the very end.
  const fogAlpha = soft ? fogFade : keys([0, 1], [0.94, 1], [0.962, 0]);
  const groundFade = keys([0, 0], [0.03, 1], [0.9, 1], [0.97, 0]);
  const fogDrift = calm ? drift * 0.25 : drift;

  // ---- 1. Backlight halo behind the fog: each strike lights a pool of glare at its cleft.
  for (let i = 0; i < 3; i++) {
    const u = i === 0 ? gxA : i === 1 ? gxB : gxC;
    const x = u * W;
    const ds = DEPTH[i]!;
    const haloR = H * 0.95 * ds;
    const haloAlpha = (t: number): number => pulse(t) * Math.min(1, 0.82 * STRENGTH[i]! * flashPower);
    if (soft) {
      fx.shape(glow, {
        name: 'flash', at: beatTimes[i]!, dur: DURS[i]!,
        pos: [x, H * 1.08], size: haloR,
        color: 'accent', color2: 'core', alpha: haloAlpha, glow: 0.8,
        p: { radius: 1, power: 1.7 },
      });
    } else {
      fx.shape(burst, {
        name: 'flash', at: beatTimes[i]!, dur: DURS[i]!,
        pos: [x, H * 1.08], size: haloR * 0.66,
        color: 'accent', color2: 'core', alpha: haloAlpha,
        p: { radius: 0.95, spikes: 7 + i * 2, sharp: 1.7, inner: 0.18, jitter: 0.42 },
      });
    }
    // Short-lived light in the 3D fog box, synced to the same beat.
    fx.light({
      name: 'flash', at: beatTimes[i]!, dur: DURS[i]!,
      pos: [x, H * 0.96], color: 'core',
      intensity: (t) => pulse(t) * STRENGTH[i]! * flashPower * 2.4,
      radius: 2.2 + 0.3 * W,
    });
  }

  // ---- 2. The three lightning bolts behind the fog, shown through the clefts and veiled elsewhere.
  const bw = (0.50 + 0.10 * boltSpread) * k;
  const tiltA = fx.rand.range(-0.34, 0.34);
  const tiltB = fx.rand.range(-0.34, 0.34);
  const tiltC = fx.rand.range(-0.2, 0.2);
  const tilts = [tiltA, tiltB, tiltC];
  const shiftA = fx.rand.range(-0.1, 0.1);
  const shiftB = fx.rand.range(-0.1, 0.1);
  const shiftC = fx.rand.range(-0.1, 0.1);
  const shifts = [shiftA, shiftB, shiftC];
  for (let i = 0; i < 3; i++) {
    const u = i === 0 ? gxA : i === 1 ? gxB : gxC;
    const ds = DEPTH[i]!;
    const halfW = bw * ds;
    const halfH = H * 0.9 * ds;
    fx.shape(fogBolt, {
      name: 'bolts', at: beatTimes[i]!, dur: DURS[i]!,
      pos: [u * W + shifts[i]! * halfW, H * 0.98],
      size: [halfW, halfH],
      color: 'core', color2: 'accent', color3: 'primary', material: 'lightning',
      alpha: boltAlpha, glow: soft ? 0.85 : 0.2,
      p: {
        width: 0.07 + 0.014 * ds,
        jag: boltJag,
        reach: (t) => ease.outCubic(clamp01(t / 0.3)),
        forks: 2,
        tilt: tilts[i]!,
      },
    });
  }

  // ---- 3. The fog body: a drifting ray-marched box of steam with the billowing bank as its ordinary fallback.
  fx.volume({
    name: 'fog', material: 'steam', fallback: fogBank,
    dur: DURATION, pos: [0, H], size: [W, H],
    thickness: 0.6,
    density: (t) => 1.05 + 0.75 * fogDensity * (0.55 + 0.45 * fogFade(t)),
    turbulence: 0.55 + 0.25 * fogDensity,
    flow: 0.4 + 0.25 * Math.abs(drift),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: fogAlpha, glow: soft ? 0.22 : 0,
    p: {
      density: 0.74 + 0.42 * fogDensity,
      phase,
      drift: fogDrift,
      fade: fogFade,
      gap: gapWidth,
      gxA, gxB, gxC,
      litA: (t) => amount(0, t),
      litB: (t) => amount(1, t),
      litC: (t) => amount(2, t),
    },
  });

  // ---- 4. Storm light and wet sheen on the ground beneath the fog, lying flat on the floor.
  fx.shape(fogGround, {
    name: 'ground', space: 'ground', dur: DURATION, pos: [0, 0],
    size: [W * 1.04, 0.62 + 0.12 * H],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: groundFade, glow: soft ? 0.35 : 0,
    p: {
      litA: (t) => amount(0, t),
      litB: (t) => amount(1, t),
      litC: (t) => amount(2, t),
      gxA, gxB, gxC,
      phase,
      pool: 0.6 + 0.4 * gapWidth / 0.19,
    },
  });

  // ---- 5. Drifting mist puffs in front of the bank, filling the space of the 3D fog box and blowing with it.
  const mistCount = Math.round((12 + 5 * fogDensity) * fx.intensity);
  const driftSpeed = (0.55 + 0.65 * Math.abs(drift)) * (calm ? 0.45 : 1);
  fx.field({
    name: 'fog', sprite: 'puff', material: 'steam',
    count: mistCount, emit: 0.45, life: [1.45, 1.85],
    from3d: { shape: 'box', w: W * 1.5, h: H * 0.9, d: 0.75, at: [0, H * 0.95, 0.18] },
    dir: drift >= 0 ? 0 : Math.PI, spread: 0.55,
    speed: [0.10 * driftSpeed, 0.26 * driftSpeed],
    gravity: -0.05, drag: 0.55,
    size: soft ? [0.34 * k, 0.66 * k] : [0.17 * k, 0.31 * k],
    sizeOver: keys([0, 0.2], [0.42, 0.9], [0.72, 1], [1, 0.3]),
    alpha: soft ? 0.32 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.85], [1, 0]),
    flow: { strength: 0.10 * (calm ? 0.3 : 1), scale: 0.7, scroll: 0.6, z: 0.08 },
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: soft ? 0.22 : 0,
  });

  // ---- 6. Lit mist motes drifting in the fog, catching the light of the flashes.
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(motes * fx.intensity), emit: 1.35, life: [0.62, 0.86],
    from3d: { shape: 'box', w: W * 1.5, h: H * 1.2, d: 0.8, at: [0, H * 1.0, 0.12] },
    dir: Math.PI / 2, spread: 1.4,
    speed: [0.06 * (calm ? 0.4 : 1), 0.28 * (calm ? 0.4 : 1)],
    gravity: -0.16, drag: 0.4,
    size: [0.028, 0.06],
    sizeOver: keys([0, 0.2], [0.55, 1], [1, 0.25]),
    alpha: soft ? 0.9 : 1,
    alphaOver: keys([0, 0], [0.2, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0,
  });

  // ---- Sound and camera feel: a thunder rumble on each beat, a gentle jolt on the last.
  fx.sound('thunder', { at: beatTimes[0]! + 0.04, volume: 0.42, pitch: 1.14 });
  fx.sound('thunder', { at: beatTimes[1]! + 0.04, volume: 0.5, pitch: 1.0 });
  fx.sound('thunder', { at: beatTimes[2]! + 0.04, volume: 0.68, pitch: 0.84 });
  if (!calm) {
    fx.feel({ at: beatTimes[0]! + 0.02, shake: 0.05 * Math.min(1.3, flashPower) });
    fx.feel({ at: beatTimes[1]! + 0.02, shake: 0.07 * Math.min(1.3, flashPower) });
    fx.feel({ at: beatTimes[2]! + 0.02, shake: 0.13 * Math.min(1.3, flashPower) });
  }
}

export default defineEffect({
  id: 'weather.lightning-behind-fog',
  title: 'Lightning behind fog',
  category: 'weather',
  use: 'Place across a fogbound scene when three lightning flashes should strike in sequence behind a drifting bank of fog and light it from within.',
  find: {
    en: [
      'three lightning flashes behind fog',
      'lightning in fog',
      'storm flashes through mist',
      'three flashes behind fog bank',
      'thunder behind fog',
    ],
    zh: ['雾后三道闪电', '雾中闪电三连闪', '雾后雷光', '薄雾后的闪电', '大雾里打闪'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 2.75,
  extentMax: 3.55,
  center: [0, 0.95],
  kind: 'fog',
  objects: [],
  params: {
    fogWidth: { default: 2.6, min: 2.1, max: 3.0, about: 'Half-width of the fog bank across the scene.' },
    fogHeight: { default: 1.15, min: 0.85, max: 1.5, about: 'Half-height of the fog bank above the ground.' },
    fogDensity: { default: 1, min: 0.55, max: 1.55, about: 'Thickness of the fog that veils the strikes.' },
    gapWidth: { default: 0.19, min: 0.08, max: 0.26, about: 'Half-width of the three torn clefts where the lightning shows through.' },
    boltSpread: { default: 1, min: 0.72, max: 1.15, about: 'How far apart the three strikes sit across the fog.' },
    boltJag: { default: 0.6, min: 0.15, max: 1, about: 'Jaggedness of the lightning channels and their forks.' },
    flashGap: { default: 0.58, min: 0.34, max: 0.72, about: 'Seconds between the three flashes.' },
    flashPower: { default: 1, min: 0.6, max: 1.5, about: 'Brightness of the flashes and the light they throw in the fog.' },
    drift: { default: 0.5, min: -1, max: 1, about: 'Speed and direction the fog drifts across the scene; negative drifts left.' },
    motes: { default: 22, min: 0, max: 44, about: 'Number of lit mist motes drifting in the fog; 0 for none.' },
  },
  variants: {
    distant: {
      about: 'A far-off storm: small dim strikes spread across thin mist with long gaps between the beats.',
      params: { flashPower: 0.64, boltSpread: 0.82, gapWidth: 0.12, flashGap: 0.72, fogDensity: 0.65, motes: 12 },
      speed: 0.9,
    },
    close: {
      about: 'A violent squall right behind the fog: huge bright forks tear wide clefts quickly one after another.',
      params: { flashPower: 1.45, boltSpread: 1.14, gapWidth: 0.25, flashGap: 0.38, fogDensity: 1.2, boltJag: 1, motes: 38 },
    },
    heavyFog: {
      about: 'Cold thick fog chokes the strikes down to narrow dim slivers drifting on a slow wind.',
      params: { fogDensity: 1.5, gapWidth: 0.09, flashPower: 0.85, flashGap: 0.66, drift: 0.9, boltSpread: 0.95, motes: 6 },
      colors: ['#a9c8e8', '#3c5878', '#d8ecff', '#ffffff'],
    },
    rapid: {
      about: 'Three fast frantic flashes in quick succession in choppy amber-lit fog blowing the other way.',
      params: { flashGap: 0.34, flashPower: 1.18, boltSpread: 1.1, boltJag: 0.8, drift: -0.9, fogDensity: 0.9 },
      colors: ['#ffd28a', '#9a5a2c', '#fff0c0', '#fffdf2'],
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
