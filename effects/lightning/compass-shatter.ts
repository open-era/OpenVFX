import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring, screenTint } from '../../shapes/basic.ts';
import { bolt } from '../../shapes/bolt.ts';
import { compassBlast } from '../../shapes/compass-blast.ts';

type Param = 'size' | 'shards' | 'shardSize' | 'blast' | 'spin' | 'gravity' | 'boltHeight' | 'sparks';

const DURATION = 1.0;
/** Seconds until the bolt reaches the compass. */
const HIT = 0.08;
/** Seconds until the compass dial bursts into flying shards. */
const BURST = 0.15;
/** Seconds the bolt layer itself lasts; its curves below are written in seconds and divided by this. */
const BOLT_LEN = 0.62;
const BOLT_AT = 0.02;
/** Seconds the compass shape lasts: intact, then cracking, then its wedges sliding apart. */
const COMPASS_DUR = 0.38;

/** Shared builder for the normal and reduced-motion versions so both tell the same story. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, shards, shardSize, blast, spin, gravity, boltHeight, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const R = size * k;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  // ---- 1. Compass prop: sits whole, takes the strike and cracks, then splits into sliding wedges.
  // It is the object the effect happens to; with objects off the lightning and the shards still carry the moment.
  const quad = R / 0.56;
  const needleStart = fx.rand.range(-0.5, 0.5);
  const needleTurn = fx.rand.sign() * fx.rand.range(0.35, 0.75);
  const crackAt = HIT / COMPASS_DUR;
  const breakAt = BURST / COMPASS_DUR;
  const breakEnd = (BURST + 0.15) / COMPASS_DUR;
  const turnOver = Math.max(0.05, breakAt - crackAt + 0.06);
  fx.shape(compassBlast, {
    name: 'compass',
    dur: COMPASS_DUR,
    size: (u: number) => quad * keys([0, 1], [0.86, 1], [1, 0])(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: keys([0, 1], [breakAt, 1], [0.86, 0.78], [1, 0]),
    p: {
      crack: keys([0, 0], [crackAt, 0], [breakAt, 1], [1, 1]),
      lit: keys([0, 0.06], [crackAt, 0.12], [breakUp(crackAt, breakAt), 0.86], [breakEnd, 0.7], [1, 0.1]),
      spin: (u: number) => needleStart + needleTurn * ease.outCubic(clamp01((u - crackAt) / turnOver)),
      break: keys([0, 0], [breakAt, 0], [breakEnd, 1], [1, 1]),
    },
  });

  // ---- 2. Lightning bolt striking down from above, landing on the compass at HIT.
  const H = boltHeight * k;
  const s = (sec: number) => sec / BOLT_LEN;
  const hitB = HIT - BOLT_AT;
  const jag = 0.3 + 0.14 * fx.look.jitter;
  const lean = fx.rand.range(-0.25, 0.25) * (H / 3);
  const hw = 0.85 + 1.25 * jag + Math.abs(lean) + 0.12 * Math.max(0, H - 3);
  const hh = H / 2 + 0.75;
  const mid = H / 2 - 0.35;
  const width = 0.115 * chunk * k;
  const alpha = calm
    ? keys([0, 0], [s(0.05), 1], [s(0.2), 0.9], [1, 0])
    : keys([0, 0.7], [s(0.045), 0.7], [s(0.06), 1], [s(0.3), 1], [1, 0]);
  const halo = calm
    ? keys([0, 0], [s(0.05), 0.8], [s(0.3), 0.5], [1, 0])
    : keys([0, 0.25], [s(0.05), 0.25], [s(0.06), 1], [s(0.13), 0.9], [s(0.19), 0.2], [s(0.23), 0.8], [s(0.36), 0.3], [1, 0]);
  const thick = calm
    ? width
    : keys([0, width * 0.5], [s(0.045), width * 0.5], [s(0.06), width], [s(0.15), width], [s(0.19), width * 0.6],
      [s(0.23), width * 1.05], [s(0.32), width], [1, width * 0.6]);
  fx.shape(bolt, {
    name: 'bolt',
    at: BOLT_AT,
    dur: BOLT_LEN,
    pos: [0, mid],
    size: [hw, hh],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    alpha,
    glow: 0.9,
    p: {
      hw, hh, mid, len: H, jag, lean,
      width: thick,
      crackle: calm ? 0 : 22,
      settle: 0.3,
      reach: calm ? 1 : (u: number) => Math.min(1, (u / s(hitB)) ** 1.2),
      halo: 1,
      glow: halo,
      forks: calm ? 1 : 2,
      grow: calm ? 1 : keys([0, 0], [s(hitB), 1]),
      fade: keys([0, 1], [s(0.3), 1], [s(0.46), 0]),
      cool: keys([0, 0], [s(0.28), 0], [s(0.55), 1]),
    },
  });

  // One brief whole-screen flash as the stroke lands; the limiter caps it and reduced motion drops it.
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, {
      name: 'flash',
      at: HIT,
      dur: 0.09,
      flash: true,
      color: 'core',
      alpha: keys([0, 0.34], [0.3, 0.18], [1, 0]),
    });
  }

  // ---- 3. Impact flash at the compass: a star and (in soft styles) a glow, plus the local light.
  const flashK = (calm ? 0.75 : 1) * k;
  fx.shape(burst, {
    name: 'flash',
    at: HIT,
    dur: 0.16,
    pos: [0, 0],
    size: ramp(0.55 * flashK, 1.15 * flashK, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'accent',
    color2: fx.recoloured('flash') ? 'accent' : 'core',
    alpha: fall(0.4),
    glow: 0.9,
    p: { spikes: 9, sharp: 2.7, inner: ramp(0.32, 0.12), jitter: 0.6 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: HIT,
      dur: 0.26,
      pos: [0, 0.1],
      size: 1.3 * flashK,
      color: 'core',
      color2: 'accent',
      alpha: keys([0, 0], [0.12, 0.88], [1, 0]),
      glow: 1,
      p: { radius: 1, power: 2.2 },
    });
  }
  fx.light({
    name: 'flash',
    at: HIT,
    dur: 0.5,
    color: 'primary',
    intensity: (u: number) => 2.6 * (1 - u) ** 2,
    radius: 8 * k,
    pos: [0, 0.2],
  });

  // ---- 4. Shock ring bursting outward around the compass.
  fx.shape(ring, {
    name: 'ring',
    at: HIT + 0.01,
    dur: 0.42,
    size: 1.85 * R,
    color: 'accent',
    color2: 'core',
    alpha: fall(0.16, ease.out),
    glow: 0.8,
    p: { radius: ramp(0.16, 0.94, ease.outCubic), width: ramp(0.16, 0.02, ease.out) },
  });

  // ---- 5. The compass blasting into tumbling shards that fly outward in every direction and fall.
  const speed = blast * (calm ? 0.55 : 1);
  const sizi = 0.8 + 0.2 * size;
  // Soft themes blur mark edges, so shards are drawn bolder there; flat themes get the theme's own enlargement.
  const piece = soft ? 1.55 : 1;
  fx.sprites({
    name: 'shards',
    sprite: 'shard',
    at: BURST,
    emit: 0.035,
    count: Math.max(6, Math.round(shards * n)),
    from: { shape: 'disc', r: R * 0.72 },
    life: calm ? [0.44, 0.72] : [0.44, 0.68],
    speed: [speed * 0.42, speed],
    drag: 1.9,
    gravity,
    size: [0.075 * shardSize * sizi * piece, 0.155 * shardSize * sizi * piece],
    aspect: [1.45, 2.7],
    rot: [0, TAU],
    spin: [-spin * (calm ? 0.4 : 1), spin * (calm ? 0.4 : 1)],
    sizeOver: keys([0, 0.86], [0.62, 1], [0.92, 0.75], [1, 0]),
    alphaOver: fall(0.5),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.95 : 0.25,
  });

  // ---- 6. Electric sparks thrown out of the strike and the break.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: BURST,
    emit: 0.03,
    count: Math.max(4, Math.round(sparks * n)),
    from: { shape: 'disc', r: R * 0.5 },
    life: [0.18, 0.42],
    speed: [speed * 0.55, speed * 1.35],
    drag: 3.2,
    gravity: gravity * 0.8,
    size: [0.045, 0.084],
    aspect: [2.8, 4.8],
    sizeOver: fall(0.35),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.95,
    velocityStretch: 0.45,
  });

  fx.feel(calm ? { at: HIT, hitstop: 25 } : { at: HIT, shake: 0.3, hitstop: 45, zoom: 0.02 });
  fx.sound('zap', { at: HIT });
  fx.sound('thunder', { at: HIT + 0.02 });
  fx.sound('hit', { at: BURST, pitch: 1.25, volume: 0.8 });
  fx.sound('sparkle', { at: BURST + 0.07, pitch: 1.5, volume: 0.45 });
}

/** Layer time at which the dial is fully lit: between the crack start and the break. */
function breakUp(crackAt: number, breakAt: number): number {
  return crackAt + (breakAt - crackAt) * 0.4;
}

export default defineEffect({
  id: 'lightning.compass-shatter',
  title: 'Compass lightning shatter',
  category: 'lightning',
  use: 'Play on a compass or small dial prop when a lightning strike shatters it into shards that blast outward and fall.',
  find: {
    en: ['lightning blasts compass into shards', 'compass shatter', 'lightning strike compass', 'shattered compass', 'compass breaks apart', 'broken compass', 'storm breaks compass'],
    zh: ['闪电击碎指南针', '指南针碎裂', '雷电打碎罗盘', '罗盘碎片', '雷击指南针'],
  },
  events: ['strike.lightning', 'spell.lightning', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 3.7,
  extentMax: 5.7,
  kind: 'debris',
  objects: ['compass'],
  elemental: true,
  params: {
    size: { default: 1.15, min: 0.75, max: 1.6, about: 'Radius of the compass dial in units.' },
    shards: { default: 36, min: 12, max: 60, about: 'Number of compass shards blasted outward.' },
    shardSize: { default: 1, min: 0.65, max: 1.8, about: 'Size of each flying shard.' },
    blast: { default: 5.4, min: 2.6, max: 8, about: 'Launch speed of the shards outward, in units per second.' },
    spin: { default: 8, min: 0, max: 16, about: 'How fast the shards tumble, in radians per second; 0 leaves them still.' },
    gravity: { default: 3, min: 0.5, max: 6.5, about: 'Downward pull on the flying shards in units per second squared; follows the game gravity option.' },
    boltHeight: { default: 3, min: 2, max: 4.4, about: 'How high above the compass the lightning bolt starts, in units.' },
    sparks: { default: 26, min: 8, max: 60, about: 'Number of electric sparks thrown out from the strike.' },
  },
  variants: {
    crystal: {
      about: 'An icy blue compass shattered into a dense shower of small fast slivers under a short bolt.',
      colors: ['#8fe9ff', '#2b5fe0', '#e8ffff'],
      params: { shards: 46, shardSize: 0.72, blast: 6.2, spin: 12, boltHeight: 2.5, sparks: 38 },
      pitch: 1.2,
    },
    heavy: {
      about: 'A big heavy compass torn apart by a tall strike into fewer massive chunks.',
      params: { size: 1.5, shards: 20, shardSize: 1.6, blast: 7, spin: 5, gravity: 5.2, boltHeight: 4.1, sparks: 42 },
      pitch: 0.82,
      shake: 1.4,
    },
    mini: {
      about: 'A small pocket compass snapping apart quickly with a short bolt and a few shards.',
      scale: 0.7,
      params: { size: 0.85, shards: 16, shardSize: 0.8, blast: 4, spin: 10, boltHeight: 2.3, sparks: 10 },
      pitch: 1.35,
    },
    ember: {
      about: 'An ember orange strike that throws a heavy shower of hot sparks out of the breaking compass.',
      colors: ['#ff8a2a', '#7a1c0e', '#ffe07a'],
      params: { sparks: 50, gravity: 5.6, blast: 6, boltHeight: 3.6, spin: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
