import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { shagCarpetPile, shagHeelDent, shagLampSheen } from '../../shapes/ambient-shag-carpet-swirl.ts';

type Params = 'radius' | 'dentDepth' | 'recoverySpeed' | 'pileLength' | 'swirl' | 'tufts' | 'dust' | 'sheen';

const UP = Math.PI / 2;
const DURATION = 3;
// Patch radius inside its quad, leaving room for the rounded shag fringe and soft outer halo.
const PATCH_UV = 0.78;

/** Both standard and reduced-motion builds share one builder so parts, timings and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const depth = fx.p.dentDepth;
  const speed = fx.p.recoverySpeed;
  const pile = fx.p.pileLength;
  const swirl = calm ? fx.p.swirl * 0.35 : fx.p.swirl;
  const sheenAmt = fx.p.sheen;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Quad half-size grows modestly with pileLength so long shag fringes never clip the quad edge.
  const quad = R * (1.06 + 0.12 * pile);
  const heelAngle = (fx.rand.next() - 0.5) * 0.65;
  const dentR = (0.30 + 0.14 * depth) * PATCH_UV;

  // Recovery schedule (normalised over DURATION): heel presses fast (0.02..0.14), holds briefly while fibres lean
  // inward, then tufts lift one by one from recStart to recEnd; faster recoverySpeed clears the dent earlier and
  // leaves a longer serene lamp-sheen beat on the restored pile.
  const recStart = 0.17;
  const recSpan = Math.min(0.66, Math.max(0.26, 0.56 / speed));
  const recEnd = Math.min(0.83, recStart + recSpan);
  const recMid = recStart + (recEnd - recStart) * 0.5;

  const recoverCurve = (u: number): number => {
    if (u <= recStart) return 0;
    const x = clamp01((u - recStart) / Math.max(0.05, recEnd - recStart));
    return 1.24 * ease.inOut(x);
  };

  // Press curve: ramps down decisively on heel strike, stays weighted until tufts recover.
  const pressCurve = (u: number): number => {
    if (u < 0.02) return 0.15;
    const down = u < 0.11 ? ease.outCubic((u - 0.02) / 0.09) : 1;
    return (0.15 + 0.85 * down) * (0.45 + 0.55 * depth);
  };

  // Shared rug patch scale curve so pile and flat-theme sheen always open and close in perfect lockstep
  // (never leaving a floating highlight strip outside a shrinking carpet).
  const patchScaleAt = (tNorm: number): number => {
    if (tNorm < 0.06) return 0.55 + 0.45 * ease.outCubic(tNorm / 0.06);
    if (flat) {
      if (tNorm > 0.84) return Math.max(0, 1 - ease.in((tNorm - 0.84) / 0.11));
      return 1;
    }
    return tNorm > 0.82 ? 1 - 0.06 * ease.in(clamp01((tNorm - 0.82) / 0.14)) : 1;
  };

  // ---- 1. Shag carpet pile patch: long-pile fibres leaning inward around the dent and lifting tuft by tuft.
  const pileDur = DURATION * (flat ? 0.95 : 0.93);
  const pileSize = (u: number): number => quad * patchScaleAt(u * (pileDur / DURATION));
  const pileAlpha = flat ? 1 : keys([0, 0.3], [0.06, 1], [0.76, 0.96], [0.90, 0.42], [1, 0]);
  fx.shape(shagCarpetPile, {
    name: 'pile',
    space: 'ground',
    dur: pileDur,
    size: pileSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    alpha: pileAlpha,
    p: {
      radius: PATCH_UV,
      dentRadius: dentR,
      press: (u) => pressCurve(u * (pileDur / DURATION)),
      recover: (u) => recoverCurve(u * (pileDur / DURATION)),
      pile,
      swirl,
      angle: heelAngle,
      depth,
    },
  });

  // ---- 2. Heel dent depression & inward-combed compression collar.
  // Starts right after initial touch so frame 1 establishes the plush rug and frame 2 stamps the deep dark dent;
  // finishes cleanly at recEnd so only the restored pile and warm lamp sheen remain afterwards.
  const dentAt = 0.05;
  const dentDur = Math.max(0.6, DURATION * Math.min(0.85, recEnd + 0.03) - dentAt);
  const dentSize = (u: number): number => {
    const stamp = u < 0.09 ? 0.25 + 0.75 * ease.outExpo(u / 0.09) : 1;
    return quad * stamp;
  };
  fx.shape(shagHeelDent, {
    name: 'dent',
    space: 'ground',
    at: dentAt,
    dur: dentDur,
    size: dentSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    alpha: flat ? 1 : keys([0, 0], [0.05, 0.96], [0.85, 0.92], [1, 0]),
    p: {
      dentRadius: dentR * 1.06,
      depth,
      recover: (u) => recoverCurve((dentAt + u * dentDur) / DURATION),
      swirl,
      pile,
      angle: heelAngle,
    },
  });

  // ---- 3. Impact cushion ripple: a soft compression ring spreading through the rug fibres when the heel lands.
  const rippleDur = 0.56;
  const rippleSize = R * (1.18 + 0.14 * depth);
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripple',
      space: 'ground',
      at: 0.04,
      dur: rippleDur,
      size: rippleSize,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.92, ease.outCubic),
        width: ramp((0.095 + 0.05 * depth) * Math.sqrt(chunk), 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ripple',
      space: 'ground',
      at: 0.04,
      dur: rippleDur,
      size: rippleSize * 1.14,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      glow: 0.55,
      alpha: keys([0, 0], [0.14, 0.72 * (0.6 + 0.4 * depth)], [1, 0]),
      p: {
        radius: ramp(0.16, 0.80, ease.outCubic),
        width: ramp(0.095 + 0.04 * depth, 0.025, ease.out),
        bloom: 0.55,
      },
    });
  }

  // ---- 4. Warm living-room lamp sheen: soft tapered crescent pool that bends around the heel hollow,
  // blooms gently as the tufts recover, and lingers faintly on soft themes before settling cleanly.
  // On flat themes it rides the exact same `patchScaleAt` curve as `pile` and closes inside the rug.
  const sheenAt = 0.14;
  const sheenEnd = flat ? DURATION * 0.93 : DURATION * 0.96;
  const sheenDur = sheenEnd - sheenAt;
  const baseBand = (0.16 + 0.16 * sheenAmt) * (flat ? 0.85 : 1.08);
  fx.shape(shagLampSheen, {
    name: 'sheen',
    space: 'ground',
    at: sheenAt,
    dur: sheenDur,
    size: (u) => {
      const tNorm = (sheenAt + u * sheenDur) / DURATION;
      return quad * patchScaleAt(tNorm);
    },
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.78 : 0.12,
    alpha: flat
      ? 1
      : (u) => {
          const peak = Math.min(1, 0.46 + 0.34 * sheenAmt);
          if (u < 0.14) return peak * 0.52 * ease.out(u / 0.14);
          if (u < 0.68) return peak * (0.52 + 0.48 * ease.inOut((u - 0.14) / 0.54));
          if (u < 0.86) return peak * (1 - 0.32 * ((u - 0.68) / 0.18));
          return peak * 0.68 * (1 - ease.in((u - 0.86) / 0.14));
        },
    p: {
      radius: PATCH_UV * 0.92,
      bandWidth: (u) => {
        if (u < 0.12) return baseBand * (0.35 + 0.65 * ease.out(u / 0.12));
        if (flat) {
          // Swell slightly once the dent clears, then narrow cleanly to 0 before the rug shrinks out.
          if (u > 0.78) return baseBand * Math.max(0, 1 - ease.in((u - 0.78) / 0.22));
          return baseBand * (0.72 + 0.36 * ease.inOut(clamp01((u - 0.20) / 0.45)));
        }
        return baseBand * (0.88 + 0.24 * Math.sin(u * Math.PI));
      },
      sweep: calm ? 0.04 : ramp(-0.18, 0.14, ease.inOut),
      dentShadow: (u) => {
        const g = (sheenAt + u * sheenDur) / DURATION;
        const rec = clamp01(recoverCurve(g));
        return (1 - rec) * (0.48 + 0.48 * depth);
      },
      dentRadius: dentR * 1.08,
      swirl,
      angle: heelAngle,
    },
  });

  // Overhead living-room lamp light pool synced with the sheen part.
  fx.light({
    name: 'sheen',
    at: 0.06,
    dur: DURATION * 0.90,
    pos: [0, 0.45],
    color: 'accent',
    intensity: (u) => {
      const base = 0.55 + 0.55 * sheenAmt;
      if (u < 0.15) return base * ease.out(u / 0.15);
      if (u < 0.78) return base * (0.82 + 0.18 * Math.sin(u * Math.PI));
      return base * (1 - ease.in((u - 0.78) / 0.22));
    },
    radius: R * 2.8,
  });

  // ---- 5. Springing yarn tufts: individual fibres flicking upright one by one as the dent clears,
  // arching upward and settling back into the rug with real gravity.
  const tuftCount = Math.round(fx.p.tufts * k);
  const tuftEmit = Math.max(0.45, (recEnd - recStart) * DURATION * 0.92);
  const tuftSize = 0.072 * (0.74 + 0.34 * pile);
  fx.sprites({
    name: 'tufts',
    sprite: 'shard',
    at: recStart * DURATION,
    emit: tuftEmit,
    count: tuftCount,
    life: [0.34, 0.54],
    from: { shape: 'disc', r: R * (0.52 + 0.18 * depth) },
    dir: UP,
    spread: calm ? 0.5 : 1.15,
    speed: calm
      ? [0.65 * (0.75 + 0.25 * pile), 1.10 * (0.75 + 0.25 * pile)]
      : [1.25 * (0.75 + 0.25 * pile), 2.15 * (0.75 + 0.25 * pile)],
    gravity: calm ? 2.0 : 3.6,
    drag: 1.5,
    rot: 'velocity',
    size: [tuftSize * 0.85, tuftSize * 1.35],
    aspect: [1.6 + 0.5 * pile, 2.3 + 0.8 * pile],
    sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.78, 0.75], [1, 0.1]),
    alphaOver: pix ? undefined : fade(0.08, 0.28),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.6 : 0,
  });

  // ---- 6. Stray shag lint puffs (kicked out on heel press, falling back with real gravity) + warm lamp dust motes
  // (drifting upward in the lamp beam with real negative buoyant gravity as tufts spring back).
  const dustTotal = Math.round(fx.p.dust * k);
  const lintCount = dustTotal > 0 ? Math.max(1, Math.round(dustTotal * 0.55)) : 0;
  const moteCount = dustTotal > 0 ? Math.max(1, dustTotal - lintCount) : 0;

  // Lint puffs kicked up by the heel press and settling back onto the rug.
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: 0.05,
    emit: 0.15,
    count: lintCount,
    life: [0.52, 0.86],
    from: { shape: 'ring', r: R * (0.42 + 0.14 * depth) },
    dir: UP,
    spread: calm ? 0.9 : 1.75,
    speed: calm ? [0.55, 1.0] : [1.05 + 0.45 * depth, 1.85 + 0.65 * depth],
    gravity: 2.3,
    drag: 2.2,
    size: [0.08, 0.135],
    sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.75, 0.85], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.1, 0.35),
    color: ['primary', 'secondary'],
    glow: soft ? 0.22 : 0,
  });

  // Warm lamp-lit dust motes lifted by the springing tufts, buoyantly rising in the lamp air.
  fx.sprites({
    name: 'dust',
    sprite: 'mote',
    at: recStart * DURATION + 0.08,
    emit: Math.max(0.5, (recEnd - recStart) * DURATION * 0.85),
    count: moteCount,
    life: [0.58, 0.92],
    from: { shape: 'disc', r: R * 0.72 },
    dir: UP,
    spread: calm ? 0.38 : 0.82,
    speed: calm ? [0.24, 0.45] : [0.38, 0.75],
    gravity: -0.72,
    drag: 0.8,
    wobble: calm ? { amp: 0.03, freq: 0.6 } : { amp: 0.10, freq: 1.2 },
    size: [0.06, 0.098],
    sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.75, 0.85], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.14, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.92 : 0.12,
  });

  // ---- Feel & timed sounds.
  fx.feel({ at: 0.04, shake: 0.16 * depth, zoom: 0.018 * depth });
  fx.sound('heavy', { at: 0.04, pitch: 0.62, volume: 0.52 * (0.65 + 0.35 * depth) });
  fx.sound('whoosh', { at: 0.08, pitch: 0.78, volume: 0.34 });
  fx.sound('sweep', { at: recStart * DURATION + 0.08, pitch: 1.05 + 0.12 * speed, volume: 0.32 });
  fx.sound('sparkle', { at: recMid * DURATION + 0.25, pitch: 0.85, volume: 0.24 * Math.min(1.2, sheenAmt) });
}

export default defineEffect({
  id: 'ambient.shag-carpet-swirl',
  title: 'Shag Carpet Swirl',
  category: 'ambient',
  kind: 'deform',
  objects: ['pile'],
  source: 'shag-carpet-swirl/shag-heel-dent-recovery',
  use: 'A heel presses a dark dent into a long-pile retro shag rug while surrounding fibres swirl inward, then tufts lift back upright one by one under a warm lamp sheen.',
  find: {
    en: ['shag carpet', 'rug dent', 'heel print', 'retro living room', 'carpet pile', 'footprint recovery', 'lamp sheen'],
    zh: ['长毛地毯', '地毯压痕', '复古客厅', '毛绒回弹', '脚印恢复'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // At radius 2.3, pileLength 1.75, dentDepth 1.0: quad reaches ~2.92, ripple ~3.42, lint & buoyant motes ~3.85.
  extentMax: 4.1,
  elemental: false,
  params: {
    radius: { default: 1.35, min: 0.75, max: 2.3, about: 'Radius of the shag carpet patch in units.' },
    dentDepth: { default: 0.75, min: 0.25, max: 1.0, about: 'How deeply and darkly the heel presses into the carpet pile.' },
    recoverySpeed: {
      default: 1.0,
      min: 0.45,
      max: 2.0,
      about: 'How swiftly the flattened tufts spring back upright across the dent.',
    },
    pileLength: {
      default: 1.0,
      min: 0.45,
      max: 1.75,
      about: 'Length of the carpet fibres: 0.45 is short plush, 1.75 is deep seventies shag.',
    },
    swirl: {
      default: 0.75,
      min: -1.5,
      max: 1.5,
      about: 'Spiral twist of the fibres leaning around the heel dent; negative swirls the other way.',
    },
    tufts: { default: 20, min: 0, max: 44, about: 'Springing yarn tufts flicking upright during recovery; 0 for none.' },
    dust: { default: 14, min: 0, max: 34, about: 'Stray lint puffs and lamp-lit dust motes lifted from the rug; 0 for none.' },
    sheen: { default: 0.85, min: 0.25, max: 1.5, about: 'Width and brightness of the warm overhead lamp sheen across the pile.' },
  },
  variants: {
    burntOrange: {
      about: 'Classic seventies burnt-orange shag rug with deep amber roots, long swirling pile and warm lamp glow.',
      colors: ['#e85d1a', '#6b2208', '#ffba49'],
      params: { pileLength: 1.55, dentDepth: 0.9, swirl: 1.25, sheen: 1.25 },
    },
    avocadoPlush: {
      about: 'Retro olive-avocado carpet with short tight pile, brisk recovery and bright chartreuse highlights.',
      colors: ['#7a9a2e', '#2f4510', '#d8e878'],
      params: { pileLength: 0.55, recoverySpeed: 1.7, swirl: -0.9, tufts: 10 },
    },
    heavyStomp: {
      about: 'A deep, slow-recovering boot print with a wide compression ripple and thick burst of kicked-up lint.',
      colors: ['#c94a29', '#4a170c', '#f5a65b'],
      params: { radius: 1.8, dentDepth: 1.0, recoverySpeed: 0.55, dust: 30, tufts: 34 },
      speed: 0.85,
    },
    velvetSheen: {
      about: 'A sleek lamp-lit velvet rug print with a broad shimmering band and no stray lint, tufts or ripple.',
      colors: ['#b5486e', '#4c142c', '#ffd6e5'],
      params: { sheen: 1.45, pileLength: 0.75, tufts: 0, dust: 0, swirl: 0.35 },
      parts: { ripple: { off: true } },
    },
    sunlitMustard: {
      about: 'Compact mustard-gold hallway rug dent that springs back swiftly under a bright afternoon sunbeam.',
      colors: ['#e0a11b', '#6e4506', '#fff0a8'],
      params: { radius: 0.9, recoverySpeed: 1.85, pileLength: 1.2, sheen: 1.35, dust: 22 },
      speed: 1.25,
    },
    floralSmear: {
      about: 'A rose-and-leaf floral rug print stretched into long horizontal streaks that smear sideways as it settles.',
      colors: ['#f04b86', '#2e8447', '#ffe08a'],
      params: { radius: 1.35, dentDepth: 0.25, recoverySpeed: 1.6, pileLength: 1.75, swirl: 1.5, sheen: 0.4, tufts: 0, dust: 0 },
      stretch: [3.0, 0.68],
      speed: 0.7,
      parts: { dent: { off: true }, ripple: { off: true }, sheen: { off: true } },
    },
    skidTrail: {
      about: 'A long skid streak dragged across a blue shag rug whose flattened track lifts back up tuft by tuft.',
      colors: ['#4e93b8', '#172f47', '#c8ecff'],
      params: { radius: 1.45, pileLength: 1.75, dentDepth: 0.65, recoverySpeed: 0.85, swirl: 0.12, tufts: 42, dust: 16, sheen: 0.95 },
      stretch: [2.3, 0.95],
      parts: { dent: { stretch: [2.2, 0.45] }, tufts: { stretch: [1.3, 0.75] }, ripple: { stretch: [1.3, 0.7] } },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
