import { TAU, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Param = 'ringCount' | 'drawTime' | 'dotSize' | 'radius' | 'squash' | 'lineWidth' | 'tilt' | 'orbit';

/** The whole play, in seconds: a multiple of 1/3 s, so the stepped themes land on whole drawings. */
const D = 3;
/** The first ring starts to be drawn here. */
const START = 0.2;
/** The last ring is closed by this time, however many rings and however slow the pen. */
const DRAWN = 2.05;
/** The atom holds still to HOLD, then draws itself in and shrinks away to GONE. Nothing is drawn after GONE. */
const HOLD = 2.4;
const GONE = 2.88;
/** Seconds an electron takes to snap into its ring. */
const SNAP = 0.2;

const ROLES: readonly Role[] = ['primary', 'secondary', 'accent'];

export default defineEffect({
  id: 'ambient.atomic-age',
  title: 'Electron ring draw',
  category: 'ambient',
  kind: 'trace',
  use: 'A retro atom emblem that draws itself: a pen traces tilted ellipses round a nucleus and an electron snaps onto each. Play it behind a title, on a loading screen or on a science-themed menu.',
  find: {
    en: ['atom', 'atomic', 'electron', 'orbit', 'nucleus', 'retro future', 'science logo', 'draw on', 'emblem', 'orbits'],
    zh: ['原子', '电子', '轨道', '原子核', '复古未来', '科学标志', '描线', '徽标'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: D,
  extent: 1.6,
  extentMax: 2.5,
  elemental: true,
  source: 'atomic-age/electron-ring-draw',
  params: {
    ringCount: { default: 3, min: 1, max: 5, about: 'How many orbit rings the pen draws, spread evenly round the nucleus. Rounded to a whole number.' },
    drawTime: { default: 0.6, min: 0.3, max: 0.9, about: 'Seconds the pen takes to draw one ring; with many rings the rings start closer together so all are drawn in time.' },
    dotSize: { default: 1, min: 0.5, max: 2, about: 'Size of the nucleus, the pen point and the electrons; 2 is twice as big.' },
    radius: { default: 1.2, min: 0.8, max: 1.8, about: 'Half the length of each ring, in units.' },
    squash: { default: 0.4, min: 0.25, max: 0.7, about: 'How round the rings are: 0.25 a thin ellipse, 0.7 almost a circle.' },
    lineWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the drawn rings; 2 is twice as thick.' },
    tilt: { default: 0, min: -60, max: 60, about: 'Turns the whole atom, in degrees: 0 puts the first ring flat.' },
    orbit: { default: 0.3, min: 0, max: 1, about: 'Turns a second each electron runs round its ring once it has snapped on; 0 for electrons that stay where they land.' },
  },
  variants: {
    blueprint: {
      about: 'White-blue drafting lines with small still electrons, like a plan on a drawing board.',
      colors: ['#e8f4ff', '#6fb4ff', '#2f7bff', '#ffffff'], params: { lineWidth: 0.6, dotSize: 0.7, orbit: 0, squash: 0.35 }, parts: { halo: { off: true } },
    },
    sputnik: {
      about: 'Five thin, quick rings round a small bright nucleus, in the cold silver of a space-race emblem.',
      colors: ['#d8e6ff', '#7f93c8', '#ff8a3d', '#ffffff'], params: { ringCount: 5, lineWidth: 0.6, drawTime: 0.35, dotSize: 0.7, orbit: 0.6 },
    },
    proton: {
      about: 'One slow ring round a big nucleus, for a single bold mark.',
      params: { ringCount: 1, drawTime: 0.9, dotSize: 1.8, lineWidth: 1.6, squash: 0.5, orbit: 0.2 }, speed: 0.9,
    },
    uranium: {
      about: 'A glowing green atom of plump, heavy rings with fast electrons, for a reactor or a mad-science lab.',
      colors: ['#7cff6b', '#1f9d3a', '#d8ff4a', '#f4ffd0'], params: { squash: 0.6, lineWidth: 1.5, dotSize: 1.3, orbit: 0.8, radius: 1.4 },
    },
    outline: {
      about: 'Only the drawn rings: no nucleus, no electrons, for use as a frame or a border.',
      parts: { nucleus: { off: true }, electrons: { off: true }, pen: { off: true } }, params: { lineWidth: 1.3 },
    },
  },
  build(fx) {
    const n = Math.max(1, Math.round(fx.p.ringCount));
    const draw = fx.p.drawTime;
    const dot = fx.p.dotSize;
    const R = fx.p.radius;
    const sq = fx.p.squash;
    const spin = fx.p.orbit;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const turn = (fx.p.tilt * Math.PI) / 180;
    // Rings start this far apart: as far as the pen's own time, less if the last one would not be closed by DRAWN.
    const gap = n > 1 ? Math.min(0.85 * draw, (DRAWN - START - draw) / (n - 1)) : 0;
    const startOf = (i: number): number => START + i * gap;
    const snapOf = (i: number): number => startOf(i) + draw;
    // What the atom is made of leaves together: shrinks over the last moments and is gone by GONE.
    const away = (t: number): number => 1 - ease.in(clamp01((t - HOLD) / (GONE - HOLD)));

    // A point of ring i at angle a (turns of the ring, 0 at the start of the line).
    // Each ring is a true 3D circle of radius R whose 2D projection keeps the authored ellipse squash.
    const zScale = Math.sqrt(Math.max(0.25, 1 - sq * sq));
    const phase = fx.rand.range(0, 1);
    const at = (i: number, a: number): [number, number, number] => {
      const rot = turn + (i * Math.PI) / n;
      const theta = (a + phase) * TAU;
      const x = R * Math.cos(theta);
      const s = Math.sin(theta);
      const y = R * sq * s;
      const z = R * zScale * s * (i % 2 === 0 ? 1 : -1);
      return [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot), z];
    };
    // Ring i is coloured as its place in the roles: so a list of three colours gives three rings.
    const roleOf = (i: number): Role => ROLES[i % 3] ?? 'primary';
    const nextOf = (i: number): Role => ROLES[(i + 1) % 3] ?? 'secondary';
    const thirdOf = (i: number): Role => ROLES[(i + 2) % 3] ?? 'accent';

    // ---- the halo: a faint pool of light round the nucleus, for soft themes. It comes up with the first ring.
    if (soft) {
      fx.shape(glow, {
        name: 'halo', at: START, size: (u) => 1.25 * R * away(START + u * (D - START)) * (0.5 + 0.5 * ease.outCubic(clamp01(u * 5))),
        color: 'primary', color2: 'core', glow: 1, alpha: (u) => 0.28 * (0.3 + 0.7 * clamp01((START + u * (D - START) - 0.5) / 1.5)), p: { power: 2 },
      });
    }

    // ---- the nucleus: a solid dot that is there from the start and settles with a little overshoot.
    const nr = 0.24 * dot;
    fx.shape(disc, {
      name: 'nucleus', pos: [0, 0, 0], size: (u) => (nr / 0.45) * away(u * D) * ease.outBack(clamp01(u * D / 0.25)), color: 'primary', color2: 'core', glow: 0.9,
      p: { radius: 0.45, hole: -0.1, bloom: 0.8 },
    });
    fx.light({
      name: 'nucleus', pos: [0, 0], color: 'primary', radius: 2 * R + 0.5,
      intensity: (u) => 0.9 * away(u * D) * ease.outCubic(clamp01(u * D / 0.3)),
    });

    for (let i = 0; i < n; i += 1) {
      const t0 = startOf(i);
      const span = D - t0;
      const abs = (u: number): number => t0 + u * span;
      const first = roleOf(i);
      // The ring: the pen's line, drawn from its start round to its end, then drawn in again from its start.
      const w = 0.075 * fx.p.lineWidth * (flat ? chunk : 1);
      fx.ribbon({
        name: 'rings', at: t0, path: (s) => at(i, s),
        head: (u) => ease.inOut(clamp01((abs(u) - t0) / draw)),
        tail: (u) => ease.in(clamp01((abs(u) - HOLD) / (GONE - HOLD - 0.1))),
        width: (u) => w * (1 - ease.in(clamp01((abs(u) - (GONE - 0.15)) / 0.12))),
        taper: () => 1,
        color: flat ? [first, first] : [first, nextOf(i)], alpha: 1, glow: 0.7, segments: 72,
      });
      // The pen: a bright point at the head of the line while it draws, gone as the ring closes.
      const penEnd = draw + 0.06;
      fx.shape(disc, {
        name: 'pen', at: t0, dur: penEnd,
        pos: (u) => at(i, ease.inOut(clamp01((u * penEnd) / draw))),
        size: (u) => (0.1 * dot / 0.3) * (u > 0.8 ? 1 - 0.5 * ((u - 0.8) / 0.2) : 1), color: first, color2: 'core', glow: 1, p: { radius: 0.3, hole: -0.1, bloom: 1 },
      });
      // The electron: snaps onto the ring where the pen finishes, with a small overshoot, then runs round its ring.
      const ts = snapOf(i);
      const e0 = D - ts;
      fx.shape(disc, {
        name: 'electrons', at: ts, pos: (u) => at(i, spin * (u * e0)),
        size: (u) => (0.11 * dot / 0.3) * ease.outBack(clamp01((u * e0) / SNAP)) * away(ts + u * e0),
        color: thirdOf(i), color2: 'core', glow: 1, p: { radius: 0.3, hole: -0.1, bloom: 1 },
      });
      // A tiny ring of light where it lands.
      if (soft) {
        fx.shape(disc, {
          name: 'electrons', at: ts, dur: 0.3, pos: at(i, 0), size: (u) => (0.06 + 0.12 * ease.out(u)) * dot / 0.4,
          color: thirdOf(i), color2: 'core', glow: 1, alpha: keys([0, 0.6], [1, 0]), p: { radius: 0.4, hole: 0.25, bloom: 1 },
        });
      }
      fx.sound('pop', { at: ts, volume: 0.35, pitch: 1 + 0.12 * i });
    }

    fx.sound('charge', { at: 0.05, volume: 0.35 });
    fx.sound('sparkle', { at: Math.min(DRAWN, snapOf(n - 1) + 0.05), volume: 0.3 });
  },
});
