import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rootMudArch } from '../../shapes/root-mud-clumps.ts';

const duration = 1.8;
const shapeAspect = 0.78;
const rootY = 0.49;

type Param = 'span' | 'girth' | 'clumps' | 'chunk' | 'weight' | 'spread' | 'tumble' | 'crumbs' | 'dust' | 'sway';

const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

/** The root knot shudders, breaks its caked mud into dropping clods, and sheds crumbs and dust. */
function mudFall(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = p.span * (0.55 + 0.45 * k);
  const height = shapeAspect * span;
  const salt = fx.rand.next();

  // The shudder peaks as the first clods break free, then settles.
  const sway = p.sway * (calm ? 0.2 : 1) * Math.sqrt(k);
  const shudder = (u: number) => {
    const t = u * duration;
    return sway * Math.exp(-2.6 * t) * Math.sin(t * 23 + salt * 6.0) * (0.35 + 0.65 * smooth(t / 0.05));
  };
  // Caked mud thins on the roots as the clods drop away.
  const cling = (u: number) => 1 - (calm ? 0.4 : 0.62) * smooth((u * duration - 0.06) / 0.5);
  // The root knot shrinks away over the last part of the play.
  const arch = (u: number) => 1 - smooth((u - 0.8) / 0.18);

  // Clods break loose from the hanging roots, between the knot and the dangling tips.
  const band = {
    shape: 'box' as const, w: 1.9 * height, h: 1.22 * height,
    at: [0, rootY + 0.21 * height] as [number, number],
  };
  const tumble = p.tumble * (calm ? 0.4 : 1);
  const chunk = p.chunk * k;

  fx.sprites({
    name: 'dust', sprite: 'puff', from: band, count: Math.max(2, Math.round(6 * fx.intensity)),
    at: 0.04, emit: 0.5, dir: -Math.PI / 2, spread: 2.4, speed: [0.18, 0.72], drag: 1.9,
    gravity: p.weight * 0.22, life: [0.72, 1.0],
    size: [p.dust * 0.55, p.dust * 1.2], aspect: [1.1, 1.6], rot: [0, 6.283], spin: [-1.2, 1.2],
    color: ['accent', 'accent', 'secondary'], glow: 0,
    sizeOver: keys([0, 0.42], [0.22, 1], [0.62, 0.96], [1, 0]),
    alphaOver: keys([0, 0.2], [0.16, 0.85], [0.6, 0.6], [1, 0]),
  });

  fx.sprites({
    name: 'clods', sprite: 'puff', from: band, count: Math.max(2, Math.round(p.clumps * fx.intensity)),
    at: 0.05, emit: 0.55, dir: -Math.PI / 2, spread: p.spread, speed: [0.04, 0.42],
    gravity: p.weight, life: [0.9, 1.05],
    size: [chunk * 0.82, chunk * 1.4], aspect: [1.02, 1.42], rot: [0, 6.283], spin: [-tumble, tumble],
    color: ['core', 'primary', 'primary'], glow: 0,
    sizeOver: keys([0, 0.62], [0.1, 1], [0.8, 0.96], [1, 0]),
    alphaOver: keys([0, 0.42], [0.08, 1], [0.84, 1], [1, 0]),
  });

  fx.sprites({
    name: 'crust', sprite: 'shard', from: band, count: Math.max(2, Math.round(p.clumps * 1.1 * fx.intensity)),
    at: 0.06, emit: 0.58, dir: -Math.PI / 2, spread: p.spread * 1.35, speed: [0.08, 0.6],
    gravity: p.weight * 1.06, life: [0.78, 0.95],
    size: [chunk * 0.5, chunk * 1.05], aspect: [1.05, 1.65], rot: [0, 6.283], spin: [-tumble * 1.8 - 1, tumble * 1.8 + 1],
    color: ['accent', 'primary', 'primary'], glow: 0,
    sizeOver: keys([0, 0.7], [0.08, 1], [0.82, 0.92], [1, 0]),
    alphaOver: keys([0, 0.5], [0.06, 1], [0.84, 1], [1, 0]),
  });

  fx.sprites({
    name: 'crumbs', sprite: fx.look.solid > 0 ? 'mote' : 'disc', from: band,
    count: Math.max(2, Math.round(p.crumbs * fx.intensity)), at: 0.07, emit: 0.6,
    dir: -Math.PI / 2, spread: p.spread * 1.9, speed: [0.05, 0.55],
    gravity: p.weight * 1.04, life: [0.7, 0.9],
    size: [chunk * 0.24, chunk * 0.55], aspect: [1, 1.5], spin: [-6, 6],
    color: ['accent', 'accent', 'primary'], glow: 0,
    sizeOver: keys([0, 0.7], [0.1, 1], [0.8, 0.88], [1, 0]),
    alphaOver: keys([0, 0.5], [0.06, 1], [0.84, 1], [1, 0]),
  });

  // The roots draw last so the clods break out from behind them.
  fx.shape(rootMudArch, {
    name: 'roots', dur: duration, pos: [0, rootY],
    size: [u => span * arch(u), u => height * arch(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { girth: p.girth * (0.7 + 0.3 * k), shake: shudder, phase: salt, cling },
  });

  fx.sound('splash', { at: 0.04, volume: 0.34, pitch: 0.68 });
  fx.sound('drip', { at: 0.52, volume: 0.2, pitch: 0.78 });
  fx.feel({ at: 0.02, shake: calm ? 0.025 : 0.06 });
}

export default defineEffect({
  id: 'earth.root-mud-clumps',
  title: 'Mud clumps falling from roots',
  category: 'earth',
  use: 'Place beneath an overhanging root mass when soaked earth cracks and heavy mud clods drop away.',
  find: {
    en: ['mud clumps falling from roots', 'mud dropping off tree roots', 'wet soil clods falling from roots', 'muddy root mass shedding', 'earth clumps falling'],
    zh: ['树根掉落泥块', '根须落泥', '泥块从树根落下', '泥土从树根脱落'],
  },
  events: ['land.heavy'],
  timing: 'once', duration,
  extent: 1.75, extentMax: 2.1,
  center: [0, -0.11],
  kind: 'debris', objects: ['roots'],
  params: {
    span: { default: 1.42, min: 1.05, max: 1.85, about: 'Half-width of the root knot in effect units.' },
    girth: { default: 1, min: 0.65, max: 1.35, about: 'Thickness of the roots and their caked mud lumps relative to the knot width.' },
    clumps: { default: 6, min: 3, max: 12, about: 'Number of heavy mud clods that break loose.' },
    chunk: { default: 0.16, min: 0.095, max: 0.24, about: 'Half-width of a typical falling mud clod in effect units.' },
    weight: { default: 2.6, min: 1.8, max: 3.2, about: 'Downward acceleration of the falling mud in units per second squared.' },
    spread: { default: 0.7, min: 0.25, max: 1.3, about: 'Fan angle in radians of the broken clods as they leave the roots.' },
    tumble: { default: 3.2, min: 0, max: 7, about: 'Spin rate of the falling clods in radians per second; 0 keeps them upright.' },
    crumbs: { default: 26, min: 10, max: 60, about: 'Number of small mud crumbs and grit that fall with the clods.' },
    dust: { default: 0.15, min: 0.09, max: 0.25, about: 'Half-width of the mud dust puffs that billow where clods break free.' },
    sway: { default: 0.65, min: 0.15, max: 1, about: 'How hard the root knot shudders as the mud lets go.' },
  },
  variants: {
    soaked: {
      about: 'Rain-soaked dark clods drop in a heavy slow shower with a little less dust.',
      colors: ['#b98a5a', '#5e3d28', '#d9b27a', '#f5e6c8'],
      params: { weight: 3, chunk: 0.18, clumps: 8, tumble: 2.4, dust: 0.18, crumbs: 22 },
    },
    clay: {
      about: 'Red terracotta clay sheds dense chunky clods with very little dust.',
      colors: ['#d27a4a', '#7a2f1e', '#ffb37a', '#ffe9c9'],
      params: { chunk: 0.21, clumps: 9, tumble: 4.8, crumbs: 20, dust: 0.1, spread: 0.85 },
      speed: 0.9,
    },
    tumble: {
      about: 'Loose big chunks spin wildly off a wide root knot.',
      params: { chunk: 0.225, tumble: 7, spread: 1.2, clumps: 6, weight: 2.9, span: 1.7 },
    },
    fine: {
      about: 'A gentle crumbly drizzle of small mud bits and fine grit.',
      params: { clumps: 3, chunk: 0.105, crumbs: 58, weight: 1.8, tumble: 2, dust: 0.22, spread: 0.5 },
      speed: 1.1,
    },
    uprooted: {
      about: 'A wide uprooted root plate of thick bark sheds dense dry soil in a heavy, dusty cascade.',
      colors: ['#93744f', '#3b2a1c', '#c2a174', '#e9d9b8'],
      params: { span: 1.82, girth: 1.35, clumps: 11, chunk: 0.19, spread: 1.15, weight: 3, tumble: 2.2, crumbs: 42, dust: 0.22, sway: 0.9 },
    },
  },
  build(fx) { mudFall(fx, false); },
  reduced(fx) { mudFall(fx, true); },
});
