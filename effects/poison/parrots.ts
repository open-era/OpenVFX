import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Pen, Role, SimIo } from '../../core/index.ts';
import { deadSnag } from '../../shapes/poison-snag.ts';

/** One crossing of the clearing, in seconds: a whole number of frames at 12 and 15 drawings a second. */
const PERIOD = 4;
/** Half the width of the clearing, in units: the flock is clipped to nothing at its edges. */
const VIEW = 2.7;
/** How far past the edge of the clearing the flock's middle starts and ends, so even its last straggler is out of sight at the join. */
const PAD = 1.7;
/** Seconds a feather falls before it is gone. */
const FEATHER_LIFE = 1.7;
/** Where the foot of the snag stands, in units. */
const GROUND = -1.2;

interface Bird { ox: number; oy: number; side: number; kind: number; ph: number; rank: number }
interface Flock { birds: Bird[]; t: number }
interface Feather { bird: Bird; shed: number; vx: number; vy: number; spin: number; ph: number }
interface Fall { feathers: Feather[]; t: number }

export default defineEffect({
  id: 'poison.parrots',
  title: 'Macaw flock',
  category: 'poison',
  kind: 'flock',
  objects: ['snag'],
  use: 'A tight flock of red and blue macaws crosses the clearing, splits around a dead snag and joins again, over and over until stopped. Play it across a jungle gap, the snag in the middle.',
  find: {
    en: ['macaws', 'parrots', 'flock', 'birds', 'tropical birds', 'jungle', 'rainforest', 'birds flying', 'split flock', 'snag'],
    zh: ['金刚鹦鹉', '鹦鹉', '鸟群', '热带鸟', '雨林', '丛林', '飞鸟'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.2,
  release: 0.5,
  extent: 3,
  center: [0, 0.7],
  extentMax: 5,
  params: {
    flock: { default: 12, min: 4, max: 24, about: 'Birds in the flock. Rounded to a whole number.' },
    split: { default: 35, min: 10, max: 55, about: 'Angle in degrees the two streams leave the line of flight at the snag: small barely parts, large flings them wide.' },
    rejoin: { default: 2, min: 1.2, max: 3, about: 'Half the length, in units, over which the streams are apart: short is a quick fork, long a wide detour round the snag.' },
    knot: { default: 0.5, min: 0.25, max: 0.95, about: 'How loose the flock is, in units: small is one tight knot, large a straggling crowd.' },
    size: { default: 1.2, min: 0.7, max: 2.2, about: 'Size of each bird.' },
    flap: { default: 4.5, min: 2.5, max: 7, about: 'Wingbeats per second.' },
    height: { default: 1.1, min: 0.3, max: 2, about: 'How high the flock flies, in units above the foot of the snag.' },
    snag: { default: 2.6, min: 1.6, max: 3.6, about: 'Height of the dead snag, in units.' },
    feathers: { default: 8, min: 0, max: 24, about: 'Feathers shed on each crossing; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    scarlet: {
      about: 'Scarlet macaws only: warm reds and golds, a little looser.',
      colors: ['#e0261d', '#f2b01e', '#ff7a2a', '#fff0c8'],
      params: { knot: 0.6, flock: 10 },
    },
    budgies: {
      about: 'A swarm of small green and yellow budgerigars in a tight, quick-winged cloud.',
      colors: ['#7ed321', '#ffe033', '#2fb85a', '#fffbe0'],
      params: { flock: 24, size: 1, flap: 7, knot: 0.35, feathers: 3 },
    },
    toucans: {
      about: 'A few big toucans, black with orange, flapping slowly and splitting wide.',
      colors: ['#ff8a00', '#2b2b2b', '#ffd23f', '#fff6dc'],
      params: { flock: 5, size: 2, flap: 2.8, split: 50, rejoin: 2.6 },
    },
    scatter: {
      about: 'Startled birds: a wide, loose scatter that does not rejoin tightly and sheds feathers.',
      params: { knot: 0.9, split: 55, rejoin: 3, feathers: 22, flap: 6 },
    },
    rainbowBurst: {
      about: 'A dense rainbow flock bursting wide apart round the snag with a shower of feathers.',
      colors: ['#ff3b30', '#28c7ff', '#ffd23f', '#fff4d6'],
      params: { flock: 22, size: 1.05, split: 55, rejoin: 1.2, knot: 0.85, flap: 6.2, height: 1.3, feathers: 24 },
    },
  },
  build(fx) {
    const n = Math.round(fx.p.flock);
    const knot = fx.p.knot;
    const sz = fx.p.size;
    const y0 = GROUND + fx.p.height;
    const xs = fx.p.rejoin;
    const amp = (2 * xs * Math.tan((fx.p.split * Math.PI) / 180)) / Math.PI;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;

    /** How far apart the two streams are at x: 0 outside the zone, rising to the most at the snag, back to 0. */
    const apart = (x: number): number => {
      const k = (x + xs) / (2 * xs);
      return k > 0 && k < 1 ? amp * Math.sin(Math.PI * k) ** 2 : 0;
    };
    /** Where a bird is, in units, seconds into the crossing (x, y, and 3D depth z). */
    const place = (b: Bird, tp: number): readonly [number, number, number] => {
      const xc = -(VIEW + PAD) + 2 * (VIEW + PAD) * (tp / PERIOD);
      const x = xc + b.ox + 0.1 * knot * Math.sin(1.3 * tp + b.ph * 6.2831853);
      const split = apart(x);
      const y = y0 + 0.25 * Math.sin(0.7 * x) + b.oy + b.side * split + 0.06 * Math.sin(3 * tp + b.ph * 6.2831853);
      const z = (b.rank - 0.5) * 2.4 * knot + b.side * (0.28 * knot + 0.68 * split) + 0.16 * Math.sin(2.4 * tp + b.ph * 6.2831853);
      return [x, y, z];
    };
    /** 1 inside the clearing, 0 at and past its edge, so birds come and go at the sides without a pop. */
    const inView = (x: number): number => ease.smooth(clamp01((VIEW - Math.abs(x)) / 0.9));
    const phaseOf = (t: number): number => ((t % PERIOD) + PERIOD) % PERIOD;
    const newBird = (i: number, rng: { range(a: number, b: number): number; next(): number }): Bird => ({
      ox: -knot * rng.range(0, 1.7) + 0.2 * knot, oy: rng.range(-0.55, 0.55) * knot, side: i % 2 === 0 ? -1 : 1,
      kind: Math.floor(i / 2) % 2, ph: rng.next(), rank: rng.next(),
    });
    const bodyRole = (kind: number): Role => (kind === 0 ? 'primary' : 'accent');
    const wingRole = (kind: number): Role => (kind === 0 ? 'accent' : 'primary');

    // ---- the snag, behind the birds
    const half = fx.p.snag / 2;
    fx.shape(deadSnag, {
      name: 'snag', pos: [0, GROUND + half - 0.12, 0], facing: 'upright', size: [1.1, half], color: 'secondary', color2: 'accent', alpha: 1, glow: 0,
      p: { lean: 0.15, branches: 4, thick: 1 },
      close: { size: (e) => 1 - ease.in(e) },
    });

    // ---- the birds: placed from the clock alone, so a seek or a restyle lands exactly where a play would be.
    const drawBird = (b: Bird, tp: number, pen: Pen, floorY: number): void => {
      const [x, yFree, z] = place(b, tp);
      const y = Math.max(floorY, yFree);
      const [x1, y1, z1] = place(b, tp + 0.03);
      const [x0, y0b, z0] = place(b, tp - 0.03);
      const k = inView(x) * sz;
      if (k >= 0.05) {
        const head = Math.atan2(y1 - y0b, x1 - x0);
        const hx = Math.cos(head);
        const hy = Math.sin(head);
        const dz = (z1 - z0) / Math.max(0.02, Math.hypot(x1 - x0, y1 - y0b, z1 - z0));
        const flapPhase = Math.sin(6.2831853 * (fx.p.flap * tp + b.ph));
        const wing = head + 1.9 * flapPhase;
        const wx = Math.cos(wing);
        const wy = Math.sin(wing);
        const wingZ = 0.22 * k * flapPhase;
        pen.mark({ x: x - 0.3 * k * hx, y: y - 0.3 * k * hy, z: z - 0.12 * k * dz, size: 0.05 * k, aspect: 4, rot: head, sprite: 'streak', color: 'secondary', alpha: 1, glow: 0, rand: b.ph });
        pen.mark({ x: x + 0.27 * k * wx, y: y + 0.27 * k * wy, z: z + wingZ, size: 0.085 * k, aspect: 2.5, rot: wing, sprite: 'petal', color: wingRole(b.kind), alpha: 1, glow: 0, rand: b.ph });
        pen.mark({ x, y, z, size: 0.11 * k, aspect: 1.9, rot: head, sprite: 'disc', color: bodyRole(b.kind), alpha: 1, glow: 0, rand: b.ph });
        pen.mark({ x: x + 0.2 * k * hx, y: y + 0.2 * k * hy, z: z + 0.08 * k * dz, size: 0.065 * k, sprite: 'disc', color: 'core', alpha: 1, glow: 0, rand: b.ph });
      }
    };
    fx.sim<Flock>({
      name: 'birds',
      facing: 'upright',
      init: (rng) => {
        const birds: Bird[] = [];
        for (let i = 0; i < n; i += 1) birds.push(newBird(i, rng));
        return { birds, t: 0 };
      },
      step: (s, _dt, t) => {
        s.t = t;
      },
      draw: (s, pen, _t, io: SimIo) => {
        const tp = phaseOf(s.t);
        for (const b of s.birds) {
          if (b.rank <= io.density) drawBird(b, tp, pen, io.floor ? io.floor.y : -Infinity);
        }
      },
    });

    // ---- feathers shed from the flock, drifting down under the game's gravity and wind
    const dropping = Math.round(fx.p.feathers);
    if (dropping > 0) {
      fx.sim<Fall>({
        name: 'feathers',
        facing: 'upright',
        init: (rng) => {
          const feathers: Feather[] = [];
          for (let i = 0; i < dropping; i += 1) {
            const bird = newBird(i, rng);
            bird.ox = rng.range(-1.2, 0.2) * knot * 1.5;
            feathers.push({ bird, shed: rng.range(0.15, 0.85) * PERIOD, vx: rng.range(-0.3, 0.2), vy: rng.range(-0.1, 0.4), spin: rng.range(-3, 3), ph: rng.next() });
          }
          return { feathers, t: 0 };
        },
        step: (s, _dt, t) => {
          s.t = t;
        },
        draw: (s, pen, _t, io: SimIo) => {
          const tp = phaseOf(s.t);
          for (const f of s.feathers) {
            const age = (((tp - f.shed) % PERIOD) + PERIOD) % PERIOD;
            if (age < FEATHER_LIFE && f.bird.rank <= io.density) {
              const [px, py, pz] = place(f.bird, f.shed);
              const sway = 0.14 * Math.sin(5 * age + f.ph * 6.2831853);
              const swayZ = 0.18 * Math.cos(4.1 * age + f.ph * 6.2831853) + (f.ph - 0.5) * 0.35 * age;
              const x = px + f.vx * age + sway + 0.5 * io.wind * age * age;
              const yRaw = py + f.vy * age - 0.5 * 0.7 * io.gravity * age * age;
              const y = io.floor ? Math.max(io.floor.y, yRaw) : yRaw;
              const z = pz + swayZ;
              const life = age / FEATHER_LIFE;
              const grow = clamp01(age / 0.1);
              const out = flat ? 1 - ease.in(clamp01((life - 0.6) / 0.4)) : 1 - 0.3 * life;
              const alpha = flat ? 1 : grow * (1 - ease.in(clamp01((life - 0.5) / 0.5)));
              const size = 0.075 * sz * (0.8 + 0.4 * f.ph) * out * grow * inView(x);
              if (size > 0.012 && alpha > 0.03) {
                pen.mark({
                  x, y, z, size, aspect: 2.4, rot: f.spin * age + sway * 3, sprite: 'petal', color: f.bird.kind === 0 ? 'primary' : 'accent',
                  alpha, glow: soft ? 0.3 : 0, rand: f.ph,
                });
              }
            }
          }
        },
      });
    }

    fx.sound('whoosh', { volume: 0.3 });
  },
});
