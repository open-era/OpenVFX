import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { drainGrate, vaporPlume } from '../../shapes/drain-vapor.ts';

type Params =
  | 'plumeHeight' | 'plumeWidth' | 'vaporCount' | 'curl'
  | 'flashDelay' | 'boltSpan' | 'backlight' | 'drainWidth';

const DUR = 2;
const PLUME_DUR = 1.88;
const DRAIN_DUR = 1.96;
const FLASH_DUR = 0.56;
const UP = Math.PI / 2;

// One quick flash pulse: snaps on and decays smoothly, never a strobing double flicker.
const FLASH_PULSE = keys([0, 0], [0.06, 1], [0.24, 0.62], [0.52, 0.28], [1, 0]);

/** Shared builder for the full and reduced-motion plays; in calm the vapor holds still, sways less and shakes nothing. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { plumeHeight, plumeWidth, vaporCount, curl, flashDelay, boltSpan, backlight, drainWidth } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const H = plumeHeight * k;
  const W = plumeWidth * k;
  // World half-size of the grate quad (its silhouette fills roughly 0.97 of it).
  const R = 0.72 * drainWidth * k;

  const flashAt = (t: number): number => (t < flashDelay ? 0 : FLASH_PULSE(clamp01((t - flashDelay) / FLASH_DUR)));
  const pulse = (u: number): number => FLASH_PULSE(clamp01(u));
  const leanSide = fx.rand.next() < 0.5 ? -1 : 1;
  const leanAmt = fx.rand.range(0.12, 0.34) * W;
  const lean = (u: number): number => leanSide * leanAmt * Math.pow(clamp01(u), 1.6);

  // ---- 1. Reflection of the flash on the wet ground, drawn under the grate.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', space: 'ground', at: flashDelay, dur: FLASH_DUR, pos: [0, 0],
      size: 1.5 * R, color: 'accent', color2: 'core',
      alpha: (u) => 0.34 * pulse(u), glow: 0.5, p: { radius: 1, power: 2.2 },
    });
  } else {
    fx.shape(disc, {
      name: 'flash', space: 'ground', at: flashDelay, dur: FLASH_DUR, pos: [0, 0],
      size: 1.05 * R, color: 'accent', color2: 'core',
      alpha: (u) => pulse(u), p: { radius: 0.9, hole: -0.2 },
    });
  }

  // ---- 2. Drain grate on the ground (object): fades in with the vapor and closes away at the end.
  fx.shape(drainGrate, {
    name: 'drain', space: 'ground', dur: DRAIN_DUR, pos: [0, 0], size: R,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0], [0.05, 1], [0.88, 1], [1, 0]),
    glow: soft ? 0.08 : 0,
    p: { flash: (u) => flashAt(u * DRAIN_DUR) * backlight },
  });

  // ---- 3. Vapor column: a billowing body pouring up from the grate, with a lit fringe behind it that
  // only shows during the lightning flash.
  const baseY = 0.05;
  const plumeAlpha = soft
    ? fade(0.05, 0.22)
    : keys([0, 0], [0.055, 1], [0.82, 1], [1, 0]);
  const riseIn = (u: number): number => ease.outCubic(clamp01(u / 0.56));
  const halfH = (u: number): number => 0.5 * H * 1.06 * (0.14 + 0.86 * riseIn(u));
  const halfW = (u: number): number => 1.12 * W * (0.24 + 0.76 * ease.outCubic(clamp01(u / 0.5)));

  fx.shape(vaporPlume, {
    name: 'vapor', dur: PLUME_DUR, pos: (u) => [lean(u) + 0.05 * W, baseY + halfH(u) * 1.05],
    size: [(u: number) => halfW(u) * 1.18, (u: number) => halfH(u) * 1.09],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: (u) => plumeAlpha(u) * 0.74 * flashAt(u * PLUME_DUR),
    glow: soft ? 0.5 : 0,
    p: {
      age: (u) => clamp01(u * 1.04),
      lit: 1.15 * backlight,
      curl: curl * 0.92,
    },
  });
  fx.shape(vaporPlume, {
    name: 'vapor', dur: PLUME_DUR, pos: (u) => [lean(u), baseY + halfH(u)],
    size: [(u: number) => halfW(u), (u: number) => halfH(u)],
    color: 'core', color2: 'primary', color3: 'secondary',
    alpha: (u) => plumeAlpha(u) * (soft ? 0.88 : 1), glow: soft ? 0.12 : 0,
    p: {
      age: (u) => clamp01(u * 1.04),
      lit: (u) => flashAt(u * PLUME_DUR) * backlight,
      curl: curl * 1.12,
    },
  });

  // ---- 4. Puffs: individual vapor billows boiling up from the grate, swelling and thinning as they rise.
  const airy = flat ? 1 / Math.sqrt(fx.look.chunk) : 1;
  fx.sprites({
    name: 'puffs', sprite: 'puff', sheet: 'steam', dur: 1.9,
    count: Math.round(vaporCount * fx.intensity), emit: 0.82,
    from: { shape: 'box', w: 0.86 * drainWidth * k, h: 0.06, at: [0, 0.07] },
    dir: UP, spread: 0.36,
    speed: [0.52 * H, 0.95 * H], gravity: -1.1 * H, drag: 1.5,
    wobble: { amp: (calm ? 0.015 : 0.1) * curl * W, freq: 0.85 },
    life: [0.62, 1.08],
    size: flat ? [0.09 * W * airy, 0.14 * W * airy] : [0.145 * W, 0.225 * W],
    aspect: [1.1, 1.45],
    sizeOver: (u) => 0.55 + 1.3 * ease.out(u),
    alpha: soft ? 0.5 : 1,
    alphaOver: fade(0.14, 0.42),
    color: ['secondary', 'accent', 'primary'],
    glow: soft ? 0.18 : 0,
  });

  // ---- 5. Wisps: thin curling threads of vapor lifting off the grate.
  const wispThick = (flat ? 0.1 : 0.085) * W;
  const wispN = 4;
  const swayAmt = (calm ? 0.1 : 0.2) * curl * W;
  for (let i = 0; i < wispN; i++) {
    const slot = (i + 0.5) / wispN - 0.5;
    const x0 = slot * 0.7 * drainWidth * k + fx.rand.range(-0.06, 0.06) * W;
    const side = i % 2 === 0 ? 1 : -1;
    const tall = H * fx.rand.range(0.72, 1.02);
    const phase = fx.rand.angle();
    const turns = fx.rand.range(0.7, 1.35);
    const drift = fx.rand.range(-0.22, 0.22) * W;
    const lag = fx.rand.range(0, 0.06);
    const paint: readonly Role[] = i % 2 === 0
      ? ['secondary', 'primary', 'accent']
      : ['primary', 'accent', 'core'];
    fx.ribbon({
      name: 'wisps', at: 0.04 + lag, dur: 1.8 - lag, segments: 22,
      path: (s, u) => {
        const wave = swayAmt * side * Math.pow(s, 1.15) * Math.sin(phase + TAU * turns * s - (calm ? 0 : u * 1.7));
        return [x0 + wave + drift * s * s, 0.06 + s * tall];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.52)),
      tail: (u) => ease.inOut(clamp01((u - 0.24) / 0.66)),
      width: (u) => wispThick * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.55) * (0.65 + 0.45 * u),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.75),
      color: paint, glow: soft ? 0.42 : 0,
    });
  }

  // ---- 6. Lightning fork behind the plume: sharp angular zigzags with two descending branches.
  const boltN = 7;
  const pts: Vec2[] = [];
  for (let i = 0; i < boltN; i++) {
    const t = i / (boltN - 1);
    const x = (-boltSpan + 2 * boltSpan * t) * k;
    const kink = i === 0 || i === boltN - 1 ? 0 : (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.55, 1);
    const y = H * (1.18 - 0.32 * t) + kink * H * 0.15 + fx.rand.range(-0.025, 0.025) * H;
    pts.push([x, y]);
  }
  const along = (list: readonly Vec2[]) => (s: number): Vec2 => {
    const g = clamp01(s) * (list.length - 1);
    const i = Math.min(list.length - 2, Math.floor(g));
    const f = g - i;
    const a = list[i]!;
    const b = list[i + 1]!;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const fork = (j: number, dir: number, run: number, drop: number): Vec2[] => {
    const start = pts[j]!;
    const out: Vec2[] = [start];
    for (let i = 1; i <= 4; i++) {
      const t = i / 4;
      out.push([
        start[0] + dir * run * k * t + fx.rand.range(-0.07, 0.07) * k * t,
        start[1] + drop * H * t * t + fx.rand.range(-0.05, 0.05) * H * t,
      ]);
    }
    return out;
  };
  const mainPath = along(pts);
  const forkA = along(fork(2, -1, 0.36 * boltSpan, -0.3));
  const forkB = along(fork(4, 1, 0.34 * boltSpan, -0.24));
  const stroke = (flat ? 1.32 : 1) * k;
  const bolt = (path: (s: number) => Vec2, width: number, colors: readonly Role[], glowAmt: number,
    taper: (s: number) => number, segs: number): void => {
    fx.ribbon({
      name: 'lightning', at: flashDelay, dur: FLASH_DUR, segments: segs,
      head: 1, tail: 0, path: (s) => path(s),
      width: (u) => width * Math.pow(pulse(u), 0.8),
      taper, color: colors, glow: soft ? glowAmt : 0,
    });
  };
  const crownTaper = (s: number): number => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * s), 0.45);
  bolt(mainPath, 0.22 * stroke, ['secondary', 'primary', 'accent'], 0.5, crownTaper, 22);
  bolt(mainPath, 0.09 * stroke, ['primary', 'accent', 'core'], 0.92, crownTaper, 22);
  bolt(forkA, 0.07 * stroke, ['primary', 'accent', 'core'], 0.85, (s) => Math.pow(1 - s, 0.7), 8);
  bolt(forkB, 0.062 * stroke, ['accent', 'primary', 'core'], 0.8, (s) => Math.pow(1 - s, 0.7), 8);

  // ---- 7. Flash wash behind the vapor (soft styles) and a scene light.
  const flashMid: Vec2 = [0, 0.86 * H];
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: flashDelay, dur: FLASH_DUR, pos: flashMid,
      size: [W * 1.25, H * 0.72], color: 'accent', color2: 'core',
      alpha: (u) => 0.38 * pulse(u), glow: 0.62, p: { radius: 1, power: 2.3 },
    });
  }
  fx.light({
    name: 'flash', at: flashDelay, dur: FLASH_DUR, pos: flashMid, color: 'core',
    intensity: (u) => 2 * pulse(u) * backlight, radius: 2.6 * W + 0.5 * H,
  });

  if (!calm) fx.feel({ at: flashDelay, shake: 0.1 });
  fx.sound('hiss', { volume: 0.5, pitch: 0.9 });
  fx.sound('thunder', { at: flashDelay, volume: 0.72, pitch: 1.04 });
}

export default defineEffect({
  id: 'lightning.drain-vapor',
  title: 'Lightning-lit drain vapor',
  category: 'lightning',
  use: 'Place over a street drain or grate when a plume of vapor boils out and a distant lightning flash briefly backlights it.',
  find: {
    en: ['lightning lights drain vapor', 'drain vapor flash', 'steam from a drain backlit by lightning', 'grating mist flash', 'storm drain steam'],
    zh: ['闪电照亮排水沟蒸汽', '下水道井盖冒烟被闪电照亮', '雨水篦子蒸汽', '雷光照亮排水口雾气', '排水口蒸汽闪现'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: DUR,
  extent: 2.35,
  extentMax: 3,
  center: [0, 0.95],
  kind: 'vapour',
  objects: ['drain'],
  elemental: true,
  params: {
    plumeHeight: { default: 2.25, min: 1.5, max: 2.9, about: 'Height the vapor column climbs before it tears apart.' },
    plumeWidth: { default: 1, min: 0.68, max: 1.3, about: 'Width of the rolling vapor column as it opens.' },
    vaporCount: { default: 24, min: 10, max: 44, about: 'Number of vapor puffs boiling out of the drain.' },
    curl: { default: 1, min: 0.35, max: 1.75, about: 'How tightly the vapor billows and its wisps twist.' },
    flashDelay: { default: 0.4, min: 0.18, max: 0.72, about: 'Seconds before the lightning flashes behind the vapor.' },
    boltSpan: { default: 1.55, min: 0.9, max: 2.2, about: 'Half the width the lightning fork spans across the sky.' },
    backlight: { default: 1, min: 0.35, max: 1.35, about: 'How strongly the flash lights the vapor and the ground.' },
    drainWidth: { default: 1, min: 0.64, max: 1.26, about: 'Size of the iron drain grate on the ground.' },
  },
  variants: {
    sulfurous: {
      about: 'A thick low yellow-green plume that hangs in the grate while a dull flash lights it from behind.',
      colors: ['#c9d84a', '#556b1e', '#fffbb0'],
      params: { plumeHeight: 1.6, plumeWidth: 1.22, vaporCount: 36, flashDelay: 0.5, backlight: 0.8, drainWidth: 1.15 },
    },
    coldSnap: {
      about: 'A tall thin blue plume of icy mist under a wide pale bolt of winter lightning.',
      colors: ['#a6e4ff', '#2f58a8', '#f2fdff'],
      params: { plumeHeight: 2.6, plumeWidth: 0.72, vaporCount: 16, curl: 1.4, flashDelay: 0.22, boltSpan: 2.05, backlight: 1.2 },
    },
    streetFlood: {
      about: 'A wide bright storm-drain burst with dense vapor and a long low bolt across the sky.',
      colors: ['#ffd27a', '#c44e1e', '#ffffff'],
      params: { plumeHeight: 1.85, plumeWidth: 1.3, vaporCount: 44, flashDelay: 0.34, boltSpan: 2.2, backlight: 1.25, drainWidth: 1.26 },
    },
    bareGrate: {
      about: 'A narrower vapor plume rising from the bare ground with the drain grate switched off for a game that draws its own drain.',
      colors: ['#d5a8ff', '#5a3a9e', '#ffffff'],
      params: { plumeWidth: 0.68, vaporCount: 14, plumeHeight: 2.35, flashDelay: 0.3, boltSpan: 1.15 },
      parts: { drain: { off: true } },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
