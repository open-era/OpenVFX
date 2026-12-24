import { defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  perchedBirdSilhouette,
  weatheredStoneSlab,
} from '../../shapes/shadow-bird-silhouette-on-stone.ts';

type Params =
  | 'birdScale'
  | 'wingLift'
  | 'stoneSize'
  | 'lightAngle'
  | 'sway'
  | 'softness'
  | 'beamWidth'
  | 'dust';

const DURATION = 3;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const bScale = fx.p.birdScale * k;
  const wLift = fx.p.wingLift;
  const sSize = fx.p.stoneSize * k;
  const lAngle = fx.p.lightAngle;
  const swayAmt = fx.p.sway;
  const softEdge = fx.p.softness;
  const bWidth = fx.p.beamWidth * k;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Per-play seeded variation (keeps seamless loop while varying contour, phase and beam stagger).
  const stoneSeed = fx.rand.next();
  const phase0 = fx.rand.angle();
  const dirSign = fx.rand.next() < 0.5 ? 1 : -1;
  const tiltJitter = fx.rand.range(-0.05, 0.05);

  const swayWave = (u: number): number => {
    const amp = calm ? swayAmt * 0.16 : swayAmt;
    return amp * Math.sin(u * TAU + phase0) * dirSign;
  };

  // ---- 1. Weathered carved stone slab (object part: switches off cleanly when objects: false).
  const stoneHalf = 1.32 * sSize;
  fx.shape(weatheredStoneSlab, {
    name: 'stone',
    size: stoneHalf,
    rot: tiltJitter * 0.45,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.04 : 0,
    close: { size: keys([0, 1], [0.30, 0]) },
    p: {
      lightAngle: (u) => lAngle + 0.22 * swayWave(u),
      grain: 0.95 + 0.18 * (softEdge - 0.45),
      seed: stoneSeed,
    },
  });

  // ---- 2. Angled sunlit shafts sweeping softly across the stone face beneath the cast silhouette.
  const birdHalf = 1.12 * bScale;
  const shaftSpan = Math.max(stoneHalf, birdHalf) * 0.90;
  const shaftCount = 3;
  for (let i = 0; i < shaftCount; i += 1) {
    const lane = (i - 1) * 0.44 * sSize;
    const stagger = (fx.rand.next() - 0.5) * 0.12;
    const widthMult = i === 1 ? 0.95 : 0.65;
    const shaftPath = (s: number, u: number): [number, number] => {
      const ang = lAngle + 0.18 * swayWave(u);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const drift = (calm ? 0.06 : 0.24 * swayAmt) * Math.sin(u * TAU + phase0 + i * 1.1);
      const along = (s - 0.5) * shaftSpan * 1.78;
      const across = lane + stagger + drift;
      // Rays travel along (sin(ang), -cos(ang)) across the stone.
      const x = along * sa + across * ca;
      const y = -along * ca + across * sa;
      return [x, y];
    };
    const shaftColor: Role | Role[] = soft
      ? [own('sunShafts') ? 'primary' : 'core', 'primary', 'accent']
      : i === 1 ? 'core' : 'accent';
    fx.ribbon({
      name: 'sunShafts',
      path: shaftPath,
      head: 1,
      tail: 0,
      width: (u) => bWidth * widthMult * (flat ? 0.68 : 0.92) * (0.78 + 0.22 * Math.sin(u * TAU + i * 1.7)),
      taper: (s) => Math.sin(s * Math.PI) ** 1.15,
      color: shaftColor,
      alpha: soft ? 0.34 : 0.94,
      glow: soft ? 0.38 : 0,
      segments: 14,
      close: { size: keys([0, 1], [0.26, 0]), alpha: keys([0, 1], [0.26, 1], [0.28, 0]) },
    });
  }

  // ---- 3. Cast perched bird silhouette falling sharply over the sunlit stone and light shafts (hero layer).
  const shiftReach = 0.24 * swayAmt * Math.min(sSize, 1.25);
  fx.shape(perchedBirdSilhouette, {
    name: 'birdShadow',
    pos: (u) => {
      const sw = swayWave(u);
      const baseOffX = Math.sin(lAngle) * 0.14 * sSize;
      return [
        baseOffX + sw * shiftReach,
        0.02 * sSize + 0.035 * Math.cos(u * TAU + phase0) * (calm ? 0.2 : swayAmt),
      ];
    },
    size: birdHalf,
    rot: (u) => tiltJitter + (calm ? 0.012 : 0.055) * swayWave(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: 1,
    glow: 0,
    close: { size: keys([0, 1], [0.32, 0]) },
    p: {
      lightAngle: (u) => lAngle + 0.24 * swayWave(u),
      sway: swayWave,
      wingLift: wLift,
      flap: (u) => (calm ? 0.14 : 0.85) * Math.sin(u * TAU * 2 + phase0),
      soft: softEdge,
      bob: (u) => (calm ? 0.15 : 0.90) * Math.sin(u * TAU + phase0 + 0.9),
    },
  });

  // ---- 4. Sunlit floating dust motes rising gently through the sunbeam under buoyant negative gravity.
  const dustRate = fx.p.dust * fx.intensity;
  if (fx.p.dust >= 0.5) {
    const emitR = 0.88 * Math.max(sSize, bScale * 0.9);
    const moteColor: Role[] = own('dustMotes')
      ? ['primary', 'accent']
      : soft ? ['core', 'accent', 'primary'] : ['accent', 'primary'];
    const moteSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.68, 0.55], [0.74, 0])
      : keys([0, 0.4], [0.25, 1], [0.8, 0.6], [1, 0]);
    const moteAlpha = flat ? keys([0, 1], [1, 1]) : keys([0, 0], [0.18, 0.85], [0.72, 0.55], [1, 0]);

    fx.sprites({
      name: 'dustMotes',
      sprite: 'mote',
      rate: Math.max(1, dustRate * 0.58),
      life: [0.5, 1.0],
      from: { shape: 'disc', r: emitR },
      spread: TAU,
      speed: calm ? [0.08, 0.20] : [0.16, 0.42],
      gravity: -0.95,
      drag: 1.8,
      size: pixel ? [0.07, 0.11] : [0.06, 0.11],
      sizeOver: moteSizeOver,
      alphaOver: moteAlpha,
      color: moteColor,
      glow: soft ? 0.65 : 0,
      close: { size: keys([0, 1], [0.24, 0]) },
    });

    // ---- 5. Fine weathered stone grit trickling slowly down the slab under real gravity.
    const gritColor: Role[] = own('stoneGrit')
      ? ['primary', 'accent']
      : ['accent', 'primary', 'secondary'];
    const gritSizeOver = flat
      ? keys([0, 0.5], [0.2, 1], [0.68, 0.52], [0.74, 0])
      : keys([0, 0.45], [0.22, 1], [1, 0]);
    const gritAlpha = flat ? keys([0, 1], [1, 1]) : keys([0, 0], [0.14, 0.78], [0.72, 0.52], [1, 0]);

    fx.sprites({
      name: 'stoneGrit',
      sprite: 'shard',
      rate: Math.max(1, dustRate * 0.48),
      life: [0.5, 1.0],
      from: { shape: 'box', w: emitR * 1.45, h: emitR * 0.9, at: [0, 0.22 * sSize] },
      spread: TAU,
      speed: calm ? [0.06, 0.16] : [0.12, 0.30],
      gravity: 2.1,
      drag: 1.9,
      size: pixel ? [0.07, 0.10] : [0.055, 0.095],
      sizeOver: gritSizeOver,
      alphaOver: gritAlpha,
      color: gritColor,
      glow: soft ? 0.22 : 0,
      close: { size: keys([0, 1], [0.24, 0]) },
    });
  }

  // ---- 6. Warm directional ambient sunlight pooling over the stone slab.
  fx.light({
    name: 'sunLight',
    color: 'primary',
    pos: [Math.sin(lAngle) * -0.45 * sSize, 0.45 * sSize],
    radius: (stoneHalf + birdHalf) * 1.5,
    intensity: (u) => (calm ? 0.74 : 0.72 + 0.18 * Math.sin(u * TAU + phase0)),
    close: { alpha: fall(0) },
  });

  fx.sound('sweep', { loop: true, pitch: 0.72, volume: 0.30 });
  fx.sound('whoosh', { at: 0.45, pitch: 0.88, volume: 0.32 });
  fx.sound('sparkle', { at: 1.65, pitch: 0.78, volume: 0.24 });
}

export default defineEffect({
  id: 'shadow.bird-silhouette-on-stone',
  title: 'Bird silhouette on stone',
  category: 'shadow',
  kind: 'shadow',
  objects: ['stone'],
  use: 'A crisp perched bird silhouette falls across a weathered sunlit stone slab, shifting its lean and fluttering its wings as angled light and dust drift past. Place it on ruins, shrines, cliff ledges or standing stones.',
  find: {
    en: [
      'bird silhouette on stone', 'bird shadow on stone', 'raven silhouette stone', 'perched bird shadow',
      'bird shadow monolith', 'stone bird silhouette', 'crow shadow on rock', 'sunlit stone shadow',
      'bird silhouette ruin', 'perched bird on stone',
    ],
    zh: ['石上鸟影', '石头鸟类剪影', '石碑鸟影', '栖鸟阴影', '岩石飞鸟剪影', '日光石影'],
  },
  events: ['ambient.dust', 'ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  attack: 0.2,
  extent: 1.75,
  extentMax: 2.55,
  elemental: true,
  params: {
    birdScale: {
      default: 1.0, min: 0.62, max: 1.38,
      about: 'Size of the cast bird silhouette across the stone.',
    },
    wingLift: {
      default: 0.55, min: 0.05, max: 1.0,
      about: 'How high and wide the bird silhouette lifts and fans its wings.',
    },
    stoneSize: {
      default: 1.0, min: 0.68, max: 1.32,
      about: 'Size of the weathered stone slab beneath the silhouette.',
    },
    lightAngle: {
      default: 0.45, min: -0.85, max: 0.85,
      about: 'Angle of the virtual sunlight and the lean of the cast bird shadow, in radians.',
    },
    sway: {
      default: 0.55, min: 0.08, max: 1.0,
      about: 'How strongly the shadow shifts and sways across the stone over each cycle.',
    },
    softness: {
      default: 0.45, min: 0.08, max: 1.0,
      about: 'Width and feathering of the cast bird silhouette penumbra rim.',
    },
    beamWidth: {
      default: 0.16, min: 0.06, max: 0.32,
      about: 'Width of the angled sunlight shafts sweeping across the stone.',
    },
    dust: {
      default: 10, min: 0, max: 24,
      about: 'Sunlit dust motes and falling stone grit per second; 0 for none.',
    },
  },
  variants: {
    goldenRuins: {
      about: 'Warm sunset light casting a sharp elongated silhouette over amber sandstone with wide sunbeams and heavy dust.',
      colors: ['#e8a84a', '#3b2416', '#ffd27d'],
      params: { lightAngle: 0.78, softness: 0.12, beamWidth: 0.26, dust: 22, wingLift: 0.72 },
    },
    moonlitOmen: {
      about: 'Cool silver-blue moonlight casting a wide, soft-edged silhouette with slow sway and no falling stone grit.',
      colors: ['#8ca8e8', '#1d2244', '#d0e2ff'],
      speed: 0.7,
      params: { birdScale: 1.24, lightAngle: -0.58, softness: 0.92, wingLift: 0.88, sway: 0.32, dust: 8 },
      parts: { stoneGrit: { off: true } },
    },
    soaringShadow: {
      about: 'Dramatic wide-winged shadow sweeping strongly across a compact stone tablet with sunbeams switched off.',
      params: { birdScale: 1.30, stoneSize: 0.76, wingLift: 0.98, sway: 0.95, softness: 0.18 },
      parts: { sunShafts: { off: true } },
    },
    quietPerch: {
      about: 'A small calm bird silhouette with folded wings resting softly on a tall stone with no floating dust motes.',
      scale: 0.88,
      params: { birdScale: 0.72, stoneSize: 1.18, wingLift: 0.08, sway: 0.15, beamWidth: 0.09, dust: 6 },
      parts: { dustMotes: { off: true } },
    },
    sleepingShift: {
      about: 'A dozing bird silhouette with wings tucked tight against its back, shifting barely and slowly in muted dusk light.',
      colors: ['#8a6a9a', '#1e1426', '#e6c8f0'],
      speed: 0.5,
      params: { birdScale: 1.06, stoneSize: 1.12, wingLift: 0.05, sway: 0.08, lightAngle: -0.12, softness: 0.40, beamWidth: 0.08, dust: 3 },
    },
    ravenLanding: {
      about: 'A large jet-black raven silhouette with wings fanned high as it drops onto a broad grey boulder in crisp cool daylight.',
      colors: ['#7d7a73', '#07080d', '#c6d2e2'],
      speed: 1.15,
      params: { birdScale: 1.36, stoneSize: 1.28, wingLift: 0.96, lightAngle: 0.34, sway: 0.44, softness: 0.09, beamWidth: 0.17, dust: 14 },
      parts: { stone: { colors: ['#7f7a72', '#46423c', '#b8b2a6'] } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
