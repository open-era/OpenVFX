import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { constrictGlyph, signetHexBand } from '../../shapes/debuff-shrinking-ring-tightening-hex.ts';

type Params =
  | 'squeezeRate'
  | 'glintCount'
  | 'ringScale'
  | 'squeezeDepth'
  | 'bandThickness'
  | 'seamGlow'
  | 'hexReach'
  | 'filings';

const DOWN = -Math.PI / 2;
const DURATION = 1.3;

/** Three-step mechanical tightening ratchet curve: bends inward a little at each step, then locks snug. */
function steppedSqueeze(u: number, endU: number, depth: number, calm: boolean): number {
  const t = Math.min(1, u / Math.max(endU, 0.2));
  if (calm) return (0.25 + 0.75 * ease.out(t)) * depth;
  const s1 = ease.outCubic(Math.min(1, t / 0.28)) * 0.34;
  const s2 = ease.outCubic(Math.max(0, Math.min(1, (t - 0.32) / 0.28))) * 0.34;
  const s3 = ease.outCubic(Math.max(0, Math.min(1, (t - 0.64) / 0.32))) * 0.32;
  return (s1 + s2 + s3) * depth;
}

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const sqRate = fx.p.squeezeRate;
  const rScale = fx.p.ringScale;
  const sqDepth = fx.p.squeezeDepth;
  const thick = fx.p.bandThickness;
  const seam = fx.p.seamGlow;
  const hReach = fx.p.hexReach;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Normalized time (0.38..0.82) when the third tightening step settles into its snug locked fit.
  const lockU = Math.max(0.38, Math.min(0.82, 0.64 / sqRate));
  const lockAt = DURATION * lockU * 0.88;
  const lift = rScale * 0.96;
  const bandHalfDepth = fx.rand.range(0.18, 0.24) * rScale * Math.min(1.25, 0.78 + 0.22 * thick);

  const flatThin = (u: number): number => {
    if (!flat) return 1;
    if (u >= 0.80) return 0;
    if (u <= 0.62) return 1;
    return 1 - ease.in((u - 0.62) / 0.18);
  };
  const flatQuad = (u: number): number => (flat && u >= 0.82 ? 0 : 1);

  // ---- 1. Six inward-marching hex constriction chevrons (`hexBrackets`) ----
  const hexQuad = rScale * (1.06 + 0.16 * hReach);
  for (const [zf, aMul] of [[-0.55, 0.62], [1.14, 1]] as const) {
    fx.shape(constrictGlyph, {
      name: 'hexBrackets', facing: 'upright', at: 0.02, dur: DURATION * 0.90,
      pos: [0, lift, bandHalfDepth * zf],
      size: (u) => hexQuad * flatQuad(u),
      color: 'accent', color2: 'primary', color3: 'core', glow: soft ? 0.82 * aMul : 0,
      alpha: flat ? 1 : keys([0, 0], [0.12, 0.92 * aMul], [0.72, 0.82 * aMul], [0.96, 0], [1, 0]),
      p: {
        squeeze: (u) => steppedSqueeze(u, lockU, sqDepth, calm),
        reach: hReach,
        thin: flatThin,
        scale: 1,
      },
    });
  }

  // ---- 2. Heavy fantasy signet band with engraved hex face (`signetBand`) ----
  // Five spaced upright slices form a thick forged band with a recessed shank core and gleaming front/back bezels.
  const bandQuad = rScale * 1.14;
  for (const [zf, isOuter] of [[-1, true], [-0.5, false], [0, false], [0.5, false], [1, true]] as const) {
    const aMul = isOuter ? (zf > 0 ? 1 : 0.82) : 0.36;
    fx.shape(signetHexBand, {
      name: 'signetBand', facing: 'upright', dur: DURATION * 0.94,
      pos: [0, lift, bandHalfDepth * zf],
      size: (u) => bandQuad * flatQuad(u),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft && isOuter ? 0.48 : 0,
      alpha: flat ? 1 : keys([0, 0.48 * aMul], [0.1, 0.98 * aMul], [0.74, 0.9 * aMul], [0.96, 0], [1, 0]),
      p: {
        squeeze: (u) => steppedSqueeze(u, lockU, sqDepth, calm),
        thick,
        seam: (u) => Math.min(1, ease.out(u / Math.max(lockU * 0.92, 0.25)) * (0.65 + 0.35 * Math.min(seam, 1.4))),
        thin: flatThin,
        scale: 1,
      },
    });
  }

  // ---- 3. Twin light lines racing symmetrically along the tightening band seam (`seamRibbons`) ----
  const ribWBase = Math.max(0.064 * (0.65 + 0.35 * seam) * (flat ? Math.sqrt(chunk) : 1), pix ? 0.095 : 0);
  const midR = bandQuad * (0.60 - 0.16 * sqDepth);
  for (let side = -1; side <= 1; side += 2) {
    fx.ribbon({
      name: 'seamRibbons', at: 0.08, dur: DURATION * Math.max(0.52, Math.min(0.80, lockU + 0.14)), segments: 18,
      path: (s) => {
        // Climbs smoothly from the bottom seam (-PI/2) around each flank up to the hexagonal signet bezel (+PI/2).
        const ang = -Math.PI * 0.5 + side * s * Math.PI;
        const z = bandHalfDepth * (0.55 + 0.65 * Math.sin(s * Math.PI));
        return [Math.cos(ang) * midR, lift + (Math.sin(ang) * midR - 0.03 * bandQuad) / 1.08, z];
      },
      head: (u) => (calm ? 0.9 : ease.outCubic(Math.min(1, u / 0.56))),
      tail: (u) => (calm ? 0.12 : ease.in(Math.max(0, (u - 0.26) / 0.66))),
      width: (u) => {
        if (flat) return ribWBase * keys([0, 0], [0.14, 1], [0.68, 0.72], [0.85, 0], [1, 0])(u);
        return ribWBase * keys([0, 0], [0.14, 1.08], [0.76, 0.38], [1, 0])(u);
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.55,
      color: side < 0 ? ['accent', 'core'] : ['primary', 'core'],
      alpha: flat ? keys([0, 1], [0.85, 1], [0.87, 0]) : (u) => Math.min(0.94, (0.55 + 0.35 * seam) * keys([0, 0.9], [0.76, 0.65], [1, 0])(u)),
      glow: soft ? 0.88 : 0,
    });
  }

  // ---- 4. Constriction lock-snap ring & bezel glint light (`lockPulse`) ----
  const lockedR = (0.60 - 0.27 * sqDepth) * bandQuad;
  const bezelY = lift + (lockedR - 0.03 * bandQuad) / 1.08;
  const pulseSize = rScale * (0.62 + 0.24 * seam);
  const pulseAt = Math.min(0.66, lockAt * 0.72);
  if (soft) {
    fx.shape(glow, {
      name: 'lockPulse', facing: 'upright', at: Math.min(0.52, lockAt * 0.55), dur: DURATION * 0.48, pos: [0, bezelY, bandHalfDepth * 1.05],
      size: pulseSize * 0.85, color: 'primary', color2: 'core', glow: 0.95,
      alpha: (u) => Math.min(0.94, (0.48 + 0.34 * seam) * keys([0, 0], [0.22, 0.92], [1, 0])(u)),
      p: { power: 1.75 },
    });
    fx.shape(ring, {
      name: 'lockPulse', facing: 'upright', at: pulseAt, dur: DURATION * 0.38, pos: [0, lift, bandHalfDepth * 1.12],
      size: [bandQuad * 0.92, bandQuad * 0.86], color: 'accent', color2: 'core', glow: 0.9,
      alpha: (u) => Math.min(0.9, (0.52 + 0.3 * seam) * keys([0, 0], [0.18, 0.88], [0.74, 0.28], [1, 0])(u)),
      // Inward-squeezing hex pulse ring that snaps tight onto the locked signet circumference!
      p: { radius: ramp(0.84, Math.max(0.30, 0.60 - 0.27 * sqDepth), ease.outCubic), width: ramp(0.09, 0.02, ease.out), bloom: 0.88 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'lockPulse', facing: 'upright', at: pulseAt, dur: DURATION * 0.34, pos: [0, lift, bandHalfDepth * 1.12],
      size: [(u) => bandQuad * 0.92 * (u >= 0.88 ? 0 : 1), (u) => bandQuad * 0.86 * (u >= 0.88 ? 0 : 1)],
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.82, Math.max(0.30, 0.60 - 0.27 * sqDepth), ease.outCubic),
        width: keys([0, 0], [0.14, Math.max(0.105 * Math.sqrt(chunk), pix ? 0.14 : 0)], [0.62, 0.075], [0.86, 0], [1, 0]),
      },
    });
  }
  fx.light({
    name: 'lockPulse', at: 0.04, dur: DURATION * 0.82, pos: [0, bezelY],
    color: 'primary', radius: rScale * 2.4,
    intensity: (u) => (0.5 + 0.55 * seam) * keys([0, 0.2], [0.35, 1.05], [0.78, 0.48], [1, 0])(u),
  });

  // ---- 5. Metallic facet glint flares snapping off the tightening band seam (`seamGlints`) ----
  // Real downward gravity drops crisp facet glints off the constricting ring; emit + life bounded well inside DURATION.
  const glintTotal = Math.round(fx.p.glintCount * k);
  const glintSizeOver = pix
    ? keys([0, 0.85], [0.2, 1], [0.7, 0.8], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.78], [0.2, 1], [0.72, 0.74], [0.84, 0], [1, 0])
      : fall(0.5);
  fx.sprites({
    name: 'seamGlints', at: 0.08, sprite: 'flare', count: glintTotal,
    emit: Math.min(0.58, Math.max(0.24, lockAt * 0.75)),
    life: [0.24, 0.42],
    depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * rScale * (0.45 + 0.75 * p.u),
    from: { shape: 'ring', at: [0, lift], r: midR * 0.92 },
    dir: 0, spread: Math.PI * 2,
    speed: calm ? [0.22, 0.48] : [0.42, 1.05], gravity: 1.95, drag: 1.25,
    size: pix ? [0.075, 0.115] : [0.068, 0.115],
    rot: pix ? 0 : [0, 6.283], spin: calm || pix ? 0 : [-3.5, 3.5],
    sizeOver: glintSizeOver, alphaOver: flat ? undefined : fade(0.08, 0.34),
    color: ['core', 'accent'], glow: soft ? 0.92 : 0,
  });

  // ---- 6. Engraved metal filings & hex dust falling from the etched bezel (`etchFilings`) ----
  // Real downward gravity drops fine engraved dust from the signet crest; bounded well inside DURATION.
  const filingCount = Math.round(fx.p.filings * k);
  const filingSizeOver = pix
    ? keys([0, 0.75], [0.2, 1], [0.72, 0.8], [0.82, 0], [1, 0])
    : flat
      ? keys([0, 0.65], [0.2, 1], [0.74, 0.74], [0.84, 0], [1, 0])
      : fall(0.45);
  fx.sprites({
    name: 'etchFilings', at: 0.1, sprite: 'mote', count: filingCount,
    emit: Math.min(0.54, Math.max(0.24, lockAt * 0.7)),
    life: [0.28, 0.46],
    depthOffset: (p) => bandHalfDepth * 0.65 + (p.r[3] - 0.5) * 0.95 * rScale * (0.35 + 0.85 * p.u),
    from: { shape: 'line', from: [-rScale * 0.38, bezelY], to: [rScale * 0.38, bezelY] },
    dir: DOWN, spread: calm ? 0.4 : 0.95,
    speed: calm ? [0.16, 0.38] : [0.28, 0.72], gravity: 2.35, drag: 1.1,
    size: [0.06, 0.105], sizeOver: filingSizeOver, alphaOver: flat ? undefined : fade(0.1, 0.36),
    wobble: calm ? undefined : { amp: 0.06, freq: 1.9 },
    color: ['secondary', 'primary', 'core'], glow: soft ? 0.65 : 0,
  });

  // ---- Stepped metallic constriction clicks & hex lock audio ----
  const stepGap = (DURATION * lockU) / 3;
  fx.sound('coin', { at: 0.05, pitch: 0.95, volume: 0.52 });
  fx.sound('coin', { at: 0.05 + stepGap, pitch: 1.08, volume: 0.58 });
  fx.sound('coin', { at: 0.05 + stepGap * 2, pitch: 1.24, volume: 0.68 });
  fx.sound('sparkle', { at: lockAt * 0.85, pitch: 1.15, volume: 0.48 });

  if (!calm) {
    fx.feel({ at: lockAt * 0.85, shake: Math.min(0.16, 0.07 * sqDepth + 0.04 * thick), zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'debuff.shrinking-ring-tightening-hex',
  title: 'Shrinking Ring Tightening Hex',
  category: 'debuff',
  use: 'A cursed signet ring with an engraved hexagonal face constricts inward in stepped pulses as light lines race along its seam and metallic glints snap free into a snug locked fit.',
  find: {
    en: ['shrinking ring', 'tightening hex', 'cursed signet', 'constricting band', 'hex ring', 'gold signet', 'finger curse', 'tighten debuff'],
    zh: ['缩戒紧箍咒', '诅咒印戒', '收紧指环', '六角符咒戒', '束缚减益'],
  },
  events: ['player.hurt', 'hit.blocked', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.3],
  extent: 1.85,
  // At max ringScale (2.05) and hexReach (1.65), constricting brackets reach ~2.6 units and glints/filings stay inside 3.35 units.
  extentMax: 3.35,
  elemental: true,
  source: 'shrinking-ring-tightening-hex/gold-signet-tightening-squeeze',
  params: {
    squeezeRate: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How swiftly the cursed signet band completes its three stepped inward tightening pulses.',
    },
    glintCount: {
      default: 18, min: 0, max: 42,
      about: 'Cool metallic glint sparks snapping off the tightening ring seam and bezel facets; 0 for none.',
    },
    ringScale: {
      default: 1.35, min: 0.85, max: 2.05,
      about: 'Overall diameter and reach of the cursed signet band and constriction chevrons in units.',
    },
    squeezeDepth: {
      default: 0.72, min: 0.25, max: 1,
      about: 'How tightly the metal band constricts inward from its loose fit to its locked snug fit.',
    },
    bandThickness: {
      default: 1, min: 0.55, max: 1.75,
      about: 'Heft of the forged metal shank and raised hexagonal signet bezel.',
    },
    seamGlow: {
      default: 1, min: 0.35, max: 1.9,
      about: 'Brightness and weight of the light lines racing along the constricting band seam and engraved hex mark.',
    },
    hexReach: {
      default: 1, min: 0.45, max: 1.65,
      about: 'Size and boldness of the six inward-marching hexagonal constriction brackets around the band.',
    },
    filings: {
      default: 14, min: 0, max: 34,
      about: 'Fine engraved metal filings and dust motes falling from the etched signet bezel; 0 for none.',
    },
  },
  variants: {
    pawnshopGold: {
      about: 'Tarnished pawnshop signet: warm antique gold band tightening steadily with bright ivory seams and falling filings.',
      colors: ['#fbbf24', '#92400e', '#fef3c7'],
      params: { bandThickness: 1.35, filings: 26, glintCount: 24 },
    },
    moorlandPewter: {
      about: 'Cold moorland curse: pale pewter-silver hoop constricting slowly under icy cyan hex chevrons and cool glints.',
      colors: ['#7dd3fc', '#334155', '#e0f2fe'],
      params: { squeezeRate: 0.72, hexReach: 1.45, glintCount: 30 },
      speed: 0.85,
    },
    ironVice: {
      about: 'Sudden cruel iron clamp: dark plum-crimson band slamming shut swiftly with deep constriction and blazing seams.',
      colors: ['#fb7185', '#4c1d95', '#fde68a'],
      params: { squeezeRate: 1.7, squeezeDepth: 0.96, ringScale: 1.05, seamGlow: 1.65 },
      speed: 1.25,
    },
    sovereignSeal: {
      about: 'Grand royal hex signet: oversized heavy ceremonial ring with bold brackets, radiant lock pulse and dense glints.',
      params: { ringScale: 1.95, bandThickness: 1.6, hexReach: 1.5, seamGlow: 1.65, glintCount: 34 },
    },
    cleanBand: {
      about: 'Pure unadorned tightening hex: crisp constricting signet ring, seam ribbons and hex brackets with no sparks or dust.',
      params: { glintCount: 0, filings: 0, seamGlow: 1.45, hexReach: 1.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
