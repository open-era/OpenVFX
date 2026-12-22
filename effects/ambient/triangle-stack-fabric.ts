import { clamp01, defineEffect, ease, keys, lerp, ramp } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { clothWeave } from '../../shapes/cloth-weave.ts';

const DURATION = 2.7;
/** Triangle prism: base along local up = 0, apex at TRI_H, thickness along away, centred on right = 0. */
const TRI_H = 0.74;
const TRI_THICK = 0.3;
const TRI_BEVEL = 0.032;
/** tan(15°): keeps a stacked upright solid aligned with 2D view shapes over the 30° flat floor projection. */
const TAN15 = 0.2679491924311227;

const TRI: { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel: number } = {
  kind: 'extrude',
  outline: [[-0.5, 0], [0.5, 0], [0, TRI_H]],
  depth: TRI_THICK,
  bevel: TRI_BEVEL,
};

type P = 'tiles' | 'tile' | 'spacing' | 'gather' | 'spread' | 'cloth' | 'threads' | 'flare';

function smooth(t: number): number {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ambient.triangle-stack-fabric',
  title: 'Triangles stacking on fabric',
  category: 'ambient',
  use: 'Play on a cloth-covered surface or a textile display where loose triangular pieces rise and stack into a tall vertical column.',
  find: {
    en: ['triangles stacking vertically on fabric', 'triangular pieces stacking on cloth', 'stacked triangles on cloth', 'folded fabric triangles piling into a tower', 'vertical triangle stack on fabric'],
    zh: ['三角形在布料上竖直堆叠', '布上叠起的三角片', '布料上三角形叠成柱', '三角形竖向堆叠'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 2.1,
  extentMax: 3.2,
  kind: 'growth',
  objects: ['cloth'],
  params: {
    tiles: { default: 5, min: 3, max: 6, about: 'Number of triangles stacked in the column.' },
    tile: { default: 0.68, min: 0.56, max: 0.74, about: 'Size of each triangle.' },
    spacing: { default: 0.9, min: 0.82, max: 1.05, about: 'Vertical spacing between stacked triangles in triangle heights.' },
    gather: { default: 1.25, min: 0.85, max: 1.55, about: 'Seconds until the top triangle locks into the stack.' },
    spread: { default: 0.45, min: 0.25, max: 0.62, about: 'How far from the stack the loose triangles start, as a share of the cloth.' },
    cloth: { default: 1.35, min: 1.15, max: 1.55, about: 'Half-width of the cloth under the stack.' },
    threads: { default: 16, min: 6, max: 26, about: 'Stitch sparks lifting off the fabric per second.' },
    flare: { default: 0.9, min: 0.6, max: 1.3, about: 'Reach of the bright flare when the stack locks.' },
  },
  variants: {
    patchwork: {
      about: 'Four broad, softly coloured triangles settle slowly onto a wide quilt of cloth.',
      colors: ['#e59a7b', '#7d5a8c', '#ffd9a0'],
      params: { tiles: 4, tile: 0.74, cloth: 1.45, gather: 1.45, spread: 0.58 },
      speed: 0.86,
    },
    bunting: {
      about: 'Six small bright triangles snap up into a tight striped stack with a quick flare.',
      colors: ['#ff4d6d', '#1f5fd6', '#ffe066'],
      params: { tiles: 6, tile: 0.56, spacing: 0.84, gather: 0.95, threads: 24, flare: 1.15 },
      speed: 1.18,
    },
    origami: {
      about: 'Three large tall triangles rise over a narrow cloth with only a few sparks.',
      colors: ['#e8eefc', '#33415f', '#7fb7ff'],
      params: { tiles: 3, tile: 0.74, spacing: 1.02, cloth: 1.18, spread: 0.3, flare: 0.7, threads: 8 },
      parts: { threads: { density: 0.6 } },
    },
  },
  build(fx) {
    const { tiles, tile, spacing, gather, spread, cloth, threads, flare } = fx.p as Record<P, number>;
    const n = Math.round(tiles);
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const calm = fx.reduced;
    const rnd = (a: number, b: number): number => a + (b - a) * fx.rand.next();
    const clothSpan = cloth;
    const step = TRI_H * tile * spacing;
    const leaveStart = DURATION - 0.62;
    const leaveDur = 0.3;
    const clothLeave = leaveStart + 0.24;
    const flight = Math.min(0.46, 0.55 * gather);
    const firstStart = 0.07;
    const stagger = n > 1 ? Math.max(0.03, (gather - firstStart - flight) / (n - 1)) : 0;
    const baseAng = fx.rand.next() * Math.PI * 2;

    // Seats in space: each triangle nests slightly askew above the one below, alternating side to side.
    const seat = Array.from({ length: n }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * 0.03 * tile + rnd(-0.025, 0.025),
      away: rnd(-0.03, 0.03),
      yaw: (i % 2 ? 1 : -1) * (0.1 + rnd(0, 0.05)),
      lean: rnd(-0.055, 0.055) + (i % 2 ? 1 : -1) * 0.02,
      h: 0.02 + i * step,
    }));
    const seatTop = (n - 1) * step;
    // Screen height of the finished top in the 30° flat projection of the stack.
    const topScreen = seatTop + 0.866 * TRI_H * tile;

    // Striped fabric spread on the ground beneath the stack; it opens with the play and folds away at the end.
    const clothSize = (u: number): number => {
      const t = u * DURATION;
      const open = 0.86 + 0.14 * ease.outCubic(clamp01(t / 0.16));
      const foldAway = 1 - smooth((t - clothLeave) / (DURATION - clothLeave - 0.02));
      return clothSpan * open * foldAway;
    };
    fx.shape(clothWeave, {
      name: 'cloth', dur: DURATION, space: 'ground', pos: [0, -0.14, 0.006],
      size: [clothSize, (u: number) => clothSize(u) * 0.7],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { fold: 0.5, weave: 16 + cloth * 4 },
    });

    // One solid triangular prism per stack position; it tumbles in from its spot on the cloth and settles upright.
    for (let i = 0; i < n; i += 1) {
      const s = seat[i]!;
      const rank = n > 1 ? i / (n - 1) : 0;
      const startT = firstStart + i * stagger;
      const landT = startT + flight;
      const layerDur = DURATION - startT;
      const ang = baseAng + (i * Math.PI * 2) / n + rnd(-0.34, 0.34);
      const r0 = spread * clothSpan * rnd(0.62, 1);
      const startX = Math.cos(ang) * r0;
      const startAway = Math.sin(ang) * r0;
      const startYaw = s.yaw + rnd(-0.8, 0.8);
      const startTilt = (i % 2 ? 1 : -1) * rnd(0.85, 1.2);
      const startH = 0.06 + 0.44 * tile * Math.abs(Math.sin(startTilt));
      const arcH = (0.16 + 0.12 * rank + 0.1 * tile) * (calm ? 0.55 : 1);
      const collapseShift = 0.018 * (n - 1 - i);

      const flightAt = (t: number): { p: number; e: number; settle: number } => {
        const p = clamp01(t / flight);
        return { p, e: ease.outCubic(p), settle: Math.max(0, t - flight) };
      };

      fx.mesh({
        name: 'triangles', at: startT, dur: layerDur, geometry: TRI,
        size: (u: number) => {
          const t = u * layerDur;
          const open = ease.outCubic(clamp01(t / 0.14));
          const foldAway = smooth((startT + t - leaveStart - collapseShift) / leaveDur);
          return tile * open * (1 - foldAway);
        },
        pos: (u: number): [number, number, number] => {
          const t = u * layerDur;
          const { p, e, settle } = flightAt(t);
          const arc = arcH * Math.sin(Math.PI * Math.pow(p, 0.82));
          const bounce = -0.015 * Math.exp(-settle * 11) * Math.sin(settle * 26);
          const drop = smooth((startT + t - leaveStart - collapseShift) / leaveDur);
          const h = lerp(lerp(startH, s.h, e) + arc, 0.02, drop) + bounce;
          return [lerp(startX, s.x, e), lerp(startAway, s.away, e) + h * TAN15, h];
        },
        rot: (u: number) => {
          const t = u * layerDur;
          const { e, settle } = flightAt(t);
          const target = s.yaw + Math.exp(-settle * 10) * Math.sin(settle * 22) * 0.16;
          return lerp(startYaw, target, e);
        },
        tilt: (u: number) => {
          const t = u * layerDur;
          const { e, settle } = flightAt(t);
          const target = s.lean + Math.exp(-settle * 12) * Math.sin(settle * 25) * 0.09;
          return lerp(startTilt, target, e);
        },
        spin: 0, variation: 0,
        color: i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'accent',
        color2: i % 2 ? 'accent' : 'secondary',
        color3: 'core',
        rim: 0.62, emissive: soft ? 0.08 : 0.16,
        fallback: 'none',
      });
      fx.sound('pop', { at: landT, pitch: 0.7 + 0.13 * i, volume: 0.22 });
    }

    // Stitch sparks lifting off the cloth while the stack builds, fanned through depth in 3D hosts.
    fx.sprites({
      name: 'threads', sprite: 'spark', at: 0.08, dur: DURATION - 0.08 - 0.92,
      rate: threads * fx.intensity, life: [0.42, 0.82],
      from: { shape: 'disc', r: spread * clothSpan * 0.95, at: [0, 0.18] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.22, 0], r: 0.5 }, tilt: 0.2 },
      speed: [0.18 * (calm ? 0.45 : 1), 0.62 * (calm ? 0.45 : 1)], drag: 2.0, gravity: -0.85,
      size: [0.026 * k, 0.06 * k], aspect: [1.6, 3.0], rot: 'velocity',
      sizeOver: keys([0, 0.2], [0.14, 1], [0.66, 0.72], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 0.95], [0.58, 0.8], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.85,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7 * (0.3 + 0.7 * p.u),
    });

    // Contact ripple spreading across the cloth when the top triangle locks the stack.
    fx.shape(ring, {
      name: 'seam', space: 'ground', at: gather, dur: 0.72, pos: [0, -0.14, 0.02], size: clothSpan * 0.82,
      color: 'secondary', color2: 'core', glow: soft ? 0.55 : 0,
      alpha: keys([0, 0.9], [0.5, 0.7], [0.86, 0], [1, 0]),
      p: { radius: ramp(0.16, 0.94, ease.outCubic), width: ramp(0.14, 0.02, ease.out), bloom: 1 },
    });

    // Completion flare over the top triangle.
    const reach = flare * (0.7 + 0.3 * k) * (calm ? 0.7 : 1);
    const flareEnv = (u: number): number => ease.outCubic(clamp01(u / 0.22)) * (1 - smooth((u - 0.26) / 0.74));
    const topPos: [number, number, number] = [0, topScreen, 0.05];
    if (soft) fx.shape(glow, {
      name: 'flare', at: gather, dur: 0.64, pos: topPos, size: (u: number) => reach * 0.66 * flareEnv(u),
      color: 'accent', color2: 'core', glow: 1, alpha: 0.72, p: { radius: 0.94, power: 2 },
    });
    fx.shape(burst, {
      name: 'flare', at: gather, dur: 0.64, pos: topPos, size: (u: number) => reach * 0.58 * flareEnv(u),
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.7,
      p: { radius: 0.9, spikes: 8, sharp: 1.7, inner: 0.22, jitter: 0.45 },
    });

    fx.signal('stacked', gather);
    fx.sound('chime', { at: gather, volume: 0.3 });
    fx.feel({ at: gather, shake: 0.05 });
  },
});
