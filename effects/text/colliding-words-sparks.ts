import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'sparks' | 'spray' | 'speed' | 'wordSize' | 'throw' | 'ring' | 'embers' | 'sparkSize';

/** Height of the clash point above the floor, in effect units. */
const H = 0.95;
/** Seconds the two words take to slam into each other. */
const SLAM = 0.105;
/** Length of the two word layers in seconds. */
const WORDS_DUR = 0.86;
/** Seconds the words hold before shrinking away. */
const HOLD = 0.6;

/** Approximate advance width of a word in cap-height units, so long labels still fit the frame. */
function wordUnits(word: string): number {
  return Array.from(word).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1.2 : /[0-9]/.test(ch) ? 0.69 : 0.88), 0);
}

/** Two words: the game's label split on spaces or a slash, otherwise the label meets a default word. */
function wordsOf(label: string): readonly [string, string] {
  const clean = label.trim();
  if (clean === '') return ['SLAM', 'BANG'];
  const parts = clean.split(/[\s/|]+/).filter(Boolean);
  if (parts.length >= 2) return [parts[0] as string, parts.slice(1).join(' ')];
  return [clean, 'BANG'];
}

/** Shared builder: `calm` is the reduced-motion version, which keeps the words close and softens the spray. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { sparks, spray, speed, wordSize, throw: fly, ring: ringSize, embers, sparkSize } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const sp = sparkSize;
  const [leftWord, rightWord] = wordsOf(fx.label);

  // Fit each word inside the frame while keeping the cap height at wordSize where it already fits.
  const measure = (word: string): { cap: number; half: number } => {
    const units = Math.max(1, wordUnits(word));
    const cap = Math.min(wordSize, 3.35 / units);
    return { cap, half: cap * units * 0.5 };
  };
  const L = measure(leftWord);
  const R = measure(rightWord);

  // Slam inward, bounce back a little and tilt open at the seam, then shrink away cleanly.
  const REBOUND = 0.24;
  const HOP = 0.06;
  const KICK = 0.145;
  const travel = calm ? 0.14 : fly;
  const outAt = (t: number): number =>
    t < SLAM
      ? travel * (1 - (calm ? ease.out(clamp01(t / SLAM)) : ease.inCubic(clamp01(t / SLAM))))
      : (calm ? 0.08 : REBOUND) * ease.outCubic(clamp01((t - SLAM) / 0.17));
  const posAt = (side: number, half: number, t: number): [number, number] => [
    side * (half + outAt(t)),
    H + (calm ? 0.03 : HOP) * ease.outCubic(clamp01((t - SLAM) / 0.2)),
  ];
  const rotAt = (side: number, tilt0: number, t: number): number =>
    tilt0 - side * (calm ? 0.05 : KICK) * ease.outCubic(clamp01((t - SLAM) / 0.17));
  const sizeAt = (cap: number, t: number): number => {
    const pop = t >= SLAM ? 1 + 0.11 * Math.exp(-(t - SLAM) * 15) : 1;
    const away = t > HOLD ? 1 - ease.inCubic(clamp01((t - HOLD) / (WORDS_DUR - HOLD))) : 1;
    return cap * pop * away;
  };
  const tiltL = fx.rand.range(-0.055, 0.055);
  const tiltR = fx.rand.range(-0.055, 0.055);

  // ---- 1. Shock ring spreading across the floor from the point of contact.
  fx.shape(disc, {
    name: 'shock', space: 'ground', at: SLAM - 0.01, dur: calm ? 0.58 : 0.52,
    size: (u) => ringSize * k * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.22)))
      * (u > 0.6 ? 1 - ease.inCubic(clamp01((u - 0.6) / 0.4)) : 1),
    color: 'secondary', color2: 'primary',
    alpha: soft ? keys([0, 0.55], [0.12, 0.55], [0.55, 0.35], [1, 0]) : 1,
    glow: 0.45, p: { radius: 0.86, hole: -0.1, bloom: 0.6 },
  });
  fx.shape(ring, {
    name: 'shock', space: 'ground', at: SLAM - 0.01, dur: calm ? 0.58 : 0.52,
    size: ringSize * k, color: 'primary', color2: 'secondary',
    alpha: soft ? keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]) : 1,
    glow: 0.6,
    p: { radius: ramp(0.16, 0.88, ease.outCubic), width: ramp(0.2, 0, ease.outCubic) },
  });

  // ---- 2. Hot starburst right at the seam where the two words meet.
  const flashR = 0.62 * k;
  fx.shape(burst, {
    name: 'flash', at: SLAM - 0.01, dur: 0.19, pos: [0, H], rot: fx.rand.angle(),
    size: keys([0, 0.7 * flashR], [0.16, 1.2 * flashR], [0.6, 0.92 * flashR], [1, 0]),
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: keys([0, 0], [0.08, 1], [1, 0]),
    glow: 0.95,
    p: { radius: 0.86, spikes: 9, sharp: 2.5, inner: ramp(0.42, 0.15, ease.out), jitter: 0.55 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: SLAM - 0.005, dur: 0.16, pos: [0, H],
      size: ramp(0.6 * flashR, 1.45 * flashR, ease.outExpo),
      color: 'accent', color2: 'core', alpha: fall(0.3), glow: 1, p: { radius: 0.9, power: 2.2 },
    });
  }
  fx.light({ name: 'flash', at: SLAM - 0.01, dur: 0.24, pos: [0, H], color: 'primary', intensity: fall(0, ease.out), radius: 3.2 * k });

  // ---- 3. Fine 3D spark cloud: a wide fan of sparks bursting from the seam, tilted slightly forward and cooling.
  const spraySpeed = (calm ? 0.55 : 1) * speed;
  fx.field({
    name: 'sparks', sprite: 'spark', at: SLAM - 0.01, emit: 0.07,
    count: Math.round(spray * fx.intensity),
    life: [0.32, 0.78],
    from: { shape: 'disc', r: 0.22, at: [0, H] },
    from3d: { shape: 'sphere', at: [0, H, 0], r: 0.24 },
    tilt: 0.48,
    speed: [spraySpeed * 0.35, spraySpeed * 0.95],
    gravity: 5.2, drag: 2.15, dragZ: 1.5,
    flow: { strength: 0.32, scale: 0.9, scroll: 1.6, z: 0.14 },
    size: [0.036 * sp, 0.078 * sp], aspect: [2, 4.4], rot: 'velocity',
    sizeOver: keys([0, 0.6], [0.14, 1], [0.52, 0.8], [1, 0]),
    color: ['core', 'accent', 'secondary'], glow: 0.72,
  });

  // ---- 4. Larger hot streaks thrown out of the clash in 3D, stretching along their flight.
  const streakSpeed = (calm ? 0.6 : 1) * speed;
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: SLAM - 0.015, emit: 0.06,
    count: Math.round(sparks * fx.intensity),
    life: [0.26, 0.6],
    from: { shape: 'disc', r: 0.2, at: [0, H] },
    flight: { from3d: { shape: 'sphere', at: [0, H, 0], r: 0.22 }, tilt: 0.4, dragZ: 2.2 },
    speed: [streakSpeed * 0.5, streakSpeed], drag: 2.7, gravity: 6.5,
    size: [0.055 * sp, 0.105 * sp], aspect: [2.4 * sp, 5.4 * sp], rot: 'velocity',
    sizeOver: keys([0, 0.6], [0.12, 1], [0.55, 0.82], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // ---- 5. Slow glowing embers that hang in the air after the burst.
  if (embers >= 1) {
    fx.field({
      name: 'embers', sprite: 'mote', at: SLAM + 0.015, emit: 0.12,
      count: Math.round(embers * fx.intensity),
      life: [0.4, 0.82],
      from: { shape: 'disc', r: 0.34, at: [0, H] },
      from3d: { shape: 'sphere', at: [0, H, 0], r: 0.38 },
      speed: [0.5, calm ? 1.7 : 2.6], gravity: 2.4, drag: 1.6, dragZ: 1.8,
      flow: { strength: 0.24, scale: 0.7, scroll: 1.2, z: 0.16 },
      size: [0.04 * sp, 0.075 * sp],
      sizeOver: keys([0, 0.42], [0.15, 1], [0.55, 0.85], [1, 0]),
      color: ['primary', 'secondary'], glow: 0.78,
    });
  }

  // ---- 6. The two words: slam in from opposite sides, bounce open at the seam and hold, then shrink away.
  fx.text({
    name: 'leftWord', text: leftWord, dur: WORDS_DUR, color: 'primary',
    pos: (u) => posAt(-1, L.half, u * WORDS_DUR),
    rot: (u) => rotAt(-1, tiltL, u * WORDS_DUR),
    size: (u) => sizeAt(L.cap, u * WORDS_DUR),
  });
  fx.text({
    name: 'rightWord', text: rightWord, dur: WORDS_DUR, color: 'accent',
    pos: (u) => posAt(1, R.half, u * WORDS_DUR),
    rot: (u) => rotAt(1, tiltR, u * WORDS_DUR),
    size: (u) => sizeAt(R.cap, u * WORDS_DUR),
  });

  fx.feel({ at: SLAM - 0.01, shake: 0.26, hitstop: 45, zoom: 0.035 });
  fx.sound('whoosh', { at: 0.005, volume: 0.5, pitch: 1.3 });
  fx.sound('hit', { at: SLAM - 0.012, volume: 0.85, pitch: 0.88 });
  fx.sound('sparkle', { at: SLAM + 0.02, volume: 0.42, pitch: 1.32 });
}

export default defineEffect({
  id: 'text.colliding-words-sparks',
  title: 'Colliding words spark spray',
  category: 'text',
  use: 'Play at the point where two heavy titles or combat callouts slam together, so the words bounce apart and a deep 3D spray of sparks bursts from the seam with a ring on the floor.',
  find: {
    en: [
      'colliding words spray sparks',
      'two words colliding sparks',
      'word clash spark spray',
      'words slam together',
      'lettering collision',
      'comic word crash sparks',
    ],
    zh: ['文字碰撞火花飞溅', '两个词语相撞', '字词对撞', '文字撞击火花', '碰撞词语飞溅火星'],
  },
  events: ['hit.heavy', 'hit.crit'],
  timing: 'once',
  duration: 1,
  extent: 3.65,
  extentMax: 5.2,
  center: [0, 0.9],
  kind: 'spray',
  objects: [],
  needs: ['text'],
  params: {
    sparks: { default: 46, min: 16, max: 100, about: 'Hot streak sparks flung from the clash.' },
    spray: { default: 180, min: 70, max: 420, about: 'Fine sparks in the 3D spray cloud.' },
    speed: { default: 9, min: 5, max: 14, about: 'Launch speed of the sparks in units per second.' },
    wordSize: { default: 0.78, min: 0.55, max: 0.95, about: 'Cap height of each word in units; longer labels fit smaller.' },
    throw: { default: 0.85, min: 0.55, max: 1.8, about: 'Distance each word starts back before it slams in.' },
    ring: { default: 1.55, min: 0.7, max: 2.4, about: 'Reach of the ground shock ring in units.' },
    embers: { default: 30, min: 0, max: 64, about: 'Slow embers that linger after the clash; 0 for none.' },
    sparkSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the hot sparks and embers.' },
  },
  variants: {
    comic: {
      about: 'A huge bright comic-book clash in gold and red with denser, faster sparks.',
      colors: ['#ffd23f', '#e8452c', '#fff4c2'],
      params: { wordSize: 0.88, sparks: 84, spray: 360, ring: 1.9, sparkSize: 1.18, speed: 11.5 },
    },
    emberDrift: {
      about: 'A slow cool clash in pale blue that leaves a wide drift of lingering embers.',
      colors: ['#8fe6ff', '#264a78', '#f2fdff'],
      params: { speed: 5.4, sparks: 26, spray: 150, embers: 62, ring: 1.1, sparkSize: 1.1 },
    },
    violetSlam: {
      about: 'Violet words slam in from far apart into a wide ring and heavy spark spray.',
      colors: ['#b36bff', '#431a86', '#ffe27a'],
      params: { throw: 1.8, wordSize: 0.82, ring: 2.4, sparks: 76, spray: 380, speed: 12.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
