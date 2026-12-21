import { clamp01, defineEffect, ease, keys, lerp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { scarChar, scarMolten } from '../../shapes/sweep-scar.ts';

type Param =
  | 'sweepAngle'
  | 'sweepDur'
  | 'scarTime'
  | 'reach'
  | 'beamWidth'
  | 'scarWidth'
  | 'sparks'
  | 'flames'
  | 'smoke';

const TOTAL_DUR = 2.6;
const MARGIN_END = 0.1;

interface SparkDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  r: number;
}

interface SparkState {
  rng: Rng;
  items: SparkDot[];
  owed: number;
}

interface RiseDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  wobble: number;
  r: number;
}

interface RiseState {
  rng: Rng;
  items: RiseDot[];
  owed: number;
}

/** Sweep progress along 0..1: gentle ease in/out while staying close to linear so shader cut timing matches closely. */
const sweepPos = (x: number): number => {
  const c = clamp01(x);
  return 0.2 * ease.inOut(c) + 0.8 * c;
};

/** Fast snap-open, steady hold, crisp snap-shut curve for beam width and bursts. */
const openClose = keys([0, 0.32], [0.035, 1], [0.87, 1], [1, 0]);

/** Both full and reduced-motion versions share one builder. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { sweepAngle, sweepDur, scarTime, reach, beamWidth, scarWidth, sparks, smoke, flames } = fx.p as Record<Param, number>;
  const emitterHeight = reach * 0.55;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const halfA = sweepAngle * 0.5;
  const maxEnd = Math.min(fx.duration - MARGIN_END, sweepDur + scarTime);
  const seedRot = fx.rand.angle();
  // Pointed tip of 'spark' faces -x for streak/drop marks and +x for triangle marks, so orient flames tip-up in every theme.
  const sparkMark = fx.look.sprites.spark;
  const flameUp = sparkMark === 'streak' || sparkMark === 'drop' ? -Math.PI * 0.5 : Math.PI * 0.5;
  const flameTilt = sparkMark === 'streak' || sparkMark === 'drop' ? 0.16 : -0.16;

  /** Point on the ground arc at progress s in 0..1 (sweeping left to right below the origin). */
  const arcPoint = (s: number): Vec2 => {
    const a = lerp(-halfA, halfA, clamp01(s));
    return [Math.sin(a) * reach, -Math.cos(a) * reach];
  };

  /** Tangent along the arc (direction of sweep) at s in 0..1. */
  const arcTangent = (s: number): Vec2 => {
    const a = lerp(-halfA, halfA, clamp01(s));
    return [Math.cos(a), Math.sin(a)];
  };

  // ---- 1. Ground scar: tight quad framing the arc below the origin.
  // Two coordinated layers share `name: 'scar'`: dark scorched trench first, glowing molten vein on top.
  const pad = scarWidth * 1.45 + (soft ? 0.45 : 0.25);
  const hw = Math.sin(halfA) * reach + pad;
  const yMin = -reach - pad;
  const yMax = -Math.cos(halfA) * reach + pad;
  const cy = (yMin + yMax) * 0.5;
  const hh = (yMax - yMin) * 0.5;
  const scarShared = {
    hw,
    hh,
    cy,
    reach,
    halfA,
    width: scarWidth * k,
    head: (u: number): number => sweepPos((u * maxEnd) / sweepDur),
    age: (u: number): number => u * maxEnd,
    sweepDur,
    scarTime,
    maxEnd,
    halo: soft ? scarWidth * 1.55 + 0.16 : 0,
  };

  fx.shape(scarChar, {
    name: 'scar', space: 'ground',
    dur: maxEnd,
    pos: [0, cy, 0],
    size: [hw, hh],
    color: fx.recoloured('scar') ? 'secondary' : 'dark',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0,
    p: scarShared,
  });

  fx.shape(scarMolten, {
    name: 'scar', space: 'ground',
    dur: maxEnd,
    pos: [0, cy, 0],
    size: [hw, hh],
    color: 'core',
    color2: fx.recoloured('scar') ? 'secondary' : 'primary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.92 : 0,
    p: scarShared,
  });

  // ---- 2. Sweeping beam: outer sheath and white-hot inner core from origin (0, 0) to the moving contact point.
  const bw = beamWidth * k;
  const beamPath = (jitterAmp: number) => (s: number, u: number): [number, number, number] => {
    const tip = arcPoint(sweepPos(u));
    const px = tip[0] * s;
    const py = tip[1] * s;
    const height = emitterHeight * (1 - s);
    if (calm || jitterAmp <= 0) return [px, py, height];
    const len = Math.max(0.01, Math.hypot(tip[0], tip[1]));
    const nx = -tip[1] / len;
    const ny = tip[0] / len;
    const wave = Math.sin(s * 18 - u * 42) * jitterAmp * Math.sin(s * Math.PI);
    return [px + nx * wave, py + ny * wave, height];
  };

  const beamTaper = (s: number): number => 0.72 + 0.34 * Math.sin(s * Math.PI);

  fx.ribbon({
    name: 'beam', space: 'ground',
    dur: sweepDur,
    path: beamPath(bw * 0.08),
    width: (u) => bw * openClose(u) * (calm ? 1 : 0.94 + 0.06 * Math.sin(u * 55)),
    taper: beamTaper,
    color: fx.recoloured('beam') ? ['secondary', 'secondary', 'accent'] : ['secondary', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? 0.9 : 0,
    segments: 20,
  });

  fx.ribbon({
    name: 'beam', space: 'ground',
    dur: sweepDur,
    path: beamPath(0),
    width: (u) => bw * 0.4 * openClose(u),
    taper: beamTaper,
    color: ['primary', 'core', 'core'],
    alpha: 1,
    glow: soft ? 1 : 0,
    segments: 16,
  });

  // ---- 3. Emitter flare at the origin (0, 0) while the beam fires.
  if (soft) {
    fx.shape(glow, {
      name: 'emitter', space: 'ground', facing: 'camera',
      dur: sweepDur,
      pos: [0, 0, emitterHeight],
      size: bw * 2.5 + 0.2,
      color: 'secondary',
      color2: 'primary',
      alpha: (u) => 0.72 * openClose(u),
      glow: 1,
      p: { power: 1.7 },
    });
  }
  fx.shape(burst, {
    name: 'emitter', space: 'ground', facing: 'camera',
    dur: sweepDur,
    pos: [0, 0, emitterHeight],
    size: (u) => (bw * 1.4 + 0.14) * openClose(u),
    rot: calm ? seedRot : (u) => seedRot + u * 3.4,
    color: 'accent',
    color2: 'core',
    alpha: 1,
    glow: soft ? 0.95 : 0,
    p: { spikes: 7, sharp: 2.1, inner: 0.35, jitter: 0.45 },
  });

  // ---- 4. Moving contact flare riding the ground impact point.
  const contactGlowPos = (u: number): [number, number, number] => [...arcPoint(sweepPos(u)), 0.01];
  const contactPos = (u: number): [number, number, number] => [...arcPoint(sweepPos(u)), 0.06];
  if (soft) {
    fx.shape(glow, {
      name: 'contact',
      dur: sweepDur,
      pos: contactGlowPos, space: 'ground', facing: 'floor',
      size: bw * 2.6 + scarWidth * 1.4,
      color: 'primary',
      color2: 'accent',
      alpha: (u) => 0.85 * openClose(u),
      glow: 1,
      p: { power: 1.6 },
    });
  }
  fx.shape(burst, {
    name: 'contact',
    dur: sweepDur,
    pos: contactPos, space: 'ground', facing: 'camera',
    size: (u) => (bw * 1.25 + scarWidth * 0.85) * openClose(u),
    rot: calm ? -seedRot : (u) => -seedRot - u * 5.0,
    color: 'accent',
    color2: 'core',
    alpha: 1,
    glow: soft ? 1 : 0,
    p: { spikes: 8, sharp: 2.0, inner: 0.36, jitter: 0.5 },
  });

  // ---- 5. Sparks spraying from the moving contact point (real gravity, wind and floor bounce).
  // A positive rate always has time to emit a spark before a short sweep ends.
  const sparkRate = sparks > 0 ? Math.max(1.1 / sweepDur, sparks) : 0;
  const sparkSeed = fx.rand.int(0x7fffffff);
  if (sparkRate > 0) {
    fx.sim<SparkState>({
      name: 'sparks', space: 'ground',
      init: () => ({ rng: new Rng(sparkSeed), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        if (t < sweepDur && !io.stopped) {
          state.owed += sparkRate * io.intensity * io.density * dt;
        }
        const cap = Math.max(8, Math.round(140 * io.density));
        const maxLife = Math.max(0.08, fx.duration - MARGIN_END - t);
        while (state.owed >= 1 && state.items.length < cap && maxLife > 0.08) {
          state.owed -= 1;
          const s = sweepPos(t / sweepDur);
          const pos = arcPoint(s);
          const tan = arcTangent(s);
          // Spray upward and fanned behind/around the moving cut point.
          const baseAng = Math.atan2(1.15 - tan[1] * 0.25, -tan[0] * 0.75);
          const ang = baseAng + rng.range(-1.1, 1.1);
          const spd = (calm ? rng.range(1.3, 2.5) : rng.range(3.2, 6.8)) * Math.min(1.35, 0.75 + reach * 0.14);
          let sy = pos[1];
          if (floor && sy < floor.y) sy = floor.y;
          const life = Math.min(rng.range(0.24, 0.5), maxLife);
          state.items.push({
            x: pos[0] + rng.range(-0.08, 0.08),
            y: sy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            age: 0,
            life,
            size: rng.range(0.065, 0.115) * (0.85 + bw * 0.5),
            r: rng.next(),
          });
        }
        const grav = 11.5 * io.gravity;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vx += io.wind * dt;
            p.vy -= grav * dt;
            const drag = 1 - Math.min(0.9, 2.6 * dt);
            // Fine sparks lose their sideways kick quickly while the
            // plume still rises clear of the cut.
            p.vx *= Math.max(0, 1 - 5.8 * dt);
            p.vy *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < -0.25) p.vx *= 1 - floor.friction;
              p.vy = p.vy < 0 ? -p.vy * floor.bounce : p.vy;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          const role: Role = u < 0.25 ? 'core' : u < 0.68 ? 'accent' : 'primary';
          const sz = p.size * (1 - u * u);
          if (sz > 0.004) {
            pen.mark({
              x: p.x,
              y: p.y,
              size: sz,
              aspect: pixel ? 1.5 : soft ? 3.2 : 2.5,
              rot: Math.atan2(p.vy, p.vx),
              sprite: 'spark',
              color: role,
              alpha: soft ? 1 - u * 0.8 : 1,
              glow: soft ? 1 : 0,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 6. Small flames licking up along the freshly cut hot scar (only behind the beam!).
  const flameRate = flames > 0 ? Math.max(2, flames) : 0;
  const flameSeed = fx.rand.int(0x7fffffff);
  if (flameRate > 0) {
    fx.sim<RiseState>({
      name: 'flames', space: 'ground',
      init: () => ({ rng: new Rng(flameSeed), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        const head = sweepPos(t / sweepDur);
        // Flames burn along segments whose heat is still above 0.25.
        const activeSpan = Math.min(maxEnd - 0.22, sweepDur + scarTime * 0.62);
        if (head > 0.02 && t < activeSpan && !io.stopped) {
          state.owed += flameRate * io.intensity * io.density * dt;
        }
        const cap = Math.max(8, Math.round(110 * io.density));
        const maxLife = Math.max(0.06, fx.duration - MARGIN_END - t);
        while (state.owed >= 1 && state.items.length < cap && maxLife > 0.1) {
          state.owed -= 1;
          // Pick a spot along the already-cut arc, biased toward the hotter fresher half.
          const hotAge = Math.min(scarTime * 0.66, 2.25 * (maxEnd - t));
          const sMin = clamp01((t - hotAge) / sweepDur);
          const s = lerp(sMin, head, Math.pow(rng.next(), 0.72));
          const tCut = s * sweepDur;
          const localAge = Math.max(0, t - tCut);
          const life = Math.max(0.12, Math.min(scarTime, maxEnd - tCut));
          const cool = clamp01(localAge / life);
          if (cool < 0.72) {
            const pos = arcPoint(s);
            let sy = pos[1] + rng.range(-0.02, 0.08);
            if (floor && sy < floor.y) sy = floor.y;
            const flLife = Math.min(rng.range(0.26, 0.5), maxLife);
            const heat = 1 - cool / 0.72;
            state.items.push({
              x: pos[0] + rng.range(-scarWidth * 0.34, scarWidth * 0.34),
              y: sy,
              vx: rng.range(-0.24, 0.24),
              vy: (calm ? rng.range(0.45, 0.9) : rng.range(0.9, 1.75)) * (0.65 + 0.55 * heat),
              age: 0,
              life: flLife,
              size: rng.range(0.085, 0.15) * (0.72 + scarWidth * 1.05) * (0.58 + 0.42 * heat),
              wobble: rng.range(0, 6.28),
              r: rng.next(),
            });
          }
        }
        // Buoyancy: negative gravity so flames rise when io.gravity = 1, and float gently when io.gravity = 0.
        const lift = -2.8 * io.gravity;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vx += (io.wind + Math.sin(p.age * 13 + p.wobble) * (calm ? 0.3 : 1.1)) * dt;
            p.vy -= lift * dt;
            const drag = 1 - Math.min(0.9, 1.8 * dt);
            p.vx *= drag;
            p.vy *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          const env = u < 0.16 ? u / 0.16 : 1 - (u - 0.16) / 0.84;
          const sz = p.size * (0.28 + 0.72 * env);
          if (sz > 0.006 && env > 0.02) {
            const role: Role = u < 0.18 ? 'core' : u < 0.52 ? 'accent' : u < 0.82 ? 'primary' : 'secondary';
            pen.mark({
              x: p.x,
              y: p.y,
              size: sz,
              aspect: pixel ? 1.35 : 2.1,
              rot: flameUp + p.vx * flameTilt,
              sprite: 'spark',
              color: role,
              alpha: soft ? clamp01(env * 1.2) : 1,
              glow: soft ? 0.95 : 0,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 7. Smoke rising from the cooling scar behind the beam.
  const smokeRate = smoke > 0 ? Math.max(1.1 / (maxEnd - 0.5), smoke) : 0;
  const smokeSeed = fx.rand.int(0x7fffffff);
  if (smokeRate > 0) {
    fx.sim<RiseState>({
      name: 'smoke', space: 'ground',
      init: () => ({ rng: new Rng(smokeSeed), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        const head = sweepPos(t / sweepDur);
        const stopEmit = Math.max(0.2, maxEnd - 0.35);
        if (head > 0.06 && t > 0.14 && t < stopEmit && !io.stopped) {
          state.owed += smokeRate * io.intensity * io.density * dt;
        }
        const cap = Math.max(6, Math.round(90 * io.density));
        const maxLife = Math.max(0.06, fx.duration - MARGIN_END - t);
        // Sample only the cooling interval. A puff needs a set cut behind
        // the head and some remaining heat before the scar disappears.
        const oldest = Math.min(0.8 * scarTime, 4 * (maxEnd - t));
        const first = Math.max(0, (t - oldest) / sweepDur);
        const last = Math.min(head, (t - 0.125) / sweepDur);
        while (state.owed >= 1 && state.items.length < cap && maxLife > 0.14 && first <= last) {
          state.owed -= 1;
          const s = rng.range(first, last);
          const pos = arcPoint(s);
          let sy = pos[1] + 0.08;
          if (floor && sy < floor.y) sy = floor.y;
          const smLife = Math.min(rng.range(0.42, 0.76), maxLife);
          state.items.push({
            x: pos[0] + rng.range(-scarWidth * 0.36, scarWidth * 0.36),
            y: sy,
            vx: rng.range(-0.22, 0.22),
            vy: calm ? rng.range(0.42, 0.82) : rng.range(0.75, 1.45),
            age: 0,
            life: smLife,
            size: (soft ? rng.range(0.16, 0.26) : rng.range(0.105, 0.17)) * (0.75 + scarWidth * 0.9) / Math.sqrt(fx.look.chunk),
            wobble: rng.range(0, 6.28),
            r: rng.next(),
          });
        }
        const lift = -1.4 * io.gravity;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vx += (io.wind + Math.sin(p.age * 5.5 + p.wobble) * 0.35) * dt;
            p.vy -= lift * dt;
            const drag = 1 - Math.min(0.9, 1.2 * dt);
            p.vx *= drag;
            p.vy *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          // Flat themes keep alpha at 1 and shrink smoke puffs away cleanly so there are zero ghosts or checkers.
          const sz = soft
            ? p.size * (0.7 + 0.8 * u)
            : p.size * (u < 0.2 ? 0.4 + 3.0 * u : u < 0.65 ? 1.0 : Math.max(0, 1 - (u - 0.65) / 0.35));
          const alpha = soft ? 0.58 * Math.sin(u * Math.PI) : 1;
          if (sz > 0.008 && alpha > 0.01) {
            const role: Role = u < (soft ? 0.28 : 0.18) ? 'secondary' : fx.recoloured('smoke') ? 'primary' : 'dark';
            pen.mark({
              x: p.x,
              y: p.y,
              size: sz,
              rot: p.r * 6.28 + u * 0.8,
              sprite: 'puff',
              color: role,
              alpha,
              glow: soft ? 0.15 * (1 - u) : 0,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 8. Dynamic light, camera feel and sound.
  const sweepFrac = clamp01(sweepDur / Math.max(0.1, maxEnd));
  fx.light({
    name: 'light',
    dur: maxEnd,
    pos: [0, -reach * 0.82],
    color: 'primary',
    radius: reach * 2.2 + 1.5,
    intensity: keys([0, 0], [Math.min(0.06, sweepFrac * 0.15), 2.1], [sweepFrac, 1.9], [Math.min(1, sweepFrac + 0.12), 0.75], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.24, zoom: 0.02 });
  }
  fx.sound('sweep', { volume: 0.85 });
  fx.sound('zap', { at: 0.02, volume: 0.52, pitch: 0.88 });
}

export default defineEffect({
  id: 'beam.sweep',
  title: 'Sweeping beam',
  kind: 'sweep',
  category: 'beam',
  use: 'A beam fires from the origin to meet the floor and sweeps sideways across an arc, gouging a glowing trench that cools into a dark smoking scar. Place it at the emitter above the ground.',
  find: {
    en: ['sweeping beam', 'beam sweep', 'laser sweep', 'ground beam', 'scorching beam', 'boss laser', 'cutting beam', 'molten trench'],
    zh: ['横扫光束', '扫射激光', '激光横扫', '射线切割', '焦痕射线', '熔岩射线'],
  },
  events: ['attack.shoot', 'spell.cast'],
  timing: 'once',
  duration: TOTAL_DUR,
  extent: 3.35,
  center: [0, -1.3],
  extentMax: 5.2,
  elemental: true,
  params: {
    sweepAngle: { default: 1.62, min: 0.6, max: 2.3, about: 'Arc angle in radians that the beam sweeps sideways across the floor.' },
    sweepDur: { default: 0.8, min: 0.35, max: 1.25, about: 'Seconds the beam takes to cut across the ground arc.' },
    scarTime: { default: 1.5, min: 0.5, max: 2.2, about: 'Seconds each point along the ground scar glows, cools and lingers before vanishing.' },
    reach: { default: 2.8, min: 1.5, max: 4.0, about: 'Distance from the origin to the ground arc, in units.' },
    beamWidth: { default: 0.3, min: 0.12, max: 0.5, about: 'Thickness of the sweeping energy beam, in units.' },
    scarWidth: { default: 0.32, min: 0.14, max: 0.52, about: 'Width of the glowing ground trench burned along the arc, in units.' },
    sparks: { default: 62, min: 0, max: 120, about: 'Sparks sprayed per second from the moving contact point; 0 for none.' },
    flames: { default: 32, min: 0, max: 64, about: 'Small flames licking up along the freshly cut scar per second; 0 for none.' },
    smoke: { default: 22, min: 0, max: 48, about: 'Smoke puffs rising from the cooling scar per second; 0 for none.' },
  },
  variants: {
    plasma: {
      about: 'A volatile magenta-violet plasma cutter with dense cyan sparks and no smoke.',
      colors: ['#d93bff', '#4b1eff', '#52f7ff'],
      params: { beamWidth: 0.36, scarWidth: 0.34, sparks: 95, flames: 34 },
      parts: { smoke: { off: true } },
    },
    magma: {
      about: 'A heavy volcanic beam: slow, wide and molten, leaving a broad flaming and smoking trench.',
      colors: ['#ff5a14', '#9e1400', '#ffe04a'],
      params: { sweepDur: 1.15, scarTime: 2.1, scarWidth: 0.48, flames: 56, smoke: 36 },
    },
    precision: {
      about: 'A rapid razor-thin tactical laser cutting a narrow cyan line with no flames.',
      colors: ['#38e8ff', '#0062ff', '#d4ffff'],
      params: { sweepAngle: 0.85, sweepDur: 0.42, beamWidth: 0.14, scarWidth: 0.16, sparks: 40 },
      parts: { flames: { off: true } },
    },
    orbital: {
      about: 'A massive golden orbital beam sweeping a wide arc with intense sparks and stronger shake.',
      colors: ['#ffbe2e', '#d95800', '#fff7b0'],
      shake: 1.5,
      params: { reach: 3.6, sweepAngle: 2.1, beamWidth: 0.44, scarWidth: 0.44, sparks: 100 },
    },
    frost: {
      about: 'A freezing cryo-beam carving a cold icy trench veiled in mist with no flames.',
      colors: ['#6beeff', '#1b5cff', '#e6ffff'],
      params: { scarTime: 1.9, smoke: 36, sparks: 24 },
      parts: { flames: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
