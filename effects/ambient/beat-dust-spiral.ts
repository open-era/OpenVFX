import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params =
  | 'beats' | 'rate' | 'grain' | 'scatter' | 'radius' | 'height' | 'spin'
  | 'punch' | 'gush' | 'puffs' | 'puffSize' | 'beatReach';

/** Three seconds: a whole number of drawings in toon (15 fps) and pixel (12 fps), so the cycle never stutters. */
const PERIOD = 3;
/** Beat pulse: seconds to its peak, and the time constant it settles with. */
const RISE = 0.07;
const DECAY = 0.18;
/** The number of spiral arms of dust around the column. */
const ARMS = 3;
/** Vertical drag and gravity scale of the rising spiral grains, in units per second. */
const RISE_DRAG = 0.35;
const SPIRAL_LIFE: readonly [number, number] = [0.95, 1.25];
/** Role gradients of the spiral arms: together they paint core, primary, secondary and accent. */
const ARM_PAINT: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'accent'],
  ['primary', 'secondary', 'accent'],
  ['core', 'primary', 'secondary'],
];
/** The floor ring fits inside its quad at this radius. */
const RING_FILL = 0.88;

/** One beat's kick: zero at the beat, peaking RISE seconds later, then decaying with time constant DECAY. */
const kick = (t: number): number => (t <= 0 ? 0 : t < RISE ? (t / RISE) ** 2 : Math.exp(-(t - RISE) / DECAY));

/** Height reached by an accelerating, drag-limited rise after `age` seconds (with drag k). */
const riseOf = (age: number, k: number): number => (age - (1 - Math.exp(-k * age)) / k) / k;

function make(fx: Fx<Params>, calm: boolean): void {
  const { beats, rate, grain, scatter, radius, height, spin, punch, gush, puffs, puffSize, beatReach } = fx.p;
  const nBeats = Math.max(2, Math.round(beats));
  const beat = PERIOD / nBeats;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.28 : 1;
  const spinRate = spin * motion;
  const drive = (): number => 0.45 + 0.55 * Math.min(2, Math.max(0, fx.input('level', 1)));
  const startPhase = fx.rand.angle();
  const spinSeed = fx.rand.range(0.9, 1.1);
  /** Fade the last 0.1 s of a beat pulse so layers that loop each beat meet cleanly. */
  const tail = (bt: number): number => Math.min(1, Math.max(0, (beat - bt) / 0.1));
  /** Strength of the beat pulse at layer time u (one beat long). */
  const envU = (u: number): number => {
    const bt = clamp01(u) * beat;
    return kick(bt) * tail(bt);
  };

  // ---- 1. The spirals: three arms of dust lifted in three dimensions from the floor, coiled around the
  // vertical axis in ground space (x,y on the floor, the third axis height), with real depth and curl.
  const armN = Math.max(6, Math.round((rate * fx.intensity) / ARMS));
  const gEnd = riseOf(SPIRAL_LIFE[1], RISE_DRAG);
  const liftAccel = height / gEnd;
  for (let a = 0; a < ARMS; a++) {
    const ang = startPhase + a * (TAU / ARMS);
    const bx = Math.cos(ang) * radius * 0.46;
    const by = Math.sin(ang) * radius * 0.46;
    fx.field({
      name: 'dustSpiral', sprite: 'mote', space: 'ground',
      rate: armN, life: SPIRAL_LIFE,
      from3d: { shape: 'box', at: [bx, by, 0.03], w: scatter * 1.8, h: scatter * 1.8, d: 0.05 },
      dir: ang, spread: 0.9,
      speed: [radius * 0.35, radius * 0.95], drag: 1.8, dragZ: RISE_DRAG, gravityZ: liftAccel,
      orbit: spinRate * spinSeed,
      flow: { strength: scatter * 1.5, scale: 0.55, scroll: 1.4, z: 0.15 },
      size: [grain * 0.9, grain * 1.4],
      sizeOver: keys([0, 0.18], [0.16, 1], [0.82, 0.9], [1, 0]),
      alphaOver: fade(0.08, 0.22),
      color: ARM_PAINT[a % ARM_PAINT.length] ?? ['primary', 'accent', 'secondary'],
      glow: soft ? 0.18 : 0.06,
    });
  }

  // ---- 2. The beat's dust gust: on every beat a wave of grains bursts outward from the floor around the base,
  // coiling up around the column in space with the same turn and lift, then thinning out high above.
  const gustN = Math.round(gush * fx.intensity);
  if (gustN > 0) {
    const gustLife: [number, number] = [beat * 0.48, beat * 0.7];
    const gustDragZ = 1.2;
    const gustAccel = (height * 0.85) / Math.max(1e-4, riseOf(gustLife[1], gustDragZ));
    const kickScale = 0.6 + 0.4 * punch;
    fx.field({
      name: 'gust', sprite: 'mote', space: 'ground',
      loop: true, dur: beat,
      count: gustN, emit: 0.05,
      life: gustLife,
      from3d: { shape: 'box', at: [0, 0, 0.03], w: radius, h: radius, d: 0.05 },
      speed: [radius * 1.2 * kickScale, radius * 2.4 * kickScale], drag: 2.2, dragZ: gustDragZ, gravityZ: gustAccel,
      orbit: spinRate * spinSeed * 1.35,
      flow: { strength: 0.3, scale: 0.6, scroll: 1.6, z: 0.2 },
      size: [grain * 0.95, grain * 1.7],
      sizeOver: keys([0, 0.3], [0.16, 1], [0.7, 0.85], [1, 0]),
      alphaOver: fade(0.08, 0.35),
      color: ['core', 'secondary', 'accent', 'primary'],
      glow: soft ? 0.22 : 0.07,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 3. The beat's dust puffs: a burst around the base on every beat, born in a volume in space (flight
  // from3d) and thrown outward in three dimensions with a tilted launch into depth.
  const puffN = Math.round(puffs * fx.intensity);
  if (puffN > 0) {
    const kickScale = 0.65 + 0.35 * punch;
    fx.sprites({
      name: 'dustPuffs', sprite: 'puff',
      loop: true, dur: beat,
      count: puffN, emit: 0.08,
      life: [beat * 0.5, beat * 0.7],
      from: { shape: 'disc', r: radius * 0.34 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.22, 0], r: radius * 0.55 }, tilt: 0.5, dragZ: 1.9, flowZ: 0.24 },
      speed: [radius * 0.55 * kickScale, radius * 1.35 * kickScale],
      drag: 2, gravity: -1.15,
      size: [puffSize * 0.55, puffSize],
      sizeOver: (u) => keys([0, 0.3], [0.18, 1], [0.7, 0.88], [1, 0])(u) * (0.72 + 0.28 * Math.min(2, Math.max(0, fx.input('level', 1)))),
      rot: [-Math.PI, Math.PI],
      spin: [-1.8, 1.8],
      color: ['accent', 'secondary', 'primary'],
      alphaOver: fade(0.1, 0.35),
      glow: soft ? 0.16 : 0.06,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // ---- 4. Fine dust kicked off the floor itself by every beat, curled along the ground and lifted in height
  // (ground space with its third axis as the ground normal and gravityZ as lift).
  fx.field({
    name: 'floorDust', sprite: 'mote', space: 'ground',
    loop: true, dur: beat,
    count: Math.max(6, Math.round(rate * 0.4 * fx.intensity)), emit: 0.08,
    life: [beat * 0.5, beat * 0.7],
    from3d: { shape: 'box', at: [0, 0, 0.05], w: beatReach * 0.85, h: beatReach * 0.85, d: 0.05 },
    speed: [beatReach * 0.5, beatReach * 1.3],
    drag: 2.4, dragZ: 2.2, gravityZ: 3.2 * height,
    flow: { strength: 0.22, scale: 0.55, scroll: 1.2, z: 0.1 },
    size: [grain * 0.8, grain * 1.3],
    sizeOver: keys([0, 0.28], [0.18, 1], [0.7, 0.85], [1, 0]),
    alphaOver: fade(0.06, 0.35),
    color: ['secondary', 'accent', 'primary'],
    glow: soft ? 0.18 : 0.05,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  // ---- 5. The ring the kick sends across the floor: a contact mark on the ground that swells on the beat.
  fx.shape(ring, {
    name: 'beatRing', space: 'ground',
    loop: true, dur: beat,
    size: beatReach / RING_FILL,
    color: 'primary', color2: 'accent',
    alpha: (u) => keys([0, 0], [0.07, 0.95], [0.5, 0.62], [1, 0])(u),
    glow: soft ? 0.55 : 0.14,
    p: {
      radius: (u) => Math.min(0.78, (0.16 + 0.62 * ease.outCubic(u)) * (1 + 0.05 * punch * drive() * envU(u))),
      width: (u) => keys([0, 0.12], [0.16, 0.085], [0.62, 0.04], [1, 0.018])(u) * (1 + 0.55 * punch * drive() * envU(u)),
      bloom: soft ? 1 : 0.25,
    },
    close: { alpha: keys([0, 1], [0.55, 0], [1, 0]), size: keys([0, 1], [0.55, 0], [1, 0]) },
  });

  // ---- 6. The pool of light the beat throws at the foot of the coils, with a real light for hosts that shade.
  const glowBase = radius * 0.62 + 0.12;
  fx.shape(disc, {
    name: 'glow', space: 'ground',
    loop: true, dur: beat,
    size: (u) => glowBase * (0.76 + 0.28 * punch * drive() * envU(u)),
    color: 'secondary', color2: 'core',
    alpha: (u) => 0.22 + 0.58 * clamp01(punch * drive() * envU(u)),
    glow: soft ? 0.9 : 0.22,
    p: { radius: 0.82, hole: -0.1, bloom: 0.7 },
    close: { alpha: keys([0, 1], [0.55, 0], [1, 0]), size: keys([0, 1], [0.55, 0], [1, 0]) },
  });
  fx.light({
    name: 'glow', color: 'accent',
    loop: true, dur: beat,
    radius: radius * 2.4 + 0.8,
    intensity: (u) => 0.3 + 0.95 * clamp01(punch * drive() * envU(u)),
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.3, pitch: 0.82 });
  fx.sound('hum', { loop: true, volume: 0.14, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.beat-dust-spiral',
  title: 'Beat dust spirals',
  category: 'ambient',
  use: 'Place on a dance floor, speaker or stage to raise glowing dust in spiralling columns that coil upward and kick with rings and puffs on every beat; drive the live number level from the music.',
  find: {
    en: ['beat dust spiral', 'dust spirals with music', 'musical dust devil', 'rhythm dust swirl', 'speaker dust coil', 'disco dust tornado'],
    zh: ['随音乐起舞的尘卷', '节拍尘旋', '音乐尘卷风', '鼓点扬尘'],
  },
  events: ['ambient.dust'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.5,
  attack: 0.25,
  extent: 1.4,
  extentMax: 2.4,
  kind: 'vortex',
  objects: [],
  params: {
    beats: { default: 5, min: 2, max: 8, about: 'Beats in each three second cycle, rounded to a whole number: 2 is a slow thump, 8 a quick dance pulse.' },
    rate: { default: 120, min: 50, max: 200, about: 'Dust grains lifted into the spiral arms every second.' },
    grain: { default: 0.046, min: 0.03, max: 0.07, about: 'Radius of one dust grain in units.' },
    scatter: { default: 0.12, min: 0.04, max: 0.24, about: 'How loosely the grains spread around each arm.' },
    radius: { default: 0.82, min: 0.45, max: 1.2, about: 'Radius in units of the coils around the column.' },
    height: { default: 2, min: 1.2, max: 3, about: 'How high in units the dust spirals rise.' },
    spin: { default: 9, min: 3, max: 15, about: 'How fast the spirals turn around the column, in radians per second.' },
    punch: { default: 1, min: 0.3, max: 2, about: 'How hard each beat kicks the rings, puffs, gust and glow.' },
    gush: { default: 44, min: 0, max: 90, about: 'Dust grains hurled up in the gust on every beat; 0 for none.' },
    puffs: { default: 24, min: 0, max: 56, about: 'Dust puffs flung out around the base on every beat; 0 for none.' },
    puffSize: { default: 0.17, min: 0.09, max: 0.25, about: 'Radius in units of one dust puff.' },
    beatReach: { default: 1.05, min: 0.6, max: 1.4, about: 'How far in units the floor ring of each beat spreads.' },
  },
  variants: {
    waltz: {
      about: 'A slow three-beat waltz: broad lazy coils that swell gently in lilac and pale gold.',
      colors: ['#b79cff', '#5b3fc4', '#ffd98a', '#fff7ff'],
      speed: 0.85,
      params: { beats: 3, radius: 1.05, height: 2.6, spin: 6, punch: 0.7, gush: 28, puffs: 14, puffSize: 0.19, beatReach: 1.2 },
    },
    techno: {
      about: 'A fast eight-beat techno pulse: tight electric coils that flick hard on every beat.',
      colors: ['#45f0ff', '#1b3dff', '#ff36c8', '#ffffff'],
      params: { beats: 8, radius: 0.68, height: 1.8, spin: 14, punch: 1.7, gush: 60, puffs: 34, puffSize: 0.13, beatReach: 0.9 },
    },
    bassDrop: {
      about: 'A heavy two-beat bass drop: wide coils kick hard with big warm dust puffs and a broad floor ring.',
      colors: ['#ff5a2a', '#7c1c22', '#ffd166', '#fff1d6'],
      params: { beats: 2, radius: 1.12, height: 2.3, spin: 6, punch: 2, gush: 70, puffs: 44, puffSize: 0.23, beatReach: 1.3 },
    },
    lullaby: {
      about: 'A quiet lullaby drift: few small grains turn slowly in a low pale column with a faint ring and no puffs.',
      colors: ['#cfe9ff', '#5b86c9', '#f4e6ff', '#ffffff'],
      speed: 0.8,
      params: { beats: 4, rate: 70, grain: 0.04, radius: 0.58, height: 1.4, spin: 4, punch: 0.5, gush: 0, puffs: 0, puffSize: 0.1, beatReach: 0.8 },
      parts: { dustPuffs: { off: true }, gust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
