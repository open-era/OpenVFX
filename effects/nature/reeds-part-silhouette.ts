import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { reedBacklight, reedFigure } from '../../shapes/reeds-part-silhouette.ts';

type P =
  | 'pairs' | 'height' | 'spread' | 'parting' | 'width' | 'plume'
  | 'stature' | 'haze' | 'sway' | 'wisps';

interface Reed {
  root: number;
  len: number;
  theta: number;
  bend: number;
  phase: number;
  row: number;
  side: number;
  zRoot: number;
  zOut: number;
}

const UP = Math.PI / 2;
/** Depth of the figure and the haze behind the reed bed. */
const FIGURE_Z = -1.45;
const BACKLIGHT_Z = -1.85;

const frac = (v: number): number => v - Math.floor(v);

/** A constant-length arc starting at (x0, 0) with initial angle theta from vertical and total turn a. */
function arc(x0: number, len: number, theta: number, a: number, s: number): [number, number] {
  if (Math.abs(a) < 1e-4) {
    return [x0 + len * s * Math.sin(theta), len * s * Math.cos(theta)];
  }
  const th = theta + a * s;
  return [x0 + (len / a) * (Math.cos(theta) - Math.cos(th)), (len / a) * (Math.sin(th) - Math.sin(theta))];
}

/** Shared builder for the normal play and the calmer reduced-motion one. */
function compose(fx: Fx<P>, calm: boolean): void {
  const { pairs, height, spread, parting, width, plume, stature, haze, sway, wisps } = fx.p;
  const dur = fx.duration;
  const soft = fx.look.edge > 0.2;
  const n = Math.max(1, Math.round(pairs * Math.sqrt(fx.intensity)));
  const weight = Math.sqrt(fx.intensity);

  const openAt = calm
    ? (u: number) => ease.smooth(clamp01((u - 0.13) / 0.37)) * (1 - ease.smooth(clamp01((u - 0.74) / 0.18)))
    : (u: number) => ease.smooth(clamp01((u - 0.08) / 0.26)) * (1 - ease.smooth(clamp01((u - 0.68) / 0.2)));
  const show = (u: number) => ease.smooth(clamp01((u - 0.1) / 0.17)) * ease.smooth(clamp01((0.89 - u) / 0.15));
  const rise = (u: number) => ease.out(clamp01(u / 0.083));
  const settle = (u: number) => ease.smooth(clamp01((0.97 - u) / 0.12));
  const lenScale = (u: number) => rise(u) * settle(u);
  const wScale = (u: number) => ease.out(clamp01(u / 0.04)) * settle(u);
  const endVis = (u: number) => (u < 0.96 ? 1 : 0);

  // 1. Backlight haze opening between the reeds, with a warm core behind the figure.
  const glowR = 0.69 * stature * haze;
  fx.shape(reedBacklight, {
    name: 'backlight', dur,
    pos: [0, 0.56 * stature, BACKLIGHT_Z], facing: 'upright',
    size: [glowR * 1.25, glowR],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: show,
    glow: soft ? 0.7 : 0.1,
    p: { open: openAt, drift: (u) => (calm ? 0.2 : 1) * u * 1.6 },
  });
  fx.light({
    name: 'backlight', at: 0.14, dur: 2.2,
    pos: [0, 0.52 * stature], radius: 1.15 * glowR + 0.4, color: 'primary',
    intensity: keys([0, 0], [0.2, 0.85], [0.7, 0.62], [1, 0]),
  });

  // 2. The figure standing behind the reeds, uncovered as they bow apart.
  const q = stature / 1.8;
  const own = fx.recoloured('silhouette', true);
  const tone = own ? 0.72 : fx.look.backdrop === 'light' ? 0.82 : 0.17;
  fx.shape(reedFigure, {
    name: 'silhouette', dur,
    pos: [0, 0.945 * q, FIGURE_Z], facing: 'upright',
    size: [q, q],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: show, glow: 0,
    p: {
      tone, rim: soft ? 0.55 : 0.36,
      lean: (u) => (calm ? 0.012 : 0.045) * Math.sin(TAU * (0.55 + u * 0.9)) * (0.35 + 0.65 * openAt(u)),
    },
  });

  // 3. Reeds rooted across the bed. Their roots stay put while the stalks bow outward.
  const reeds: Reed[] = [];
  for (let i = 0; i < n; i++) {
    for (const side of [-1, 1]) {
      const row = n === 1 ? 1 : i / (n - 1);
      const r0 = fx.rand.next();
      const r1 = fx.rand.next();
      const r2 = fx.rand.next();
      const r3 = fx.rand.next();
      const zBase = 0.85 - 1.6 * row;
      reeds.push({
        root: side * (0.05 + (spread - 0.05) * Math.pow(row, 1.25) + (r0 - 0.5) * 0.05),
        len: height * (0.86 + 0.14 * (1 - 0.6 * row) + (r1 - 0.5) * 0.12),
        theta: side * (0.04 + 0.06 * row + (r2 - 0.5) * 0.08),
        bend: 0.17 + 0.83 * Math.pow(1 - row, 1.5),
        phase: r3, row, side,
        zRoot: zBase + side * 0.3 + (frac(r3 * 6.1) - 0.5) * 0.4,
        zOut: zBase >= 0 ? 1 : -1,
      });
    }
  }
  const point = (r: Reed, s: number, u: number): [number, number, number] => {
    const t = calm ? 0.5 + 0.5 * u : u;
    const open = openAt(u);
    const wind = sway * (0.35 + 0.65 * r.row) * Math.sin(TAU * (0.9 * t + r.phase + 0.12 * r.row));
    const a = r.side * open * parting * r.bend + wind;
    const [x, y] = arc(r.root, r.len * lenScale(u), r.theta, a, s);
    const gustZ = Math.sin(TAU * (0.9 * t + r.phase + 0.41));
    const depth = r.len * lenScale(u) * s * s * (
      0.11 * r.zOut * (0.75 + 0.5 * frac(r.phase * 3.7))
      + 0.15 * open * parting * r.zOut * r.bend
      + 0.12 * sway * gustZ
    );
    return [x, y, r.zRoot + depth];
  };
  for (const r of reeds) {
    fx.ribbon({
      name: 'stalks', dur, segments: 10, alpha: endVis, path: (s, u) => point(r, s, u),
      width: (u) => width * weight * wScale(u), taper: (s) => 1.12 - 0.55 * s,
      color: ['secondary', 'primary', 'primary'], glow: 0.05,
    });
    for (const dir of [-1, 1]) {
      const joint = 0.16 + 0.17 * frac(r.phase * 5.7 + (dir > 0 ? 0.31 : 0.12));
      const reachK = 0.23 + 0.09 * frac(r.phase * 3.3 + (dir > 0 ? 0.6 : 0.2));
      const bladeTheta = dir * (0.9 + 0.35 * frac(r.phase * 9.1 + (dir > 0 ? 0.4 : 0.7)));
      const bladeCurve = dir * (0.62 + 0.3 * frac(r.phase * 4.1 + (dir > 0 ? 0.2 : 0.8)));
      fx.ribbon({
        name: 'blades', dur, segments: 7, alpha: endVis,
        path: (s, u) => {
          const [jx, jy, jz] = point(r, joint, u);
          const t = calm ? 0.5 + 0.5 * u : u;
          const gust = sway * 0.5 * Math.sin(TAU * (0.9 * t + r.phase + 0.25));
          const [ox, oy] = arc(0, r.len * lenScale(u) * reachK, bladeTheta, bladeCurve + gust, s);
          const depthB = r.len * lenScale(u) * reachK * s * (
            0.18 * r.zOut * (0.75 + 0.5 * frac(r.phase * 5.3 + (dir > 0 ? 0.17 : 0.43)))
            + 0.11 * gust
          );
          return [jx + ox, jy + oy, jz + depthB];
        },
        width: (u) => width * 1.65 * weight * wScale(u),
        taper: (s) => (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, s * 1.4))) * (1 - 0.75 * s),
        color: dir < 0 ? ['secondary', 'accent', 'accent'] : ['secondary', 'accent', 'primary'], glow: 0.04,
      });
    }
    fx.ribbon({
      name: 'seedHeads', dur, segments: 6, alpha: endVis,
      path: (s, u) => point(r, 0.74 + 0.26 * s, u),
      width: (u) => plume * weight * wScale(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.32),
      color: ['secondary', 'accent', 'accent'], glow: 0.12,
    });
  }

  // 4. Drifting motes released as the reeds open.
  fx.sprites({
    name: 'wisps', sprite: 'mote', count: wisps * fx.intensity, at: 0.3, emit: 0.85,
    from: { shape: 'disc', at: [0, 0.78], r: 0.62 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * (0.3 + 0.7 * p.u),
    dir: UP, spread: 1.2, speed: [0.12, 0.5],
    gravity: calm ? -0.26 : -0.42, drag: 0.42,
    wobble: { amp: calm ? 0.04 : 0.1, freq: 1.1 },
    life: [0.9, 1.5], size: [0.032, 0.068],
    sizeOver: fade(0.16, 0.45), color: ['accent', 'core', 'primary'], glow: 0.7,
  });

  fx.sound('wind', { at: 0.08, pitch: 0.86, volume: 0.34 });
  fx.sound('sweep', { at: 0.26, pitch: 0.72, volume: 0.24 });
  fx.sound('shimmer', { at: 0.42, pitch: 1.08, volume: 0.16 });
}

export default defineEffect({
  id: 'nature.reeds-part-silhouette',
  title: 'Reeds part revealing a silhouette',
  category: 'nature',
  use: 'Place at a reed bed when the cattails should bow apart and uncover a figure standing behind them.',
  find: {
    en: ['reeds part revealing silhouette', 'parting reeds uncover a figure', 'cattails open on a hidden silhouette', 'marsh reeds part to show a shadowy figure'],
    zh: ['芦苇分开露出剪影', '芦苇丛中现出人影', '沼泽芦苇让开露身影', '分开的芦苇露出暗影'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once', duration: 3,
  center: [0, 1.75], extent: 2.75, extentMax: 3.5,
  kind: 'strips', objects: ['stalks', 'blades', 'seedHeads'],
  params: {
    pairs: { default: 5, min: 3, max: 7, about: 'Pairs of reeds standing on either side of the figure.' },
    height: { default: 3.4, min: 2.9, max: 4.1, about: 'Length of the tallest reed stalks.' },
    spread: { default: 1.5, min: 1.0, max: 1.85, about: 'Half the width of the reed bed at the roots.' },
    parting: { default: 1, min: 0.6, max: 1.5, about: 'How far the stalks bow apart to uncover the figure.' },
    width: { default: 0.12, min: 0.075, max: 0.155, about: 'Width of a reed stalk at its base.' },
    plume: { default: 0.2, min: 0.13, max: 0.28, about: 'Thickness of the cattail seed heads.' },
    stature: { default: 2.55, min: 2, max: 2.95, about: 'Height of the silhouette standing behind the reeds.' },
    haze: { default: 1, min: 0.6, max: 1.35, about: 'Size and strength of the backlight glow behind the figure.' },
    sway: { default: 0.16, min: 0.04, max: 0.3, about: 'Sideways sway of the reeds in the breeze.' },
    wisps: { default: 14, min: 4, max: 30, about: 'Number of drifting motes released among the reeds.' },
  },
  variants: {
    moonlit: {
      about: 'Tall silver-blue reeds part slowly around a luminous night figure in a broad pale haze.',
      colors: ['#9fd7ff', '#4b53c8', '#e9ffff'],
      speed: 0.78,
      params: { height: 3.85, width: 0.075, plume: 0.14, stature: 2.8, haze: 1.25, parting: 1.35, sway: 0.24, wisps: 22, pairs: 4, spread: 1.35 },
    },
    goldenDawn: {
      about: 'Short dense amber reeds flick aside quickly to show a small figure in a warm sunrise glow.',
      colors: ['#ffcf6b', '#c25a2e', '#fff2b0'],
      speed: 1.35,
      params: { pairs: 7, height: 2.95, spread: 1.72, parting: 0.82, width: 0.125, plume: 0.24, stature: 2.05, haze: 0.8, sway: 0.11, wisps: 26 },
    },
    thicket: {
      about: 'A thick wall of green cattails parts only a little around a large dark figure between them.',
      colors: ['#7fcf6a', '#1f6b52', '#eaff9c'],
      params: { pairs: 7, height: 3.7, spread: 1.85, parting: 0.62, width: 0.14, plume: 0.28, stature: 2.9, haze: 0.66, sway: 0.3, wisps: 6 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
