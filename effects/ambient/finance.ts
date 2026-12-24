import { bump, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { coinSpin } from '../../shapes/ambient-coin-spin.ts';

type Params = 'spin' | 'travel' | 'size' | 'rim' | 'reeds' | 'glints' | 'glintSize' | 'sparkles' | 'shine' | 'lampAngle';

const DURATION = 2.4;
// The coin's face fills this share of its quad; the rest is room for the glint's star.
const DISK = 0.62;
// The spin quickens as the coin runs down, as a real one does: the angle grows as the clock to this power.
const POWER = 1.8;
// The coin travels and spins until this share of the play, then settles away.
const RUN = 0.92;
// How long a glint takes to race round the rim, in shares of the play.
const WINDOW = 0.09;

/** Both versions share one builder; `calm` is reduced motion: the coin turns only a turn and a half, slowly. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.size;
  const quad = R / DISK;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const turns = calm ? 1.5 : fx.p.spin;
  const half = 2 * turns;
  const run = (u: number): number => Math.min(1, u / RUN);
  const angle = (u: number): number => TAU * turns * run(u) ** POWER;
  const x = (u: number): number => (-0.5 + ease.outCubic(run(u))) * fx.p.travel;
  const place = (u: number): [number, number] => [x(u), 0];
  const n = Math.max(1, Math.round(fx.p.glints));
  // A glint fires a little after the coin has turned edge on and a face swings toward the lamp: events spread over
  // the half turns of the whole spin, each a moment in the play.
  const when: number[] = [];
  for (let k = 0; k < n; k += 1) {
    const j = Math.min(Math.floor(((k + 0.5) * half) / n), Math.floor(half - 1));
    when.push(RUN * ((j + 0.3) / half) ** (1 / POWER));
  }
  const start = when.map((u) => u - 0.012);
  const progress = (u: number): number => {
    for (const s of start) if (u >= s && u <= s + WINDOW) return (u - s) / WINDOW;
    return -1;
  };
  const sweep = (u: number): number => 0.2 + 0.7 * Math.max(0, progress(u));
  const strength = (u: number): number => {
    const q = progress(u);
    return q < 0 ? 0 : Math.sin(Math.PI * q) ** 0.8;
  };
  // The coin pops in as it is flicked, and settles away at the end by shrinking.
  const grow = (u: number): number => (u < 0.06 ? ease.outBack(u / 0.06) : u > 0.9 ? 1 - ease.in((u - 0.9) / 0.1) : 1);
  const size = (u: number): number => quad * grow(u);
  const alpha = flat ? 1 : fade(0.04, 0.1);
  const coin = {
    radius: DISK, thick: DISK * fx.p.rim, reeds: Math.round(fx.p.reeds), shade: fx.p.shine, lamp: fx.p.lampAngle,
    solid: flat ? 1 : 0,
  };
  const turn = { c: (u: number) => Math.cos(angle(u)), s: (u: number) => Math.sin(angle(u)) };

  // The lamp over the table: a long soft pool of light the coin crosses, on soft themes, and a light everywhere.
  if (soft) {
    fx.shape(glow, {
      name: 'lamp', pos: [0, -R * 0.9], size: [fx.p.travel * 0.5 + R * 3.2, R * 2.2], color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => 0.32 * fade(0.15, 0.2)(u), p: { power: 1.5 },
    });
  }
  fx.light({ name: 'lamp', color: 'accent', intensity: bump(0.4), radius: R * 5 + fx.p.travel * 0.6 });

  fx.shape(coinSpin, {
    name: 'shadow', pos: place, size, color: 'dark', alpha, p: { ...coin, ...turn, mode: 2 },
  });
  fx.shape(coinSpin, {
    name: 'coin', pos: place, size, color: 'primary', color2: 'secondary', color3: 'accent', alpha, glow: 0,
    p: { ...coin, ...turn, mode: 0 },
  });
  fx.shape(coinSpin, {
    name: 'glint', pos: place, size, color: 'core', alpha: flat ? 1 : fall(0.93), glow: 1,
    p: { ...coin, ...turn, mode: 1, glint: sweep, power: strength, gsize: fx.p.glintSize },
  });

  // A pinch of sparks off the rim as each glint passes.
  const s = Math.sqrt(R / 0.6);
  const count = Math.round(fx.p.sparkles * fx.intensity);
  for (const u of when) {
    const a = TAU * 0.55;
    const ac = Math.abs(Math.cos(angle(u)));
    fx.sprites({
      name: 'sparkles', at: (u + WINDOW * 0.4) * DURATION, sprite: 'spark', count,
      from: { shape: 'point', at: [x(u) + R * ac * Math.cos(a), R * Math.sin(a)] }, life: [0.25, 0.5], speed: [1, 2.8], drag: 4,
      size: [0.025 * s, 0.05 * s], aspect: [2, 4], sizeOver: fall(0.3), color: ['core', 'primary', 'accent'], glow: 1,
    });
    fx.sound('sparkle', { at: u * DURATION, volume: 0.3 });
  }
  fx.sound('coin', { volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.finance',
  title: 'Coin rim spin',
  category: 'ambient',
  kind: 'glints',
  objects: ['lamp', 'coin'],
  use: 'A coin is flicked across a table and spins on its edge, a glint racing round its reeded rim each time a face turns to the lamp: a casino, a shop, a bet or a currency screen.',
  find: {
    en: ['coin spin', 'spinning coin', 'coin flip', 'coin toss', 'silver coin', 'money', 'casino', 'currency', 'glint', 'reeded rim'],
    zh: ['旋转硬币', '硬币', '抛硬币', '金钱', '赌场', '银币', '反光'],
  },
  events: ['pickup.coin', 'score.gain'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  // At travel 3.5 the coin runs 1.75 either way, with a radius of 1.1 and its glint star.
  extentMax: 4.4,
  params: {
    spin: { default: 5, min: 3, max: 9, about: 'Turns the coin makes while it runs down; more turns means a faster, busier spin.' },
    travel: { default: 2.2, min: 0, max: 3.5, about: 'How far the flick carries the coin across the table, in units; 0 spins it on the spot.' },
    size: { default: 0.6, min: 0.3, max: 1.1, about: 'Radius of the coin in units; 0.6 is a coin a little wider than a character.' },
    rim: { default: 0.2, min: 0.08, max: 0.5, about: 'Thickness of the coin as a share of its radius: how wide the reeded rim shows when it is edge on.' },
    reeds: { default: 28, min: 10, max: 60, about: 'Number of reeds (ribs) round the rim of the coin.' },
    glints: { default: 3, min: 1, max: 6, about: 'Times a glint races round the rim, once each time a face turns to the lamp. Rounded.' },
    glintSize: { default: 1, min: 0.5, max: 2, about: 'Size of the glint star; 2 is twice as big.' },
    sparkles: { default: 4, min: 0, max: 10, about: 'Sparks thrown off the rim with each glint; 0 for none.' },
    shine: { default: 1, min: 0, max: 1.5, about: 'How strongly the lamp shades the faces and the rim; 0 is flat.' },
    lampAngle: { default: 2.2, min: -3.1, max: 3.1, about: 'Direction the lamp is, in radians (0 on the right, 1.57 above): it sets the shading.' },
  },
  variants: {
    gold: {
      about: 'A heavy gold coin with a wide reeded rim, more glints and a rich shower of sparks, for a treasure or a jackpot.',
      colors: ['#ffd24a', '#b07a10', '#fff1b0'], params: { rim: 0.32, glints: 5, sparkles: 8, glintSize: 1.3 },
    },
    copper: {
      about: 'A dull copper penny with coarse reeds, a thick rim and a single faint glint, for small change.',
      colors: ['#e08a5a', '#8a3d1c', '#ffcfa0'], params: { rim: 0.4, reeds: 14, glints: 1, glintSize: 0.7, sparkles: 1, shine: 0.6 },
    },
    spinner: {
      about: 'A coin that stays where it is and spins fast, for a loading screen or a coin on a button.',
      params: { travel: 0, spin: 8, glints: 4 }, parts: { shadow: { opacity: 0.7 } },
    },
    mini: {
      about: 'A small, quick coin with a pinch of glint, so many can fly at once.',
      params: { size: 0.45, spin: 4, glints: 2, sparkles: 1, travel: 1.6 }, speed: 1.4, volume: 0.6,
    },
    midnight: {
      about: 'A pale blue coin under a cold lamp from below, with no sparks and a long, slow spin, for a night scene.',
      colors: ['#a8c8ff', '#3a4f9a', '#e8f2ff'], params: { sparkles: 0, lampAngle: -1.4, spin: 3, travel: 2.8 }, speed: 0.8,
      parts: { lamp: { off: true } },
    },
    chip: {
      about: 'A steel-grey chip that turns on the spot while a big metallic glint sweeps round its notched rim again and again.',
      colors: ['#c9d3dc', '#56626e', '#ffffff'], params: { travel: 0, spin: 6, rim: 0.3, reeds: 44, glints: 6, glintSize: 1.5, sparkles: 2, shine: 1.3 },
    },
    blank: {
      about: 'A plain silver coin blank turns on the spot while glints race round its smooth rim, for an unstruck token or placeholder coin.',
      colors: ['#c8d0d8', '#b0bbc6', '#c8d0d8'], params: { travel: 0, spin: 7, rim: 0.14, reeds: 60, glints: 5, glintSize: 1.4, sparkles: 0, shine: 1.1 },
      parts: { lamp: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
