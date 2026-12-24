import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { casterBrakeLever, casterWheel } from '../../shapes/tech-mechanic-tool-cart.ts';

type Params =
  | 'radius'
  | 'casterSpin'
  | 'dustPuff'
  | 'brakeGlow'
  | 'spokes'
  | 'leverSnap'
  | 'grit'
  | 'dustSpread';

const DURATION = 1.25;
const ROOM = 1.24;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const spin = calm ? fx.p.casterSpin * 0.35 : fx.p.casterSpin;
  const snapU = fx.p.leverSnap;
  const glow = fx.p.brakeGlow;
  const spokes = Math.round(fx.p.spokes);
  const spread = fx.p.dustSpread;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const vanishAt = 0.86;
  const quad = 1.42 * R;
  const snapAt = DURATION * snapU;
  const basePhase = fx.rand.next() * TAU;

  /** Wheel rolls smoothly until `snapU`, then arrests sharply with a tiny mechanical recoil tick. */
  const wheelAngle = (u: number): number => {
    const totalSpin = spin * TAU * 0.45;
    if (u < snapU) {
      return basePhase + totalSpin * (u / snapU);
    }
    const post = Math.min(1, (u - snapU) / 0.14);
    const recoil = calm ? 0 : 0.14 * Math.sin(post * Math.PI) * (1 - post);
    return basePhase + totalSpin + recoil;
  };

  /** Brake lever snaps sharply downward right across `[snapU - 0.06, snapU + 0.03]` and holds locked. */
  const leverPress = (u: number): number => {
    const start = Math.max(0.02, snapU - 0.07);
    const end = snapU + 0.02;
    if (u <= start) return 0;
    if (u >= end) return 1;
    const x = (u - start) / (end - start);
    return calm ? ease.smooth(x) : ease.outBack(x);
  };

  /** Rim glint & brake lock glow peak immediately when the brake shoe bites the tread. */
  const lockFlash = (u: number): number => {
    if (u < snapU - 0.02) return 0;
    const x = (u - (snapU - 0.02)) / 0.34;
    if (x >= 1) return 0;
    return glow * bump(0.18)(x);
  };

  /** Crisp solid thickness hold through the lock, then clean shrink-shut before vanishAt for flat themes. */
  const thickCurve = (u: number): number => {
    if (u < 0.06) return 0.55 + 0.45 * ease.outBack(u / 0.06);
    if (u <= vanishAt - 0.14) return 1;
    if (u >= vanishAt) return 0;
    const s = 1 - ease.inCubic((u - (vanishAt - 0.14)) / 0.14);
    return flat && s < 0.34 ? 0 : s;
  };

  const shapeAlpha = flat
    ? keys([0, 1], [vanishAt, 1], [vanishAt + 0.02, 0], [1, 0])
    : keys([0, 0.8], [0.06, 1], [vanishAt - 0.12, 1], [vanishAt, 0], [1, 0]);

  // ---- Part 1: Concrete shop dust puff billowing laterally off the floor behind & beneath the braking wheel.
  // Drawn behind the caster so the wheel rim & spokes stay razor-sharp in toon and pixel.
  // Real buoyant negative gravity so gravity: 0 visibly alters the dust lift.
  const dustMax = Math.max(0.28, Math.min(0.48, DURATION * 0.85 - snapAt - 0.08));
  const dustSize = Math.sqrt(R);
  const floorY = -0.74 * quad;
  for (const dirSign of [-1, 1] as const) {
    fx.sprites({
      name: 'shopDust', at: snapAt + 0.01, sprite: 'puff', count: fx.p.dustPuff * 0.55 * k, emit: 0.07,
      life: [dustMax * 0.65, dustMax],
      from: { shape: 'line', from: [dirSign * 0.14 * R, floorY], to: [dirSign * 0.52 * R, floorY + 0.08 * R] },
      dir: dirSign > 0 ? 0.34 : Math.PI - 0.34, spread: 0.48,
      speed: [1.05 * R * spread, 2.15 * R * spread],
      gravity: -0.8 * R, drag: 2.3,
      size: [0.15 * dustSize, 0.27 * dustSize],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.74, 0.72], [1, 0]) : keys([0, 0.3], [0.22, 1], [0.8, 0.85], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      wobble: { amp: calm ? 0.02 : 0.08, freq: 1.3 },
      color: ['secondary', 'primary', 'accent'], glow: 0.25,
    });
  }

  // ---- Part 2: Rolling workshop swivel caster wheel & steel mounting fork (primary + secondary + core).
  fx.shape(casterWheel, {
    name: 'caster',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.45,
    alpha: shapeAlpha,
    p: { angle: wheelAngle, spokes, glint: lockFlash, thick: thickCurve },
  });

  // ---- Part 3: Pivoting serrated steel foot brake lever snapping down onto the tread (accent + core + primary).
  fx.shape(casterBrakeLever, {
    name: 'brakeLever',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    alpha: shapeAlpha,
    p: { press: leverPress, glowFlash: lockFlash, thick: thickCurve },
  });

  // ---- Part 4: Brake-lock snap ring at the tread contact & grounded floor shock ring tucked at the tire patch.
  const brakePos: [number, number] = [0.16 * quad, 0.26 * quad];
  const floorPos: [number, number] = [0, -0.68 * quad];
  const lockR = 0.72 * R * Math.sqrt(glow);
  const floorR = 0.62 * R * Math.sqrt(spread);

  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing', at: snapAt, dur: 0.28, pos: brakePos, size: lockR,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.16, 0) },
    });
    fx.shape(solidRing, {
      name: 'lockRing', at: snapAt + 0.02, dur: 0.3, space: 'ground', pos: floorPos, size: [floorR * 1.15, floorR * 0.42],
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(0.13, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing', at: snapAt, dur: 0.3, pos: brakePos, size: lockR * ROOM,
      color: 'accent', color2: 'core', glow: 0.95, alpha: fall(0.16, ease.out),
      p: { radius: ramp(0.18 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.15 / ROOM, 0.03 / ROOM, ease.out) },
    });
    fx.shape(ring, {
      name: 'lockRing', at: snapAt + 0.02, dur: 0.32, space: 'ground', pos: floorPos, size: [floorR * 1.15 * ROOM, floorR * 0.42 * ROOM],
      color: 'accent', color2: 'core', glow: 0.8, alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.2 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.13 / ROOM, 0.025 / ROOM, ease.out) },
    });
  }

  // ---- Part 5: Faint metallic stop glint flashing right on the caster rim as the wheel locks dead.
  const glintSize = (pix ? 0.14 : 0.22) * Math.sqrt(R) * Math.sqrt(glow);
  fx.sprites({
    name: 'rimGlint', at: snapAt + 0.02, sprite: 'flare', count: Math.round(3 * k), emit: 0.04,
    life: [0.22, 0.36],
    from: { shape: 'disc', r: 0.16 * R, at: [0.3 * R, 0.08 * R] },
    speed: [0.05, 0.25], gravity: -0.2,
    size: [glintSize * 0.8, glintSize * 1.45],
    sizeOver: pix ? keys([0, 0.5], [0.32, 1], [0.75, 0.65], [1, 0]) : bump(0.3),
    alphaOver: pix ? undefined : bump(0.3),
    spin: calm || pix ? 0 : [-2.4, 2.4],
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- Part 6: Crisp metallic brake-tick sparks & concrete grit flicked off the locked wheel (real downward gravity).
  const sparkSize = pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.65], [1, 0]) : fall(0.25);
  const sparkAlpha = pix ? undefined : fade(0.04, 0.38);
  fx.sprites({
    name: 'gritSparks', at: snapAt, sprite: 'spark', count: fx.p.grit * k, emit: 0.04,
    life: [0.22, 0.4],
    from: { shape: 'disc', r: 0.16 * R, at: [0.22 * quad, 0.24 * quad] },
    dir: 0.45, spread: 1.4,
    speed: [calm ? 1.0 * R : 2.1 * R, calm ? 1.8 * R : 4.0 * R],
    gravity: 6.0, drag: 3.0,
    size: [0.062 * dustSize, 0.1 * dustSize], aspect: pix ? [1.3, 2.0] : [2.3, 3.9],
    sizeOver: sparkSize, alphaOver: sparkAlpha,
    color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // ---- Workshop brake-lock light for lit hosts.
  fx.light({
    name: 'light', at: snapAt, dur: 0.36, pos: brakePos,
    color: 'accent', intensity: (u) => 1.15 * Math.sqrt(glow) * bump(0.2)(u), radius: R * 2.6,
  });

  // ---- Rolling wheel whoosh, crisp metal brake-lever clack, rim chime, and subtle tactile camera tick.
  fx.sound('whoosh', { at: 0, volume: 0.35, pitch: 0.85 });
  fx.sound('hit', { at: snapAt, volume: 0.72, pitch: 1.45 });
  fx.sound('sparkle', { at: snapAt + 0.04, volume: 0.38, pitch: 1.65 });
  if (!calm) {
    fx.feel({ at: snapAt, shake: 0.07, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'tech.mechanic-tool-cart',
  title: 'Mechanic Tool Cart',
  category: 'tech',
  kind: 'jolt',
  objects: ['caster', 'brakeLever'],
  source: 'mechanic-tool-cart/cart-caster-brake-tick',
  use: 'A rolling tool cart brake lever snaps down onto a swivel caster wheel, stopping it with a crisp metallic rim glint while a puff of concrete shop dust lifts and drifts away.',
  find: {
    en: [
      'tool cart', 'caster wheel', 'brake lever', 'brake tick', 'mechanic cart',
      'wheel lock', 'shop dust', 'workshop brake', 'garage caster', 'rim glint',
    ],
    zh: ['工具车', '万向轮', '脚轮刹车', '车轮锁止', '车间扬尘', '金属反光', '修理厂'],
  },
  events: ['land', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0, -0.08],
  extentMax: 3.5,
  elemental: true,
  params: {
    radius: {
      default: 1, min: 0.6, max: 1.75,
      about: 'Overall size of the swivel caster wheel and brake assembly in units; 1 suits a standard cart wheel.',
    },
    casterSpin: {
      default: 2.2, min: 0.5, max: 5,
      about: 'How fast the spoked caster wheel spins before the brake lever snaps down and stops it.',
    },
    dustPuff: {
      default: 18, min: 0, max: 42,
      about: 'Puffs of concrete shop dust lifted off the floor as the wheel brakes; 0 for none.',
    },
    brakeGlow: {
      default: 1, min: 0.35, max: 2,
      about: 'Intensity and size of the brake-lock ring, rim glint flash and contact sheen on lock.',
    },
    spokes: {
      default: 5, min: 3, max: 8,
      about: 'Number of metal hub spokes inside the rolling caster wheel; rounded to a whole number.',
    },
    leverSnap: {
      default: 0.28, min: 0.14, max: 0.48,
      about: 'Moment the brake lever snaps down onto the caster wheel, as a share of the duration.',
    },
    grit: {
      default: 12, min: 0, max: 30,
      about: 'Metallic brake-tick sparks and concrete grit flicked off the locked caster; 0 for none.',
    },
    dustSpread: {
      default: 1, min: 0.45, max: 1.85,
      about: 'How wide the lifted concrete shop dust cloud spreads across the bay floor.',
    },
  },
  variants: {
    redGarageCart: {
      about: 'Classic workshop red-enamel tool chest caster locking hard with a warm shop-lamp rim glint and thick bay dust.',
      colors: ['#e83b3b', '#3a424d', '#ffd166'],
      params: { casterSpin: 3.2, dustPuff: 28, brakeGlow: 1.4, grit: 20 },
    },
    pitLaneLock: {
      about: 'High-speed pit-crew cart slamming its brake early with an eight-spoke racing caster, vivid cyan flash and flying grit.',
      colors: ['#38d9ff', '#1e2c4a', '#ff8c2e'],
      params: { casterSpin: 4.8, spokes: 8, leverSnap: 0.18, brakeGlow: 1.85, grit: 28, dustSpread: 1.5 },
      speed: 1.25, shake: 1.6,
    },
    cleanBay: {
      about: 'A tidy dealership workshop caster clicking softly into lock with a crisp silver rim glint and no floor dust.',
      colors: ['#8da4be', '#2f3d4f', '#38e8b5'],
      params: { dustPuff: 0, grit: 4, casterSpin: 1.2, brakeGlow: 0.9 },
      parts: { lockRing: { off: true } }, volume: 0.6, shake: 0,
    },
    heavyTrolley: {
      about: 'An oversized industrial warehouse caster rolling slowly under heavy load, kicking up a broad cloud of concrete dust.',
      colors: ['#f59f00', '#4d3b2b', '#ffe066'],
      params: { radius: 1.45, spokes: 4, casterSpin: 0.8, leverSnap: 0.42, dustPuff: 38, dustSpread: 1.65 },
      speed: 0.8, pitch: 0.75, shake: 1.5,
    },
    compactDrawer: {
      about: 'A small under-bench cabinet caster snapping shut with a quick three-spoke wheel and light puff of dust.',
      params: { radius: 0.68, spokes: 3, dustPuff: 8, grit: 6, dustSpread: 0.7 },
      volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
