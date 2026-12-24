import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cooldownBurst, cooldownFlash, cooldownRing, cooldownShine } from '../../shapes/cooldown-ready.ts';

type Params = 'size' | 'burstSize' | 'roundness' | 'ringWidth' | 'leadArc' | 'shineWidth' | 'flash' | 'sparks';

const DURATION = 0.5;
// Moment head meets tail at 12 o'clock: triggers the flash, outward burst ring, diagonal shine, sparkles and ping.
const READY_AT = 0.15;
// Quad margin around the icon box so glows, head bead and ink outlines are never clipped by quad edges.
const BOX_IN_QUAD = 0.58;

/** Shared builder for normal and reduced-motion (`calm`) playback. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  const boxSize = fx.p.size * (0.92 + 0.08 * k);
  const round = fx.p.roundness;
  const rw = fx.p.ringWidth;
  const ringQuad = boxSize / BOX_IN_QUAD;
  // Subtle per-play angle jitter on sparks only; the UI icon itself stays crisp and upright.
  const seedShift = fx.rand.range(-0.04, 0.04);

  // ---- 1. Closing cooldown ring: finishes its clockwise sweep around the icon border, bright head meeting tail ----
  const startFill = Math.max(0.32, Math.min(0.9, 1 - fx.p.leadArc + seedShift));
  const closeDur = 0.28;
  // Head reaches 1.0 right at READY_AT (u = READY_AT / closeDur ~= 0.536), snaps bright, then thins cleanly away.
  const snapU = READY_AT / closeDur;
  const baseW = (flat ? 0.092 : 0.084) * rw * (flat ? Math.sqrt(chunk) : 1);
  const headR = Math.min(0.145, baseW * 1.25);

  fx.shape(cooldownRing, {
    name: 'closeRing',
    at: 0,
    dur: closeDur,
    size: ringQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.98], [snapU, 1], [0.76, 0.92], [1, 0]),
    glow: flat ? 0 : 0.85,
    p: {
      box: BOX_IN_QUAD,
      round,
      width: flat
        ? keys([0, baseW], [snapU, baseW * 1.18], [0.8, baseW * 0.62], [0.82, 0], [1, 0])
        : keys([0, baseW], [snapU, baseW * 1.22], [1, 0.01]),
      fill: (u) => {
        if (u >= snapU) return 1;
        return startFill + (1 - startFill) * ease.inOut(u / snapU);
      },
      headSize: calm
        ? keys([0, headR * 0.85], [snapU, headR * 1.05], [snapU + 0.14, 0], [1, 0])
        : keys([0, headR], [snapU, headR * 1.25], [snapU + 0.14, 0], [1, 0]),
      snap: keys([0, 0], [snapU - 0.05, 0], [snapU, 1], [snapU + 0.22, 0.3], [1, 0]),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Icon flash when head meets tail ----
  if (fx.p.flash > 0.001) {
    const fl = fx.p.flash;
    if (soft && !calm) {
      fx.shape(glow, {
        name: 'flash',
        at: READY_AT - 0.01,
        dur: 0.18,
        size: ramp(boxSize * 0.95, boxSize * 1.45, ease.outCubic),
        color: 'primary',
        color2: 'core',
        alpha: keys([0, 0], [0.18, Math.min(0.68, 0.45 * fl)], [1, 0]),
        glow: 1,
        p: { power: 1.7 },
      });
    }
    fx.shape(cooldownFlash, {
      name: 'flash',
      at: READY_AT - 0.01,
      dur: 0.19,
      size: ringQuad,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      alpha: flat ? 1 : keys([0, 0.35], [0.16, Math.min(1, 0.82 * fl)], [1, 0]),
      glow: flat ? 0 : 0.85,
      p: {
        box: BOX_IN_QUAD,
        round,
        thick: flat
          ? keys([0, 0.105 * fl], [0.22, 0.145 * fl], [0.76, 0.05 * fl], [0.78, 0], [1, 0])
          : keys([0, 0.1 * fl], [0.2, 0.145 * fl], [1, 0.016]),
        fillAlpha: calm ? 0.26 * fl : 0.42 * fl,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 3. Diagonal shine sweeping cleanly across the icon face ----
  if (fx.p.shineWidth > 0.001) {
    const sw = 0.175 * fx.p.shineWidth;
    fx.shape(cooldownShine, {
      name: 'shine',
      at: READY_AT,
      dur: 0.23,
      size: ringQuad,
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      alpha: flat ? 1 : keys([0, 0.95], [0.78, 0.95], [1, 0]),
      glow: flat ? 0 : 0.8,
      p: {
        box: BOX_IN_QUAD,
        round,
        // Sweeps smoothly from top-left outside the box to bottom-right outside it, exiting cleanly by geometry.
        pos: ramp(-BOX_IN_QUAD * 1.55, BOX_IN_QUAD * 1.92, calm ? ease.linear : ease.outCubic),
        width: sw,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 4. Outward ready burst ring expanding from the icon border ----
  const burstEnd = boxSize * fx.p.burstSize;
  const burstQuad = burstEnd / 0.76;
  const burstStartBox = boxSize / burstQuad;
  const burstEndBox = 0.76;
  const burstW = ((flat ? 0.145 : 0.12) * rw * boxSize) / burstQuad * (flat ? Math.sqrt(chunk) : 1);

  fx.shape(cooldownBurst, {
    name: 'burstRing',
    at: READY_AT,
    dur: 0.27,
    size: burstQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.96], [0.48, 0.92], [1, 0]),
    glow: flat ? 0 : 0.85,
    p: {
      box: ramp(burstStartBox, calm ? burstStartBox + (burstEndBox - burstStartBox) * 0.72 : burstEndBox, ease.outCubic),
      round,
      width: flat
        ? keys([0, burstW * 1.22], [0.22, burstW], [0.76, burstW * 0.6], [0.78, 0], [1, 0])
        : ramp(burstW * 1.25, burstW * 0.18, ease.out),
      accentSpan: 0.34,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Ready sparkles popping off the 12 o'clock closure point and icon border ----
  if (fx.p.sparks >= 1) {
    const sparkCount = fx.p.sparks * fx.intensity;
    // Top-center closure flare pop right where head meets tail.
    fx.sprites({
      name: 'sparks',
      at: READY_AT,
      sprite: 'flare',
      count: Math.max(2, sparkCount * 0.4),
      emit: 0.02,
      life: [0.15, 0.22],
      from: { shape: 'disc', r: boxSize * 0.14, at: [0, boxSize] },
      dir: Math.PI / 2,
      spread: 1.5,
      speed: calm ? [0.6, 1.3] : [1.3, 2.7],
      drag: 4.5,
      // Buoyant negative gravity lifts the ready stars gently upward (scaled by Styling.gravity).
      gravity: -3.6,
      size: [0.095, 0.155],
      rot: [-0.25, 0.25],
      spin: calm ? 0 : [-4, 4],
      sizeOver: flat ? keys([0, 0.55], [0.2, 1], [0.78, 0.72], [0.85, 0], [1, 0]) : keys([0, 0.2], [0.2, 1], [1, 0.1]),
      alphaOver: flat ? undefined : fade(0.06, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 1,
    });

    // Border shimmer sparks bursting outward around the icon perimeter.
    fx.sprites({
      name: 'sparks',
      at: READY_AT + 0.01,
      sprite: 'spark',
      count: Math.max(3, sparkCount * 0.6),
      emit: 0.02,
      life: [0.14, 0.21],
      from: { shape: 'ring', r: boxSize * 1.06 },
      speed: calm ? [0.7, 1.4] : [1.6, 3.1],
      drag: 5.2,
      gravity: -3.2,
      size: flat ? [0.048, 0.075] : [0.045, 0.078],
      aspect: flat ? [1.5, 2.2] : [2.2, 3.8],
      sizeOver: flat ? keys([0, 0.6], [0.2, 1], [0.76, 0.68], [0.84, 0], [1, 0]) : fall(0.35),
      alphaOver: flat ? undefined : fade(0.05, 0.45),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: flat ? 0 : 1,
    });
  }

  // ---- 6. Light, crisp UI feel and light ready ping ----
  fx.light({
    name: 'light',
    at: READY_AT - 0.02,
    dur: 0.3,
    color: 'primary',
    intensity: keys([0, 0.4], [0.15, 1.5], [1, 0]),
    radius: boxSize * 3.8,
  });

  if (!calm) {
    fx.feel({ at: READY_AT, zoom: 0.015 });
  }
  fx.sound('rise', { at: 0, pitch: 1.55, volume: 0.22 });
  fx.sound('sparkle', { at: READY_AT, pitch: 1.38, volume: 0.72 });
  fx.sound('coin', { at: READY_AT + 0.01, pitch: 1.55, volume: 0.32 });
}

export default defineEffect({
  id: 'ui.cooldown-ready',
  title: 'Ability ready',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'A skill or ability comes off cooldown and can be used again: play centred on its HUD icon slot so the closing ring snaps shut, flashes, bursts outward and sweeps a shine across it.',
  find: {
    en: ['ability ready', 'cooldown ready', 'skill ready', 'cooldown finish', 'cooldown complete', 'hotbar ready', 'icon flash', 'ui ready', 'spell ready'],
    zh: ['技能就绪', '冷却完成', '冷却结束', '大招就绪', '技能可用', '图标闪光'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  // At max size (1.25) and burstSize (2.25), the burst ring quad reaches 1.25 * 2.25 / 0.76 ~= 3.70 units.
  extentMax: 3.85,
  elemental: true,
  params: {
    size: { default: 0.72, min: 0.4, max: 1.25, about: 'Half-size of the skill icon box in units; 0.72 fits a standard hotbar slot.' },
    burstSize: { default: 1.55, min: 1.15, max: 2.25, about: 'How far the ready burst ring expands past the icon border, as a multiple of size.' },
    roundness: { default: 0.24, min: 0.04, max: 1.0, about: 'Corner roundness of the icon frame: 0.04 sharp square slot, 0.24 rounded button, 1.0 circular orb.' },
    ringWidth: { default: 1.0, min: 0.55, max: 1.8, about: 'Thickness of the closing cooldown ring and outward burst border, as a share of normal.' },
    leadArc: { default: 0.34, min: 0.14, max: 0.6, about: 'Share of the border the bright head sweeps across before meeting its tail: 0.14 quick snap, 0.6 long wind-up.' },
    shineWidth: { default: 1.0, min: 0, max: 1.9, about: 'Width of the diagonal shine sweeping across the icon face; 0 for none.' },
    flash: { default: 1.0, min: 0, max: 1.6, about: 'Strength of the icon border flash when head meets tail; 0 for none.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Celebratory sparkles popping off the border when the skill comes ready; 0 for none.' },
  },
  variants: {
    ultimate: {
      about: 'A grand golden ultimate-ready surge: wide burst, thick border, sweeping shine and a rich shower of stars.',
      colors: ['#ffd23f', '#c95c00', '#fff07c'],
      params: { burstSize: 2.05, ringWidth: 1.45, shineWidth: 1.55, sparks: 22, flash: 1.4 },
      pitch: 0.9,
      volume: 1.2,
    },
    orb: {
      about: 'A circular ability orb: a round violet-and-cyan ring snapping shut with a long closing arc and crisp sparkles.',
      colors: ['#a855f7', '#4338ca', '#38f8ff'],
      params: { roundness: 1.0, leadArc: 0.52, burstSize: 1.75, sparks: 14 },
    },
    tactical: {
      about: 'A crisp square tactical HUD slot: sharp corners, bright green ready flash, tight burst and no decorative sparkles.',
      colors: ['#38e878', '#0e6b44', '#b8ff6b'],
      params: { roundness: 0.04, burstSize: 1.35, ringWidth: 1.25, sparks: 0, leadArc: 0.22 },
      pitch: 1.2,
    },
    subtle: {
      about: 'A quiet hotbar ping for short cooldowns: compact icon border, narrow burst and no icon flash.',
      scale: 0.78,
      params: { burstSize: 1.25, ringWidth: 0.75, flash: 0, sparks: 4, shineWidth: 0.7 },
      volume: 0.6,
    },
    crimson: {
      about: 'An urgent combat-ability ready ping: bold crimson-orange frame snapping shut fast with a wide double shine.',
      colors: ['#ff4757', '#8f1128', '#ffbe3b'],
      params: { roundness: 0.14, leadArc: 0.45, shineWidth: 1.75, burstSize: 1.85, sparks: 16 },
      speed: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
