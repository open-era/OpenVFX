import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pocketWatch, stasisSeal } from '../../shapes/debuff-stopped-pocket-watch-hex.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'handJerkDistance'
  | 'freezePulse'
  | 'glintCount'
  | 'watchScale'
  | 'stallTries'
  | 'crackStrength'
  | 'sealReach'
  | 'shardCount';

const DURATION = 1.42;
const HUB = 1.94;
const BACK = HUB * (2 - Math.sqrt(3));

/**
 * Computes the jerky, stalling second-hand angle and instantaneous stall-pulse flash across u in 0..1.
 * On the first attempt the hand jerks forward by `jerkRad` and stalls halfway between ticks;
 * each subsequent attempt twitches forward slightly and snaps back hard as the hex locks it in place!
 */
function stallKinematics(
  u: number,
  startAng: number,
  jerkRad: number,
  tries: number,
  calm: boolean,
): { secAng: number; pulse: number } {
  if (calm) {
    const step = ease.outCubic(clamp01((u - 0.16) / 0.18));
    const p = Math.exp(-(((u - 0.34) / 0.14) ** 2));
    return { secAng: startAng - jerkRad * step, pulse: p };
  }
  const tFirst = 0.20;
  const span = 0.62;
  const beatDur = span / tries;
  // Clockwise on screen is negative angle in standard Y-up coordinates!
  let angle = startAng;
  let pulse = 0;

  if (u >= tFirst) {
    // Beat 0: initial lunge forward & sudden stall!
    const b0 = clamp01((u - tFirst) / (beatDur * 0.42));
    const lunge = ease.outBack(Math.min(1, b0));
    angle = startAng - jerkRad * lunge;
    // Stall lock flash peaks right as the hand hits the invisible wall!
    const lock0 = tFirst + beatDur * 0.36;
    pulse = Math.max(pulse, Math.exp(-(((u - lock0) / 0.065) ** 2)));

    // Subsequent failed attempts: hand tries to push further clockwise and recoils back to the locked notch!
    for (let i = 1; i < tries; i += 1) {
      const biStart = tFirst + i * beatDur;
      const local = (u - biStart) / beatDur;
      if (local >= 0 && local < 0.72) {
        const push = Math.sin(clamp01(local / 0.34) * Math.PI) * (0.28 * jerkRad) * (1 - i * 0.14);
        const shudder = local > 0.25 && local < 0.55 ? Math.sin(local * 55) * 0.045 * jerkRad : 0;
        angle -= push + shudder;
      }
      const lockI = biStart + beatDur * 0.28;
      pulse = Math.max(pulse, Math.exp(-(((u - lockI) / 0.06) ** 2)) * (0.92 - i * 0.08));
    }
  }
  return { secAng: angle, pulse };
}

/** Shared builder for both normal and reduced-motion (`calm = true`) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const jerk = fx.p.handJerkDistance;
  const pulseAmp = fx.p.freezePulse;
  const S = fx.p.watchScale;
  const tries = Math.round(fx.p.stallTries);
  const crack = fx.p.crackStrength;
  const reach = fx.p.sealReach;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;

  // Start angle near upper-right (~1 o'clock) with per-play variation so seed=1 and seed=2 differ clearly.
  const secStart = 1.25 + (fx.rand.next() - 0.5) * 1.1;
  const jerkRad = 0.52 * jerk;

  const watchQuad = S * 1.18;
  const sealQuad = S * (1.00 + 0.54 * reach);
  const sealR = Math.min(0.76, 0.58 + 0.12 * reach);

  // Clean open-hold-close envelope finishing cleanly by u = 0.88 (~1.25 s) so pixel & neon end spotless!
  const bodySize = (u: number): number => {
    if (u < 0.14) return 0.30 + 0.70 * ease.outBack(u / 0.14);
    if (u > 0.73) {
      const t = clamp01((u - 0.73) / 0.15);
      const v = 1 - ease.in(t);
      return flat && v < 0.28 ? 0 : v;
    }
    return 1;
  };
  // Shift the watch quad up by +0.10*watchQuad so its round dial (at uv.y = -0.10) is 100% concentric with (0, 0)!
  const watchPos = (u: number): Vec3 => [0, HUB + 0.10 * watchQuad * bodySize(u), -BACK + 0.106 * watchQuad * bodySize(u)];
  const bodyAlpha = flat ? 1 : keys([0, 0], [0.09, 1], [0.73, 1], [0.87, 0]);

  const sealSize = (u: number): number => {
    if (u < 0.18) return 0.25 + 0.75 * ease.outCubic(u / 0.18);
    if (u > 0.68) {
      const t = clamp01((u - 0.68) / 0.14);
      const v = 1 - ease.in(t);
      return flat && v < 0.36 ? 0 : v;
    }
    const { pulse } = stallKinematics(u, secStart, jerkRad, tries, calm);
    return 1 + 0.045 * pulse * Math.min(pulseAmp, 1.5);
  };
  const sealAlpha = flat ? 1 : keys([0, 0], [0.12, 0.94], [0.68, 0.94], [0.82, 0]);

  const partSizeOver = pix
    ? keys([0, 0.5], [0.22, 1], [0.72, 0.72], [1, 0])
    : flat
      ? keys([0, 0.4], [0.2, 1], [0.72, 0.55], [0.74, 0])
      : keys([0, 0.3], [0.18, 1], [1, 0.15]);
  const partAlphaOver = flat ? undefined : fade(0.08, 0.34);

  // =========================================================================
  // 1. OUTER CLOCKWORK STASIS SEAL (notched hex teeth & lock arcs)
  // =========================================================================

  fx.shape(stasisSeal, {
    name: 'stasisSeal', dur: DURATION, facing: 'upright', pos: [0, HUB, -BACK - S * 0.18],
    size: (u) => sealQuad * sealSize(u),
    alpha: sealAlpha,
    color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.5 * Math.min(pulseAmp, 1.6) : 0,
    p: {
      radius: sealR,
      pulse: (u) => stallKinematics(u, secStart, jerkRad, tries, calm).pulse * Math.min(pulseAmp, 1.5),
      spin: (u) => {
        const { secAng } = stallKinematics(u, secStart, jerkRad, tries, calm);
        return (secAng - secStart) * 0.28;
      },
      lightBg,
    },
  });

  // =========================================================================
  // 2. HEX SNARE ARCS (curling luminous ribbons locking around the bezel)
  // =========================================================================

  const arcCount = Math.min(4, Math.max(2, tries));
  const arcBase = fx.rand.next() * TAU;
  for (let i = 0; i < arcCount; i += 1) {
    const a0 = arcBase + (i / arcCount) * TAU;
    const arcR = S * (0.68 + 0.42 * reach);
    const makeArc = (s: number, u: number): Vec3 => {
      const { secAng, pulse } = stallKinematics(u, secStart, jerkRad, tries, calm);
      const lockTwist = (secAng - secStart) * 0.65;
      const a = a0 + lockTwist + s * (1.25 + 0.35 * jerk);
      const rad = arcR * (0.86 + 0.22 * s + 0.08 * pulse * Math.min(pulseAmp, 1.4));
      return [Math.cos(a) * rad, HUB + Math.sin(a) * rad, -BACK + S * (0.24 * Math.sin(a + s) + 0.08 * pulse)];
    };
    const arcW = S * (0.065 + 0.035 * Math.min(pulseAmp, 1.8));
    fx.ribbon({
      name: 'hexArcs', dur: DURATION * 0.86, path: makeArc,
      width: (u) => {
        if (u < 0.14) return arcW * ease.outCubic(u / 0.14);
        if (u > 0.74) {
          const v = 1 - ease.in(clamp01((u - 0.74) / 0.24));
          return flat && v < 0.28 ? 0 : arcW * v;
        }
        return arcW;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: i % 2 === 0 ? ['accent', 'accent', 'core'] : ['primary', 'accent', 'core'],
      alpha: (u) => {
        if (u > 0.96) return 0;
        if (flat) return u > 0.90 ? 0 : 1;
        return u < 0.14 ? u / 0.14 : u > 0.74 ? clamp01(1 - (u - 0.74) / 0.22) : 0.88;
      },
      glow: soft ? 0.55 * Math.min(pulseAmp, 1.5) : 0, segments: 18,
    });
  }

  // =========================================================================
  // 3. HEXED POCKET WATCH (ornate bezel, crown, bow, 12 ticks, stalling hand)
  // =========================================================================

  const caseOutline = Array.from({ length: 36 }, (_, j): [number, number] => {
    const a = TAU * j / 36;
    return [0.554 * Math.cos(a), 0.554 * Math.sin(a)];
  });
  fx.mesh({
    name: 'watch', dur: DURATION, pos: [0, BACK, HUB],
    geometry: { kind: 'extrude', outline: caseOutline, depth: 0.2, bevel: 0.036 },
    size: u => watchQuad * bodySize(u), alpha: bodyAlpha,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.32, fallback: 'none',
  });
  fx.shape(pocketWatch, {
    name: 'watch', dur: DURATION, facing: 'upright',
    pos: watchPos,
    size: (u) => watchQuad * bodySize(u),
    rot: (u) => {
      if (calm) return -0.04;
      const { pulse } = stallKinematics(u, secStart, jerkRad, tries, calm);
      return -0.04 + 0.055 * pulse * Math.sin(u * 42);
    },
    alpha: bodyAlpha,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.24 * Math.min(pulseAmp, 1.5) : 0,
    p: {
      secAng: (u) => stallKinematics(u, secStart, jerkRad, tries, calm).secAng,
      secStart,
      pulse: (u) => stallKinematics(u, secStart, jerkRad, tries, calm).pulse * Math.min(pulseAmp, 1.5),
      crack,
      crackGrow: (u) => ease.outCubic(clamp01((u - 0.12) / 0.42)),
      lightBg,
    },
  });

  // =========================================================================
  // 4. SILVER FREEZE-PULSE RINGS (expanding from the dial on each stall beat!)
  // =========================================================================

  const beatCount = calm ? 1 : tries;
  const span = 0.62;
  const beatDur = span / tries;
  for (let i = 0; i < beatCount; i += 1) {
    const startAt = DURATION * (0.20 + i * beatDur + (i === 0 ? beatDur * 0.34 : beatDur * 0.26));
    const ringDur = Math.min(0.40, DURATION * 0.90 - startAt);
    if (ringDur > 0.08) {
      const ringSize = S * (0.96 + 0.38 * pulseAmp) * (1 + i * 0.06);
      if (flat) {
        fx.shape(solidRing, {
          name: 'freezePulse', at: startAt, dur: ringDur, size: ringSize,
          facing: 'upright', pos: u => [0, HUB, -BACK + S * (0.15 + 0.18 * u)],
          color: i % 2 === 0 ? 'accent' : 'primary', color2: 'core', glow: 0,
          p: {
            radius: ramp(0.18, 0.88, ease.outCubic),
            width: keys([0, 0.085 * chunk], [0.62, 0.032 * chunk], [0.78, 0]),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'freezePulse', at: startAt, dur: ringDur, size: ringSize,
          facing: 'upright', pos: u => [0, HUB, -BACK + S * (0.15 + 0.18 * u)],
          color: i % 2 === 0 ? 'accent' : 'primary', color2: 'core',
          glow: 0.82 * Math.min(pulseAmp, 1.6),
          alpha: keys([0, 0], [0.14, 0.78 * Math.min(pulseAmp, 1.4)], [0.92, 0]),
          p: { radius: ramp(0.18, 0.88, ease.outCubic), width: ramp(0.095, 0.022, ease.out), bloom: 0.82 },
        });
      }
    }
  }

  // =========================================================================
  // 5. CRYSTALLINE GLINTS (flashing around bezel) & FALLING BRASS/GLASS SHARDS
  // =========================================================================

  if (fx.p.glintCount > 0) {
    fx.sprites({
      name: 'glints', at: 0.16, sprite: 'spark', count: fx.p.glintCount * k, emit: 0.56, life: [0.28, 0.44],
      from: { shape: 'ring', at: [0, HUB], r: S * (0.58 + 0.24 * reach) },
      depthOffset: p => -BACK + S * (0.15 + 0.45 * (p.r[3] - 0.5)),
      dir: Math.PI / 2, spread: calm ? 0.4 : 1.6, speed: [0.35 * S, 0.95 * S], gravity: -0.95, drag: 0.5,
      size: [0.068 * Math.sqrt(S), 0.125 * Math.sqrt(S)], aspect: [1.1, 1.8],
      sizeOver: partSizeOver, alphaOver: partAlphaOver,
      color: ['core', 'accent', 'primary'], glow: 0.9 * Math.min(pulseAmp, 1.5),
    });
  }

  if (fx.p.shardCount > 0) {
    fx.sprites({
      name: 'shards', at: 0.22, sprite: 'shard', count: fx.p.shardCount * k, emit: 0.48, life: [0.34, 0.50],
      from: { shape: 'disc', at: [0, HUB], r: S * 0.55 },
      depthOffset: p => -BACK + S * (0.14 + 0.58 * p.u * p.r[3]),
      dir: Math.PI / 2, spread: calm ? 0.5 : 1.55, speed: [0.85 * S, 1.85 * S], gravity: 4.2, drag: 0.65,
      size: [0.056 * Math.sqrt(S), 0.098 * Math.sqrt(S)],
      sizeOver: partSizeOver, alphaOver: partAlphaOver,
      color: ['accent', 'secondary', 'core'], glow: 0.72,
    });
  }

  // =========================================================================
  // 6. LIGHT, CAMERA FEEL & TIMED SOUNDS
  // =========================================================================

  fx.light({
    name: 'light', dur: DURATION * 0.92, color: 'accent', pos: [0, HUB],
    intensity: (u) => {
      const { pulse } = stallKinematics(u, secStart, jerkRad, tries, calm);
      return (0.28 + 0.75 * pulse) * Math.min(pulseAmp, 1.6) * (u > 0.76 ? clamp01(1 - (u - 0.76) / 0.24) : 1);
    },
    radius: S * (1.8 + 0.8 * pulseAmp),
  });

  fx.feel({ at: 0.28, shake: 0.06 * Math.min(pulseAmp, 1.6), hitstop: calm ? 0 : 28, zoom: 0.018 });
  fx.sound('pop', { at: 0.02, volume: 0.36, pitch: 1.35 });
  fx.sound('zap', { at: 0.28, volume: 0.48, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.56, volume: 0.42, pitch: 1.1 });
  fx.sound('shield', { at: 0.84, volume: 0.46, pitch: 0.86 });
}

export default defineEffect({
  id: 'debuff.stopped-pocket-watch-hex',
  title: 'Stopped Pocket Watch Hex',
  category: 'debuff',
  source: 'stopped-pocket-watch-hex/hexed-watch-second-hand-stall',
  use: 'An ornate pocket watch jerks its second hand forward and stalls mid-tick while silver freeze-pulses, hairline cracks and a clockwork seal lock shut; play when inflicting time-stop or slow debuffs.',
  find: {
    en: ['pocket watch', 'time stop', 'stasis hex', 'frozen clock', 'second hand stall', 'clockwork curse', 'time debuff', 'freeze pulse'],
    zh: ['停摆怀表', '时间静止', '时停诅咒', '秒针卡顿', '钟表封印', '冰冻脉冲'],
  },
  events: ['spell.cast', 'attack.warning', 'hit.blocked'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [0, HUB],
  kind: 'orbit', objects: ['watch', 'stasisSeal'],
  extentMax: 4.4,
  elemental: true,
  params: {
    handJerkDistance: {
      default: 1.0, min: 0.35, max: 2.0,
      about: 'How far the thin second hand jerks forward on each stalled tick attempt before locking.',
    },
    freezePulse: {
      default: 1.0, min: 0.3, max: 2.0,
      about: 'Strength and reach of the silver stasis light pulsing from the dial on each failed tick.',
    },
    glintCount: {
      default: 14, min: 0, max: 32,
      about: 'Crystalline time-freeze glints flashing around the watch bezel and glass; 0 for none.',
    },
    watchScale: {
      default: 1.42, min: 0.85, max: 1.95,
      about: 'Size of the ornate pocket watch and outer clockwork stasis seal, in units.',
    },
    stallTries: {
      default: 3, min: 2, max: 4,
      about: 'Number of jerky tick-and-stall attempts and freeze pulses before lock; rounded to a whole number.',
    },
    crackStrength: {
      default: 1.0, min: 0.25, max: 2.0,
      about: 'Prominence and length of the hairline hex cracks radiating from the central jewel pin.',
    },
    sealReach: {
      default: 1.0, min: 0.55, max: 1.55,
      about: 'Outer radius of the notched clockwork stasis seal and snare arcs framing the watch.',
    },
    shardCount: {
      default: 14, min: 0, max: 32,
      about: 'Tiny fractured brass and glass flecks jarred loose and falling under gravity; 0 for none.',
    },
  },
  variants: {
    silverStasis: {
      about: 'Antique brass-and-silver timepiece locking under cold moonlight pulses, crisp glints and fine cracks.',
      colors: ['#c7d2fe', '#b08948', '#f8fafc'],
      params: { freezePulse: 1.55, crackStrength: 1.35, stallTries: 3, glintCount: 20 },
    },
    amethystCurse: {
      about: 'Violent violet-crimson hex cracking wide across the crystal with four sharp hand jerks and heavy shards.',
      colors: ['#c084fc', '#4c1d95', '#f472b6'],
      speed: 1.2,
      params: { stallTries: 4, handJerkDistance: 1.85, crackStrength: 1.85, sealReach: 1.4, shardCount: 28 },
    },
    frostDial: {
      about: 'Glacial ice-blue pocket watch freezing slowly with delicate sparkling frost glints and no shards.',
      colors: ['#7dd3fc', '#334155', '#e0f2fe'],
      speed: 0.82,
      params: { freezePulse: 1.4, handJerkDistance: 0.65, glintCount: 28, shardCount: 0 },
    },
    tarnishedFob: {
      about: 'Compact weathered copper fob watch seizing quickly with a tight seal and gentle double stall.',
      colors: ['#d97706', '#78350f', '#fef08a'],
      params: { watchScale: 0.96, sealReach: 0.72, crackStrength: 0.55, stallTries: 2, glintCount: 8 },
    },
    chronoSeal: {
      about: 'Pure emerald-and-gold clockwork stasis seal and pulse rings snapping shut without the watch body.',
      colors: ['#34d399', '#065f46', '#fef08a'],
      params: { sealReach: 1.35, freezePulse: 1.7, glintCount: 22 },
      parts: { watch: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
