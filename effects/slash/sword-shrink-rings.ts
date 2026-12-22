import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, RngLike, Vec2 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Knob = 'radius' | 'rings' | 'traceTime' | 'shrinkTime' | 'thickness' | 'bladeLength' | 'lean' | 'sparks';

/** Whole play length in seconds. */
const DUR = 3;
/** Seconds after the start when the blade begins its first spin. */
const START = 0.03;
/** Seconds between a ring closing its circle and starting to contract. */
const SHRINK_DELAY = 0.05;
/** Radius of the innermost ring as a share of the outermost. */
const INNER = 0.34;
/** Height of the light rings just above the floor. */
const LIFT = 0.03;
/** Calm (reduced-motion) version: each ring draws itself in slowly, one after another. */
const CALM_STAGGER = 0.22;
const CALM_TRACE = 0.42;
/** Extra time the blade stays after the last ring, shrinking away. */
const BLADE_OUT = 0.14;
/** Seconds the final flash and ground pop ring last. */
const FLASH = 0.38;
/** Spark drag and gravity on the floor plane, in units per second. */
const DRAG = 3.4;
const GRAV = 5.5;

/** Straight blade silhouette, point at 0 and pommel at 1: [right, up]. */
const BLADE_OUTLINE: Vec2[] = [
  [0, 0], [0.05, 0.12], [0.048, 0.6], [0.042, 0.685],
  [0.185, 0.685], [0.2, 0.705], [0.2, 0.735], [0.185, 0.755], [0.04, 0.755],
  [0.034, 0.775], [0.03, 0.885],
  [0.052, 0.905], [0.062, 0.95], [0.05, 0.985], [0.03, 1], [0, 1],
  [-0.03, 1], [-0.05, 0.985], [-0.062, 0.95], [-0.052, 0.905],
  [-0.03, 0.885], [-0.034, 0.775], [-0.04, 0.755],
  [-0.185, 0.755], [-0.2, 0.735], [-0.2, 0.705], [-0.185, 0.685], [-0.042, 0.685],
  [-0.048, 0.6], [-0.05, 0.12],
];
/** The blade as a solid: tapered blade, crossguard, grip and pommel. */
const BLADE = { kind: 'extrude' as const, outline: BLADE_OUTLINE, depth: 0.045, bevel: 0.004 };

interface Spark {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number; size: number;
  shade: number; spin: number; rot: number;
}
interface SparkState { sparks: Spark[]; acc: number; burst: boolean; }
const SHADES = ['core', 'accent', 'primary'] as const;

/** One play of the effect. `calm` is the reduced-motion version: no spinning, the rings bloom in place. */
function spinRings(fx: Fx<Knob>, calm: boolean): void {
  const { radius, rings, traceTime, shrinkTime, thickness, bladeLength, lean, sparks } = fx.p;
  const n = Math.max(2, Math.round(rings));
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const R0 = radius * k;
  const W = thickness * k;
  const L = bladeLength * k;
  const leanR = calm ? lean * 0.35 : lean;
  const phi0 = fx.rand.range(0, TAU);
  const sparkCount = Math.max(0, Math.round(sparks * fx.intensity * (calm ? 0.5 : 1)));
  const frac = (i: number): number => (n <= 1 ? 1 : 1 - (i * (1 - INNER)) / (n - 1));
  const ringR = (i: number): number => R0 * frac(i);
  const turnDur = traceTime / n;
  const traceEnd = START + traceTime;
  const calmTraceEnd = START + (n - 1) * CALM_STAGGER + CALM_TRACE;
  const flashAt = (calm ? calmTraceEnd : traceEnd) + SHRINK_DELAY + shrinkTime;
  const poolEnd = flashAt + FLASH;

  // ---- 1. The solid blade: point-down on the floor, orbiting the centre like a compass needle.
  //      Each full revolution it traces one ring at its tip, then shifts inward to the next, smaller ring.
  const glide = (x: number): number => ease.smooth(clamp01(x));
  const orbitR = (p: number): number => {
    const kk = Math.min(n - 1, Math.floor(p * n + 1e-9));
    const local = clamp01(p * n - kk);
    if (kk < n - 1 && local > 0.94) return lerp(ringR(kk), ringR(kk + 1), glide((local - 0.94) / 0.06));
    return ringR(kk);
  };
  if (!calm) {
    const bladeDur = traceTime + BLADE_OUT;
    fx.mesh({
      name: 'blade', at: START, dur: bladeDur, geometry: BLADE,
      pos: (u): [number, number, number] => {
        const p = clamp01((u * bladeDur) / traceTime);
        const a = phi0 + TAU * p;
        const r = orbitR(p);
        return [Math.cos(a) * r, Math.sin(a) * r, 0];
      },
      rot: (u): number => phi0 + TAU * clamp01((u * bladeDur) / traceTime) + Math.PI / 2,
      tilt: leanR,
      size: (u): number => L * (1 - ease.inCubic(clamp01((u * bladeDur - traceTime) / BLADE_OUT))),
      variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: 0.2, rim: 0.65, alpha: 1, fallback: 'none',
    });
  } else {
    const bladeDur = flashAt + BLADE_OUT;
    fx.mesh({
      name: 'blade', at: 0, dur: bladeDur, geometry: BLADE,
      pos: [0, 0, 0],
      rot: 0,
      tilt: (u): number => leanR * (0.8 + 0.2 * Math.sin(u * 7)),
      size: (u): number => {
        const t = u * bladeDur;
        return L * (1 - ease.inCubic(clamp01((t - flashAt) / BLADE_OUT)));
      },
      variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: 0.2, rim: 0.65, alpha: 1, fallback: 'none',
    });
  }

  // ---- 2. Pool of light on the floor under the rings, swelling into the collapse and flaring at the flash.
  //      A crisp solid disc in flat themes, where a see-through glow would dither, drawn under the rings so they
  //      stay readable as they converge onto it; a soft glow in soft themes.
  const swellAt = Math.max(0, flashAt - shrinkTime);
  const swellQ = (t: number): number => ease.inOut(clamp01((t - swellAt) / Math.max(1e-6, flashAt - swellAt)));
  const poolSize = (u: number): number =>
    (u * poolEnd <= flashAt ? R0 * lerp(0.08, 0.3, swellQ(u * poolEnd)) : 0);
  if (flat) {
    fx.shape(disc, {
      name: 'core', space: 'ground', at: 0, dur: poolEnd,
      size: poolSize, alpha: 1,
      color: 'primary', color2: 'core', glow: 0.3,
      p: { radius: 0.82, hole: -0.1, bloom: 0.5 },
    });
  } else {
    fx.shape(glow, {
      name: 'core', space: 'ground', at: 0, dur: poolEnd,
      size: (u): number => {
        const t = u * poolEnd;
        if (t <= flashAt) return R0 * lerp(0.1, 0.42, swellQ(t));
        return R0 * lerp(0.52, 0, ease.outCubic(clamp01((t - flashAt) / FLASH)));
      },
      alpha: (u): number => {
        const t = u * poolEnd;
        if (t <= flashAt) return 0.12 + 0.28 * swellQ(t);
        return 0.42 * (1 - ease.outCubic(clamp01((t - flashAt) / FLASH)));
      },
      color: 'primary', color2: 'core', glow: 0.35,
      p: { radius: 0.95, power: 2.1 },
    });
  }

  // ---- 3. The light rings traced by the blade tip: each fills round the circle as the blade sweeps,
  //      then contracts toward the centre and thins away.
  const taper = (q: number): number => Math.sin(Math.PI * q) ** 0.3;
  for (let i = 0; i < n; i += 1) {
    const R = ringR(i);
    const at = calm ? START + i * CALM_STAGGER : START + i * turnDur;
    const traceDur = calm ? CALM_TRACE : turnDur;
    // Every ring finishes its contraction at the same moment, so all of them draw in to the centre together.
    const dur = flashAt - at;
    const traceU = traceDur / dur;
    fx.ribbon({
      name: 'rings', space: 'ground', at, dur, segments: 48,
      path: (s: number, u: number): [number, number, number] => {
        const a = phi0 + TAU * s;
        const sp = clamp01((u - traceU) / Math.max(1e-6, 1 - traceU));
        const r = R * lerp(1, 0.04, ease.inOut(sp));
        return [Math.cos(a) * r, Math.sin(a) * r, LIFT];
      },
      head: (u): number => {
        const g = clamp01(u / Math.max(1e-6, traceU));
        return calm ? ease.inOut(g) : g;
      },
      tail: 0,
      width: (u): number => {
        if (u <= traceU) return W;
        const sp = clamp01((u - traceU) / Math.max(1e-6, 1 - traceU));
        const close = ease.inCubic(clamp01((sp - 0.42) / 0.58));
        return W * (1 - 0.5 * sp) * (1 - close);
      },
      taper,
      color: i % 2 === 0 ? ['secondary', 'primary', 'core'] : ['secondary', 'accent', 'core'],
      alpha: 1,
      glow: 0.9,
    });
  }

  // ---- 4. The flash where the last ring closes: a ground ring popping outward and an upright flare.
  const popRadius = (u: number): number => ease.outCubic(clamp01(u)) * 0.9 + 0.08;
  if (flat) {
    fx.shape(solidRing, {
      name: 'core', space: 'ground', at: flashAt, dur: FLASH, size: R0 * 0.92,
      color: 'accent', color2: 'core', glow: 1, alpha: 1,
      p: { radius: popRadius, width: (u): number => lerp(0.2, 0.012, ease.out(u)) },
    });
  } else {
    fx.shape(ring, {
      name: 'core', space: 'ground', at: flashAt, dur: FLASH, size: R0 * 0.92,
      color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0.9], [0.4, 1], [0.7, 0.55], [0.86, 0], [1, 0]),
      p: { radius: popRadius, width: (u): number => lerp(0.2, 0.03, ease.out(u)), bloom: 1 },
    });
  }
  fx.shape(burst, {
    name: 'core', at: flashAt, dur: 0.34, pos: [0, 0.42, 0],
    size: (u): number => R0 * (0.2 + 0.8 * ease.outCubic(clamp01(u * 1.7))) * (1 - ease.inCubic(clamp01((u - 0.5) / 0.5))),
    alpha: flat ? 0.95 : keys([0, 0.9], [0.5, 0.55], [1, 0]),
    color: 'accent', color2: 'core', glow: 0.9,
    p: { radius: 0.9, spikes: 10, sharp: 1.5, inner: 0.22, jitter: 0.4 },
  });
  fx.light({
    name: 'core', at: flashAt, dur: FLASH, color: 'accent', pos: [0, 0.4],
    intensity: keys([0, 0], [0.1, 1.5], [1, 0]),
    radius: R0 * 2.5,
  });

  // ---- 5. Sparks flicked off the blade tip as it sweeps, plus a burst off the centre at the collapse.
  //      One floor-space simulation: positions are on the floor, z is height, and they bounce on the ground.
  const traceWin = calm ? calmTraceEnd - START : traceTime;
  const tFlash = flashAt - START;
  const speedScale = calm ? 0.55 : 1;
  fx.sim<SparkState>({
    name: 'sparks', space: 'ground', at: START,
    init: (): SparkState => ({ sparks: [], acc: 0, burst: false }),
    step(state, dt, t, rng, io) {
      const dens = Math.max(0, io.density);
      const add = (x: number, y: number, vx: number, vy: number, vz: number, size: number, life: number): void => {
        state.sparks.push({
          x, y, z: 0.02, vx, vy, vz, age: 0, life, size,
          shade: rng.int(3), spin: rng.range(-6, 6), rot: rng.range(0, TAU),
        });
      };
      // Emission while the ring is being traced (or, in the calm version, while it blooms in place).
      if (!io.stopped && sparkCount > 0 && dens > 0 && t < traceWin) {
        state.acc += (sparkCount * dens / traceWin) * dt;
        while (state.acc >= 1) {
          state.acc -= 1;
          let a: number; let r: number;
          if (calm) {
            const kk = Math.min(n - 1, Math.floor(t / CALM_STAGGER + 1e-6));
            a = rng.range(0, TAU);
            r = ringR(kk);
          } else {
            const kk = Math.min(n - 1, Math.floor(t / Math.max(1e-6, turnDur)));
            a = phi0 + TAU * (t / Math.max(1e-6, turnDur));
            r = ringR(kk);
          }
          const cs = Math.cos(a), sn = Math.sin(a);
          const vt = rng.range(0.3, 2.2) * k * speedScale;
          const vr = rng.range(0.15, 1.5) * k * speedScale;
          add(
            cs * r, sn * r,
            -sn * vt + cs * vr, cs * vt + sn * vr,
            rng.range(0.25, 1.5) * k * speedScale,
            rng.range(0.08, 0.15) * k * (calm ? 0.85 : 1),
            rng.range(0.3, 0.5),
          );
        }
      }
      // Final burst from the collapsing centre.
      if (!state.burst && t >= tFlash) {
        state.burst = true;
        if (!io.stopped && dens > 0) {
          const nb = Math.max(1, Math.round(sparkCount * 0.6 * dens));
          for (let j = 0; j < nb; j += 1) {
            const b = rng.range(0, TAU);
            const sp = rng.range(0.8, 2.3) * k * speedScale;
            const r0 = rng.range(0.02, 0.14) * k;
            add(
              Math.cos(b) * r0, Math.sin(b) * r0,
              Math.cos(b) * sp, Math.sin(b) * sp,
              rng.range(0.5, 2.2) * k * speedScale,
              rng.range(0.08, 0.15) * k,
              rng.range(0.2, 0.32),
            );
          }
        }
      }
      // Integrate: drag in the floor plane, gravity and the game's wind, bounce on the ground.
      const damp = Math.exp(-DRAG * dt);
      const g = GRAV * io.gravity;
      const keep: Spark[] = [];
      for (const s of state.sparks) {
        s.age += dt;
        if (s.age < s.life) {
          s.vx = s.vx * damp + io.wind * dt;
          s.vy *= damp;
          s.vz -= g * dt;
          s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
          if (s.z <= 0) {
            s.z = 0;
            if (s.vz < -0.25) { s.vz = -s.vz * 0.38; s.vx *= 0.55; s.vy *= 0.55; }
            else { s.vz = 0; s.vx *= 1 - Math.min(1, 3 * dt); s.vy *= 1 - Math.min(1, 3 * dt); }
          }
          keep.push(s);
        }
      }
      state.sparks = keep;
    },
    draw(state, pen, t) {
      if (t < 0) return;
      for (const s of state.sparks) {
        const u = s.age / s.life;
        if (u < 1) {
          const size = flat
            ? s.size * Math.min(1, s.age * 16) * (1 - u * u)
            : s.size * (0.8 + 0.4 * u);
          if (size > 0) {
            pen.mark({
              x: s.x, y: s.y, z: s.z, sprite: 'mote', size,
              rot: s.rot + s.spin * s.age,
              color: SHADES[s.shade] ?? 'core',
              alpha: flat ? 1 : (1 - u) ** 0.7,
              glow: 1,
            });
          }
        }
      }
    },
  });

  // ---- 6. Sounds, signals and camera feel.
  fx.sound('slash', { at: START, pitch: 1.05, volume: 0.8 });
  fx.sound('whoosh', { at: START + 0.04, pitch: 1.12, volume: 0.6 });
  for (let i = 0; i < n; i += 1) {
    const endAt = calm ? START + i * CALM_STAGGER + CALM_TRACE : START + (i + 1) * turnDur;
    fx.sound('chime', { at: endAt, pitch: 0.86 + 0.09 * i, volume: 0.34 });
    fx.signal('ring', endAt);
  }
  fx.sound('pop', { at: flashAt, pitch: calm ? 0.9 : 1.05, volume: 0.72 });
  fx.signal('collapse', flashAt);
  fx.feel({ at: flashAt, shake: calm ? 0.03 : 0.16, zoom: calm ? 0 : 0.03 });
}

export default defineEffect({
  id: 'slash.sword-shrink-rings',
  title: 'Sword tracing shrinking rings',
  category: 'slash',
  use: 'Play on a sword-wielder who spins a blade around to wind glowing light rings onto the floor: each full turn traces a smaller ring and the rings draw in to a bright core.',
  find: {
    en: ['sword tracing shrinking light rings', 'spinning blade draws shrinking circles', 'blade winds light rings inward', 'sword spin shrinking ring slash', 'glowing rings contract around blade'],
    zh: ['长剑旋转画出收缩光环', '剑刃旋转收缩光圈', '旋转剑光逐圈缩小', '剑绘收缩光环'],
  },
  events: ['attack.slash', 'attack.melee', 'attack.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  extentMax: 2.75,
  kind: 'rings',
  objects: ['blade'],
  elemental: true,
  params: {
    radius: { default: 1.45, min: 0.95, max: 2.0, about: 'Radius of the largest light ring traced by the blade, in units.' },
    rings: { default: 4, min: 2, max: 6, about: 'Number of full blade spins and light rings traced, rounded to a whole number.' },
    traceTime: { default: 1.6, min: 0.95, max: 1.68, about: 'Seconds the blade takes to spin through all its rings.' },
    shrinkTime: { default: 0.72, min: 0.42, max: 0.8, about: 'Seconds a completed ring takes to contract to the centre.' },
    thickness: { default: 0.16, min: 0.08, max: 0.24, about: 'Width of each traced light ring, in units.' },
    bladeLength: { default: 1.35, min: 1.0, max: 1.8, about: 'Length of the solid blade from point to pommel, in units.' },
    lean: { default: 0.28, min: 0.06, max: 0.5, about: 'How far the spinning blade leans into its turn, in radians off vertical.' },
    sparks: { default: 64, min: 0, max: 96, about: 'Sparks flicked off the blade tip as it traces; 0 for none.' },
  },
  variants: {
    greatsword: {
      about: 'A heavy, slow two-handed spin: fewer, wider rings wound by a long greatsword with a shower of sparks.',
      colors: ['#ff6a3d', '#9e1c2a', '#ffe6a8'],
      speed: 0.8,
      params: { radius: 1.85, rings: 3, traceTime: 1.66, shrinkTime: 0.78, thickness: 0.22, bladeLength: 1.78, lean: 0.42, sparks: 92 },
      shake: 1.5,
      pitch: 0.75,
    },
    quickDraw: {
      about: 'A light, fast blade: many thin rings wind in quickly and snap shut around a small bright core.',
      colors: ['#4ff0ff', '#1b5fd0', '#ffffff'],
      speed: 1.3,
      params: { radius: 1.0, rings: 5, traceTime: 1.02, shrinkTime: 0.46, thickness: 0.09, bladeLength: 1.02, lean: 0.16, sparks: 26 },
      volume: 0.8,
    },
    voidRings: {
      about: 'A silent violet blade whose rings wind in without any sparks.',
      colors: ['#c084fc', '#4c1d95', '#f5e8ff'],
      params: { radius: 1.62, rings: 5, thickness: 0.16, shrinkTime: 0.76, sparks: 0, lean: 0.34 },
      parts: { sparks: { off: true } },
    },
    emberWheel: {
      about: 'A warm ember-gold wheel that turns with a tall lean and a dense spray of sparks.',
      colors: ['#ffb347', '#b33a12', '#fff0c2'],
      params: { radius: 1.5, rings: 4, thickness: 0.19, bladeLength: 1.55, lean: 0.48, sparks: 94 },
    },
  },
  build(fx) {
    spinRings(fx, false);
  },
  reduced(fx) {
    spinRings(fx, true);
  },
});
