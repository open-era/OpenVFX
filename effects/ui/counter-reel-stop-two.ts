import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { counterBezel, counterReels } from '../../shapes/ui-counter-reel-stop-two.ts';

type Params =
  | 'reels'
  | 'counterSize'
  | 'spacing'
  | 'rollSpeed'
  | 'stagger'
  | 'stopAt'
  | 'settleBounce'
  | 'stroke'
  | 'lockRing'
  | 'sparks';

const DUR = 1.3;
const UP = Math.PI / 2;
// Layout shared with the shapes in uv-height units.
const W = 0.44;
const H = 0.58;
const GAP = 0.16;
const HH = 0.88;

/** Rounded-rectangle outline for the 3D housing slab, in local q units (counter height 2 * HH). */
function roundedOutline(hw: number, hh: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - r, hh - r, 0],
    [-(hw - r), hh - r, Math.PI * 0.5],
    [-(hw - r), -(hh - r), Math.PI],
    [hw - r, -(hh - r), Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i < 4; i += 1) {
      const a = a0 + (i / 3) * (Math.PI * 0.5);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return pts;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { reels: rawReels, counterSize, spacing, rollSpeed, stagger, stopAt, settleBounce, stroke, lockRing, sparks } =
    fx.p as Record<Params, number>;
  const n = Math.max(1, Math.min(4, Math.round(rawReels)));
  const S = counterSize * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const gap = GAP * spacing;
  const halfSpan = n * W + ((n - 1) * gap) / 2;
  const hh = S;
  const hw = (halfSpan + 0.5) * hh;
  const baseY = HH * S;
  const cx = (i: number): number => (-halfSpan + W + i * (2 * W + gap)) * hh;
  const xLock = cx(n - 1);
  const lockFrac = (i: number): number => Math.max(0.04, stopAt - (1 - (n > 1 ? i / (n - 1) : 1)) * stagger);
  const lockSec = (i: number): number => lockFrac(i) * DUR;
  const lastLock = lockSec(n - 1);
  // Seeded phase: each play spins the reels at slightly different speeds
  const phase = fx.rand.range(0.05, 0.95);
  const spinCells = (calm ? 1.5 : 26) * rollSpeed;
  const bounceCells = (calm ? 0.25 : 1) * settleBounce;

  // Pop in, hold the locked readout, then shrink cleanly to nothing before the end
  const IN = 0.075;
  const OUT_A = 0.82;
  const OUT_B = 0.965;
  const popScale = (u: number): number => {
    if (u < IN) return 0.35 + 0.65 * ease.outBack(u / IN);
    if (u <= OUT_A) return 1;
    const s = 1 - ease.inCubic((u - OUT_A) / (OUT_B - OUT_A));
    return flat && s < 0.28 ? 0 : s;
  };
  const sheen = (u: number): number => {
    if (u < 0.56 || u > 0.86) return -1;
    return ease.inOut((u - 0.56) / 0.3);
  };
  const quad: [(u: number) => number, (u: number) => number] = [(u) => hw * popScale(u), (u) => hh * popScale(u)];
  const ringDur = 0.34;
  const ringPop = (u: number): number => popScale((lastLock + u * ringDur) / DUR);
  const ringPos = (x: number, z: number): ((u: number) => [number, number, number]) =>
    (u) => [x * ringPop(u), baseY * ringPop(u), z * S];
  const ringSize = (sx: number, sy: number): [(u: number) => number, (u: number) => number] =>
    [(u) => sx * S * lockRing * ringPop(u), (u) => sy * S * lockRing * ringPop(u)];

  // 1. HOUSING: object part, a 3D extruded slab standing on the floor plus its front bezel face
  fx.mesh({
    name: 'housing',
    geometry: {
      kind: 'extrude',
      outline: roundedOutline(halfSpan + 0.42, HH, 0.16),
      depth: 0.36,
      bevel: 0.04,
    },
    size: (u) => S * popScale(u),
    pos: (u) => [0, 0, baseY * popScale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    emissive: 0.15,
    fallback: 'none',
  });
  fx.shape(counterBezel, {
    name: 'housing',
    size: quad,
    pos: (u) => [0, baseY * popScale(u), 0.19 * S],
    facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0.12,
    p: { reels: n, spacing, sheen },
  });

  // 2. LOCK RING (soft themes only): floor glow spilling from the base and a back glow round the 2 window
  if (!flat) {
    fx.shape(glow, {
      name: 'lockRing',
      space: 'ground',
      at: lastLock, dur: 0.4,
      pos: [0, -0.04 * S, 0.03 * S],
      size: [hw * 0.95, 0.56 * S * lockRing],
      color: 'accent', color2: 'core',
      glow: 0.6,
      alpha: keys([0, 0], [0.15, 0.6], [0.6, 0.25], [1, 0]),
      p: { radius: 0.95, power: 2.2 },
    });
    fx.shape(glow, {
      name: 'lockRing',
      at: lastLock, dur: ringDur,
      pos: ringPos(xLock, 0.195),
      size: ringSize(0.72, 0.98),
      facing: 'upright',
      color: 'accent', color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.14, 0.75], [0.6, 0.4], [1, 0]),
      p: { radius: 0.92, power: 2.1 },
    });
  }

  // 3. REELS: the rolling numerals that lock one by one, the last one on 2
  fx.shape(counterReels, {
    name: 'reels',
    size: quad,
    pos: (u) => [0, baseY * popScale(u), 0.2 * S],
    facing: 'upright',
    color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.25,
    p: {
      reels: n,
      spacing,
      stopAt,
      stagger,
      spin: spinCells,
      bounce: bounceCells,
      stroke,
      phase,
    },
  });

  // 4. LOCK RING (front): ring that bursts round the settled 2
  if (flat) {
    fx.shape(solidRing, {
      name: 'lockRing',
      at: lastLock, dur: ringDur,
      pos: ringPos(xLock, 0.21),
      size: ringSize(0.64, 0.88),
      facing: 'upright',
      color: 'core', color2: 'accent',
      glow: 0,
      p: { radius: ramp(0.5, 0.9, ease.outCubic), width: ramp(0.2 * Math.sqrt(chunk), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'lockRing',
      at: lastLock, dur: ringDur,
      pos: ringPos(xLock, 0.21),
      size: ringSize(0.64, 0.88),
      facing: 'upright',
      color: 'core', color2: 'accent',
      glow: 1,
      alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.48, 0.9, ease.outCubic), width: ramp(0.2, 0.03, ease.out) },
    });
  }

  // 5. SPARKS: click sparks as each reel locks and buoyant glints off the 2
  if (sparks > 0) {
    const zFront = 0.23 * S;
    const zFan = (p: { r: readonly [number, number, number, number] }): number =>
      zFront + (p.r[3] - 0.5) * 0.42 * S;
    const baseTotal = (n - 1) + 1.5;
    for (let i = 0; i < n; i += 1) {
      const last = i === n - 1;
      const weight = last ? 1.5 : 1;
      const count = Math.max(1, Math.round(sparks * 0.7 * (weight / baseTotal) * fx.intensity));
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: lockSec(i), count, emit: 0.02,
        life: [0.18, 0.36],
        depthOffset: zFan,
        from: { shape: 'box', w: 2 * W * S * 0.9, h: 0.1 * S, at: [cx(i), baseY + (H - 0.1) * S] },
        dir: UP, spread: last ? 2.4 : 2.0,
        speed: [1.0 * S, (last ? 2.6 : 2.0) * S],
        gravity: 4.6 * S, drag: 2.3,
        size: [0.06 * S, 0.105 * S], aspect: [2.4, 4.2],
        sizeOver: fall(0.3), alphaOver: fall(0.4),
        color: ['core', 'accent', 'primary'], glow: 0.95,
      });
    }
    const glints = Math.max(1, Math.round(sparks * 0.3 * fx.intensity));
    fx.sprites({
      name: 'sparks', sprite: 'flare', at: lastLock + 0.02, count: glints, emit: 0.06,
      life: [0.24, 0.36],
      depthOffset: (p) => zFront + 0.04 * S + (p.r[3] - 0.5) * 0.42 * S,
      from: { shape: 'box', w: 2 * W * S * 0.8, h: 1.1 * H * S, at: [xLock, baseY] },
      dir: UP, spread: 1.2,
      speed: [0.4 * S, 1.0 * S],
      gravity: -1.2 * S, drag: 1.2,
      size: [0.07 * S, 0.115 * S],
      sizeOver: keys([0, 0.5], [0.25, 1], [0.7, 0.8], [1, 0]),
      alphaOver: fade(0.12, 0.4),
      color: ['core', 'accent'], glow: 1,
    });
  }

  // 6. SOUND, SIGNAL AND FEEL
  for (let i = 0; i < n; i += 1) {
    const last = i === n - 1;
    fx.sound(last ? 'click' : 'tick', { at: lockSec(i), volume: last ? 0.55 : 0.3, pitch: 0.92 + 0.1 * i });
  }
  fx.sound('sparkle', { at: lastLock + 0.01, volume: 0.6, pitch: 1.12 });
  fx.signal('locked', lastLock);
  if (!calm) fx.feel({ at: lastLock, shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'ui.counter-reel-stop-two',
  title: 'Counter reels stop on two',
  category: 'ui',
  use: 'Place over a HUD score, tally or machine readout when its reels roll and lock on the value 2.',
  find: {
    en: [
      'counter reels stopping on two', 'counter reel stop on two', 'reel counter landing on 2',
      'digit reels lock on 2', 'rolling counter stops at two', 'slot counter shows 2', 'number reel lock two',
    ],
    zh: ['计数器滚轮停在二', '数字滚轮锁定2', '滚轮计数器停在二', '计数滚轮停在2', '数字转轮停在二'],
  },
  events: ['score.gain', 'combo', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  extentMax: 3.85,
  center: [0, 0.88],
  kind: 'hud',
  objects: ['housing'],
  elemental: true,
  params: {
    reels: { default: 3, min: 1, max: 4, about: 'Number of digit reels in the counter; rounded to a whole number.' },
    counterSize: { default: 1, min: 0.65, max: 1.35, about: 'Overall size of the counter housing, reels and lock ring.' },
    spacing: { default: 1, min: 0.85, max: 1.5, about: 'Gap between adjacent reels, widening the housing.' },
    rollSpeed: { default: 1, min: 0.35, max: 2, about: 'How fast the reels spin before locking on the digits.' },
    stagger: { default: 0.17, min: 0.05, max: 0.26, about: 'Share of the run between the first reel locking and the last.' },
    stopAt: { default: 0.6, min: 0.46, max: 0.66, about: 'Share of the run when the last reel locks on the 2.' },
    settleBounce: { default: 1, min: 0.15, max: 2.2, about: 'Springiness of each reel as it settles into place.' },
    stroke: { default: 1, min: 0.7, max: 1.35, about: 'Boldness of the reel digits.' },
    lockRing: { default: 1, min: 0.55, max: 1.5, about: 'Reach of the lock ring and glow that flare around the settled 2.' },
    sparks: { default: 12, min: 0, max: 28, about: 'Click sparks and glints thrown from the reels as they lock; 0 for none.' },
  },
  variants: {
    jackpot: {
      about: 'A big bouncy celebration with a wide lock ring and a dense shower of gold sparks.',
      colors: ['#ffcf4a', '#7a2f12', '#fff3c0', '#ff7a2e'],
      params: { counterSize: 1.12, settleBounce: 1.8, lockRing: 1.35, sparks: 26, stroke: 1.15 },
    },
    quick: {
      about: 'A brisk tight roll that snaps onto the 2 almost at once.',
      params: { rollSpeed: 1.9, stopAt: 0.5, stagger: 0.1, settleBounce: 0.55, lockRing: 0.65, sparks: 6 },
    },
    single: {
      about: 'One large reel that rolls across and lands on a bold 2.',
      params: { reels: 1, counterSize: 1.18, stroke: 1.12, lockRing: 1.15, sparks: 14 },
    },
    quiet: {
      about: 'A slow gentle settle with a narrow ring and only a few sparks.',
      params: { rollSpeed: 0.45, settleBounce: 0.4, stagger: 0.11, lockRing: 0.7, sparks: 4, stroke: 0.85 },
    },
  },
  reduced(fx) {
    make(fx, true);
  },
  build(fx) {
    make(fx, false);
  },
});
