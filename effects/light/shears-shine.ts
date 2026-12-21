import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { glintStar } from '../../shapes/glint.ts';
import {
  SHEAR_DEPTH, cuttingEdgeA, cuttingEdgeB, shearsLeverA, shearsLeverB, shearsPivot,
} from '../../shapes/shears-shine.ts';

/** Height of the shears the solid geometry and the edge widths are authored for. */
const REF_H = 2.55;
/**
 * Authored solids are drawn at full height in the 3D floor view and foreshortened (times cos 30°) in flat 2D
 * projections, while ribbons and shapes stay at full picture height there. Scaling the sheen's height by 0.93 keeps
 * the band on the nearly vertical cutting edges in both views: within a pixel of the silhouette edge in 2D, and on
 * the blade face beside the edge in 3D.
 */
const EDGE_Y = 0.93;

type EdgePt = readonly [number, number];
type Edge = { pts: readonly EdgePt[]; depth: number };

/** Point on an edge polyline at arc-length share q (0 heel .. 1 tip), in the unit-tall prop frame. */
function edgeAt(pts: readonly EdgePt[], q: number): EdgePt {
  const t = q < 0 ? 0 : q > 1 ? 1 : q;
  let total = 0;
  const lens: number[] = [];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lens.push(l);
    total += l;
  }
  let d = t * total;
  for (let i = 1; i < pts.length; i += 1) {
    const l = lens[i - 1]!;
    if (d <= l || i === pts.length - 1) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const f = l > 1e-9 ? Math.min(1, d / l) : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    d -= l;
  }
  return pts[pts.length - 1]!;
}

/** World position on the front face of a lever (right, height, depth toward viewer), lifted off the face. */
function edgeWorld(edge: Edge, q: number, H: number, lift: number): [number, number, number] {
  const [ex, ez] = edgeAt(edge.pts, q);
  return [H * ex, EDGE_Y * H * ez, H * (edge.depth / 2 + lift)];
}

/** Inverse of smoothstep on 0..1, used to time bursts to the sliding sheen. */
function invSmooth(y: number): number {
  return 0.5 - Math.sin(Math.asin(Math.max(-1, Math.min(1, 1 - 2 * y))) / 3);
}

export default defineEffect({
  id: 'light.shears-shine',
  title: 'Shine sliding along shears',
  category: 'light',
  use: 'Place on a pair of tailor’s shears resting upright on the ground: a bright sheen slides from the pivot up both cutting edges to the tips.',
  find: {
    en: ['shine sliding along shears', 'light sliding along scissor blades', 'gleam gliding up shears edges', 'polished shears answer glint', 'metal sheen sweeping shears'],
    zh: ['光泽沿剪刀滑过', '剪刀刃上的流动光泽', '剪刀反光滑向尖端', '亮光掠过剪刀刃口'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 1.7,
  extent: 1.8,
  extentMax: 2.9,
  center: [0, 1.38],
  kind: 'sweep',
  objects: ['shears'],
  params: {
    height: { default: 2.55, min: 1.9, max: 3.2, about: 'Height of the standing shears in units.' },
    sheenLength: { default: 0.42, min: 0.2, max: 0.58, about: 'Share of the cutting edge covered by the sliding sheen band.' },
    sheenWidth: { default: 0.16, min: 0.07, max: 0.28, about: 'Width of the bright sheen in units at the default height.' },
    peak: { default: 0.5, min: 0.36, max: 0.68, about: 'Fraction of the play when the sheen passes the middle of the blades.' },
    glintSize: { default: 0.4, min: 0.2, max: 0.68, about: 'Reach of the star glint riding the head of each sheen.' },
    rays: { default: 4, min: 3, max: 6, about: 'Number of spikes on the glint stars.' },
    sparkles: { default: 14, min: 5, max: 26, about: 'How many loose glints shake off the sliding sheen.' },
    floorGlow: { default: 1, min: 0.35, max: 1.7, about: 'Reach of the soft pool of light on the floor under the shears.' },
  },
  variants: {
    quickSnip: {
      about: 'A fast, short gleam that whips up the blades with two small star glints.',
      params: { peak: 0.4, sheenLength: 0.26, sheenWidth: 0.09, glintSize: 0.3, sparkles: 6 },
      speed: 1.35,
    },
    polishedGold: {
      about: 'A slow, broad golden sheen with large six-ray glints and a generous pool of light.',
      colors: ['#ffcf6b', '#a8642c', '#fff1c4', '#fffbe8'],
      params: { sheenLength: 0.54, sheenWidth: 0.22, glintSize: 0.58, floorGlow: 1.45, peak: 0.58, rays: 6, sparkles: 18 },
      speed: 0.8,
    },
    frostEdge: {
      about: 'Cold blue-white steel with long narrow rays and more drifting ice dust.',
      colors: ['#7fd8ff', '#2e5a8a', '#d8f4ff', '#ffffff'],
      params: { sheenWidth: 0.1, sheenLength: 0.48, rays: 5, glintSize: 0.5, sparkles: 22, peak: 0.46 },
      speed: 0.95,
    },
    heavySteel: {
      about: 'Tall dark steel with a tight narrow band, three-ray glints and a faint floor pool.',
      colors: ['#b8c2cc', '#404b58', '#f0f6ff', '#ffffff'],
      params: { height: 2.9, sheenWidth: 0.085, sheenLength: 0.32, glintSize: 0.3, rays: 3, floorGlow: 0.55, sparkles: 8 },
      speed: 1.15,
    },
  },
  build(fx) {
    const { height, sheenLength, sheenWidth, peak, glintSize, rays, sparkles, floorGlow } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const H = height * k;
    const scale = H / REF_H;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced === true;
    const raysN = Math.round(rays);
    const duration = fx.duration;
    const len = Math.min(0.92, Math.max(0.06, sheenLength));
    const p = Math.min(0.9, Math.max(0.1, peak));

    // Head of the sheen as a share of the cutting edge: rises from the pivot and is in the middle at u = peak.
    const slide = (u: number): number => {
      const t = u < p ? 0.5 * ease.smooth(u / p) : 0.5 + 0.5 * ease.smooth((u - p) / (1 - p));
      return calm ? Math.min(1, t * 0.92 + 0.04) : t;
    };
    const timeAt = (q: number): number => {
      const x = q <= 0.5 ? invSmooth(q / 0.5) * p : p + invSmooth((q - 0.5) / 0.5) * (1 - p);
      return Math.max(0, Math.min(1, x));
    };

    const open = keys([0, 0], [0.1, 1], [0.84, 1], [1, 0]);
    const sheenFade = keys([0, 0], [0.07, 1], [0.76, 1], [0.92, 0]);
    const glintFade = keys([0, 0], [0.1, 1], [0.7, 1], [0.88, 0]);
    const glintPulse = keys([0, 0.5], [p, 1], [1, 0.5]);
    // As the play ends the shears draw closed into the pool of light, so nothing is cut off at the last frame.
    const propClose = (u: number): number => 1 - Math.pow(Math.min(1, Math.max(0, (u - 0.88) / 0.12)), 2.2);
    const comet = (s: number): number => Math.pow(Math.sin(Math.PI * Math.pow(Math.max(0, Math.min(1, s)), 2.2)), 0.72);
    const edges: readonly Edge[] = [
      { pts: cuttingEdgeA, depth: SHEAR_DEPTH.leverA },
      { pts: cuttingEdgeB, depth: SHEAR_DEPTH.leverB },
    ];

    // ---- 1. Soft pool of light resting on the ground under the shears (contact mark on the floor).
    const poolW = (0.42 + 0.5 * floorGlow) * scale;
    const poolD = 0.44 * poolW;
    const poolEnv = keys([0, 0], [0.08, 1], [0.78, 1], [1, 0]);
    if (flat) {
      fx.shape(disc, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: duration,
        size: [(u) => poolW * poolEnv(u), (u) => poolD * poolEnv(u)],
        color: 'primary', color2: 'accent', alpha: 1, glow: 0,
        p: { radius: 0.9, hole: -0.1, bloom: 0.18 },
      });
    } else {
      fx.shape(glow, {
        name: 'floorGlow', space: 'ground', pos: [0, 0], dur: duration,
        size: [(u) => poolW * poolEnv(u), (u) => poolD * poolEnv(u)],
        color: 'primary', color2: 'accent', alpha: 1, glow: 0.35,
        p: { radius: 0.95, power: 1.6 },
      });
    }

    // ---- 2. The shears prop: two extruded levers crossing at the pivot and a turned pivot disc, standing upright
    // on the floor in space (real solids in three.js; their flat silhouettes in 2D hosts).
    fx.mesh({
      name: 'shears', geometry: shearsLeverA, size: (u) => H * propClose(u), dur: duration,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.52, emissive: 0.05,
      fallback: 'none',
    });
    fx.mesh({
      name: 'shears', geometry: shearsLeverB, size: (u) => H * propClose(u), dur: duration,
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.52, emissive: 0.05,
      fallback: 'none',
    });
    fx.mesh({
      name: 'shears', geometry: shearsPivot, size: (u) => H * propClose(u), dur: duration,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.85, emissive: 0.16,
      fallback: 'none',
    });

    // ---- 3. The sheen sliding along the paired cutting edges: a wide soft halo under a bright comet band.
    for (const edge of edges) {
      fx.ribbon({
        name: 'sheen', dur: duration, segments: 20,
        path: (s, u) => edgeWorld(edge, Math.min(slide(u), slide(u) - len + s * len), H * propClose(u), 0.0022),
        width: (u) => sheenWidth * 2.4 * scale * open(u) * (flat ? 0.8 : 1),
        taper: comet,
        color: ['secondary', 'primary', 'accent'],
        alpha: sheenFade, glow: flat ? 0.12 : 0.45,
      });
    }
    for (const edge of edges) {
      fx.ribbon({
        name: 'sheen', dur: duration, segments: 20,
        path: (s, u) => edgeWorld(edge, Math.min(slide(u), slide(u) - len + s * len), H * propClose(u), 0.006),
        width: (u) => sheenWidth * scale * open(u),
        taper: comet,
        color: ['secondary', 'accent', 'core'],
        alpha: sheenFade, glow: flat ? 0.2 : 0.68,
      });
    }

    // ---- 4. A star glint rides the head of each edge sheen and flares as it passes the blade middle.
    for (let i = 0; i < edges.length; i += 1) {
      const edge = edges[i]!;
      const base = fx.rand.range(-0.4, 0.4) + (i === 0 ? 0.22 : -0.22);
      fx.shape(glintStar, {
        name: 'glints', dur: duration,
        pos: (u) => edgeWorld(edge, slide(u), H * propClose(u), 0.014),
        size: (u) => glintSize * scale * (0.62 + 0.38 * glintPulse(u)),
        rot: (u) => base + (u - 0.5) * 0.6,
        color: 'core', color2: 'accent', color3: 'primary',
        alpha: glintFade, glow: flat ? 0 : 0.62,
        p: { rays: raysN, reach: 0.78, width: flat ? 0.16 : 0.1, hub: flat ? 0.15 : 0.13, pinch: flat ? 0.58 : 0.68, bloom: flat ? 0.2 : 0.62 },
      });
    }

    // ---- 5. Loose glints shake off the sheen in two bursts: one as it passes the blade middle, one near the tips.
    const bursts: readonly { q: number; share: number; w: number; h: number; d: number }[] = [
      { q: 0.5, share: 0.55, w: 0.46 * scale, h: 0.5 * scale, d: 0.3 * scale },
      { q: 0.72, share: 0.45, w: 0.62 * scale, h: 0.36 * scale, d: 0.3 * scale },
    ];
    for (const burst of bursts) {
      const q = burst.q;
      const [ax, ay] = edgeAt(edges[0]!.pts, q);
      const [bx, by] = edgeAt(edges[1]!.pts, q);
      const mx = 0.5 * (ax + bx) * H;
      const my = EDGE_Y * 0.5 * (ay + by) * H;
      const mz = H * (0.5 * (SHEAR_DEPTH.leverA + SHEAR_DEPTH.leverB) * 0.5 + 0.02);
      fx.field({
        name: 'sparkles', at: duration * timeAt(q), dur: duration,
        count: Math.max(1, Math.round(sparkles * burst.share * fx.intensity)),
        sprite: 'spark', life: [0.2, 0.36],
        from3d: { shape: 'box', at: [mx, my, mz], w: burst.w, h: burst.h, d: burst.d },
        dir: Math.PI / 2, spread: 2.6, speed: [0.25 * scale, 1.05 * scale],
        gravity: 1.15 * scale, drag: 1.25,
        size: [0.04 * scale, 0.1 * scale], sizeOver: (u) => 1 - u * u,
        spin: [-3, 3], color: ['core', 'accent', 'primary'], glow: 0.85,
      });
    }

    // ---- 6. Sounds: the sheen whispers up the steel, then rings as it leaves the tips.
    fx.sound('shimmer', { at: duration * 0.1, volume: 0.26, pitch: 1.28 });
    fx.sound('sparkle', { at: duration * timeAt(0.82), volume: 0.28, pitch: 1.5 });
  },
});
