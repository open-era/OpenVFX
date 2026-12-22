import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'thickness' | 'loop' | 'ripple' | 'afterglow' | 'drops' | 'motes' | 'cupSize';
type P3 = readonly [number, number, number];

/** One period of the held loop: 2 s is a whole number of drawings at 15 fps and 12 fps. */
const D = 2;
const RELEASE = 0.6;

/** Turned stoneware bowl standing on the floor, in normalized lathe units (radius, height). */
const CUP_PROFILE: readonly Vec2[] = [
  [0, 0], [0.26, 0], [0.28, 0.03], [0.40, 0.10], [0.50, 0.24],
  [0.56, 0.34], [0.58, 0.37], [0.52, 0.385], [0.30, 0.385], [0, 0.385],
];

/** Uniform Catmull-Rom through control points in effect space [right, up, depth]. */
function catmull(pts: readonly P3[], s: number): P3 {
  const f = clamp01(s) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const t = f - i;
  const a = pts[Math.max(0, i - 1)] as P3;
  const b = pts[i] as P3;
  const c = pts[i + 1] as P3;
  const d = pts[Math.min(pts.length - 1, i + 2)] as P3;
  const t2 = t * t;
  const t3 = t2 * t;
  const at = (p0: number, p1: number, p2: number, p3: number): number =>
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  return [at(a[0], b[0], c[0], d[0]), at(a[1], b[1], c[1], d[1]), at(a[2], b[2], c[2], d[2])];
}

/** Seeded, periodic breath of the afterglow: rises to 1 at `peak` and eases back to 0 half a period later. */
function breath(u: number, peak: number): number {
  const c = 0.5 + 0.5 * Math.cos(TAU * (u - peak));
  return c * c;
}

/** Shared builder for the full and reduced-motion plays; `calm` steadies the liquid undulation. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const { thickness, loop, ripple, afterglow, drops, motes, cupSize } = p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next() * TAU;
  const phase2 = fx.rand.next() * TAU;
  const undulate = calm ? 0.35 : 1;

  // ---- The looping stream sits in space: it leaves a high source on the left, drops into one full
  // vertical loop tilted in depth (front at the bottom, back at the top), and pours into the bowl on the floor.
  const R = 0.33 * loop;
  const cx = -0.28;
  const yb = 0.72;
  const cy = yb + R;
  const endY = 0.36 * cupSize;
  const pts: P3[] = [];
  pts.push([cx - 2.70 * R, yb + 0.74, 0.36]);
  pts.push([cx - 1.95 * R, yb + 0.50, 0.50]);
  pts.push([cx - 1.40 * R, yb + 0.26, 0.57]);
  pts.push([cx - 0.85 * R, yb + 0.06, 0.60]);
  for (let j = 0; j <= 8; j += 1) {
    const a = -Math.PI / 2 + (j * Math.PI) / 4;
    pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a), 0.40 - 0.20 * Math.sin(a)]);
  }
  pts.push([cx + 0.55 * R, yb - 0.05, 0.44]);
  pts.push([cx + 0.92 * R, Math.min(0.55, endY + 0.05), 0.20]);
  pts.push([0.02, endY, 0.04]);

  const wave = (s: number, u: number): Vec3 => {
    const q = catmull(pts, s);
    const edge = Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7);
    const amp = 0.024 * k * undulate;
    const ph = ripple * 6.4 * s - TAU * u + phase;
    const ph2 = ripple * 4.6 * s - TAU * u + phase2;
    return [
      q[0] + amp * edge * 0.55 * Math.cos(ph),
      q[1] + amp * edge * 0.75 * Math.sin(ph),
      q[2] + amp * edge * 0.95 * Math.cos(ph2),
    ];
  };

  // Clean shrink to nothing over the release, shared by the standing parts in both builds.
  const closeSize = keys([0, 1], [0.6, 0], [1, 0]);
  const closeRibbon = flat
    ? { size: keys([0, 1], [0.56, 0], [1, 0]), alpha: (e: number): number => (e < 0.56 ? 1 : 0) }
    : { size: keys([0, 1], [0.8, 0], [1, 0]), alpha: keys([0, 1], [0.8, 0.55], [1, 0]) };

  // ---- 1. Turned stoneware bowl (`cup`) the stream pours into. A lathe solid, one draw item.
  fx.mesh({
    name: 'cup', geometry: { kind: 'lathe', profile: CUP_PROFILE, segments: 18 },
    pos: [0, 0, 0], size: cupSize, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: 0.05, close: { size: closeSize }, fallback: 'none',
  });

  // ---- 2. The amber stream (`stream`): a fat body ribbon and a bright core riding the same 3D loop.
  const streamTaper = (s: number): number => {
    const startIn = 0.7 + 0.3 * Math.sin(Math.PI * 0.5 * clamp01(s / 0.1));
    const d = (s - 0.965) / 0.06;
    return startIn * (1 + 0.38 * Math.exp(-d * d));
  };
  const streamWidth = (u: number): number => thickness * k * (0.92 + 0.08 * Math.sin(TAU * u + phase));
  fx.ribbon({
    name: 'stream', dur: D, path: wave, width: streamWidth, taper: streamTaper, segments: 40,
    head: 1, tail: 0, color: ['secondary', 'primary', 'secondary'], glow: soft ? 0.28 : 0.05, alpha: 1,
    close: closeRibbon,
  });
  fx.ribbon({
    name: 'stream', dur: D, segments: 40,
    path: (s: number, u: number): Vec3 => {
      const q = wave(s, u);
      return [q[0], q[1], q[2] + 0.012];
    },
    width: (u: number): number => thickness * k * 0.38 * (0.9 + 0.1 * Math.sin(TAU * u + phase + 1)),
    taper: (s: number): number => streamTaper(s) * (0.55 + 0.45 * Math.sin(Math.PI * s)),
    head: 1, tail: 0, color: ['primary', 'core', 'accent'], glow: soft ? 0.75 : 0.22, alpha: 1,
    close: closeRibbon,
  });

  // ---- 3. Afterglow (`afterglow`): a wide halo hugging the stream that swells and fades each cycle,
  // plus an echo loop expanded outward and set behind it, fading a beat later.
  const haloW = 0.28 * afterglow * k;
  fx.ribbon({
    name: 'afterglow', dur: D, segments: 36,
    path: (s: number, u: number): Vec3 => {
      const q = wave(s, u);
      return [q[0], q[1] + 0.02 * k, q[2] - 0.055 * k];
    },
    width: (u: number): number => haloW * (0.12 + 0.88 * breath(u, 0.22)),
    taper: (s: number): number => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.55),
    head: 1, tail: 0, color: ['accent', 'secondary', 'accent'], glow: soft ? 0.42 : 0.08, alpha: 1,
    close: closeRibbon,
  });
  const echoMask = (s: number): number => {
    const a = ease.smooth(clamp01((s - 0.2) / 0.12));
    const b = 1 - ease.smooth(clamp01((s - 0.74) / 0.12));
    return a * b;
  };
  fx.ribbon({
    name: 'afterglow', dur: D, segments: 36,
    path: (s: number, u: number): Vec3 => {
      const q = wave(s, u);
      const t = 1 + 0.17 * echoMask(s) * (0.75 + 0.25 * afterglow);
      return [cx + (q[0] - cx) * t, cy + (q[1] - cy) * t, q[2] - 0.095 * k];
    },
    width: (u: number): number => haloW * 0.62 * (0.08 + 0.92 * breath(u, 0.46)),
    taper: (s: number): number => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.7),
    head: 1, tail: 0, color: ['core', 'accent', 'primary'], glow: soft ? 0.42 : 0.06, alpha: 1,
    close: closeRibbon,
  });

  // ---- 4. Glowing tea inside the bowl and the afterglow spill on the floor beneath it.
  fx.shape(disc, {
    name: 'afterglow', dur: D, facing: 'floor',
    pos: (u: number): Vec3 => [0.02, 0.392 * cupSize + 0.004 * breath(u, 0.22), 0.04],
    size: (u: number): number => 0.35 * cupSize * (0.82 + 0.18 * breath(u, 0.22)),
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.5 : 0.08,
    p: { radius: 0.86, hole: -0.1, bloom: 0.55 }, close: { size: closeSize },
  });
  const poolBase = k * (0.68 + 0.24 * afterglow);
  fx.shape(disc, {
    name: 'afterglow', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number): number => poolBase * (0.84 + 0.16 * breath(u, 0.3)),
    color: 'accent', color2: 'secondary', color3: 'primary', glow: soft ? 0.42 : 0.06,
    p: { radius: 0.9, hole: 0.68, bloom: 0.5 }, close: { size: closeSize },
  });

  // ---- 5. Ripple rings spreading on the floor around the bowl, two per loop half a cycle apart.
  for (const offset of [0, 0.5]) {
    const waveAt = (u: number): number => (u + offset) % 1;
    const pulseAt = (u: number): number => Math.sin(Math.PI * waveAt(u));
    fx.shape(ring, {
      name: 'ripples', space: 'ground', dur: D, pos: [0, 0],
      size: (u: number): number => k * (0.62 + 0.38 * pulseAt(u)),
      color: 'accent', color2: 'secondary', color3: 'primary', glow: soft ? 0.42 : 0.06,
      alpha: pulseAt,
      p: {
        radius: 0.8,
        width: (u: number): number => 0.12 * Math.pow(pulseAt(u), 0.7) / Math.max(0.2, 0.62 + 0.38 * pulseAt(u)),
        bloom: 0.5,
      },
      close: { size: closeSize },
    });
  }

  // ---- 6. Splash droplets kicked up from the bowl mouth (3D launch, real gravity, floor bounce).
  fx.sprites({
    name: 'droplets', sprite: 'mote', dur: D,
    count: Math.max(4, Math.round(drops * fx.intensity)), emit: 1.35,
    life: [0.28, 0.5],
    from: { shape: 'disc', r: 0.24 * cupSize, at: [0.02, 0.38 * cupSize] },
    flight: { from3d: { shape: 'sphere', at: [0.02, 0.38 * cupSize, 0.04], r: 0.22 * cupSize } },
    dir: Math.PI / 2, spread: 1.25, speed: [0.9 * k, 2.3 * k], gravity: 5.5, drag: 0.7,
    size: [0.045 * k, 0.085 * k], aspect: 1.15, velocityStretch: 0.35,
    sizeOver: keys([0, 0.25], [0.12, 1], [0.78, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.55 : 0.15,
    close: { size: closeSize },
  });

  // ---- 7. Glowing afterglow motes drifting up from the loop and bowl (3D birth, buoyant).
  fx.sprites({
    name: 'motes', sprite: 'mote', dur: D,
    rate: motes * fx.intensity, life: [0.5, 1],
    from: { shape: 'disc', r: 0.34, at: [-0.1, 0.62] },
    flight: { from3d: { shape: 'sphere', at: [-0.1, 0.62, 0.3], r: 0.34 } },
    dir: Math.PI / 2, spread: 1.2, speed: [0.25, 0.7], gravity: -1.15, drag: 0.5,
    size: [0.045 * k, 0.095 * k], aspect: 1.1,
    sizeOver: keys([0, 0.3], [0.18, 1], [1, 0.55]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]),
    color: ['accent', 'primary', 'core'], glow: soft ? 0.75 : 0.25,
    close: { size: closeSize },
  });

  // ---- 8. Warm light breathing with the afterglow around the loop and bowl.
  fx.light({
    name: 'afterglow', dur: D, pos: [-0.12, 0.74, 0.34], color: 'primary',
    intensity: (u: number): number => (0.6 + 0.5 * breath(u, 0.24)) * afterglow,
    radius: 2.4 * k, close: { alpha: keys([0, 1], [1, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.28 });
  fx.sound('drip', { at: 0.92, volume: 0.2, pitch: 1.18 });
}

export default defineEffect({
  id: 'liquid.tea-stream-afterglow',
  title: 'Looping tea stream with afterglow',
  category: 'liquid',
  use: 'Play over a tea bowl in a tavern or café scene for an endless looping amber stream that curls through a glowing loop in the air and pours into the cup, leaving a fading golden afterglow.',
  find: {
    en: ['looping tea stream', 'tea stream with afterglow', 'looping amber tea pour', 'glowing tea loop pour', 'endless tea pour loop', 'tea pouring loop into bowl'],
    zh: ['循环倒茶', '琥珀茶流余晖', '循环茶流', '茶水回环', '余辉茶流'],
  },
  events: ['water.splash'],
  timing: 'loop',
  duration: D,
  release: RELEASE,
  extent: 1.62,
  extentMax: 1.78,
  center: [-0.18, 0.58],
  elemental: true,
  kind: 'liquid',
  objects: ['cup'],
  params: {
    thickness: { default: 0.16, min: 0.09, max: 0.24, about: 'Full width of the looping tea stream, in units.' },
    loop: { default: 1, min: 0.6, max: 1.4, about: 'Radius scale of the loop the stream curls through.' },
    ripple: { default: 1, min: 0.5, max: 2, about: 'Waviness of the liquid ripples running along the stream.' },
    afterglow: { default: 1, min: 0.25, max: 1.8, about: 'Width and strength of the fading afterglow and floor spill.' },
    drops: { default: 16, min: 4, max: 36, about: 'Splash droplets kicked up from the bowl each cycle.' },
    motes: { default: 12, min: 3, max: 26, about: 'Glowing afterglow motes drifting upward per second.' },
    cupSize: { default: 1, min: 0.75, max: 1.35, about: 'Size of the turned stoneware bowl on the floor.' },
  },
  variants: {
    amber: {
      about: 'Warm honey-amber oolong pours in a fat looping ribbon with a strong golden afterglow.',
      colors: ['#f2a13c', '#9a4a18', '#ffd98a', '#fff6e0'],
      params: { thickness: 0.17, afterglow: 1.35, drops: 14, motes: 16 },
    },
    matcha: {
      about: 'Bright green matcha whips a slender looping stream with a pale frothy afterglow.',
      colors: ['#7cc95a', '#2c6b3c', '#d4f7a6', '#f4ffe6'],
      speed: 1.15,
      params: { thickness: 0.11, ripple: 1.5, afterglow: 1.15, drops: 26, motes: 20 },
    },
    oolong: {
      about: 'Slow dark roast oolong drags a thick syrupy stream into a larger bowl with a dimmer glow.',
      colors: ['#b35a2a', '#4a2112', '#f0a05c', '#ffe9c9'],
      speed: 0.85,
      params: { thickness: 0.2, loop: 0.85, afterglow: 0.7, drops: 6, motes: 6, cupSize: 1.15 },
    },
    moonTea: {
      about: 'Moonlit cyan brew climbs a taller, faster loop with a bright cool afterglow and many motes.',
      colors: ['#6be6ff', '#1f4a70', '#c2f7ff', '#ffffff'],
      speed: 1.2,
      params: { thickness: 0.1, loop: 1.25, ripple: 0.7, afterglow: 1.7, drops: 10, motes: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
