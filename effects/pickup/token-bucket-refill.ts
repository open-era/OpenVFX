import { bump, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { tokenBeadDrop, tokenBucketBase, tokenBucketRipple, tokenSplashCrown } from '../../shapes/pickup-token-bucket-refill.ts';

type Params =
  | 'dropSize'
  | 'rippleSpread'
  | 'dropHeight'
  | 'crownHeight'
  | 'crownTines'
  | 'splashCount'
  | 'rippleRings'
  | 'glints';

const UP = Math.PI / 2;
const DURATION = 1.15;
// Impact moment when the falling drop meets the empty bucket base.
const IMPACT = 0.42;
// Outer radius of the bucket wall inside the -1..1 shape quad, keeping margin for ink and soft halo.
const WALL_R = 0.80;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const dropS = fx.p.dropSize;
  const spread = fx.p.rippleSpread;
  const height = calm ? fx.p.dropHeight * 0.55 : fx.p.dropHeight;
  const crownH = fx.p.crownHeight;
  const tines = Math.round(fx.p.crownTines);
  const rings = Math.round(fx.p.rippleRings);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const baseQuad = spread / WALL_R;

  // ---- 1. Empty tin bucket base (0 .. 1.07 s): stays full size until the ripple finishes at 0.94 s, then shrinks shut cleanly.
  const baseSize = (u: number): number => {
    if (u < 0.10) return baseQuad * (0.35 + 0.65 * ease.outCubic(u / 0.10));
    if (u < 0.89) return baseQuad;
    const t = clamp01((u - 0.89) / 0.11);
    const s = 1 - ease.inCubic(t);
    return flat && s < 0.30 ? 0 : baseQuad * s;
  };
  // Wall flash swells briefly as the primary ripple reaches the tin wall (~0.84 s, u ~ 0.78 of 1.07 s).
  const wallFlash = keys([0, 0], [0.64, 0], [0.78, 1], [0.88, 0.18], [1, 0]);
  const wetness = keys([0, 0], [0.38, 0], [0.44, 1], [0.85, 0.8], [1, 0]);

  fx.shape(tokenBucketBase, {
    name: 'bucketBase', dur: 1.07, space: 'ground', size: baseSize,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.18 : 0,
    alpha: flat ? 1 : keys([0, 0.2], [0.1, 1], [0.87, 1], [1, 0]),
    p: { radius: WALL_R, rimWidth: 0.095, wetness, wallFlash },
  });

  // ---- 2. Single bead gathering at the lip (0 .. 0.24 s) and accelerating down into the base (0.24 .. IMPACT).
  const beadQuad = 0.45 * dropS;
  const gatherEnd = 0.56;
  const dropPos = (u: number): readonly [number, number] => {
    if (u <= gatherEnd) {
      const g = u / gatherEnd;
      return [0, height - 0.08 * dropS * g * g];
    }
    const f = clamp01((u - gatherEnd) / (1 - gatherEnd));
    const fallCurve = calm ? f : f * f;
    return [0, (height - 0.08 * dropS) * (1 - fallCurve)];
  };
  const dropQuadSize = (u: number): number => {
    if (u < 0.35) return beadQuad * (0.28 + 0.72 * ease.outCubic(u / 0.35));
    if (u < 0.94) return beadQuad;
    return beadQuad * (1 - (u - 0.94) / 0.06);
  };
  const dropStretch = (u: number): number => {
    if (u <= gatherEnd) return 0.12 + 0.52 * ease.in(u / gatherEnd);
    const f = (u - gatherEnd) / (1 - gatherEnd);
    return calm ? 0.45 : 0.64 + 0.36 * f;
  };

  fx.shape(tokenBeadDrop, {
    name: 'drop', dur: IMPACT, pos: dropPos, size: dropQuadSize,
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.85 : 0.15,
    p: { radius: 0.54, stretch: dropStretch, glowAmt: soft ? 0.9 : 0.2 },
  });

  // ---- 3. Impact splash crown (at IMPACT .. IMPACT + 0.38 s): arches open cleanly inside the bucket wall, then collapses.
  const rawCrown = (0.64 + 0.24 * dropS) * (0.75 + 0.32 * crownH);
  const crownQuad = Math.min(spread * 0.96, rawCrown);
  const crownOpen = (u: number): number => {
    if (u < 0.34) return ease.outCubic(u / 0.34);
    const d = clamp01((u - 0.34) / 0.66);
    const s = 1 - ease.in(d);
    return flat && s < 0.22 ? 0 : s;
  };
  fx.shape(tokenSplashCrown, {
    name: 'crown', at: IMPACT - 0.01, dur: 0.38,
    pos: [0, 0.22 * crownQuad], size: crownQuad,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.62 : 0.14,
    alpha: flat ? 1 : keys([0, 0.7], [0.22, 1], [0.76, 0.85], [1, 0]),
    p: {
      spread: 0.74,
      height: 0.78,
      tines,
      open: crownOpen,
      thickness: flat ? 0.17 : 0.14,
    },
  });

  // Soft impact light bloom + world light sharing part 'crown'.
  if (soft) {
    fx.shape(glow, {
      name: 'crown', at: IMPACT, dur: 0.24, size: 0.68 * spread * (0.65 + 0.35 * dropS),
      color: 'accent', color2: 'core', glow: 0.9,
      alpha: keys([0, 0.52], [0.2, 0.68], [1, 0]), p: { power: 1.9 },
    });
  }
  fx.light({
    name: 'crown', at: IMPACT, dur: 0.55, pos: [0, 0.3], color: 'primary',
    intensity: keys([0, 1.4], [0.2, 1.1], [1, 0]), radius: 2.6 * spread + 0.8,
  });

  // ---- 4. Bright concentric ring running out to the bucket wall and vanishing BEFORE the bucket shrinks (0.42 .. 0.94 s).
  const rippleDur = 0.52;
  const baseRingW = (flat ? 0.14 : 0.115) * (0.78 + 0.22 * dropS);
  // Hold crisp readable width across the travel to the wall, then thin cleanly to zero inside the rim without breaking into dots.
  const rippleCurve = keys([0, 1], [0.68, 0.62], [0.88, 0.35], [1, 0]);
  const rippleWidth = (u: number): number => {
    const w = baseRingW * rippleCurve(u);
    return flat && w < 0.038 ? 0 : w;
  };
  fx.shape(tokenBucketRipple, {
    name: 'ripple', at: IMPACT, dur: rippleDur, space: 'ground', size: baseQuad,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.88 : 0.18,
    alpha: flat ? 1 : keys([0, 0.88], [0.25, 1], [0.76, 0.72], [1, 0]),
    p: {
      radius: ramp(0.10, WALL_R * 0.94, ease.outCubic),
      width: rippleWidth,
      rings,
      echoFade: flat ? 1 : keys([0, 0.95], [0.72, 0.78], [1, 0]),
      wallRadius: WALL_R,
    },
  });

  // ---- 5. Ballistic splash beads flung outward and falling under real downward gravity.
  if (fx.p.splashCount >= 1) {
    const beadSize = (soft ? 0.095 : 0.082) * (0.72 + 0.28 * dropS) * (pix ? 0.85 : 1);
    const launch = (calm ? 1.4 : 2.9) * (0.65 + 0.35 * crownH);
    fx.sprites({
      name: 'splashDrops', at: IMPACT, sprite: 'drop', count: Math.round(fx.p.splashCount * k), emit: 0.04,
      life: [0.36, 0.56], from: { shape: 'ring', r: 0.24 * spread, at: [0, 0.08] },
      dir: UP, spread: 1.45, speed: [launch * 0.68, launch * 1.25],
      gravity: (calm ? 3.5 : 7.0), drag: 0.65,
      size: [beadSize * 0.78, beadSize * 1.22], aspect: pix ? [1, 1.35] : [1.35, 1.95],
      sizeOver: flat ? keys([0, 0.5], [0.18, 1], [0.76, 0.72], [0.88, 0]) : keys([0, 0.4], [0.18, 1], [0.85, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.3),
      color: ['core', 'primary', 'secondary'], glow: soft ? 0.9 : 0.2,
    });
  }

  // ---- 6. Crisp token-refill sparkles popping upward when the drop lands.
  if (fx.p.glints >= 1) {
    const glintSize = (soft ? 0.165 : pix ? 0.105 : 0.14) * (0.75 + 0.25 * dropS);
    fx.sprites({
      name: 'glints', at: IMPACT + 0.02, sprite: 'flare', count: Math.round(fx.p.glints * k), emit: 0.08,
      life: [0.34, 0.54], from: { shape: 'disc', r: 0.45 * spread, at: [0, 0.16] },
      dir: UP, spread: 1.2, speed: [calm ? 0.8 : 1.5, calm ? 1.5 : 2.65],
      gravity: calm ? -0.6 : -1.25, drag: 2.0,
      size: [glintSize * 0.75, glintSize * 1.25],
      sizeOver: flat ? keys([0, 0.35], [0.28, 1], [0.74, 0.6], [0.82, 0]) : bump(0.28),
      rot: pix ? 0 : [0, 1.57], spin: calm || pix ? 0 : [-3.5, 3.5],
      alphaOver: flat ? undefined : fade(0.08, 0.35),
      color: ['core', 'accent', 'accent'], glow: 1,
    });
  }

  fx.sound('pop', { at: IMPACT - 0.01, volume: 0.72, pitch: 1.05 });
  fx.sound('sparkle', { at: IMPACT + 0.04, volume: 0.45, pitch: 1.18 });
  if (!calm) {
    fx.feel({ at: IMPACT, shake: 0.04, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'pickup.token-bucket-refill',
  title: 'Token bucket first drop',
  category: 'pickup',
  kind: 'drops',
  objects: ['bucketBase'],
  source: 'token-bucket-refill/token-bucket-first-drop',
  use: 'A rate-limit bucket, energy meter or charge slot receives a fresh drop: a single bead gathers at the lip, plunges into the empty tin base with a splash crown and sends bright rings out to the wall. Play at the bucket base.',
  find: {
    en: ['token bucket', 'first drop', 'water drop', 'refill drop', 'bucket splash', 'drip ripple', 'energy refill', 'charge tick', 'cistern drop'],
    zh: ['令牌桶补水', '第一滴水', '水滴落桶', '能量回充', '水花冠', '涟漪波纹', '冷却充能'],
  },
  events: ['pickup.item', 'pickup.powerup', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0.25],
  // At rippleSpread 2.2 (baseQuad 2.75), dropHeight 2.3 and dropSize 1.8, furthest points stay within 3.6 units of [0, 0.25].
  extentMax: 3.6,
  elemental: true,
  params: {
    dropSize: { default: 1.0, min: 0.5, max: 1.8, about: 'Size of the water bead gathering at the lip and falling into the bucket.' },
    rippleSpread: { default: 1.35, min: 0.7, max: 2.2, about: 'Radius in units of the tin bucket base and the bright ring that runs to its wall.' },
    dropHeight: { default: 1.45, min: 0.7, max: 2.3, about: 'Height in units above the bucket base where the drop gathers before letting go.' },
    crownHeight: { default: 1.0, min: 0.45, max: 1.8, about: 'Height and prominence of the liquid splash crown on impact.' },
    crownTines: { default: 7, min: 5, max: 11, about: 'Number of scalloped splash tines around the crown rim; rounded to a whole number.' },
    splashCount: { default: 12, min: 0, max: 28, about: 'Water beads flung outward from the impact crown; 0 for none.' },
    rippleRings: { default: 2, min: 1, max: 3, about: 'Number of concentric bright rings running out to the bucket wall; rounded to a whole number.' },
    glints: { default: 8, min: 0, max: 20, about: 'Bright refill sparkles popping up when the drop lands; 0 for none.' },
  },
  variants: {
    mercury: {
      about: 'A heavy silver droplet landing in a deep steel basin with a bold splash crown and crisp twin rings.',
      colors: ['#c8e2ff', '#5c7394', '#ffffff'],
      params: { dropSize: 1.35, crownHeight: 1.3, splashCount: 16, glints: 4 },
      pitch: 0.82,
    },
    elixir: {
      about: 'A vibrant emerald-gold energy drop refilling a mana vessel with triple rings and a bright burst of sparkles.',
      colors: ['#3ef09a', '#167a63', '#ffe866'],
      params: { rippleRings: 3, glints: 18, crownHeight: 1.25, dropSize: 1.15 },
      pitch: 1.15,
    },
    amberToken: {
      about: 'A thick golden resin drop falling slowly from high above with a low crown and no loose spray.',
      colors: ['#ffbe3b', '#9e5314', '#fff099'],
      speed: 0.72,
      params: { dropHeight: 2.0, dropSize: 1.3, crownHeight: 0.65, splashCount: 0, glints: 12 },
    },
    quickTick: {
      about: 'A tiny, brisk rate-limit drip for rapid token refills: small bead, compact ring and light sparkle.',
      speed: 1.35,
      params: { dropSize: 0.6, rippleSpread: 0.85, dropHeight: 0.9, splashCount: 5, glints: 4 },
      volume: 0.65,
    },
    cistern: {
      about: 'A wide stone cistern refill: large drop plunging from high up into a broad basin with three far-reaching rings.',
      params: { rippleSpread: 2.05, dropHeight: 2.0, dropSize: 1.45, rippleRings: 3, crownTines: 9, splashCount: 22 },
      pitch: 0.78,
      volume: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
