import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { speechBubble, speechBubbleSolids, speechDots } from '../../shapes/ui-speech-bubble-pop-in.ts';

type Params = 'puffSize' | 'wobbleSpeed' | 'squashAmount' | 'tailLength' | 'bubbleWidth' | 'dotBounce' | 'puffs' | 'sparkles';

const DURATION = 1.15;
const ROOM = 1.22;
const UP = Math.PI / 2;

/** Elastic pop-in and gumdrop-squish exit envelope for the speech bubble (0 at start, 1 held, 0 by u = 0.92). */
function bubbleScale(u: number, calm: boolean): number {
  if (u < 0.24) {
    const t = u / 0.24;
    return 0.1 + 0.9 * (calm ? ease.outCubic(t) : ease.outBack(t));
  }
  if (u < 0.70) return 1;
  if (u < 0.94) {
    const t = (u - 0.70) / 0.24;
    // Brief pre-squish swell then shrink smoothly to 0 well before the last stepped frame.
    if (!calm && t < 0.2) return 1 + 0.06 * ease.out(t / 0.2);
    const e = calm ? t : (t - 0.2) / 0.8;
    return (calm ? 1 : 1.06) * (1 - ease.in(clamp01(e)));
  }
  return 0;
}

/** Damped marshmallow squash-and-stretch factor (>0 means wider & flatter, <0 means taller & narrower). */
function bubbleSquash(u: number, amount: number, calm: boolean): number {
  if (calm) return 0;
  let sq = 0;
  if (u < 0.58) {
    const t = u / 0.58;
    sq += -Math.sin(t * Math.PI * 3.0 + 0.35) * Math.exp(-t * 4.2) * 0.24 * amount;
  }
  if (u >= 0.68 && u < 0.90) {
    const t = (u - 0.68) / 0.22;
    sq += Math.sin(t * Math.PI) * 0.22 * amount;
  }
  return sq;
}

/** Per-dot pop scale: staggered elastic arrival, crisp hold, quick clean pop-out before bubble exit. */
function dotScale(u: number, start: number, outAt: number, calm: boolean): number {
  if (u < start || u >= outAt + 0.08) return 0;
  if (u < start + 0.1) {
    const t = (u - start) / 0.1;
    return calm ? ease.outCubic(t) : ease.outBack(t);
  }
  if (u > outAt) {
    return 1 - ease.in((u - outAt) / 0.08);
  }
  return 1;
}

/** Per-dot cheerful hop offset in quad uv units. */
function dotHop(u: number, start: number, amp: number, calm: boolean): number {
  if (calm || u < start || u > start + 0.22) return 0;
  const t = (u - start) / 0.22;
  return Math.sin(t * Math.PI) * 0.22 * amp;
}

/** Both full and reduced-motion versions share one builder; `calm` removes overshoot bounce and wobble while keeping the pop legible. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.puffSize;
  const W = fx.p.bubbleWidth;
  const squash = fx.p.squashAmount;
  const wobSpeed = fx.p.wobbleSpeed;
  const tail = fx.p.tailLength;
  const dotBounce = fx.p.dotBounce;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // The bubble rises gently from just above the speaker [0, 0.14 * S] toward [0, 0.68 * S]. The solid meshes
  // follow the same ease with lift and drag, so the face card and its 3D cushion stay locked together.
  const RISE_K = 14;
  const RISE = 0.54 * S;
  const riseY = (u: number): number => S * 0.14 + RISE * (1 - Math.exp(-RISE_K * clamp01(u) * DURATION));

  // Plump cushion quad geometry.
  const baseQuadW = S * (0.88 + 0.36 * W);
  const baseQuadH = S * (1.06 + 0.1 * tail);
  const halfW = Math.min(0.72, 0.44 + 0.18 * W);
  const halfH = 0.50;
  const tailUv = 0.15 + 0.17 * tail;

  // Solid 3D marshmallow cushion and curved tail behind the painted face, in effect units at full scale.
  const solids = speechBubbleSolids(S, W, tail);
  const meshScale = (u: number): number => {
    const sc = bubbleScale(u, calm);
    if (sc <= 0.001) return 0;
    const sq = bubbleSquash(u, squash, calm);
    return sc * (sq > 0 ? Math.max(0.45, 1 - sq * 0.85) : 1 + sq);
  };
  const cardZ = (u: number): number => 0.5 * solids.depth * meshScale(u) + 0.025;
  const dotsZ = (u: number): number => cardZ(u) + 0.04;
  const bubbleAlpha = flat ? (u: number) => (u < 0.94 ? 1 : 0) : keys([0, 0.4], [0.06, 1], [0.88, 1], [0.94, 0]);

  const sizeW = (u: number): number => {
    const sc = bubbleScale(u, calm);
    if (sc <= 0.001) return 0;
    const sq = bubbleSquash(u, squash, calm);
    return baseQuadW * sc * (1 + sq);
  };
  const sizeH = (u: number): number => {
    const sc = bubbleScale(u, calm);
    if (sc <= 0.001) return 0;
    const sq = bubbleSquash(u, squash, calm);
    return baseQuadH * sc * Math.max(0.45, 1 - sq * 0.85);
  };

  // ---- 1. Plump Marshmallow Speech Bubble & Curved Tail
  const gloss = soft && fx.look.backdrop === 'light' ? 0 : 1;
  fx.mesh({
    name: 'bubble',
    geometry: solids.body,
    pos: [0, 0, 0.14 * S],
    lift: RISE * RISE_K,
    drag: RISE_K,
    size: meshScale,
    alpha: bubbleAlpha,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.55,
    emissive: soft ? 0.45 : 0.12,
    fallback: 'none',
  });
  fx.mesh({
    name: 'bubble',
    geometry: solids.tail,
    pos: [0, 0, 0.14 * S],
    lift: RISE * RISE_K,
    drag: RISE_K,
    size: meshScale,
    alpha: bubbleAlpha,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.45,
    emissive: soft ? 0.4 : 0.1,
    fallback: 'none',
  });
  fx.shape(speechBubble, {
    name: 'bubble',
    pos: (u) => [0, riseY(u), cardZ(u)],
    facing: 'upright',
    size: [sizeW, sizeH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.55 : 0.12,
    alpha: bubbleAlpha,
    p: {
      halfW,
      halfH,
      wobble: (u) => (calm ? 0.006 : 0.072 * Math.sqrt(squash)) * Math.max(0, 1 - ease.out(clamp01(u / 0.45))),
      wobbleFreq: 1.4 + 2.2 * wobSpeed,
      tail: tailUv,
      phase,
      solid: flat ? 1 : 0,
      gloss,
    },
  });

  // Warm pop-in glow light attached to the bubble part.
  fx.light({
    name: 'bubble',
    pos: [0, 0.65 * S],
    color: 'primary',
    intensity: keys([0, 0.1], [0.18, 0.85], [0.70, 0.55], [0.90, 0]),
    radius: S * 3.0,
  });

  // ---- 2. Three Bold Cheerful Typing Dots popping in sequentially inside the cushion
  if (dotBounce > 0) {
    const dotScaleFactor = 0.68 + 0.32 * Math.min(2, dotBounce);
    const dotQuadW = baseQuadW * halfW * 0.94;
    const dotQuadH = baseQuadH * halfH * 0.86;
    const hopAmp = Math.min(1.6, dotBounce);

    fx.shape(speechDots, {
      name: 'dots',
      pos: (u) => [0, riseY(u) + sizeH(u) * 0.12, dotsZ(u)],
      facing: 'upright',
      size: [
        (u) => dotQuadW * (bubbleScale(u, calm) > 0.01 ? 1 + bubbleSquash(u, squash, calm) * 0.6 : 0),
        (u) => dotQuadH * (bubbleScale(u, calm) > 0.01 ? Math.max(0.5, 1 - bubbleSquash(u, squash, calm) * 0.5) : 0),
      ],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.72 : 0.15,
      alpha: flat ? (u) => (u > 0.16 && u < 0.82 ? 1 : 0) : keys([0, 0], [0.17, 1], [0.78, 1], [0.83, 0]),
      p: {
        spacing: 0.72,
        radius: 0.265 * dotScaleFactor,
        d0: (u) => dotScale(u, 0.17, 0.7, calm),
        d1: (u) => dotScale(u, 0.24, 0.72, calm),
        d2: (u) => dotScale(u, 0.31, 0.74, calm),
        h0: (u) => dotHop(u, 0.17, hopAmp, calm),
        h1: (u) => dotHop(u, 0.24, hopAmp, calm),
        h2: (u) => dotHop(u, 0.31, hopAmp, calm),
        solid: flat ? 1 : 0,
        gloss,
      },
    });
  }

  // ---- 3. Crisp Expanding Pop-In Ring as the bubble inflates
  const ringSize = Math.max(baseQuadW, baseQuadH) * (flat ? 1.05 : 1.05 * ROOM);
  const ringScale = flat ? 1 : 1 / ROOM;
  if (flat) {
    fx.shape(solidRing, {
      name: 'popRing',
      at: 0.04,
      dur: 0.36,
      pos: [0, 0.68 * S, 0.04],
      facing: 'upright',
      size: ringSize,
      color: 'accent',
      color2: 'accent',
      color3: 'primary',
      glow: 0,
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.115 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'popRing',
      at: 0.04,
      dur: 0.38,
      pos: [0, 0.68 * S, 0.04],
      facing: 'upright',
      size: ringSize,
      color: 'accent',
      color2: 'accent',
      color3: 'primary',
      glow: 0.85,
      alpha: fall(0.24, ease.out),
      p: {
        radius: ramp(0.18 * ringScale, 0.92 * ringScale, ease.outCubic),
        width: ramp(0.15 * ringScale, 0.03 * ringScale, ease.out),
      },
    });
  }

  // ---- 4. Soft Buoyant Marshmallow / Steam Puffs rising gently off the upper shoulders (leaving the speech tail crisp)
  if (fx.p.puffs > 0) {
    const puffCount = fx.p.puffs * k;
    const puffSizeOver = pix ? keys([0, 0.35], [0.22, 1], [0.72, 0.85], [1, 0]) : bump(0.32);
    const puffAlphaOver = pix ? undefined : fade(0.12, 0.45);
    const puffArc = { shape: 'arc' as const, r: S * (0.48 + 0.16 * W), a0: 0.25, a1: Math.PI - 0.25, at: [0, 0.64 * S] as const };
    fx.sprites({
      name: 'puffs',
      at: 0.04,
      sprite: 'puff',
      count: puffCount * 0.65,
      emit: 0.24,
      life: [0.34, 0.56],
      from: puffArc,
      dir: UP,
      spread: 0.85,
      speed: [0.28 * S, 0.68 * S],
      gravity: -1.25 * S,
      drag: 2.3,
      size: [0.11 * S, 0.17 * S],
      sizeOver: puffSizeOver,
      alpha: soft ? 0.68 : 1,
      alphaOver: puffAlphaOver,
      wobble: calm ? { amp: 0.02, freq: 0.7 } : { amp: 0.08, freq: 1.3 },
      color: ['accent', 'secondary', 'primary'],
      glow: soft ? 0.5 : 0.05,
      depthOffset: (p) => (p.r[3] - 0.45) * S * (0.55 + 0.9 * p.u),
    });
    fx.sprites({
      name: 'puffs',
      at: 0.06,
      sprite: 'mote',
      count: puffCount * 0.35,
      emit: 0.24,
      life: [0.3, 0.5],
      from: puffArc,
      dir: UP,
      spread: 1.0,
      speed: [0.22 * S, 0.58 * S],
      gravity: -1.45 * S,
      drag: 2.1,
      size: [0.065 * S, 0.105 * S],
      sizeOver: puffSizeOver,
      alphaOver: puffAlphaOver,
      wobble: calm ? { amp: 0.015, freq: 0.6 } : { amp: 0.07, freq: 1.2 },
      color: ['accent', 'primary'],
      glow: soft ? 0.78 : 0.15,
      depthOffset: (p) => (p.r[3] - 0.45) * S * (0.5 + 0.85 * p.u),
    });
  }

  // ---- 5. Cheerful Pop-In Sparkles bursting off the outer bubble rim on inflation peak
  if (fx.p.sparkles > 0) {
    const sparkCount = fx.p.sparkles * k;
    const sparkSizeOver = pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.8], [1, 0]) : fall(0.35);
    const sparkAlphaOver = pix ? undefined : fade(0.06, 0.42);
    const rimRing = { shape: 'ring' as const, r: S * (0.56 + 0.18 * W), at: [0, 0.74 * S] as const };
    fx.sprites({
      name: 'sparkles',
      at: 0.12,
      sprite: 'flare',
      count: sparkCount * 0.6,
      emit: 0.08,
      life: [0.28, 0.48],
      from: rimRing,
      speed: [0.95 * S, 2.0 * S],
      gravity: 2.1 * S,
      drag: 3.6,
      size: [0.125 * S, 0.195 * S],
      sizeOver: pix ? keys([0, 0.35], [0.25, 1], [0.75, 0.85], [1, 0]) : bump(0.3),
      alphaOver: sparkAlphaOver,
      spin: calm ? 0 : [-3, 3],
      color: ['accent', 'accent', 'core'],
      glow: soft ? 0.95 : 0.2,
      depthOffset: (p) => (p.r[3] - 0.45) * S * (0.5 + 1.1 * p.u),
    });
    fx.sprites({
      name: 'sparkles',
      at: 0.13,
      sprite: 'spark',
      count: sparkCount * 0.4,
      emit: 0.06,
      life: [0.2, 0.36],
      from: rimRing,
      speed: [1.6 * S, 2.9 * S],
      gravity: 2.6 * S,
      drag: 4.4,
      size: [0.058 * S, 0.09 * S],
      aspect: [2.0, 3.2],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['accent', 'core'],
      glow: soft ? 1 : 0.2,
      depthOffset: (p) => (p.r[3] - 0.45) * S * (0.45 + 1.0 * p.u),
    });
  }

  // ---- Audio and subtle camera punch
  fx.sound('pop', { volume: 0.65, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.2, volume: 0.42, pitch: 1.15 });
  fx.sound('pop', { at: 0.84, volume: 0.32, pitch: 0.84 });
  if (!calm) {
    fx.feel({ at: 0.12, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'ui.speech-bubble-pop-in',
  title: 'Speech Bubble Pop-In',
  category: 'ui',
  use: 'A plump marshmallow speech bubble swells into view above a character with wobbling edges, elastic squash and hopping typing dots, then squishes cleanly away.',
  find: {
    en: ['speech bubble', 'pop in', 'dialogue bubble', 'chat bubble', 'cartoon speech', 'emote bubble', 'typing dots', 'marshmallow bubble'],
    zh: ['气泡框', '对话框弹出', '气泡弹出', '漫画气泡', '聊天泡泡'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0, 0.8],
  extentMax: 3.4,
  kind: 'deform',
  objects: ['bubble', 'dots'],
  elemental: true,
  source: 'speech-bubble-pop-in/marshmallow-puff-inflate',
  params: {
    puffSize: { default: 1.15, min: 0.65, max: 1.6, about: 'Overall size of the inflating marshmallow speech bubble and its tail, in units.' },
    wobbleSpeed: { default: 1, min: 0.3, max: 2.2, about: 'How rapidly the marshmallow bubble edges ripple and wobble while inflating.' },
    squashAmount: { default: 1, min: 0.25, max: 2, about: 'Strength of the elastic squash-and-stretch bounce as the bubble inflates and settles.' },
    tailLength: { default: 1, min: 0.4, max: 1.7, about: 'Length and prominence of the curved speech tail pointing toward the speaker.' },
    bubbleWidth: { default: 1.25, min: 0.9, max: 1.65, about: 'Horizontal width ratio of the rounded bubble cushion: 0.9 is nearly round, 1.65 a wide dialogue pill.' },
    dotBounce: { default: 1, min: 0, max: 2, about: 'Size and hop height of the three typing dots inside the bubble; 0 for none.' },
    puffs: { default: 10, min: 0, max: 24, about: 'Soft buoyant steam puffs rising around the inflating bubble; 0 for none.' },
    sparkles: { default: 10, min: 0, max: 24, about: 'Cheerful pop-in sparkles bursting off the bubble rim; 0 for none.' },
  },
  variants: {
    thought: {
      about: 'A dreamy lavender thought bubble: round cushion, gentle slow wobble, tall buoyant puffs and no pop ring.',
      colors: ['#c6b8ff', '#6a5acd', '#ffd8f0'],
      speed: 0.78,
      params: { bubbleWidth: 1, squashAmount: 0.55, puffs: 20, sparkles: 6 },
      parts: { popRing: { off: true } },
    },
    shout: {
      about: 'An energetic coral-gold exclamation pop: wide, snappy high-squash bubble with big hopping dots and dense sparkles.',
      colors: ['#ff6b4a', '#c92a42', '#ffe047'],
      speed: 1.25,
      shake: 1.5,
      params: { puffSize: 1.4, bubbleWidth: 1.5, squashAmount: 1.8, wobbleSpeed: 1.8, dotBounce: 1.6, sparkles: 22 },
    },
    whisper: {
      about: 'A tiny quiet mint bubble for a soft aside: compact, steady, with petite dots and no rim sparkles.',
      colors: ['#7ce8c8', '#2a8c7c', '#e0fff6'],
      volume: 0.55,
      params: { puffSize: 0.72, squashAmount: 0.4, wobbleSpeed: 0.5, dotBounce: 0.65, puffs: 4, sparkles: 0 },
      parts: { sparkles: { off: true } },
    },
    blank: {
      about: 'A clean golden-cream speech frame ready for custom text: wide cushion with the typing dots switched off.',
      colors: ['#ffd97d', '#c9882a', '#fff6d6'],
      params: { puffSize: 1.25, bubbleWidth: 1.55, dotBounce: 0, puffs: 8 },
      parts: { dots: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
