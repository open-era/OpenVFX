import { defineEffect, clamp01, TAU } from '../../core/index.ts';
import type { Fx, Role, RngLike } from '../../core/index.ts';
import { windVectorGrid, windFieldGlow } from '../../shapes/vector-grid.ts';

type Param =
  | 'reach'
  | 'cells'
  | 'arrowLength'
  | 'arrowWidth'
  | 'gust'
  | 'swirl'
  | 'evolution'
  | 'streamers'
  | 'airDepth';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Seconds the field collapses and the airborne streaks thin away after stop().
const RELEASE = 0.55;
// Grid inset inside the shape quad, matching spanG in shapes/vector-grid.ts so arrows never clip at the quad edge.
const SPAN_G = 0.86;
// Field coordinate scale from effect units: q = pos * (1.05 / SPAN_G) / reach, matching the shapes' lookup.
const Q_SCALE = 1.05 / SPAN_G;
// Average life of one drifting streak in seconds; used to size the population from a rate per second.
const STREAK_LIFE = 0.7;

interface AirStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  zBase: number;
  bobFreq: number;
  bobPhase: number;
  sizeK: number;
  aspect: number;
  r: number;
}

interface AirState {
  items: AirStreak[];
}

/** The analytic wind field shared with shapes/vector-grid.ts (same waves, vortex, drift and constants). */
function windAt(qx: number, qy: number, tPh: number, ph: number, swirl: number, gust: number): [number, number] {
  let wu = 0.41;
  let wv = 0;
  const wa = Math.cos(0.05 * qx + 0.15 * qy + 4.25 + ph + 2 * tPh) * 0.5 * swirl;
  wu += wa * 0.15;
  wv -= wa * 0.05;
  const wb = Math.cos(-1.39 * qx + 1.7 * qy + 5.37 + ph + 2 * tPh) * 0.36 * swirl;
  wu += wb * 1.7;
  wv += wb * 1.39;
  const wc = Math.cos(1.59 * qx + 0.91 * qy + 2.05 + ph + 2 * tPh) * 0.43 * swirl;
  wu += wc * 0.91;
  wv -= wc * 1.59;
  const vcx = 0.52 * Math.cos(tPh + 3.12 + ph);
  const vcy = 0.52 * Math.sin(tPh + 3.12 + ph);
  const dx = qx - vcx;
  const dy = qy - vcy;
  const vf = Math.exp(-(dx * dx + dy * dy) * 2.65) * 0.93 * swirl;
  wu -= dy * vf;
  wv += dx * vf;
  const g = Math.max(gust, 0.05);
  return [wu * g, wv * g];
}

/** Shared builder for normal and reduced-motion (`calm`) plays, so both keep the same silhouette and sounds. */
function make(fx: Fx<Param>, calm: boolean): void {
  const reach = fx.p.reach;
  const cells = Math.max(2, Math.round(fx.p.cells));
  const arrowLength = fx.p.arrowLength;
  const arrowWidth = fx.p.arrowWidth;
  const gust = fx.p.gust;
  const swirl = fx.p.swirl;
  // Whole gust cycles per period keep the looping pattern seamless in every theme.
  const evolution = calm ? 1 : Math.max(1, Math.round(fx.p.evolution));
  const airDepth = fx.p.airDepth;
  const soft = fx.look.edge > 0.2;
  // Flat themes draw marks larger and blockier, so keep the streaks quieter there than on soft themes.
  const streakScale = calm ? 0.45 : 1;
  const streamers = Math.max(0, Math.round(fx.p.streamers * fx.intensity * streakScale));

  const phase = fx.rand.next();
  const flowK = calm ? 0.55 : 1;
  const span = 0.72 * reach;
  const bound = 0.92 * reach;

  // ---- 1. Ground wash beneath the arrows: luminous pools on soft themes, tinted cell tiles on flat themes.
  fx.shape(windFieldGlow, {
    name: 'fieldGlow',
    space: 'ground',
    pos: [0, 0, 0.015],
    size: reach,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { cells, gust, swirl, evolution, phase, open: 1 },
    close: { size: (u) => 1 - u },
  });

  // ---- 2. Ground quiver grid: one colored wind arrow per cell, direction, length and colour from the field.
  fx.shape(windVectorGrid, {
    name: 'vectorGrid',
    space: 'ground',
    pos: [0, 0, 0.03],
    size: reach,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    p: { cells, arrowLength, arrowWidth, gust, swirl, evolution, phase, open: 1 },
    close: { size: (u) => 1 - u },
  });

  // ---- 3. Airborne streaks drifting along the same wind field, in a volume above the grid: in ground space their
  //        x/y run over the field and z is real height in the 3D floor view (and out of plane in flat views).
  if (streamers > 0 && !fx.partOff('airStreams')) {
    const count = Math.max(1, Math.round(streamers * STREAK_LIFE * (soft ? 1 : 0.7)));
    const sizeK = (0.65 + 0.35 * airDepth) * (soft ? 1 : 0.75);
    const speedK = 1.9 * flowK;
    const ph = TAU * phase;

    const spawn = (s: AirStreak, rng: RngLike): void => {
      s.x = rng.range(-span, span);
      s.y = rng.range(-span, span);
      s.vx = 0;
      s.vy = 0;
      s.life = rng.range(0.5, 1.0);
      s.zBase = rng.range(0.08, 0.85);
      s.bobFreq = rng.range(0.5, 1.1);
      s.bobPhase = rng.range(0, 1);
      s.sizeK = rng.range(0.6, 1.0);
      s.aspect = rng.range(2.0, 3.4);
      s.r = rng.next();
    };

    fx.sim<AirState>({
      name: 'airStreams',
      space: 'ground',
      init(rng) {
        const items: AirStreak[] = [];
        for (let i = 0; i < count; i += 1) {
          const s: AirStreak = {
            x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0.7,
            zBase: 0.3, bobFreq: 0.8, bobPhase: 0, sizeK: 0.8, aspect: 2.6, r: 0,
          };
          spawn(s, rng);
          // Stagger the opening so the streaks stream in after the grid rises instead of popping in together.
          s.age = -rng.range(0, 0.75);
          items.push(s);
        }
        return { items };
      },
      step(state, dt, t, rng, io) {
        const tPh = TAU * evolution * (t / PERIOD);
        for (const s of state.items) {
          if (s.age < 0) {
            s.age += dt;
            if (s.age >= 0) s.age = 0;
          } else {
            s.age += dt;
            const qx = (s.x * Q_SCALE) / reach;
            const qy = (s.y * Q_SCALE) / reach;
            const [wx, wy] = windAt(qx, qy, tPh, ph, swirl, gust);
            const k = 1 - Math.exp(-2.0 * dt);
            s.vx += (wx * speedK - s.vx) * k;
            s.vy += (wy * speedK - s.vy) * k;
            s.vx += io.wind * 0.35 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const out = Math.abs(s.x) > bound || Math.abs(s.y) > bound;
            if (!io.stopped && (s.age >= s.life || out)) {
              spawn(s, rng);
              s.age = 0;
            }
          }
        }
      },
      draw(state, pen, t, io) {
        if (io.partOff('airStreams')) return;
        // Shrink away over the release before it ends so no mark lingers as a ghost in the flat themes.
        const releaseK = io.stopped ? clamp01(1 - io.sinceStop / (RELEASE * 0.85)) : 1;
        const tPh = TAU * evolution * (t / PERIOD);
        if (releaseK > 0.01) {
          for (const s of state.items) {
            const alive = s.age >= 0 && (io.stopped || s.age < s.life);
            if (alive) {
              const qx = (s.x * Q_SCALE) / reach;
              const qy = (s.y * Q_SCALE) / reach;
              const [wx, wy] = windAt(qx, qy, tPh, ph, swirl, gust);
              const speed = Math.hypot(wx, wy);
              const role: Role = speed < 0.55 ? 'secondary' : speed < 1.0 ? 'primary' : 'accent';
              const rot = Math.atan2(wy, wx);
              const env = io.stopped ? 1 : Math.min(clamp01(s.age / 0.1), clamp01((s.life - s.age) / 0.14));
              if (env > 0.02) {
                const z = Math.max(
                  0.02,
                  s.zBase * airDepth + 0.05 * airDepth * Math.sin(TAU * s.bobFreq * t + s.bobPhase) - 0.04 * io.gravity * s.age * s.age,
                );
                pen.mark({
                  x: s.x,
                  y: s.y,
                  z,
                  size: 0.055 * sizeK * s.sizeK * env * releaseK,
                  aspect: s.aspect,
                  rot,
                  sprite: 'spark',
                  color: role,
                  alpha: 1,
                  glow: soft ? 0.6 : 0.05,
                  rand: s.r,
                });
              }
            }
          }
        }
      },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.42 + 0.12 * gust, pitch: 0.86 + 0.12 * gust });
  fx.sound('sweep', { when: 'stop', volume: 0.32, pitch: 0.85 });
}

export default defineEffect({
  id: 'wind.vector-grid',
  title: 'Wind vector grid',
  category: 'wind',
  use: 'Play over an open wind zone on the floor: a grid of colored arrows shows wind direction, gusts and calm spots across the field while streaks of air drift above it, held until the wind dies down.',
  find: {
    en: ['wind vector grid', 'wind field', 'vector field', 'wind map', 'wind arrows', 'quiver plot', 'flow field', 'air current grid', 'wind grid'],
    zh: ['风矢量网格', '风向网格', '风场', '矢量场', '风箭头', '气流网格'],
  },
  events: ['weather.storm', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.6,
  extentMax: 4.4,
  elemental: true,
  kind: 'wave',
  objects: [],
  params: {
    reach: { default: 2.6, min: 1.4, max: 4.2, about: 'Half-size of the wind field square in units; the arrows and the drifting air cover a field this wide.' },
    cells: { default: 6, min: 4, max: 9, about: 'Arrows per side of the ground grid; rounded to a whole number, 4 for a coarse field and 9 for a fine one.' },
    arrowLength: { default: 1, min: 0.55, max: 1.25, about: 'Length of the wind arrows relative to their grid cell.' },
    arrowWidth: { default: 1, min: 0.55, max: 1.7, about: 'Thickness of the wind arrow shafts and heads.' },
    gust: { default: 1, min: 0.45, max: 1.9, about: 'Overall wind strength: higher values lengthen arrows and push more cells into the brighter faster speed bands.' },
    swirl: { default: 1, min: 0.25, max: 2.1, about: 'How much the field curls and changes direction around eddies instead of a steady drift; 0.25 nearly straightens the flow.' },
    evolution: { default: 2, min: 1, max: 4, about: 'Whole number of gust cycles the field pattern runs through each period; rounded to a whole number, 1 drifts slowly and 4 churns quickly.' },
    streamers: { default: 90, min: 0, max: 240, about: 'Airborne wind streaks drifting above the grid per second; 0 for none.' },
    airDepth: { default: 1, min: 0.35, max: 1.8, about: 'Height of the airborne streak layer above the ground field in units, from a low thin veil to a taller layer with larger streaks.' },
  },
  variants: {
    gale: {
      about: 'A strong wind field: longer thick arrows, more fast cells and dense streaks racing over a finer grid.',
      colors: ['#3fd8ff', '#1e5bd6', '#fff2a8'],
      params: { gust: 1.55, arrowLength: 1.16, arrowWidth: 1.24, cells: 7, streamers: 200, evolution: 3 },
      speed: 1.2,
    },
    breeze: {
      about: 'A gentle breeze: short sparse arrows on a coarse grid with only a few slow drifting streaks.',
      colors: ['#62e6a8', '#1e8c6a', '#f2ffb0'],
      params: { gust: 0.6, swirl: 0.55, arrowLength: 0.82, cells: 5, streamers: 45, airDepth: 0.7 },
      speed: 0.8,
    },
    vortex: {
      about: 'A tightly swirling field: strong curling gusts, thick arrows on a fine grid and a tall column of streaks.',
      colors: ['#c77bff', '#6a2ce0', '#ff7ad9'],
      params: { swirl: 1.9, gust: 1.15, cells: 7, arrowWidth: 1.35, airDepth: 1.5, streamers: 150, evolution: 3 },
    },
    blueprint: {
      about: 'A clean diagram look: thin arrows on a wide grid with no airborne streaks, like a calm wind map.',
      colors: ['#9be7ff', '#2a7fb8', '#ffffff'],
      parts: { airStreams: { off: true } },
      params: { cells: 8, arrowLength: 0.9, arrowWidth: 0.65, gust: 1.05, swirl: 0.85, evolution: 1, streamers: 0 },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
