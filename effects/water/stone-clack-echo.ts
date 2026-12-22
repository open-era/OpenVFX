import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { sonarFront } from '../../shapes/water-sonar-ping.ts';

type Param =
  | 'stoneSize'
  | 'clackGap'
  | 'echoReach'
  | 'echoCount'
  | 'echoSpacing'
  | 'echoWidth'
  | 'echoTime'
  | 'bubbles'
  | 'bubbleSize'
  | 'silt'
  | 'grit';

/** Total play length in seconds. */
const DURATION = 2.1;
/** Seconds before the striker stone first knocks the resting boulder. */
const FIRST_CLACK = 0.18;
/** Height of the clack contact above the floor, per unit of stone size. */
const CONTACT_H = 0.42;
/** Height of the striker's rebound after each knock. */
const HOP = 0.05;
/** Seconds the striker takes to bounce back out after a knock. */
const REBOUND = 0.2;

/** Water-worn boulder: a lumpy rounded profile, bottom to top, in local stone units. */
const ANVIL_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.32, 0], [0.47, 0.04], [0.52, 0.15], [0.47, 0.27],
  [0.5, 0.4], [0.45, 0.54], [0.5, 0.66], [0.36, 0.82], [0.22, 0.9], [0, 0.94],
];
/** Smaller striker stone: a flattened river pebble with a rounded shoulder. */
const STRIKER_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.27, 0], [0.38, 0.05], [0.41, 0.16], [0.36, 0.3],
  [0.38, 0.42], [0.3, 0.58], [0.16, 0.7], [0, 0.75],
];
const ANVIL_SOLID = { kind: 'lathe' as const, profile: ANVIL_PROFILE, segments: 16 };
const STRIKER_SOLID = { kind: 'lathe' as const, profile: STRIKER_PROFILE, segments: 14 };

/** Role sets laid in turn over the echo rings and the clack flash. */
const RING_COLORS = [
  { color: 'primary', color2: 'core', color3: 'accent' },
  { color: 'secondary', color2: 'primary', color3: 'accent' },
  { color: 'accent', color2: 'primary', color3: 'core' },
  { color: 'secondary', color2: 'accent', color3: 'primary' },
] as const;

/** One knock's decelerating shiver: a damped oscillation after each clack time. */
function knock(t: number, t1: number, t2: number): number {
  let s = 0;
  const d1 = t - t1;
  if (d1 > 0) s += Math.sin(d1 * 34) * Math.exp(-d1 * 11);
  const d2 = t - t2;
  if (d2 > 0) s += 0.72 * Math.sin(d2 * 34) * Math.exp(-d2 * 11);
  return s;
}

/** Small upward hop of the striker after a knock, zero before it and at both ends. */
function hop(t: number, tc: number): number {
  const d = t - tc;
  if (d <= 0 || d >= 0.24) return 0;
  return Math.sin(Math.PI * d / 0.24) ** 2;
}

function assemble(fx: Fx<Param>, calm: boolean): void {
  const { stoneSize, clackGap, echoReach, echoCount, echoSpacing, echoWidth, echoTime, bubbles, bubbleSize, silt, grit } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = stoneSize * k;
  const reach = echoReach * k;
  const soft = fx.look.edge > 0.2;
  const t1 = FIRST_CLACK;
  const t2 = t1 + clackGap;
  const rings = Math.max(1, Math.round(echoCount));
  // Seeded phase and slight spread so two plays never draw the same picture.
  const phase = fx.rand.range(0, TAU);
  // The striker runs along a diagonal line into the boulder, so the pair reads from the side and in depth.
  const dirA = 0.8 + fx.rand.range(0, 0.05);
  const dirX = Math.cos(dirA);
  const dirY = Math.sin(dirA);
  const swing = 0.24 * S;
  const anvilX = -0.34 * S;
  const anvilY = -0.42 * S;
  const hitX = anvilX + 0.89 * S * dirX;
  const hitY = anvilY + 0.89 * S * dirY;
  const contactX = anvilX + 0.5 * S * dirX;
  const contactY = anvilY + 0.5 * S * dirY;
  const back = swing + 0.03 * S;

  /** Striker distance back from the contact: rests, strikes at t1, rebounds, strikes again at t2, then settles. */
  function strikerBack(t: number): number {
    if (t <= 0) return swing;
    if (t < t1) return swing * (1 - ease.in(t / t1));
    if (t < t1 + REBOUND) return back * ease.outCubic((t - t1) / REBOUND);
    if (t < t2) {
      const a = t1 + REBOUND;
      const span = Math.max(0.03, t2 - a);
      return back * (1 - ease.in(Math.min(1, (t - a) / span)));
    }
    const settle = REBOUND * 1.15;
    if (t < t2 + settle) return swing * ease.outCubic((t - t2) / settle);
    const d = t - (t2 + settle);
    return swing + 0.012 * S * Math.sin(d * 26) * Math.exp(-d * 9);
  }

  // ---- 1. The resting boulder and its knocking partner: solid water-worn stones on the floor.
  const anvilTilt = (u: number): number => 0.13 + 0.028 * knock(u * DURATION, t1, t2);
  const stoneEnd = (u: number): number => 1 - ease.in(clamp01((u - 0.88) / 0.12));
  const stoneErode = keys([0, 0], [0.86, 0], [1, 1]);
  fx.mesh({
    name: 'stones', geometry: ANVIL_SOLID, dur: DURATION, pos: [anvilX, anvilY, 0],
    size: (u: number) => S * stoneEnd(u), count: 1, variation: 0, rot: 0.25, tilt: anvilTilt, spin: 0,
    speed: 0, lift: 0, gravity: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.62, emissive: 0.1,
    erode: stoneErode,
    fallback: 'none',
  });
  fx.mesh({
    name: 'stones', geometry: STRIKER_SOLID, dur: DURATION,
    pos: (u: number) => {
      const t = u * DURATION;
      const d = strikerBack(t);
      return [hitX + d * dirX, hitY + d * dirY, 0.006 * S + HOP * S * (hop(t, t1) + 0.7 * hop(t, t2))];
    },
    size: (u: number) => 1.02 * S * stoneEnd(u), count: 1, variation: 0, rot: -0.4, spin: 0,
    tilt: (u: number) => {
      const t = u * DURATION;
      const lean = clamp01(1 - strikerBack(t) / Math.max(0.001, swing));
      return -0.16 * lean + 0.075 * knock(t, t1, t2);
    },
    speed: 0, lift: 0, gravity: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.66, emissive: 0.12,
    erode: stoneErode,
    fallback: 'none',
  });

  // ---- 2. Echoing pressure wavefronts racing out across the floor from each knock.
  const ringQuad = reach / 0.79;
  const ringTravel = (u: number): number => 0.07 + 0.93 * ease.out(u);
  const decay = fall(0.55);
  const dim = fall(0.5);
  for (let c = 0; c < 2; c += 1) {
    const tc = c === 0 ? t1 : t2;
    const amp = c === 0 ? 1 : 0.9;
    for (let i = 0; i < rings; i += 1) {
      const delay = i * echoSpacing;
      const dur = Math.max(0.35, echoTime - delay);
      if (tc + delay + dur <= DURATION) {
        const strength = amp * (1 - 0.14 * i);
        const span = ringQuad * (c === 0 ? 1 : 0.92) * (1 - 0.12 * i);
        const cols = RING_COLORS[(i + c) % 4]!;
        fx.shape(sonarFront, {
          name: 'echoes', at: tc + delay, dur, space: 'ground',
          pos: [contactX, contactY, 0.006 + 0.0012 * (c * rings + i)],
          size: (u: number) => span * ringTravel(u),
          color: cols.color, color2: cols.color2, color3: cols.color3,
          glow: soft ? 0.76 * strength : 0.26 * strength,
          alpha: soft ? (u: number) => strength * dim(u) : 1,
          p: {
            phase: phase + 1.7 * i + 2.3 * c,
            drift: calm ? 0.22 : 2.2,
            ripple: calm ? 0.012 : 0.024,
            width: (u: number) => echoWidth * 1.55 * (1.5 - u) * (0.35 + 0.65 * decay(u)),
            decay,
          },
        });
      }
    }
  }

  // ---- 3. Bright contact flash and its light where the two stones meet.
  for (let c = 0; c < 2; c += 1) {
    const tc = c === 0 ? t1 : t2;
    const amp = c === 0 ? 1 : 0.86;
    fx.shape(burst, {
      name: 'flash', at: tc, dur: 0.18,
      pos: [contactX, CONTACT_H * S * 0.95, 0.06 * S],
      size: (u: number) => (c === 0 ? 0.64 : 0.5) * amp * S * (1 - 0.3 * ease.out(u)),
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: fall(0.12, ease.out), glow: soft ? 0.9 : 0.24,
      p: { radius: 0.86, spikes: 7, sharp: 1.4, inner: 0.18, jitter: 0.45 },
    });
    fx.light({
      name: 'flash', at: tc, dur: 0.32,
      pos: [contactX, CONTACT_H * S * 0.9, 0.04 * S],
      color: c === 0 ? 'core' : 'accent',
      intensity: (u: number) => amp * (1 - u) * (1 - u) * 1.8,
      radius: 2.4 * S,
    });
  }

  // ---- 4. Bubbles shaken loose at each knock, rising and spreading in space.
  const bubbleTotal = Math.max(4, Math.round(bubbles * fx.intensity));
  const bub = bubbleSize * k;
  for (let c = 0; c < 2; c += 1) {
    const tc = c === 0 ? t1 : t2;
    const n = Math.max(2, Math.round(bubbleTotal * (c === 0 ? 0.58 : 0.42)));
    fx.field({
      name: 'bubbles', sprite: 'mote', at: tc, count: n, emit: 0.06,
      life: [0.6, 0.95],
      from: { shape: 'box', at: [contactX, CONTACT_H * S * 0.8], w: 0.32 * S, h: 0.3 * S },
      from3d: { shape: 'box', at: [contactX, CONTACT_H * S * 0.78, 0.03 * S], w: 0.32 * S, h: 0.3 * S, d: 0.26 * S },
      dir: Math.PI / 2, spread: 2.4, tilt: 0.75,
      speed: [0.3 * S, 0.95 * S], gravity: calm ? -0.35 : -0.8, gravityZ: calm ? 0.06 : 0.2,
      drag: 0.7, dragZ: 0.8,
      flow: { strength: calm ? 0.04 : 0.12, scale: 0.5 * S, scroll: 1.1, z: 0.06 },
      size: [0.55 * bub, bub],
      sizeOver: keys([0, 0.22], [0.12, 1], [0.72, 0.95], [1, 0.2]),
      alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // ---- 5. Silt billowing up off the seabed around the knocking stones.
  const siltCount = Math.max(3, Math.round(silt * fx.intensity * (calm ? 0.6 : 1)));
  const siltEmit = Math.min(0.62, Math.max(0.05, clackGap * 0.9));
  fx.field({
    name: 'silt', sprite: 'puff', at: t1, count: siltCount, emit: siltEmit,
    life: [0.55, 0.95],
    from: { shape: 'box', at: [contactX, 0.1 * S], w: 0.42 * S, h: 0.3 * S },
    from3d: { shape: 'box', at: [contactX, 0.12 * S, 0.03 * S], w: 0.42 * S, h: 0.3 * S, d: 0.16 * S },
    dir: Math.PI / 2, spread: 2.8, tilt: 0.6,
    speed: [0.2 * S, 0.65 * S], gravity: calm ? -0.06 : -0.18, gravityZ: calm ? 0.02 : 0.06,
    drag: 1.8, dragZ: 1.7,
    flow: { strength: calm ? 0.03 : 0.1, scale: 0.45 * S, scroll: 0.7, z: 0.05 },
    size: [0.16 * S, 0.34 * S],
    sizeOver: keys([0, 0.4], [0.25, 1], [0.7, 1.45], [1, 1.8]),
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.7], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.5,
  });

  // ---- 6. Grit chips knocked off the stones, tumbling through the water and settling.
  const gritCount = Math.max(1, Math.round(grit * fx.intensity * (calm ? 0.5 : 1)));
  fx.mesh({
    name: 'grit', geometry: 'chunks', at: t1, dur: 0.82, count: gritCount,
    pos: [contactX, contactY, (CONTACT_H - 0.03) * S],
    size: (u: number) => 0.062 * S * (1 - 0.88 * clamp01((u - 0.72) / 0.28) ** 2),
    variation: 0.55, radius: 0.04 * S, speed: 1.35 * S, lift: 1.7 * S, gravity: 4.6 * S, drag: 0.4, spin: 9,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.1,
    alpha: keys([0, 1], [0.74, 1], [1, 0]),
    fallback: 'none',
  });

  // ---- 7. Sound and feel: two stone knocks, fading sonic repeats, a soft bubble release.
  fx.sound('click', { at: t1, pitch: 0.72, volume: calm ? 0.38 : 0.62 });
  fx.sound('click', { at: t2, pitch: 0.8, volume: calm ? 0.28 : 0.46 });
  fx.sound('bubble', { at: t1 + 0.02, pitch: 1.12, volume: calm ? 0.14 : 0.26 });
  fx.sound('bubble', { at: t2 + 0.02, pitch: 1.24, volume: calm ? 0.1 : 0.2 });
  for (let i = 1; i < rings; i += 1) {
    fx.sound('tick', { at: t1 + i * echoSpacing, pitch: 0.62 - 0.04 * i, volume: 0.2 / (i + 0.5) });
    fx.sound('tick', { at: t2 + i * echoSpacing, pitch: 0.58 - 0.04 * i, volume: 0.16 / (i + 0.5) });
  }
  fx.feel({ at: t1, shake: calm ? 0.04 : 0.12, zoom: 0.015 });
  fx.feel({ at: t2, shake: calm ? 0.03 : 0.08 });
  fx.signal('clack', t1);
}

export default defineEffect({
  id: 'water.stone-clack-echo',
  title: 'Underwater stones clacking echo',
  category: 'water',
  use: 'Play at a pair of submerged stones when they knock together underwater, sending echoing pressure rings, bubbles, silt and grit out through the water.',
  find: {
    en: [
      'underwater stones clacking echo',
      'submerged stones knocking with echoing rings',
      'two rocks clack underwater and echo',
      'stone click underwater sonic echo',
      'river stones clacking ripple echo',
      'underwater rock knock echo pulse',
    ],
    zh: [
      '水下石头碰撞回声',
      '水下石块敲击回声',
      '石头咔哒声水下回响',
      '水下卵石碰撞产生回声波纹',
      '水下石子叩击回音',
      '水下岩石头撞击回声',
    ],
  },
  events: ['water.splash', 'spell.cast'],
  kind: 'rings',
  objects: ['stones'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.4,
  params: {
    stoneSize: { default: 1, min: 0.75, max: 1.3, about: 'Scale of the two knocking stones, their contact height and the grit and rings around them.' },
    clackGap: { default: 0.52, min: 0.32, max: 0.68, about: 'Seconds between the first knock and the second knock of the striker stone.' },
    echoReach: { default: 1.9, min: 1.3, max: 2.6, about: 'Outer reach of the echo wavefronts across the floor, in units.' },
    echoCount: { default: 3, min: 2, max: 4, about: 'Number of fading echo wavefronts trailing each knock. Rounded to a whole number.' },
    echoSpacing: { default: 0.13, min: 0.08, max: 0.18, about: 'Seconds between one echo wavefront and the next.' },
    echoWidth: { default: 0.07, min: 0.045, max: 0.12, about: 'Thickness of each echo wavefront crest.' },
    echoTime: { default: 1.05, min: 0.75, max: 1.2, about: 'Seconds each knock keeps echoing as its wavefronts travel out.' },
    bubbles: { default: 36, min: 12, max: 56, about: 'Number of bubbles shaken loose by the two knocks.' },
    bubbleSize: { default: 0.2, min: 0.1, max: 0.3, about: 'Radius of the largest air bubble.' },
    silt: { default: 20, min: 5, max: 28, about: 'Number of silt puffs billowing off the seabed around the stones.' },
    grit: { default: 5, min: 2, max: 8, about: 'Number of stone chips knocked loose and tumbling through the water.' },
  },
  variants: {
    deepClack: {
      about: 'A deep, slow knock that sends broad continuous rings rolling far across the seabed with fewer, larger bubbles.',
      colors: ['#2fe6ff', '#0a4d8f', '#9ff7ff', '#eaffff'],
      speed: 0.85,
      params: {
        echoReach: 2.4, echoCount: 4, echoSpacing: 0.17, echoTime: 1.1, echoWidth: 0.095,
        clackGap: 0.62, bubbles: 22, bubbleSize: 0.24, silt: 16, stoneSize: 1.12, grit: 4,
      },
    },
    doubleTap: {
      about: 'A brisk double knock with a tight short echo train and a lively cloud of small bubbles and chips.',
      colors: ['#ffd36b', '#8a4a12', '#fff0b0', '#fffbe6'],
      speed: 1.15,
      params: {
        clackGap: 0.33, echoReach: 1.55, echoCount: 2, echoSpacing: 0.09, echoTime: 0.78,
        echoWidth: 0.045, bubbles: 46, bubbleSize: 0.14, silt: 20, stoneSize: 0.9, grit: 8,
      },
    },
    murk: {
      about: 'Muddy, muffled water where thick slow echoes and heavy silt swallow the flash and no chips show.',
      colors: ['#9cffb8', '#1d5a45', '#d8ffe6', '#f2fff8'],
      speed: 0.9,
      parts: { flash: { brightness: 0.65 }, grit: { off: true } },
      params: {
        echoReach: 2.1, echoCount: 3, echoSpacing: 0.16, echoTime: 1.15, echoWidth: 0.12,
        clackGap: 0.58, bubbles: 18, bubbleSize: 0.18, silt: 28, stoneSize: 1.15,
      },
    },
    clatter: {
      about: 'A noisy rapid clatter of four tight echoes with a dense spray of grit and bubbles bursting upward.',
      colors: ['#ffe0f0', '#6b1f45', '#ffb3d9', '#ffffff'],
      speed: 1.05,
      params: {
        clackGap: 0.4, echoReach: 2.0, echoCount: 4, echoSpacing: 0.08, echoTime: 0.8,
        echoWidth: 0.05, bubbles: 40, bubbleSize: 0.16, silt: 18, stoneSize: 1.05, grit: 8,
      },
    },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
