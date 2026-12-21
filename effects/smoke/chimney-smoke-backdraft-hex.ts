import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { flueBrickThroat, sootSpiralSigil } from '../../shapes/smoke-chimney-smoke-backdraft-hex.ts';

type Params =
  | 'sigilSize'
  | 'scratchSpeed'
  | 'emberCount'
  | 'spiralTurns'
  | 'smokeAmount'
  | 'tendrilWidth'
  | 'emberHeat'
  | 'flueScale';

const DURATION = 1.65;
// Extra quad padding for soft glow rings so halos never touch the quad border.
const ROOM = 1.32;
/** Lift the arched flue onto the floor plane in 3D while keeping 2D framed via center. */
const STAND = 1.05;
/** tan(15°): keeps 3D solid meshes aligned with 2D upright shapes under the 30° flat host camera. */
const TAN15 = 0.2679491924311227;

/** Arched masonry wall outline matching flueBrickThroat (flat hearth floor, rounded arch top). */
function flueArchOutline(flueRatio: number): [number, number][] {
  const rx = 0.72 * flueRatio * 0.88;
  const ry = 0.76;
  const pts: [number, number][] = [[-rx, -0.82 * ry], [rx, -0.82 * ry]];
  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i * Math.PI) / steps;
    pts.push([Math.cos(a) * rx, (0.14 + Math.sin(a) * 0.88) * ry]);
  }
  return pts;
}

/** Shared builder for full and reduced-motion versions (`calm` softens smoke turbulence and spark throw). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { sigilSize: S, scratchSpeed: speed, emberCount, spiralTurns: turns,
    smokeAmount, tendrilWidth: tendrilW, emberHeat: heat, flueScale: flueRatio } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  const seedRot = (fx.rand.next() - 0.5) * 0.45;

  // Scratching timeline (guaranteed to seal, settle to dull ember, and clear cleanly before DURATION = 1.65 s).
  const scratchStart = 0.06;
  const scratchDur = Math.min(0.84, 0.56 / speed);
  const sealAt = Math.min(1.06, scratchStart + scratchDur);
  const flueEnd = 1.54;
  const sigilEnd = 1.48;

  // Balanced theme-role painting: primary (scratched spiral rune line, smoky flue mortar & main smoke hand),
  // secondary (dark sooty brick courses, curling backdraft smoke & outer rim), accent (hot scratch claw flare,
  // closing hex seal ring & ember cinders).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const tendrilColors: readonly Role[] = own('smokeTendril') ? ['primary', 'secondary'] : ['primary', 'secondary', 'accent'];
  const smokeColors: readonly Role[] = own('flueSmoke')
    ? ['primary', 'secondary']
    : onDark
      ? ['secondary', 'primary', 'core']
      : ['secondary', 'primary', 'accent'];
  const emberColors: readonly Role[] = own('sootEmbers')
    ? ['primary', 'secondary']
    : onDark
      ? ['core', 'accent', 'primary']
      : ['accent', 'primary', 'secondary'];

  // ---- 1. Sooty arched chimney flue masonry wall behind the scratched hex sigil.
  const flueQuad = S * 1.18;
  const flueScaleFn = (u: number): number => {
    if (u < 0.08) return 0.72 + 0.28 * ease.outBack(u / 0.08);
    if (flat) return u < 0.86 ? 1 : u < 0.94 ? 1 - (u - 0.86) / 0.08 : 0;
    return u < 0.8 ? 1 : 1 - 0.2 * ease.in((u - 0.8) / 0.2);
  };
  const flueHeat = (u: number): number => {
    const t = u * flueEnd;
    if (t < scratchStart) return 0.15 * heat;
    if (t < sealAt) return heat * (0.25 + 0.95 * ease.out((t - scratchStart) / Math.max(0.1, scratchDur)));
    return heat * (1.2 - 0.65 * ease.out(Math.min(1, (t - sealAt) / Math.max(0.15, flueEnd - sealAt))));
  };

  const zBase = -STAND * TAN15;
  const wallGeo = { kind: 'extrude' as const, outline: flueArchOutline(flueRatio), depth: 0.36, bevel: 0.03 };

  fx.mesh({
    name: 'brickFlue',
    at: 0,
    dur: flueEnd,
    pos: [0, -zBase, STAND],
    size: (u) => flueQuad * flueScaleFn(u),
    geometry: wallGeo,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: soft ? 0.35 : 0.12,
    emissive: soft ? 0.14 : 0.05,
    alpha: (u) => (flat ? (u < 0.94 ? 1 : 0) : fade(0.06, 0.22)(u)),
    fallback: 'none',
  });

  fx.shape(flueBrickThroat, {
    name: 'brickFlue',
    at: 0,
    dur: flueEnd,
    pos: [0, STAND, zBase + 0.185],
    facing: 'upright',
    size: [(u) => flueQuad * flueRatio * flueScaleFn(u), (u) => flueQuad * flueScaleFn(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.28 : 0,
    alpha: (u) => (flat ? (u < 0.94 ? 1 : 0) : fade(0.06, 0.22)(u)),
    p: { rx: 0.72, ry: 0.76, heat: flueHeat },
  });

  // ---- 2. Progressively scratched spiral hex sigil carved into the brickwork soot.
  const sigilQuad = S * 1.05;
  const sigilScale = (u: number): number => {
    if (flat) return u < 0.82 ? 1 : u < 0.9 ? 1 - (u - 0.82) / 0.08 : 0;
    return u < 0.78 ? 1 : 1 - 0.18 * ease.in((u - 0.78) / 0.22);
  };
  const sigilProg = (u: number): number => {
    const t = scratchStart + u * (sigilEnd - scratchStart);
    const raw = Math.min(1, Math.max(0, (t - scratchStart) / Math.max(0.12, scratchDur)));
    return Math.max(0.04, ease.inOut(raw));
  };
  const sigilSettle = (u: number): number => {
    const t = scratchStart + u * (sigilEnd - scratchStart);
    if (t <= sealAt) return 0;
    return ease.out(Math.min(1, (t - sealAt) / 0.24));
  };

  fx.shape(sootSpiralSigil, {
    name: 'hexSigil',
    at: scratchStart,
    dur: sigilEnd - scratchStart,
    pos: [0, STAND, zBase + 0.25],
    facing: 'upright',
    rot: seedRot,
    size: (u) => sigilQuad * sigilScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? Math.min(0.95, 0.45 + 0.35 * heat) : 0,
    alpha: (u) => (flat ? (u < 0.9 ? 1 : 0) : fade(0.04, 0.22)(u)),
    p: {
      progress: sigilProg,
      turns,
      heat: (u) => heat * (1.15 - 0.45 * sigilSettle(u)),
      settle: sigilSettle,
    },
  });

  // ---- 3. Thin grey hand of smoke curling in from the room air to trace the spiral scratch tip.
  const tendrilEnd = Math.min(1.32, sealAt + 0.34);
  const ribbonW = Math.max(0.08, tendrilW * (pix ? 1.28 : flat ? 1.12 : 1.15));
  fx.ribbon({
    name: 'smokeTendril',
    at: scratchStart,
    dur: tendrilEnd - scratchStart,
    path: (s, u) => {
      const t = scratchStart + u * (tendrilEnd - scratchStart);
      const raw = Math.min(1, Math.max(0, (t - scratchStart) / Math.max(0.12, scratchDur)));
      const head = Math.max(0.08, ease.inOut(raw));
      const tipAng = head * turns * TAU + seedRot;
      const tipR = sigilQuad * 0.56 * head;
      const tipX = Math.cos(tipAng) * tipR;
      const tipY = STAND + Math.sin(tipAng) * tipR;
      // Curling smoke-hand arm reaching from forward left into the brick face scratch tip
      const rootX = -S * 0.85;
      const rootY = STAND - S * 0.55;
      const rootZ = zBase + 0.26 + S * 0.72;
      const driftUp = t > sealAt ? (t - sealAt) * 0.65 * s : 0;
      const wisp = (calm ? 0.03 : 0.12) * Math.sin(s * Math.PI) * Math.sin(s * TAU * 1.4 - u * TAU * 2.2);
      const x = rootX + (tipX - rootX) * s + wisp * 0.6;
      const y = rootY + (tipY - rootY) * s + Math.sin(s * Math.PI) * S * 0.22 + wisp + driftUp;
      const z = rootZ + (zBase + 0.27 - rootZ) * s + wisp * 1.2 + driftUp * 0.55;
      return [x, y, z];
    },
    width: (u) => {
      if (flat) return u < 0.7 ? ribbonW : u < 0.82 ? ribbonW * (1 - 0.55 * ((u - 0.7) / 0.12)) : 0;
      return ribbonW * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3);
    },
    taper: (q) => Math.sin(Math.PI * q) ** 0.5 * (0.4 + 0.6 * (1 - q * 0.45)),
    color: tendrilColors,
    alpha: (u) => (flat ? (u < 0.82 ? 1 : 0) : 0.72 * fade(0.06, 0.3)(u)),
    glow: soft ? 0.52 : 0.06,
    segments: 28,
  });

  // ---- 4. Ember-red hex seal pulse snapping outward the moment the spiral sigil closes.
  const ringDur = Math.min(0.46, Math.max(0.28, DURATION - sealAt - 0.08));
  const ringSize = sigilQuad * 1.12;
  if (flat) {
    const flatPeakW = Math.max(0.14 * chunk, pix ? 0.26 / ringSize : 0.14);
    const flatCutW = pix ? 0.15 / ringSize : 0.095;
    fx.shape(solidRing, {
      name: 'sealRing',
      at: sealAt,
      dur: ringDur,
      pos: [0, STAND, zBase + 0.31],
      facing: 'upright',
      size: ringSize,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      alpha: 1,
      p: {
        radius: (u) => 0.54 + 0.4 * ease.outCubic(u),
        width: (u) => {
          if (u > 0.74) return 0;
          const raw = u < 0.12 ? flatPeakW * (u / 0.12) : flatPeakW * (1 - (u - 0.12) / 0.62);
          return raw < flatCutW ? 0 : raw;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'sealRing',
      at: sealAt,
      dur: ringDur,
      pos: [0, STAND, zBase + 0.31],
      facing: 'upright',
      size: ringSize * ROOM,
      color: 'accent',
      color2: 'primary',
      glow: 0.9,
      alpha: (u) => keys([0, 0], [0.14, Math.min(0.82, 0.45 + 0.25 * heat)], [0.9, 0])(u),
      p: {
        radius: (u) => (0.54 + 0.42 * ease.outCubic(u)) / ROOM,
        width: (u) => ramp(0.1 / ROOM, 0.022 / ROOM, ease.out)(u),
        bloom: 0.65,
      },
    });
  }

  // ---- 5. Billowing grey backdraft chimney smoke puffs rolling off the scratched soot (real buoyant lift!).
  const smokeCount = Math.round(smokeAmount * k);
  if (smokeCount > 0) {
    fx.sprites({
      name: 'flueSmoke',
      at: scratchStart + 0.04,
      emit: scratchDur + 0.18,
      sprite: 'puff',
      count: smokeCount,
      depthOffset: (pt) => zBase + 0.24 + (pt.r[3]! - 0.12) * S * 1.15 * pt.u,
      life: [0.36, 0.56],
      from: { shape: 'ring', r: S * 0.72, at: [0, STAND] },
      dir: Math.PI * 0.5,
      spread: TAU,
      speed: [0.42, 1.05],
      // Negative gravity = rising buoyant chimney smoke rolling out around the flue rim!
      gravity: -1.55,
      drag: 1.55,
      wobble: { amp: calm ? 0.04 : 0.18, freq: 1.8 },
      size: pix ? [0.13, 0.2] : flat ? [0.16, 0.26] : [0.22, 0.38],
      sizeOver: pix
        ? keys([0, 0.45], [0.22, 1], [0.76, 0.85], [1, 0])
        : keys([0, 0.4], [0.25, 1], [0.8, 1.25], [1, 0]),
      alpha: soft ? 0.65 : 1,
      alphaOver: pix ? undefined : fade(0.1, 0.4),
      color: smokeColors,
      glow: soft ? 0.38 : 0,
    });
  }

  // ---- 6. Glowing soot embers & hot scratch cinders showering downward off the brickwork (real downward gravity!).
  const emberTotal = Math.round(emberCount * k);
  if (emberTotal > 0) {
    fx.sprites({
      name: 'sootEmbers',
      at: scratchStart + 0.04,
      emit: scratchDur + 0.12,
      sprite: 'spark',
      count: emberTotal,
      depthOffset: (pt) => zBase + 0.28 + (pt.r[3]! - 0.08) * S * 1.25 * pt.u,
      life: [0.32, 0.54],
      from: { shape: 'ring', r: S * 0.55, at: [0, STAND] },
      dir: Math.PI * 0.5,
      spread: TAU,
      speed: [0.55, 1.55],
      // Positive gravity pulls scratched flue embers downward into the hearth!
      gravity: 3.8,
      drag: 1.55,
      size: pix ? [0.06, 0.095] : [0.055, 0.095],
      aspect: pix ? 1 : flat ? [1.2, 1.7] : [1.7, 2.9],
      sizeOver: keys([0, 0.55], [0.18, 1], [0.74, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      color: emberColors,
      glow: soft ? 0.95 : 0.12,
    });
  }

  // ---- 7. Warm flue-ember light glowing as the sigil scratches closed and settling to a dull ember glow.
  fx.light({
    name: 'light',
    at: scratchStart,
    dur: DURATION - scratchStart - 0.04,
    pos: [0, STAND],
    color: 'accent',
    intensity: (u) => keys([0, 0.15], [0.45, 0.45 + 0.4 * heat], [0.76, 0.25 + 0.2 * heat], [1, 0])(u),
    radius: S * 2.1 + 1.0,
  });

  // ---- Tactile scratch-curse feel & timed chimney hex sounds.
  fx.feel({ shake: 0.028, zoom: 0.015 });
  fx.sound('whoosh', { at: 0.04, volume: 0.34, pitch: 0.78 });
  fx.sound('sparkle', { at: scratchStart + 0.12, volume: 0.34, pitch: 0.72 });
  fx.sound('hit', { at: sealAt, volume: 0.36, pitch: 0.68 });
}

export default defineEffect({
  id: 'smoke.chimney-smoke-backdraft-hex',
  title: 'Chimney Smoke Backdraft Hex',
  category: 'smoke',
  kind: 'trace',
  use: 'A curling grey tendril of chimney smoke scratches a glowing spiral hex sigil across sooty flue brickwork before closing and settling into a dull ember seal.',
  find: {
    en: ['chimney smoke', 'backdraft hex', 'flue sigil', 'soot spiral', 'chimney curse', 'ember scratch', 'soot hex'],
    zh: ['烟囱咒印', '烟灰螺旋', '倒灌烟雾', '炉膛符文', '余烬印记'],
  },
  events: ['spell.cast', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  attack: 0.1,
  extent: 2.35,
  center: [0, STAND],
  // At sigilSize 1.85, flueScale 1.45, smoke puffs and embers reach ~3.5 units.
  extentMax: 4.0,
  elemental: true,
  source: 'chimney-smoke-backdraft-hex/flue-throat-sigil-scratch',
  params: {
    sigilSize: {
      default: 1.32, min: 0.8, max: 1.85,
      about: 'Radius of the sooty arched flue brickwork and scratched spiral hex sigil, in units.',
    },
    scratchSpeed: {
      default: 1.0, min: 0.55, max: 1.75,
      about: 'How swiftly the smoke hand scratches the spiral curse across the flue bricks before sealing.',
    },
    emberCount: {
      default: 22, min: 0, max: 48,
      about: 'Glowing soot embers and hot scratch cinders showering downward off the brickwork; 0 for none.',
    },
    spiralTurns: {
      default: 2.25, min: 1.5, max: 3.25,
      about: 'Number of coiled turns scratched into the spiral chimney hex before the outer binding ring closes.',
    },
    smokeAmount: {
      default: 18, min: 0, max: 40,
      about: 'Billowing grey backdraft smoke puffs rolling off the scratched soot sigil; 0 for none.',
    },
    tendrilWidth: {
      default: 0.16, min: 0.07, max: 0.3,
      about: 'Thickness of the curling smoke hand tendril tracing the spiral sigil across the flue, in units.',
    },
    emberHeat: {
      default: 1.0, min: 0.25, max: 1.8,
      about: 'Brightness of the glowing scratched lines and the lingering ember-red seal once the sigil closes.',
    },
    flueScale: {
      default: 1.05, min: 0.7, max: 1.45,
      about: 'Horizontal width proportion of the arched sooty brick flue backing behind the sigil.',
    },
  },
  variants: {
    hearthEmber: {
      about: 'Classic chimney curse: dark charcoal bricks, smouldering ember-red scratched spiral and dense falling cinders.',
      colors: ['#ff683b', '#383038', '#ffb84d'],
      params: { emberHeat: 1.45, emberCount: 38, smokeAmount: 24, spiralTurns: 2.5 },
    },
    witchSoot: {
      about: 'Rapid arcane flue hex: fast three-turn violet-magenta spiral scratched by thick curling smoke and bright sparks.',
      colors: ['#d66bff', '#332547', '#ff99e6'],
      params: { scratchSpeed: 1.55, spiralTurns: 3.1, tendrilWidth: 0.26, emberCount: 30 },
    },
    ashBrimstone: {
      about: 'Sulphurous backdraft blast: oversized flue seal in molten amber and olive-ash smoke with heavy billowing puffs.',
      colors: ['#ffbe3b', '#4d4833', '#fff08a'],
      params: { sigilSize: 1.68, smokeAmount: 36, emberHeat: 1.5, flueScale: 1.3 },
    },
    coldFlue: {
      about: 'Chilled winter downdraft: compact pale slate-cyan smoke scratch with gentle wisps and zero hot embers.',
      colors: ['#8ce0ff', '#2c4054', '#e0f7ff'],
      speed: 0.85,
      params: { sigilSize: 0.98, emberCount: 0, smokeAmount: 22, emberHeat: 0.55 },
    },
    sealedMark: {
      about: 'Pure scratched brickwork sigil: slow high-heat copper-gold spiral etched into soot with no outer seal ring.',
      colors: ['#ff9c4d', '#402620', '#ffe08a'],
      params: { scratchSpeed: 0.65, emberHeat: 1.6, smokeAmount: 8, emberCount: 16 },
      parts: { sealRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
