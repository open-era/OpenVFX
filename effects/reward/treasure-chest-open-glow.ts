import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { chestHinges, chestSeam } from '../../shapes/reward-treasure-chest-open-glow.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'chestWidth'
  | 'tremorAmplitude'
  | 'hingeCount'
  | 'rayHeight'
  | 'raySpread'
  | 'motes'
  | 'sparkles'
  | 'ringReach';

const UP = Math.PI / 2;
const DURATION = 1.25;
// Moment the shivering oak lid pops open and warm treasure light spills out.
const BURST = 0.34;
// Extra quad headroom around soft rings so their bloom never clips into flat sides.
const ROOM = 1.24;

/** Smoothly damped tremor offset during the pre-burst shiver (0..BURST), settling to zero cleanly at BURST. */
function shiverOffset(u: number, amp: number, phase: number, calm: boolean): Vec2 {
  if (calm || u >= 1) return [0, 0];
  const env = Math.sin(Math.PI * clamp01(u)) * (0.45 + 0.55 * u);
  const shakeX = Math.sin(u * TAU * 4.5 + phase) * 0.075 * amp * env;
  const shakeY = Math.abs(Math.sin(u * TAU * 3 + phase * 0.7)) * 0.055 * amp * env;
  return [shakeX, shakeY];
}

/** Shared builder for full and reduced-motion plays; in reduced motion the lid glow blooms steadily without shaking. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.chestWidth;
  const tremor = fx.p.tremorAmplitude;
  const hinges = Math.round(fx.p.hingeCount);
  const rayH = fx.p.rayHeight;
  const spread = fx.p.raySpread;
  const ringR = fx.p.ringReach;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onDark = fx.look.backdrop !== 'light';

  // Colours: gold is the warm treasure light, secondary the deep copper/oak contrast, accent the jewel gleam,
  // and core the hot centre on dark backdrops. If a single part is recoloured on its own, keep its highlight in gold
  // (which takes that part's colour) instead of near-white core.
  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'gold' : 'core');

  // ---- 1. Ring (treasure light shockwave spilling across the floor beneath the chest on burst) ----
  const ringDur = 0.56;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      at: BURST,
      dur: ringDur,
      space: 'ground',
      size: 1.25 * ringR,
      color: 'gold',
      color2: 'secondary',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.82, ease.outCubic),
        width: ramp(0.11 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      at: BURST,
      dur: ringDur,
      space: 'ground',
      size: 1.25 * ringR * ROOM,
      color: 'gold',
      color2: 'secondary',
      glow: 0.78,
      alpha: keys([0, 0], [0.12, 0.82], [0.88, 0]),
      p: {
        radius: ramp(0.18 / ROOM, 0.84 / ROOM, ease.outCubic),
        width: ramp(0.14 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.72,
      },
    });
  }

  // ---- 2. Seam (glowing oak lid crack that shivers, widens, bursts into a treasure dome, then subsides) ----
  const seamQuadW = 0.88 * W + 0.36;
  const seamQuadH = 0.58 * W + 0.34;
  const seamDur = DURATION - 0.14;
  const burstU = BURST / seamDur;

  fx.shape(chestSeam, {
    name: 'seam',
    dur: seamDur,
    pos: (u) => {
      if (u < burstU) {
        const s = shiverOffset(u / burstU, tremor, phase, calm);
        return [s[0], 0.03 + s[1]];
      }
      const post = clamp01((u - burstU) / (1 - burstU));
      return [0, 0.05 + 0.18 * ease.outCubic(clamp01(post / 0.32)) * (1 - 0.35 * post)];
    },
    size: [
      (u) => {
        if (u < burstU) return seamQuadW * (0.76 + 0.24 * ease.out(u / burstU));
        const post = clamp01((u - burstU) / (1 - burstU));
        const swell = post < 0.18 ? 1 + 0.18 * ease.out(post / 0.18) : 1.18 * (1 - ease.in(clamp01((post - 0.18) / 0.68)));
        return flat && post > 0.18 && swell < 0.28 ? 0 : seamQuadW * Math.max(0, swell);
      },
      (u) => {
        if (u < burstU) return seamQuadH * (0.72 + 0.28 * ease.out(u / burstU));
        const post = clamp01((u - burstU) / (1 - burstU));
        const swell = post < 0.18 ? 1 + 0.28 * ease.out(post / 0.18) : 1.28 * (1 - ease.in(clamp01((post - 0.18) / 0.68)));
        return flat && post > 0.18 && swell < 0.28 ? 0 : seamQuadH * Math.max(0, swell);
      },
    ],
    color: 'gold',
    color2: 'secondary',
    color3: hot('seam'),
    glow: soft ? 0.76 : 0.1,
    alpha: flat
      ? (u) => (u < 0.88 ? 1 : 0)
      : keys([0, 0], [0.08, 0.84], [burstU * 0.96, 0.92], [burstU + 0.06, 0.96], [0.66, 0.68], [0.88, 0]),
    p: {
      halfW: (u) => {
        if (u < burstU) return 0.64;
        const post = clamp01((u - burstU) / (1 - burstU));
        return 0.64 * (1 - 0.45 * ease.in(post));
      },
      gap: (u) => {
        if (u < burstU) {
          const pre = u / burstU;
          const quiver = calm ? 0 : 0.015 * tremor * Math.abs(Math.sin(pre * TAU * 4));
          return 0.044 + 0.048 * pre + quiver;
        }
        const post = clamp01((u - burstU) / (1 - burstU));
        return Math.max(0.025, 0.15 * (1 - 0.72 * ease.out(post)));
      },
      dome: (u) => {
        if (u < burstU) return 0.05 + 0.1 * ease.in(u / burstU);
        const post = clamp01((u - burstU) / (1 - burstU));
        return 0.38 * Math.sin(Math.PI * clamp01(post * 0.78 + 0.18)) * (1 - 0.5 * post);
      },
      bloom: soft ? 0.88 : 0,
    },
  });

  // Soft golden treasure bloom lifting from the open chest (soft themes only, under the same `seam` part).
  if (soft) {
    fx.shape(glow, {
      name: 'seam',
      at: BURST - 0.04,
      dur: 0.74,
      pos: (u) => [0, 0.24 + 0.45 * rayH * ease.outCubic(u)],
      size: [(u) => (0.95 * W + 0.35) * (0.55 + 0.65 * ease.out(u)), (u) => (0.58 * rayH + 0.32) * (0.5 + 0.7 * ease.out(u))],
      color: 'gold',
      color2: hot('seam'),
      glow: 0.82,
      alpha: keys([0, 0], [0.14, 0.48], [0.5, 0.28], [0.92, 0]),
      p: { power: 1.85 },
    });
  }

  fx.light({
    name: 'seam',
    at: 0,
    dur: DURATION - 0.1,
    pos: [0, 0.35],
    color: 'gold',
    intensity: keys([0, 0.25], [BURST / (DURATION - 0.1), 0.75], [(BURST + 0.1) / (DURATION - 0.1), 1.9], [0.74, 0.48], [1, 0]),
    radius: 2.2 * W + 1.5,
  });

  // ---- 3. Hinges (iron hinge straps & trembling pins along the oak lid seam) ----
  const hingeDur = BURST + 0.56;
  const hingeBurstU = BURST / hingeDur;
  const hingeQuadW = 0.88 * W + 0.28;
  const hingeQuadH = 0.5 * W + 0.26;

  fx.shape(chestHinges, {
    name: 'hinges',
    dur: hingeDur,
    pos: (u) => {
      if (u < hingeBurstU) {
        const s = shiverOffset(u / hingeBurstU, tremor * 1.35, phase + 0.6, calm);
        return [s[0], 0.02 + s[1]];
      }
      const post = clamp01((u - hingeBurstU) / (1 - hingeBurstU));
      return [0, 0.02 + 0.08 * ease.outCubic(clamp01(post / 0.25))];
    },
    size: [
      (u) => {
        if (u < hingeBurstU) return hingeQuadW;
        const post = clamp01((u - hingeBurstU) / (1 - hingeBurstU));
        const sc = post < 0.16 ? 1 + 0.14 * ease.out(post / 0.16) : 1.14 * (1 - ease.in(clamp01((post - 0.16) / 0.72)));
        return flat && post > 0.16 && sc < 0.26 ? 0 : hingeQuadW * Math.max(0, sc);
      },
      (u) => {
        if (u < hingeBurstU) return hingeQuadH;
        const post = clamp01((u - hingeBurstU) / (1 - hingeBurstU));
        const sc = post < 0.16 ? 1 + 0.16 * ease.out(post / 0.16) : 1.16 * (1 - ease.in(clamp01((post - 0.16) / 0.72)));
        return flat && post > 0.16 && sc < 0.26 ? 0 : hingeQuadH * Math.max(0, sc);
      },
    ],
    color: 'gold',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.68 : 0,
    alpha: flat ? (u) => (u < 0.9 ? 1 : 0) : keys([0, 0], [0.08, 0.96], [0.68, 0.88], [0.94, 0]),
    p: {
      count: hinges,
      span: hinges > 1 ? 0.54 : 0,
      pin: Math.min(0.125, (0.082 + 0.016 * chunk) * (hinges >= 4 ? 0.88 : 1)),
      flare: (u) => {
        if (u < hingeBurstU) {
          const pre = u / hingeBurstU;
          const pulseGlint = calm ? 0.42 : 0.3 + 0.42 * Math.abs(Math.sin(pre * TAU * 3.5));
          return pulseGlint * (0.55 + 0.45 * pre);
        }
        const post = clamp01((u - hingeBurstU) / (1 - hingeBurstU));
        return Math.max(0, 1.2 * (1 - ease.out(post)));
      },
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 4. Rays (fan of broad volumetric treasure light shafts bursting upward from the opened chest lid) ----
  const rayDur = 0.74;
  const rayDefs: readonly { frac: number; len: number; w: number; paint: Role | readonly Role[] }[] = [
    { frac: 0, len: 1.0, w: 0.48, paint: soft ? ['gold', 'gold', hot('rays')] : 'gold' },
    { frac: -0.5, len: 0.86, w: 0.36, paint: soft ? ['secondary', 'gold', 'accent'] : 'accent' },
    { frac: 0.5, len: 0.86, w: 0.36, paint: soft ? ['secondary', 'gold', 'accent'] : 'accent' },
    { frac: -1.0, len: 0.72, w: 0.28, paint: soft ? ['secondary', 'accent', 'gold'] : 'secondary' },
    { frac: 1.0, len: 0.72, w: 0.28, paint: soft ? ['secondary', 'accent', 'gold'] : 'secondary' },
  ];
  const rayBaseW = Math.min(0.42 * W + 0.26, 1.15);
  for (const r of rayDefs) {
    const baseX = r.frac * 0.4 * W;
    const ang = UP - r.frac * spread * 0.55;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const len = rayH * r.len;
    const wPeak = r.w * rayBaseW * (flat ? 0.85 : 1.08);
    fx.ribbon({
      name: 'rays',
      at: BURST,
      dur: rayDur,
      path: (s, u) => {
        const reach = len * (0.3 + 0.7 * ease.outCubic(clamp01(u / 0.42)));
        const sway = calm ? 0 : 0.045 * W * Math.sin(u * Math.PI + r.frac * 2) * s;
        return [baseX + dx * reach * s + sway, 0.08 + dy * reach * s];
      },
      head: ramp(0, 1, ease.outExpo),
      tail: keys([0, 0], [0.48, 0], [0.9, 0.86], [1, 1]),
      width: keys([0, 0], [0.1, wPeak], [0.44, wPeak * 0.9], [0.84, 0], [1, 0]),
      // Volumetric fan taper: narrower at the chest seam, broadening into a warm light beam, then dissolving softly at the top.
      taper: (s) => (0.28 + 0.95 * ease.out(clamp01(s / 0.65))) * (1 - 0.88 * ease.in(clamp01((s - 0.58) / 0.42))),
      color: r.paint,
      alpha: flat ? (u) => (u < 0.86 ? 1 : 0) : keys([0, 0], [0.08, 0.64], [0.44, 0.54], [0.88, 0]),
      glow: soft ? 0.78 : 0.12,
      segments: 18,
    });
  }

  // ---- 5. Sparkles (treasure starburst glints leaping from the seam with real gravity) ----
  if (fx.p.sparkles > 0) {
    const spCount = fx.p.sparkles * fx.intensity * (pix ? 0.75 : 1);
    const spSize = pix ? 0.09 : flat ? 0.12 : 0.19;
    const spSizeOver = flat ? keys([0, 0.25], [0.22, 1], [0.72, 0.5], [0.73, 0]) : bump(0.24);
    const spAlphaOver = flat ? fade(0, 0) : fade(0.05, 0.35);

    // Subtle metallic sparks jumping off the shivering hinges before burst.
    fx.sprites({
      name: 'sparkles',
      at: 0.05,
      emit: BURST - 0.1,
      sprite: 'spark',
      count: Math.max(3, Math.round(spCount * 0.32)),
      life: [0.2, 0.28],
      from: { shape: 'line', from: [-0.45 * W, 0.04], to: [0.45 * W, 0.04] },
      dir: UP,
      spread: 1.1,
      speed: [0.65 + 0.45 * tremor, 1.35 + 0.7 * tremor],
      gravity: 3.4,
      drag: 1.2,
      size: [0.05, 0.082],
      aspect: pix ? 1 : [1.8, 3.0],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.74, 0.45], [0.75, 0]) : fall(0.3),
      alphaOver: spAlphaOver,
      color: [hot('sparkles'), 'accent', 'secondary'],
      glow: 0.88,
    });

    // Main celebratory burst of treasure starbursts arcing out of the opened lid.
    fx.sprites({
      name: 'sparkles',
      at: BURST,
      emit: 0.08,
      sprite: 'flare',
      count: spCount,
      life: [0.36, 0.64],
      from: { shape: 'line', from: [-0.52 * W, 0.08], to: [0.52 * W, 0.08] },
      dir: UP,
      spread: Math.min(2.1, spread * 1.45 + 0.45),
      speed: [1.6 + 0.45 * rayH, 2.9 + 0.72 * rayH],
      gravity: 3.4,
      drag: 1.75,
      size: [spSize * 0.75, spSize * 1.4],
      sizeOver: spSizeOver,
      rot: pix ? 0 : [0, 1.5],
      spin: pix || calm ? 0 : [-2.6, 2.6],
      alphaOver: spAlphaOver,
      color: [hot('sparkles'), 'accent', 'gold', 'secondary'],
      glow: soft ? 0.92 : 0.25,
    });
  }

  // ---- 6. Motes (buoyant rising golden treasure motes climbing out of the lid) ----
  if (fx.p.motes > 0) {
    const moteCount = fx.p.motes * fx.intensity;
    const moteSize: readonly [number, number] = pix ? [0.052, 0.085] : flat ? [0.065, 0.11] : [0.085, 0.15];
    const moteSizeOver = flat ? keys([0, 0.45], [0.16, 1], [0.66, 0.72], [0.8, 0.45], [0.81, 0]) : keys([0, 0.3], [0.16, 1], [0.72, 0.8], [1, 0]);
    const moteAlphaOver = flat ? fade(0, 0) : fade(0.08, 0.36);

    // Pre-burst golden dust leaking gently from the shivering crack.
    fx.sprites({
      name: 'motes',
      at: 0.04,
      emit: BURST - 0.08,
      sprite: 'mote',
      count: Math.max(3, Math.round(moteCount * 0.25)),
      life: [0.28, 0.4],
      from: { shape: 'line', from: [-0.46 * W, 0.04], to: [0.46 * W, 0.04] },
      dir: UP,
      spread: 0.55,
      speed: [0.28, 0.68],
      gravity: -0.95,
      drag: 1.1,
      wobble: { amp: calm ? 0.02 : 0.06 * W, freq: 1.4 },
      size: [moteSize[0] * 0.85, moteSize[1] * 0.95],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['gold', 'accent'],
      glow: 0.92,
    });

    // Main rising plume of buoyant golden motes and jewel glints after the lid bursts open.
    fx.sprites({
      name: 'motes',
      at: BURST,
      emit: 0.14,
      sprite: 'mote',
      count: moteCount,
      life: [0.4, 0.64],
      from: { shape: 'box', w: 0.98 * W, h: 0.22, at: [0, 0.14] },
      dir: UP,
      spread: Math.min(1.3, spread * 0.95 + 0.25),
      speed: [0.5 * rayH, 1.0 * rayH],
      gravity: -1.45,
      drag: 1.15,
      wobble: { amp: calm ? 0.02 : 0.1 * W, freq: 1.5 },
      size: moteSize,
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: onDark ? [hot('motes'), 'gold', 'accent', 'secondary'] : ['gold', 'accent', 'secondary'],
      glow: 0.96,
    });
  }

  // ---- Signal, camera feel & sound ----
  fx.signal('open', BURST);
  fx.feel({ at: 0.08, shake: Math.min(0.22, 0.06 * tremor * k) });
  fx.feel({ at: BURST, shake: Math.min(0.45, 0.22 * k), zoom: 0.032, hitstop: 26 });
  fx.sound('charge', { at: 0, pitch: 1.12, volume: 0.42 });
  fx.sound('pop', { at: BURST, pitch: 0.92, volume: 0.72 });
  fx.sound('sparkle', { at: BURST + 0.03, pitch: 1.05, volume: 0.82 });
  fx.sound('coin', { at: BURST + 0.1, pitch: 1.08, volume: 0.6 });
}

export default defineEffect({
  id: 'reward.treasure-chest-open-glow',
  title: 'Treasure Chest Open Glow',
  category: 'reward',
  kind: 'glow',
  objects: ['hinges'],
  use: 'A treasure chest lid shivers at its hinges and bursts open with warm treasure light: place it on the chest lip when the player opens it.',
  find: {
    en: ['treasure chest', 'chest open', 'loot box', 'reward glow', 'lid tremor', 'gold burst', 'hinge', 'jackpot'],
    zh: ['宝箱开启', '开箱光芒', '宝藏', '奖励', '金光喷涌', '战利品'],
  },
  events: ['chest.open', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  center: [0, 1.1],
  extentMax: 4.8,
  source: 'treasure-chest-open-glow/oak-lid-hinge-tremor',
  params: {
    chestWidth: {
      default: 1.5,
      min: 0.8,
      max: 2.5,
      about: 'Width of the chest lid seam and iron hinge line, in units; 1.5 fits a standard dungeon chest.',
    },
    tremorAmplitude: {
      default: 1,
      min: 0.2,
      max: 2.2,
      about: 'How strongly the oak lid and iron hinges shiver before bursting open: 0.2 is a faint creak, 2.2 a rattling jolt.',
    },
    hingeCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of iron hinge pins trembling and glinting along the chest seam; rounded to a whole number.',
    },
    rayHeight: {
      default: 2.2,
      min: 1.1,
      max: 3.4,
      about: 'How high the golden treasure light shafts climb when the lid flies open, in units.',
    },
    raySpread: {
      default: 0.75,
      min: 0.3,
      max: 1.35,
      about: 'How wide the fan of treasure light spreads outward as it rises, in radians.',
    },
    motes: {
      default: 20,
      min: 0,
      max: 44,
      about: 'Warm golden motes rising out of the opened chest; 0 for none.',
    },
    sparkles: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Bright treasure starburst glints leaping from the lid seam when it pops open; 0 for none.',
    },
    ringReach: {
      default: 1.4,
      min: 0.7,
      max: 2.3,
      about: 'Radius of the treasure light ring spilling across the floor at burst, in units.',
    },
  },
  variants: {
    mythic: {
      about: 'A legendary radiant hoard: towering golden-amber shafts, violent lid tremor, five gleaming hinges and a rich shower of motes.',
      colors: ['#ffd23f', '#ff6b1a', '#fff3a1'],
      params: { chestWidth: 2, tremorAmplitude: 1.8, hingeCount: 5, rayHeight: 3.1, motes: 38, sparkles: 24, ringReach: 2 },
      volume: 1.2,
    },
    arcane: {
      about: 'An enchanted violet relic chest: mystical magenta-indigo light spilling slowly in a wide fan with cool cyan glints.',
      colors: ['#c75cff', '#4b22b8', '#52f2ff'],
      speed: 0.78,
      params: { raySpread: 1.2, rayHeight: 2.6, hingeCount: 4, sparkles: 20 },
    },
    common: {
      about: 'A modest wooden supply crate: a quick, subtle tremor with two hinges, short rays, no floor ring and few sparkles.',
      colors: ['#e3a857', '#8c5327', '#ffe2a8'],
      speed: 1.3,
      params: { chestWidth: 1.1, tremorAmplitude: 0.5, hingeCount: 2, rayHeight: 1.35, motes: 8, sparkles: 5 },
      parts: { ring: { off: true } },
    },
    cursed: {
      about: 'A trapped mimic chest: eerie emerald-venom light snapping open with a sharp shiver and dense rising spores.',
      colors: ['#5ee843', '#23593a', '#d8ff52'],
      params: { tremorAmplitude: 2, raySpread: 0.45, motes: 34, sparkles: 8, hingeCount: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
