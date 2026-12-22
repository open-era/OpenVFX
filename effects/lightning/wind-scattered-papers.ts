import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, screenTint } from '../../shapes/basic.ts';
import { core as coreBurst } from '../../shapes/matter.ts';
import { loosePage } from '../../shapes/loose-page.ts';

type Param =
  | 'height' | 'bend' | 'width' | 'count' | 'scraps' | 'spread' | 'lift'
  | 'pageSize' | 'flutter' | 'gustWidth';

/** Seconds the play runs: the flash and gust at the start, then the sheets and scraps drift down. */
const DUR = 2.4;
/** Seconds the lightning channel stays on screen. */
const BOLT = 0.52;

/** A paper sheet with one clipped corner, in local units before `size` scales it. */
const PAGE = {
  kind: 'extrude' as const,
  outline: [[-0.72, -1], [0.72, -1], [0.72, 0.72], [0.38, 1], [-0.72, 1]] as const,
  depth: 0.06,
  bevel: 0.012,
};

/** Point along a jagged 3D channel at s 0 (top) to 1 (ground). */
function along(pts: readonly Vec3[], s: number): Vec3 {
  const k = clamp01(s) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(k));
  const a = pts[i]!;
  const b = pts[i + 1]!;
  const t = k - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Shared builder for the full and reduced-motion plays; `calm` eases the tumble and gusts. */
function compose(fx: Fx<Param>, calm: boolean): void {
  const { height, bend, width, count, scraps, spread, lift, pageSize, flutter, gustWidth } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.62 : 1;
  const H = height * k;
  const jag = bend * H;

  // ---- 1. Lightning: a jagged channel standing in space, reaching down from above to the floor at the origin.
  const steps = 14;
  const phase = fx.rand.angle();
  const leanX = fx.rand.range(-0.3, 0.3) * jag;
  const leanZ = fx.rand.range(-0.35, 0.35) * jag;
  const pts: Vec3[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const down = 1 - t;
    const pin = Math.sin(Math.PI * t) ** 0.6;
    const jx = (Math.sin(t * 9.7 + phase) * 0.42 + (i > 0 && i < steps ? fx.rand.range(-0.46, 0.46) : 0)) * jag * pin;
    const jz = (Math.sin(t * 7.3 + phase * 1.7) * 0.45 + (i > 0 && i < steps ? fx.rand.range(-0.46, 0.46) : 0)) * jag * pin;
    pts.push([leanX * down + jx, H * down, leanZ * down + jz]);
  }
  const stroke = keys([0, 0], [0.06, 0.72], [0.13, 1], [0.42, 0.84], [0.72, 0.3], [1, 0]);
  const head = keys([0, 0], [0.13, 1], [1, 1]);
  const channel = { name: 'bolt', dur: BOLT, segments: steps, path: (s: number) => along(pts, s), head, taper: (s: number) => 0.42 + 0.68 * s };
  const haloW = width * k * (flat ? 2.3 : 5.6);
  fx.ribbon({ ...channel, width: (u: number) => haloW * stroke(u), color: ['primary', 'accent', 'core'], alpha: flat ? 1 : 0.36, glow: 1 });
  fx.ribbon({ ...channel, width: (u: number) => width * k * 2.6 * stroke(u), color: ['accent', 'core', 'core'], alpha: 1, glow: 0.78 });
  fx.ribbon({ ...channel, width: (u: number) => width * k * stroke(u), color: 'core', alpha: 1, glow: 1 });

  // Two side branches rooted on real bends of the channel, reaching into depth as well as sideways.
  const roots = [0.34, 0.6];
  for (let bi = 0; bi < roots.length; bi += 1) {
    const root = along(pts, roots[bi]!);
    const side = bi === 0 ? 1 : -1;
    const reach = H * fx.rand.range(0.28, 0.42);
    const drop = H * fx.rand.range(0.2, 0.32);
    const branch: Vec3[] = [root];
    for (let j = 1; j <= 6; j += 1) {
      const f = j / 6;
      const jit = j < 6 ? fx.rand.range(-0.24, 0.24) : 0;
      branch.push([
        root[0] + side * reach * f + jit * 0.55,
        Math.max(0.04, root[1] - drop * f ** 1.25 + jit * 0.18),
        root[2] + side * 0.42 * f + jit * 0.9,
      ]);
    }
    const delay = BOLT * 0.13 * roots[bi]!;
    fx.ribbon({
      name: 'bolt', at: delay, dur: BOLT * 0.76 - delay, segments: 6,
      path: (s: number) => along(branch, s),
      head: (u: number) => Math.min(1, u * 3.4),
      taper: (s: number) => 1.05 - 0.82 * s,
      width: (u: number) => width * k * 0.78 * keys([0, 0.25], [0.16, 1], [0.55, 0.75], [1, 0])(u),
      color: ['accent', 'primary', 'secondary'], alpha: 1, glow: 0.72,
    });
  }

  // ---- 2. Flash: a hot core where the channel lands, a starburst flat on the floor, a pool of light on the
  //         ground, and a brief whole-screen pale flash in soft themes (dropped in reduced motion and over light).
  fx.shape(coreBurst, {
    name: 'flash', at: 0.05, dur: 0.44, pos: [0, 0.09], size: ramp(0.4 * k, 0.9 * k, ease.out),
    color: 'core', color2: 'accent', color3: 'secondary', glow: 0.85, alpha: fall(0.26),
    p: { radius: ramp(0.54, 0.1), corona: ramp(0.76, 0.14), speed: 1.25 },
  });
  fx.shape(burst, {
    name: 'flash', space: 'ground', at: 0.02, dur: 0.26, size: ramp(0.55 * k, 1.5 * k, ease.outExpo), rot: fx.rand.angle(),
    color: 'primary', color2: 'core', alpha: flat ? 1 : fall(0.34), glow: flat ? 0.1 : 0.78,
    p: { spikes: 9, sharp: 2.4, inner: ramp(0.34, 0.14), jitter: 0.6 },
  });
  const pool = keys([0, 0.9], [0.28, 0.56], [1, 0]);
  const poolSize = 1.85 * k;
  if (soft) {
    fx.shape(glow, {
      name: 'flash', space: 'ground', at: 0.04, dur: 0.72, size: poolSize,
      color: 'accent', color2: 'secondary', alpha: pool, glow: 1, p: { power: 1.6 },
    });
  } else {
    fx.shape(disc, {
      name: 'flash', space: 'ground', at: 0.04, dur: 0.62, size: ramp(poolSize * 0.5, poolSize * 0.68, ease.outCubic),
      color: 'secondary', color2: 'accent', alpha: (u: number) => 0.5 * pool(u), glow: 0.55, p: { radius: 0.82, bloom: 0, hole: -0.1 },
    });
  }
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, { name: 'flash', at: 0.03, dur: 0.1, flash: true, color: 'core', alpha: keys([0, 0.32], [0.3, 0.2], [1, 0]) });
  }

  // ---- 3. Pages: solid paper sheets lifting off the floor in all directions from space, tumbling in depth.
  const pageDur = 2.3;
  const total = Math.max(3, Math.round(count * fx.intensity));
  const lit = Math.max(2, Math.round(total * 0.62));
  const shade = Math.max(1, total - lit);
  const pageSizeAt = (u: number): number => pageSize * k * (1 - 0.92 * ease.in(clamp01((u - 0.9) / 0.1)));
  const pageTurn = fx.rand.angle();
  fx.mesh({
    name: 'pages',
    geometry: PAGE,
    at: 0.02,
    dur: pageDur,
    count: lit,
    size: pageSizeAt,
    pos: [0, 0, 0.3],
    radius: 0.42 * k,
    variation: 0.45,
    speed: spread * k * motion,
    lift: lift * k * motion,
    gravity: lift * k * 0.68 * motion,
    drag: 1.35,
    spin: 7.4 * flutter * (calm ? 0.35 : 1),
    tilt: 0.1,
    rot: pageTurn,
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.34, emissive: soft ? 0.1 : 0.04,
    fallback: 'none',
  });
  // Sheets turned away from the flash read darker, in the theme's deeper shade.
  fx.mesh({
    name: 'pages',
    geometry: PAGE,
    at: 0.02,
    dur: pageDur,
    count: shade,
    size: (u: number) => pageSizeAt(u) * 0.96,
    pos: [0, 0, 0.26],
    radius: 0.48 * k,
    variation: 0.5,
    speed: spread * k * motion * 1.04,
    lift: lift * k * motion * 0.92,
    gravity: lift * k * 0.68 * motion * 0.92,
    drag: 1.35,
    spin: -6.6 * flutter * (calm ? 0.35 : 1),
    tilt: 0.12,
    rot: pageTurn + 1.7,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.28, emissive: soft ? 0.06 : 0.03,
    fallback: 'none',
  });

  // ---- 4. Scraps: a 3D volume of small fluttering pieces lifting with the gust and settling on the floor.
  fx.field({
    name: 'scraps',
    sprite: 'shard',
    at: 0.04,
    emit: Math.max(0.18, 0.42 * motion),
    count: Math.max(4, Math.round(scraps * fx.intensity)),
    life: [1.15, 1.6],
    path: 'flutter',
    pathScale: 0.85,
    from3d: { shape: 'box', w: 0.9, h: 0.22, d: 1.15, at: [-0.36, 0, 0.08] },
    dir: 0.08, spread: 0.9, speed: [0.8, 1.7], gravity: 0.4, drag: 1.9,
    flow: { strength: 0.3, scale: 0.85, scroll: 0.8, z: 0.16 },
    rot: [-0.9, 0.9],
    spin: [-4.4 * flutter * (calm ? 0.4 : 1), 4.4 * flutter * (calm ? 0.4 : 1)],
    size: [pageSize * 0.56, pageSize * 0.96],
    aspect: [0.68, 0.86],
    sizeOver: keys([0, 0.22], [0.1, 1], [0.82, 0.94], [0.94, 0.5], [1, 0]),
    alpha: flat ? 0.95 : 0.86,
    alphaOver: keys([0, 0.5], [0.1, 1], [0.8, 1], [0.95, 0.36], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.5 : 0.1,
  });

  // ---- 5. Gust: two wind bands sweeping through space from the left across the strike, waving in depth.
  const gustW = gustWidth * k;
  fx.ribbon({
    name: 'gust', at: 0.03, dur: 1.32, segments: 26,
    path: (s: number, u: number) => [
      (-1.55 + 3.4 * s) * k,
      (0.26 + 0.86 * Math.sin(Math.PI * s) + 0.3 * s + 0.1 * Math.sin(s * 9 + u * 3)) * k,
      (-0.55 + 1.45 * s + 0.34 * Math.sin(s * 5.5 + 1.2)) * k,
    ],
    head: (u: number) => Math.min(1, u * 1.55),
    tail: (u: number) => Math.max(0, u * 1.55 - 0.56),
    width: (u: number) => gustW * keys([0, 0.12], [0.16, 1], [0.74, 0.72], [1, 0])(u),
    taper: (s: number) => Math.sin(Math.PI * s) ** 0.7,
    color: ['accent', 'primary', 'core'], alpha: flat ? 1 : 0.86, glow: 0.46,
  });
  fx.ribbon({
    name: 'gust', at: 0.16, dur: 1.24, segments: 24,
    path: (s: number, u: number) => [
      (-1.1 + 3.0 * s) * k,
      (0.2 + 0.62 * Math.sin(Math.PI * s) + 0.2 * s + 0.08 * Math.sin(s * 8 + 2.4)) * k,
      (0.62 - 1.15 * s + 0.28 * Math.sin(s * 6 + 0.4)) * k,
    ],
    head: (u: number) => Math.min(1, u * 1.45),
    tail: (u: number) => Math.max(0, u * 1.45 - 0.5),
    width: (u: number) => gustW * 0.76 * keys([0, 0.12], [0.16, 1], [0.72, 0.7], [1, 0])(u),
    taper: (s: number) => Math.sin(Math.PI * s) ** 0.8,
    color: ['primary', 'accent', 'secondary'], alpha: flat ? 1 : 0.74, glow: 0.4,
  });

  // ---- 6. Settled: sheets that come to rest lying flat on the floor as the flutter settles.
  const rest: readonly { x: number; y: number; rot: number; s: number; at: number }[] = [
    { x: 0.6, y: 0.42, rot: 0.44, s: 1.12, at: 0.62 },
    { x: 1.2, y: -0.32, rot: -0.72, s: 0.95, at: 0.86 },
    { x: 0.98, y: 0.6, rot: 1.35, s: 0.82, at: 1.06 },
  ];
  for (const p of rest) {
    const lay = DUR - p.at - 0.04;
    const grow = keys([0, 0.24], [0.2, 1], [0.84, 1], [1, 0]);
    const w = pageSize * 1.5 * p.s * k;
    const h = pageSize * 1.92 * p.s * k;
    fx.shape(loosePage, {
      name: 'settled', space: 'ground', at: p.at, dur: lay,
      pos: [p.x * k, p.y * k, 0.02],
      size: [(u: number) => w * grow(u), (u: number) => h * grow(u)],
      rot: p.rot,
      color: 'core', color2: 'accent', color3: 'secondary',
      alpha: flat ? 1 : keys([0, 0.5], [0.24, 1], [0.82, 1], [1, 0]),
      glow: 0.05,
      p: { curl: 0.08, tilt: 0.06, fold: 0.3 },
    });
  }

  // ---- 7. Dust: low tufts swept along the floor in front of the gust, drifting in depth.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: 0.04, emit: 0.62 * motion,
    count: Math.max(2, Math.round(14 * fx.intensity)),
    life: [0.55, 0.94],
    from: { shape: 'line', from: [-1.5, 0.14], to: [0.45, 0.2] },
    flight: { from3d: { shape: 'sphere', at: [-0.5, 0.14, 0.15], r: 0.72 }, dragZ: 0.8, flowZ: 0.1 },
    dir: 0.06, spread: 0.38, speed: [1.5 * k * motion, 2.9 * k * motion], gravity: -0.12, drag: 1.9,
    size: [0.16 * k, 0.3 * k],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.72, 1.15], [1, 0]),
    rot: [-0.8, 0.8], spin: [-0.8, 0.8],
    alpha: flat ? 0.85 : 0.5,
    alphaOver: fade(0.12, 0.42),
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.2 : 0.05,
  });

  // ---- 8. Light, camera feel and sounds.
  fx.light({
    name: 'light', at: 0.02, dur: 0.46, color: 'core',
    intensity: calm ? keys([0, 0.6], [0.2, 1.4], [1, 0]) : keys([0, 1.8], [0.14, 2.4], [0.5, 1.2], [1, 0]),
    radius: 4.6 * k,
  });
  if (!calm) fx.feel({ at: 0.04, shake: 0.26, hitstop: 35, zoom: 0.02 });
  fx.sound('zap', { at: 0.01 });
  fx.sound('thunder', { at: 0.07 });
  fx.sound('whoosh', { at: 0.04, volume: 0.62, pitch: 1.08 });
}

export default defineEffect({
  id: 'lightning.wind-scattered-papers',
  title: 'Lightning flash scattering papers',
  category: 'lightning',
  use: 'Place on the floor where a lightning flash and a sudden gust lift and scatter loose sheets of paper.',
  find: {
    en: ['lightning flash scattering papers', 'wind scattering papers', 'storm gust blows loose sheets', 'lightning flash paper gust', 'papers scattered by wind and lightning'],
    zh: ['闪电吹散纸张', '雷电狂风吹散纸页', '闪光风卷文件', '闪电风力散纸'],
  },
  events: ['strike.lightning', 'weather.thunder'],
  timing: 'once',
  duration: DUR,
  extent: 2.75,
  extentMax: 4.05,
  center: [0, 0.85],
  kind: 'spray',
  objects: [],
  elemental: true,
  params: {
    height: { default: 3.2, min: 2.3, max: 4.4, about: 'Height the lightning channel starts above the floor, in units.' },
    bend: { default: 0.26, min: 0.12, max: 0.48, about: 'How far the channel kinks sideways and into depth, as a share of its height.' },
    width: { default: 0.11, min: 0.06, max: 0.18, about: 'Thickness of the lightning channel, in units.' },
    count: { default: 11, min: 5, max: 20, about: 'Number of loose sheets lifted and scattered by the gust.' },
    scraps: { default: 34, min: 14, max: 60, about: 'Number of small paper scraps fluttering down across the floor.' },
    spread: { default: 1.45, min: 0.9, max: 2.0, about: 'How fast the gust flings the pages outward, in units per second.' },
    lift: { default: 2.2, min: 1.2, max: 3.0, about: 'How strongly the gust lifts the pages upward.' },
    pageSize: { default: 0.25, min: 0.16, max: 0.35, about: 'Half-height of a lifted sheet in units.' },
    flutter: { default: 1, min: 0.35, max: 1.7, about: 'How fast the pages tumble and the scraps flutter.' },
    gustWidth: { default: 0.14, min: 0.07, max: 0.22, about: 'Thickness of the wind bands sweeping across the scene, in units.' },
  },
  variants: {
    gale: {
      about: 'A hard gale tears a thick cloud of large sheets away in a strong blue gust.',
      colors: ['#8fd4ff', '#2b62c9', '#e6f7ff'],
      speed: 0.92,
      params: { count: 18, scraps: 56, spread: 1.95, lift: 2.8, pageSize: 0.32, gustWidth: 0.2, flutter: 1.3 },
    },
    parchment: {
      about: 'Broad parchment sheets drift slowly in a warm amber breeze.',
      colors: ['#ffd27a', '#9a5418', '#ffedb8'],
      speed: 0.84,
      params: { pageSize: 0.34, flutter: 0.5, count: 8, spread: 1.0, lift: 1.5, gustWidth: 0.08 },
    },
    staticBurst: {
      about: 'A tall violent discharge with few pages scattered and dense scraps.',
      colors: ['#c9a8ff', '#5a2bd0', '#f1e2ff'],
      params: { height: 4.2, bend: 0.44, width: 0.15, count: 6, scraps: 14, lift: 1.4, spread: 1.0, flutter: 1.6 },
    },
    slowDrift: {
      about: 'A gentle slow storm: many sheets hang and float down through the air.',
      colors: ['#fff2a8', '#c9771e', '#ffffff'],
      speed: 0.66,
      params: { count: 16, scraps: 50, lift: 2.8, spread: 1.8, flutter: 0.7, height: 3.0, gustWidth: 0.12 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
