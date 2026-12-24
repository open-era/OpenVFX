import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { uphillBloom, uphillMoss } from '../../shapes/uphill-bloom.ts';

type Params = 'flowers' | 'bloom' | 'petals' | 'climb' | 'reach' | 'waveTime' | 'crestWidth' | 'spores' | 'sway';

/** Seconds for the whole wave to climb, bloom and settle. A whole number of drawings in both stepped themes. */
const DURATION = 2.0;
/** Seconds one blossom takes to grow its stem and open its petals. */
const OPEN_SEC = 0.36;
/** The open petal reach inside the blossom box, in uv units. */
const PETAL_REACH = 0.62;
/** All blossoms shrink away over the last fifth of the second before the effect ends. */
const GONE = keys([0, 0], [0.86, 0], [0.96, 1], [1, 1]);
/** Quad scale that retires every shape layer to nothing before its last frame. */
const END_SCALE = keys([0, 1], [0.93, 1], [0.985, 0], [1, 0]);

/** Shared builder for the full and reduced-motion plays; `calm` stills the sway and softens the drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { flowers, bloom, petals, climb, reach, waveTime, crestWidth, spores, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const count = Math.max(3, Math.min(7, Math.round(flowers)));
  const B = bloom * k;
  const swayAmt = calm ? sway * 0.25 : sway;
  // The crest climbs fastest at the foot and eases as it nears the top.
  const frontAt = (t: number): number => ease.out(clamp01(t / Math.max(0.05, waveTime)));
  // Time the eased crest reaches rank r along the slope (0 foot .. 1 top).
  const arrivalAt = (r: number): number => waveTime * (1 - Math.sqrt(1 - r));
  const seedMoss = fx.rand.next();
  const seedCrest = fx.rand.next();

  // ---- Blossoms: each rooted at its own point up the slope, fanned across depth, opening as the crest passes.
  for (let i = 0; i < count; i += 1) {
    const rank = count > 1 ? i / (count - 1) : 0;
    const baseX = 0.10 + reach * rank;
    const baseY = 0.02 + climb * rank;
    const size = B * (0.88 + 0.24 * fx.rand.next());
    const half = size / PETAL_REACH;
    const depth = (i % 2 === 0 ? -1 : 1) * (0.34 + 0.14 * fx.rand.next());
    const lean = fx.rand.range(-0.13, 0.13);
    const seed = fx.rand.next();
    const arrival = arrivalAt(rank);
    const open = (u: number): number => ease.outCubic(clamp01((u * DURATION - arrival) / OPEN_SEC));
    const pulse = (u: number): number => 0.5 + 0.5 * Math.cos((u * DURATION - arrival) * 7.5 + seed * TAU);
    fx.shape(uphillBloom, {
      name: 'blooms',
      dur: DURATION,
      pos: [baseX, baseY + 0.90 * half, depth],
      size: (u: number) => half * END_SCALE(u),
      rot: lean,
      facing: 'upright',
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: 1,
      glow: soft ? 0.55 : 0.12,
      p: {
        petals,
        open,
        gone: GONE,
        sway: swayAmt,
        seed,
        pulse,
      },
    });
  }

  // ---- Moss bed on the floor at the foot of the slope; it lights and its buds wake as the wave sweeps across.
  fx.shape(uphillMoss, {
    name: 'moss',
    space: 'ground',
    dur: DURATION,
    pos: [0.68, 0],
    size: [(u: number) => (0.82 + 0.10 * reach) * END_SCALE(u), (u: number) => (0.48 + 0.08 * climb) * END_SCALE(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.5 : 0.1,
    p: {
      front: (u: number) => frontAt(u * DURATION),
      gone: GONE,
      seed: seedMoss,
      lumps: 1.0 + 0.25 * swayAmt,
    },
  });

  // ---- The glowing crest itself: a ribbon that races up the slope through the blossoms, weaving in depth.
  const head = (u: number): number => frontAt(u * DURATION);
  fx.ribbon({
    name: 'crest',
    dur: DURATION,
    head,
    tail: (u: number) => clamp01(head(u) - 0.32),
    width: (u: number) => crestWidth * k * keys([0, 0], [0.04, 1], [0.44, 1], [0.58, 0], [1, 0])(u),
    alpha: keys([0, 1], [0.57, 1], [0.60, 0], [1, 0]),
    taper: (s: number) => 0.55 + 0.45 * Math.sin(Math.PI * clamp01(s)),
    path: (s: number) => {
      const ss = s * s * (3 - 2 * s);
      return [
        0.06 + reach * s,
        0.10 + climb * s + 0.48 * ss + 0.18 * swayAmt * Math.sin(TAU * 1.5 * s + seedCrest * TAU),
        (0.16 + 0.32 * swayAmt) * Math.sin(TAU * s + seedCrest * TAU),
      ];
    },
    color: ['accent', 'primary', 'core'],
    glow: soft ? 1.0 : 0.2,
    segments: 40,
  });

  // ---- Luminous spores lifting out of the blooming bank in three dimensions, buoyant on real negative gravity.
  if (spores > 0) {
    const emit = Math.min(0.62 * DURATION, waveTime + 0.18);
    const lifeMax = Math.min(0.75, DURATION - emit - 0.10);
    const lifeMin = lifeMax * 0.55;
    const midX = 0.10 + reach * 0.5;
    const midY = 0.72 + climb * 0.5;
    fx.field({
      name: 'spores',
      dur: DURATION,
      sprite: 'mote',
      count: Math.max(1, Math.round(spores * k)),
      emit,
      life: [lifeMin, lifeMax],
      from: { shape: 'box', at: [midX, midY], w: reach * 0.8, h: climb * 0.7 },
      from3d: { shape: 'box', at: [midX, midY, 0], w: reach * 0.85, h: climb * 0.75 + 0.1, d: 0.9 },
      dir: Math.PI / 2,
      spread: 1.25,
      tilt: 0.55,
      speed: [0.14, 0.52],
      gravity: -0.22,
      gravityZ: -0.06,
      drag: 0.9,
      dragZ: 0.9,
      size: [0.028, 0.060],
      sizeOver: keys([0, 0.25], [0.18, 1], [0.72, 0.85], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.10], [0.16, 1], [0.70, 0.80], [1, 0]),
      flow: { strength: calm ? 0.04 : 0.10, scale: 0.5, scroll: 0.6, z: 0.1 },
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.9,
    });
  }

  fx.sound('rise', { volume: 0.22, pitch: 0.9 });
  fx.sound('sparkle', { at: Math.min(1.1, waveTime * 0.85), volume: 0.2, pitch: 1.08 });
}

export default defineEffect({
  id: 'nature.uphill-bloom',
  title: 'Glowing flowers bloom uphill',
  category: 'nature',
  use: 'Play on a hillside or slope when a glowing wave of flowers should climb uphill and bloom in sequence; place the origin at the foot of the slope.',
  find: {
    en: [
      'glowing flowers bloom uphill',
      'uphill blossom wave',
      'flowers blooming up a slope',
      'glowing bloom wave uphill',
      'flowers open uphill',
      'magic flowers climb hill',
      'glowing flowers on slope',
    ],
    zh: ['发光的鲜花向上盛开', '花朵沿坡向上绽放', '上坡绽放的发光花', '发光的鲜花爬坡开放'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.6,
  center: [1.32, 1.0],
  elemental: true,
  kind: 'growth',
  objects: [],
  params: {
    flowers: {
      default: 5, min: 3, max: 7,
      about: 'Blossoms in the uphill row, rounded to a whole number.',
    },
    bloom: {
      default: 0.44, min: 0.32, max: 0.58,
      about: 'Radius of one open blossom, in units.',
    },
    petals: {
      default: 6, min: 5, max: 8,
      about: 'Petals open around each glowing heart, rounded to a whole number.',
    },
    climb: {
      default: 1.05, min: 0.70, max: 1.50,
      about: 'How high the slope climbs from the foot to the top blossom, in units.',
    },
    reach: {
      default: 2.30, min: 1.60, max: 3.00,
      about: 'How far the slope runs uphill from its foot, in units.',
    },
    waveTime: {
      default: 0.95, min: 0.55, max: 1.10,
      about: 'Seconds the glowing crest takes to climb from the foot to the top.',
    },
    crestWidth: {
      default: 0.09, min: 0.05, max: 0.18,
      about: 'Width of the glowing crest ribbon, in units.',
    },
    spores: {
      default: 18, min: 0, max: 36,
      about: 'Glowing spores lifted from the blooming bank; 0 for none.',
    },
    sway: {
      default: 0.50, min: 0, max: 1,
      about: 'Curl of the crest ribbon and lean of the blossoms; 0 keeps them straight.',
    },
  },
  variants: {
    moonlit: {
      about: 'Pale moonlit blossoms open slowly up the slope with a wide crest and a cloud of drifting spores.',
      colors: ['#6fc7ff', '#4b4fa6', '#f0a8ff'],
      glow: 1.3,
      params: { bloom: 0.52, petals: 7, waveTime: 1.05, spores: 32, sway: 0.8, crestWidth: 0.15 },
    },
    dawnRush: {
      about: 'Small warm flowers burst open in a quick thin wave that races up the slope with only a few spores.',
      colors: ['#ffb347', '#c0437a', '#fff0a8'],
      params: { bloom: 0.34, petals: 5, waveTime: 0.55, climb: 1.25, reach: 2.5, crestWidth: 0.16, spores: 8, sway: 0.15 },
    },
    lightTrail: {
      about: 'Only the glowing crest, the lit moss at the foot and drifting spores climb the slope, for laying over flowers a game already drew.',
      parts: { blooms: { off: true } },
      params: { waveTime: 0.95, crestWidth: 0.17, spores: 28 },
    },
    blossomBed: {
      about: 'A dense row of large eight-petalled blossoms sways above a slim crest with only a few spores.',
      colors: ['#ff6fae', '#7a1f8a', '#ffd76a'],
      params: { flowers: 7, bloom: 0.50, petals: 8, reach: 1.9, climb: 1.3, spores: 6, crestWidth: 0.08, sway: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
