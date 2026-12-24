import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { questionMark } from '../../shapes/question-mark.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'size' | 'hold' | 'rise' | 'tilt' | 'droop' | 'dots' | 'aura';

/** Total effect length, in seconds. */
const DURATION = 1.4;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * Soft and slow on purpose: the question mark rises gently from the head, looks left and right (held steady in
 * `calm`), puffs small dots beside it, holds, droops a little, and fades cleanly away.
 */
function buildLost(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const rise = fx.p.rise;
  const tilt = calm ? 0 : fx.p.tilt;
  const droopDist = fx.p.droop;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solidFlag = flat ? 1 : 0;
  const glowAmt = flat ? 0 : 0.85;

  // Timeline driven by the `hold` parameter inside the 1.4 s window:
  //   0 .. riseEnd     : slow rise from the head
  //   riseEnd .. holdEnd: hold and tilt left then right as if looking around
  //   holdEnd .. markDur: gentle droop and fade out
  const riseEnd = 0.34;
  const holdEnd = Math.min(1.12, riseEnd + fx.p.hold);
  const markDur = Math.min(1.32, holdEnd + 0.4);
  const uRise = riseEnd / markDur;
  const uHold = holdEnd / markDur;
  // Pick a seeded initial look direction (left or right first) so plays feel natural and varied.
  const firstDir = fx.rand.sign();
  const droopDir = -firstDir;

  // Smooth tilt over the mark's life: upright while rising, looks clearly one way then the other during hold, slumps at end.
  const rotAt = (u: number): number => {
    if (u <= uRise * 0.65) return 0;
    if (u <= uHold) {
      const w = clamp01((u - uRise * 0.65) / Math.max(0.05, uHold - uRise * 0.65));
      const raw = Math.sin(w * Math.PI * 2);
      // Slightly broader peaks so the left-look and right-look both hold a readable beat.
      const shaped = Math.sign(raw) * Math.abs(raw) ** 0.72;
      return firstDir * tilt * shaped;
    }
    const d = ease.inOut(clamp01((u - uHold) / Math.max(0.05, 1 - uHold)));
    return droopDir * (tilt * 0.65 + 0.14) * d;
  };

  // Position of the question mark over its life: rises slowly from head, sways slightly with tilt, droops at end.
  const posAt = (u: number): Vec2 => {
    const startY = 0.24 * S;
    let y: number;
    if (u < uRise) {
      y = startY + (rise - startY) * ease.outCubic(clamp01(u / uRise));
    } else if (u <= uHold) {
      const w = clamp01((u - uRise) / Math.max(0.05, uHold - uRise));
      // Very gentle hover breath during hold.
      y = rise + 0.04 * S * Math.sin(w * Math.PI);
    } else {
      const d = ease.in(clamp01((u - uHold) / Math.max(0.05, 1 - uHold)));
      y = rise - droopDist * d;
    }
    const swayX = -Math.sin(rotAt(u)) * 0.14 * S;
    return [swayX, y];
  };

  // Droop shape warp 0..1 during the final third.
  const droopCurve = (u: number): number => {
    if (u <= uHold) return 0;
    return ease.inOut(clamp01((u - uHold) / Math.max(0.05, 1 - uHold)));
  };

  // ---- 1. Soft backing thought aura behind the question mark (0 for none).
  if (fx.p.aura > 0.02) {
    const auraScale = 0.88 * S * Math.sqrt(fx.p.aura) * Math.min(1.2, k);
    if (soft) {
      fx.shape(glow, {
        name: 'aura', dur: markDur, pos: posAt,
        size: (u) => {
          const grow = u < uRise ? 0.4 + 0.6 * ease.outCubic(u / uRise) : 1;
          const shrink = u > uHold ? 1 - 0.35 * ease.in((u - uHold) / Math.max(0.05, 1 - uHold)) : 1;
          return auraScale * grow * shrink;
        },
        color: 'secondary', color2: 'primary',
        alpha: (u) => {
          const peak = Math.min(0.62, 0.42 * fx.p.aura);
          if (u < uRise) return peak * ease.out(u / uRise);
          if (u <= uHold) return peak * (0.9 + 0.1 * Math.sin(((u - uRise) / Math.max(0.05, uHold - uRise)) * Math.PI));
          return peak * (1 - ease.out((u - uHold) / Math.max(0.05, 1 - uHold)));
        },
        glow: 0.72, p: { power: 1.9 },
      });
    } else {
      // Flat/pixel themes: a crisp, soft-paced thought-ring framing the outside of the mark as it reaches peak.
      const ringW = Math.min(0.15, 0.11 * Math.sqrt(fx.p.aura));
      fx.shape(solidRing, {
        name: 'aura', at: 0.14, dur: Math.min(0.46, markDur * 0.42), pos: [0, rise],
        size: auraScale * 1.04,
        color: 'secondary', color2: 'accent',
        alpha: 1, glow: 0,
        p: {
          radius: keys([0, 0.56], [0.55, 0.8], [1, 0.92]),
          width: keys([0, 0.03], [0.22, ringW], [0.68, ringW * 0.6], [1, 0]),
        },
      });
    }
  }

  // ---- 2. Main rising, tilting, drooping question mark.
  const markQuad = 0.88 * S * Math.min(1.25, k);
  fx.shape(questionMark, {
    name: 'mark', dur: markDur, pos: posAt, rot: rotAt,
    size: (u) => {
      if (u < uRise) {
        return markQuad * (flat ? 0.25 + 0.75 * ease.outCubic(u / uRise) : 0.38 + 0.62 * ease.outCubic(u / uRise));
      }
      if (u <= uHold) return markQuad;
      const d = clamp01((u - uHold) / Math.max(0.05, 1 - uHold));
      return flat ? markQuad * (1 - ease.inCubic(d)) : markQuad * (1 - 0.18 * ease.in(d));
    },
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat
      ? 1
      : (u) => {
        if (u < uRise * 0.75) return ease.out(u / (uRise * 0.75));
        if (u <= uHold) return 1;
        return 1 - ease.inOut(clamp01((u - uHold) / Math.max(0.05, 1 - uHold)));
      },
    glow: glowAmt,
    p: {
      thick: flat
        ? (u) => {
          const d = u > uHold ? clamp01((u - uHold) / Math.max(0.05, 1 - uHold)) : 0;
          return 0.12 * (1 - 0.5 * ease.in(d));
        }
        : 0.115,
      droop: droopCurve,
      bloom: 0.9,
      solid: solidFlag,
    },
  });

  // ---- 3. Small puff of curiosity dots emerging beside the question mark (left and right sides).
  if (fx.p.dots >= 1) {
    const dotCount = fx.p.dots * n;
    const dotLifeMax = Math.min(0.68, markDur - 0.24);
    const dotLifeMin = Math.min(0.42, dotLifeMax * 0.7);
    const puffY = rise * 0.96;
    const sideOffset = 0.56 * S;
    const dotScale = Math.sqrt(S) / (flat ? Math.sqrt(fx.look.chunk) : 1);
    const dotSize: readonly [number, number] = [0.064 * dotScale, 0.105 * dotScale];
    const dotSizeOver = flat
      ? keys([0, 0.25], [0.22, 1], [0.72, 0.8], [1, 0])
      : keys([0, 0.25], [0.2, 1], [0.72, 0.78], [1, 0.2]);
    const dotAlphaOver = flat ? undefined : fade(0.18, 0.42);

    // Right-side puff of curiosity dots drifting gently out and buoyantly up.
    fx.sprites({
      name: 'dots', sprite: 'mote', at: 0.16, count: dotCount * 0.5, emit: 0.22,
      life: [dotLifeMin, dotLifeMax],
      from: { shape: 'disc', r: 0.14 * S, at: [sideOffset, puffY] },
      dir: 0.32, spread: 1.05, speed: [0.45 * S, 0.95 * S], drag: 2.1, gravity: -0.95,
      size: dotSize, sizeOver: dotSizeOver, alphaOver: dotAlphaOver,
      wobble: calm ? undefined : { amp: 0.04, freq: 1.6 },
      color: ['accent', 'accent', 'secondary'],
      glow: glowAmt,
    });
    // Left-side puff of curiosity dots mirroring gently on the other side.
    fx.sprites({
      name: 'dots', sprite: 'mote', at: 0.22, count: dotCount * 0.5, emit: 0.22,
      life: [dotLifeMin, dotLifeMax],
      from: { shape: 'disc', r: 0.14 * S, at: [-sideOffset, puffY - 0.06 * S] },
      dir: Math.PI - 0.32, spread: 1.05, speed: [0.45 * S, 0.95 * S], drag: 2.1, gravity: -0.95,
      size: dotSize, sizeOver: dotSizeOver, alphaOver: dotAlphaOver,
      wobble: calm ? undefined : { amp: 0.04, freq: 1.5 },
      color: ['core', 'accent', 'secondary'],
      glow: glowAmt,
    });
  }

  // ---- 4. Soft settling wisps drifting gently downward as the question mark holds and droops.
  const wispAt = Math.max(0.28, riseEnd);
  const wispEmit = Math.max(0.15, holdEnd - wispAt);
  const wispLifeMax = Math.max(0.28, Math.min(0.46, DURATION - 0.06 - wispAt - wispEmit));
  const wispLifeMin = wispLifeMax * 0.65;
  fx.sprites({
    name: 'wisps', sprite: 'mote', at: wispAt, count: Math.max(4, 7 * n), emit: wispEmit,
    life: [wispLifeMin, wispLifeMax],
    from: { shape: 'ring', r: 0.52 * S, at: [0, rise - 0.08 * S] },
    dir: Math.PI / 2, spread: 2.4, speed: [0.22 * S, 0.55 * S], drag: 1.8, gravity: 2.2,
    size: [0.052 * (Math.sqrt(S) / (flat ? Math.sqrt(fx.look.chunk) : 1)), 0.084 * (Math.sqrt(S) / (flat ? Math.sqrt(fx.look.chunk) : 1))],
    sizeOver: flat ? keys([0, 0.3], [0.22, 1], [0.7, 0.75], [1, 0]) : fall(0.35),
    alphaOver: flat ? undefined : fade(0.15, 0.45),
    color: ['secondary', 'primary', 'accent'],
    glow: glowAmt * 0.8,
  });

  // ---- 5. Gentle ambient light and soft curiosity audio (no shake: soft and slow on purpose).
  fx.light({
    name: 'light', dur: markDur, pos: [0, rise], color: 'primary',
    intensity: keys([0, 0], [uRise, 0.75], [uHold, 0.65], [1, 0]),
    radius: 2.4 * S,
  });
  fx.sound('rise', { pitch: 0.86, volume: 0.42 });
  fx.sound('pop', { at: 0.2, pitch: 1.18, volume: 0.24 });
}

export default defineEffect({
  id: 'status.lost',
  title: 'Lost track',
  category: 'status',
  kind: 'glyph',
  objects: [],
  use: 'An enemy loses sight of the player and starts searching. Play it above the character\'s head.',
  find: {
    en: ['lost track', 'question mark', 'stealth lost', 'enemy searching', 'huh', 'lost sight', 'suspicious', 'curious', 'who goes there'],
    zh: ['失去目标', '问号', '搜寻', '疑惑', '潜行警戒解除', '找不到目标'],
  },
  events: ['enemy.lost'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  center: [0, 1.0],
  // At size 1.75, rise 1.7, tilt 0.55 and aura 1.8 together, the aura and tilted mark reach ~2.95 from center [0, 1].
  extentMax: 3.1,
  params: {
    size: { default: 1, min: 0.55, max: 1.75, about: 'Size of the rising question mark and its dot puff, in units.' },
    hold: { default: 0.55, min: 0.15, max: 0.85, about: 'Seconds the question mark pauses and looks around before drooping and fading.' },
    rise: { default: 1.05, min: 0.5, max: 1.7, about: 'Height above the head the question mark rises to, in units.' },
    tilt: { default: 0.38, min: 0, max: 0.55, about: 'How far the question mark tilts left and right as it looks around, in radians; 0 holds it upright.' },
    droop: { default: 0.38, min: 0.05, max: 0.65, about: 'How far the question mark slumps downward as it fades out, in units.' },
    dots: { default: 10, min: 0, max: 24, about: 'Small curiosity dots puffing out beside the question mark; 0 for none.' },
    aura: { default: 1, min: 0, max: 1.8, about: 'Strength and size of the soft thought halo behind the question mark; 0 for none.' },
  },
  variants: {
    stealth: {
      about: 'A quiet amber guard search: warm gold question mark with slow, wide head-tilts and subtle dots.',
      colors: ['#ffbe3b', '#c96f16', '#fff2a6'],
      params: { tilt: 0.44, hold: 0.72, dots: 8 },
    },
    drowsy: {
      about: 'A sleepy lavender fade: deep drooping sigh, soft glow and slow drifting motes.',
      colors: ['#b794ff', '#6546c4', '#e8d9ff'],
      speed: 0.8,
      params: { droop: 0.58, rise: 0.85, aura: 1.5 },
    },
    alertFade: {
      about: 'A tense crimson cool-down: bright orange-red mark giving up the chase with a thick puff of dots.',
      colors: ['#ff5a45', '#a81d2c', '#ffd166'],
      params: { size: 1.25, dots: 20, hold: 0.45 },
    },
    minimal: {
      about: 'A clean, compact stealth cue: small crisp question mark with no halo and only a few dots.',
      params: { size: 0.78, dots: 4, aura: 0, rise: 0.8 },
    },
    big: {
      about: 'An exaggerated cartoon search cue: oversized, deeply tilting question mark floating high with extra dots.',
      params: { size: 1.55, rise: 1.45, tilt: 0.48, dots: 18, aura: 1.4 },
    },
  },
  build(fx) {
    buildLost(fx, false);
  },
  reduced(fx) {
    buildLost(fx, true);
  },
});
