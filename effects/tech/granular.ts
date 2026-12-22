import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { sandBody, sandGlass, sandStream } from '../../shapes/tech-granular.ts';

const UP = Math.PI / 2;
/** One run of the glass: it drains, turns over and starts again. 6 s is a whole number of frames at 12 and 15 fps. */
const PERIOD = 6;
// Seconds the ending takes after stop().
const RELEASE = 0.5;
// Shares of the period: the upper chamber is empty at DRAIN, the glass squashes flat by TURN_AT (the sand swaps places
// there, out of sight) and opens again by 1.
const DRAIN = 0.9;
const FLIP_FROM = 0.915;
const TURN_AT = 0.955;
// Windows over which the splash at the top of the pile is emitted: each at the pile's height of its moment.
const WINDOWS = 5;
const WINDOW_LEN = 1.05;

/** Half-width of the glass at height y, as the shapes compute it (all in quad half-size units). */
function glassW(y: number, n: number, W: number, f: number): number {
  const t = Math.abs(y);
  const s = Math.min(1, t / 0.74);
  const w = n + (W - n) * (1 - (1 - s) ** (1 + f));
  const c = Math.min(1, Math.max(0, (t - 0.74) / 0.19));
  return w * Math.sqrt(Math.max(1 - c * c, 0));
}

export default defineEffect({
  id: 'tech.granular',
  title: 'Sand through a glass neck',
  category: 'tech',
  kind: 'grains',
  objects: ['glass'],
  use: 'A timer or a countdown that should look like sand: a glass bulb with pale grains falling through its narrow neck. Play it where the timer sits and stop it when time is up.',
  find: {
    en: ['sand timer', 'hourglass', 'sand', 'grains', 'granular', 'falling sand', 'countdown', 'time running out', 'glass bulb', 'sand glass'],
    zh: ['沙漏', '流沙', '沙子', '倒计时', '颗粒', '玻璃瓶', '计时器'],
  },
  events: ['ambient.dust', 'charge.gather'],
  source: 'granular/glass-neck-stream',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.7,
  extentMax: 2.5,
  params: {
    neckWidth: { default: 1, min: 0.5, max: 2.2, about: 'Width of the glass neck and of the stream of grains through it.' },
    grainSize: { default: 1, min: 0.5, max: 2.2, about: 'Size of one grain: the falling grains, the speckle in the sand and the hops at the pile.' },
    flowRate: { default: 1, min: 0.4, max: 2.5, about: 'How fast the grains fall and how many hop off the pile.' },
    height: { default: 1, min: 0.6, max: 1.5, about: 'Height of the whole glass, as a share of the usual height.' },
    belly: { default: 0.62, min: 0.45, max: 0.8, about: 'Width of the two bulbs, as a share of half the glass height.' },
    flare: { default: 1, min: 0.4, max: 2.2, about: 'How quickly each bulb opens out from the neck: low a gentle cone, high a round bulb.' },
    fill: { default: 0.85, min: 0.4, max: 1, about: 'How much sand the glass holds.' },
    wall: { default: 1, min: 0.5, max: 2.5, about: 'Thickness of the glass wall, as a share of the usual line.' },
    sheen: { default: 1, min: 0, max: 1.6, about: 'Width of the two bright streaks on the glass; 0 for none.' },
    glints: { default: 2, min: 0, max: 6, about: 'Twinkles per second along the bright streaks; 0 for none.' },
    splash: { default: 1, min: 0, max: 2, about: 'How many grains hop off the top of the pile; 0 for none.' },
  },
  variants: {
    golden: {
      about: 'A classic hourglass of warm gold sand in a fat glass, falling steadily.',
      colors: ['#ffcf5c', '#b8741f', '#ffe9a8', '#fff6dc'], params: { belly: 0.74, flare: 1.8, fill: 1, sheen: 1.3 },
    },
    moon: {
      about: 'Fine moon dust: pale blue powder in a slim glass, fast and glittering.',
      colors: ['#bfe3ff', '#3d63c9', '#8fd0ff', '#ffffff'], params: { grainSize: 0.55, flowRate: 2, neckWidth: 0.6, belly: 0.5, glints: 5, splash: 1.6 },
    },
    mini: {
      about: 'A small pocket timer with a thin glass and few glints, for a corner of the screen.',
      params: { height: 0.6, flowRate: 1.3, glints: 1, wall: 0.7, splash: 0.5 }, scale: 0.9,
    },
    coarse: {
      about: 'Coarse gravel pouring through a wide neck in thick glass, slow and heavy.',
      colors: ['#c9a27a', '#6b4a30', '#e8d0b0'], params: { neckWidth: 2, grainSize: 2, flowRate: 0.6, wall: 2, splash: 1.8, sheen: 0.5, glints: 0 },
    },
    trickle: {
      about: 'A last thin trickle: almost empty glass, a hair-thin thread of grains and no sparkle.',
      params: { neckWidth: 0.5, grainSize: 0.6, flowRate: 0.5, fill: 0.4, glints: 0, splash: 0.4 },
    },
    sandShower: {
      about: 'Fine honey-coloured sand falls in a narrow shower of loose grains.',
      colors: ['#ce753a', '#ae5822', '#ef9b40', '#ffcc6a'], intensity: 1.8,
      params: { neckWidth: 2.2, grainSize: 1.8, flowRate: 1.35, height: 1.38, fill: 0.45, glints: 0, splash: 1.65 },
      parts: { glass: { off: true }, sand: { off: true }, light: { off: true } },
    },
    poolingSand: {
      about: 'A steady stream of warm sand pools in a widening mound as loose grains bounce off its crest.',
      colors: ['#e5ad56', '#e6aa56', '#edb66a', '#ffedbf'], intensity: 2, glow: 1.1,
      params: { neckWidth: 2.2, grainSize: 1.85, flowRate: 1.15, height: 1.05, belly: 0.8, flare: 0.4, fill: 0.9, glints: 0, splash: 0.85 },
      parts: { glass: { off: true }, light: { off: true } },
    },
    lastGravel: {
      about: 'A stream of rust-coloured gravel dwindles to a few last stones and stops.',
      colors: ['#a4422c', '#b23a26', '#d29a75', '#ff9a70'], intensity: 2, glow: 1.35,
      params: { neckWidth: 2.2, grainSize: 2.2, flowRate: 1.1, height: 1.4, fill: 0.4, glints: 0, splash: 1.65 },
      parts: { glass: { off: true }, sand: { off: true }, light: { off: true } },
    },
    lastGrainGlow: {
      about: 'An almost empty glass whose last slow grains glow bright white-gold as they fall.',
      colors: ['#ffd980', '#c47a22', '#fff1bd', '#fff7d6'], glow: 2, intensity: 1.8, particleSize: 1.2,
      params: { neckWidth: 0.5, grainSize: 1.9, flowRate: 0.4, fill: 0.4, glints: 0, splash: 0.15, sheen: 0.8 },
      parts: {
        glass: { colors: ['#ffe9b0', '#a86a28', '#fff4cc', '#fffbe6'], brightness: 0.8 },
        stream: { colors: ['#fff6cc', '#ffb84a', '#fffbe6', '#ffffff'], glow: 1.7 },
        splash: { colors: ['#ffe9a0', '#ffb84a', '#fff6cc', '#ffffff'], glow: 2, density: 0.4 },
        sand: { glow: 1.4, brightness: 0.85 },
      },
    },
    risingGrains: {
      about: 'A bright hourglass that turns over on its loop while loose grains rise back up through its neck.',
      colors: ['#ffd27a', '#ff9d3c', '#ffe9b8', '#ffffff'], glow: 1.2, intensity: 1.6, gravity: -3.5, particleSize: 1.5,
      params: { neckWidth: 1.8, grainSize: 1.2, flowRate: 2.5, splash: 2, glints: 0 },
    },
  },
  build(fx) {
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const pix = fx.look.theme.pixel > 0;
    const k = fx.intensity;
    const S = 1.6 * fx.p.height;
    const neck = 0.062 * fx.p.neckWidth * (flat ? Math.sqrt(chunk) : 1);
    const belly = fx.p.belly;
    const flare = fx.p.flare;
    const wall = Math.max(0.04 * fx.p.wall * (flat ? Math.sqrt(chunk) : 1), pix ? 0.12 / S : 0);
    const total = fx.p.fill;
    const grain = 0.026 * fx.p.grainSize * (flat ? Math.sqrt(chunk) : 1);

    // How much of the sand is in the upper chamber over the period, and how much is in the pile below. After the glass
    // has been squashed flat (TURN_AT) the sand stands in the upper chamber again, so the loop joins exactly.
    const up = (u: number): number => (u >= TURN_AT ? total : u >= DRAIN ? 0 : total * (1 - u / DRAIN));
    const down = (u: number): number => (u >= TURN_AT ? 0 : total - up(u));
    // Turning over: the glass squashes flat and opens again, upside down and the same.
    const squash = (u: number): number => {
      if (u < FLIP_FROM) return 1;
      if (u < TURN_AT) return 1 - ease.in((u - FLIP_FROM) / (TURN_AT - FLIP_FROM));
      return ease.out((u - TURN_AT) / (1 - TURN_AT));
    };
    const apex = (u: number): number => -0.92 + down(u) * 0.55;
    const flow = (u: number): number => (u >= DRAIN ? 0 : Math.min(1, u * 20) * Math.min(1, up(u) * 12));
    // The grains fall at a speed of their own, over cells as tall as two and a half grains: a whole number of cells per
    // period, so the loop joins.
    const cells = 1 / (2.4 * grain);
    const cycles = 2 * Math.round((1.5 * fx.p.flowRate * PERIOD * cells) / 2);

    const size: readonly [number, (u: number) => number] = [S, (u) => S * squash(u)];
    const close = { size: (e: number) => 1 - ease.in(e) };
    const common = { neck, belly, flare, wall };

    fx.shape(sandBody, {
      name: 'sand', size, color: 'gold', color2: 'core', color3: 'secondary', glow: 0.6, close,
      p: { ...common, up, down, grain: 0.03 * fx.p.grainSize * (flat ? Math.sqrt(chunk) : 1) },
    });
    fx.shape(sandStream, {
      name: 'stream', size, color: 'core', color2: 'secondary', glow: 1, close,
      p: { neck, apex, flow, grain, cycles },
    });
    fx.shape(sandGlass, {
      name: 'glass', size, color: 'accent', color2: 'core', color3: 'primary', glow: 0.6, close,
      p: { ...common, sheen: fx.p.sheen, tint: 1 },
    });

    // Grains hopping off the top of the pile: a burst in each of a few windows, at the height the pile has then.
    for (let i = 0; i < WINDOWS; i += 1) {
      const at = 0.35 + i * WINDOW_LEN;
      const mid = (at + WINDOW_LEN / 2) / PERIOD;
      fx.sprites({
        name: 'splash', sprite: 'mote', at, count: 9 * fx.p.splash * fx.p.flowRate * k, emit: WINDOW_LEN, life: [0.2, 0.32],
        from: { shape: 'box', w: 0.16 * S, h: 0.02 * S, at: [0, apex(mid) * S + 0.04] }, dir: UP, spread: 1.3, speed: [0.9, 1.9], gravity: 7, drag: 0.2,
        size: [0.04, 0.07].map((v) => v * fx.p.grainSize) as [number, number], sizeOver: fall(0.15), color: ['gold', 'core', 'gold'], glow: 0.8,
        close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    // Twinkles along the two bright streaks of the glass (they sit point-symmetrically).
    const sx = (y: number): number => -(glassW(y, neck, belly, flare) - 0.15 - wall) * S;
    const a: [number, number] = [sx(0.24), 0.24 * S];
    const b: [number, number] = [sx(0.6), 0.6 * S];
    const streak = (to: 1 | -1): { shape: 'line'; from: [number, number]; to: [number, number] } => ({
      shape: 'line', from: [a[0] * to, a[1] * to], to: [b[0] * to, b[1] * to],
    });
    for (const to of [1, -1] as const) {
      fx.sprites({
        name: 'glints', sprite: 'flare', rate: fx.p.glints * 0.5 * k, life: [0.3, 0.5], from: streak(to), dir: UP, spread: 0.4, speed: [0, 0.15],
        size: [0.07, 0.13], sizeOver: keys([0, 0], [0.4, 1], [1, 0]), alphaOver: undefined, color: ['accent', 'core'], glow: 1,
        close: { size: keys([0, 1], [0.5, 0]) },
      });
    }

    fx.light({ name: 'light', pos: [0, 0], color: 'gold', intensity: (u) => 0.2 + 0.3 * flow(u), radius: 2.4 * S + 1 });

    fx.sound('rain', { loop: true, volume: 0.22 });
    fx.sound('sparkle', { volume: 0.3 });
    fx.sound('sweep', { when: 'stop', volume: 0.35 });
  },
});
