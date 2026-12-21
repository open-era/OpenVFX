import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dustWake, flockShadows, flockSheep, sheepdogRun } from '../../shapes/sheepdog-flock-dust.ts';

type Params =
  | 'flock'
  | 'sheepSize'
  | 'spread'
  | 'orbit'
  | 'dogSize'
  | 'dust'
  | 'puffSize'
  | 'motes'
  | 'trail';

/** Whole loop in seconds: 45 drawings at 15 fps and 36 at 12 fps, and every particle life divides it. */
const PERIOD = 3;
const RELEASE = 0.6;
const ATTACK = 0.15;
/** Bounds of the dog's gallop per lap: a whole number so the stride wraps cleanly at the seam. */
const STRIDES = 8;
/** Height of the dog's paws above the floor at the near and the far side of the circuit. */
const FEET_BASE = 0.13;
const FEET_RISE = 0.085;
/** Sheep quad geometry relative to one sheep's unit size. */
const SHEEP_HALF_W = 0.50;
const SHEEP_HALF_H = 0.52;
const SHEEP_FEET = 0.46;
/** Dog quad geometry relative to one dog's unit size: paws at uv.y = -0.88. */
const DOG_HALF = 0.37;
const DOG_FEET = 0.88;

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  seed: number;
  rot: number;
  spin: number;
  grain: boolean;
}

interface DustState {
  puffs: Puff[];
  acc: number;
}

const clampRange = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Shared builder for the full play and the reduced-motion one, so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { flock, sheepSize, spread, orbit, dogSize, dust, puffSize, motes, trail } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = clampRange(Math.round(flock), 2, 6);
  const ss = sheepSize * k;
  const spacing = spread * ss;
  const clusterW = SHEEP_HALF_W * ss + ((n - 1) / 2) * spacing;
  const R = clusterW + orbit * ss;
  const phase0 = fx.rand.angle();
  const trailSeed = fx.rand.range(0, TAU);
  const dsBase = dogSize * k;
  const trailSpan = trail * 2.6;
  const ry = FEET_RISE;
  const cy = FEET_BASE + 0.014;

  const theta = (u: number): number => phase0 + TAU * u;
  const gait = (u: number): number => TAU * STRIDES * u;
  const bounce = (u: number): number => 0.028 * (0.5 + 0.5 * Math.sin(gait(u) + 0.35)) * (calm ? 0.45 : 1);
  const dogFeet = (u: number): number => FEET_BASE + FEET_RISE * Math.sin(theta(u)) + bounce(u);
  const dogSc = (u: number): number => dsBase * (1.0 - 0.10 * Math.sin(theta(u)));
  const dogX = (u: number): number => R * Math.cos(theta(u));
  const dogPos = (u: number): Vec2 => [dogX(u), dogFeet(u) + DOG_FEET * DOG_HALF * dogSc(u)];

  const shut = { size: (u: number): number => Math.max(0, 1 - u * 2.2) ** 2 };
  const wakeShut = {
    size: (u: number): number => Math.max(0, 1 - Math.max(0, (u - 0.3) / 0.65)) ** 2,
    p: { thick: (u: number): number => Math.max(0, 1 - u / 0.55) },
  };

  // ---- 1. Contact shadows pooled on the floor under the huddled flock (`shadows`).
  const Ws = clusterW + 0.48 * ss;
  const Hs = 0.50 * ss;
  const meanS = (Ws + Hs) / 2;
  fx.shape(flockShadows, {
    name: 'shadows', space: 'ground', pos: [0, 0], size: [Ws, Hs],
    color: 'dark', color2: 'dark', glow: 0, alpha: 0.5,
    p: { count: n, size: ss / meanS, spacing: spacing / meanS },
    close: shut,
  });

  // ---- 2. The dog's contact shadow travelling with it on the floor (`shadows`).
  fx.shape(disc, {
    name: 'shadows', space: 'ground',
    pos: (u): Vec2 => [dogX(u), 0.045 + 0.5 * dogFeet(u)],
    size: [(u): number => 0.30 * dogSc(u), (u): number => 0.085 * dogSc(u)],
    color: 'dark', color2: 'dark', glow: 0, alpha: 0.36,
    p: { radius: 0.86, hole: -0.2, bloom: 0 },
    close: shut,
  });

  // ---- 3. Dust wake and paw prints circling the flock on the floor (`dustTrail`).
  const Wt = R + 0.80 * k;
  const Ht = ry + 0.95 * k;
  const meanT = (Wt + Ht) / 2;
  fx.shape(dustWake, {
    name: 'dustTrail', space: 'ground', pos: [0, cy], size: [Wt, Ht],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.4,
    p: {
      rx: R / meanT, ry: ry / meanT, thick: (0.21 * k) / meanT,
      phase: (u: number): number => theta(u), arc: trailSpan, seed: trailSeed,
    },
    close: wakeShut,
  });

  // ---- 4. The sheepdog on the far half of its circuit, behind the flock (`sheepdog`).
  const dogSizeCurve = (u: number): number => DOG_HALF * dogSc(u) * (Math.sin(theta(u)) >= 0 ? 1 : 0);
  fx.shape(sheepdogRun, {
    name: 'sheepdog', pos: dogPos, size: dogSizeCurve,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
    p: {
      stride: (u: number): number => gait(u),
      face: (u: number): number => (Math.sin(theta(u)) < 0 ? 1 : -1),
      calm: calm ? 1 : 0,
    },
    close: shut,
  });

  // ---- 5. The huddled flock of sheep standing on the pasture (`sheep`).
  const Wf = clusterW + 0.16 * ss;
  const Hf = SHEEP_HALF_H * ss;
  const meanF = (Wf + Hf) / 2;
  fx.shape(flockSheep, {
    name: 'sheep', pos: [0, SHEEP_FEET * ss], size: [Wf, Hf],
    color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
    p: { count: n, size: ss / meanF, spacing: spacing / meanF, calm: calm ? 1 : 0 },
    close: shut,
  });

  // ---- 6. The sheepdog on the near half of its circuit, in front of the flock (`sheepdog`).
  const dogFrontSize = (u: number): number => DOG_HALF * dogSc(u) * (Math.sin(theta(u)) < 0 ? 1 : 0);
  fx.shape(sheepdogRun, {
    name: 'sheepdog', pos: dogPos, size: dogFrontSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
    p: {
      stride: (u: number): number => gait(u),
      face: (u: number): number => (Math.sin(theta(u)) < 0 ? 1 : -1),
      calm: calm ? 1 : 0,
    },
    close: shut,
  });

  // ---- 7. Dust puffs kicked up from the paws, trailing in three dimensions around the circuit (`pawDust`).
  fx.sim<DustState>({
    name: 'pawDust',
    init: (): DustState => ({ puffs: [], acc: 0 }),
    step(state, dt, t, rng, io): void {
      if (!io.stopped) {
        const rate = dust * io.intensity * io.density * (calm ? 0.5 : 1);
        state.acc += rate * dt;
        let guard = 0;
        while (state.acc >= 1 && guard < 16) {
          state.acc -= 1;
          guard += 1;
          const u = ((t / PERIOD - 0.015) % 1 + 1) % 1;
          const th = phase0 + TAU * u;
          const gaitT = TAU * STRIDES * u;
          const feet = FEET_BASE + FEET_RISE * Math.sin(th)
            + 0.028 * (0.5 + 0.5 * Math.sin(gaitT + 0.35)) * (calm ? 0.45 : 1);
          const x0 = R * Math.cos(th);
          const tx0 = -R * Math.sin(th);
          const ty0 = FEET_RISE * Math.cos(th);
          const tl = Math.hypot(tx0, ty0) || 1;
          const tx = tx0 / tl;
          const ty = ty0 / tl;
          const nx = -ty;
          const ny = tx;
          const side = rng.sign();
          const grain = rng.next() < 0.22;
          const along = rng.range(-0.05, 0.05);
          const px = x0 + tx * along + nx * side * (grain ? 0.03 : 0.05);
          const py = Math.max(0.02, feet + 0.02 + ty * along + ny * side * 0.02);
          const pz = rng.range(-0.07, 0.07);
          const out = x0 >= 0 ? 1 : -1;
          const kick = (grain ? 1.3 : 0.55) * (calm ? 0.55 : 1);
          const life = grain ? rng.range(0.24, 0.42) : rng.range(0.45, 0.9);
          state.puffs.push({
            x: px, y: py, z: pz,
            vx: -tx * rng.range(0.25, 0.9) * kick + out * rng.range(0.06, 0.38),
            vy: rng.range(grain ? 0.35 : 0.16, grain ? 0.95 : 0.58) * (calm ? 0.6 : 1),
            vz: rng.range(-0.42, 0.42),
            age: 0,
            life: Math.min(life, PERIOD),
            size: (grain ? rng.range(0.04, 0.075) : rng.range(0.14, 0.28)) * puffSize * k * (calm ? 0.9 : 1),
            seed: rng.next(),
            rot: rng.angle(),
            spin: rng.range(-1.4, 1.4),
            grain,
          });
        }
      }
      const floorY = io.floor ? io.floor.y : 0;
      const decay = Math.exp(-2.3 * dt);
      const grav = 0.5 * io.gravity;
      for (let i = state.puffs.length - 1; i >= 0; i -= 1) {
        const p = state.puffs[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          state.puffs.splice(i, 1);
        } else {
          p.vx = (p.vx + io.wind * dt) * decay;
          p.vy = (p.vy - grav * dt) * decay;
          p.vz *= decay;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (p.y < floorY + 0.015) {
            p.y = floorY + 0.015;
            p.vy = Math.max(0, p.vy) * 0.2;
          }
        }
      }
    },
    draw(state, pen): void {
      const soft = fx.look.edge > 0.2;
      for (const p of state.puffs) {
        const u = Math.min(1, p.age / p.life);
        const grow = 0.55 + 0.45 * Math.min(1, u / 0.3);
        const shrink = Math.max(0, 1 - Math.max(0, (u - 0.42) / 0.58));
        const size = p.size * grow * shrink * shrink;
        if (size > 0.004) {
          const fadeIn = Math.min(1, u / 0.12);
          const alpha = soft ? fadeIn * (0.95 - 0.40 * u) : 1;
          const role: Role = p.grain
            ? (u < 0.55 ? 'accent' : 'primary')
            : (u < 0.45 ? (p.seed > 0.55 ? 'core' : 'primary') : u < 0.76 ? 'primary' : 'secondary');
          pen.mark({
            x: p.x, y: p.y, z: p.z, size, sprite: p.grain ? 'mote' : 'puff', color: role,
            alpha, rot: p.rot + p.spin * p.age, aspect: p.grain ? 1.4 : 1.0,
            glow: soft ? (p.grain ? 0.72 : 0.58) : 0.06,
          });
        }
      }
    },
  });

  // ---- 8. Fine dust motes hanging in the air around the flock in three dimensions (`motes`).
  fx.field({
    name: 'motes', sprite: 'mote', space: 'ground',
    rate: motes * fx.intensity,
    life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, 0.15, 0.55 * k], w: 3.3 * k, h: 1.9 * k, d: 0.9 * k },
    speed: [0.03, 0.15], gravity: 0, gravityZ: -0.16, drag: 0.4,
    flow: { strength: 0.18, scale: 0.8, scroll: 0.5, z: 0.08 },
    size: [0.042 * k, 0.09 * k], sizeOver: keys([0, 0.32], [0.24, 1], [0.75, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
    spin: [-0.9, 0.9],
    color: ['core', 'primary', 'accent'], glow: 0.55,
    close: { size: keys([0, 1], [0.3, 0]), alpha: keys([0, 1], [0.35, 1], [0.55, 0]) },
  });

  // Pasture wind under the paw beats of the gallop.
  fx.sound('wind', { loop: true, volume: 0.15, pitch: 0.9 });
  for (let beat = 0; beat < STRIDES; beat += 1) {
    fx.sound('step', {
      at: ((beat + 0.6) / STRIDES) * PERIOD,
      volume: 0.09,
      pitch: (beat % 2 === 0 ? 1.26 : 1.44) * fx.rand.range(0.95, 1.05),
    });
  }
}

export default defineEffect({
  id: 'nature.sheepdog-flock-dust',
  title: 'Sheepdog herding a flock',
  category: 'nature',
  use: 'Play over a flock of sheep on a pasture or farmyard while a sheepdog circles them, kicking up a trail of dust from its paws.',
  find: {
    en: [
      'sheepdog circling sheep in dust',
      'dog herding flock with paw dust',
      'sheepdog running around sheep',
      'herding dog trailing dust',
      'farm dog circling a flock',
    ],
    zh: ['牧羊犬绕羊群奔跑扬尘', '牧羊犬赶羊', '狗绕羊群转圈尘土', '牧羊犬与羊群', '羊群被牧羊犬驱赶'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.25,
  extentMax: 3.5,
  center: [0, 0.35],
  kind: 'trail',
  objects: ['sheep', 'sheepdog'],
  params: {
    flock: { default: 4, min: 2, max: 6, about: 'Number of sheep huddled in the flock, rounded to a whole number.' },
    sheepSize: { default: 1, min: 0.78, max: 1.12, about: 'Size of each sheep in the flock.' },
    spread: { default: 0.46, min: 0.34, max: 0.52, about: 'Spacing between neighbouring sheep in the huddle.' },
    orbit: { default: 0.42, min: 0.26, max: 0.52, about: 'Gap between the edge of the flock and the dog’s circuit.' },
    dogSize: { default: 1, min: 0.76, max: 1.24, about: 'Size of the circling sheepdog.' },
    dust: { default: 34, min: 12, max: 56, about: 'Dust puffs kicked up per second by the dog’s paws.' },
    puffSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of each dust puff.' },
    motes: { default: 16, min: 4, max: 32, about: 'Fine dust motes drifting in the air around the flock per second.' },
    trail: { default: 1, min: 0.45, max: 1.5, about: 'Length of the dusty trail and paw prints left behind the dog.' },
  },
  variants: {
    puppy: {
      about: 'A small eager pup circles a tight flock in quick bounds, kicking up a thick cloud of dust.',
      params: { dogSize: 0.76, orbit: 0.30, dust: 48, puffSize: 1.18, motes: 18 },
      speed: 1.25,
    },
    bigFlock: {
      about: 'Six big sheep huddle while a tall patient dog trots a wide slow circuit with a long dust trail.',
      params: { flock: 6, sheepSize: 1.08, spread: 0.52, orbit: 0.50, dogSize: 1.18, trail: 1.4, motes: 22 },
      speed: 0.8,
    },
    nightHerd: {
      about: 'A moonlit herding in cold blue light, with only a thin veil of dust around a small flock.',
      colors: ['#6f8cff', '#252b55', '#ffd27a', '#f2f6ff'],
      params: { flock: 3, dust: 16, puffSize: 0.85, motes: 26, trail: 0.8 },
      speed: 0.9,
    },
    dustStorm: {
      about: 'A dry gusty run where the dog whips up a heavy long plume of ochre dust around the flock.',
      colors: ['#d98c45', '#6e3b1c', '#ffcf8a', '#fff3dc'],
      params: { dust: 56, puffSize: 1.42, trail: 1.5, motes: 32, orbit: 0.46 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
