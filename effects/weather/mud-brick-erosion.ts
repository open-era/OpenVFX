import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { mudPool } from '../../shapes/mud-brick-wash.ts';

type P = 'span' | 'height' | 'depth' | 'soften' | 'rate' | 'fallSpeed' | 'splash' | 'runoff' | 'crumbs' | 'pool';

const DUR = 3;
const REL = 0.75;
const NEAR_LIFE = 0.5;
const FAR_LIFE = 0.75;
const SPLASH_LIFE = 0.25;

/** A closed rounded rectangle standing on y = 0, in the extrude plane [right, up]. */
function roundedRect(w: number, h: number, r: number, seg: number, y0 = 0): readonly [number, number][] {
  const rr = Math.max(0.003, Math.min(r, w / 2 - 0.003, h / 2 - 0.003));
  const pts: [number, number][] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [w / 2 - rr, y0 + rr, -Math.PI / 2],
    [w / 2 - rr, y0 + h - rr, 0],
    [-w / 2 + rr, y0 + h - rr, Math.PI / 2],
    [-w / 2 + rr, y0 + rr, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

/** Downward acceleration that drops a particle at rest exactly `drop` units in `life` seconds under `drag`. */
function fallGravity(life: number, drag: number, drop: number): number {
  return drop * drag / Math.max(1e-3, life - (1 - Math.exp(-drag * life)) / drag);
}

// A standing mud brick is caught in the rain: the shower darkens it, its dry sharp corners soften and
// wash off as the crisp outer shell erodes over the rounded wet brick beneath, mud runs down its face,
// crumbs break off its shoulder and a muddy pool spreads on the ground around its foot.
function wash(fx: Fx<P>, calm: boolean): void {
  const { span, height, depth, soften, rate, fallSpeed, splash, runoff, crumbs, pool } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const side = fx.rand.range(-0.06, 0.06);

  // Brick proportions from the parameters, standing on the ground at the origin.
  const W = 1.5 * span * k;
  const H = 0.82 * height * k;
  const D = 0.66 * depth * k;

  // The rounded wet brick that remains, and the crisp dry shell that erodes off it.
  const rR = Math.min(0.155 * soften * k, 0.26 * W, 0.34 * H, 0.4 * D);
  const bevelR = Math.min(rR * 0.72, D * 0.3, H * 0.38);
  const Wc = W + 0.12 * k;
  const Hc = H + 0.12 * k;
  const Dc = D + 0.12 * k;
  const rc = Math.min(0.02 * k, 0.1 * Wc, 0.1 * Hc);
  const wetScale = 1 - 0.06 * (soften - 1);

  const clear = { size: (u: number): number => 1 - ease.smooth(clamp01(u / 0.35)) };
  const shut = { size: (u: number): number => 1 - ease.smooth(clamp01(u / 0.8)) };

  // The muddy pool spreading around the brick foot on the ground.
  const R = 1.08 * pool * (0.86 + 0.14 * span) * k;
  fx.shape(mudPool, {
    name: 'puddle',
    space: 'ground',
    pos: [0, 0],
    size: R,
    close: shut,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.02 : 0,
    p: { waves: calm ? 0.45 : 1, soak: 1.15, phase },
  });

  // The wet rounded brick left behind, standing on the ground.
  fx.mesh({
    name: 'brick',
    geometry: { kind: 'extrude', outline: roundedRect(W, H, rR, 4), depth: D, bevel: bevelR },
    size: wetScale,
    pos: [0, 0, 0],
    rot: side,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    rim: 0.62,
    emissive: soft ? 0.09 : 0.03,
    close: shut,
    fallback: 'none',
  });

  // The crisp dry brick: its sharp shell erodes away from the noise front over the first seconds,
  // uncovering the rounded wet brick underneath.
  fx.mesh({
    name: 'brick',
    geometry: { kind: 'extrude', outline: roundedRect(Wc, Hc, rc, 2, -0.04 * k), depth: Dc, bevel: 0.01 * k },
    size: 1,
    pos: [0, 0, 0],
    rot: side,
    loop: false,
    at: 0.14,
    dur: 1.7,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.3,
    emissive: soft ? 0.05 : 0.02,
    erode: keys([0, 0], [0.2, 0.02], [1, 1]),
    close: { size: (u: number): number => 1 - ease.smooth(clamp01(u / 0.7)) },
    fallback: 'none',
  });

  // Rain falling in two strips that tile the full width around the brick. Each strip is a world-space
  // column in the lit floor view (drops spawn inside a sphere at its ceiling) and a box curtain in the
  // flat 2D projection. Gravity carries a drop to the ground; `each` stops it there.
  const top = (H + 1.05 * k) * fallSpeed;
  const rw = W + 1.7 * k;
  const stripW = rw * 0.52;
  const stripR = stripW * 0.56;
  const thick = flat ? (fx.look.theme.pixel > 0 ? 1.1 : 1.75) : 1;
  const short = flat ? (fx.look.theme.pixel > 0 ? 0.85 : 0.5) : 1;
  const rainIn = (u: number): number => clamp01(u / 0.05);

  const rainStrip = (near: boolean): void => {
    const life = near ? NEAR_LIFE : FAR_LIFE;
    const drag = near ? 1.5 : 0.9;
    const x = near ? rw * 0.25 : -rw * 0.25;
    const z = (near ? 1 : -1) * (D * 0.5 + 0.5 * k);
    const size: readonly [number, number] = near
      ? [0.03 * thick * k, 0.048 * thick * k]
      : [0.022 * thick * k, 0.034 * thick * k];
    const aspect: readonly [number, number] = near
      ? [5 * short, 8 * short]
      : [4 * short, 6.5 * short];
    fx.sprites({
      name: 'rain',
      sprite: 'spark',
      rate: rate * (near ? 0.55 : 0.45) * fallSpeed * fx.intensity,
      life,
      from: { shape: 'box', w: stripW, h: 0.04 * k, at: [x, top] },
      flight: { from3d: { shape: 'sphere', at: [x, top, z], r: stripR } },
      gravity: fallGravity(life, drag, top + stripR),
      drag,
      size,
      aspect,
      rot: 'velocity',
      color: near ? ['accent', 'core', 'core'] : 'accent',
      alphaOver: rainIn,
      glow: near ? (soft ? 0.45 : 0.12) : (soft ? 0.32 : 0.1),
      close: clear,
      each(p) {
        if (p.y < 0.035 * k) p.alpha = 0;
      },
    });
  };
  rainStrip(false);
  rainStrip(true);

  // Droplets hopping off the wet ground around the brick foot.
  const sK = 0.7 + 0.3 * splash;
  const sSize = (0.72 + 0.28 * splash) * k * (flat ? 1.45 : 1);
  const splashFade = fade(0.08, 0.25);
  const gR = W * 0.85;
  fx.sprites({
    name: 'splashes',
    sprite: 'mote',
    rate: 34 * splash * fx.intensity,
    life: SPLASH_LIFE,
    from: { shape: 'box', w: gR * 2, h: 0.04 * k, at: [0, 0.05 * k] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.05 * k, 0], r: gR } },
    dir: Math.PI / 2,
    spread: 1.15,
    speed: [0.55 * sK, 1.35 * sK],
    gravity: 6.5,
    drag: 0.6,
    size: [0.02 * sSize, 0.045 * sSize],
    aspect: [1, 1.7],
    color: ['core', 'accent', 'primary'],
    alphaOver: splashFade,
    glow: soft ? 0.35 : 0.1,
    close: clear,
    each(p) {
      if (p.y < 0.025 * k) p.alpha = 0;
      else if (p.age < 0.03 && p.y > 0.55 * k) p.alpha = 0;
    },
  });

  // Splashes bouncing off the brick's wet top.
  const tR = Math.min(W * 0.27, D * 0.56);
  fx.sprites({
    name: 'splashes',
    sprite: 'mote',
    rate: 24 * splash * fx.intensity,
    life: SPLASH_LIFE,
    from: { shape: 'box', w: tR * 2, h: 0.03 * k, at: [0, H + 0.02 * k] },
    flight: { from3d: { shape: 'sphere', at: [0, H + 0.02 * k, 0], r: tR } },
    dir: Math.PI / 2,
    spread: 1.25,
    speed: [0.5 * sK, 1.2 * sK],
    gravity: 6.5,
    drag: 0.6,
    size: [0.016 * sSize, 0.036 * sSize],
    aspect: [1, 1.6],
    color: ['core', 'accent', 'primary'],
    alphaOver: splashFade,
    glow: soft ? 0.3 : 0.08,
    close: clear,
    each(p) {
      if (p.y < 0.025 * k) p.alpha = 0;
      else if (p.age < 0.03 && p.y < H - 0.04 * k) p.alpha = 0;
    },
  });

  // Muddy runnels sliding down the front face of the brick, fixed to that face in space.
  const front = D * 0.5 + 0.10 * k;
  const closeRunnel = {
    size: clear.size,
    alpha: (u: number): number => 1 - ease.smooth(clamp01(u / 0.35)),
  };
  const runnels = Math.max(1, Math.min(3, Math.round(runoff + 0.5)));
  for (let i = 0; i < runnels; i++) {
    const x0 = (runnels === 1 ? 0.04 : (i - (runnels - 1) / 2) * 0.62) * W + fx.rand.range(-0.05, 0.05) * W;
    const ph = fx.rand.range(0, 6.283);
    const width = (0.095 + 0.055 * runoff) * k;
    fx.ribbon({
      name: 'runoff',
      at: 0.1 + i * 0.45,
      dur: 1,
      segments: 18,
      path: (s, u) => [
        x0 + Math.sin(s * 5.4 + ph + u * 2.6) * 0.07 * k * Math.sin(Math.PI * Math.min(1, s * 1.04)),
        H * (1 - s) - 0.03 * k,
        front,
      ],
      head: (u: number): number => ease.smooth(clamp01(u / 0.86)),
      tail: (u: number): number => ease.smooth(clamp01((u - 0.16) / 0.84)),
      width,
      taper: (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.6) * (0.7 + 0.3 * Math.sin(s * 9 + ph)),
      color: ['core', 'accent', 'secondary'],
      alpha: 1,
      glow: soft ? 0.2 : 0.03,
      close: closeRunnel,
    });
  }

  // Mud crumbs breaking off the brick's rounded shoulder, tumbling to the ground as it softens.
  const crumbsAlpha = keys([0, 0], [0.08, 1], [0.52, 1], [0.74, 0], [1, 0]);
  fx.mesh({
    name: 'crumbs',
    geometry: 'chunks',
    loop: false,
    at: 0.4,
    dur: 0.86,
    count: Math.round(crumbs * fx.intensity),
    size: (u: number): number => 0.085 * k * (1 - 0.45 * u * u),
    pos: [0, 0, H * 0.96],
    radius: W * 0.5,
    speed: 0.34 * k,
    lift: 0.5 * k,
    gravity: 6.5,
    drag: 0.25,
    spin: 7,
    variation: 0.55,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: soft ? 0.1 : 0.02,
    alpha: crumbsAlpha,
    fallback: {
      shape: disc,
      spec: {
        name: 'crumbs',
        loop: false,
        at: 0.4,
        dur: 0.86,
        size: (u: number): number => 0.06 * k * (1 - 0.45 * u * u),
        color: 'secondary',
        color2: 'primary',
        alpha: crumbsAlpha,
        glow: soft ? 0.15 : 0.02,
        p: { radius: 0.85, hole: -0.1, bloom: 0 },
      },
    },
  });

  fx.sound('rain', { loop: true, volume: 0.2 + rate / 900 });
  fx.sound('splash', { at: 0.55, volume: 0.3, pitch: 0.72 });
}

export default defineEffect({
  id: 'weather.mud-brick-erosion',
  title: 'Rain rounding mud brick edges',
  category: 'weather',
  use: 'Place on a standing mud brick on bare ground during a downpour, to show the rain soaking it, rounding off its corners and washing the mud into a pool around its foot.',
  find: {
    en: ['rain rounding mud brick edges', 'rain eroding mud brick corners', 'mud brick washing away in rain', 'wet adobe brick softening', 'rain-worn mud brick', 'eroding mud brick'],
    zh: ['雨水冲刷泥砖棱角', '泥砖被雨淋圆', '雨水侵蚀泥砖', '泥砖边缘磨圆', '雨中泥砖', '泥砖被雨冲蚀'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'sustained',
  duration: DUR,
  release: REL,
  extent: 1.8,
  extentMax: 2.3,
  center: [0, 0.8],
  kind: 'drops',
  objects: ['brick'],
  params: {
    span: { default: 1, min: 0.72, max: 1.34, about: 'Width of the mud brick along its front face.' },
    height: { default: 1, min: 0.72, max: 1.34, about: 'Height of the mud brick.' },
    depth: { default: 1, min: 0.72, max: 1.34, about: 'Thickness of the mud brick from front to back.' },
    soften: { default: 1, min: 0.3, max: 1.5, about: 'How far the rain rounds the brick corners and edges before the mud washes off.' },
    rate: { default: 120, min: 36, max: 220, about: 'Rain drops falling each second across the scene.' },
    fallSpeed: { default: 1, min: 0.65, max: 1.4, about: 'How fast the rain falls: taller, faster drops at the top of the range.' },
    splash: { default: 1, min: 0.35, max: 1.8, about: 'Amount and size of the droplets bouncing off the brick and the ground.' },
    runoff: { default: 1, min: 0.3, max: 1.8, about: 'Muddy runnels streaming down the front of the brick.' },
    crumbs: { default: 10, min: 0, max: 22, about: 'Mud crumbs breaking off the brick, tumbling to the ground; 0 for none.' },
    pool: { default: 1, min: 0.5, max: 1.6, about: 'How far the muddy pool spreads around the brick foot.' },
  },
  variants: {
    downpour: {
      about: 'A hard, fast shower that quickly rounds the brick to a soft lump and washes out a wide muddy pool with plenty of crumbs.',
      colors: ['#8fa6b4', '#3d4d59', '#cfeaf6', '#f4fbff'],
      params: { rate: 205, fallSpeed: 1.35, soften: 1.45, pool: 1.45, crumbs: 18, splash: 1.6, runoff: 1.45 },
    },
    drizzle: {
      about: 'A light, slow drizzle that barely softens the corners and leaves a small damp pool.',
      colors: ['#c98f5b', '#7c4d2c', '#f1d3a8', '#fff4e2'],
      params: { rate: 42, fallSpeed: 0.7, soften: 0.34, pool: 0.62, crumbs: 2, splash: 0.45, runoff: 0.45 },
    },
    mudslide: {
      about: 'Saturated brown mud slumps off the brick into a broad pool as thick runnels pour down its face.',
      colors: ['#8d6a46', '#4a311d', '#d9b47f', '#f5e8d0'],
      params: { rate: 150, soften: 1.5, pool: 1.55, crumbs: 22, runoff: 1.8, splash: 1.05 },
      speed: 0.85,
    },
    paleClay: {
      about: 'Pale sun-dried clay erodes slowly, with fine bright splashes and only a few crumbs.',
      colors: ['#e6dac4', '#a08c74', '#fff7e8', '#ffffff'],
      params: { span: 1.18, soften: 0.68, rate: 128, fallSpeed: 1.12, crumbs: 5, splash: 1.35, pool: 0.86 },
    },
  },
  build(fx) {
    wash(fx, false);
  },
  reduced(fx) {
    wash(fx, true);
  },
});
