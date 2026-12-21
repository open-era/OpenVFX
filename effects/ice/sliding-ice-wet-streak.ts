import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { meltIceChunk, meltPuddles } from '../../shapes/sliding-melt-ice.ts';

type Params = 'distance' | 'iceSize' | 'width' | 'slideTime' | 'bend' | 'dryTime' | 'droplets' | 'spray';

const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function slide(fx: Fx<Params>, calm: boolean): void {
  const { distance, iceSize, width, slideTime, bend, dryTime, droplets, spray } = fx.p as Record<Params, number>;
  const D = fx.duration;
  const run = calm ? distance * 0.56 : distance;
  const start = calm ? distance * 0.15 : 0;
  const bow = bend * (calm ? 0.6 : 1);
  const pathX = (s: number): number => start + s * run;
  const pathY = (s: number): number => bow * Math.sin(Math.PI * s);
  const point = (s: number): Vec2 => [pathX(s), pathY(s)];
  // Fast out, slow settle: a slab decelerating as it skids to rest.
  const progressAt = (t: number): number => ease.out(clamp01(t / slideTime));
  const arrival = (s: number): number => slideTime * (1 - Math.sqrt(Math.max(0, 1 - clamp01(s))));
  // The wet streak holds while the ice slides and melts, then dries back from the tail to the head.
  const dryEnd = D - 0.05;
  const dryStart = Math.max(slideTime * 0.35, dryEnd - dryTime);
  const drySpan = Math.max(0.05, dryEnd - dryStart);
  const tailAt = (t: number): number => clamp01((t - dryStart) / drySpan);
  const progress = (u: number): number => progressAt(u * D);
  const tail = (u: number): number => tailAt(u * D);
  const narrow = (u: number): number => 1 - 0.35 * tail(u);
  const phase = fx.rand.next() * TAU;
  const meltStart = slideTime + 0.03;
  const melt = (u: number): number => smooth((u * D - meltStart) / 0.52);

  // Damp outer rim, then the wet body laid over it.
  fx.ribbon({
    name: 'wetStreak', space: 'ground', dur: D, segments: 48,
    path: (s) => point(s), head: progress, tail,
    width: (u) => width * 1.16 * narrow(u),
    taper: (s) => 0.9 + 0.1 * Math.sin(TAU * 1.7 * s + phase * 0.7),
    color: 'accent', glow: 0.04,
  });
  fx.ribbon({
    name: 'wetStreak', space: 'ground', dur: D, segments: 48,
    path: (s) => point(s), head: progress, tail,
    width: (u) => width * narrow(u),
    taper: (s) => 0.9 + 0.1 * Math.sin(TAU * 2.1 * s + phase),
    color: ['primary', 'secondary', 'secondary'], glow: 0.06,
  });

  fx.ribbon({
    name: 'sheen', space: 'ground', dur: D, segments: 36,
    path: (s): Vec2 => [pathX(s), pathY(s) + width * 0.16 + width * 0.04 * Math.sin(TAU * 1.8 * s + phase)],
    head: progress, tail,
    width: (u) => width * 0.16 * narrow(u),
    taper: (s) => 0.72 + 0.28 * Math.sin(TAU * 1.5 * s + phase + 0.5),
    color: ['core', 'accent', 'core'], glow: 0.28,
  });
  fx.ribbon({
    name: 'sheen', space: 'ground', dur: D, segments: 36,
    path: (s): Vec2 => [pathX(s), pathY(s) - width * 0.22 + width * 0.05 * Math.sin(TAU * 2.4 * s + phase + 1.7)],
    head: progress, tail,
    width: (u) => width * 0.08 * narrow(u),
    taper: (s) => 0.15 + 0.85 * Math.pow(Math.abs(Math.sin(TAU * 3.1 * s + phase + 2.1)), 0.7),
    color: ['core', 'accent', 'core'], glow: 0.34,
  });

  const beadCount = Math.max(1, Math.round(droplets * fx.intensity));
  const puddleDur = dryEnd;
  fx.shape(meltPuddles, {
    name: 'beads', space: 'ground', dur: puddleDur,
    pos: [start + run * 0.5, bow * 0.5],
    size: [run * 0.5 + width * 0.6 + 0.15, bow * 0.5 + width * 0.65 + 0.15],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: {
      count: beadCount, run, bow, width,
      head: (u) => progressAt(u * puddleDur), tail: (u) => tailAt(u * puddleDur),
    },
  });

  fx.shape(meltIceChunk, {
    name: 'ice', dur: D,
    pos: (u): Vec2 => {
      const s = progress(u);
      return [pathX(s), pathY(s) + iceSize * 0.76 * (1 - 0.42 * melt(u))];
    },
    rot: (u): number => -0.05 + 0.13 * Math.sin(progress(u) * TAU * 0.9) * (1 - progress(u)) + 0.15 * melt(u),
    size: (u): number => iceSize * (0.9 + 0.1 * smooth((u * D) / 0.1)) * (1 - melt(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
    p: { melt: (u) => 0.35 + 0.65 * melt(u), gleam: (u) => 0.88 - 0.35 * melt(u), facet: 0.5 },
  });

  const stations = calm ? 4 : 6;
  for (let i = 0; i < stations; i++) {
    const s = (i + 0.5) / stations;
    const at = arrival(s);
    const [x, y] = point(s);
    fx.sprites({
      name: 'spray', at, sprite: 'mote',
      count: spray * fx.intensity,
      emit: 0.06,
      life: [0.28, 0.55],
      from: { shape: 'disc', r: width * 0.34, at: [x, y + iceSize * 0.55] },
      dir: Math.PI * 0.5, spread: 1.25,
      speed: [1.8 * (calm ? 0.55 : 1), 3.8 * (calm ? 0.55 : 1)],
      gravity: 6.6, drag: 1,
      size: [0.075, 0.14],
      aspect: [1, 1.5],
      rot: [0, TAU],
      spin: [-3, 3],
      sizeOver: keys([0, 0.6], [0.15, 1], [0.7, 0.75], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.34,
    });
  }

  fx.sound('sweep', { volume: 0.46, pitch: 1.05 });
  fx.sound('drip', { at: Math.max(0.1, slideTime + 0.12), volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'ice.sliding-ice-wet-streak',
  title: 'Sliding ice wet streak',
  category: 'ice',
  use: 'Place at the start of a skidding ice slab or frozen hazard that slides along +x and leaves a continuous meltwater streak on the ground.',
  find: {
    en: ['sliding ice wet streak', 'ice slab skid', 'meltwater trail behind ice', 'sliding ice meltwater', 'ice slide wet track', 'melting ice block leaves wet streak'],
    zh: ['滑冰留下水痕', '冰块滑行湿痕', '融冰水迹', '冰块滑过留下水渍', '冰面滑行水痕'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 2.4,
  extent: 3.15,
  extentMax: 4.6,
  center: [2.1, 0.35],
  elemental: true,
  kind: 'trail',
  objects: ['ice'],
  params: {
    distance: { default: 3.4, min: 2, max: 4.6, about: 'How far the ice slab slides along +x.' },
    iceSize: { default: 0.9, min: 0.6, max: 1.12, about: 'Half-size of the sliding ice slab.' },
    width: { default: 0.62, min: 0.36, max: 0.9, about: 'Width of the meltwater streak.' },
    slideTime: { default: 0.82, min: 0.55, max: 1.05, about: 'Seconds for the ice to skid to a stop.' },
    bend: { default: 0.2, min: 0, max: 0.55, about: 'Sideways bow of the slide and its streak; 0 for a straight run.' },
    dryTime: { default: 1.15, min: 0.55, max: 1.35, about: 'Seconds the wet streak takes to dry back from its tail.' },
    droplets: { default: 9, min: 5, max: 18, about: 'Number of glinting meltwater beads along the streak.' },
    spray: { default: 7, min: 3, max: 14, about: 'Meltwater droplets thrown off at each station along the skid.' },
  },
  variants: {
    thinSkim: {
      about: 'A thin quick ice skim leaves a narrow, short-lived wet line.',
      colors: ['#9be9ff', '#2a7fb8', '#f2ffff', '#e8fbff'],
      speed: 1.15,
      params: { width: 0.36, iceSize: 0.6, distance: 4.3, slideTime: 0.58, dryTime: 0.55, droplets: 6, spray: 4, bend: 0.08 },
    },
    deepThaw: {
      about: 'A thick slow slab leaves a broad, lingering meltwater streak.',
      colors: ['#c9f4ff', '#1f5d96', '#7fe3ff', '#ffffff'],
      speed: 0.82,
      params: { iceSize: 1.12, width: 0.9, distance: 3, slideTime: 1.05, dryTime: 1.35, droplets: 18, spray: 12, bend: 0.42 },
    },
    hardSkid: {
      about: 'A small hard ice cube skids far and fast, spraying droplets behind a narrow straight streak.',
      colors: ['#dff6ff', '#5c9bd1', '#9fe8ff', '#ffffff'],
      speed: 1.2,
      params: { iceSize: 0.6, distance: 4.5, slideTime: 0.55, width: 0.44, bend: 0, dryTime: 0.7, droplets: 8, spray: 14 },
    },
    broadPuddle: {
      about: 'A broad curved puddle bows out behind a medium slab and dries quickly at the end.',
      colors: ['#d7f6ff', '#3c7fb5', '#b4efff', '#ffffff'],
      speed: 0.9,
      params: { width: 0.9, distance: 2.6, iceSize: 0.9, bend: 0.55, dryTime: 0.55, droplets: 18, spray: 5, slideTime: 0.7 },
    },
  },
  build(fx) { slide(fx, false); },
  reduced(fx) { slide(fx, true); },
});
