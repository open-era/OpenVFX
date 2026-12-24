import { defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dustGroundRing, soaringBirdShadow } from '../../shapes/shadow-circling-bird-shadows.ts';

type Params =
  | 'birds'
  | 'orbitRadius'
  | 'wingSpan'
  | 'orbitTurns'
  | 'shadeDepth'
  | 'edgeSoftness'
  | 'dust'
  | 'swirlWidth';

const DURATION = 3;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const birdCount = Math.max(2, Math.min(6, Math.round(fx.p.birds)));
  const orbitR = fx.p.orbitRadius * k;
  const span = fx.p.wingSpan * k;
  const rawTurns = fx.p.orbitTurns;
  const revs = calm ? 0 : Math.max(1, Math.round(rawTurns));
  const depth = fx.p.shadeDepth;
  const softEdge = fx.p.edgeSoftness;
  const swirlW = fx.p.swirlWidth * k;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Per-play seeded variation (keeps seamless loop while varying orientation and bird stagger across seeds).
  const baseAngle = fx.rand.angle();
  const dir = fx.rand.next() < 0.5 ? 1 : -1;
  const ringOffset = fx.rand.angle();

  // ---- 1. Subtle wind-combed dusty ground patch and dry sand-ripple tracks lying on the floor.
  const groundSize = orbitR + span * 0.72;
  fx.shape(dustGroundRing, {
    name: 'groundRing', space: 'ground',
    size: groundSize,
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: 1,
    glow: 0,
    close: { size: keys([0, 1], [0.3, 0]) },
    p: {
      radius: 0.72,
      width: (u) => Math.max(0.035, Math.min(0.17, (0.075 + 0.01 * Math.sin(u * TAU)) * (fx.p.swirlWidth / 0.11))),
      phase: (u) => ringOffset + (calm ? 0.1 * Math.sin(u * TAU) : dir * TAU * u),
      depth,
    },
  });

  // ---- 2. Delicate wind-blown dust wisps curving across the dusty ground beneath the birds.
  const swirlCount = 2;
  for (let i = 0; i < swirlCount; i += 1) {
    const rScale = 0.55 + i * 0.38;
    const phase0 = baseAngle + (i * TAU) / swirlCount + (fx.rand.next() - 0.5) * 0.4;
    const arcLen = 0.92 + i * 0.24;
    const bandW = swirlW * (0.72 + 0.22 * i);
    const swirlPath = (s: number, u: number): [number, number] => {
      const travel = calm ? 0.18 * Math.sin(u * TAU + i) : dir * TAU * u;
      const ang = phase0 + travel + (s - 0.5) * arcLen * dir;
      const rad = orbitR * rScale * (1 + 0.07 * Math.sin(s * Math.PI * 2 + u * TAU));
      return [Math.cos(ang) * rad, Math.sin(ang) * rad];
    };
    const swirlColor: Role | Role[] = soft
      ? ['primary', 'accent', own('dustSwirls') ? 'primary' : 'core']
      : i % 2 === 0 ? 'primary' : 'accent';
    fx.ribbon({
      name: 'dustSwirls', space: 'ground',
      path: swirlPath,
      head: 1,
      tail: 0,
      width: bandW,
      taper: (s) => Math.sin(s * Math.PI) ** 1.0,
      color: swirlColor,
      alpha: soft ? 0.72 : 1,
      glow: soft ? 0.16 : 0,
      segments: 16,
      close: { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.28, 1], [0.3, 0]) },
    });
  }

  // ---- 3. Circling soaring bird shadows gliding in a thermal over the dusty ground (hero layer).
  const bankBase = dir * (0.14 + 0.08 * rawTurns);
  for (let i = 0; i < birdCount; i += 1) {
    const slotFrac = i / birdCount;
    const phase = baseAngle + slotFrac * TAU + (fx.rand.next() - 0.5) * 0.3;
    const radiusMult = 0.72 + 0.34 * ((i % 3) / 2) + (fx.rand.next() - 0.5) * 0.06;
    const sizeMult = 0.88 + 0.22 * ((i * 2) % 3) * 0.5;
    const flexPhase = fx.rand.angle();
    const wobbleAmp = calm ? 0.02 : 0.065;

    const birdAngle = (u: number): number => (
      calm
        ? phase + dir * 0.22 * Math.sin(u * TAU + slotFrac * TAU)
        : phase + dir * TAU * revs * u
    );
    const birdRadius = (u: number): number => (
      orbitR * radiusMult * (1 + wobbleAmp * Math.sin(u * TAU + flexPhase))
    );

    fx.shape(soaringBirdShadow, {
      name: 'birdShadows', space: 'ground',
      pos: (u) => {
        const a = birdAngle(u);
        const r = birdRadius(u);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
      size: span * sizeMult,
      rot: (u) => {
        const a = birdAngle(u);
        const tangent = a + dir * (Math.PI * 0.5);
        const bankLead = calm ? 0 : -dir * 0.07 * Math.sin(u * TAU * Math.max(1, revs) + flexPhase);
        return tangent + bankLead;
      },
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: 1,
      glow: soft ? 0.14 : 0,
      close: { size: keys([0, 1], [0.32, 0]) },
      p: {
        open: 1,
        flex: (u) => (calm ? 0 : Math.sin(u * TAU * Math.max(1, revs) + flexPhase)),
        bank: bankBase,
        depth,
        soft: softEdge,
      },
    });
  }

  // ---- 4. Kicked-up swirling ground dust puffs drifting over the dusty circle.
  const dustRate = fx.p.dust * fx.intensity;
  const orbitSpin = calm ? dir * 0.16 : dir * (0.55 + 0.32 * rawTurns);
  if (fx.p.dust >= 0.5) {
    const puffColor: Role[] = own('dustPuffs') ? ['primary', 'accent'] : ['primary', 'accent'];
    const puffSizeOver = flat
      ? keys([0, 0.38], [0.22, 1], [0.7, 0.55], [0.74, 0])
      : keys([0, 0.45], [0.3, 1], [0.8, 0.72], [1, 0]);
    const puffAlpha = flat ? keys([0, 1], [1, 1]) : keys([0, 0], [0.18, 0.56], [0.72, 0.38], [1, 0]);

    fx.sprites({
      name: 'dustPuffs', sprite: 'puff', space: 'ground',
      rate: Math.max(1, dustRate * 0.6),
      life: [0.5, 1.0],
      from: { shape: 'ring', r: orbitR * 0.85 },
      spread: TAU,
      speed: calm ? [0.14, 0.32] : [0.25, 0.65],
      orbit: [orbitSpin * 0.7, orbitSpin * 1.15],
      gravity: -1.1,
      drag: 1.8,
      size: pixel ? [0.13, 0.2] : flat ? [0.15, 0.24] : [0.22, 0.36],
      sizeOver: puffSizeOver,
      alphaOver: puffAlpha,
      color: puffColor,
      glow: soft ? 0.18 : 0,
      close: { size: keys([0, 1], [0.24, 0]) },
    });

    // ---- 5. Fine sunlit airborne dust grit & dry chaff motes settling under real gravity.
    const gritColor: Role[] = own('dustGrit')
      ? ['primary', 'accent']
      : soft ? ['core', 'primary', 'accent'] : ['accent', 'primary'];
    const gritSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.7, 0.5], [0.74, 0])
      : keys([0, 0.45], [0.25, 1], [1, 0]);
    const gritAlpha = flat ? keys([0, 1], [1, 1]) : keys([0, 0], [0.16, 0.82], [0.72, 0.58], [1, 0]);

    fx.sprites({
      name: 'dustGrit', sprite: 'mote', space: 'ground',
      rate: Math.max(1, dustRate * 0.65),
      life: [0.5, 1.0],
      from: { shape: 'disc', r: orbitR * 0.92 },
      spread: TAU,
      speed: calm ? [0.12, 0.28] : [0.2, 0.55],
      orbit: [orbitSpin * 0.8, orbitSpin * 1.25],
      gravity: 1.6,
      drag: 1.9,
      size: pixel ? [0.07, 0.11] : [0.06, 0.11],
      sizeOver: gritSizeOver,
      alphaOver: gritAlpha,
      color: gritColor,
      glow: soft ? 0.55 : 0,
      close: { size: keys([0, 1], [0.24, 0]) },
    });
  }

  // ---- 6. Warm sunlit ground bounce light and subtle circling wind / wing-whoosh audio.
  fx.light({
    name: 'sunGlow',
    color: 'primary',
    pos: [0, 0],
    radius: (orbitR + span) * 1.9,
    intensity: (u) => (calm ? 0.72 : 0.68 + 0.22 * Math.sin(u * TAU * Math.max(1, revs))),
    close: { alpha: fall(0) },
  });

  fx.sound('sweep', { loop: true, pitch: 0.68, volume: 0.36 });
  fx.sound('whoosh', { at: 0.35, pitch: 0.74, volume: 0.42 });
  fx.sound('whoosh', { at: 1.85, pitch: 0.84, volume: 0.36 });
}

export default defineEffect({
  id: 'shadow.circling-bird-shadows',
  title: 'Circling bird shadows',
  category: 'shadow',
  kind: 'shadow',
  objects: [],
  use: 'Soaring birds circle overhead and cast wheeling silhouettes across a dusty ground patch, kicking up swirling sand and sunlit grit. Place it on the ground in desert arenas, wastelands or encounter zones.',
  find: {
    en: [
      'bird shadows circling dusty ground', 'circling bird shadows', 'vulture shadows', 'circling vultures',
      'hawk shadows', 'desert shadows', 'soaring birds', 'carrion birds', 'dusty ground shadows', 'overhead birds',
    ],
    zh: ['盘旋鸟影', '秃鹫阴影', '飞鸟盘旋', '沙地鸟影', '空中盘旋阴影', '荒漠沙尘'],
  },
  events: ['ambient.dust', 'ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  attack: 0.2,
  extent: 2.9,
  extentMax: 4.5,
  elemental: true,
  params: {
    birds: {
      default: 3, min: 2, max: 6,
      about: 'How many soaring bird shadows circle overhead in the thermal.',
    },
    orbitRadius: {
      default: 1.45, min: 0.8, max: 2.25,
      about: 'Radius of the circling path across the dusty ground, in units.',
    },
    wingSpan: {
      default: 1.0, min: 0.58, max: 1.42,
      about: 'Half-wingspan of each circling bird shadow, in units.',
    },
    orbitTurns: {
      default: 2, min: 1, max: 3,
      about: 'Full circles the birds complete per loop and how steeply they bank into the turn.',
    },
    shadeDepth: {
      default: 1.0, min: 0.35, max: 1.75,
      about: 'Depth and contrast of the cast bird shadows and wind-rippled ground troughs.',
    },
    edgeSoftness: {
      default: 0.48, min: 0.08, max: 1.0,
      about: 'Width and softness of each bird shadow penumbra rim.',
    },
    dust: {
      default: 16, min: 0, max: 32,
      about: 'Ground dust puffs and grit motes lifted per second beneath the shadows; 0 for none.',
    },
    swirlWidth: {
      default: 0.11, min: 0.05, max: 0.22,
      about: 'Thickness of the wind-swept dust wisps and dusty ground sand ripples.',
    },
  },
  variants: {
    desertNoon: {
      about: 'Scorching high-noon canyon: sharp dark bronze vulture shadows over bright amber dust swirls and heavy grit.',
      colors: ['#f5b841', '#5a3518', '#ff8833'],
      params: { birds: 4, edgeSoftness: 0.12, shadeDepth: 1.55, dust: 26, swirlWidth: 0.17 },
    },
    carrionFlock: {
      about: 'A dense kettle of six circling scavengers wheeling fast across a wider dusty patch.',
      params: { birds: 6, orbitRadius: 1.9, wingSpan: 0.78, orbitTurns: 3, dust: 24 },
    },
    duskCrows: {
      about: 'Slow twilight omen: wide soft-edged violet shadows gliding calmly with no airborne grit.',
      colors: ['#8e7cff', '#2d1e66', '#d4b8ff'],
      speed: 0.72,
      params: { birds: 3, edgeSoftness: 0.92, wingSpan: 1.25, orbitTurns: 1, dust: 8 },
      parts: { dustGrit: { off: true } },
    },
    highThermal: {
      about: 'Distant high-soaring birds casting small diffuse shadows over a clean dusty ring without ground dust puffs.',
      scale: 0.85,
      params: { birds: 2, wingSpan: 0.65, edgeSoftness: 0.88, shadeDepth: 0.6, swirlWidth: 0.07 },
      parts: { dustPuffs: { off: true } },
    },
    roofTilePass: {
      about: 'Two bird shadows glide in broad arcs over existing roof tiles without dust or ground markings.',
      colors: ['#655052', '#40333d', '#514049'],
      glow: 0,
      speed: 0.66,
      params: { birds: 2, orbitRadius: 2.14, wingSpan: 1.04, orbitTurns: 1, edgeSoftness: 0.22, shadeDepth: 0.85, dust: 0 },
      parts: { groundRing: { off: true }, dustSwirls: { off: true }, sunGlow: { off: true } },
    },
    windblownGrit: {
      about: 'Low windblown sand grit and dust wisps orbit an open arena floor with no bird silhouettes or ground rings.',
      colors: ['#d98c2a', '#7a5226', '#e8a93a'],
      speed: 1.2,
      glow: 1.1,
      params: { birds: 2, orbitRadius: 1.6, wingSpan: 0.58, orbitTurns: 2, edgeSoftness: 1, shadeDepth: 0.35, dust: 32, swirlWidth: 0.2 },
      parts: { birdShadows: { size: 0.18 }, groundRing: { off: true } },
    },
    reedBedGlide: {
      about: 'A flock of dark green-tinted bird shadows glides in slow broad arcs over an existing reed bed with no dust, ground ring or warm sun glow.',
      colors: ['#7d8862', '#151b11', '#445030'],
      glow: 0,
      speed: 0.82,
      params: { birds: 5, orbitRadius: 1.85, wingSpan: 0.92, orbitTurns: 1, edgeSoftness: 0.46, shadeDepth: 1.2, dust: 0 },
      parts: { groundRing: { off: true }, dustSwirls: { off: true }, sunGlow: { off: true } },
    },
    seabirdSwells: {
      about: 'Dark seabird shadows wheel over sunlit blue ocean swell, with broad pale wave crests and light salt spray.',
      colors: ['#7fdbe8', '#1d4a63', '#eefbff'],
      speed: 0.88,
      glow: 0.45,
      params: { birds: 4, orbitRadius: 1.72, wingSpan: 0.82, orbitTurns: 2, edgeSoftness: 0.6, shadeDepth: 1.3, dust: 10, swirlWidth: 0.22 },
      parts: { dustSwirls: { size: 1.15, glow: 1.25 }, groundRing: { size: 1.12, glow: 1.2 }, dustPuffs: { size: 0.8, opacity: 0.45 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
