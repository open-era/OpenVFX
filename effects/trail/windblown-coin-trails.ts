import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { windblownCoin } from '../../shapes/windblown-coin.ts';

type Params = 'count' | 'size' | 'spread' | 'fall' | 'drift' | 'gust' | 'trail' | 'width' | 'spin' | 'glitter' | 'glints';
type Point = [number, number];

interface Coin {
  x0: number;
  persp: number;
  chunk: number;
  swayPhase: number;
  swayFreq: number;
  driftMul: number;
  flipStart: number;
  flipDir: number;
  flipTurns: number;
  tilt: number;
  rockPhase: number;
  rockAmp: number;
}

function coinShower(fx: Fx<Params>, calm: boolean): void {
  const { count, size, spread, fall, drift, gust, trail, width, spin, glitter, glints } = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const { gravity, wind, lift, floor } = fx.look;
  const duration = fx.duration;
  const arrive = 0.82; // coins finish the drop at 82% of the play; the rest closes their trails
  const finish = 0.96;
  const D = duration * finish;
  const A = arrive / finish;
  const flight = duration * arrive;
  const pushed = flight * 0.65;
  const n = Math.round(count);
  const swayAmt = gust * (calm ? 0.35 : 1);
  const turns = spin * (calm ? 0.35 : 1);

  // Each coin is laid out in space: a lane across the frame, a depth plane that sizes it and shifts it, and a
  // gusting sideways path under the game's gravity, wind and lift. The 2D view is the projection of that flight.
  const coins: Coin[] = [];
  for (let i = 0; i < n; i++) {
    const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const z = fx.rand.range(-0.85, 0.85);
    coins.push({
      x0: lane * spread * fx.rand.range(0.82, 1),
      persp: 1 / (1 + z * 0.1),
      chunk: fx.rand.range(0.93, 1.07),
      swayPhase: fx.rand.range(0, TAU),
      swayFreq: fx.rand.range(1.1, 1.65),
      driftMul: fx.rand.range(0.82, 1.18),
      flipStart: fx.rand.range(0, TAU),
      flipDir: fx.rand.sign(),
      flipTurns: turns * fx.rand.range(0.86, 1.14),
      tilt: fx.rand.range(-0.28, 0.28),
      rockPhase: fx.rand.range(0, TAU),
      rockAmp: fx.rand.range(0.12, 0.26),
    });
  }

  const place = (c: Coin, t: number): Point => {
    const tt = clamp01(t);
    const seconds = tt * pushed;
    const sway = swayAmt * Math.sin(TAU * c.swayFreq * tt + c.swayPhase) * (0.22 + 0.78 * tt);
    const x = c.x0 + drift * c.driftMul * (tt - 0.5) + sway + wind * seconds * seconds / 2;
    const y = fall * (0.5 - gravity * tt * tt) + lift * seconds * seconds / 2;
    return [x * c.persp, floor ? Math.max(floor.y, y) : y];
  };
  const headT = (u: number) => Math.min(1, u / A);
  const tailT = (u: number) => {
    if (u <= A) return Math.max(0, u / A - trail);
    return 1 - trail * (1 - ease.smooth(clamp01((u - A) / (1 - A))));
  };
  const grow = (u: number) => ease.outCubic(clamp01(u * 13));
  const release = (u: number) => 1 - ease.smooth(clamp01((u - A) / (1 - A)));
  const envelope = keys([0, 0], [0.06, 1], [A, 1], [1, 0]);
  const band = (u: number) => width * weight * envelope(u);
  const taper = (s: number) => Math.pow(s, flat ? 0.34 : 0.48);

  // Light trails first: each ribbon follows the same projected flight as its coin.
  for (const c of coins) {
    const path = (s: number, u: number): Point => {
      const h = headT(u);
      const tl = tailT(u);
      return place(c, tl + s * (h - tl));
    };
    fx.ribbon({ name: 'trails', dur: D, path, segments: 16, taper, width: u => band(u) * (flat ? 1.35 : 2.3),
      color: 'secondary', alpha: flat ? 1 : 0.34, glow: 0.54 });
    fx.ribbon({ name: 'trails', dur: D, path, segments: 20, taper, width: band,
      color: ['secondary', 'primary', 'accent'], glow: 0.5 });
    fx.ribbon({ name: 'trails', dur: D, path, segments: 16, taper: s => s * s, width: u => band(u) * 0.5,
      color: ['primary', 'accent', 'core'], glow: 0.82 });
  }

  const nGlints = Math.max(1, Math.round(glints));
  const totalGlints = Math.max(1, n * nGlints);
  for (let i = 0; i < coins.length; i++) {
    const c = coins[i]!;
    const depth = size * weight * c.chunk * c.persp;
    const faceAngle = (u: number) => c.flipStart + c.flipDir * TAU * c.flipTurns * headT(u);
    fx.shape(windblownCoin, {
      name: 'coins', dur: D,
      pos: u => place(c, headT(u)),
      size: u => depth * grow(u) * release(u),
      rot: u => c.tilt + c.rockAmp * Math.sin(TAU * 1.7 * headT(u) + c.rockPhase),
      color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: {
        radius: 0.82, thick: 0.13, reeds: 26, star: 0.34,
        face: u => Math.cos(faceAngle(u)),
        shine: u => {
          const a = faceAngle(u) / TAU;
          return a - Math.floor(a);
        },
      },
    });

    // Twinkles shaken loose along the descent.
    for (let j = 0; j < nGlints; j++) {
      const slot = i * nGlints + j;
      const tg = 0.07 + 0.82 * clamp01((slot + 0.5 + fx.rand.range(-0.28, 0.28)) / totalGlints);
      const tC = clamp01(tg);
      const [gx, gy] = place(c, tC);
      const gs = depth * fx.rand.range(0.36, 0.56);
      const gdur = Math.max(0.14, D * 0.11);
      fx.shape(burst, {
        name: 'glints', pos: [gx, gy], at: Math.max(0, tC * A * D - gdur * 0.5), dur: gdur,
        rot: fx.rand.range(-0.5, 0.5), size: u => gs * Math.sin(Math.PI * u),
        color: j % 2 ? 'accent' : 'primary', color2: 'core',
        p: { spikes: 4, sharp: 2.4, inner: 0.2, jitter: 0 }, glow: 0.86,
      });
    }
    fx.sound('coin', { at: D * A * (0.3 + 0.45 * fx.rand.next()), volume: 0.15 * c.persp, pitch: 1.32 + fx.rand.range(-0.1, 0.14) });
  }

  // Long gust streamers that sweep across the frame and carry the coins on the wind.
  for (let i = 0; i < 3; i++) {
    const y0 = 1.7 - i * 1.5 + fx.rand.range(-0.2, 0.2);
    const phase = fx.rand.range(0, TAU);
    const lean = fx.rand.range(0.34, 0.62) * (i % 2 ? -1 : 1);
    const at = D * (0.03 + i * 0.07);
    const gdur = D * 0.76;
    const gwidth = width * 0.6 * weight;
    const amp = 0.34 + 0.22 * gust;
    fx.ribbon({
      name: 'gusts', at, dur: gdur, segments: 18,
      path: (s, u) => {
        const x = -2.9 + 5.8 * s + (u - 0.5) * 0.35;
        const y = y0 + Math.sin(s * TAU * 1.6 + phase + u * 1.8) * amp + lean * (s - 0.5);
        return [x, y];
      },
      head: u => ease.outCubic(clamp01(u * 1.3)),
      tail: u => clamp01(ease.outCubic(clamp01(u * 1.3)) - 0.55),
      width: u => gwidth * keys([0, 0], [0.12, 1], [0.82, 1], [1, 0])(u),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.8),
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : 0.38,
      glow: 0.45,
    });
  }

  // Windblown gold dust drifting through the volume in depth.
  const g = Math.max(1, Math.round(glitter * (calm ? 0.55 : 1) * fx.intensity));
  fx.field({
    name: 'glitter', sprite: 'mote', count: g, emit: D * 0.42,
    life: [0.55, 1.05],
    from3d: { shape: 'box', w: 3.6, h: 3.1, d: 1.25, at: [0, 0.35, 0] },
    from: { shape: 'box', w: 3.6, h: 3.1, at: [0, 0.35] },
    dir: -0.14, spread: 0.55, speed: [0.35, 1], gravity: 0.62, gravityZ: -0.1,
    drag: 0.72, dragZ: 0.8, flow: { strength: 0.3, scale: 0.85, scroll: 0.85, z: 0.12 },
    size: [0.032, 0.068], sizeOver: u => 1 - 0.5 * u,
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.8], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.8,
  });

  fx.sound('whoosh', { volume: 0.3, pitch: 1.02 });
  fx.sound('sparkle', { at: D * A * 0.45, volume: 0.14, pitch: 1.2 });
}

export default defineEffect({
  id: 'trail.windblown-coin-trails',
  title: 'Windblown falling coin trails',
  category: 'trail',
  use: 'Play over a windy street, treasure drop or reward moment as gold coins tumble past on a gust, dragging glittering trails.',
  find: {
    en: ['windblown falling coin trails', 'coins falling on the wind', 'gust blowing falling coins with light trails',
      'tumbling gold coins trailing sparkle', 'coins swept sideways while falling'],
    zh: ['风吹落的金币拖尾', '随风飘落的金币光轨', '被风吹散的下落硬币', '金币坠落拖出闪亮轨迹'],
  },
  events: ['item.drop', 'pickup.coin'],
  timing: 'once', duration: 2.2, extent: 3.65, extentMax: 5.05,
  kind: 'trail', objects: ['coins'], elemental: true,
  params: {
    count: { default: 4, min: 2, max: 7, about: 'Number of coins tumbling through the gust.' },
    size: { default: 0.52, min: 0.34, max: 0.72, about: 'Half-height of each coin in units.' },
    spread: { default: 1.2, min: 0.6, max: 1.65, about: 'Half-width of the lanes the coins fall through in units.' },
    fall: { default: 4.5, min: 3.2, max: 5.8, about: 'Height of the drop from start to finish in units.' },
    drift: { default: 1.9, min: 0.4, max: 2.6, about: 'Sideways distance the wind pushes the coins across the frame.' },
    gust: { default: 0.48, min: 0.12, max: 0.7, about: 'Swing of each gust-blown wobble in units.' },
    trail: { default: 0.48, min: 0.2, max: 0.82, about: 'Share of the fall path kept in each light trail.' },
    width: { default: 0.26, min: 0.14, max: 0.4, about: 'Width of the bright light trail in units.' },
    spin: { default: 2.6, min: 1.2, max: 4.2, about: 'End-over-end flips each coin makes during the fall.' },
    glitter: { default: 46, min: 18, max: 80, about: 'Windblown gold motes glittering through the air.' },
    glints: { default: 3, min: 1, max: 5, about: 'Sparkle glints left along each coin path.' },
  },
  variants: {
    goldRush: {
      about: 'Seven fat coins tumbling fast across a bright gust with long broad trails and dense glitter.',
      params: { count: 7, size: 0.66, drift: 2.3, trail: 0.72, width: 0.34, spin: 3.6, glitter: 76, glints: 4 },
      speed: 1.15,
    },
    silverBreeze: {
      about: 'A slow pale pair of silver coins floats down on a gentle drift with thin long trails.',
      colors: ['#eef4ff', '#8fa8c8', '#ffffff'],
      params: { count: 2, size: 0.42, drift: 0.7, gust: 0.5, trail: 0.8, width: 0.15, spin: 1.6, glitter: 26, glints: 2 },
      speed: 0.8,
    },
    copperGale: {
      about: 'Four copper coins are flung hard sideways by a wild gale, leaving wide flickering trails and dense motes.',
      colors: ['#ff9a5a', '#a84a22', '#ffe0a8'],
      params: { drift: 2.5, gust: 0.68, width: 0.36, trail: 0.38, spin: 4, glitter: 80, glints: 5 },
      speed: 1.25,
    },
  },
  build: fx => coinShower(fx, false),
  reduced: fx => coinShower(fx, true),
});
