import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { floe, mound, penguin } from '../../shapes/penguin-huddle.ts';

type Param = 'count' | 'radius' | 'size' | 'turns' | 'waddle' | 'flipper' | 'breath' | 'snow' | 'heaps';

/** One slow circuit of the huddle; a multiple of 1/3 s so the stepped themes land on whole drawings. */
const DURATION = 9;
const RELEASE = 0.8;
/** Sine of the floor camera's elevation: a circle on the floor squeezes into an ellipse with this vertical ratio. */
const GROUND_SQUEEZE = 0.427;
/** Shuffle cycles per loop: whole, so the loop closes. At speed 1, one waddle each second. */
const STEPS = 9;
/** Where a penguin's feet sit below the middle of its quad, as a share of the half-size. */
const FEET = 0.862;
/** How high its beak is above its feet, as a share of the half-size. */
const BEAK = 1.317;

const frac = (x: number): number => x - Math.floor(x);

interface Bird {
  angle: number;
  step: number;
  flap: number;
  blink: number;
  bob: number;
  turn: number;
}

function circling(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { count, radius, size, turns, waddle, flipper, breath, snow, heaps } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const sz = size * k;
    const n = Math.max(3, Math.round(count * Math.pow(fx.intensity, 0.3)));
    // In reduced motion the huddle stays gathered on the spot: no circling, just a small rocking sway.
    const loops = calm ? 0 : Math.round(turns);
    const wAmp = waddle * (calm ? 0.34 : 1);
    const start = fx.rand.angle();

    // ---- the ring of birds: evenly packed, each with its own shuffle, flipper and blink phase
    const birds: Bird[] = [];
    for (let i = 0; i < n; i += 1) {
      birds.push({
        angle: start + TAU * (i + fx.rand.range(-0.045, 0.045)) / n,
        step: fx.rand.range(0, TAU),
        flap: fx.rand.range(0, TAU),
        blink: fx.rand.next(),
        bob: fx.rand.range(0.85, 1.15),
        turn: fx.rand.range(-0.3, 0.3),
      });
    }
    // Draw order, back to front at the start of the loop.
    const order = birds.map((_, i) => i).sort((a, b) => Math.sin((birds[b] as Bird).angle) - Math.sin((birds[a] as Bird).angle));

    // ---- 1. The ice floe on the floor, with the scuffed ring and contact shade beneath the huddle
    const floeSize = (radius + 0.20) * k / 0.80;
    const floePhase = fx.rand.range(0, TAU);
    fx.shape(floe, {
      name: 'floe', space: 'ground', dur: DURATION, pos: [0, 0], rot: fx.rand.range(0, TAU), size: floeSize,
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0,
      p: {
        rim: 0.085, shade: 0.62, shadeR: (R * 0.84) / floeSize, track: 0.42, trackR: (R * 0.96) / floeSize, phase: floePhase,
      },
      close: { size: keys([0, 1], [0.46, 1], [0.88, 0], [1, 0]) },
    });

    // ---- 2. Snow heaped round the rim of the floe, as solid lumps standing on the floor
    const heapPhase = fx.rand.angle();
    fx.mesh({
      name: 'drifts', geometry: 'chunks', count: Math.max(3, Math.round(heaps)), dur: DURATION,
      pos: [0, 0, 0], radius: R * 1.12 + 0.16 * k, rot: heapPhase,
      size: 0.16 * k + 0.16 * sz, variation: 0.35, speed: 0, lift: 0, gravity: 0, spin: 0, tilt: 0,
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.16,
      close: { size: keys([0, 1], [0.34, 1], [0.80, 0], [1, 0]) },
      fallback: {
        shape: mound,
        spec: {
          pos: [R * 0.98, -GROUND_SQUEEZE * R - 0.02], size: [0.42 * sz + 0.2, 0.24 * sz + 0.12],
          color: 'accent', color2: 'primary', color3: 'core', glow: 0.05, p: { phase: heapPhase },
        },
      },
    });

    // ---- 3. The huddle itself: each penguin shuffles along the ring, rocking from foot to foot
    for (const idx of order) {
      const b = birds[idx] as Bird;
      const rank = order.indexOf(idx);
      const angle = (u: number): number => b.angle + TAU * loops * u;
      const rock = (u: number): number => Math.sin(TAU * STEPS * u + b.step);
      const bobAt = (u: number): number => 0.5 - 0.5 * Math.cos(2 * (TAU * STEPS * u + b.step));
      // The near side of the ring reads a little larger and brighter than the far side.
      const half = (u: number): number => sz * (1 - 0.085 * Math.sin(angle(u))) * (1 + 0.03 * wAmp * bobAt(u) * b.bob);
      const blinkAt = (u: number): number => {
        const d = (frac(2 * u + b.blink) - 0.5) * 12;
        return Math.exp(-d * d);
      };
      const flapAt = (u: number): number =>
        flipper * (0.22 + 0.78 * (0.5 + 0.5 * Math.sin(TAU * STEPS * u + b.flap))) * (0.75 + 0.25 * rock(u));
      const shadeAt = (u: number): number => 0.84 + 0.16 * (0.5 - 0.5 * Math.sin(angle(u)));
      const t0 = 0.04 + 0.42 * (rank / Math.max(1, n - 1));
      fx.shape(penguin, {
        name: 'penguinFlock', dur: DURATION,
        pos: (u: number) => [
          R * Math.cos(angle(u)),
          FEET * half(u) + GROUND_SQUEEZE * R * Math.sin(angle(u)) + 0.045 * sz * wAmp * b.bob * bobAt(u),
        ],
        size: half,
        rot: (u: number) => 0.19 * wAmp * rock(u),
        color: 'primary', color2: 'core', color3: 'accent',
        glow: 0,
        p: {
          flap: flapAt,
          turn: (u: number) => b.turn + 0.18 * Math.sin(TAU * 2 * u + b.step),
          blink: blinkAt,
          shade: shadeAt,
        },
        close: { size: keys([0, 1], [t0, 1], [t0 + 0.30, 0], [1, 0]) },
      });
    }

    // ---- 4. Breath puffs rising from the huddle into the cold air (3D depth and height)
    fx.field({
      name: 'breath', sprite: 'mote', rate: breath * fx.intensity, life: [1.5, 1.8],
      from3d: { shape: 'box', at: [0, BEAK * sz, 0], w: R * 1.72, h: 0.1 * k, d: R * 1.72 },
      speed: [0.06, 0.26], gravity: -0.52 * k, drag: 1.5, dragZ: 0.5,
      flow: { strength: 0.16, z: 0.1, scale: 0.8, scroll: 0.7 },
      size: [0.065 * k, 0.12 * k],
      sizeOver: keys([0, 0.3], [0.18, 1], [0.62, 1.35], [1, 0.2]),
      alphaOver: keys([0, 0], [0.16, 0.75], [0.55, 0.45], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.2,
      close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    });

    // ---- 5. Fine snow drifting down through the huddle in three dimensions
    fx.field({
      name: 'snow', sprite: 'mote', rate: snow * fx.intensity, life: [1.5, 3],
      from3d: { shape: 'box', at: [0, 1.55 * k, 0], w: 2 * R + 1.2 * k, h: 0.8 * k, d: 2 * R + 1.2 * k },
      speed: [0.05, 0.35], gravity: 0.52 * k, drag: 0.45, dragZ: 0.3,
      flow: { strength: 0.3, z: 0.08, scale: 1.1, scroll: 0.55 },
      spin: [-2.2, 2.2],
      size: [0.022 * k, 0.048 * k],
      sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [0.9, 0], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 0.95], [0.65, 0.8], [0.85, 0], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.35,
      close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    });

    fx.sound('wind', { loop: true, volume: calm ? 0.08 : 0.12, pitch: 0.82 });
  };
}

export default defineEffect({
  id: 'ambient.penguin-huddle',
  title: 'Slowly circling penguin huddle',
  category: 'ambient',
  kind: 'flock',
  objects: ['penguinFlock'],
  use: 'A tight huddle of penguins on an ice floe, shuffling slowly round and round as they breathe steam into the cold air. Play it on a polar ice floe or in a winter scene for quiet ambience and a hint of life.',
  find: {
    en: ['slowly circling penguin huddle', 'penguin huddle', 'penguins circling', 'penguins huddled on ice', 'huddling penguins', 'antarctic penguins', 'circle of penguins'],
    zh: ['企鹅缓缓转圈', '企鹅群挤成一团', '企鹅抱团取暖', '冰面上的企鹅', '围着圈转的企鹅'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.85,
  extentMax: 2.35,
  center: [0, 0.2],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Penguins packed into the huddle.' },
    radius: { default: 1, min: 0.72, max: 1.32, about: 'Radius of the ring the huddle shuffles around, in units.' },
    size: { default: 0.66, min: 0.48, max: 0.84, about: 'Half-height of each penguin, in units: small chicks or tall adults.' },
    turns: { default: 1, min: 1, max: 3, about: 'Full circuits the huddle shuffles in one loop, rounded to whole turns: a slow shuffle or a brisk march.' },
    waddle: { default: 1, min: 0.4, max: 1.8, about: 'How strongly the penguins rock from side to side as they shuffle.' },
    flipper: { default: 0.6, min: 0, max: 1, about: 'How far the flippers lift out from the body: 0 presses them to the sides.' },
    breath: { default: 4, min: 2, max: 8, about: 'Breath puffs the huddle breathes out each second.' },
    snow: { default: 26, min: 10, max: 70, about: 'Snowflakes drifting through the air each second.' },
    heaps: { default: 6, min: 3, max: 11, about: 'Snow mounds heaped round the rim of the floe.' },
  },
  variants: {
    packed: {
      about: 'A tight, big huddle of ten penguins turning two brisk circuits with deep breath and tall snow heaps.',
      params: { count: 10, radius: 0.76, size: 0.76, turns: 2, waddle: 0.9, flipper: 0.35, breath: 6, snow: 24, heaps: 10 },
    },
    creche: {
      about: 'A loose ring of nine small warm chicks waddling wide around a smaller floe with hardly any snow.',
      colors: ['#f4a259', '#7fb7d9', '#e8f6ff', '#fff7e6'],
      params: { count: 9, radius: 1.28, size: 0.50, turns: 1, waddle: 1.7, flipper: 0.95, breath: 2, snow: 10, heaps: 4 },
    },
    blizzard: {
      about: 'A cold blue gale spins the huddle faster while thick snow and breath blow past the heaped drifts.',
      colors: ['#2a6f97', '#0d3b5c', '#b8ecff', '#eefbff'],
      params: { count: 7, radius: 1.05, size: 0.58, turns: 2, waddle: 1.4, flipper: 0.7, breath: 8, snow: 70, heaps: 11 },
    },
    moonlit: {
      about: 'A few small penguins turn once slowly around a wide violet moonlit floe with only a few drifting flakes.',
      colors: ['#7d6bd6', '#2e2a66', '#ffe9a8', '#f6f1ff'],
      params: { count: 5, radius: 1.18, size: 0.54, turns: 1, waddle: 0.55, flipper: 0.4, breath: 2, snow: 12, heaps: 5 },
    },
  },
  build: circling(false),
  reduced: circling(true),
});
