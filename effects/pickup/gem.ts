import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { gemFacet, gemGlint } from '../../shapes/gem-glint.ts';

type Param = 'glintSize' | 'shards' | 'rayWidth' | 'hold' | 'tilt' | 'toss' | 'facetRing' | 'twinkles';

const TOTAL_DUR = 0.6;
const GLINT_DUR = 0.54;

/**
 * Pure tumbling-facet glint: as a cut crystal shard spins, its apparent face narrows edge-on and
 * widens face-on when catching light. Never writes p.rgb, p.x or p.y, so recolouring, gravity, wind
 * and floor bounce are completely preserved.
 */
const facetFlash = (p: Particle): void => {
  p.size *= 0.64 + 0.48 * Math.abs(Math.cos(p.rot * 2));
};

/**
 * Length curve for one of the four star rays (0..1 of its peak length).
 * All four rays snap open together, hold for `holdSec`, then shrink cleanly to 0 one at a time.
 */
function rayCurve(openEnd: number, closeStart: number, closeEnd: number, peak: number, calm: boolean): (u: number) => number {
  return (u) => {
    const t = u * GLINT_DUR;
    if (t < openEnd) {
      const x = t / Math.max(openEnd, 1e-4);
      return peak * (calm ? ease.smooth(x) : ease.outExpo(x));
    }
    if (t < closeStart) return peak;
    if (t >= closeEnd) return 0;
    const x = (t - closeStart) / Math.max(closeEnd - closeStart, 1e-4);
    return peak * Math.max(0, 1 - ease.in(x));
  };
}

/**
 * Shared builder for both normal and reduced-motion (`calm`) versions.
 */
function buildGem(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.glintSize;
  const n = fx.intensity;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const tilt = fx.p.tilt;
  const holdSec = fx.p.hold;
  const rw = fx.p.rayWidth;
  const toss = fx.p.toss;

  // ---- 1. The long, thin four-point cut-stone star glint opening, holding, and retracting ray-by-ray.
  const openEnd = calm ? 0.1 : 0.065;
  const holdEnd = Math.min(GLINT_DUR - 0.18, openEnd + holdSec);
  const raysEnd = GLINT_DUR - 0.03;
  const closeSpan = raysEnd - holdEnd;
  const rayClose = closeSpan * 0.46;
  const step = (closeSpan - rayClose) / 3;
  // Seeded starting arm so different plays wink out from different rays in crisp clockwise order.
  const startArm = fx.rand.int(4);
  const order = (arm: number): number => (arm - startArm + 4) % 4;
  // Slightly taller vertical axis like a classic cut-diamond star glint, staying well inside quad (-1..1).
  const peakH = 0.74;
  const peakV = 0.82;
  const armCurve = (arm: number, peak: number): ((u: number) => number) => {
    const idx = order(arm);
    const cStart = holdEnd + idx * step;
    const cEnd = Math.min(raysEnd, cStart + rayClose);
    return rayCurve(openEnd, cStart, cEnd, peak, calm);
  };

  // Quad sized with generous padding so the 0.82 ray tips and neon halo never touch the quad border.
  const glintQuad = S * 1.32 * k;
  const baseWaist = 0.088 * rw * (1 + 0.16 * (fx.look.chunk - 1));
  // Centre diamond holds slightly past the last ray so the star shrinks cleanly back into its jewel heart.
  const coreCloseStart = holdEnd + 2.4 * step;
  const coreCurve = rayCurve(openEnd, coreCloseStart, GLINT_DUR - 0.01, 0.18 * Math.sqrt(rw), calm);
  const diagCurve = rayCurve(openEnd, holdEnd, holdEnd + rayClose * 0.85, 0.25 * Math.sqrt(rw), calm);

  if (soft) {
    fx.shape(glow, {
      name: 'glint', dur: Math.min(GLINT_DUR, holdEnd + 0.22), size: S * 0.95 * k,
      color: 'secondary', color2: 'primary', glow: 0.85,
      alpha: calm ? keys([0, 0], [0.25, 0.35], [1, 0]) : keys([0, 0.65], [0.3, 0.45], [1, 0]),
      p: { radius: 0.9, power: 1.9 },
    });
  }

  fx.shape(gemGlint, {
    name: 'glint', dur: GLINT_DUR, size: glintQuad, facing: 'upright', pos: [0, 0, 0.06],
    color: 'primary', color2: 'secondary', color3: 'core', glow: calm ? 0.55 : 0.88,
    p: {
      rayR: armCurve(0, peakH),
      rayU: armCurve(1, peakV),
      rayL: armCurve(2, peakH),
      rayD: armCurve(3, peakV),
      waist: baseWaist,
      core: coreCurve,
      diag: diagCurve,
      tilt: calm ? tilt : (u) => tilt + 0.09 * ease.outCubic(u),
    },
  });

  // ---- 2. Sharp cut-diamond shock frame expanding around the collected gem in accent + core.
  const facetScale = fx.p.facetRing;
  if (facetScale > 0.02) {
    const facetQuad = Math.max(0.55, 0.96 * facetScale * Math.sqrt(S / 1.35) * k);
    const flatW = fx.look.solid > 0 ? 1.35 : 1;
    fx.shape(gemFacet, {
      name: 'facet', dur: calm ? 0.34 : 0.28, size: facetQuad, facing: 'upright', pos: [0, 0, -0.06],
      color: 'accent', color2: 'core', color3: 'secondary', glow: calm ? 0.5 : 0.88,
      p: {
        radius: ramp(0.18, 0.82, ease.outCubic),
        width: keys([0, 0.16 * flatW], [0.24, 0.13 * flatW], [0.82, 0.045 * flatW], [1, 0]),
        tilt: tilt + 0.08 * fx.rand.range(-1, 1),
      },
    });
  }

  // ---- 3. Three or four small faceted crystal shards tumbling up and out, glinting as they turn, then falling.
  const shardTotal = Math.round(fx.p.shards);
  if (shardTotal >= 1) {
    const mainCount = Math.max(1, Math.ceil(shardTotal * 0.5));
    const accentCount = Math.max(0, shardTotal - mainCount);
    const up = Math.PI / 2;
    const spdLo = (calm ? 2.4 : 4.2) * toss;
    const spdHi = (calm ? 3.8 : 6.2) * toss;
    const grav = calm ? 7.5 : 14.5;
    const spinRange: readonly [number, number] = calm ? [-2.2, 2.2] : [-15, 15];
    const shardScale = k / fx.look.chunk ** 0.45;
    const shardSize: readonly [number, number] = [0.16 * shardScale, 0.23 * shardScale];
    const sizeCurve = pix ? keys([0, 0.55], [0.15, 1], [0.74, 0.82], [1, 0]) : keys([0, 0.4], [0.14, 1], [0.72, 0.82], [1, 0]);
    const alphaCurve = pix ? undefined : fade(0.05, 0.34);

    // Main + secondary faceted shards scattering in 3D.
    fx.sprites({
      name: 'shards', sprite: 'shard', at: 0.01, count: Math.max(1, Math.round(mainCount * n)), emit: 0.02,
      life: [0.38, 0.48], from: { shape: 'ring', r: 0.26 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.9 * toss * (0.2 + 0.8 * p.u),
      dir: up, spread: 1.55, speed: [spdLo, spdHi], drag: 0.7, gravity: grav,
      size: shardSize, aspect: [1.35, 1.85], rot: [0, 6.28], spin: spinRange,
      sizeOver: sizeCurve, alphaOver: alphaCurve,
      color: ['primary', 'secondary', 'secondary'], glow: 0.85,
      each: calm ? undefined : facetFlash,
    });

    // Accent + core-glinting faceted shards (split so both main and accent colours clearly show).
    if (accentCount >= 1) {
      fx.sprites({
        name: 'shards', sprite: 'shard', at: 0.015, count: Math.max(1, Math.round(accentCount * n)), emit: 0.02,
        life: [0.38, 0.48], from: { shape: 'ring', r: 0.26 },
        depthOffset: (p) => (p.r[3] - 0.5) * 1.9 * toss * (0.2 + 0.8 * p.u),
        dir: up, spread: 1.65, speed: [spdLo * 1.05, spdHi * 1.05], drag: 0.7, gravity: grav,
        size: shardSize, aspect: [1.35, 1.85], rot: [0, 6.28], spin: spinRange,
        sizeOver: sizeCurve, alphaOver: alphaCurve,
        color: ['accent', 'core', 'accent'], glow: 0.88,
        each: calm ? undefined : facetFlash,
      });
    }
  }

  // ---- 4. Crisp prismatic twinkles winking around the tumbling shards in 3D, plus fine rising crystal dust.
  const twk = Math.round(fx.p.twinkles);
  if (twk >= 1) {
    const flareCount = Math.max(1, Math.round(twk * 0.55 * n));
    const moteCount = Math.max(1, Math.round(twk * 0.45 * n));
    fx.sprites({
      name: 'twinkles', sprite: 'flare', at: 0.04, count: flareCount, emit: 0.1,
      life: [0.24, 0.38], from: { shape: 'ring', r: 0.5 * toss },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * toss * (0.25 + 0.75 * p.u),
      dir: Math.PI / 2, spread: 2.1, speed: [1.8 * toss, 3.4 * toss], drag: 2.2, gravity: 4.0,
      size: [0.12 * k, 0.2 * k], rot: [0, 1.57], spin: calm ? 0 : [-4, 4],
      sizeOver: pix ? keys([0, 0.4], [0.25, 1], [0.75, 0.8], [1, 0]) : bump(0.28),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'], glow: 0.88,
    });

    fx.sprites({
      name: 'dust', sprite: 'mote', at: 0.03, count: moteCount, emit: 0.1,
      life: [0.28, 0.44], from: { shape: 'ring', r: 0.38 },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * toss * (0.25 + 0.75 * p.u),
      dir: Math.PI / 2, spread: 1.9, speed: [1.0 * toss, 2.2 * toss], drag: 2.0, gravity: -1.8,
      wobble: { amp: 0.06, freq: 3 },
      size: [0.065 * k, 0.11 * k],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.75, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.32),
      color: ['accent', 'primary', 'secondary'], glow: 0.88,
    });
  }

  // ---- 5. Crisp jewel light, subtle feel and high crystalline chime.
  fx.light({
    name: 'light', dur: 0.4, color: 'primary', radius: 2.8 * S,
    intensity: calm ? keys([0, 0], [0.25, 0.9], [1, 0]) : keys([0, 1.6], [0.28, 1.1], [1, 0]),
  });

  if (!calm) fx.feel({ zoom: 0.025 });
  fx.sound('sparkle', { pitch: 1.38, volume: 0.9 });
  fx.sound('coin', { at: 0.03, pitch: 1.5, volume: 0.4 });
}

export default defineEffect({
  id: 'pickup.gem',
  title: 'Gem pickup',
  category: 'pickup',
  kind: 'glints',
  objects: [],
  use: 'A gem, crystal or diamond is collected: a long four-point star glint holds and retracts ray by ray while faceted shards tumble out and fall. Play it where the gem sat.',
  find: {
    en: ['gem pickup', 'match 3 gem pop', 'gem pop', 'crystal pickup', 'diamond pickup', 'jewel collect', 'gem sparkle', 'star glint', 'loot gem', 'precious stone'],
    zh: ['宝石拾取', '水晶拾取', '钻石收集', '宝石闪光', '星芒闪耀', '拾取宝石'],
  },
  events: ['pickup.gem'],
  timing: 'once',
  duration: TOTAL_DUR,
  extent: 2.2,
  extentMax: 3.9,
  center: [0, 0.25],
  elemental: true,
  source: 'loot/four-point-star-burst',
  params: {
    glintSize: { default: 1.35, min: 0.65, max: 2.3, about: 'Half-length of the long four-point cut-stone star glint in units.' },
    shards: { default: 4, min: 0, max: 12, about: 'Number of faceted crystal shards that tumble up and out; 0 for none. Rounded to a whole number.' },
    rayWidth: { default: 1, min: 0.55, max: 1.8, about: 'Thickness of the four-point star rays: 0.55 is razor-thin, 1.8 is bold.' },
    hold: { default: 0.14, min: 0.04, max: 0.24, about: 'Seconds the four-point glint holds open before its rays shrink one by one.' },
    tilt: { default: 0, min: -0.78, max: 0.78, about: 'Angle of the four-point star glint in radians: 0 is an upright plus, 0.78 an X.' },
    toss: { default: 1, min: 0.45, max: 1.65, about: 'How high and far the tumbling crystal shards are tossed before falling.' },
    facetRing: { default: 1, min: 0, max: 1.8, about: 'Size of the expanding cut-diamond shock frame around the gem; 0 for none.' },
    twinkles: { default: 6, min: 0, max: 18, about: 'Small prismatic flares and crystal motes sparkling around the shards; 0 for none.' },
  },
  variants: {
    ruby: {
      about: 'A fiery crimson ruby: deep red-and-magenta faceted star with bold rays and extra tumbling shards.',
      colors: ['#ff2656', '#8f002b', '#ff9ae0'],
      params: { shards: 6, rayWidth: 1.35, glintSize: 1.5 },
    },
    emerald: {
      about: 'A sharp emerald crystal: vivid green upright glint with razor-thin rays and a crisp diamond frame.',
      colors: ['#18f07a', '#007a44', '#b8ff6e'],
      params: { rayWidth: 0.68, hold: 0.08, toss: 0.75, facetRing: 1.35 },
    },
    diamond: {
      about: 'A brilliant rare diamond: oversized tilted X-glint holding long with a shower of shards and twinkles.',
      colors: ['#7ce8ff', '#3a6bff', '#ff8af5'],
      params: { glintSize: 2.0, tilt: 0.78, hold: 0.22, shards: 9, twinkles: 14, facetRing: 1.5 },
    },
    amethyst: {
      about: 'A mystic violet amethyst: slender tilted star with abundant sparkling motes and no outer diamond frame.',
      colors: ['#b552ff', '#4c129e', '#58f0ff'],
      params: { tilt: 0.38, rayWidth: 0.8, twinkles: 12, facetRing: 0 },
      parts: { facet: { off: true } },
    },
    mini: {
      about: 'A small crisp crystal chip: compact glint with two quick shards for rapid gem trails.',
      params: { glintSize: 0.75, shards: 2, toss: 0.6, twinkles: 2, facetRing: 0.6 },
      volume: 0.65,
    },
    prismMerge: {
      about: 'Prismatic rainbow shards gather from all sides and fuse into one bright faceted gem, as the crystal reassembles.',
      reverse: true,
      speed: 0.85,
      colors: ['#ff62b0', '#ffd84a', '#45e6ff', '#b07bff'],
      params: { glintSize: 1.6, shards: 12, rayWidth: 1.05, toss: 1.1, hold: 0.16, twinkles: 11, facetRing: 1.25 },
    },
  },
  build(fx) {
    buildGem(fx, false);
  },
  reduced(fx) {
    buildGem(fx, true);
  },
});
