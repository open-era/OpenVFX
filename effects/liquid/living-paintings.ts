import { defineEffect, fall, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bristleTracks, flatBrush } from '../../shapes/liquid-living-paintings.ts';

/** The whole play, in seconds. The stroke is laid, fills solid, is held a moment and is lifted off, all inside it. */
const DURATION = 1.7;
/** Seconds the stroke takes to lift off its canvas at the end, left end first. */
const WIPE = 0.35;
/** Seconds a slow-filling track is still given after the brush has passed before the stroke is called solid, plus a held beat. */
const HOLD = 0.3;
/** How many stretches of the stroke get their own flecks and drips, so each is timed to where the brush is. */
const STRETCHES = 5;
/** Fill speed, in "full lanes per second", at paintLoad 1: the fastest and slowest tracks differ by `spread`. */
const FILL = 3.6;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'liquid.living-paintings',
  title: 'Bristle track fill',
  category: 'liquid',
  kind: 'trace',
  objects: ['brush'],
  use: 'A flat brush sweeps across a bare patch and leaves separate bristle tracks that fill with pigment until the stroke is solid: play it where a banner, sign or card gets painted.',
  find: {
    en: ['brush stroke', 'paint stroke', 'bristle tracks', 'paint fill', 'painting', 'dry brush', 'painted line', 'ink stroke', 'canvas', 'paint swipe', 'brush sweep'],
    zh: ['笔触', '毛笔', '刷子', '油画', '涂抹', '干笔', '颜料填充'],
  },
  events: ['ui.confirm', 'scene.change', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [0, 0.15],
  extentMax: 4.2,
  params: {
    bristles: { default: 6, min: 2, max: 9, about: 'How many separate bristle tracks the stroke is made of. Rounded to a whole number.' },
    strokeSpeed: { default: 1, min: 0.8, max: 2.5, about: 'How fast the brush sweeps across: 0.8 a slow drag, 2.5 a quick flick.' },
    paintLoad: { default: 1, min: 0.85, max: 1.6, about: 'How much paint the brush carries: more fills the tracks faster, brightens each bristle line and lets more paint drip.' },
    length: { default: 1, min: 0.6, max: 1.4, about: 'Length of the stroke, as a share of the usual 3.8 units.' },
    thickness: { default: 1.1, min: 0.8, max: 1.6, about: 'Width of the brush, and so of the stroke, in units.' },
    arch: { default: 0.4, min: -1, max: 1, about: 'How the stroke bows: positive arches up in the middle, negative sags, 0 is dead straight.' },
    spread: { default: 0.5, min: 0.2, max: 0.8, about: 'How differently the tracks fill: low and they fill almost together, high and a few lag well behind.' },
    grain: { default: 1, min: 0.3, max: 1.6, about: 'How ragged the dry bristle lines are before they fill.' },
    flecks: { default: 1, min: 0, max: 2, about: 'How much paint the brush flicks off as it goes; 0 for none.' },
    drips: { default: 8, min: 0, max: 16, about: 'Drops of paint that run down off the full stroke, before the paint load; 0 for none.' },
  },
  variants: {
    broad: {
      about: 'A wide house-painter\'s brush: many bristle tracks, a thick slow stroke and plenty of paint.',
      params: { bristles: 9, thickness: 1.6, strokeSpeed: 0.8, paintLoad: 1.4, drips: 12 },
    },
    dryBrush: {
      about: 'A near-empty brush dragged fast: ragged, uneven tracks that fill slowly, with no drips.',
      colors: ['#d8c9a6', '#8f7a52', '#5b4a30'],
      params: { paintLoad: 0.85, grain: 1.6, spread: 0.8, strokeSpeed: 1.5, drips: 0, bristles: 8 },
    },
    sumi: {
      about: 'A single calligraphy sweep in black ink: a few tracks on a long bowed stroke, no spatter.',
      colors: ['#23232b', '#4a4a58', '#8e8ea4'],
      params: { bristles: 3, arch: 0.9, length: 1.4, thickness: 0.9, flecks: 0, drips: 0 },
    },
    splash: {
      about: 'A hurried, loaded stroke that flicks paint everywhere and drips.',
      colors: ['#ff4f6b', '#ffb02e', '#3ec8ff'],
      params: { strokeSpeed: 2.2, flecks: 2, drips: 16, paintLoad: 1.5, arch: -0.6 },
    },
    mini: {
      about: 'A small quick touch of paint, for a button or a tiny sign.',
      scale: 0.6, params: { length: 0.7, bristles: 4 }, speed: 1.2,
    },
    silverLane: {
      about: 'A silver highlight runs along a straight lane marking and wipes away from the starting end.',
      colors: ['#dce3ea', '#8894a3', '#ffffff'],
      speed: 1.35,
      params: { length: 1.4, thickness: 0.8, arch: 0, bristles: 2, grain: 0.3, strokeSpeed: 1.4, paintLoad: 1.2, spread: 0.2, flecks: 0, drips: 0 },
      parts: { brush: { off: true }, light: { off: true } },
      glow: 0.35,
    },
    refreeze: {
      about: 'Wet brush streaks freeze solid into ice: pale blue-white tracks fill slowly to a glassy, even band, with no drips or spatter.',
      colors: ['#cdeeff', '#62aede', '#ffffff'],
      glow: 0.5,
      params: { bristles: 8, strokeSpeed: 0.8, thickness: 1.25, arch: 0.12, paintLoad: 0.85, spread: 0.2, grain: 1.3, flecks: 0, drips: 0 },
    },
  },
  source: 'living-paintings/bristle-track-fill',
  build(fx) {
    const { bristles, strokeSpeed, paintLoad, arch, spread, grain, flecks, drips } = fx.p;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;

    // ---- the stroke's size and place, in units
    const halfL = 1.9 * fx.p.length;
    const halfH = 0.5 * fx.p.thickness;
    const bowU = 0.3 * arch;
    const quadH = halfH + Math.abs(bowU) + 0.3;
    const band = halfH / quadH;
    const lanes = Math.round(bristles);

    // ---- the timeline, in seconds
    const sweep = 0.5 / strokeSpeed;
    const rate = FILL * paintLoad;
    // The slowest track's fill time bounds when the stroke is solid.
    const slowest = rate * (1 - 0.6 * spread);
    const solidAt = sweep + 0.09 * sweep + 1 / slowest;
    const wipeAt = Math.min(solidAt + HOLD, DURATION - WIPE - 0.15);

    const archAt = (x: number): number => bowU * (1 - (2 * x - 1) * (2 * x - 1));
    const lineY = (x: number): number => archAt(x);

    // ---- a soft pool of the paint's light under the stroke
    if (soft) {
      fx.shape(glow, {
        name: 'glow', space: 'ground', size: [halfL * 1.15, quadH * 1.15], pos: [0, 0, 0.008], color: 'primary', color2: 'accent', glow: 1,
        alpha: keys([0, 0], [sweep / DURATION, 0.32], [wipeAt / DURATION, 0.28], [(wipeAt + WIPE * 0.8) / DURATION, 0]),
        p: { power: 1.5 },
      });
    }

    // ---- the stroke: separate bristle tracks, each filling at its own speed
    fx.shape(bristleTracks, {
      name: 'stroke', space: 'ground', pos: [0, 0, 0.025], size: [halfL / 0.92, quadH], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
      // Nothing is left to draw once the stroke is lifted off, so the layer itself ends there.
      alpha: (u) => (u * DURATION < wipeAt + WIPE ? 1 : 0),
      p: {
        bristles: lanes, band, bow: bowU / quadH, sweep, rate, spread, grain, wipeAt, wipeDur: WIPE, ridge: Math.min(1, 0.55 * paintLoad),
      },
    });

    // ---- the brush riding the head of the stroke, lifted away once the stroke is laid
    const brushH = halfH * 1.9 + 0.1;
    const headAt = (u: number): number => Math.min(1, (u * DURATION) / sweep);
    const lifted = (u: number): number => smooth(sweep + 0.05, sweep + 0.22, u * DURATION);
    fx.shape(flatBrush, {
      name: 'brush', space: 'ground', size: [(u) => brushH * (1 - lifted(u)) * smooth(0, 0.05, u * DURATION), (u) => brushH * (1 - lifted(u)) * smooth(0, 0.05, u * DURATION)],
      pos: (u) => {
        const x = headAt(u);
        return [(2 * x - 1) * halfL - 0.4 * brushH, lineY(x) + 0.25 * lifted(u), 0.08 + 0.55 * lifted(u)];
      },
      rot: (u) => {
        const x = headAt(u);
        return Math.atan((-4 * bowU * (2 * x - 1)) / (2 * halfL));
      },
      alpha: (u) => (u * DURATION < sweep + 0.25 ? 1 : 0),
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.2,
      p: { h: (halfH * 1.08) / brushH, bristles: lanes },
    });

    // ---- paint flicked off and paint running down, stretch by stretch, timed to where the brush is
    const flingSize = pix ? keys([0, 1], [0.8, 0.6], [1, 0]) : fall(0.15);
    for (let k = 0; k < STRETCHES; k++) {
      const x0 = k / STRETCHES;
      const x1 = (k + 1) / STRETCHES;
      const xm = (x0 + x1) / 2;
      fx.sprites({
        name: 'flecks', space: 'ground', sprite: 'mote', at: sweep * x0, emit: sweep / STRETCHES, count: Math.round(4 * flecks * paintLoad * n),
        life: [0.35, 0.65], from: { shape: 'line', from: [(2 * x0 - 1) * halfL, lineY(x0) + halfH * 0.6], to: [(2 * x1 - 1) * halfL, lineY(x1) + halfH * 0.6] },
        dir: 2.1, spread: 1.3, speed: [1.2, 3.6], gravity: 5, drag: 1.6, size: [0.05, 0.11], sizeOver: flingSize,
        depthOffset: p => 0.04 + 4 * p.u * (1 - p.u) * (0.35 + 0.55 * p.r[3]),
        color: ['primary', 'accent', 'secondary', 'core'], glow: 0.6,
      });
      fx.sprites({
        name: 'drips', space: 'ground', sprite: 'mote', at: Math.min(solidAt - 0.1, sweep * x0 + 0.3), emit: 0.25, count: Math.round((drips * paintLoad * n) / STRETCHES),
        life: [0.35, 0.6], from: { shape: 'line', from: [(2 * x0 - 1) * halfL, lineY(xm) - halfH * 0.85], to: [(2 * x1 - 1) * halfL, lineY(xm) - halfH * 0.85] },
        dir: -Math.PI / 2, spread: 0.25, speed: [0, 0.4], gravity: 4, drag: 0.3, size: [0.06, 0.1], aspect: [1, 1.6], sizeOver: pix ? keys([0, 1], [0.8, 0.8], [1, 0]) : fall(0.2),
        depthOffset: 0.04,
        color: ['secondary', 'primary', 'accent'], glow: 0.3,
      });
    }

    fx.light({
      name: 'light', pos: [0, 0.2], color: 'primary', radius: 3,
      intensity: keys([0, 0], [sweep / DURATION, 0.7], [wipeAt / DURATION, 0.6], [(wipeAt + WIPE * 0.8) / DURATION, 0]),
    });
    fx.sound('sweep');
    fx.sound('pop', { at: sweep, volume: 0.5 });
  },
});

