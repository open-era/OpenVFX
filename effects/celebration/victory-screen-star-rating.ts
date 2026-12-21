import { clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { medalStar, starSlot, starWave } from '../../shapes/celebration-victory-screen-star-rating.ts';

type Params =
  | 'starCount'
  | 'slamHeight'
  | 'settleBounce'
  | 'starSize'
  | 'starGap'
  | 'arcLift'
  | 'dustCount'
  | 'sparkCount';

const DURATION = 1.08;

/** Shared builder for full and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(1, Math.round(fx.p.starCount));
  const slamH = fx.p.slamHeight * (calm ? 0.35 : 1);
  const bounce = fx.p.settleBounce * (calm ? 0.3 : 1);
  const starR = fx.p.starSize;
  const gap = fx.p.starGap;
  const arcLift = fx.p.arcLift;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Single-colour part overrides use gold/primary in place of core so they keep their exact hue.
  const hot = (part: string, fallback: Role = 'primary'): Role => (fx.recoloured(part, true) ? fallback : 'core');

  // Stagger star drops crisply across the first ~0.34 s so every star lands, wobbles twice, and shines together before exiting.
  const dropDur = 0.14;
  const staggerSpan = count > 1 ? Math.min(0.3, (count - 1) * 0.1) : 0;
  const lastLand = 0.03 + staggerSpan + dropDur;
  const panelEnd = DURATION * 0.91;

  // Compute each slot position (x, y) in a proud victory arch centred horizontally around x = 0.
  const slots = Array.from({ length: count }, (_, i) => {
    const frac = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // -1 .. +1
    const x = frac * ((count - 1) * gap * 0.5);
    const y = (1 - frac * frac) * arcLift - 0.14;
    const startAt = 0.03 + (count > 1 ? (i / (count - 1)) * staggerSpan : 0);
    const landAt = startAt + dropDur;
    return { i, frac, x, y, startAt, landAt };
  });

  // ---- 1. Recessed star sockets waiting on the results panel.
  for (const s of slots) {
    fx.shape(starSlot, {
      name: 'slots',
      at: 0,
      dur: panelEnd,
      pos: [s.x, s.y, -0.18 * starR],
      facing: 'upright',
      size: (u) => {
        const intro = u < 0.05 ? 0.65 + 0.35 * ease.outBack(u / 0.05) : 1;
        const outro = u > 0.85 ? clamp01((0.97 - u) / 0.12) : 1;
        return starR * 1.18 * intro * outro;
      },
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: flat ? 1 : keys([0, 0.72], [0.05, 0.95], [0.84, 0.9], [0.97, 0], [1, 0]),
      glow: lightBg ? 0.08 : 0.36,
      p: {
        radius: 0.7,
        inner: 0.46,
        bloom: soft && !lightBg ? 1 : 0,
      },
    });
  }

  // ---- 2. Medal stars dropping from above, slamming into their slots, wobbling twice, then catching a polish glint!
  // Put the middle (or first) star first so a custom game picture on `stars` lands prominently.
  const starOrder = [...slots].sort((a, b) => Math.abs(a.frac) - Math.abs(b.frac));
  const starHot = hot('stars', 'gold');

  const medalDepth = 0.16;
  for (const s of starOrder) {
    const starDur = Math.max(0.32, panelEnd - s.startAt);
    const landU = dropDur / starDur;
    const shineStart = Math.min(0.75, (lastLand + 0.09 + s.i * 0.04 - s.startAt) / starDur);
    const shineEnd = Math.min(0.87, shineStart + 0.18);

    fx.shape(medalStar, {
      name: 'stars',
      at: s.startAt,
      dur: starDur,
      facing: 'upright',
      pos: (u) => {
        if (u < landU) {
          const td = u / landU;
          // Accelerating heavy drop straight into the slot, approaching from slightly forward in 3D.
          const zDrop = lerp(0.45 * starR, medalDepth * starR, ease.in(td));
          return [s.x, s.y + slamH * (1 - ease.in(td)), zDrop];
        }
        // Subtle vertical hop right after the flat thud, scaled by settleBounce.
        const ts = clamp01((u - landU) / 0.24);
        const hop = Math.sin(ts * Math.PI * 2) * Math.exp(-ts * 3.8) * 0.08 * bounce;
        const zHop = medalDepth * starR + Math.max(0, hop) * 0.8;
        return [s.x, s.y + Math.max(0, hop), zHop];
      },
      size: (u) => {
        if (u < landU) {
          const td = u / landU;
          // Drops in slightly oversized from above the panel, snapping to exact slot size on slam!
          const aerial = lerp(calm ? 1.12 : 1.36, 1.0, ease.in(td));
          return starR * 1.16 * aerial;
        }
        // Impact scale rebound + clean shrink-out before panelEnd.
        const ts = clamp01((u - landU) / 0.26);
        const rebound = 1 + 0.11 * bounce * Math.sin(ts * Math.PI * 2.2) * Math.exp(-ts * 3.2);
        const outro = u > 0.84 ? clamp01((0.97 - u) / 0.13) : 1;
        return starR * 1.16 * rebound * outro;
      },
      rot: (u) => {
        if (u < landU) {
          const td = u / landU;
          return (calm ? 0 : 0.14 * (s.i % 2 === 0 ? 1 : -1)) * (1 - td);
        }
        // Exactly two crisp damped wobbles on settle before locking still!
        const tw = clamp01((u - landU) / 0.34);
        if (tw >= 1) return 0;
        const dir = s.i % 2 === 0 ? 1 : -1;
        return dir * 0.22 * bounce * Math.sin(tw * Math.PI * 4) * Math.exp(-tw * 3.4);
      },
      color: 'gold',
      color2: 'secondary',
      color3: starHot,
      alpha: flat ? 1 : keys([0, 0.35], [0.06, 1], [0.85, 0.98], [0.97, 0], [1, 0]),
      glow: lightBg ? 0.1 : 0.44,
      p: {
        radius: 0.68,
        inner: 0.45,
        squash: (u) => {
          if (u < landU) return calm ? 0 : -0.18 * (u / landU);
          const ts = clamp01((u - landU) / 0.22);
          return 0.55 * bounce * Math.cos(ts * Math.PI * 2.5) * Math.exp(-ts * 4.5);
        },
        shine: (u) => {
          if (u < shineStart || u > shineEnd) return -2;
          return lerp(-1.15, 1.15, (u - shineStart) / Math.max(0.02, shineEnd - shineStart));
        },
        bloom: soft && !lightBg ? 1 : 0,
      },
    });
  }

  // ---- 3. Star-shaped impact shock rings bursting outward from each slot on slam.
  const ringHot = hot('rings');
  for (const s of slots) {
    fx.shape(starWave, {
      name: 'rings',
      at: s.landAt,
      dur: 0.26,
      pos: [s.x, s.y, 0.28 * starR],
      facing: 'upright',
      size: starR * 2.25,
      color: 'accent',
      color2: 'gold',
      color3: ringHot,
      alpha: flat ? 1 : keys([0, 0.95], [0.45, 0.78], [0.96, 0], [1, 0]),
      glow: lightBg ? 0.18 : 0.9,
      p: {
        radius: ramp(0.24, 0.6, ease.outCubic),
        width: keys([0, 0.13], [0.22, 0.11], [0.88, 0], [1, 0]),
        bloom: soft && !lightBg ? 1 : 0,
      },
    });
  }

  // ---- 4. Impact edge dust puffs kicked outward from each star slot under real gravity.
  const perStarDust = Math.round(fx.p.dustCount * k);
  if (perStarDust > 0) {
    const dustSize = pix
      ? keys([0, 0.6], [0.2, 1], [0.72, 0.78], [0.92, 0], [1, 0])
      : keys([0, 0.45], [0.2, 1], [0.74, 0.82], [0.95, 0], [1, 0]);
    for (const s of slots) {
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: s.landAt,
        emit: 0.03,
        count: perStarDust,
        life: [0.22, 0.35],
        from: { shape: 'ring', r: starR * 0.64, at: [s.x, s.y - 0.04] },
        depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * (0.3 + 0.7 * p.u),
        speed: calm ? [1.0, 2.0] : [2.0, 4.2],
        gravity: 4.6,
        drag: 3.4,
        size: [0.14 * Math.sqrt(starR / 0.7), 0.25 * Math.sqrt(starR / 0.7)],
        sizeOver: dustSize,
        alphaOver: flat ? undefined : fade(0.08, 0.4),
        rot: [-1, 1],
        spin: [-2.6, 2.6],
        color: ['secondary', 'gold'],
        glow: lightBg ? 0.06 : 0.22,
      });
    }
  }

  // ---- 5. Celebratory glint sparks bursting on each slam (extra bright flourish on the final star).
  const perStarSparks = Math.round(fx.p.sparkCount * fx.intensity);
  if (perStarSparks > 0) {
    const sparkHot = hot('sparks');
    const sparkSize = pix
      ? keys([0, 0.65], [0.2, 1], [0.72, 0.78], [0.92, 0], [1, 0])
      : keys([0, 0.5], [0.18, 1], [0.96, 0], [1, 0]);
    for (const s of slots) {
      const isLast = s.i === count - 1;
      const flares = Math.max(1, Math.round(perStarSparks * (isLast ? 0.55 : 0.4)));
      const streaks = Math.max(1, perStarSparks - flares);
      fx.sprites({
        name: 'sparks',
        sprite: 'flare',
        at: s.landAt,
        emit: 0.03,
        count: flares,
        life: [0.22, 0.35],
        from: { shape: 'ring', r: starR * 0.44, at: [s.x, s.y] },
        depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * (0.25 + 0.75 * p.u),
        speed: calm ? [1.0, 2.0] : [2.0, 4.4],
        gravity: 3.2,
        drag: 3.2,
        size: [0.09, 0.165],
        sizeOver: sparkSize,
        alphaOver: flat ? undefined : fade(0.08, 0.36),
        rot: [-0.8, 0.8],
        spin: [-3.5, 3.5],
        color: [sparkHot, 'accent', 'gold'],
        glow: lightBg ? 0.2 : 1,
      });
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: s.landAt,
        emit: 0.025,
        count: streaks,
        life: [0.18, 0.29],
        from: { shape: 'ring', r: starR * 0.5, at: [s.x, s.y] },
        depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * (0.25 + 0.75 * p.u),
        speed: calm ? [1.2, 2.2] : [2.8, 5.2],
        gravity: 4.8,
        drag: 3.8,
        size: [0.05, 0.085],
        aspect: pix ? 1 : [2.0, 3.6],
        sizeOver: sparkSize,
        alphaOver: flat ? undefined : fade(0.06, 0.35),
        rot: 'velocity',
        color: ['accent', 'gold'],
        glow: lightBg ? 0.2 : 1,
      });
    }
  }

  // ---- 6. Dynamic light, sequential slam sounds, and tactile camera thud.
  for (const s of slots) {
    fx.light({
      name: 'light',
      at: s.landAt,
      dur: 0.28,
      pos: [s.x, s.y],
      color: 'gold',
      intensity: keys([0, 1.4 * k], [0.22, 1.0 * k], [1, 0]),
      radius: Math.max(2.2, starR * 3.8),
    });
    fx.sound('hit', { at: s.landAt, pitch: 0.92 + s.i * 0.12, volume: 0.68 });
    fx.sound('coin', { at: s.landAt + 0.015, pitch: 0.96 + s.i * 0.14, volume: 0.64 });
    if (!calm) {
      fx.feel({ at: s.landAt, shake: 0.06 + 0.02 * Math.min(s.i, 3), zoom: 0.022 });
    }
  }
  fx.sound('sparkle', { at: lastLand + 0.08, volume: 0.72, pitch: 1.08 });
}

export default defineEffect({
  id: 'celebration.victory-screen-star-rating',
  title: 'Victory Screen Star Rating',
  category: 'celebration',
  use: 'A finished level or match awards rating stars: faceted medal stars drop one by one from above the results panel, slam into recessed slots with outward dust puffs, wobble twice to settle, and flash with a polish glint.',
  find: {
    en: ['victory stars', 'star rating', 'results screen', 'level complete', 'three stars', 'medal slam', 'score stars', 'rank badge'],
    zh: ['胜利星级', '三星评价', '结算星星', '通关星级', '勋章砸落', '评分星星'],
  },
  events: ['victory', 'level.complete', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  center: [0, 0.35],
  // At starCount 5, starGap 1.45, slamHeight 2.3, starSize 0.92, arcLift 0.65:
  // outer slots sit at ±2.90 with shock rings/dust reaching ~4.4; top drop reaches ~4.2 (3.85 above center y=0.35).
  extentMax: 4.7,
  elemental: true,
  source: 'victory-screen-star-rating/tin-medal-star-slam',
  params: {
    starCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of rating stars that slam into the results panel; rounded to a whole number.',
    },
    slamHeight: {
      default: 1.35,
      min: 0.55,
      max: 2.3,
      about: 'Height in units each star drops from above its slot before slamming home.',
    },
    settleBounce: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Strength of the impact squash and two quick settling wobbles after each star lands.',
    },
    starSize: {
      default: 0.7,
      min: 0.42,
      max: 0.92,
      about: 'Radius in units of each faceted medal star and its recessed socket.',
    },
    starGap: {
      default: 1.2,
      min: 0.72,
      max: 1.45,
      about: 'Horizontal spacing in units between adjacent star slots across the panel.',
    },
    arcLift: {
      default: 0.28,
      min: 0,
      max: 0.65,
      about: 'Upward arch in units lifting the centre star slots above the outer ones; 0 lays them in a flat row.',
    },
    dustCount: {
      default: 10,
      min: 0,
      max: 22,
      about: 'Dust puffs kicked outward from each star impact edge; 0 for none.',
    },
    sparkCount: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Celebratory glint sparks burst per star slam; 0 for none.',
    },
  },
  variants: {
    pewterMedal: {
      about: 'A heavy pewter-and-cobalt stamp: two weighty stars dropping from high with strong settle wobbles, dense impact dust and no sparks.',
      colors: ['#64748b', '#1e3a5f', '#0284c7'],
      speed: 0.88,
      params: { starCount: 2, slamHeight: 2.05, settleBounce: 1.75, dustCount: 20, sparkCount: 0 },
    },
    perfectFive: {
      about: 'A grand five-star gold-and-crimson triumph: five royal stars slamming in rapid sequence across a proud arch with rich sparks.',
      colors: ['#f59e0b', '#991b1b', '#ec4899'],
      speed: 1.2,
      params: { starCount: 5, starGap: 0.92, starSize: 0.6, arcLift: 0.48, sparkCount: 24 },
    },
    singleStamp: {
      about: 'One oversized emerald achievement star slamming dead-centre with bold squash wobble and a crisp shock wave.',
      colors: ['#10b981', '#065f46', '#d97706'],
      params: { starCount: 1, starSize: 0.88, slamHeight: 1.7, settleBounce: 1.85, dustCount: 18, sparkCount: 20 },
    },
    arcaneRank: {
      about: 'A crisp violet-and-cyan mystic rating: three stars gliding into flat-row slots with gentle settle and no impact dust.',
      colors: ['#8b5cf6', '#312e81', '#06b6d4'],
      speed: 1.12,
      params: { starCount: 3, arcLift: 0, slamHeight: 0.85, settleBounce: 0.45, dustCount: 0, sparkCount: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
