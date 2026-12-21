import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { baboonShadows, baboonWalk, roadCrossing } from '../../shapes/baboon-crossing.ts';

/** Total play length in seconds: a whole number of drawings at 12 and 15 a second. */
const DURATION = 8;
const TAU = Math.PI * 2;
/** Quad width over height of a baboon shape, and the uv height its figure fills (feet at -0.92 to ruff top ~0.58). */
const ASPECT = 1.5;
const FIG_H = 1.5;
/** The figure's feet sit this many uv units below the quad centre (the shader draws them at uv.y = -0.86). */
const FOOT_Y = 0.86;
/** Adult baboon height in units at size 1 and intensity 1. */
const BASE_H = 1.32;
/** Half-length of the road quad, and the half-depth of the ground shadow quad. */
const ROAD_HALF_X = 3.75;
const SHADOW_HALF_Y = 1.35;
/** Where a baboon's centre enters and leaves the road, along x. */
const X_START = -3.5;
const X_END = 3.5;
const SPAN = X_END - X_START;
/** Raw adult walking speed in units per second, before the schedule is fitted to the play length. */
const BASE_V = 2.0;
/** How much extra gap the youngsters start with, and how much faster each one walks than the adults. */
const OPEN_GAP = 0.55;
const YOUNG_SPEED = 0.14;
/** Height of a youngster over an adult. */
const YOUNG_H = 0.66;
/** Seconds the shadow and baboon layers fade in and out over their own crossing. */
const FADE = keys([0, 0], [0.05, 1], [0.92, 1], [1, 0]);

type Params = 'troop' | 'spacing' | 'size' | 'stride' | 'tail' | 'hunch' | 'young' | 'dust' | 'roadWidth';

interface Walker {
  /** Start and length of this walker's crossing, in seconds of the play. */
  at: number;
  dur: number;
  /** Quad half-height of the figure. */
  hh: number;
  young: boolean;
  /** Walk cycles over the whole road. */
  cycles: number;
  /** Starting gait angle, seeded. */
  phase: number;
}

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  r: number;
}

interface DustState {
  acc: number;
  puffs: Puff[];
}

/** The column's crossing schedule: adults in single file, youngsters faster behind them so the gap closes. */
function schedule(fx: Fx<Params>): { walkers: Walker[]; gap: number; hhA: number; hhY: number; fit: number; k: number } {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(p.troop));
  const young = Math.max(0, Math.min(2, n - 1, Math.round(p.young)));
  const adults = n - young;
  const H = BASE_H * p.size * k;
  const hhA = H / FIG_H;
  const hhY = (H * YOUNG_H) / FIG_H;
  const gap = p.spacing * H * 1.5;
  const durA = SPAN / BASE_V;
  const raw: { at: number; dur: number; hh: number; young: boolean }[] = [];
  for (let i = 0; i < adults; i += 1) raw.push({ at: (i * gap) / BASE_V, dur: durA, hh: hhA, young: false });
  const exitA = ((adults - 1) * gap) / BASE_V + durA;
  for (let j = 1; j <= young; j += 1) {
    const vj = BASE_V * (1 + YOUNG_SPEED * j);
    const duj = SPAN / vj;
    const atj = exitA - (SPAN - j * gap) / vj;
    raw.push({ at: atj, dur: duj, hh: hhY, young: true });
  }
  const rawMax = Math.max(...raw.map((w) => w.at + w.dur), 0.001);
  const fit = (DURATION - 0.22) / rawMax;
  const walkers: Walker[] = raw.map((w) => ({
    at: Math.max(0, w.at * fit),
    dur: w.dur * fit,
    hh: w.hh,
    young: w.young,
    cycles: SPAN / (0.85 * (w.hh * FIG_H) * p.stride) / fit,
    phase: fx.rand.range(0, TAU),
  }));
  return { walkers, gap, hhA, hhY, fit, k };
}

export default defineEffect({
  id: 'ambient.baboon-crossing-column',
  title: 'Baboon crossing column',
  category: 'ambient',
  use: 'Place on a stretch of open road in a savanna or wildlife scene when a troop of baboons should file across the road in a long grey column, with the youngsters sprinting to close the gap.',
  find: {
    en: ['baboons file across road', 'baboons crossing road', 'baboon troop', 'baboon column', 'primate column', 'monkeys walking across road', 'apes walking single file', 'savanna road crossing'],
    zh: ['狒狒过马路', '狒狒群', '狒狒列队', '猴群过马路', '动物单列过路', '草原公路'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 5.3,
  kind: 'figure',
  objects: ['road'],
  source: 'elephants-bears/baboon-crossing-column',
  params: {
    troop: { default: 6, min: 3, max: 8, about: 'Baboons in the column, leaders first and youngsters last. Rounded to a whole number.' },
    spacing: { default: 1, min: 0.85, max: 1.4, about: 'Gap from one baboon to the next, in body lengths: 0.85 a tight file, 1.4 a loose column.' },
    size: { default: 1, min: 0.78, max: 1.25, about: 'Height of the adult baboons in units: 0.78 a small troop far off, 1.25 a close, heavy troop.' },
    stride: { default: 1, min: 0.62, max: 1.38, about: 'Length and swing of each walking stride: 0.62 short shuffling steps, 1.38 long swinging strides.' },
    tail: { default: 1, min: 0.55, max: 1.35, about: 'Length of the baboons\' tails: 0.55 short tails, 1.35 long trailing tails.' },
    hunch: { default: 0.55, min: 0, max: 1, about: 'How hunched the shoulders are: 0 a low back, 1 a high shaggy shoulder hump.' },
    young: { default: 1, min: 0, max: 2, about: 'Youngsters trailing at the back of the column that sprint to close the gap; 0 for none.' },
    dust: { default: 0.65, min: 0, max: 1, about: 'How much dust and grit the feet kick up; 0 for none.' },
    roadWidth: { default: 1.9, min: 1.4, max: 2.6, about: 'Width of the road strip in units, from a narrow lane to a broad road.' },
  },
  variants: {
    dusk: {
      about: 'A warm evening crossing: an amber column in a loose file, with a long low dust haze.',
      colors: ['#ffb257', '#b34a1f', '#ffe6a3'],
      params: { spacing: 1.25, stride: 0.85, dust: 0.9, hunch: 0.7 },
    },
    loneMale: {
      about: 'Three heavy old males in a sparse file, long tails and only a little dust.',
      colors: ['#cbb9a2', '#6e5c4a', '#efe3c8'],
      params: { troop: 3, spacing: 1.35, size: 1.2, tail: 1.3, young: 0, dust: 0.3, stride: 0.8 },
    },
    scramble: {
      about: 'A crowded, hurried file of eight with two youngsters sprinting through thick dust.',
      params: { troop: 8, spacing: 0.86, young: 2, stride: 1.35, dust: 1, size: 0.9 },
    },
    night: {
      about: 'A moonless crossing: a slate-blue column sliding past in heavy dust without ground shadows.',
      colors: ['#3c4a7a', '#1c2340', '#8ea2d8'],
      params: { dust: 0.95, spacing: 1.05, hunch: 0.85 },
      parts: { shadows: { off: true } },
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const { walkers, gap, hhA, hhY, fit } = schedule(fx);
    const roadHalfY = p.roadWidth * 0.55;

    // 1. The road itself, lying on the ground in 3D: mottled asphalt, wheel tracks, gravel verges and a dashed line.
    fx.shape(roadCrossing, {
      name: 'road', space: 'ground', pos: [0, 0], size: [ROAD_HALF_X, roadHalfY], dur: DURATION,
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: keys([0, 1], [0.88, 1], [1, 0]),
      glow: soft ? 0.1 : 0.03, p: { wear: 0.55 + 0.35 * p.dust },
    });

    // 2. Ground shadows for the whole column, one ellipse per walker following its crossing.
    const shadowRole: Role = fx.recoloured('shadows') ? 'secondary' : 'dark';
    fx.shape(baboonShadows, {
      name: 'shadows', space: 'ground', pos: [0, 0], size: [ROAD_HALF_X, SHADOW_HALF_Y], dur: DURATION - 0.25,
      color: shadowRole, color2: shadowRole, color3: 'accent', glow: 0,
      p: {
        dur: DURATION - 0.25, start: X_START, end: X_END, vA: BASE_V, fit, gap, open: OPEN_GAP,
        adults: walkers.filter((w) => !w.young).length, young: walkers.filter((w) => w.young).length,
        hhA, hhY, halfX: ROAD_HALF_X, halfY: SHADOW_HALF_Y, vYoung: YOUNG_SPEED,
      },
    });

    // 3. The walking baboons: one figure per walker, its own fade-in at the left verge and fade-out at the right.
    for (const w of walkers) {
      fx.shape(baboonWalk, {
        name: 'baboons', at: w.at, dur: w.dur, pos: (u): Vec2 => [X_START + SPAN * u, FOOT_Y * w.hh],
        size: [w.hh * ASPECT, w.hh], color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: FADE, glow: soft ? 0.1 : 0.02,
        p: {
          phase: (u) => w.phase + TAU * w.cycles * u, stride: p.stride, tail: p.tail, hunch: p.hunch,
          sprint: w.young ? 1 : 0.12,
        },
      });
    }

    // 4. Kicked-up dust: stepped puffs raised at the walkers' feet in 3D, drifting with the game's gravity and wind.
    const dustAmt = p.dust;
    if (dustAmt > 0) {
      const spawnUntil = DURATION - 1.25;
      fx.sim<DustState>({
        name: 'dust',
        init: () => ({ acc: 0, puffs: [] }),
        step: (s, dt, t, rng, io) => {
          const groundY = Math.max(0, io.floor?.y ?? 0) + 0.03;
          for (let i = s.puffs.length - 1; i >= 0; i -= 1) {
            const pf = s.puffs[i]!;
            pf.age += dt;
            if (pf.age >= pf.life) {
              s.puffs.splice(i, 1);
            } else {
              pf.vx += (io.wind - 0.9 * pf.vx) * dt;
              pf.vy += (-0.55 * io.gravity - 0.9 * pf.vy) * dt;
              pf.x += pf.vx * dt;
              pf.y += pf.vy * dt;
              if (pf.y < groundY) { pf.y = groundY; pf.vy = 0; pf.vx *= 0.9; }
            }
          }
          if (io.stopped || t > spawnUntil) return;
          const active: { x: number; hh: number }[] = [];
          for (const w of walkers) {
            const u = (t - w.at) / w.dur;
            if (u > 0.05 && u < 0.92) active.push({ x: X_START + SPAN * u, hh: w.hh });
          }
          if (active.length === 0) { s.acc = Math.min(s.acc, 1); return; }
          s.acc += dustAmt * 52 * io.intensity * io.density * dt;
          while (s.acc >= 1) {
            s.acc -= 1;
            const w = active[rng.int(active.length)] ?? active[0]!;
            const figure = w.hh * FIG_H;
            const r = rng.next();
            s.puffs.push({
              x: w.x - 0.12 + rng.range(-0.2, 0.2),
              y: 0.03 + rng.range(0, 0.05),
              z: rng.range(-0.24, 0.24),
              vx: rng.range(-0.24, 0.1),
              vy: rng.range(0.1, 0.4),
              age: 0,
              life: rng.range(0.8, 1.2),
              size: rng.range(0.14, 0.24) * (figure / BASE_H),
              r,
            });
          }
        },
        draw: (s, pen) => {
          for (const pf of s.puffs) {
            const u = pf.age / pf.life;
            if (u < 1 && u >= 0) {
              const out = 1 - u;
              const grow = 0.55 + Math.sqrt(u);
              const size = flat ? pf.size * grow * Math.pow(out, 0.8) : pf.size * grow;
              const alpha = flat ? 1 : 0.58 * Math.min(1, u / 0.1) * Math.pow(out, 1.35);
              const color: Role = pf.r < 0.36 ? 'secondary' : pf.r < 0.76 ? 'primary' : 'accent';
              pen.mark({
                x: pf.x, y: pf.y, z: pf.z, size, sprite: 'puff', color, alpha,
                rot: pf.r * TAU, aspect: 1.1 + 0.5 * ((pf.r * 7.3) % 1), glow: soft ? 0.28 : 0.02, rand: pf.r,
              });
            }
          }
        },
      });

      // 5. Grit clods: real 3D chunks kicked up by the last walker, tumbling and settling onto the road.
      const kicker = walkers[walkers.length - 1]!;
      const xKick = 0.35;
      const tKick = kicker.at + kicker.dur * ((xKick - X_START) / SPAN);
      fx.mesh({
        name: 'dust', geometry: 'chunks', count: Math.max(1, Math.round(9 * fx.intensity)), at: tKick, dur: 0.75,
        pos: [xKick, 0.06, 0.04], size: (u) => 0.085 * k * (kicker.young ? 1.15 : 0.85) * (1 - 0.85 * u),
        speed: 1.5, lift: 2.4, gravity: 8.5, drag: 0.7, spin: 10, variation: 0.55,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: soft ? 0.25 : 0.1,
        erode: (u) => clamp01((u - 0.6) / 0.4), fallback: 'none',
      });
    }

    // Footfalls: a slow tread with a lighter step between.
    for (let i = 0; i < 6; i += 1) {
      fx.sound('step', { at: 0.35 + i * 1.2, volume: i % 2 === 0 ? 0.28 : 0.2, pitch: i % 2 === 0 ? 0.92 : 1.05 });
    }
  },
});
