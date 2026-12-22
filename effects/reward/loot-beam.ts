import { bump, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { lootCrown, lootPillar } from '../../shapes/loot-beam.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'rarity' | 'height' | 'width' | 'ringSize' | 'motes' | 'crownSize' | 'shimmer' | 'taper';

const UP = Math.PI / 2;
// Two seconds: matches the 2 s ground ring breath and divides cleanly at 15 fps (toon) and 12 fps (pixel).
const PERIOD = 2;
// Seconds the initial column takes to shoot skyward from the dropped item.
const OPEN = 0.15;
// Seconds the pillar takes to narrow shut when picked up / stopped.
const RELEASE = 0.45;
// Extra quad margin on floor rings so outer glow never clips against quad edges.
const ROOM = 1.25;

// Rarity tiers 0..4 map to the five roles specified by the brief, each paired with a supporting accent role.
const RARITY_ROLES: readonly Role[] = ['light', 'good', 'primary', 'accent', 'gold'];
const RARITY_SUB: readonly Role[] = ['light', 'good', 'secondary', 'secondary', 'accent'];

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const tier = Math.max(0, Math.min(4, Math.round(fx.p.rarity)));
  const role = RARITY_ROLES[tier] ?? 'accent';
  const sub = RARITY_SUB[tier] ?? 'secondary';
  const H = fx.p.height;
  const W = fx.p.width;
  const ringR = fx.p.ringSize;
  const moteRate = fx.p.motes;
  const crownScale = fx.p.crownSize;
  const shimmer = fx.p.shimmer;
  const taper = fx.p.taper;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light';
  const bloom = soft ? (lightBg ? 0.6 : 1) : 0;

  const hot: Role = 'core';
  const motePaint: readonly Role[] = [hot, sub, sub];
  const glintPaint: readonly Role[] = [hot, sub, role];

  // Pillar quad sizing: h0 = 0.08 sits at floor y = 0 and h1 = 0.94 sits at y = H; extra margin prevents quad clipping.
  const pillarSpan = 0.94 - 0.08;
  const pillarHalfH = H / (2 * pillarSpan);
  const pillarHalfW = W * (soft ? 1.9 : 1.25);
  const pillarUvW = soft ? 0.31 : Math.min(0.6, 0.47 * Math.sqrt(chunk));
  const pillarPos: readonly [number, number] = [0, (0.5 - 0.08) * 2 * pillarHalfH];
  // Outer base flare wrapping the lower portion of the beam in the supporting role.
  const flareHalfH = (H * 0.62) / (2 * pillarSpan);
  const flareHalfW = W * (soft ? 2.2 : 1.62);
  const flarePos: readonly [number, number] = [0, (0.5 - 0.08) * 2 * flareHalfH];
  const introPhase = ramp(-OPEN / PERIOD, 0);
  const pillarCommon = { width: pillarUvW, taper, shimmer, calm: calm ? 1 : 0, bloom };
  const flareCommon = { width: pillarUvW, taper: Math.min(0.86, taper + 0.10), shimmer, calm: calm ? 1 : 0, bloom };

  // Closing curves: narrow outer flare in first, then main pillar cleanly to zero on flat and soft themes alike.
  const pillarClose = {
    p: { width: keys([0, 1], [0.6, 0]) },
    size: keys([0, 1], [0.62, 1], [0.65, 0]),
  };
  const flareClose = {
    p: { width: keys([0, 1], [0.44, 0]) },
    size: keys([0, 1], [0.46, 1], [0.49, 0]),
  };
  const shrinkOut = { size: keys([0, 1], [0.4, 0]) };
  const breathe = pulse(1);

  // ---- 1. Floor rings at the dropped item's feet: fast launch shock-ring + gentle 2 s breathing ring.
  const ringQuad = ringR * ROOM;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', loop: false, space: 'ground', dur: 0.32, size: ringQuad * 1.15, color: sub, color2: hot, glow: 0,
      p: {
        radius: ramp(0.22 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: keys([0, 0.14 * chunk / ROOM], [0.25, 0.11 * chunk / ROOM], [0.85, 0.02 / ROOM], [0.92, 0]),
      },
      close: { size: keys([0, 1], [0.45, 0]) },
    });
    fx.shape(solidRing, {
      name: 'ring', at: 0.08, space: 'ground', size: ringQuad, color: sub, color2: hot, glow: 0,
      p: {
        radius: (u) => (0.64 + (calm ? 0.04 : 0.14 * breathe(u))) / ROOM,
        width: (u) => ((0.065 + 0.025 * breathe(u)) * chunk) / ROOM,
      },
      close: { size: keys([0, 1], [0.65, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', loop: false, space: 'ground', dur: 0.34, size: ringQuad * 1.15, color: sub, color2: hot, glow: 0.9,
      alpha: keys([0, 0.8], [0.18, 0.95], [1, 0]),
      p: { radius: ramp(0.2 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.15 / ROOM, 0.025 / ROOM, ease.out), bloom: 0.85 },
      close: { alpha: keys([0, 1], [0.45, 0]) },
    });
    fx.shape(ring, {
      name: 'ring', at: 0.08, space: 'ground', size: ringQuad, color: sub, color2: hot, glow: 0.75,
      alpha: (u) => (lightBg ? 0.65 : 0.55) + 0.28 * breathe(u),
      p: {
        radius: (u) => (0.64 + (calm ? 0.04 : 0.14 * breathe(u))) / ROOM,
        width: (u) => (0.065 + 0.025 * breathe(u)) / ROOM,
        bloom: 0.75,
      },
      close: { size: keys([0, 1], [0.68, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  // ---- 2. Soft radiant base glow at the dropped item (soft themes only).
  if (soft) {
    const glowScale = lightBg ? 0.45 : 1;
    fx.shape(glow, {
      name: 'glow', space: 'ground', size: ringR * 1.15, color: sub, color2: role, glow: 0.95,
      alpha: (u) => (0.42 + 0.16 * breathe(u)) * glowScale, p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.65, 0]), size: keys([0, 1], [0.7, 0]) },
    });
    fx.shape(glow, {
      name: 'glow', pos: [0, H * 0.2], size: [W * 1.5, H * 0.34], color: role, color2: hot, glow: 0.85,
      alpha: (u) => (0.32 + 0.12 * shimmer * breathe(u)) * glowScale, p: { power: 2.0 },
      close: { alpha: keys([0, 1], [0.65, 0]), size: keys([0, 1], [0.7, 0]) },
    });
  }

  // ---- 3. Tall pillar of light: outer base flare + main shaft shoot up in 0.15 s, then hold seamlessly over 2 s.
  fx.shape(lootPillar, {
    name: 'pillar', loop: false, dur: OPEN,
    pos: flarePos, size: [flareHalfW, flareHalfH],
    color: sub, color2: role, glow: soft ? 0.82 : 0.12,
    alpha: soft ? 0.8 : 1,
    p: { ...flareCommon, reach: ramp(0.06, 1, ease.outExpo), loop: 0, phase: introPhase },
    close: { p: { width: keys([0, 1], [0.45, 0]) }, size: keys([0, 1], [0.48, 0]) },
  });
  fx.shape(lootPillar, {
    name: 'pillar', at: OPEN,
    pos: flarePos, size: [flareHalfW, flareHalfH],
    color: sub, color2: role, glow: soft ? 0.82 : 0.12,
    alpha: soft ? 0.8 : 1,
    p: { ...flareCommon, reach: 1, loop: 1, phase: 0 },
    close: flareClose,
  });
  fx.shape(lootPillar, {
    name: 'pillar', loop: false, dur: OPEN,
    pos: pillarPos, size: [pillarHalfW, pillarHalfH],
    color: role, color2: hot, glow: soft ? 0.9 : 0.15,
    p: { ...pillarCommon, reach: ramp(0.06, 1, ease.outExpo), loop: 0, phase: introPhase },
    close: { p: { width: keys([0, 1], [0.45, 0]) }, size: keys([0, 1], [0.48, 0]) },
  });
  fx.shape(lootPillar, {
    name: 'pillar', at: OPEN,
    pos: pillarPos, size: [pillarHalfW, pillarHalfH],
    color: role, color2: hot, glow: soft ? 0.9 : 0.15,
    p: { ...pillarCommon, reach: 1, loop: 1, phase: 0 },
    close: pillarClose,
  });

  // ---- 4. Motes rising slowly inside the pillar (plus a quick launch burst at start).
  if (moteRate > 0) {
    const moteScale = 1 / Math.sqrt(chunk);
    fx.sprites({
      name: 'motes', loop: false, sprite: 'spark',
      count: Math.round(Math.min(18, 4 + moteRate * 0.4) * k), emit: OPEN, life: [0.25, 0.45],
      from: { shape: 'box', w: W * 0.9, h: 0.4, at: [0, 0.2] },
      dir: UP, spread: 0.25, speed: [2.2, 4.6], gravity: -2.0, drag: 1.4,
      size: [0.055 * moteScale, 0.095 * moteScale], aspect: pix ? 1 : [2.2, 3.8],
      sizeOver: bump(0.22), alphaOver: pix ? fade(0.04, 0) : fade(0.06, 0.35),
      color: motePaint, glow: 1, close: shrinkOut,
    });
    // Standing stream: max life 1.0 divides PERIOD = 2.0 cleanly so the loop closes seamlessly.
    fx.sprites({
      name: 'motes', at: OPEN * 0.6, sprite: 'mote',
      rate: moteRate * fx.intensity, life: [0.65, 1.0],
      from: { shape: 'box', w: W * 1.45, h: H * 0.66, at: [0, H * 0.38] },
      dir: UP, spread: 0.14, speed: [0.6, 1.2], gravity: -1.8, drag: 0.2,
      size: [0.095 * moteScale, 0.165 * moteScale],
      sizeOver: keys([0, 0.3], [0.18, 1], [0.76, 0.78], [1, 0]),
      alphaOver: pix ? fade(0.04, 0) : fade(0.1, 0.3),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.5 },
      color: motePaint, glow: 1, close: shrinkOut,
    });
  }

  // ---- 5. Twinkling crown at the top of the pillar for the highest rarity tiers (3: accent/epic, 4: gold/legendary).
  if (tier >= 3) {
    const tierBoost = tier >= 4 ? 1.32 : 1;
    const crownY = H * 0.94;
    const starR = 0.74 * crownScale * tierBoost * (1 + 0.14 * (chunk - 1));
    const spikes = tier >= 4 ? 6 : 4;
    // Twinkling central crown star, popping in right as the beam reaches the top and pulsing seamlessly every 2 s.
    fx.shape(lootCrown, {
      name: 'crown', loop: false, at: OPEN * 0.65, dur: 0.24,
      pos: [0, crownY], size: (u) => starR * (0.15 + 0.85 * ease.outBack(u)),
      rot: calm ? 0 : (u) => (u - 1) * 0.4,
      color: sub, color2: hot, glow: soft ? 0.95 : 0.2,
      p: { radius: 0.82, spikes, sharp: 2.1, inner: 0.24, bloom },
      close: { size: keys([0, 1], [0.45, 0]) },
    });
    fx.shape(lootCrown, {
      name: 'crown', at: OPEN * 0.65 + 0.24,
      pos: [0, crownY],
      size: (u) => starR * (0.86 + (calm ? 0.05 : 0.2 * (0.5 + 0.5 * Math.sin(u * TAU * 2)))),
      rot: calm ? 0 : (u) => u * TAU * (tier >= 4 ? 1 / 6 : 1 / 4),
      color: sub, color2: hot, glow: soft ? 0.95 : 0.2,
      p: { radius: 0.82, spikes, sharp: 2.1, inner: 0.24, bloom },
      close: { size: keys([0, 1], [0.56, 0]) },
    });
    // Orbiting / rising crown glints around the top star.
    const glintScale = 1 / Math.sqrt(chunk);
    fx.sprites({
      name: 'crown', at: OPEN, sprite: 'flare',
      rate: (tier >= 4 ? 10 : 6) * fx.intensity, life: [0.45, 1.0],
      from: { shape: 'ring', r: starR * 0.95, at: [0, crownY] },
      dir: UP, spread: 1.6, speed: [0.25, 0.65], gravity: -0.55, drag: 0.8,
      size: [0.14 * crownScale * glintScale, 0.24 * crownScale * glintScale],
      sizeOver: pix ? keys([0, 0.35], [0.24, 1], [0.74, 0.8], [1, 0]) : bump(0.3),
      rot: pix ? 0 : [0, 1.5], spin: calm || pix ? 0 : [-2.4, 2.4],
      alphaOver: pix ? fade(0.04, 0) : fade(0.1, 0.32),
      color: glintPaint, glow: 1, close: shrinkOut,
    });
  }

  // ---- 6. Light, subtle drop punch, and rarity-pitched chime sounds.
  fx.light({
    name: 'light', pos: [0, 1.2], color: role,
    intensity: (u) => (0.85 + 0.2 * tier + 0.22 * breathe(u)),
    radius: ringR * 2.6 + 1.8,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });
  fx.feel({ at: 0, zoom: 0.02 });
  fx.sound('rise', { volume: 0.65, pitch: 0.9 + 0.06 * tier });
  fx.sound('sparkle', { at: OPEN * 0.85, volume: 0.45 + 0.05 * tier, pitch: 1.0 + 0.08 * tier });
  fx.sound('sparkle', { when: 'stop', volume: 0.35, pitch: 1.3 });
}

export default defineEffect({
  id: 'reward.loot-beam',
  title: 'Loot beam',
  category: 'reward',
  kind: 'glow',
  objects: [],
  use: 'A tall rarity-coloured pillar of light marks a dropped item so players can spot it across the map; play at the item and stop it on pickup.',
  find: {
    en: ['loot beam', 'item beam', 'drop beam', 'rarity pillar', 'legendary drop', 'loot pillar', 'item drop light', 'beacon'],
    zh: ['掉落光柱', '装备光柱', '战利品光束', '稀有度光柱', '传说掉落', '物品光柱'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.04,
  extent: 4.9,
  center: [0, 3.8],
  // At height 11 with a crown at the top (y ~ 11.7): 11.7 - 3.8 = 7.9 units from center.
  extentMax: 8.2,
  params: {
    rarity: { default: 3, min: 0, max: 4, about: 'Rarity tier 0..4 picking the role (light, good, primary, accent, gold) and adding a twinkling top crown at tiers 3 and 4 (0 for none).' },
    height: { default: 8, min: 3.5, max: 11, about: 'Height of the light pillar in units; 8 stands tall enough to spot across a map.' },
    width: { default: 0.72, min: 0.28, max: 1.25, about: 'Width of the light pillar at its bright base, in units.' },
    ringSize: { default: 0.95, min: 0.45, max: 1.8, about: 'Radius of the breathing floor ring around the dropped item, in units.' },
    motes: { default: 16, min: 0, max: 40, about: 'Motes rising slowly inside the pillar per second (0 for none).' },
    crownSize: { default: 1, min: 0.4, max: 1.8, about: 'Size of the twinkling star crown at the top of tier 3 and 4 beams.' },
    shimmer: { default: 1, min: 0, max: 2, about: 'Strength of the rising light shimmer and breathing pulse along the pillar.' },
    taper: { default: 0.48, min: 0.15, max: 0.9, about: 'How strongly the pillar narrows from its bright base toward the top.' },
  },
  variants: {
    common: {
      about: 'A modest silver-white drop beam for common items: shorter, slender and with no crown at the top.',
      params: { rarity: 0, height: 4.8, width: 0.42, ringSize: 0.65, motes: 6 },
    },
    uncommon: {
      about: 'A crisp green beam for uncommon gear: medium height with steady rising motes and no crown.',
      params: { rarity: 1, height: 6.2, width: 0.52, motes: 12 },
    },
    rare: {
      about: 'A vivid sapphire-cyan pillar for rare drops: tall and sleek with a broad pulsing floor ring.',
      colors: ['#2fb8ff', '#1652d6', '#d8f6ff'],
      params: { rarity: 2, height: 7.6, width: 0.6, ringSize: 1.3, motes: 18 },
    },
    legendary: {
      about: 'A towering golden legendary beacon: tall broad blazing shaft, rich rising motes and a grand six-point crown.',
      params: { rarity: 4, height: 10.2, width: 0.92, ringSize: 1.45, motes: 34, crownSize: 1.5, shimmer: 1.6 },
      volume: 1.25,
    },
    mythic: {
      about: 'An otherworldly crimson mythic spire: tall, deeply pulsing shaft with diamond motes and a sharp star crown.',
      colors: ['#ff2e63', '#8a1240', '#ff2e63'],
      shapes: { mote: 'diamond', flare: 'star' },
      params: { rarity: 3, height: 9.6, width: 0.8, crownSize: 1.35, shimmer: 1.8, motes: 28 },
    },
    seamBeam: {
      about: 'A slender golden beam that shoots straight up from a capsule seam, tall and crownless with only a small floor ring.',
      colors: ['#ffcf5c', '#ff9a1f', '#fff2c4'],
      params: { rarity: 4, height: 10.6, width: 0.36, ringSize: 0.45, motes: 36, shimmer: 1.5, taper: 0.15 },
      parts: { glow: { off: true }, crown: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
