import { bump, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { buzzerDeskBezel, buzzerDeskRing, buzzerDomePad, buzzerPressBurst } from '../../shapes/light-game-show-buzzer-flash.ts';

type Params =
  | 'pressFlash'
  | 'padGlow'
  | 'padRadius'
  | 'ringReach'
  | 'bulbCount'
  | 'flareRays'
  | 'holdLength'
  | 'glints';

const UP = Math.PI / 2;
const DURATION = 1.45;
// Outer bezel radius inside the -1..1 shape quad, leaving safe margin for ink and soft desk halo.
const BEZEL_R = 0.80;

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flashAmt = (calm ? 0.55 : 1.0) * fx.p.pressFlash;
  const glowLvl = fx.p.padGlow;
  const R = fx.p.padRadius;
  const ringR = fx.p.ringReach;
  const bulbs = Math.round(fx.p.bulbCount);
  const rays = Math.round(fx.p.flareRays);
  const holdFrac = fx.p.holdLength;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const bezelQuad = R / BEZEL_R;
  const ringQuad = ringR / BEZEL_R;
  // Active span scales with holdLength while always ending cleanly before DURATION = 1.45 s.
  const activeDur = 0.85 + 0.60 * holdFrac; // 1.00 s .. 1.36 s (default 1.24 s)

  // Clean open-hold-reset envelope for both bezel and domed pad; smooth shrink on flat themes with zero lingering speck.
  const padEnvelope = (u: number): number => {
    if (u < 0.08) return 0.52 + 0.48 * ease.outCubic(u / 0.08);
    if (u < 0.80) return 1;
    const t = clamp01((u - 0.80) / 0.20);
    const s = 1 - ease.in(t);
    return flat && s < 0.26 ? 0 : s;
  };
  // Initial warm-white flash surges at thumb press (~0.06 s) and settles smoothly over half a second (~0.56 s)
  // into the steady lit amber glow — completely non-strobing.
  const settleU = Math.min(0.65, 0.54 / activeDur);
  const padFlashCurve = (u: number): number => {
    if (u < 0.06) return flashAmt * ease.out(u / 0.06);
    if (u < settleU) return flashAmt * (1 - ease.outCubic((u - 0.06) / Math.max(0.05, settleU - 0.06)));
    return 0;
  };
  // Tactile mechanical press dip over the first 0.22 s as the thumb depresses and releases the button.
  const pressDip = (u: number): number => {
    const t = u * activeDur;
    if (t < 0.07) return ease.out(t / 0.07);
    if (t < 0.26) return 1 - 0.55 * ease.out((t - 0.07) / 0.19);
    return 0.45;
  };
  const litCurve = keys([0, 0.4], [0.07, 1], [0.82, 1], [1, 0]);

  // ---- 1. Retro contestant-desk bezel housing & indicator bulb ring (space: 'ground').
  fx.shape(buzzerDeskBezel, {
    name: 'bezel', dur: activeDur, space: 'ground', size: (u) => bezelQuad * padEnvelope(u),
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.24 : 0,
    alpha: flat ? 1 : keys([0, 0.3], [0.08, 1], [0.82, 1], [1, 0]),
    p: { outerR: BEZEL_R, innerR: 0.55, bulbs, lit: litCurve, flash: padFlashCurve },
  });

  // ---- 2. Illuminated round domed buzzer pad (space: 'ground'): warm-white press flash -> steady lit amber.
  fx.shape(buzzerDomePad, {
    name: 'pad', dur: activeDur, space: 'ground', size: (u) => bezelQuad * padEnvelope(u),
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.85 : 0.16,
    alpha: flat ? 1 : keys([0, 0.4], [0.07, 1], [0.82, 1], [1, 0]),
    p: {
      radius: 0.56,
      flash: padFlashCurve,
      glowLevel: (u) => glowLvl * (0.94 + (calm ? 0 : 0.06 * Math.sin(u * Math.PI * 2))),
      press: pressDip,
    },
  });

  // ---- 3. Soft non-strobing retro studio press flare (0.00 .. 0.52 s): settles over half a second.
  const flareQuad = (0.95 + 0.55 * flashAmt) * R;
  const flareWidthCurve = keys([0, 0.05], [0.14, 1], [0.72, 0.36], [1, 0]);
  const flareWidth = (u: number): number => {
    const w = (flat ? 0.15 : 0.13) * flareWidthCurve(u);
    return flat && w < 0.032 ? 0 : w;
  };
  fx.shape(buzzerPressBurst, {
    name: 'pressFlash', dur: 0.52, size: flareQuad,
    rot: calm ? 0.26 : ramp(0.18, 0.34, ease.outCubic),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.88 : 0.2,
    alpha: flat ? 1 : keys([0, 0.2], [0.12, 1], [0.65, 0.55], [1, 0]),
    p: {
      reach: ramp(0.32, 0.82, ease.outCubic),
      rays,
      width: flareWidth,
      strength: keys([0, 0.5], [0.14, flashAmt], [1, 0]),
    },
  });

  // Warm soft press light pool over the pad on soft themes (shares part 'pressFlash').
  if (soft) {
    fx.shape(glow, {
      name: 'pressFlash', dur: 0.54, size: (1.05 + 0.45 * flashAmt) * R,
      color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0.35], [0.12, clamp01(0.55 * flashAmt)], [1, 0]),
      p: { power: 1.75 },
    });
  }

  // ---- 4. Expanding warm desk-light ring (0.03 .. 0.60 s, space: 'ground').
  const ringWidthCurve = keys([0, 1], [0.66, 0.60], [0.86, 0.38], [1, 0]);
  const ringW = (u: number): number => {
    const w = (flat ? 0.15 : 0.118) * (0.78 + 0.22 * flashAmt) * ringWidthCurve(u);
    return flat && w < 0.048 ? 0 : w;
  };
  fx.shape(buzzerDeskRing, {
    name: 'deskRing', at: 0.03, dur: 0.57, space: 'ground', size: ringQuad,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.86 : 0.18,
    alpha: flat ? 1 : keys([0, 0.75], [0.2, 0.95], [0.75, 0.55], [1, 0]),
    p: { radius: ramp(0.28, BEZEL_R * 0.96, ease.outCubic), width: ringW },
  });

  // ---- 5. Retro studio glint sparkles lifting buoyantly off the pressed buzzer rim (real negative gravity).
  if (fx.p.glints >= 1) {
    const glintSize = (soft ? 0.21 : pix ? 0.12 : 0.16) * (0.75 + 0.25 * R);
    fx.sprites({
      name: 'sparkles', at: 0.04, sprite: 'flare', count: Math.round(fx.p.glints * k), emit: 0.14,
      life: [0.46, 0.72], from: { shape: 'ring', r: R * 0.78, at: [0, 0.08] },
      dir: UP, spread: 1.35, speed: [calm ? 0.65 : 1.3, calm ? 1.35 : 2.45],
      gravity: calm ? -0.75 : -2.0, drag: 1.85,
      size: [glintSize * 0.74, glintSize * 1.25],
      sizeOver: flat ? keys([0, 0.35], [0.28, 1], [0.74, 0.6], [0.84, 0]) : bump(0.28),
      rot: pix ? 0 : [0, 1.57], spin: calm || pix ? 0 : [-3.0, 3.0],
      alphaOver: flat ? undefined : fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.light({
    name: 'pad', dur: activeDur, pos: [0, 0.25], color: 'primary',
    intensity: (u) => (0.65 * glowLvl + 1.1 * padFlashCurve(u)) * padEnvelope(u),
    radius: 3.0 * R + 1.0,
  });

  fx.sound('pop', { at: 0.01, volume: 0.75, pitch: 0.92 });
  fx.sound('sparkle', { at: 0.04, volume: 0.52, pitch: 1.12 });
  if (!calm) {
    fx.feel({ at: 0.01, shake: 0.04, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'light.game-show-buzzer-flash',
  title: 'Game show buzzer flash',
  category: 'light',
  kind: 'glow',
  objects: ['bezel', 'pad'],
  source: 'game-show-buzzer-flash/buzzer-pad-first-press',
  use: 'A contestant presses a round retro desk buzzer: the domed pad flashes warm white with a gentle star flare and desk ring, then settles over half a second into a steady lit amber until reset. Place on the podium or button spot.',
  find: {
    en: ['buzzer flash', 'game show buzzer', 'quiz button', 'buzzer pad', 'contestant podium', 'press flash', 'amber button', 'studio buzzer', 'lock in'],
    zh: ['抢答器闪光', '游戏节目按钮', '琥珀抢答键', '按键亮灯', '演播室按钮', '抢答确认'],
  },
  events: ['ui.confirm', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.15],
  // At padRadius 1.8, pressFlash 1.8 and ringReach 2.8, all shapes and rising glints stay within 3.9 units of [0, 0.15].
  extentMax: 3.9,
  elemental: true,
  params: {
    pressFlash: { default: 1.0, min: 0.35, max: 1.8, about: 'Strength and reach of the initial warm-white press flash and studio flare.' },
    padGlow: { default: 1.0, min: 0.4, max: 1.8, about: 'Warmth and fullness of the steady lit buzzer pad after the initial flash settles.' },
    padRadius: { default: 1.05, min: 0.6, max: 1.8, about: 'Radius of the round buzzer pad and its bevelled desk bezel in units.' },
    ringReach: { default: 1.75, min: 1.0, max: 2.8, about: 'Radius in units that the expanding desk light ring spreads from the buzzer.' },
    bulbCount: { default: 12, min: 6, max: 16, about: 'Number of retro marquee indicator bulbs ringing the desk bezel; rounded to a whole number.' },
    flareRays: { default: 6, min: 4, max: 8, about: 'Number of soft retro studio flare rays radiating from the first press; rounded to a whole number.' },
    holdLength: { default: 0.65, min: 0.25, max: 0.85, about: 'How long the steady lit pad holds before extinguishing for the next round.' },
    glints: { default: 10, min: 0, max: 24, about: 'Retro studio sparkle glints lifting above the buzzer on press; 0 for none.' },
  },
  variants: {
    amberStudio: {
      about: 'Classic warm studio amber quiz buzzer settling from incandescent white into rich golden light.',
      colors: ['#ffae2b', '#5e2c0e', '#ffe47a'],
      params: { pressFlash: 1.25, padGlow: 1.2, bulbCount: 12, glints: 12 },
    },
    wrongBuzz: {
      about: 'A bold crimson lockout buzzer with a sharp four-ray flash, wide red desk ring and no celebratory sparkles.',
      colors: ['#ff3b3b', '#5c1218', '#ff8a5c'],
      params: { flareRays: 4, glints: 0, pressFlash: 1.35, ringReach: 2.1 },
      pitch: 0.68,
    },
    winningChime: {
      about: 'A bright emerald-gold correct-answer buzzer with eight star rays and a lively burst of studio sparkles.',
      colors: ['#3ef28f', '#145e45', '#fff066'],
      params: { flareRays: 8, glints: 22, bulbCount: 16, padGlow: 1.4 },
      pitch: 1.25,
    },
    quietCue: {
      about: 'A restrained desk lamp press with a gentle glow, six bulbs and no expanding desk ring or sparkles.',
      params: { pressFlash: 0.5, padGlow: 0.75, bulbCount: 6, glints: 0 },
      parts: { deskRing: { off: true } },
      volume: 0.55,
    },
    grandFinale: {
      about: 'An oversized prime-time stage buzzer casting a wide ring across the podium with a blazing initial flash.',
      params: { padRadius: 1.55, ringReach: 2.6, pressFlash: 1.7, padGlow: 1.5, bulbCount: 16, glints: 20 },
      volume: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
