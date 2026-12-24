import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { cleaningCard, goldContactBank } from '../../shapes/tech-contact-edge-gold-wipe.ts';

type Params =
  | 'strokeSpeed'
  | 'dustCount'
  | 'bankWidth'
  | 'fingerCount'
  | 'shineGain'
  | 'cardTilt'
  | 'tarnishDepth'
  | 'lintMotes';

const UP = Math.PI / 2;
const DURATION = 1.35;

/**
 * Shared builder for both normal and reduced-motion plays.
 * In `calm` (reduced-motion) mode: the card glides smoothly without rapid bounce or spark spin,
 * glints stay calm and upright, and sounds remain intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const bankW = fx.p.bankWidth;
  const bankHalf = bankW * 0.5;
  const fingers = Math.round(fx.p.fingerCount);
  const strokeSpeed = fx.p.strokeSpeed;
  const shine = fx.p.shineGain;
  const tilt = fx.p.cardTilt;
  const tarnish = fx.p.tarnishDepth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Semantic gold contacts with rich secondary PCB/tarnish and accent wiper/glint shares.
  // Over dark backdrops `core` gives a pale bright cleared-metal stripe; over light backdrops `gold` keeps contrast crisp.
  const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';
  const seed = fx.rand.next();

  // Stroke timeline: guaranteed to sweep completely across the fingers and finish cleanly before DURATION across [0.55, 1.8].
  const strokeStart = 0.08;
  const strokeDur = Math.min(0.88, 0.58 / strokeSpeed);
  const strokeEnd = strokeStart + strokeDur;
  const commonEnd = 1.24;

  // Smooth left-to-right wipe progress 0..1 at time tSec
  const wipeAt = (tSec: number): number => {
    if (tSec <= strokeStart) return 0;
    if (tSec >= strokeEnd) return 1;
    return ease.inOut((tSec - strokeStart) / strokeDur);
  };

  // ---- 1. Gold Edge Contact Bank (`contactBank`): row of tarnished gold fingers cleared left-to-right by the stroke.
  const bankQuadW = bankHalf * 1.26;
  const bankQuadH = Math.max(0.64, bankW * 0.38);
  fx.shape(goldContactBank, {
    name: 'contactBank',
    at: 0,
    dur: commonEnd,
    pos: [0, 0],
    size: [bankQuadW, bankQuadH],
    color: 'gold',
    color2: 'secondary',
    color3: hot,
    glow: soft ? 0.45 + 0.25 * shine : 0,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.96], [0.76, 0.92], [1, 0]),
    p: {
      fingers,
      // Sweeps smoothly from -1.05 (left edge) to +1.05 (past right edge)
      wipe: (u) => -1.05 + 2.1 * wipeAt(u * commonEnd),
      tarnish,
      shine,
      scale: (u) => {
        const open = u < 0.1 ? 0.5 + 0.5 * ease.outCubic(u / 0.1) : 1;
        const close = u > 0.78 ? 1 - ease.in((u - 0.78) / 0.22) : 1;
        return open * (flat ? (close < 0.22 ? 0 : close) : 0.85 + 0.15 * close);
      },
    },
  });

  // ---- 2. Sliding Paper Cleaning Card (`wiperCard`): glides once across the gold fingers, then lifts clear.
  const cardStart = strokeStart;
  const cardDur = Math.min(commonEnd - cardStart - 0.04, strokeDur + 0.24);
  const cardQuad = Math.max(0.6, bankW * 0.36);
  fx.shape(cleaningCard, {
    name: 'wiperCard',
    at: cardStart,
    dur: cardDur,
    pos: (u) => {
      const tSec = cardStart + u * cardDur;
      const w = wipeAt(tSec);
      const x = (-1.02 + 2.04 * w) * bankHalf;
      // Presses slightly onto the gold slot during the wipe, then lifts gently free at the right edge
      const pressDip = Math.sin(w * Math.PI) * 0.06;
      const liftOff = tSec > strokeEnd ? ease.out((tSec - strokeEnd) / Math.max(0.12, cardDur - strokeDur)) * 0.24 : 0;
      return [x, bankQuadH * 0.56 - pressDip + liftOff];
    },
    size: cardQuad,
    color: 'accent',
    color2: hot,
    color3: 'secondary',
    glow: soft ? 0.55 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.96], [0.76, 0.9], [1, 0]),
    p: {
      tilt: calm ? tilt * 0.6 : tilt,
      sheen: shine,
      scale: (u) => {
        const open = u < 0.12 ? 0.52 + 0.48 * ease.outBack(u / 0.12) : 1;
        const close = u > 0.76 ? 1 - ease.in((u - 0.76) / 0.24) : 1;
        return open * (flat ? (close < 0.22 ? 0 : close) : 0.82 + 0.18 * close);
      },
    },
  });

  // ---- 3. Pale Cleared-Metal Polish Stripe (`polishStripe`): straight bright horizontal mirror band revealed behind the card.
  const stripeDur = commonEnd - strokeStart - 0.1;
  const stripeW = (0.065 + 0.055 * shine) * (flat ? Math.sqrt(chunk) : 1);
  fx.ribbon({
    name: 'polishStripe',
    at: strokeStart,
    dur: stripeDur,
    segments: 20,
    path: (s) => [(-0.88 + 1.76 * s) * bankHalf, 0.02],
    head: (u) => wipeAt(strokeStart + u * stripeDur),
    tail: keys([0, 0], [0.66, 0], [1, 0.98]),
    // End cleanly by narrowing width to 0 (zero grey smudge in toon or pixel).
    width: (u) => stripeW * keys([0, 0], [0.1, 1], [0.7, 0.86], [1, 0])(u),
    taper: (s) => 0.5 + 0.5 * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
    color: ['accent', 'gold', hot],
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.92], [0.7, 0.8], [1, 0]),
    glow: soft ? 0.92 : 0,
  });

  // ---- 4. Burnished Bevel Glints (`bevelGlints`): sharp 4-point metallic flashes popping along the cleared fingers.
  const glintCount = 3;
  const glintSize = (0.24 + 0.14 * shine) * k * (flat ? Math.sqrt(chunk) : 1);
  for (let i = 0; i < glintCount; i += 1) {
    const frac = (i + 0.5) / glintCount;
    const gx = (-0.82 + 1.64 * frac + (seed - 0.5) * 0.08) * bankHalf;
    const gy = (i % 2 === 0 ? 0.1 : -0.06) * bankQuadH;
    const glintAt = Math.min(commonEnd - 0.34, strokeStart + strokeDur * frac);
    const glintDur = Math.min(0.42, commonEnd - glintAt);

    fx.shape(burst, {
      name: 'bevelGlints',
      at: glintAt,
      dur: glintDur,
      pos: [gx, gy],
      size: (u) => {
        const open = u < 0.25 ? 0.2 + 0.8 * ease.outBack(u / 0.25) : 1;
        const close = u > 0.58 ? 1 - ease.in((u - 0.58) / 0.42) : 1;
        const s = glintSize * open * close;
        return flat && s < glintSize * 0.22 ? 0 : s;
      },
      rot: calm ? Math.PI / 4 : (u) => Math.PI / 4 + u * 0.5,
      color: 'accent',
      color2: hot,
      glow: soft ? 0.95 : 0,
      alpha: flat ? 1 : keys([0, 0], [0.18, 0.96], [0.62, 0.78], [1, 0]),
      p: {
        radius: 0.82,
        spikes: 4,
        sharp: 2.5,
        inner: 0.18,
        jitter: 0.08,
      },
    });
  }

  if (soft) {
    fx.shape(glow, {
      name: 'bevelGlints',
      at: strokeStart,
      dur: stripeDur,
      pos: (u) => [(-0.85 + 1.7 * wipeAt(strokeStart + u * stripeDur)) * bankHalf, 0.05],
      size: [bankHalf * 0.62, bankQuadH * 0.95],
      color: 'accent',
      color2: hot,
      glow: 0.92,
      alpha: keys([0, 0], [0.16, 0.48 * shine], [0.72, 0.34 * shine], [1, 0]),
      p: { power: 1.75 },
    });
  }

  fx.light({
    name: 'bevelGlints',
    at: strokeStart,
    dur: stripeDur,
    pos: [0, 0.1],
    color: 'gold',
    intensity: keys([0, 0], [0.22, 0.95 * (0.6 + 0.4 * shine)], [0.72, 0.65], [1, 0]),
    radius: bankW * 1.4 + 1,
  });

  // ---- 5. Lifted Dust Specks (`dustSpecks`): grey/oxide specks brushed off the gold slot into the air by real buoyancy.
  const dustCount = Math.round(fx.p.dustCount * k);
  if (dustCount >= 1) {
    const dustEmit = Math.min(0.46, strokeDur * 0.82);
    const dustMaxLife = Math.min(0.56, Math.max(0.32, commonEnd - 0.12 - strokeStart - dustEmit));
    fx.sprites({
      name: 'dustSpecks',
      at: strokeStart + 0.02,
      sprite: 'shard',
      count: dustCount,
      emit: dustEmit,
      life: [dustMaxLife * 0.62, dustMaxLife],
      from: { shape: 'line', from: [-bankHalf * 0.82, 0.04], to: [bankHalf * 0.82, 0.04] },
      dir: UP - 0.32,
      spread: 0.85,
      speed: [0.5, 1.2],
      // Real negative gravity lifts the dust flecks upward off the slot; gravity: 0 noticeably lowers them.
      gravity: -2.35,
      drag: 1.9,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.9 },
      size: [0.06, 0.105],
      aspect: [1.1, 1.55],
      sizeOver: keys([0, 0.4], [0.18, 1], [0.72, 0.85], [1, 0]),
      rot: [0, TAU],
      spin: calm ? 0 : [-2.4, 2.4],
      color: ['secondary', 'accent', 'gold'],
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      glow: soft ? 0.35 : 0,
    });
  }

  // ---- 6. Paper Lint & Polish Motes (`lintMotes`): fine shimmering specks drifting up off the freshly wiped metal.
  const lintCount = Math.round(fx.p.lintMotes * fx.intensity);
  if (lintCount >= 1) {
    const lintEmit = Math.min(0.48, strokeDur * 0.84);
    const lintMaxLife = Math.min(0.58, Math.max(0.34, commonEnd - 0.12 - strokeStart - lintEmit));
    fx.sprites({
      name: 'lintMotes',
      at: strokeStart + 0.04,
      sprite: 'mote',
      count: lintCount,
      emit: lintEmit,
      life: [lintMaxLife * 0.64, lintMaxLife],
      from: { shape: 'line', from: [-bankHalf * 0.78, 0.08], to: [bankHalf * 0.78, 0.08] },
      dir: UP - 0.18,
      spread: 0.72,
      speed: [0.35, 0.9],
      gravity: -2.6,
      drag: 1.8,
      wobble: calm ? undefined : { amp: 0.1, freq: 2.1 },
      size: [0.055, 0.095],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.82], [1, 0]),
      color: ['accent', 'gold', hot],
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      glow: 0.92,
    });
  }

  // Tactile card-exit snap and crisp cleaning sweep + metallic gleam sounds
  fx.feel({ at: Math.min(commonEnd - 0.15, strokeEnd), zoom: 0.025, shake: 0.025 });
  fx.sound('sweep', { at: strokeStart, volume: 0.65 });
  fx.sound('sparkle', { at: Math.min(commonEnd - 0.2, strokeStart + strokeDur * 0.75), volume: 0.55 });
}

export default defineEffect({
  id: 'tech.contact-edge-gold-wipe',
  title: 'Gold Edge Connector Wipe',
  category: 'tech',
  kind: 'sweep',
  objects: ['contactBank', 'wiperCard'],
  use: 'A cleaning card wipes a row of gold cartridge contacts gleaming clean; play across a connector, card slot or repair bench.',
  find: {
    en: [
      'gold contact wipe',
      'edge connector',
      'cartridge clean',
      'cleaning card',
      'pcb gold fingers',
      'metal polish',
      'retro tech',
      'tarnish wipe',
    ],
    zh: ['金手指清洁', '卡带触点擦拭', '清洁卡', '金属抛光', '电路板触点', '复古科技'],
  },
  events: ['debuff.clear', 'ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  attack: 0.15,
  extent: 2.0,
  center: [0, 0.3],
  // At bankWidth 3.4, dustCount 36, lintMotes 32, shineGain 1.4: widened contact row and buoyant specks stay inside 3.9 units.
  extentMax: 3.9,
  params: {
    strokeSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'How briskly the paper cleaning card slides across the row of gold contact fingers.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Number of oxide dust specks lifted into the air as the card wipes the slot; 0 for none.',
    },
    bankWidth: {
      default: 2.3,
      min: 1.3,
      max: 3.4,
      about: 'Total horizontal width of the edge connector contact row, in units.',
    },
    fingerCount: {
      default: 8,
      min: 4,
      max: 14,
      about: 'Number of gold contact fingers in the cartridge slot; rounded to a whole number.',
    },
    shineGain: {
      default: 0.8,
      min: 0.2,
      max: 1.4,
      about: 'Brightness and thickness of the cleared-metal polish stripe and bevel glints left behind the card.',
    },
    cardTilt: {
      default: 0.22,
      min: 0.04,
      max: 0.52,
      about: 'Forward tilt angle of the sliding paper cleaning card in radians as it wipes across the pins.',
    },
    tarnishDepth: {
      default: 0.7,
      min: 0.15,
      max: 1.0,
      about: 'Contrast between the dull tarnished contacts ahead of the card and the freshly cleared bright gold behind it.',
    },
    lintMotes: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Fine paper-card lint and sparkle motes drifting upward off the cleaned contacts; 0 for none.',
    },
  },
  variants: {
    mintPolish: {
      about: 'A gleaming solvent-brightened silver-mint wipe with twelve fine contacts, intense specular shine and rich lint sparkles.',
      colors: ['#e8f7ff', '#3c6e8c', '#63ffd4'],
      params: { fingerCount: 12, shineGain: 1.35, tarnishDepth: 0.9, lintMotes: 28, dustCount: 10 },
    },
    heavyTarnish: {
      about: 'A slow, heavy scrub across deeply oxidized copper-gold pins that throws up a dense cloud of dust specks.',
      colors: ['#ffaa33', '#6b3e26', '#ffd980'],
      speed: 0.78,
      params: { strokeSpeed: 0.65, tarnishDepth: 1.0, dustCount: 32, cardTilt: 0.42, lintMotes: 8 },
    },
    quickSwipe: {
      about: 'A rapid, compact pass across a short six-pin connector with a crisp snap and no drifting lint.',
      speed: 1.3,
      params: { bankWidth: 1.5, fingerCount: 6, strokeSpeed: 1.65, lintMotes: 0, dustCount: 10 },
    },
    neonCircuit: {
      about: 'A vivid magenta-and-cyan circuit board sweep with fourteen dense fingers and a steep card tilt.',
      colors: ['#ff4fd8', '#3c1e7a', '#3fd8ff'],
      params: { fingerCount: 14, bankWidth: 2.9, shineGain: 1.25, cardTilt: 0.45, dustCount: 18 },
    },
  },
  source: 'contact-edge-gold-wipe/cleaning-card-stroke-across-fingers',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
