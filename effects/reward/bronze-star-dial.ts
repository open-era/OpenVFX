import { defineEffect, type Fx } from '../../core/index.ts';
import { bronzeFace, bronzeIndex, starCircuit, starSocket } from '../../shapes/bronze-star-dial.ts';

const turn = 2 * Math.PI;
const duration = 2.4;
/** Half-fold angle of the upright bronze dial: the two halves meet at a vertical crease and sweep back in depth. */
const FOLD = 19 * Math.PI / 180;
const FOLD_COS = Math.cos(FOLD);
const FOLD_SIN = Math.sin(FOLD);
const HAND_LIFT = 0.075;
const CIRCUIT_LIFT = 0.026;
const STAR_LIFT = 0.03;
const TRACK = 0.816;

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function dial(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, stars, starSize, sweep, rim, divisions, handWidth, lineWidth } = fx.p as Record<
      'radius' | 'stars' | 'starSize' | 'sweep' | 'rim' | 'divisions' | 'handWidth' | 'lineWidth', number>;
    const n = Math.round(stars);
    const start = Math.PI / 2 + fx.rand.range(-0.23, 0.23);
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * (1 - (1 - Math.min(1, u / 0.15)) ** 3) * (1 - smooth((u - 0.79) / 0.15));
    const progress = (u: number) => Math.min(1, Math.max(0, (u * duration - 0.34) / sweep));
    const angle = (u: number) => start - (calm ? 0 : turn * progress(u));
    const ticks = 2 * Math.round(divisions / 2);
    const bronze = fx.recoloured('dial') ? 'primary' : 'gold';
    const patina = fx.recoloured('dial') ? 0 : 1;
    // The dial is a solid bronze shield folded along its vertical centre line: left and right halves hinge at the
    // crease, each running back in depth (z recedes with |x|), while sharing the original square so 2D tiles exactly.
    for (const side of [-1, 1] as const) {
      fx.shape(bronzeFace, {
        name: 'dial', pos: [0, 0, 0], size,
        facing: [side * FOLD_SIN, 0, FOLD_COS],
        color: bronze, color2: 'secondary', color3: fx.recoloured('dial') ? 'accent' : 'core', glow: 0,
        p: { angle, ticks, rim, patina, cutA: side < 0 ? -1 : 0, cutB: side < 0 ? 0 : 1 },
      });
    }
    // The glowing circuit follows the same fold on the front of the bronze, lifted just clear of its face.
    for (const side of [-1, 1] as const) {
      fx.shape(starCircuit, {
        name: 'circuit', pos: u => [0, 0, CIRCUIT_LIFT * size(u)], size,
        facing: [side * FOLD_SIN, 0, FOLD_COS],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.24,
        p: { angle: start, sweep: u => turn * progress(u), width: lineWidth, cutA: side < 0 ? -1 : 0, cutB: side < 0 ? 0 : 1 },
      });
    }
    fx.shape(bronzeIndex, {
      name: 'hand', pos: u => [0, 0, HAND_LIFT * size(u)], facing: 'upright',
      size: u => 0.8 * size(u), rot: angle, color: fx.recoloured('hand') ? 'accent' : 'gold',
      color2: 'secondary', color3: 'core', glow: 0.06, p: { width: handWidth },
    });
    for (let i = 0; i < n; i++) {
      const bearing = start - turn * i / n;
      const x = TRACK * Math.cos(bearing);
      const y = TRACK * Math.sin(bearing);
      const yaw = FOLD * (x / TRACK);
      const at = 0.34 + sweep * i / n;
      const lit = (u: number) => smooth((u * duration - at + 0.045) / (calm ? 0.18 : 0.085));
      const flare = (u: number) => calm ? 0 : lit(u) * (1 - smooth((u * duration - at - 0.025) / 0.19));
      fx.shape(starSocket, {
        name: 'stars', pos: u => [x * size(u), y * size(u), (STAR_LIFT - Math.abs(x) * FOLD_SIN) * size(u)],
        facing: [Math.sin(yaw), 0, Math.cos(yaw)],
        size: u => size(u) * starSize * (0.74 + 0.26 * lit(u) + 0.36 * flare(u)),
        color: fx.recoloured('stars') ? 'accent' : 'gold', color2: 'secondary', color3: 'core',
        glow: 0.26, p: { lit, flare },
      });
      fx.sound('hit', { at, pitch: 1.06 + 0.86 * i / n, volume: 0.13 });
    }
  };
}

export default defineEffect({
  id: 'reward.bronze-star-dial', title: 'Bronze star dial', category: 'reward',
  use: 'Centre on a completed puzzle or reward badge to light the stars in order as a bronze dial turns.',
  find: {
    en: ['rotating bronze dial lighting stars', 'clockwise star unlock', 'star wheel reward', 'bronze dial with glowing stars', 'celestial puzzle lock'],
    zh: ['旋转青铜表盘依次点亮星星', '星盘解锁', '铜制星轮', '星星奖励', '星盘机关'],
  },
  events: ['achievement', 'level.complete', 'reward.big'], timing: 'once', duration,
  extent: 1.82, extentMax: 2.36, kind: 'sweep', objects: ['dial', 'hand'],
  params: {
    radius: { default: 1.68, min: 1.12, max: 2.06, about: 'Half-size of the clockwork and its star track.' },
    stars: { default: 7, min: 3, max: 10, about: 'Number of stars around the track.' },
    starSize: { default: 0.2, min: 0.14, max: 0.24, about: 'Size of a lit star relative to the dial.' },
    sweep: { default: 1.32, min: 0.85, max: 1.52, about: 'Seconds for the hand to complete one revolution.' },
    rim: { default: 0.17, min: 0.12, max: 0.25, about: 'Width of the machined bronze band.' },
    divisions: { default: 24, min: 12, max: 36, about: 'Number of alternating long and short tick marks, rounded to pairs.' },
    handWidth: { default: 0.105, min: 0.066, max: 0.16, about: 'Half-width of the hand and size of its pivot.' },
    lineWidth: { default: 0.026, min: 0.014, max: 0.057, about: 'Thickness of the track linking the stars.' },
  },
  variants: {
    threeStars: { about: 'A fast three-star score reveal with broad points and a heavy hand.',
      params: { stars: 3, starSize: 0.24, sweep: 0.89, handWidth: 0.15, divisions: 12 } },
    moonClock: { about: 'A fine silver clock lights ten small stars along a blue track.',
      colors: ['#abc9e2', '#233361', '#68e5ff', '#fffce4'], params: { stars: 10, starSize: 0.16, rim: 0.12, sweep: 1.5 } },
    jadeLock: { about: 'A broad jade lock with five lamps joined by a thick golden circuit.',
      colors: ['#49c697', '#123849', '#ffc658', '#fffacf'], params: { stars: 5, rim: 0.25, lineWidth: 0.055, handWidth: 0.078 } },
  },
  build: dial(false), reduced: dial(true),
});
