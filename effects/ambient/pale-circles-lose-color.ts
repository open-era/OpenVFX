import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paleCircle } from '../../shapes/pale-circles-lose-color.ts';

type Param = 'circles' | 'size' | 'spread' | 'pigment' | 'drainTime' | 'wobble' | 'motes' | 'rise';

const DURATION = 3.4;
const QUAD_RADIUS = 0.82;

interface Spot {
  x: number;
  y: number;
  r: number;
  phase: number;
  turn: number;
  bands: number;
}

/** Loose cluster of pale circles on the ground: one larger circle in the middle, the rest around it. */
function spotsOf(fx: Fx<Param>): Spot[] {
  const { circles, size, spread } = fx.p;
  const n = Math.max(1, Math.min(7, Math.round(circles)));
  const S = size * Math.sqrt(fx.intensity);
  const centreR = 0.6 * S * fx.rand.range(0.92, 1.06);
  const out: Spot[] = [{
    x: fx.rand.range(-0.06, 0.06) * spread,
    y: fx.rand.range(-0.06, 0.06) * spread,
    r: centreR,
    phase: 0,
    turn: fx.rand.range(-0.35, 0.35),
    bands: 3 + fx.rand.int(2),
  }];
  const outer = n - 1;
  const base = fx.rand.angle();
  for (let i = 0; i < outer; i += 1) {
    const a = base + (i * Math.PI * 2) / outer + fx.rand.range(-0.24, 0.24);
    const rr = Math.min(centreR * 0.9, S * (0.30 + 0.11 * fx.rand.next()));
    const dist = Math.max(spread * fx.rand.range(0.94, 1.12), centreR + rr + 0.10 * S);
    out.push({
      x: Math.cos(a) * dist,
      y: Math.sin(a) * dist,
      r: rr,
      phase: 0.45 + 0.55 * fx.rand.next(),
      turn: fx.rand.range(-0.5, 0.5),
      bands: 3 + fx.rand.int(2),
    });
  }
  return out;
}

function paint(fx: Fx<Param>, calm: boolean) {
  const { pigment, drainTime, wobble, motes, rise } = fx.p;
  const D = fx.duration;
  const spots = spotsOf(fx);
  const initial = clamp01(0.5 * (1 - pigment));
  const paleMix = 0.14 + 0.28 * (1 - pigment);
  spots.forEach((spot, index) => {
    const quad = spot.r / QUAD_RADIUS;
    const drainStart = 0.10 + 0.16 * spot.phase;
    const drainSpan = drainTime * 0.8;
    const drainEnd = drainStart + drainSpan;
    const fadeStart = Math.max(0.78, drainEnd + 0.03);
    const fadeSpan = Math.max(0.06, 0.99 - fadeStart);
    const drainAt = (u: number, base: number) => base + (1 - base) * ease.smooth(clamp01((u - drainStart) / (drainEnd - drainStart)));
    const fadeAt = (u: number) => ease.smooth(clamp01((u - fadeStart) / fadeSpan));
    const sizeAt = (u: number) => quad * ease.outCubic(clamp01(u / 0.1)) * (1 - 0.42 * fadeAt(u));
    const alphaAt = (u: number) => clamp01(u / 0.035) * (1 - fadeAt(u));
    const dir = index % 2 === 0 ? 1 : -1;
    const rot = (u: number) => spot.turn + (calm ? 0 : 0.06 * u * dir);
    const common = { space: 'ground' as const, pos: [spot.x, spot.y] as [number, number], dur: D, size: sizeAt, rot };
    // The pale circle stays when the pigment leaves; it bleaches and finally collapses.
    fx.shape(paleCircle, {
      ...common,
      name: 'pale',
      color: 'core', color2: 'secondary', color3: 'primary', glow: 0.1,
      alpha: alphaAt,
      p: { mode: 0, drain: (u: number) => drainAt(u, 0), bands: spot.bands, wobble, pale: paleMix },
    });
    // The pigment starts pale and recedes toward the middle, bleaching to the pale core as it goes.
    fx.shape(paleCircle, {
      ...common,
      name: 'pigment',
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.16,
      p: { mode: 1, drain: (u: number) => drainAt(u, initial), bands: spot.bands, wobble, pale: paleMix },
    });
  });

  // Pale flecks lift off the cluster as the color drains, drifting up into the air above the circles.
  const flecks = Math.round(motes * fx.intensity);
  if (flecks > 0) {
    const lifeMax = 1.05;
    const start = 0.12;
    const emit = Math.min((0.18 + drainTime * 0.8) * D, D - start - lifeMax - 0.06);
    fx.field({
      name: 'motes',
      sprite: 'mote',
      count: flecks,
      at: start,
      emit: Math.max(0.15, emit),
      life: [0.55, lifeMax],
      from3d: { shape: 'box', at: [0, 0.06, 0], w: 2.0 * fx.p.spread, h: 0.1, d: 2.0 * fx.p.spread },
      dir: Math.PI / 2,
      spread: 0.34,
      speed: [0.12, 0.42 + 0.1 * rise],
      drag: 1.05,
      gravity: -(0.16 + 0.3 * rise),
      flow: { strength: calm ? 0.04 : 0.14, scale: 1, scroll: calm ? 0.15 : 0.5, z: 0.08 },
      size: [0.034, 0.08],
      sizeOver: (u: number) => 0.65 + 0.35 * Math.sin(Math.PI * u),
      alphaOver: (u: number) => clamp01(u / 0.1) * clamp01((1 - u) / 0.55),
      color: ['primary', 'core', 'secondary'],
      glow: 0.55,
    });
  }

  fx.sound('sweep', { at: 0, pitch: 0.68, volume: 0.42 });
  fx.sound('shimmer', { at: D * 0.32, pitch: 0.86, volume: 0.24 });
}

export default defineEffect({
  id: 'ambient.pale-circles-lose-color',
  title: 'Pale circles lose color',
  category: 'ambient',
  kind: 'glow',
  objects: [],
  use: 'Play on the ground where a cluster of pale circles drains of color, bleaching and collapsing as their pigment drains away.',
  find: {
    en: ['pale circles lose color', 'pale circles drain of color', 'pastel circles fading to grey', 'color draining from circles', 'washed out pale circles', 'circles bleaching pale'],
    zh: ['浅色圆圈褪色', '圆圈失去颜色', '淡色圆斑褪色', '颜色从圆圈流走', '浅色圆形褪成灰白'],
  },
  events: ['player.death', 'game.over'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.8,
  elemental: true,
  params: {
    circles: { default: 5, min: 1, max: 7, about: 'Number of pale circles on the ground; 1 for a single circle.' },
    size: { default: 1, min: 0.6, max: 1.45, about: 'Size of the pale circles, against the usual.' },
    spread: { default: 1, min: 0.5, max: 1.7, about: 'How far the outer circles sit from the middle, in units.' },
    pigment: { default: 0.8, min: 0.4, max: 1, about: 'How rich and wide the pigment starts before it drains; lower starts paler and smaller.' },
    drainTime: { default: 0.55, min: 0.32, max: 0.72, about: 'Share of the play each circle takes to lose its color.' },
    wobble: { default: 0.55, min: 0, max: 1, about: 'How irregular the outlines and the receding color edge are; 0 for clean round edges.' },
    motes: { default: 34, min: 0, max: 70, about: 'Number of pale flecks drifting up as color leaves; 0 for none.' },
    rise: { default: 0.7, min: 0.3, max: 1.4, about: 'How high the flecks drift before fading.' },
  },
  variants: {
    pastel: {
      about: 'Soft pink, mint and butter circles that drain slowly into white flecks.',
      colors: ['#ffb1d6', '#9fe9d0', '#ffe89a', '#fffaf4'],
      params: { pigment: 0.65, wobble: 0.85, drainTime: 0.55, motes: 34 },
      speed: 0.92,
    },
    swift: {
      about: 'Seven small crisp circles whose color leaves in a quick flush with plenty of flecks.',
      params: { circles: 7, spread: 1.35, size: 0.85, drainTime: 0.32, wobble: 0.25, motes: 44, rise: 0.95 },
      speed: 1.3,
    },
    sparse: {
      about: 'Three large deep-colored circles that drain slowly, almost alone, and lift pale flecks high.',
      params: { circles: 3, spread: 1.15, size: 1.15, pigment: 0.95, drainTime: 0.68, motes: 8, rise: 1.25 },
      speed: 0.82,
    },
    rewind: {
      about: 'Plays in reverse: pale circles fill back with color before fading out.',
      reverse: true,
      speed: 0.9,
      params: { drainTime: 0.45, wobble: 0.45 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
