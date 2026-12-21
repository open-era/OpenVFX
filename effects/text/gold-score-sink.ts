import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { surfaceRipple, underwaterLight } from '../../shapes/gold-score-sink.ts';

type Params = 'sink' | 'textSize' | 'sway' | 'bubbles' | 'bubbleSize' | 'ripples' | 'surface' | 'glints';

const DURATION = 2.8;
// The waterline sits just above the effect origin; the score starts a little above it and plunges in.
const SURF = 0.85;
const START_Y = 1.4;
const LIFT = START_Y - SURF;
const ENTER_U = 0.22;
const PLUNGE = 0.24;
const FIT_W = 3.3;
const WAVE_CYCLES = 1.6;
const WAVE_AMP = 0.105;

/** How far the score has sunk (0 at the surface line, 1 at the full sink depth) at play fraction u. */
function sinkProgress(u: number): number {
  const x = clamp01(u);
  const plunge = PLUNGE * ease.outCubic(clamp01(x / ENTER_U));
  const rest = (1 - PLUNGE) * clamp01((x - ENTER_U) / (1 - ENTER_U));
  return plunge + rest;
}

/** Play fraction at which the score's centre crosses the waterline. */
function entryFraction(sink: number): number {
  const f = clamp01(LIFT / Math.max(0.05, sink));
  if (f <= PLUNGE) return ENTER_U * (1 - Math.cbrt(Math.max(0, 1 - f / PLUNGE)));
  return ENTER_U + (1 - ENTER_U) * ((f - PLUNGE) / (1 - PLUNGE));
}

/** Split a whole count across `parts` bursts, front bursts taking the remainder. */
function spreadCount(total: number, parts: number): number[] {
  const base = Math.floor(total / parts);
  const extra = total - base * parts;
  const out: number[] = [];
  for (let i = 0; i < parts; i += 1) out.push(base + (i < extra ? 1 : 0));
  return out;
}

/** Shared builder for the normal and reduced-motion plays; `calm` stills the sway, bobbing and bubble churn. */
function make(fx: Fx<Params>, calm: boolean): void {
  const prm = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const onLight = fx.look.backdrop === 'light';
  const hot: Role = onLight ? 'gold' : 'core';

  // ---- score label and fit: a long number or a wide script shrinks to stay inside the water's width
  const label = fx.label.trim() || '1250';
  const chars = Array.from(label);
  const advLen = chars.reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 1.0 : 0.6), 0);
  const widthPerSize = 0.61 * (advLen + 0.9);
  const capSize = Math.min(prm.textSize, FIT_W / Math.max(0.2, widthPerSize));
  const textHalfW = capSize * widthPerSize * 0.5;

  // ---- seeded motion
  const swayPhase = fx.rand.angle();
  const bobPhase = fx.rand.angle();
  const wavePhase = fx.rand.angle();
  const wavePhase2 = fx.rand.angle();
  const shimmerPhase = fx.rand.angle();
  const swayAmp = prm.sway * (calm ? 0 : 1);
  const bobAmp = calm ? 0 : 0.035;
  const swayFreq = calm ? 0 : 0.85;
  const bobFreq = calm ? 0 : 1.55;
  const tiltAmp = calm ? 0 : 0.04;

  const scorePos = (u: number): readonly [number, number] => {
    const uu = clamp01(u);
    const sinkNow = prm.sink * sinkProgress(uu);
    return [
      swayAmp * Math.sin(TAU * (swayFreq * uu + swayPhase / TAU)),
      START_Y - sinkNow + bobAmp * Math.sin(TAU * (bobFreq * uu + bobPhase / TAU)),
    ];
  };
  const scoreRot = (u: number): number => tiltAmp * Math.sin(TAU * (0.7 * clamp01(u) + bobPhase / TAU));

  // ---- shared timing anchor: when the score pierces the waterline, the ripple and splash start
  const entryU = entryFraction(prm.sink);
  const entryT = entryU * DURATION;
  const b0 = Math.max(0.02, Math.min(0.90, entryU));
  const [entryX] = scorePos(entryU);

  // ---- the surface: two wavy ribbons across the waterline (body and bright crest)
  const sh = prm.surface;
  const waveT = calm ? 1.3 : 4.3;
  const waveT2 = calm ? 1.7 : 5.5;
  const waveY = (s: number, u: number, shift: number): number => {
    const env = 0.55 + 0.45 * Math.sin(Math.PI * s);
    const w1 = Math.sin(s * TAU * WAVE_CYCLES + wavePhase + shift + u * waveT);
    const w2 = 0.45 * Math.sin(s * TAU * 2.5 - wavePhase2 - shift + u * waveT2);
    return SURF + WAVE_AMP * (w1 + w2) * env * 0.72;
  };
  const waveWidth = keys([0, 0.15], [0.13, 1], [0.82, 1], [0.955, 0], [1, 0]);

  fx.ribbon({
    name: 'surface',
    dur: DURATION,
    segments: 36,
    path: (s, u) => [-sh + 2 * sh * s, waveY(s, u, 0)],
    width: (u) => 0.30 * k * waveWidth(u),
    taper: (s) => Math.sin(Math.PI * s) ** 0.55,
    color: ['secondary', 'secondary', 'secondary', 'primary', 'core', 'primary', 'secondary', 'secondary', 'secondary'],
    alpha: keys([0, 0.4], [0.06, 1], [0.83, 1], [0.95, 0], [1, 0]),
    glow: 0.5,
  });
  fx.ribbon({
    name: 'surface',
    dur: DURATION,
    segments: 36,
    path: (s, u) => [-sh + 2 * sh * s, waveY(s, u, 0.12) + 0.045],
    width: (u) => 0.115 * k * keys([0, 0.10], [0.11, 1], [0.80, 1], [0.95, 0], [1, 0])(u),
    taper: (s) => Math.sin(Math.PI * s) ** 0.7,
    color: ['accent', 'core', 'accent'],
    alpha: keys([0, 0.4], [0.06, 1], [0.82, 1], [0.94, 0], [1, 0]),
    glow: 0.85,
  });

  // ---- the underwater light bands drifting behind the score
  fx.shape(underwaterLight, {
    name: 'shimmer',
    at: 0.03,
    dur: DURATION - 0.17,
    pos: [0, SURF - 0.15 - prm.sink * 0.5],
    size: [sh * 0.94, prm.sink * 0.5 + 0.55],
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.4,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.68], [0.78, 0.62], [0.92, 0], [1, 0]),
    p: {
      count: 3,
      wobble: 0.14,
      freq: 2.4,
      drift: calm ? 0.5 : 1.4,
      width: keys([0, 0.012], [0.10, flat ? 0.048 : 0.04], [0.78, flat ? 0.048 : 0.04], [0.93, 0], [1, 0]),
      spread: 0.42,
      phase: shimmerPhase,
    },
  });

  // ---- entry ripples: flat rings spreading from where the score breaks the surface
  const ringCount = Math.max(1, Math.round(prm.ripples));
  for (let i = 0; i < ringCount; i += 1) {
    const start = entryT + i * 0.07;
    const dur = Math.min(0.82, DURATION - 0.06 - start);
    if (dur > 0.2) {
      fx.shape(surfaceRipple, {
        name: 'ripples',
        at: start,
        dur,
        pos: [entryX, SURF],
        size: [sh * 0.78, sh * 0.22],
        color: 'core',
        color2: 'accent',
        glow: flat ? 0 : 0.7,
        alpha: flat ? 1 : keys([0, 0.6], [0.1, 1], [0.76, 1], [1, 0]),
        p: {
          radius: ramp(0.14, 0.74, ease.outCubic),
          width: ramp(0.30, 0, ease.in),
          bloom: 1,
        },
      });
    }
  }

  // ---- soft glow behind the score (soft themes only)
  if (soft) {
    const hw = Math.min(1.95, textHalfW * 0.9 + 0.12);
    const hh = capSize * 0.35;
    const pop = keys([0, 0.62], [0.055, 1.05], [0.115, 1], [0.84, 1], [0.95, 0], [1, 0]);
    fx.shape(glow, {
      name: 'score',
      pos: (u) => scorePos(u),
      size: [(u) => hw * k * pop(u), (u) => hh * k * pop(u)],
      color: 'secondary',
      color2: 'gold',
      glow: 0.85,
      alpha: keys([0, 0], [0.07, 0.27], [0.80, 0.22], [0.93, 0], [1, 0]),
      p: { radius: 1, power: 1.8 },
    });
  }

  // ---- score text: an extruded deeper shadow behind the gold digits, all riding the sinking path
  const pop = keys([0, 0.62], [0.055, 1.05], [0.115, 1], [0.84, 1], [0.95, 0], [1, 0]);
  const textAlpha = flat ? 1 : keys([0, 0.35], [0.05, 1], [0.84, 1], [0.945, 0], [1, 0]);
  // In soft themes a deeper shadow copy sits just off the gold digits; flat themes ink their own outline.
  if (soft) {
    const shadowDx = 0.055 * capSize;
    const shadowDy = -0.07 * capSize;
    fx.text({
      name: 'score',
      text: label,
      dur: DURATION,
      color: 'secondary',
      size: (u) => capSize * k * pop(u),
      pos: (u) => {
        const [x, y] = scorePos(u);
        const s = pop(u);
        return [x + shadowDx * s, y + shadowDy * s];
      },
      rot: scoreRot,
      alpha: textAlpha,
    });
  }
  fx.text({
    name: 'score',
    text: label,
    dur: DURATION,
    color: 'gold',
    size: (u) => capSize * k * pop(u),
    pos: (u) => scorePos(u),
    rot: scoreRot,
    alpha: textAlpha,
  });

  // ---- bubbles: five timed bursts rising from the score as it sinks, in front of the digits
  const bubbleTotal = Math.max(0, Math.round(prm.bubbles * fx.intensity));
  const bubbleCounts = spreadCount(bubbleTotal, 5);
  const bs = prm.bubbleSize * Math.sqrt(fx.intensity);
  const bubbleSize = keys([0, 0.55], [0.14, 1], [0.80, 0.92], [1, 0]);
  for (let i = 0; i < 5; i += 1) {
    const count = bubbleCounts[i] ?? 0;
    if (count > 0) {
      const ub = b0 + (0.86 - b0) * ((i + 0.5) / 5);
      const tb = ub * DURATION;
      const rem = DURATION - tb;
      const lifeMax = Math.min(0.95, Math.max(0.12, rem * 0.94));
      const lifeMin = Math.min(lifeMax * 0.62, 0.45);
      const [bx, by] = scorePos(ub);
      fx.sprites({
        name: 'bubbles',
        at: tb,
        sprite: 'mote',
        count,
        life: [lifeMin, lifeMax],
        from: { shape: 'disc', r: 0.46 * capSize, at: [bx, by - 0.04] },
        dir: Math.PI / 2,
        spread: calm ? 0.6 : 1.0,
        speed: [0.35 * (calm ? 0.7 : 1), 1.0 * (calm ? 0.7 : 1)],
        gravity: -0.75,
        drag: 0.7,
        wobble: { amp: 0.12 * Math.sqrt(bs) * (calm ? 0.25 : 1), freq: calm ? 0.4 : 1.2 },
        size: [0.1 * bs, 0.185 * bs],
        sizeOver: bubbleSize,
        color: ['core', 'accent', 'accent', 'secondary'],
        glow: 0.9,
      });
    }
  }

  // ---- gold glints shed from the score, drifting down on a little real gravity
  const glintTotal = Math.max(0, Math.round(prm.glints * fx.intensity));
  const glintCounts = spreadCount(glintTotal, 4);
  const gs = Math.sqrt(fx.intensity);
  const glintSize = keys([0, 0.35], [0.16, 1], [0.70, 0.7], [1, 0]);
  for (let i = 0; i < 4; i += 1) {
    const count = glintCounts[i] ?? 0;
    if (count > 0) {
      const ub = b0 + (0.86 - b0) * ((i + 0.25) / 4);
      const tb = ub * DURATION;
      const rem = DURATION - tb;
      const lifeMax = Math.min(0.85, Math.max(0.12, rem * 0.94));
      const lifeMin = Math.min(lifeMax * 0.55, 0.36);
      const [gx, gy] = scorePos(ub);
      fx.sprites({
        name: 'glints',
        at: tb,
        sprite: 'flare',
        count,
        life: [lifeMin, lifeMax],
        from: { shape: 'disc', r: 0.45 * capSize, at: [gx, gy] },
        speed: [0.35, 1.05],
        gravity: 0.5,
        drag: 1.6,
        size: [0.11 * gs, 0.2 * gs],
        sizeOver: glintSize,
        rot: [0, Math.PI],
        spin: calm ? 0 : [-1.6, 1.6],
        color: [hot, 'gold', 'accent', 'secondary'],
        alphaOver: soft ? keys([0, 1], [0.72, 1], [1, 0]) : 1,
        glow: 0.95,
      });
    }
  }

  // ---- sound
  fx.sound('sparkle', { at: 0.02, pitch: 1.15, volume: 0.5 });
  fx.sound('splash', { at: entryT, pitch: 0.92, volume: 0.55 });
  fx.sound('bubble', { at: Math.min(entryT + 0.14, DURATION - 0.2), pitch: 0.85, volume: 0.4 });
}

export default defineEffect({
  id: 'text.gold-score-sink',
  title: 'Gold score text sinking underwater',
  category: 'text',
  use: 'Play when a gold score or reward number appears above water and sinks into it: a deep-sea scoring strike or a sunken reward. Pass the score as text.',
  find: {
    en: [
      'gold score text sinks underwater',
      'gold score sinking in water',
      'underwater score',
      'submerged gold numbers',
      'sinking gold text',
      'score plunges under water',
      'drowned bonus number',
    ],
    zh: ['金色分数沉入水下', '水下金色分数', '金色数字下沉', '分数沉入水中', '水下计分'],
  },
  events: ['score.gain', 'pickup.coin'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.7,
  needs: ['text'],
  kind: 'glyph',
  objects: [],
  params: {
    sink: { default: 2.4, min: 1.2, max: 3.8, about: 'How far the score sinks below where it starts, in units.' },
    textSize: { default: 1.5, min: 0.95, max: 2.0, about: 'Size of the gold score, fitted down for long numbers.' },
    sway: { default: 0.24, min: 0, max: 0.6, about: 'Sideways drift of the score as it sinks; 0 for a straight drop.' },
    bubbles: { default: 22, min: 4, max: 36, about: 'Total rising bubbles shed on the way down.' },
    bubbleSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each bubble; 1.8 is nearly twice as big.' },
    ripples: { default: 3, min: 1, max: 5, about: 'Number of rings spreading on the surface where the score enters.' },
    surface: { default: 2.0, min: 1.5, max: 2.8, about: 'Half the width of the wavy waterline, in units.' },
    glints: { default: 16, min: 2, max: 24, about: 'Total gold sparkles shed from the digits as they sink.' },
  },
  variants: {
    heavy: {
      about: 'A big jackpot score that plunges deep with wide ripples and a thick bubble trail.',
      params: { sink: 3.2, textSize: 1.8, sway: 0.14, bubbles: 30, bubbleSize: 1.35, ripples: 4, surface: 2.4, glints: 18 },
      speed: 0.92,
    },
    tiny: {
      about: 'A small, quick shallow dip for frequent small scores.',
      params: { sink: 1.35, textSize: 0.95, sway: 0.1, bubbles: 6, bubbleSize: 0.65, ripples: 2, surface: 1.5, glints: 4 },
      speed: 1.25,
    },
    deepSea: {
      about: 'A cold teal-and-blue deep-sea look that leaves the gold score glowing while the water turns icy.',
      colors: { primary: '#2ad4ff', secondary: '#1642a8', accent: '#9df6ff', core: '#e8ffff' },
      params: { sink: 3.4, textSize: 1.45, bubbles: 28, bubbleSize: 1.45, ripples: 5, surface: 2.3, glints: 16, sway: 0.32 },
      speed: 0.88,
    },
    frothy: {
      about: 'A foamy, splashy splash with many bubbles and wide rings around a modest gold number.',
      params: { sink: 2.0, textSize: 1.25, sway: 0.4, bubbles: 36, bubbleSize: 1.6, ripples: 5, surface: 2.7, glints: 6 },
      parts: { shimmer: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
