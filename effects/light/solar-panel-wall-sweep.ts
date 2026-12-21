import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { solarFloorSpill, solarReflection, solarWall } from '../../shapes/solar-panel-wall-sweep.ts';

type Control = 'wallWidth' | 'patchSize' | 'cells' | 'tilt' | 'crossing' | 'glint' | 'sparks' | 'spill';

/** Total length of the sweep in seconds. */
const DURATION = 2.8;
/** Half-height of the wall in effect units; the wall stands on the floor at the effect origin. */
const H = 1.22;
/** Share of the play when the reflected patch's centre reaches the near wall edge. */
const U_START = 0.06;
/** Roles painted by the sparkle glints lifting off the wall. */
const GLINT_ROLES: readonly Role[] = ['core', 'primary', 'accent'];

interface Glint {
  birth: number;
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  tw: number;
  twRate: number;
  spin: number;
  rot: number;
  role: number;
  dens: number;
}

export default defineEffect({
  id: 'light.solar-panel-wall-sweep',
  title: 'Solar panel wall sweep',
  category: 'light',
  use: 'Place on a plain exterior wall when sunlight glancing off a nearby solar panel should sweep a reflected grid of cells and a hot glint across it.',
  find: {
    en: [
      'solar panel reflection sweeping wall',
      'reflected solar cell grid on wall',
      'solar panel glint across wall',
      'panel reflection sweeping a wall',
      'photovoltaic reflection grid',
    ],
    zh: ['太阳能板反光扫过墙面', '太阳能板反射扫墙', '太阳能电池板光斑', '光伏板反光墙', '太阳板网格倒影'],
  },
  events: ['hit.light', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.1,
  center: [0, H],
  kind: 'sweep',
  objects: ['wall'],
  params: {
    wallWidth: {
      default: 2.1, min: 1.5, max: 2.8,
      about: 'Half-width of the wall in effect units; the wall stands on the floor at the origin.',
    },
    patchSize: {
      default: 0.58, min: 0.36, max: 0.76,
      about: 'Half-height of the reflected panel patch as a share of the wall half-height.',
    },
    cells: {
      default: 4, min: 3, max: 7,
      about: 'Solar cells across the reflected panel (rows follow); rounded to a whole number.',
    },
    tilt: {
      default: 0.22, min: -0.45, max: 0.45,
      about: 'Slant of the reflected cell grid and the diagonal path it sweeps across the wall, in radians.',
    },
    crossing: {
      default: 0.72, min: 0.50, max: 0.82,
      about: 'Share of the play the reflected patch takes to cross the wall.',
    },
    glint: {
      default: 1, min: 0.25, max: 1.5,
      about: 'Brightness of the hot specular glint racing across the panel glass.',
    },
    sparks: {
      default: 22, min: 8, max: 40,
      about: 'Sparkle glints lifting off the wall as the reflection passes; rounded to a whole number.',
    },
    spill: {
      default: 0.8, min: 0.25, max: 1.4,
      about: 'Size and strength of the light pool spilled onto the floor beneath the reflection.',
    },
  },
  variants: {
    lowSun: {
      about: 'A big low amber sun casts a slow, broad reflected panel with few large cells and a wide warm pool on the ground.',
      colors: ['#ffc06a', '#8a3b1c', '#ffe3a8', '#fff6e0'],
      speed: 0.85,
      params: { patchSize: 0.72, cells: 3, tilt: 0.10, crossing: 0.80, glint: 0.75, sparks: 10, spill: 1.35 },
    },
    zenith: {
      about: 'Hard noon sky glints off a small dense panel racing across the wall with a razor-bright glint and few sparks.',
      colors: ['#dff6ff', '#3d7fb8', '#9fe8ff', '#ffffff'],
      speed: 1.3,
      params: { wallWidth: 2.0, patchSize: 0.42, cells: 7, tilt: -0.32, crossing: 0.50, glint: 1.5, sparks: 8, spill: 0.45 },
    },
    terracotta: {
      about: 'Sunset light on a broad terracotta wall sweeps a wide warm panel with sparse sparkles and a heavy pool on the ground.',
      colors: ['#ff7040', '#5a1e24', '#ffb070', '#ffe8c8'],
      speed: 0.9,
      params: { wallWidth: 2.7, patchSize: 0.66, cells: 5, tilt: 0.38, crossing: 0.78, glint: 0.6, sparks: 8, spill: 1.25 },
    },
    coldGlass: {
      about: 'A narrow cool steel-blue reflection on a tall wall throws a crisp slanting grid and a swarm of cold sparkles.',
      colors: ['#9ad8ff', '#27405e', '#e8f6ff', '#ffffff'],
      speed: 1.1,
      params: { wallWidth: 1.6, patchSize: 0.5, cells: 6, tilt: -0.18, crossing: 0.60, glint: 1.15, sparks: 30, spill: 0.4 },
    },
  },
  build(fx) {
    const { wallWidth, patchSize, cells, tilt, crossing, glint, sparks, spill } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const W = wallWidth;
    const asp = W / H;
    const cols = Math.round(cells);
    const rows = Math.max(2, Math.min(5, Math.round(cols * 0.68)));
    const seed = fx.rand.range(0, 7.3);
    const flat = fx.look.solid > 0;
    const flatFlag = flat ? 1 : 0;
    const lightFlag = fx.look.backdrop === 'light' ? 1 : 0;

    // The reflected patch is a skewed solar panel in wall-normalised coordinates (wall half-height = 1).
    const pSize = Math.min(0.95, Math.max(0.14, patchSize * k));
    const patchW = 1.34 * pSize;
    const uEnd = U_START + crossing;
    const progress = (u: number): number => clamp01((u - U_START) / Math.max(0.05, crossing));
    const travel = asp + patchW + 0.02;
    const patchCx = (u: number): number => -travel + 2 * travel * progress(u);
    const patchCy = (u: number): number =>
      0.03 + tilt * patchCx(u) * 0.56 + 0.09 * Math.sin(Math.PI * progress(u)) + (seed - 3.6) * 0.018;
    const glintX = (u: number): number => {
      const g = clamp01((progress(u) - 0.05) / 0.86);
      return -(patchW + 0.30) + (2 * patchW + 0.60) * g;
    };

    const wallPos: readonly [number, number] = [0, H];
    const wallSize: readonly [number, number] = [W, H];

    // ---- 1. The receiving wall: a plain exterior wall standing on the floor at the origin.
    fx.shape(solarWall, {
      name: 'wall',
      size: [W, H],
      pos: wallPos,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      alpha: keys([0, 0], [0.045, 1], [0.935, 1], [0.985, 0]),
      p: { rows: Math.max(3, Math.round(cols + 1)), cols: Math.max(2, Math.round(cols)), seed, light: lightFlag },
    });

    // ---- 2. The reflected solar panel patch gliding diagonally across the wall.
    const reflect = {
      cx: patchCx,
      cy: patchCy,
      size: pSize,
      tilt,
      cols,
      rows,
      glintX,
      glint,
      flat: flatFlag,
      seed,
      light: lightFlag,
    };
    fx.shape(solarReflection, {
      name: 'reflection',
      size: [W, H],
      pos: wallPos,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: flat ? 0 : 0.14,
      alpha: keys([0, 0], [0.04, 1], [0.90, 1], [0.97, 0]),
      p: { ...reflect, pass: 0 },
    });

    // ---- 3. The hot glint racing across the panel glass (same part as the cells).
    fx.shape(solarReflection, {
      name: 'reflection',
      size: [W, H],
      pos: wallPos,
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      glow: flat ? 0 : 0.45,
      alpha: keys([0, 0], [0.04, 1], [0.90, 1], [0.97, 0]),
      p: { ...reflect, pass: 1 },
    });

    // ---- 4. Light pool spilled onto the floor in front of the wall, tracking the patch below it.
    const spillK = 0.72 + 0.28 * Math.min(spill, 1.4);
    const poolHW = W * 0.52 * spillK;
    const poolHD = 0.60 * (0.78 + 0.22 * Math.min(spill, 1.4));
    const poolClamp = Math.max(0.1, W - poolHW);
    const poolX = (u: number): number => Math.min(poolClamp, Math.max(-poolClamp, patchCx(u) * H));
    const poolAlpha = (u: number): number => Math.pow(clamp01(Math.sin(Math.PI * progress(u))), 0.7);
    fx.shape(solarFloorSpill, {
      name: 'floorSpill',
      space: 'ground',
      pos: (u: number) => [poolX(u), -0.62] as const,
      size: [poolHW, poolHD],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: flat ? 0 : 0.28,
      alpha: poolAlpha,
      p: { power: spill, flat: flatFlag, seed },
    });

    // ---- 5. Sparkle glints lifting off the lit cells into the air in front of the wall.
    const count = Math.max(1, Math.round(sparks * fx.intensity));
    fx.sim<Glint[]>({
      name: 'glints',
      init(rng) {
        const parts: Glint[] = [];
        for (let i = 0; i < count; i += 1) {
          const uB = U_START + crossing * (0.08 + 0.62 * rng.next());
          const birth = uB * DURATION;
          const px = patchCx(uB) * H;
          const py = H + patchCy(uB) * H;
          const lx = (rng.next() * 2 - 1) * patchW * H * 0.72;
          const ly = (rng.next() * 2 - 1) * pSize * H * 0.70;
          const x0 = Math.min(W - 0.22, Math.max(-(W - 0.22), px + lx));
          const y0 = Math.min(2 * H - 0.14, Math.max(0.28, py + ly));
          parts.push({
            birth,
            x0,
            y0,
            z0: 0.04 + 0.10 * rng.next(),
            vx: (rng.next() * 2 - 1) * 0.22,
            vy: 0.34 + rng.next() * 0.42,
            vz: 0.75 + rng.next() * 1.1,
            life: 0.42 + rng.next() * 0.40,
            size: (0.12 + rng.next() * 0.09) * k,
            tw: rng.next() * 6.2831853,
            twRate: 8 + rng.next() * 9,
            spin: (rng.next() * 2 - 1) * 1.4,
            rot: rng.next() * 6.2831853,
            role: Math.floor(rng.next() * 3),
            dens: rng.next(),
          });
        }
        return parts;
      },
      step() {
        // Motion is closed-form in draw (birth time, drag, gravity and wind), so there is no state to advance.
      },
      draw(state, pen, t, io) {
        const parts = state as Glint[];
        const dens = Math.min(1, Math.max(0, io.density));
        const drag = 2.2;
        for (let i = 0; i < parts.length; i += 1) {
          const p = parts[i]!;
          const age = t - p.birth;
          if (p.dens < dens && age > 0 && age < p.life) {
            const v = age / p.life;
            const damp = (1 - Math.exp(-drag * age)) / drag;
            const windPush = io.wind * (age - damp) / drag;
            const gravPull = -1.7 * io.gravity * (age - damp) / drag;
            const x = p.x0 + p.vx * damp + windPush;
            const y = p.y0 + p.vy * damp + gravPull;
            const z = p.z0 + p.vz * damp;
            const fade = Math.sin(Math.PI * v);
            const twinkle = 0.68 + 0.32 * Math.sin(p.tw + age * p.twRate);
            const size = p.size * (flat ? Math.pow(fade, 0.55) : fade) * twinkle;
            if (size > 0.004) {
              const alpha = flat ? 1 : Math.min(1, fade * 1.7);
              pen.mark({
                x,
                y,
                z,
                size,
                sprite: 'flare',
                color: GLINT_ROLES[p.role % 3]!,
                alpha,
                rot: p.rot + age * p.spin,
                aspect: 1,
                glow: 0.85,
                rand: p.dens,
              });
            }
          }
        }
      },
    });

    fx.sound('sweep', { at: 0.16, volume: 0.22, pitch: 1.22 });
    fx.sound('sparkle', { at: 0.86, volume: 0.16, pitch: 1.38 });
  },
});
