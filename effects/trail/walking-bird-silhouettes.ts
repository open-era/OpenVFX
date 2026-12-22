import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { walkingBird, contactShadow } from '../../shapes/walking-bird-silhouettes.ts';

type Params = 'size' | 'walk' | 'depth' | 'strides' | 'copies' | 'linger' | 'dust' | 'gait';

interface StepPlant {
  /** Seconds from the start of the play when the foot plants. */
  t: number;
  /** Where the foot lands: x along the walk and z toward the viewer. */
  x: number;
  z: number;
  near: boolean;
}

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: Role;
  aspect: number;
}

interface MarksState {
  motes: Mote[];
  planted: boolean[];
}

const DURATION = 3;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, walk, depth, strides, copies, linger, dust, gait } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;

  const half = 0.66 * size * k;
  const baseY = 0.88 * half;
  const W = walk * k * (calm ? 0.32 : 1);
  const D = depth * k;
  const steps = Math.max(2, Math.round(strides));
  const n = Math.max(1, Math.min(8, Math.round(copies)));
  const tEnd = Math.max(0.5, fx.duration - linger);

  // Seeded variation: gait phase, the bow of the path, posture and a small start offset.
  const phase = fx.rand.angle();
  const bow = 0.14 * (fx.rand.next() < 0.5 ? 1 : -1);
  const neck = fx.rand.range(-0.2, 0.2);
  const tail = fx.rand.range(-0.45, 0.45);
  const shift = fx.rand.range(-0.025, 0.025) * W;

  // The walk in space: forward along +x and drifting smoothly in depth, so every silhouette and footprint sits at
  // its own place on the ground plane.
  const xAt = (s: number): number => shift + (s - 0.5) * W;
  const zAt = (s: number): number => D * (0.5 - s + bow * Math.sin(TAU * s));
  // Face normal of an upright silhouette card, turned to follow the path's direction in the floor plane.
  const faceAt = (s: number): [number, number, number] => {
    const slope = D * (-1 + bow * TAU * Math.cos(TAU * s));
    const len = Math.hypot(W, slope);
    return [-slope / len, 0, W / len];
  };
  const faceAvg: [number, number, number] = (() => {
    const len = Math.hypot(W, D);
    return [D / len, 0, W / len];
  })();

  // The foot swing that keeps a planted foot still on the ground as the body moves over it.
  const reach = Math.max(0.06, Math.min(0.42, W / (4 * steps * half)));
  const lift = 0.22 * gait;
  const pulse = (s: number): number => phase + Math.PI * steps * s;
  const bobAt = (p: number): number => -0.032 * gait * Math.cos(2 * p);
  const wingAt = (p: number): number => 0.1 * gait * Math.sin(2 * p);

  // Each footfall, alternating near and far foot, where it plants in world space.
  const plants: StepPlant[] = [];
  const firstPlant = Math.ceil(phase / Math.PI);
  const lastPlant = Math.floor(steps + phase / Math.PI);
  for (let m = firstPlant; m <= lastPlant; m += 1) {
    const s = (m - phase / Math.PI) / steps;
    const near = m % 2 === 0;
    plants.push({
      t: s * tEnd,
      x: xAt(s) + half * ((near ? 0.04 : 0.09) + reach),
      z: zAt(s) + (near ? 0.05 : -0.05) * k,
      near,
    });
  }

  const inCurve = (u: number): number => Math.min(1, u / 0.06);
  const outCurve = (u: number): number => (u < 0.86 ? 1 : Math.max(0, 1 - (u - 0.86) / 0.14));

  // ---- 1. The walking bird itself: an upright silhouette card striding along the path in space.
  fx.shape(walkingBird, {
    name: 'bird',
    dur: tEnd,
    pos: (u) => [xAt(u), baseY, zAt(u)],
    facing: faceAvg,
    size: half,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => inCurve(u) * outCurve(u),
    glow: flat ? 0 : 0.3,
    p: {
      stride: (u) => pulse(u),
      reach,
      lift,
      bob: (u) => bobAt(pulse(u)),
      neck,
      tail,
      wing: (u) => wingAt(pulse(u)),
    },
  });

  // ---- 2. Fading silhouettes left behind at successive positions along the walk. Each copy keeps the exact
  //         walking pose the bird had there, hangs upright in space at its own depth, and fades away.
  for (let i = 0; i < n; i += 1) {
    const s = (i + 0.5) / n;
    const t0 = s * tEnd;
    const p0 = pulse(s);
    const face = faceAt(s);
    fx.shape(walkingBird, {
      name: 'echoes',
      at: t0,
      dur: linger,
      pos: [xAt(s) - face[0] * 0.02, baseY, zAt(s) - face[2] * 0.02],
      facing: face,
      size: half,
      color: 'secondary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => (1 - u) ** 1.35,
      glow: flat ? 0 : 0.32,
      p: {
        stride: p0,
        reach,
        lift,
        bob: bobAt(p0),
        neck,
        tail,
        wing: wingAt(p0),
      },
    });
  }

  // ---- 3. Soft contact shadow on the floor, tracking the bird as it passes and fading with it.
  const shadowAlpha = (u: number): number => (flat ? 0.42 : 0.28) * inCurve(u) * outCurve(u);
  fx.shape(contactShadow, {
    name: 'shadow',
    dur: tEnd,
    space: 'ground',
    pos: (u) => [xAt(u), -zAt(u)],
    facing: 'floor',
    size: [half * 0.95, half * 0.5],
    color: 'secondary',
    color2: 'primary',
    alpha: shadowAlpha,
    glow: flat ? 0 : 0.08,
    p: { soft: 0.72 },
  });

  // ---- 4. Footprints and kicked-up dust laid down at each footfall, in the same spatial frame as the walk:
  //         x along the path, y upward, z in depth. Dust falls under the game's gravity and drifts in its wind.
  const dustCount = Math.max(0, dust);
  const footprintDur = Math.max(0.3, Math.min(linger, fx.duration));
  fx.sim<MarksState>({
    name: 'footsteps',
    init: () => ({ motes: [], planted: plants.map(() => false) }),
    step: (state, dt, t, rng, io) => {
      for (const [i, pl] of plants.entries()) {
        if (state.planted[i] !== true && pl.t <= t) {
          state.planted[i] = true;
          const emit = Math.round(dustCount * fx.intensity * io.density);
          for (let j = 0; j < emit; j += 1) {
            const color: Role = j % 3 === 0 ? 'core' : j % 3 === 1 ? 'accent' : 'secondary';
            state.motes.push({
              x: pl.x + rng.range(-0.07, 0.07) * k,
              y: 0.03 * k + rng.range(0, 0.03),
              z: pl.z + rng.range(-0.07, 0.07) * k,
              vx: rng.range(-0.52, -0.1) * k,
              vy: rng.range(0.3, 0.74) * k * (0.65 + 0.35 * Math.min(1.6, gait)),
              vz: rng.range(-0.22, 0.22) * k,
              age: 0,
              life: rng.range(0.34, 0.68),
              size: rng.range(0.028, 0.052) * k,
              color,
              aspect: rng.range(1.0, 1.9),
            });
          }
        }
      }
      const fall = 1.9 * io.gravity;
      const damp = Math.exp(-1.4 * dt);
      for (const m of state.motes) {
        m.age += dt;
        m.vx = (m.vx + io.wind * dt) * damp;
        m.vy = (m.vy - fall * dt) * damp;
        m.vz *= damp;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        const ground = 0.012 * k;
        if (m.y < ground) {
          m.y = ground;
          if (m.vy < 0) m.vy = 0;
        }
      }
      state.motes = state.motes.filter((m) => m.age < m.life);
    },
    draw: (state, pen, t) => {
      // Footprint marks: a small pad and two toes ahead, left where each foot planted.
      for (const pl of plants) {
        const age = t - pl.t;
        if (age >= 0 && age < footprintDur) {
          const f = Math.max(0, 1 - age / footprintDur);
          const shrink = flat ? f ** 0.55 : 0.72 + 0.28 * f;
          const alpha = flat ? 1 : f ** 1.15;
          const pad = 0.075 * k * shrink;
          pen.mark({ x: pl.x, y: 0.012, z: pl.z, size: pad, aspect: 1.55, sprite: 'mote', color: 'core', alpha, glow: 0.4 });
          pen.mark({ x: pl.x + 0.055 * k * shrink, y: 0.012, z: pl.z + 0.028 * k * shrink, size: pad * 0.4, aspect: 1.0, sprite: 'mote', color: 'accent', alpha, glow: 0.3 });
          pen.mark({ x: pl.x + 0.055 * k * shrink, y: 0.012, z: pl.z - 0.028 * k * shrink, size: pad * 0.4, aspect: 1.0, sprite: 'mote', color: 'accent', alpha, glow: 0.3 });
        }
      }
      // Kicked-up dust motes drifting and settling under the game's gravity and wind.
      for (const m of state.motes) {
        const f = Math.max(0, 1 - m.age / m.life);
        const shrink = flat ? f ** 0.5 : 0.55 + 0.45 * f;
        const alpha = flat ? 1 : f ** 1.1;
        pen.mark({ x: m.x, y: m.y, z: m.z, size: m.size * shrink, aspect: m.aspect, sprite: 'mote', color: m.color, alpha, glow: 0.35 });
      }
    },
  });

  // ---- 5. Soft footsteps timed to each planted foot.
  for (const [i, pl] of plants.entries()) {
    fx.sound('step', { at: pl.t, volume: 0.12, pitch: 0.86 + 0.2 * ((i % 3) / 2) });
  }
}

export default defineEffect({
  id: 'trail.walking-bird-silhouettes',
  title: 'Walking bird silhouettes',
  category: 'trail',
  use: 'Play at ground level when a bird or creature walks across to leave a row of fading silhouette copies, contact shadow, footprints and kicked-up dust behind it.',
  find: {
    en: [
      'walking bird leaves fading silhouettes',
      'bird walking leaving ghost silhouettes',
      'fading bird afterimages on ground',
      'bird silhouette echo trail',
      'walk cycle bird ghost copies',
      'strutting bird silhouette trail',
    ],
    zh: ['行走的鸟留下渐隐剪影', '鸟走路留下残影', '步行鸟剪影拖尾', '渐隐的鸟形残影', '鸟行走残影'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.42],
  extent: 2.1,
  extentMax: 2.65,
  kind: 'echo',
  objects: ['bird'],
  elemental: true,
  params: {
    size: {
      default: 1.0, min: 0.78, max: 1.25,
      about: 'Size of the walking bird and its silhouette copies.',
    },
    walk: {
      default: 2.8, min: 2.0, max: 3.5,
      about: 'Distance the bird walks across the scene.',
    },
    depth: {
      default: 0.85, min: 0.35, max: 1.25,
      about: 'How far the walk path drifts through depth toward and away from the viewer.',
    },
    strides: {
      default: 5, min: 3, max: 8,
      about: 'Number of footsteps taken across the walk, rounded to a whole step.',
    },
    copies: {
      default: 4, min: 2, max: 6,
      about: 'Number of fading silhouettes left behind along the path, rounded.',
    },
    linger: {
      default: 1.0, min: 0.55, max: 1.45,
      about: 'Seconds each fading silhouette and footprint lingers before it vanishes.',
    },
    dust: {
      default: 4, min: 1, max: 8,
      about: 'Dust motes kicked up at each footstep.',
    },
    gait: {
      default: 1.0, min: 0.4, max: 1.6,
      about: 'Strength of the step: leg swing lift, body bob and head bob.',
    },
  },
  variants: {
    duskCrow: {
      about: 'A large dark-violet bird stalks slowly across, leaving six tall silhouettes that hang for a long while.',
      colors: ['#8f7bff', '#2a2350', '#d9ccff'],
      speed: 0.85,
      params: { size: 1.2, walk: 2.5, depth: 0.6, strides: 3, copies: 6, linger: 1.35, gait: 0.7 },
    },
    swiftDart: {
      about: 'A small fast songbird sprints across with quick short steps, three brief echoes and extra dust.',
      colors: ['#e8571a', '#6a240e', '#ffc233'],
      speed: 1.3,
      params: { size: 0.82, walk: 3.4, depth: 1.1, strides: 8, copies: 3, linger: 0.58, gait: 1.5, dust: 7 },
    },
    silentStride: {
      about: 'A slow heavy walker with strong stepping motion, two lingering silhouettes and barely any dust.',
      colors: ['#7fe6b4', '#1c5a44', '#e4fff2'],
      params: { size: 1.12, walk: 3.0, depth: 0.5, strides: 4, copies: 2, linger: 1.42, gait: 1.5, dust: 1 },
    },
    moonlitPath: {
      about: 'A pale moonlit bird sweeps a wide curve through depth, leaving five cool silhouettes and a soft haze of dust.',
      colors: ['#9fd0ff', '#2a3f77', '#f0f8ff'],
      params: { size: 1.06, walk: 3.3, depth: 1.25, strides: 5, copies: 5, linger: 1.15, gait: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
