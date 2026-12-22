import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { driftingRune, hideSigil, leatherHide } from '../../shapes/leather-rune-drift.ts';

type Controls = 'count' | 'size' | 'rise' | 'spread' | 'life' | 'stagger' | 'hide' | 'motes';

const DURATION = 2.7;
const SYMBOLS = 8;

/** Shared builder for the full and reduced-motion plays. `calm` slows the drift and keeps the runes closer to the hide. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count, size, rise, spread, life, stagger, hide, motes } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = Math.max(1, Math.round(count));
  const halfW = hide * k;
  const halfD = halfW * 0.68;
  const spanX = halfW * 0.62;
  const depth = halfD * 0.55;
  const travel = rise * (calm ? 0.6 : 1);
  const driftReach = spread * (calm ? 0.4 : 1);

  // The leather hide lies on the floor: pebbled grain, tooled groove and saddle stitching.
  const hideSize = keys([0, 0.8], [0.08, 1], [0.86, 1], [0.99, 0.85], [1, 0]);
  fx.shape(leatherHide, {
    name: 'leather', space: 'ground', dur: DURATION,
    size: [(u) => halfW * hideSize(u), (u) => halfD * hideSize(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.055, 1], [0.84, 1], [0.985, 0], [1, 0]),
    glow: 0,
    p: { grain: 13, stitch: 6.5, wear: 0.55 },
  });

  // The seal on the hide lights up first, slowly turns, then dims as the runes leave.
  const sealQuad = halfD * 0.82;
  const sealEnv = keys([0, 0], [0.07, 0.86], [0.18, 1], [0.78, 1], [0.96, 0.3], [1, 0]);
  fx.shape(hideSigil, {
    name: 'seals', space: 'ground', pos: [0, 0, 0.008], dur: 1.35,
    size: [(u) => sealQuad * sealEnv(u), (u) => sealQuad * sealEnv(u)],
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: soft ? keys([0, 0], [0.09, 1], [0.5, 1], [0.9, 0], [1, 0]) : keys([0, 1], [0.86, 1], [0.98, 0], [1, 0]),
    glow: soft ? 0.9 : 0.35,
    p: {
      ring: 0.7, ticks: 8, turn: (u) => 0.12 * ease.out(clamp01(u)),
      pool: (u) => (calm ? 0.7 : 1) * (0.55 + 0.45 * ease.out(clamp01(u / 0.3))),
    },
  });

  // Glowing runes lift off the hide one after another in a seeded order, rise and drift apart in space, then dissolve.
  const tones: readonly Role[] = ['primary', 'accent', 'secondary'];
  const rims: readonly Role[] = ['secondary', 'secondary', 'primary'];
  const liftKeys = Array.from({ length: n }, () => fx.rand.next());
  const liftRank = Array.from({ length: n }, (_, j) => j).sort((a, b) => liftKeys[a]! - liftKeys[b]!);
  const rankOf = (j: number) => liftRank.indexOf(j);
  const glyphBase = fx.rand.int(SYMBOLS);
  const lift = (u: number) => 1 - Math.pow(1 - clamp01(u), 1.75);
  const sizeCurve = keys([0, 0], [0.08, 0.72], [0.16, 1], [0.66, 1.05], [0.90, 0.88], [0.98, 0.3], [1, 0]);
  const alphaSoft = keys([0, 0], [0.09, 1], [0.66, 1], [0.96, 0], [1, 0]);
  const alphaFlat = keys([0, 1], [0.86, 1], [0.99, 0], [1, 0]);
  for (let i = 0; i < n; i++) {
    const lane = n > 1 ? i / (n - 1) : 0.5;
    const x0 = (lane * 2 - 1) * spanX + fx.rand.range(-0.05, 0.05) * halfW;
    const z0 = fx.rand.range(-depth, depth);
    const side = Math.abs(x0) < 0.04 ? (fx.rand.next() < 0.5 ? -1 : 1) : Math.sign(x0) || 1;
    const lateral = side * driftReach * Math.min(1, 0.45 + 0.55 * Math.abs(x0) / spanX) * fx.rand.range(0.85, 1);
    const zDrift = fx.rand.range(-1, 1) * driftReach * (0.45 + 0.55 * Math.abs(x0) / spanX) * 0.85;
    const swayAmp = (calm ? 0.02 : 0.055) * fx.rand.range(0.6, 1);
    const swayPhase = fx.rand.next();
    const swayRate = fx.rand.range(0.6, 1.0);
    const rot0 = fx.rand.range(-0.26, 0.26);
    const turn = (calm ? 0.35 : 1) * fx.rand.range(-0.5, 0.5);
    const at = 0.06 + stagger * (n > 1 ? rankOf(i) / (n - 1) : 0.5) + fx.rand.range(0, 0.04);
    const dur = Math.min(life * fx.rand.range(0.92, 1.05), DURATION - at - 0.06);
    const glyph = (glyphBase + i) % SYMBOLS;
    const tone = tones[i % 3]!;
    const rim = rims[i % 3]!;
    const drift = (u: number) => ease.outCubic(clamp01(u));
    const sway = (u: number) => swayAmp * Math.sin(TAU * (swayPhase + swayRate * u)) * clamp01(u / 0.22);
    fx.shape(driftingRune, {
      name: 'glyphs', at, dur,
      pos: (u): [number, number, number] => [
        x0 + lateral * drift(u) + sway(u),
        0.08 + travel * lift(u),
        z0 + zDrift * drift(u),
      ],
      facing: 'upright',
      rot: (u) => rot0 + turn * ease.smooth(clamp01(u)),
      size: (u) => size * k * sizeCurve(u),
      color: tone, color2: 'core', color3: rim,
      alpha: soft ? alphaSoft : alphaFlat,
      glow: soft ? 0.95 : 0.35,
      p: { glyph, weight: flat ? 0.18 : 0.15 },
    });
  }

  // Fine glowing motes rise off the hide around the runes, buoyant and swirling gently.
  // `from` lays them across the hide in 2D projection; `flight.from3d` lifts them out of the hide footprint in 3D.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.10, emit: 1.45,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.55, 1.0],
    from: { shape: 'box', at: [0, 0.075], w: halfW * 1.55, h: halfD * 1.35 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.4, 0], r: 0.46 * Math.min(1, halfW / 1.02) }, dragZ: 0.85, flowZ: calm ? 0.05 : 0.12 },
    speed: [0.15, 0.65],
    drag: 0.85,
    gravity: -(calm ? 0.7 : 1.25),
    wobble: { amp: calm ? 0.03 : 0.07, freq: 0.7 },
    size: [0.055 * k, 0.11 * k],
    sizeOver: keys([0, 0.3], [0.15, 1], [0.66, 0.85], [1, 0]),
    alphaOver: keys([0, 0.1], [0.12, 1], [0.62, 0.72], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.5,
  });

  fx.sound('shimmer', { at: 0.05, pitch: 0.88, volume: 0.32 });
  fx.sound('sparkle', { at: 0.14, pitch: 1.04, volume: 0.38 });
}

export default defineEffect({
  id: 'arcane.leather-rune-drift',
  title: 'Glowing runes off leather',
  category: 'arcane',
  use: 'Place on an enchanted leather item lying on the floor as its glowing runes wake and drift up off the hide.',
  find: {
    en: ['glowing symbols drifting off leather', 'runes rising off hide', 'enchanted leather', 'floating sigils', 'leather magic glow'],
    zh: ['皮革发光符文飘起', '皮甲符文升起', '皮革魔法符号', '发光符号飘离皮革'],
  },
  events: ['pickup.item', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.66],
  extent: 1.44,
  extentMax: 1.78,
  kind: 'glyph',
  objects: ['leather'],
  params: {
    count: { default: 6, min: 4, max: 9, about: 'Number of glowing runes that lift off the hide.' },
    size: { default: 0.35, min: 0.24, max: 0.44, about: 'Half-size of each glowing rune.' },
    rise: { default: 1.55, min: 1.0, max: 1.9, about: 'Height the runes drift above the hide.' },
    spread: { default: 0.32, min: 0.12, max: 0.45, about: 'Sideways drift of each rune as it lifts.' },
    life: { default: 1.42, min: 1.05, max: 1.65, about: 'Seconds each rune takes to rise and fade.' },
    stagger: { default: 0.65, min: 0.3, max: 0.95, about: 'Seconds between the first and last rune lifting off.' },
    hide: { default: 1.02, min: 0.78, max: 1.22, about: 'Half-width of the leather hide.' },
    motes: { default: 44, min: 16, max: 72, about: 'Number of glowing motes drifting off the hide.' },
  },
  variants: {
    emberHide: {
      about: 'A chestnut hide sheds a few slow amber runes while embers linger.',
      colors: ['#b85a2a', '#4a1e10', '#ffd27a'],
      params: { count: 5, size: 0.37, rise: 1.45, spread: 0.26, life: 1.62, stagger: 0.82, motes: 30 },
      speed: 0.85,
    },
    swiftSigils: {
      about: 'Many small blue runes lift quickly in a tight rhythmic stream.',
      colors: ['#2f7fd8', '#132a56', '#9ff2ff'],
      params: { count: 9, size: 0.25, rise: 1.85, spread: 0.2, life: 1.1, stagger: 0.32, motes: 64 },
      speed: 1.25,
    },
    wideFan: {
      about: 'Large golden runes fan far and wide off a broad hide.',
      colors: ['#c9a15a', '#5c3a18', '#fff0b0'],
      params: { count: 7, size: 0.43, rise: 1.88, spread: 0.44, life: 1.6, stagger: 0.6, hide: 1.18, motes: 60 },
    },
    quietLeather: {
      about: 'Only four large runes drift slowly off the still hide with no seal glow or motes.',
      parts: { seals: { off: true }, motes: { off: true } },
      params: { count: 4, size: 0.41, rise: 1.35, spread: 0.2, life: 1.55, stagger: 0.8 },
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
