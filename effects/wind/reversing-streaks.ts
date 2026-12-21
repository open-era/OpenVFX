import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Param =
  | 'count'
  | 'length'
  | 'thickness'
  | 'span'
  | 'push'
  | 'spread'
  | 'hold'
  | 'curl'
  | 'depth'
  | 'grit'
  | 'puffs';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
const DURATION = 2;
// Share of the play that carries the motion; the short tail after it is empty in every theme.
const ACTIVE = 0.9;
// Seconds over which the streaks shrink away at the very end, and fade in at the start.
const OUT_FADE = 0.16;
const IN_FADE = 0.1;
// Gentle downward sag per second squared from the game's gravity, so a top-down play (gravity 0) stays level.
const SAG = 0.12;
// Damping of the game's wind push on the streaks, in 1/s.
const WIND_DRAG = 2.2;
// Perspective strength of the corridor depth on mark size (per unit of z).
const DEPTH_SCALE = 0.22;

interface Streak {
  x0: number;
  y0: number;
  z0: number;
  delay: number;
  pushK: number;
  waveAmpK: number;
  waveFreq: number;
  wavePhase: number;
  zWaveK: number;
  zWaveFreq: number;
  zWavePhase: number;
  thickK: number;
  lenK: number;
  role: Role;
}

interface StreakState {
  items: Streak[];
}

/** Shared builder for full motion and reduced motion (`calm`), so both keep the same silhouette and sounds. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, length, thickness, span, push, spread, hold, curl, depth, grit, puffs } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Timeline within the active part of the play: sweep, hover at the stall, sweep back, then the empty tail.
  const spanOut = DURATION * ACTIVE;
  const holdT = hold * (calm ? 1.25 : 1);
  const travel = Math.max(0.24, spanOut - holdT);
  const forwardDur = travel * 0.46;
  const turnStart = forwardDur;
  const turnEnd = turnStart + holdT;
  const returnDur = travel - forwardDur;
  const pushLive = push * (calm ? 0.62 : 1);
  const lenLive = length * (calm ? 0.9 : 1);
  const waveLive = curl * (calm ? 0.55 : 1);
  const pushMaxK = 1.12;

  const n = Math.max(1, Math.round(count * fx.intensity * (calm ? 0.85 : 1)));

  // ---- 1. Soft air puffs swelling in three dimensions where the wind stalls and turns around.
  const puffCount = Math.max(0, Math.round(puffs * fx.intensity * (calm ? 0.8 : 1)));
  if (puffCount > 0) {
    const puffAt = turnStart + holdT * 0.25;
    const puffEmit = Math.min(0.34, Math.max(0.1, holdT * 0.9 + 0.05));
    const room = Math.max(0.3, spanOut - puffAt - puffEmit - 0.04);
    const lifeMin = Math.max(0.22, Math.min(0.45, room * 0.55));
    const lifeMax = Math.max(lifeMin + 0.08, Math.min(0.85, room));
    fx.field({
      name: 'puffs',
      sprite: 'puff',
      at: puffAt,
      count: puffCount,
      emit: puffEmit,
      life: [lifeMin, lifeMax],
      from3d: {
        shape: 'box',
        w: span * 1.35,
        h: Math.max(0.5, spread * 0.7),
        d: depth * 0.8,
        at: [pushLive * 0.85, 0, 0],
      },
      speed: [0.14 * (calm ? 0.5 : 1), 0.5 * (calm ? 0.5 : 1)],
      drag: 1.7,
      gravity: -0.24,
      dragZ: 1.7,
      gravityZ: 0,
      flow: { strength: (0.34 + curl * 0.5) * (calm ? 0.4 : 1), scale: 0.9, scroll: calm ? 0.35 : 1, z: 0.22 },
      size: [0.13, 0.25],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.78, 1.08], [1, 0]),
      alpha: soft ? 0.6 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.85], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.28 : 0,
    });
  }

  // ---- 2. Grit and fine dust filling the corridor's depth, blown right, then blown back left.
  const gritFwd = grit > 0 ? Math.max(1, Math.round(grit * 0.55 * fx.intensity * (calm ? 0.8 : 1))) : 0;
  const gritBack = grit > 0 ? Math.max(1, Math.round(grit * 0.45 * fx.intensity * (calm ? 0.8 : 1))) : 0;
  const gritK = calm ? 0.6 : 1;
  if (gritFwd > 0) {
    const fwdEmit = Math.max(0.08, turnStart * 0.55);
    const lifeMin = Math.max(0.12, turnStart * 0.32);
    const lifeMax = Math.max(lifeMin + 0.06, turnStart * 0.68);
    fx.field({
      name: 'grit',
      sprite: 'mote',
      at: 0.01,
      count: gritFwd,
      emit: fwdEmit,
      life: [lifeMin, lifeMax],
      from3d: { shape: 'box', w: span * 1.8, h: spread * 0.85, d: depth, at: [0, 0, 0] },
      dir: 0,
      spread: 0.24,
      tilt: 0.04,
      speed: [(push * 1.8 + 1.0) * gritK, (push * 2.8 + 1.6) * gritK],
      drag: 3.2,
      gravity: -0.32,
      dragZ: 3.2,
      gravityZ: 0,
      aspect: [1.4, 2.6],
      rot: 0,
      flow: { strength: (0.28 + curl * 0.45) * (calm ? 0.4 : 1), scale: 0.85, scroll: calm ? 0.4 : 1.05, z: 0.16 },
      size: [0.06, 0.13],
      sizeOver: keys([0, 0.16], [0.16, 1], [0.74, 0.85], [1, 0]),
      alpha: soft ? 0.88 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.82], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.6 : 0.12,
    });
  }
  if (gritBack > 0) {
    const backEmit = Math.max(0.08, returnDur * 0.45);
    const lifeMin = Math.max(0.12, returnDur * 0.32);
    const lifeMax = Math.max(lifeMin + 0.05, returnDur * 0.55);
    fx.field({
      name: 'grit',
      sprite: 'mote',
      at: turnEnd,
      count: gritBack,
      emit: backEmit,
      life: [lifeMin, lifeMax],
      from3d: { shape: 'box', w: span * 1.8, h: spread * 0.85, d: depth, at: [0, 0, 0] },
      dir: Math.PI,
      spread: 0.24,
      tilt: 0.04,
      speed: [(push * 2.2 + 1.3) * gritK, (push * 3.3 + 1.9) * gritK],
      drag: 3.1,
      gravity: -0.32,
      dragZ: 3.1,
      gravityZ: 0,
      aspect: [1.4, 2.6],
      rot: 0,
      flow: { strength: (0.28 + curl * 0.45) * (calm ? 0.4 : 1), scale: 0.85, scroll: calm ? 0.4 : 1.05, z: 0.16 },
      size: [0.06, 0.13],
      sizeOver: keys([0, 0.16], [0.16, 1], [0.74, 0.85], [1, 0]),
      alpha: soft ? 0.88 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.82], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.6 : 0.12,
    });
  }

  // ---- 3. Main wind streaks: a 3D corridor of elongated sparks that sweep right, slow to bright dots at the
  //         stall, then stretch and sweep back left, each with a bright leading glint along its motion.
  const baseRoles: readonly Role[] = ['primary', 'secondary', 'primary', 'accent', 'primary', 'secondary', 'accent'];
  fx.sim<StreakState>({
    name: 'streaks',
    init(rng) {
      const items: Streak[] = [];
      for (let i = 0; i < n; i += 1) {
        const u = (i + 0.5 + rng.range(-0.35, 0.35)) / n;
        const x0 = (u * 2 - 1) * span;
        const y0 = rng.range(-0.5, 0.5) * spread;
        const z0 = rng.range(-0.5, 0.5) * depth;
        const delay = 0.015 + u * 0.075 + rng.range(0, 0.02);
        items.push({
          x0,
          y0,
          z0,
          delay,
          pushK: rng.range(0.86, pushMaxK),
          waveAmpK: rng.range(0.45, 1),
          waveFreq: rng.range(0.55, 1.25),
          wavePhase: rng.range(0, TAU),
          zWaveK: rng.range(-1, 1) * 0.35,
          zWaveFreq: rng.range(0.5, 1.1),
          zWavePhase: rng.range(0, TAU),
          thickK: rng.range(0.72, 1.28),
          lenK: rng.range(0.8, 1.2),
          role: baseRoles[i % baseRoles.length] as Role,
        });
      }
      return { items };
    },
    step() {},
    draw(state, pen, t, io) {
      const shown = Math.min(state.items.length, Math.max(1, Math.ceil(state.items.length * io.density)));
      const floorY = io.floor ? io.floor.y : -Infinity;
      for (let i = 0; i < shown; i += 1) {
        const s = state.items[i] as Streak;
        if (t >= s.delay && t < spanOut) {
          let pos: number;
          let speedK: number;
          let vx: number;
          if (t <= turnStart) {
            const v = clamp01((t - s.delay) / Math.max(0.05, turnStart - s.delay));
            pos = ease.out(v);
            speedK = 1 - v;
            vx = (2 * pushLive * s.pushK * speedK) / Math.max(0.05, turnStart - s.delay);
          } else if (t <= turnEnd) {
            pos = 1;
            speedK = 0;
            vx = 0;
          } else {
            const v = clamp01((t - turnEnd) / returnDur);
            pos = 1 - ease.in(v);
            speedK = v;
            vx = -(2 * pushLive * s.pushK * speedK) / returnDur;
          }
          const vis = Math.min(clamp01((t - s.delay) / IN_FADE), clamp01((spanOut - t) / OUT_FADE));
          if (vis > 0.001) {
            const age = t - s.delay;
            const wPhase = TAU * (s.waveFreq * (t / spanOut) + s.wavePhase);
            const yWave = waveLive * s.waveAmpK * Math.sin(wPhase);
            const vyWave = (waveLive * s.waveAmpK * TAU * s.waveFreq * Math.cos(wPhase)) / spanOut;
            const sag = 0.5 * SAG * io.gravity * age * age;
            const vy = vyWave - SAG * io.gravity * age;
            const xWind = io.wind * (t / WIND_DRAG - (1 - Math.exp(-WIND_DRAG * t)) / (WIND_DRAG * WIND_DRAG));
            const vxWind = io.wind * ((1 - Math.exp(-WIND_DRAG * t)) / WIND_DRAG);

            const x = s.x0 + pushLive * s.pushK * pos + xWind;
            let y = s.y0 + yWave - sag;
            if (y < floorY) y = floorY;
            const z = s.z0 + depth * 0.15 * s.zWaveK * Math.sin(TAU * (s.zWaveFreq * (t / spanOut) + s.zWavePhase));

            const totalVx = vx + vxWind;
            const speed = Math.hypot(totalVx, vy);
            const halfLen = lenLive * s.lenK * speedK;
            const depthScale = 1 + DEPTH_SCALE * z;
            const widthBase = thickness * s.thickK * (calm ? 1.05 : 1) * depthScale;
            const fadeSize = flat ? vis ** 0.7 : 1;
            const width = Math.max(1e-4, widthBase * fadeSize);
            const aspect = Math.max(1, (halfLen * depthScale) / Math.max(1e-4, widthBase));
            const rot = speed > 0.02 ? Math.atan2(vy, totalVx) : t > turnStart ? Math.PI : 0;
            const farDim = 0.72 + 0.28 * clamp01(z / Math.max(0.5, depth) + 0.5);
            const alpha = flat ? 1 : vis * farDim;
            const role: Role = speedK < 0.2 && i % 4 !== 3 ? 'core' : s.role;
            const glow = clamp01(0.82 + 0.14 * (z / Math.max(0.5, depth)));

            // The corridor depth is projected here (depthScale, farDim): passing z in effect units would be clipped
            // by a flat 2D view, while the from3d field layers keep the same depth in a 3D host.
            pen.mark({ x, y, size: width, aspect, rot, sprite: 'spark', color: role, alpha, glow });

            // A bright leading glint at the front tip keeps the direction readable in every theme.
            if (speedK > 0.32 && halfLen * depthScale > widthBase * 1.15) {
              const ca = Math.cos(rot);
              const sa = Math.sin(rot);
              const tipX = x + ca * halfLen * depthScale;
              let tipY = y + sa * halfLen * depthScale;
              if (tipY < floorY) tipY = floorY;
              pen.mark({
                x: tipX,
                y: tipY,
                size: width * 1.15,
                aspect: 1.15,
                rot,
                sprite: 'spark',
                color: 'core',
                alpha,
                glow: 0.9,
              });
            }
          }
        }
      }
    },
  });

  // Soft light gathering at the stall, where the streaks hang before swinging back.
  const lightAt = turnStart + holdT * 0.3;
  const lightDur = Math.min(0.75, Math.max(0.35, holdT + 0.3));
  fx.light({
    name: 'light',
    at: lightAt,
    dur: lightDur,
    color: 'primary',
    intensity: keys([0, 0], [0.25, (calm ? 0.45 : 0.72) * (0.7 + 0.3 * push)], [1, 0]),
    radius: Math.max(1, span * 0.7 + spread * 0.28),
  });

  fx.feel({ at: 0.02, shake: 0.035, zoom: 0.006 });
  fx.feel({ at: turnEnd, shake: calm ? 0.03 : 0.065, zoom: calm ? 0.005 : 0.012 });
  fx.sound('whoosh', { volume: calm ? 0.42 : 0.56, pitch: 0.95 });
  fx.sound('sweep', { at: turnStart + holdT * 0.4, volume: calm ? 0.3 : 0.4, pitch: 1.08 });
  fx.sound('whoosh', { at: turnEnd, volume: calm ? 0.45 : 0.6, pitch: 0.82 });
}

export default defineEffect({
  id: 'wind.reversing-streaks',
  title: 'Reversing wind streaks',
  category: 'wind',
  use: 'A gust of wind streaks sweeps across the scene, slows at the turnaround and sweeps back the other way: place it at the centre of the corridor.',
  find: {
    en: [
      'wind streaks reversing direction',
      'wind streaks reverse',
      'reversing wind',
      'wind changes direction',
      'wind shift gust',
      'backdraft streak reversal',
      'wind streaks slowing and turning back',
    ],
    zh: ['风向反转的疾风', '反向风痕', '风逆转', '回卷气流', '风痕掉头'],
  },
  events: ['spell.cast', 'dash'],
  timing: 'once',
  duration: DURATION,
  // Default reach: span 2.1 + the furthest forward streak ~1.22 = 3.32, with room for the soft edge.
  extent: 3.5,
  // At span 2.6, push 1.3 and length 1.3 together the furthest streak reaches ~4.5 units; grit and puffs stay inside.
  extentMax: 4.8,
  kind: 'trail',
  objects: [],
  elemental: true,
  params: {
    count: { default: 80, min: 20, max: 120, about: 'Number of wind streaks filling the corridor.' },
    length: { default: 0.8, min: 0.35, max: 1.3, about: 'Half-length of a streak at full speed, in units.' },
    thickness: { default: 0.11, min: 0.05, max: 0.17, about: 'Half-width of each streak in units.' },
    span: { default: 2.1, min: 1.4, max: 2.6, about: 'Half-width of the corridor the streaks fill, in units.' },
    push: { default: 0.9, min: 0.4, max: 1.3, about: 'Distance the streaks travel forward before slowing and reversing, in units.' },
    spread: { default: 2.2, min: 1, max: 3, about: 'Vertical height of the corridor in units.' },
    hold: { default: 0.24, min: 0.06, max: 0.55, about: 'Seconds the streaks hover almost still at the turnaround before sweeping back.' },
    curl: { default: 0.38, min: 0, max: 0.75, about: 'How far each streak ripples up and down along its length, in units; 0 for straight streaks.' },
    depth: { default: 1.6, min: 0.35, max: 2.4, about: 'Front-to-back depth of the corridor in 3D, in units.' },
    grit: { default: 150, min: 0, max: 220, about: 'Number of sharp dust specks swept along with the streaks; 0 for none.' },
    puffs: { default: 6, min: 0, max: 12, about: 'Number of soft air puffs swelling at the turnaround; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A hard gale: dense, thick streaks that drive far before turning fast, with a heavy burst of grit and puffs.',
      colors: ['#d8f6ff', '#56b6ff', '#ffffff'],
      speed: 1.12,
      params: { count: 62, length: 0.82, thickness: 0.095, span: 2.4, push: 1.1, spread: 2.5, hold: 0.14, curl: 0.22, depth: 2.1, grit: 170, puffs: 10 },
    },
    breeze: {
      about: 'A gentle breeze: sparse, thin curling streaks that drift to a lazy stop and ebb back with a few dust specks.',
      colors: ['#3fd99a', '#0f6f5a', '#d8ffe6'],
      speed: 0.8,
      params: { count: 34, length: 0.58, thickness: 0.07, span: 1.9, push: 0.55, spread: 1.8, hold: 0.42, curl: 0.55, depth: 1.0, grit: 80, puffs: 6 },
    },
    ember: {
      about: 'A scorching ember wind: glowing amber streaks and a thick flurry of hot dry dust hanging at the turn.',
      colors: ['#ff8a1f', '#a62f0d', '#ffd25e'],
      speed: 0.92,
      params: { count: 42, length: 0.78, thickness: 0.075, span: 2.1, push: 1.0, spread: 1.9, hold: 0.34, curl: 0.48, depth: 1.2, grit: 180, puffs: 12 },
    },
    slowTurn: {
      about: 'A heavy, deliberate reversal: the streaks hang at the turnover before sweeping back in a slow arc.',
      colors: ['#c9b8ff', '#6d5bd0', '#f4efff'],
      speed: 0.84,
      params: { count: 40, length: 0.58, thickness: 0.085, span: 2.1, push: 1.05, spread: 1.9, hold: 0.54, curl: 0.18, depth: 1.8, grit: 90, puffs: 9 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
