import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dustRing } from '../../shapes/dust-ring.ts';

type Params = 'size' | 'amount' | 'spread' | 'puffs' | 'puffSize' | 'sink' | 'ringWidth';

// Dissolves cleanly by ~0.37 s so the last stepped frame in toon (15 fps) and pixel (12 fps) is completely empty.
const DURATION = 0.42;
// Room inside the ground ring quad so the scalloped edge and soft halo never touch the quad border.
const RING_ROOM = 1.24;

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const spread = fx.p.spread * (calm ? 0.72 : 1);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // Keep puffs proportionate on flat themes (chunk enlarges small particles automatically).
  const P = S / Math.sqrt(chunk);
  const puffScale = fx.p.puffSize * P;
  const ringQuad = 1.12 * S * spread * RING_ROOM;
  const ringW = 0.11 * fx.p.ringWidth * (flat ? Math.min(chunk, 1.3) : 1);

  const dustColors: readonly Role[] = ['core', 'primary', 'secondary'];

  // 1. Faint organic ground ring spreading outward along the floor and breaking into wisps as it thins.
  fx.shape(dustRing, {
    name: 'ring', space: 'ground', dur: 0.28, size: ringQuad,
    color: fx.recoloured('ring') ? 'secondary' : 'primary',
    color2: fx.recoloured('ring') ? 'accent' : 'core', color3: 'secondary',
    glow: soft ? 0.48 : 0.05,
    alpha: flat ? 1 : keys([0, 0.62], [0.22, 0.52], [0.76, 0.16], [1, 0]),
    p: {
      radius: ramp(0.2 / RING_ROOM, 0.85 / RING_ROOM, ease.outCubic),
      width: flat ? ramp(ringW / RING_ROOM, 0, ease.out) : ramp(ringW / RING_ROOM, (ringW * 0.14) / RING_ROOM, ease.out),
      rough: 0.72,
      lobes: 7,
      phase: fx.rand.next(),
      solid: flat ? 1 : 0,
    },
  });

  // 2. A short, low ring of dust grains spreading evenly outward along the floor in every direction.
  // Soft inner dust wisps riding along the expanding perimeter, thinning at the edge and dissolving by ~0.36 s.
  fx.sprites({
    name: 'dust', space: 'ground', sprite: 'puff',
    count: fx.p.amount * 0.75 * fx.intensity, emit: 0.02, life: [0.22, 0.34],
    from: { shape: 'ring', r: 0.22 * S },
    speed: [3.4 * S * spread, 5.2 * S * spread], drag: 4.8,
    size: soft ? [0.13 * P, 0.22 * P] : [0.1 * P, 0.17 * P],
    sizeOver: keys([0, 0.45], [0.22, 1.05], [0.68, 0.7], [1, 0]),
    rot: [0, 6.28], spin: calm ? 0 : [-2.4, 2.4],
    color: dustColors, alpha: soft ? 0.78 : 0.95, alphaOver: fade(0.05, 0.52), glow: 0.4,
  });

  // Fine outer dust grains skimming outward along the floor ring before dissolving by ~0.35 s.
  fx.sprites({
    name: 'dust', space: 'ground', sprite: 'mote', at: 0.005,
    count: fx.p.amount * 1.15 * fx.intensity, emit: 0.025, life: [0.2, 0.32],
    from: { shape: 'ring', r: 0.26 * S },
    speed: [4.2 * S * spread, 6.4 * S * spread], drag: 5.4,
    size: [0.058 * Math.max(0.75, Math.sqrt(S)), 0.095 * Math.max(0.75, Math.sqrt(S))],
    sizeOver: keys([0, 0.65], [0.18, 1], [0.65, 0.6], [1, 0]),
    color: dustColors, alpha: soft ? 0.88 : 1, alphaOver: fade(0.05, 0.5), glow: 0.5,
  });

  // 3. Two distinct soft puffs blooming left and right from the feet and sinking back down under real gravity.
  const sideCount = fx.p.puffs * fx.intensity;
  const puffSpeed: readonly [number, number] = [2.8 * S * spread, 4.3 * S * spread];
  const puffGravity = fx.p.sink * S;
  const puffSizeRange: readonly [number, number] = soft
    ? [0.18 * puffScale, 0.29 * puffScale]
    : [0.14 * puffScale, 0.23 * puffScale];
  const puffSizeCurve = keys([0, 0.38], [0.24, 1.12], [0.7, 0.78], [1, 0]);
  const puffAlphaCurve = fade(0.05, 0.5);

  for (const side of [-1, 1] as const) {
    fx.sprites({
      name: 'puffs', sprite: 'puff', at: 0.01,
      count: sideCount, emit: 0.02, life: [0.24, 0.35],
      from: { shape: 'disc', r: 0.07 * S, at: [side * 0.28 * S, 0.06 * S] },
      dir: side > 0 ? 0.42 : Math.PI - 0.42,
      spread: 0.32,
      speed: puffSpeed, drag: 4.3, gravity: puffGravity,
      size: puffSizeRange, sizeOver: puffSizeCurve,
      rot: [0, 6.28], spin: calm ? 0 : [side * -3.0, side * -0.9],
      color: fx.recoloured('puffs') ? ['primary', 'primary', 'accent'] : dustColors, alpha: soft ? 0.84 : 0.96, alphaOver: puffAlphaCurve, glow: 0.38,
    });
  }

  fx.light({
    name: 'light', dur: 0.15, pos: [0, 0.08], color: 'primary',
    intensity: (u) => 0.45 * fall(0.1)(u), radius: 1.8 * S,
  });

  fx.sound('hit', { volume: 0.28, pitch: 0.68 });
  fx.sound('whoosh', { at: 0.01, volume: 0.32, pitch: 1.18 });
}

export default defineEffect({
  id: 'jump.land',
  title: 'Landing dust',
  category: 'jump',
  use: 'A character touches down from a jump: a low, even ring of dust grains spreads outward along the floor with two soft puffs blooming left and right.',
  find: {
    en: ['landing dust', 'land', 'touchdown', 'jump land', 'dust ring', 'floor puff', 'jump landing dust', 'landing puff'],
    zh: ['落地尘土', '着陆', '落地烟尘', '落尘', '踏地', '落地环'],
  },
  events: ['land', 'footstep'],
  source: 'platformers/ring-of-dust-at-touchdown',
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  // At size 2.2 the ground ring reaches 3.06 units (and with spread 1.8 as well, about 5.5).
  extentMax: 5.6,
  params: {
    size: { default: 1, min: 0.45, max: 2.2, about: 'Overall radius and scale of the landing dust ring and side puffs; 1 suits a character one unit wide.' },
    amount: { default: 14, min: 4, max: 36, about: 'Number of dust grains spreading outward along the floor ring.' },
    spread: { default: 1, min: 0.5, max: 1.8, about: 'How far the floor dust grains and ground ring spread outward before dissolving.' },
    puffs: { default: 4, min: 1, max: 10, about: 'Soft dust puffs blooming outward on each side (left and right).' },
    puffSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the blooming left and right puffs: 0.5 is light wisps, 1.8 is billowy clouds.' },
    sink: { default: 2.4, min: 0.5, max: 6, about: 'How strongly gravity pulls the blooming side puffs back down toward the floor.' },
    ringWidth: { default: 1, min: 0.35, max: 2, about: 'Thickness of the faint ground ring expanding under the feet.' },
  },
  variants: {
    snow: {
      about: 'A crisp powder-snow landing: cool ice-white clouds blooming light and airy with fine grains.',
      colors: ['#e8f6ff', '#8bc4e8', '#ffffff'],
      params: { puffSize: 1.35, sink: 1.1, amount: 22, spread: 1.25 },
      pitch: 1.3,
    },
    sand: {
      about: 'A warm desert touchdown: wide, grainy ochre dust spreading far along the floor with a thin ring.',
      colors: ['#e6bc78', '#a87b3c', '#fff0cf'],
      params: { amount: 28, spread: 1.5, puffSize: 0.75, ringWidth: 0.65 },
    },
    mud: {
      about: 'A heavy earth landing: thick, tight clay puffs that sink straight back to the floor.',
      colors: ['#9e7654', '#5c4028', '#c7a480'],
      params: { size: 1.15, spread: 0.65, puffSize: 1.45, sink: 5.5, ringWidth: 1.5 },
      pitch: 0.7,
    },
    lightStep: {
      about: 'A nimble soft landing or brisk footstep: a small, quiet ring with just a whisper of dust.',
      params: { size: 0.76, amount: 8, puffs: 2, puffSize: 0.8, ringWidth: 0.85 },
      volume: 0.5, pitch: 1.35,
    },
    splash: {
      about: 'A shallow puddle touchdown: a wide aqua floor ring and fine spray with no heavy side puffs.',
      colors: ['#5ad4ff', '#1b7fb8', '#d9f7ff'],
      params: { spread: 1.55, ringWidth: 1.6, amount: 24 },
      parts: { puffs: { off: true } },
      pitch: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
