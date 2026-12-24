import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ridgeRock, snowBlanket, glowShell } from '../../shapes/snow-sheet-lift.ts';

type Params = 'width' | 'height' | 'lift' | 'curl' | 'peel' | 'flakes' | 'drift' | 'shell' | 'heave';

const unit = (x: number): number => Math.max(0, Math.min(1, x));
function phase(u: number, a: number, b: number): number {
  return ease.smooth(unit((u - a) / (b - a)));
}

export default defineEffect({
  id: 'ice.snow-sheet-lift',
  title: 'Snow sheet lifting off a ridge',
  category: 'ice',
  use: 'Place on a mountain ridge when wind or a tremor peels its whole snow blanket up off the slope.',
  find: {
    en: ['snow sheet lifting off mountain', 'snow slab peeling off ridge', 'snow blanket rising off peak', 'cornice breaking free', 'avalanche slab lift', 'whole snow sheet lifting'],
    zh: ['雪被从山脊掀起', '整片积雪脱离山体', '山脊雪层抬升', '雪板掀起', '雪山积雪吹起'],
  },
  events: ['spell.cast', 'charge.release'],
  kind: 'peel',
  objects: ['mountain'],
  elemental: true,
  timing: 'once',
  duration: 2.4,
  extent: 3.15,
  extentMax: 4.2,
  center: [0, 0.5],
  params: {
    width: { default: 2.5, min: 1.9, max: 3.2, about: 'Half-width of the ridge and its snow sheet in units.' },
    height: { default: 1.75, min: 1.3, max: 2.2, about: 'Height of the main peak above the foot of the ridge, in units.' },
    lift: { default: 1.15, min: 0.6, max: 1.6, about: 'How high the snow sheet peels off the ridge, in units.' },
    curl: { default: 1, min: 0.45, max: 1.5, about: 'Length over which the lifted edge curls back.' },
    peel: { default: 0.6, min: 0.34, max: 0.78, about: 'Share of the play by which the peel has swept across the whole ridge.' },
    flakes: { default: 52, min: 16, max: 100, about: 'Particles of powder blown off the lifting sheet.' },
    drift: { default: 1, min: 0.4, max: 1.65, about: 'How fast and how far the wind carries the blown powder.' },
    shell: { default: 0.16, min: 0, max: 1, about: 'Strength of the glowing dome shell around the ridge; 0 for no shell.' },
    heave: { default: 0, min: 0, max: 1.3, about: 'How far the ridge lifts off the ground inside the shell; 0 leaves it standing.' },
  },
  variants: {
    glowingShell: {
      about: 'A luminous dome shell surrounds the peak and carries the whole mountain up off the ground.',
      colors: ['#8ef7ff', '#2f5dff', '#ffe27a', '#ffffff'],
      params: { shell: 1, heave: 1.15, lift: 1.3, peel: 0.64 },
      glow: 1.25,
    },
    whiteout: {
      about: 'A heavy gale tears a thick slab off the ridge in a swirling cloud of blowing powder.',
      colors: ['#f4fbff', '#86acd8', '#ffffff', '#c9efff'],
      params: { lift: 1.5, flakes: 88, drift: 1.55, curl: 1.25, peel: 0.48 },
      speed: 1.12,
    },
    quietPeel: {
      about: 'A slow, gentle peel curls the snow sheet over while a thin drift of powder slips away.',
      params: { peel: 0.74, lift: 0.8, curl: 1.45, flakes: 16, drift: 0.6 },
      speed: 0.82,
      parts: { powder: { opacity: 0.75 } },
    },
    sunlitPowder: {
      about: 'Warm sunlit powder billows up a steep cliff face in golden light, with no slab peeling away.',
      colors: ['#ffe8a6', '#ffb347', '#ffd27a', '#fffbe8'],
      params: { width: 1.95, height: 2.2, lift: 1.5, peel: 0.68, flakes: 100, drift: 1.65, shell: 0, heave: 0 },
      speed: 0.88,
      glow: 1.2,
      density: 1.2,
      intensity: 1.1,
      particleSize: 1.85,
      parts: { sheet: { off: true }, powder: { size: 1.65, offset: [0, -0.38] } },
    },
    summitSpindrift: {
      about: 'Wind-driven snow lifts off the bare summit rocks in fast cold gusts, with no solid slab peeling away.',
      colors: ['#eaf6ff', '#7fa9d9', '#ffffff', '#bfe6ff'],
      params: { width: 2.85, height: 1.98, lift: 1.45, peel: 0.7, flakes: 100, drift: 1.65, shell: 0, heave: 0 },
      speed: 1.1,
      glow: 0.95,
      density: 1.5,
      intensity: 1.05,
      particleSize: 1.18,
      parts: { sheet: { off: true }, powder: { size: 1.28, offset: [0.1, -0.18] } },
    },
    risingSlabs: {
      about: 'Thick snow slabs heave straight upward off the ridge in a clean, steep lift with almost no curl or sideways drift.',
      colors: ['#ffffff', '#b8d8f5', '#3d5f8a', '#eaf7ff'],
      params: { width: 2.7, height: 1.5, lift: 1.6, curl: 0.45, peel: 0.36, flakes: 30, drift: 0.4, shell: 0, heave: 0 },
      speed: 0.9,
      glow: 0.85,
    },
  },
  build(fx) {
    const { width, height, lift, curl, peel, flakes, drift, shell, heave } = fx.p as Record<Params, number>;
    const D = fx.duration;
    const calm = fx.reduced ? 0.55 : 1;
    const seedShift = fx.rand.next() * TAU;
    const jolt = fx.rand.next();
    const base = -1.0;
    const W = width;
    const H = height;
    const topWorld = base + H + lift + 0.42;
    const lowerWorld = base - 0.16;
    const QY = (topWorld - lowerWorld) / 2;
    const cy = (topWorld + lowerWorld) / 2;
    const pBase = (base - cy) / QY;
    const pPeak = (base + H - cy) / QY;
    const pLift = lift / QY;
    const peelStart = 0.05 + 0.02 * jolt;
    const peelEnd = Math.max(peelStart + 0.22, peel);
    const front = (u: number) => phase(u, peelStart, peelEnd);
    const heaveRise = (u: number) => heave * 0.82 * phase(u, 0.1, Math.max(0.3, peelEnd - 0.06));
    const grow = keys([0, 0.86], [0.075, 1], [0.78, 1], [0.975, 0]);
    const driftOut = (u: number) => phase(u, peelEnd - 0.08, 0.94);
    const swayPhase = (u: number) => seedShift + 7.0 * u * calm;

    // The glowing dome shell sits behind the ridge so it frames the peak; 0 leaves it out.
    const apexWorld = base + H + lift * 0.55 + 0.32;
    const sLower = base - 0.55;
    const sUpper = topWorld + 0.2;
    const QYs = (sUpper - sLower) / 2;
    const cys = (sUpper + sLower) / 2;
    const pBaseS = (base - cys) / QYs;
    const pApexS = (apexWorld - cys) / QYs;
    fx.shape(glowShell, {
      name: 'shell', dur: D,
      pos: (u) => [0, cys + heaveRise(u), -0.58] as Vec3,
      facing: 'upright',
      size: [u => W * 1.24 * grow(u), u => QYs * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { base: pBaseS, apex: pApexS, thick: 0.034, power: shell }, glow: 0.9,
    });

    // The mountain itself, the object the snow lies on: tapered rear upright slices build a solid 3D ridge massif.
    for (const [z, s] of [[-0.52, 0.84], [-0.39, 0.90], [-0.26, 0.95], [-0.13, 0.98]] as const) {
      fx.shape(ridgeRock, {
        name: 'mountain', dur: D,
        pos: (u) => [0, cy + heaveRise(u) + (base - cy) * (1 - s), z] as Vec3,
        facing: 'upright',
        size: [u => W * 1.16 * grow(u) * s, u => QY * 1.16 * grow(u) * s],
        color: 'secondary', color2: 'secondary', color3: 'secondary',
        p: { base: pBase, peak: pPeak }, glow: 0,
      });
    }
    fx.shape(ridgeRock, {
      name: 'mountain', dur: D,
      pos: (u) => [0, cy + heaveRise(u), 0] as Vec3,
      facing: 'upright',
      size: [u => W * 1.16 * grow(u), u => QY * 1.16 * grow(u)],
      color: 'accent', color2: 'secondary', color3: 'primary',
      p: { base: pBase, peak: pPeak }, glow: 0,
    });

    // The broad snow sheet draped over the ridge, peeling up, curling forward and drifting away in one 3D slab.
    const sheetP = {
      base: pBase, peak: pPeak, lift: pLift, curl, front,
      depth: 0.52, sway: 1.6 * calm, phase: swayPhase,
    };
    const sheetPosAt = (z0: number) => (u: number): Vec3 => {
      const out = driftOut(u);
      return [0.25 * W * out, cy + heaveRise(u) + 0.32 * lift * out, z0 + 0.28 * lift * out];
    };
    for (const z0 of [-0.38, -0.24, -0.10]) {
      fx.shape(snowBlanket, {
        name: 'sheet', dur: D,
        pos: sheetPosAt(z0),
        facing: 'upright',
        size: [u => W * 1.16 * grow(u), u => QY * 1.16 * grow(u)],
        color: 'secondary', color2: 'secondary', color3: 'secondary',
        p: sheetP,
        glow: 0,
        alpha: 0.85,
      });
    }
    fx.shape(snowBlanket, {
      name: 'sheet', dur: D,
      pos: sheetPosAt(0.04),
      facing: 'upright',
      size: [u => W * 1.16 * grow(u), u => QY * 1.16 * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: sheetP,
      glow: 0.35,
    });

    // Blown powder: a soft veil and tumbling crystals swept off the lifting edge.
    const ridgeMidY = base + H * 0.58;
    const k = fx.intensity;
    const emitStart = D * (peelStart + 0.03);
    // Keep the last particle's whole life inside the play, even at the longest peel.
    const emitWin = Math.max(0.22, Math.min(D * (peelEnd - peelStart) * 0.85, D - 0.95 - emitStart - 0.12));
    fx.sprites({
      name: 'powder', sprite: 'flare', count: flakes * k,
      at: emitStart, emit: emitWin,
      from: { shape: 'line', from: [-0.55 * W, ridgeMidY + 0.42], to: [0.72 * W, ridgeMidY + 0.3] },
      depthOffset: 0.65,
      dir: 0.3, spread: 0.68, speed: [1.1 * drift, 3.0 * drift],
      gravity: 1.8, drag: 1.7, life: [0.55, 0.95],
      size: [0.125, 0.24], sizeOver: keys([0, 0.35], [0.22, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.8,
    });
    fx.sprites({
      name: 'powder', sprite: 'mote', count: flakes * 0.72 * k,
      at: emitStart + 0.04 * D, emit: emitWin,
      from: { shape: 'line', from: [-0.45 * W, ridgeMidY + 0.5], to: [0.74 * W, ridgeMidY + 0.36] },
      depthOffset: 0.65,
      dir: 0.18, spread: 0.8, speed: [1.1 * drift, 3.05 * drift],
      gravity: 3.0, drag: 1.4, life: [0.45, 0.85],
      size: [0.06, 0.125], sizeOver: keys([0, 0.8], [0.25, 1], [1, 0.1]),
      rot: [0, TAU], spin: calm > 0.9 ? [-5, 5] : [-1.5, 1.5],
      alphaOver: keys([0, 0], [0.08, 1], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.85,
    });

    fx.sound('wind', { at: 0, volume: 0.34 });
    fx.sound('whoosh', { at: D * (peelStart + 0.04), volume: 0.55, pitch: 0.9 });
    fx.sound('hiss', { at: D * Math.min(0.85, peelEnd * 0.9), volume: 0.3 });
    if (!fx.reduced) fx.feel({ at: D * 0.08, shake: 0.05 + 0.05 * heave });
  },
});
