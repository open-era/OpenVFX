import { clamp01, defineEffect, ease, hash01, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Pen, Role, SimIo } from '../../core/index.ts';
import { antelope, leafySprig } from '../../shapes/antelope-nibbling-leaves.ts';

type Params = 'leafRate' | 'leafSize' | 'flutter' | 'fallSpeed' | 'dip' | 'tug' | 'bits' | 'sway';

// The effect loops over a 3 s period (a whole number of drawings in every stepped theme).
const PERIOD = 3;
const RELEASE = 1.1;
// Air drag on a falling leaf and on a chewed bit, and the ground line the antelope's hooves stand on.
const LEAF_DRAG = 1.5;
const BIT_DRAG = 1.4;
const BIT_FALL = 3.4;
const GROUND = -1.46;
// Width of the fade at the end of a leaf's tumble and the shorter flight of a chewed bit.
const LEAF_FADE = 0.62;
const LEAF_FADE_DUR = 0.5;
const BIT_LIFE = 1.75;
// Where on the twig loose leaves start: along the stem the antelope browses.
const SPAWN_X0 = 1.02;
const SPAWN_X1 = 2.05;
// Drawing bounds of the leaf flutter, so loose leaves stay inside the effect's square.
const X_MIN = -1.9;
const X_MAX = 2.3;
// Antelope shape placement in effect units, shared with the mouth where chewed bits fall from.
const ANTELOPE_POS: readonly [number, number] = [-0.25, 0.12];
const ANTELOPE_SIZE = 1.85;

interface Leaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  x0: number;
  y0: number;
  vx0: number;
  size: number;
  aspect: number;
  role: Role;
  phase: number;
  freq: number;
  flutterFreq: number;
  swayAmp: number;
  spin: number;
  spinPhase: number;
}

interface LeavesState {
  leaves?: Leaf[];
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  size: number;
  aspect: number;
  role: Role;
  spin: number;
  spinPhase: number;
  ox: number;
  oy: number;
  vx0: number;
  vy0: number;
}

interface BitsState {
  bits?: Bit[];
}

/** The body's gentle sway about its legs and the head dipping twice per loop to tug at the twig. */
function nibble(u: number): number {
  const wave = 0.5 - 0.5 * Math.cos(TAU * 2 * u);
  return Math.pow(clamp01(wave), 1.35);
}

/** Shared builder for the normal and the reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { leafRate, leafSize, flutter, fallSpeed, dip, tug, bits, sway } = fx.p;
  const dur = fx.duration;
  const cycle = dur > 0 ? dur : PERIOD;
  const motion = calm ? 0.45 : 1;
  const k = Math.sqrt(fx.intensity);
  const sizeK = 0.72 + 0.28 * Math.sqrt(fx.intensity);

  // Antelope and sprig motion, all periodic over the loop so both ends meet smoothly.
  const dipCurve = (u: number): number => dip * (0.38 + 0.62 * nibble(u));
  const swayCurve = (u: number): number => sway * (calm ? 0.55 : 1) * Math.sin(TAU * u);
  const jawCurve = (u: number): number => (calm ? 0.4 : 1) * 0.9 * Math.sin(TAU * 7 * u) * (0.25 + 0.75 * nibble(u));
  const bendCurve = (u: number): number => tug * (0.22 + 0.62 * nibble(u) + 0.16 * Math.sin(TAU * 2 * u + 0.7));
  const tremorCurve = (u: number): number => (calm ? 0.2 : 1) * tug * (0.25 + 0.75 * nibble(u))
    * (0.65 + 0.35 * Math.sin(TAU * 4 * u));

  // The muzzle tip in effect units at phase u of the loop, where chewed bits drop from.
  const mouthAt = (u: number): readonly [number, number] => {
    const d = dipCurve(u);
    const s = swayCurve(u);
    const hx = 0.46 + 0.115 * d + s * 0.03;
    const hy = 0.46 - 0.25 * d;
    const mx = hx + 0.245;
    const my = hy - 0.075 + jawCurve(u) * 0.028;
    return [ANTELOPE_POS[0] + mx * ANTELOPE_SIZE, ANTELOPE_POS[1] + my * ANTELOPE_SIZE];
  };

  const closeShape = (u: number): number => 1 - ease.smooth(clamp01(u));

  fx.shape(antelope, {
    name: 'antelope',
    dur,
    glow: 0.12,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    pos: ANTELOPE_POS,
    size: ANTELOPE_SIZE,
    p: { dip: dipCurve, sway: swayCurve, jaw: jawCurve },
    close: { alpha: closeShape },
  });
  fx.shape(leafySprig, {
    name: 'sprig',
    dur,
    glow: 0.18,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    pos: [1.52, 0.66],
    size: 0.92,
    p: { bend: bendCurve, tremor: tremorCurve },
    close: { alpha: closeShape },
  });

  // Falling leaves: a steady steady stream of loose leaves tumbling and fluttering down from the twig.
  const leafSeed = fx.rand.int(0x7fffffff);
  const gravity = fallSpeed;
  const advanceLeaf = (b: Leaf, dt: number, io: SimIo): void => {
    if (!(dt > 0)) return;
    const d = -Math.expm1(-LEAF_DRAG * dt) / LEAF_DRAG;
    const g = (dt - d) / LEAF_DRAG;
    const ax = io.wind;
    const ay = -gravity * io.gravity;
    b.x += b.vx * d + ax * g;
    b.y += b.vy * d + ay * g;
    b.vx += (ax - LEAF_DRAG * b.vx) * d;
    b.vy += (ay - LEAF_DRAG * b.vy) * d;
    const floorY = io.floor ? io.floor.y : GROUND;
    if (b.y <= floorY) {
      b.y = floorY;
      if (b.vy < 0) b.vy = 0;
      b.vx *= 0.4;
    }
  };

  fx.sim<LeavesState>({
    name: 'leaves',
    init: (): LeavesState => ({}),
    step(s, dt, _t, _rng, io) {
      if (!s.leaves) {
        if (!(io.density > 0)) {
          s.leaves = [];
          return;
        }
        const n = Math.max(1, Math.round(leafRate * cycle * k * io.density));
        s.leaves = Array.from({ length: n }, (_, i): Leaf => {
          const h = (j: number): number => hash01(leafSeed, i, j);
          const a0 = cycle * (i + h(1)) / n;
          const x0 = SPAWN_X0 + (SPAWN_X1 - SPAWN_X0) * h(2);
          const y0 = 0.56 + (x0 - SPAWN_X0) * 0.30 + (h(3) - 0.5) * 0.25;
          const roll = h(4);
          const role: Role = roll < 0.6 ? 'primary' : roll < 0.9 ? 'accent' : 'secondary';
          const vx0 = (h(5) - 0.5) * 1.0;
          const leaf: Leaf = {
            x: x0, y: y0, vx: vx0, vy: 0.05, age: a0, x0, y0, vx0,
            size: leafSize * sizeK * (0.78 + 0.44 * h(6)),
            aspect: 1.25 + 0.55 * h(7),
            role,
            phase: h(8) * TAU,
            freq: 0.55 + 0.5 * h(9),
            flutterFreq: 1.6 + 1.4 * h(10),
            swayAmp: flutter * motion * (0.55 + 0.45 * h(11)),
            spin: (0.6 + 0.8 * h(12)) * (h(13) < 0.5 ? -1 : 1),
            spinPhase: h(13) * TAU,
          };
          advanceLeaf(leaf, a0, io);
          return leaf;
        });
      }
      for (const b of s.leaves) {
        b.age += dt;
        if (b.age >= cycle && !io.stopped) {
          b.age -= cycle;
          b.x = b.x0;
          b.y = b.y0;
          b.vx = b.vx0;
          b.vy = 0.05;
        } else if (b.age < cycle) {
          advanceLeaf(b, dt, io);
        }
      }
    },
    draw(s, pen: Pen, _t, io) {
      if (!s.leaves) return;
      const flat = fx.look.solid > 0;
      const soft = fx.look.edge > 0.2;
      // Soft styles use a stretched diamond (a bright pointed shape); flat styles a crisp petal.
      const mark: MarkShape = soft ? 'diamond' : 'petal';
      const markScale = soft ? 1.05 : 1;
      const markAspect = soft ? 1.5 : 1;
      const floorY = io.floor ? io.floor.y : GROUND;
      for (const b of s.leaves) {
        const age = b.age;
        if (age < cycle) {
          const env = ease.smooth(clamp01(age / 0.1))
            * (1 - ease.smooth(clamp01((age - (cycle - LEAF_FADE)) / LEAF_FADE_DUR)));
          if (env > 0.01) {
            const onGround = b.y <= floorY + 0.004;
            const w = age * b.freq * TAU + b.phase;
            const swayX = onGround ? 0 : Math.sin(w) * b.swayAmp;
            const bob = onGround ? 0 : 0.03 * Math.sin(w * 1.6 + 1.1);
            const turn = onGround ? b.spinPhase : b.spin * age + b.spinPhase;
            const roll = onGround ? 0.85 : 0.5 + 0.5 * Math.abs(Math.cos(age * b.flutterFreq * TAU + b.phase));
            const size = b.size * markScale * (flat ? Math.pow(env, 0.75) : 1);
            if (size > 0.0005) {
              pen.mark({
                x: Math.min(X_MAX, Math.max(X_MIN, b.x + swayX)),
                y: onGround ? b.y : b.y + bob,
                size,
                sprite: mark,
                color: b.role,
                alpha: flat ? 1 : env,
                rot: turn,
                aspect: b.aspect * markAspect * roll,
                glow: 0.7,
                rand: b.phase / TAU,
              });
            }
          }
        }
      }
    },
  });

  // Shredded leaf bits bitten off at the muzzle, dropping quicker and straighter.
  const bitSeed = fx.rand.int(0x7fffffff);
  const bitAdvance = (b: Bit, dt: number, io: SimIo): void => {
    if (!(dt > 0)) return;
    const d = -Math.expm1(-BIT_DRAG * dt) / BIT_DRAG;
    const g = (dt - d) / BIT_DRAG;
    const ax = io.wind;
    const ay = -BIT_FALL * io.gravity;
    b.x += b.vx * d + ax * g;
    b.y += b.vy * d + ay * g;
    b.vx += (ax - BIT_DRAG * b.vx) * d;
    b.vy += (ay - BIT_DRAG * b.vy) * d;
    const floorY = io.floor ? io.floor.y : GROUND;
    if (b.y <= floorY) {
      b.y = floorY;
      if (b.vy < 0) b.vy = 0;
      b.vx *= 0.3;
    }
  };

  fx.sim<BitsState>({
    name: 'bits',
    init: (): BitsState => ({}),
    step(s, dt, t, _rng, io) {
      if (!s.bits) {
        if (!(io.density > 0)) {
          s.bits = [];
          return;
        }
        const n = Math.max(1, Math.round(bits * cycle * k * io.density));
        s.bits = Array.from({ length: n }, (_, i): Bit => {
          const h = (j: number): number => hash01(bitSeed, i, j);
          const age = cycle * (i + h(1)) / n;
          const m = mouthAt((t / cycle) % 1);
          const roll = h(2);
          const role: Role = roll < 0.55 ? 'accent' : roll < 0.88 ? 'primary' : 'secondary';
          const ox = (h(3) - 0.5) * 0.22;
          const oy = (h(4) - 0.5) * 0.12;
          const vx0 = (h(5) - 0.5) * 0.9;
          const vy0 = -0.4 - 0.7 * h(6);
          const bit: Bit = {
            x: m[0] + ox,
            y: m[1] + oy,
            vx: vx0,
            vy: vy0,
            age,
            size: leafSize * sizeK * (0.38 + 0.22 * h(7)),
            aspect: 1.05 + 0.35 * h(8),
            role,
            spin: (2.2 + 2.6 * h(9)) * (h(10) < 0.5 ? -1 : 1),
            spinPhase: h(10) * TAU,
            ox, oy, vx0, vy0,
          };
          bitAdvance(bit, age, io);
          return bit;
        });
      }
      const u = (((t / cycle) % 1) + 1) % 1;
      const m = mouthAt(u);
      for (const b of s.bits) {
        b.age += dt;
        if (b.age >= cycle && !io.stopped) {
          b.age -= cycle;
          b.x = m[0] + b.ox;
          b.y = m[1] + b.oy;
          b.vx = b.vx0;
          b.vy = b.vy0;
        } else if (b.age < cycle) {
          bitAdvance(b, dt, io);
        }
      }
    },
    draw(s, pen: Pen, _t, io) {
      if (!s.bits) return;
      const flat = fx.look.solid > 0;
      const soft = fx.look.edge > 0.2;
      const mark: MarkShape = soft ? 'diamond' : 'petal';
      const markScale = soft ? 1.05 : 1;
      const markAspect = soft ? 1.5 : 1;
      const floorY = io.floor ? io.floor.y : GROUND;
      for (const b of s.bits) {
        const age = b.age;
        if (age < BIT_LIFE) {
          const env = ease.smooth(clamp01(age / 0.06)) * (1 - ease.smooth(clamp01((age - (BIT_LIFE - 0.45)) / 0.4)));
          if (env > 0.01) {
            const onGround = b.y <= floorY + 0.004;
            const turn = onGround ? b.spinPhase : b.spin * age + b.spinPhase;
            const roll = onGround ? 0.8 : 0.45 + 0.55 * Math.abs(Math.cos(age * 5.5 + b.spinPhase));
            const size = b.size * markScale * (flat ? Math.pow(env, 0.75) : 1);
            if (size > 0.0005) {
              pen.mark({
                x: Math.min(X_MAX, Math.max(X_MIN, b.x)),
                y: b.y,
                size,
                sprite: mark,
                color: b.role,
                alpha: flat ? 1 : env,
                rot: turn,
                aspect: b.aspect * markAspect * roll,
                glow: 0.45,
                rand: b.spinPhase / TAU,
              });
            }
          }
        }
      }
    },
  });

  fx.sound('wind', { loop: true, volume: 0.35 });
}

export default defineEffect({
  id: 'nature.antelope-nibbling-leaves',
  title: 'Antelope nibbling leaves',
  category: 'nature',
  use: 'Place at a low leafy twig where an antelope browses it and shakes leaves loose to flutter down.',
  find: {
    en: ['antelope nibbling leaves', 'antelope eating leaves flutter down', 'grazing antelope on a twig', 'browsing gazelle leaves falling', 'leafy twig shaken by a feeding antelope'],
    zh: ['羚羊啃食树叶飘落', '羚羊叼叶子', '羚羊吃树枝落叶', '食草动物啃树叶'],
  },
  events: ['spawn', 'level.start'],
  timing: 'loop',
  duration: 3,
  release: 1.1,
  extent: 2.4,
  center: [0.3, 0.1],
  kind: 'motes',
  objects: ['antelope', 'sprig'],
  params: {
    leafRate: { default: 6.5, min: 2.5, max: 13, about: 'Leaves shaken loose from the twig per second.' },
    leafSize: { default: 0.16, min: 0.1, max: 0.23, about: 'Half-size of one falling leaf in scene units.' },
    flutter: { default: 0.26, min: 0.08, max: 0.46, about: 'Sideways reach of each leaf as it flutters down.' },
    fallSpeed: { default: 2.0, min: 1.2, max: 2.8, about: 'Gravity pulling the leaves down, in units per second squared.' },
    dip: { default: 0.68, min: 0.22, max: 1, about: 'How far the antelope lowers its muzzle to nibble the twig.' },
    tug: { default: 0.7, min: 0.15, max: 1, about: 'How strongly the twig bends and springs back when nibbled.' },
    bits: { default: 3, min: 1, max: 7, about: 'Shredded leaf bits bitten off and dropped per second.' },
    sway: { default: 0.55, min: 0.1, max: 1, about: 'Side-to-side sway of the antelope as it feeds.' },
  },
  variants: {
    heavyFall: {
      about: 'The antelope strips the twig in a heavy shower of big leaves that drop fast and straighter.',
      params: { leafRate: 12, leafSize: 0.215, flutter: 0.16, fallSpeed: 2.6, bits: 6, tug: 0.95 },
      speed: 1.15,
    },
    breezy: {
      about: 'Leaves drift down slowly in a wide lazy flutter with only a few bits bitten off.',
      params: { leafRate: 7.5, leafSize: 0.175, flutter: 0.45, fallSpeed: 1.35, bits: 2, dip: 0.5, sway: 0.85 },
      speed: 0.85,
    },
    mini: {
      about: 'A small distant antelope browses a single twig and loosens only a few leaves.',
      scale: 0.62,
      params: { leafRate: 4.5, leafSize: 0.115, flutter: 0.2, fallSpeed: 1.8, bits: 2, dip: 0.8, sway: 0.3 },
    },
    autumn: {
      about: 'Warm copper and gold autumn colours over a thick cascade of leaves.',
      colors: ['#ff9a2a', '#9c2f0f', '#ffe07a'],
      params: { leafRate: 10, leafSize: 0.2, flutter: 0.3, fallSpeed: 2.2, bits: 5, dip: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
