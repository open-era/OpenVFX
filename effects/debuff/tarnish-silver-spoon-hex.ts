import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hexMiasmaRing, silverSpoon } from '../../shapes/debuff-tarnish-silver-spoon-hex.ts';

type Params =
  | 'patchCount'
  | 'dullness'
  | 'sheenLoss'
  | 'spoonSize'
  | 'hexSealRadius'
  | 'tarnishFlakes'
  | 'hexMist'
  | 'sheenGlints';

// 2 seconds: exact whole frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const OPEN = 0.34;
const RELEASE = 0.55;
const GONE = 0.78;
const ROOM = 1.22;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Clean curse-break close over the release: shrinks smoothly to 0 before GONE with zero flat-theme ghosts. */
function closeSpoon(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.04 * Math.sin((e / 0.14) * Math.PI);
    if (e >= GONE) return 0;
    const x = (e - 0.14) / (GONE - 0.14);
    const s = 1 - ease.inCubic(x);
    return flat && s < 0.22 ? 0 : s;
  };
}

/** Earlier close for the orbiting hex seal so it breaks away cleanly before the spoon vanishes. */
function closeSeal(flat: boolean): (e: number) => number {
  return (e) => {
    if (e >= 0.42) return 0;
    const s = 1 - ease.in(e / 0.42);
    return flat && s < 0.24 ? 0 : s;
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const patchCount = Math.round(fx.p.patchCount);
  const dullness = fx.p.dullness;
  const sheenLoss = fx.p.sheenLoss;
  const spoonLen = fx.p.spoonSize * k;
  const sealR = fx.p.hexSealRadius * k;

  // Spoon oriented at a graceful 24-degree heirloom diagonal; bowl sits slightly lower-left of centre
  const tilt = 0.42;
  const spoonHW = (spoonLen * 0.5) / 0.86;
  const spoonHH = spoonHW * 0.68;
  const bowlOffX = -0.34 * spoonHW * Math.cos(tilt);
  const bowlOffY = -0.34 * spoonHW * Math.sin(tilt);

  const shut = closeSpoon(flat);
  const shutSeal = closeSeal(flat);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const introGrow = (u: number): number => 0.42 + 0.58 * ease.outBack(u);
  const introAlpha = flat ? 1 : fade(0.1, 0);

  const bobY = (u: number): number => (calm ? 0 : 0.045 * k * Math.sin(u * TAU));
  const bobRot = (u: number): number => tilt + (calm ? 0 : 0.045 * Math.sin(u * TAU));

  const particleSize = pix
    ? keys([0, 0.45], [0.18, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.3], [0.2, 1], [0.75, 0.85], [1, 0.15]);
  const particleAlpha = pix ? undefined : fade(0.12, 0.36);

  // ====================================================================
  // 1. HEX MIST: eerie blight vapour curling softly behind & around the dull patch
  //    (drawn behind the spoon so the bowl's tarnish patches stay 100% unobstructed in toon & pixel)
  // ====================================================================
  if (fx.p.hexMist > 0) {
    fx.sprites({
      name: 'hexMist', at: OPEN, sprite: pix ? 'mote' : 'smoke',
      rate: fx.p.hexMist * n,
      life: [0.65, 1.05],
      from: { shape: 'ring', r: 0.25 * spoonLen, at: [bowlOffX, bowlOffY + 0.04] },
      dir: UP, spread: 1.05, speed: [0.22, 0.56],
      // Buoyant hex vapour drifts gently upward (scaled by io.gravity)
      gravity: -0.95, drag: 0.85,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.1 },
      size: pix ? [0.065, 0.1] : flat ? [0.095, 0.15] : [0.16, 0.26],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.85], [1, 0]) : bump(0.35),
      alphaOver: pix ? undefined : fade(0.18, 0.42),
      color: ['secondary', 'accent'], glow: 0.52,
      close: shrinkOut,
    });
  }
  fx.light({
    name: 'hexMist', at: OPEN, pos: [bowlOffX, bowlOffY],
    color: 'accent',
    intensity: (u) => (0.35 + 0.25 * Math.sin(u * TAU)) * (0.65 + 0.5 * dullness),
    radius: sealR * 1.45,
    close: { alpha: keys([0, 1], [0.45, 0]) },
  });

  // ====================================================================
  // 2. HEX SEAL: rotating notched apothecary curse seal framing the bowl
  // ====================================================================
  const sealQuad = sealR / 0.72;
  const sealWidth = flat ? 0.08 * Math.sqrt(chunk) : 0.068;
  fx.shape(hexMiasmaRing, {
    name: 'hexSeal', loop: false, dur: OPEN,
    pos: [bowlOffX, bowlOffY],
    size: (u) => sealQuad * (0.45 + 0.55 * ease.outCubic(u)),
    rot: (u) => -0.35 * (1 - ease.outCubic(u)),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.6,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: { radius: 0.72, width: sealWidth, notches: 4 + patchCount },
  });
  fx.shape(hexMiasmaRing, {
    name: 'hexSeal', at: OPEN,
    pos: (u) => [bowlOffX, bowlOffY + bobY(u)],
    size: sealQuad,
    rot: (u) => (calm ? 0 : 0.08 * Math.sin(u * TAU)),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.62,
    p: {
      radius: (u) => 0.72 + (calm ? 0 : 0.025 * Math.sin(u * TAU)),
      width: sealWidth,
      notches: 4 + patchCount,
    },
    close: { size: shutSeal },
  });

  // ====================================================================
  // 3. SILVER SPOON: heirloom teaspoon losing its bright sheen in spreading dull patches
  // ====================================================================
  fx.shape(silverSpoon, {
    name: 'silverSpoon', loop: false, dur: OPEN,
    size: [(u) => spoonHW * introGrow(u), (u) => spoonHH * introGrow(u)],
    rot: tilt,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.34,
    alpha: (u) => (u < 1 ? (typeof introAlpha === 'number' ? introAlpha : introAlpha(u)) : 0),
    p: {
      patchCount,
      dullness,
      sheenLoss,
      creep: (u) => 0.15 + 0.85 * ease.outCubic(u),
    },
  });
  fx.shape(silverSpoon, {
    name: 'silverSpoon', at: OPEN,
    pos: (u) => [0, bobY(u)],
    size: [spoonHW, spoonHH],
    rot: bobRot,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.36,
    p: {
      patchCount,
      dullness,
      sheenLoss: (u) => Math.min(0.98, Math.max(0.2, sheenLoss + (calm ? 0 : 0.04 * Math.sin(u * TAU)))),
      creep: 1.0,
    },
    close: { size: shut },
  });

  // ====================================================================
  // 3. TARNISH AURA: opening hex constriction ring & cleansing counter-charm ring on stop
  // ====================================================================
  const auraQuad = Math.max(sealR * 1.15, spoonLen * 0.45);
  if (flat) {
    fx.shape(solidRing, {
      name: 'tarnishAura', loop: false, dur: 0.32,
      pos: [bowlOffX, bowlOffY],
      size: auraQuad, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.92, 0.28, ease.outCubic), width: ramp(0.11 * Math.sqrt(chunk), 0) },
    });
    fx.shape(solidRing, {
      name: 'tarnishAura', when: 'stop', dur: 0.32,
      pos: [bowlOffX, bowlOffY],
      size: auraQuad, color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.24, 0.94, ease.outCubic), width: ramp(0.11 * Math.sqrt(chunk), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'tarnishAura', loop: false, dur: 0.34,
      pos: [bowlOffX, bowlOffY],
      size: auraQuad * ROOM, color: 'accent', color2: 'core', glow: 0.82,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.92 / ROOM, 0.28 / ROOM, ease.outCubic), width: ramp(0.1 / ROOM, 0.03 / ROOM, ease.out) },
    });
    fx.shape(ring, {
      name: 'tarnishAura', when: 'stop', dur: 0.34,
      pos: [bowlOffX, bowlOffY],
      size: auraQuad * ROOM, color: 'primary', color2: 'core', glow: 0.88,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.24 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.1 / ROOM, 0.03 / ROOM, ease.out) },
    });
  }

  // ====================================================================
  // 4. SHEEN GLINTS: fleeting silver highlights clinging to the surviving bright rim
  // ====================================================================
  if (fx.p.sheenGlints > 0) {
    const rimRadius = 0.26 * spoonLen;
    fx.sprites({
      name: 'sheenGlints', at: OPEN, sprite: 'flare',
      rate: fx.p.sheenGlints * n,
      life: [0.32, 0.55],
      from: { shape: 'ring', r: rimRadius, at: [bowlOffX, bowlOffY] },
      dir: UP, spread: 1.4, speed: [0.12, 0.34],
      gravity: -0.5, drag: 1.2,
      size: [0.065 * (1.25 - 0.35 * sheenLoss), 0.115 * (1.25 - 0.35 * sheenLoss)],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.85], [1, 0]) : bump(0.38),
      alphaOver: pix ? undefined : fade(0.15, 0.35),
      spin: calm || pix ? 0 : [-2.2, 2.2],
      color: ['core', 'primary', 'accent'], glow: 0.95,
      close: shrinkOut,
    });
  }

  // ====================================================================
  // 5. TARNISH FLAKES: dull tarnish flecks shedding downward under real gravity
  // ====================================================================
  if (fx.p.tarnishFlakes > 0) {
    fx.sprites({
      name: 'tarnishFlakes', at: OPEN, sprite: 'mote',
      rate: fx.p.tarnishFlakes * n,
      life: [0.42, 0.68],
      from: { shape: 'disc', r: 0.24 * spoonLen, at: [bowlOffX, bowlOffY] },
      dir: DOWN, spread: 1.6, speed: [0.3, 0.85],
      // Fine tarnish flecks fall cleanly under real gravity (scaled by io.gravity)
      gravity: 3.4, drag: 1.2,
      size: [0.055, 0.095],
      sizeOver: particleSize, alphaOver: particleAlpha,
      color: ['secondary', 'accent'], glow: 0.45,
      close: shrinkOut,
    });
    // Final shed of breaking hex flakes on stop
    fx.sprites({
      name: 'tarnishFlakes', when: 'stop', at: 0.02, sprite: 'spark',
      count: Math.max(4, fx.p.tarnishFlakes * 0.65) * k, emit: 0.06,
      life: [0.2, 0.32],
      from: { shape: 'ring', r: 0.24 * spoonLen, at: [bowlOffX, bowlOffY] },
      dir: UP, spread: 2.6, speed: [0.9, 1.9],
      gravity: 3.8, drag: 1.5,
      size: [0.05, 0.08], aspect: [1.8, 3.2],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });
  }

  // ====================================================================
  // SOUND & SUBTLE FEEL
  // ====================================================================
  fx.sound('whoosh', { volume: 0.42, pitch: 0.82 });
  fx.sound('charge', { loop: true, volume: 0.18, pitch: 0.74 });
  fx.sound('sparkle', { when: 'stop', volume: 0.48, pitch: 1.28 });

  if (!calm) {
    fx.feel({ zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'debuff.tarnish-silver-spoon-hex',
  title: 'Tarnish Silver Spoon Hex',
  category: 'debuff',
  kind: 'creep',
  objects: ['silverSpoon'],
  source: 'tarnish-silver-spoon-hex/spoon-hex-bowl-dull-patch',
  use: 'An heirloom silver teaspoon loses its bright sheen as dull hex patches widen across the bowl until only a thin bright rim survives; place over a cursed item, rusted gear debuff or blighted relic.',
  find: {
    en: [
      'tarnish hex', 'silver spoon', 'dull patch', 'metal curse', 'sheen loss', 'corrode debuff',
      'spoon blight', 'pewter tarnish', 'rust curse', 'household hex', 'verdigris blight', 'cursed silver',
    ],
    zh: ['银匙发暗', '金属诅咒', '黯斑蔓延', '腐蚀减益', '银器生锈', '光泽消退', '厨房诅咒', '暗斑魔咒'],
  },
  events: ['debuff.curse', 'debuff.poison'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.7,
  // At spoonSize 3.0, hexSealRadius 1.45, flakes + mist stay comfortably inside 2.8.
  extentMax: 2.8,
  elemental: true,
  params: {
    patchCount: {
      default: 2, min: 1, max: 5,
      about: 'Number of dull tarnish patches blooming across the spoon bowl; rounded to a whole number.',
    },
    dullness: {
      default: 0.72, min: 0.25, max: 1.0,
      about: 'How deeply matte and darkened the tarnish patches become against the surviving silver sheen.',
    },
    sheenLoss: {
      default: 0.68, min: 0.2, max: 0.98,
      about: 'How far the tarnish spreads across the bowl toward the rim, shrinking the remaining bright highlight.',
    },
    spoonSize: {
      default: 2.45, min: 1.45, max: 3.3,
      about: 'Overall length of the cursed silver teaspoon silhouette, in units.',
    },
    hexSealRadius: {
      default: 0.86, min: 0.55, max: 1.4,
      about: 'Radius of the rotating apothecary hex seal framing the tarnished spoon bowl, in units.',
    },
    tarnishFlakes: {
      default: 12, min: 0, max: 28,
      about: 'Fine dull tarnish flecks shedding downward off the spoon bowl per second; 0 for none.',
    },
    hexMist: {
      default: 10, min: 0, max: 24,
      about: 'Quiet blight vapour wisps curling gently upward from the dull patch per second; 0 for none.',
    },
    sheenGlints: {
      default: 6, min: 0, max: 16,
      about: 'Fleeting silver polish glints flickering along the surviving bright rim per second; 0 for none.',
    },
  },
  variants: {
    drawerBlight: {
      about: 'Deep kitchen-drawer silver blight with three heavy pewter patches leaving only a thin rim and dense flakes.',
      colors: ['#dce3ea', '#5c6670', '#9d6bff'],
      params: { patchCount: 3, dullness: 0.95, sheenLoss: 0.9, tarnishFlakes: 24 },
    },
    cellarVerdigris: {
      about: 'Damp cellar corrosion with five mottled sea-green verdigris blooms and thick rising blight mist.',
      colors: ['#d4d8c8', '#526b5c', '#38d39f'],
      speed: 0.75,
      params: { patchCount: 5, dullness: 0.82, hexMist: 22, hexSealRadius: 1.3 },
    },
    hearthSoot: {
      about: 'Warm oily hearth-smoke hex over an oversized spoon with amber-soot edges and lively falling flakes.',
      colors: ['#f4d58d', '#6e473b', '#e07a5f'],
      params: { spoonSize: 2.75, patchCount: 2, sheenLoss: 0.78, tarnishFlakes: 22 },
    },
    quietSpot: {
      about: 'A subtle early-stage single tarnish patch on a compact gleaming spoon with hex seal and mist switched off.',
      params: { patchCount: 1, dullness: 0.45, sheenLoss: 0.3, spoonSize: 1.45, hexMist: 0 },
      parts: { hexSeal: { off: true }, hexMist: { off: true } },
      volume: 0.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
