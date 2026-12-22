import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { paintDrips } from '../../shapes/ambient-drips.ts';

type Params = 'columns' | 'dripRate' | 'lineWeight' | 'beadSize' | 'fallHeight' | 'spread' | 'brushLoad' | 'splats';

/** One loop in seconds: a whole number of drawings at 12 and 15 a second, and splash lives (under 0.5 s) divide it. */
const PERIOD = 4;
const RELEASE = 0.6;
const ATTACK = 0.3;

/** How the paint closes on stop(): it shrinks shut, solid, and fades, reaching nothing before the end. */
const SHUT = { size: keys([0, 1], [0.85, 0]), alpha: keys([0, 1], [0.6, 1], [1, 0]) };

function paint(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.spread / 2 + 0.4;
  const H = fx.p.fallHeight / 2 + 0.45;
  const n = fx.intensity;
  const chunk = fx.look.chunk;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const columns = Math.round(fx.p.columns);
  const cycles = calm ? 1 : Math.round(fx.p.dripRate);
  // The game's gravity decides how far the beads fall and which way: 0 leaves them hanging at the top.
  const g = fx.look.gravity;
  const reach = Math.min(1, Math.abs(g));
  const flip = g < 0 ? -1 : 1;
  const thread = Math.max(0.06 * fx.p.lineWeight * Math.sqrt(chunk), pix ? 0.08 : fx.look.outline > 0 ? 0.1 : 0);
  const bead = Math.max(thread * 2.6, 0.16 * fx.p.beadSize * Math.sqrt(chunk));
  const brushY = flip * (H - 0.45);
  const brushW = fx.p.spread / 2 * 0.95 + 0.25;
  const brushH = 0.1 * fx.p.brushLoad + 0.07;
  const depthZ = Math.min(0.48, 0.09 * fx.p.spread);

  // The loaded brush: stacked upright bars of wet paint across Z so it reads as a thick head without shifting ground height.
  const brushSlices: readonly [number, number][] = [
    [depthZ, 1],
    [depthZ * 0.5, fx.look.solid > 0 ? 1 : 0.72],
    [0, fx.look.solid > 0 ? 1 : 0.78],
    [-depthZ * 0.5, fx.look.solid > 0 ? 1 : 0.72],
    [-depthZ, fx.look.solid > 0 ? 1 : 0.85],
  ];
  for (const [bz, ba] of brushSlices) {
    fx.shape(disc, {
      name: 'brush', facing: 'upright', pos: [0, brushY, bz], size: [brushW, brushH], alpha: ba,
      color: 'secondary', color2: 'core', glow: 0.5, p: { radius: 0.8, hole: -1, bloom: 0 }, close: SHUT,
    });
  }

  // The threads: split across three Z planes so adjacent paint drips separate in 3D while keeping the exact 2D layout.
  const planes: readonly [number, number][] = columns >= 3
    ? [[0, depthZ], [1, 0], [2, -depthZ]]
    : [[0, depthZ * 0.7], [1, -depthZ * 0.7]];
  const stride = planes.length;
  for (const [slot, z] of planes) {
    fx.shape(paintDrips, {
      name: 'drips', facing: 'upright', pos: [0, 0, z], size: [W, H],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.6,
      p: { count: columns, cycles, thread, bead, reach, flip, top: (H - 0.45) / H, bottom: (H - 0.35) / H, slot, slots: stride },
      close: SHUT,
    });
  }

  // Flecks thrown off where a bead lands, matched to the three drip planes in Z.
  if (fx.p.splats > 0 && !calm) {
    const floor = -flip * (H - 0.4);
    fx.sprites({
      name: 'splats', sprite: 'mote', rate: fx.p.splats * n, life: [0.25, 0.5],
      from: { shape: 'line', from: [-fx.p.spread / 2 * 0.86, floor], to: [fx.p.spread / 2 * 0.86, floor] },
      depthOffset: (pt) => (Math.floor(pt.r[0] * stride) / Math.max(1, stride - 1) * 2 - 1) * (columns >= 3 ? depthZ : depthZ * 0.7),
      dir: flip * Math.PI / 2, spread: 1.4, speed: [0.8, 2], gravity: 6, size: [0.04, 0.085], sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]),
      alphaOver: fade(0.05, 0.5), color: ['core', 'primary', 'accent'], glow: 0.7, close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.light({ name: 'sheen', pos: [0, 0], color: 'accent', intensity: (u) => (soft ? 0.35 : 0.2) * (0.8 + 0.2 * Math.sin(2 * Math.PI * u)), radius: fx.p.spread + 1.5, close: { alpha: ease.in } });
  fx.sound('pop', { volume: 0.15 });
}

export default defineEffect({
  id: 'ambient.abstract-expressionism',
  title: 'Dripping paint',
  category: 'ambient',
  kind: 'drops',
  objects: ['brush'],
  use: 'Enamel paint drips down a canvas: threads of colour fall from a loaded brush and swell into beads. Play it at the middle of the canvas and stop it when the painting is finished.',
  find: {
    en: ['dripping paint', 'paint drip', 'enamel drip', 'abstract painting', 'pour painting', 'paint threads', 'wet paint'],
    zh: ['滴漆', '滴落的颜料', '抽象表现主义', '油漆滴落', '泼彩'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.6,
  extentMax: 4.6,
  params: {
    columns: { default: 5, min: 2, max: 8, about: 'Threads of paint hanging from the brush. Rounded to a whole number.' },
    dripRate: { default: 2, min: 1, max: 4, about: 'Drips each thread lets go in every 4 second loop: 1 is slow and heavy, 4 a quick patter. Rounded to a whole number so the loop has no jump.' },
    lineWeight: { default: 1, min: 0.5, max: 2.5, about: 'Thickness of each thread of paint: 0.5 a hair, 2.5 a fat stream.' },
    beadSize: { default: 1, min: 0.6, max: 2, about: 'Size of the bead that swells at the bottom of each thread.' },
    fallHeight: { default: 3.5, min: 2, max: 7, about: 'How far the paint falls, in units, from the brush to the bottom of the canvas.' },
    spread: { default: 4.5, min: 2.5, max: 8, about: 'Width of the brush and the row of threads, in units.' },
    brushLoad: { default: 1, min: 0.5, max: 2, about: 'How thick the bar of wet paint along the brush is.' },
    splats: { default: 8, min: 0, max: 30, about: 'Flecks thrown up per second where beads land: 0 for none.' },
  },
  variants: {
    enamel: {
      about: 'Glossy enamel in primary red, blue and yellow with fat beads and a thick brush.',
      colors: ['#e62b1e', '#1f4fd6', '#ffd21f', '#fff4d6'], params: { lineWeight: 1.4, beadSize: 1.5, brushLoad: 1.5 },
    },
    ink: {
      about: 'Black ink hairlines, slow and sparse, with almost no splash.',
      colors: ['#1a1a24', '#4a4a5a', '#8a8aa0', '#f4f4f8'], params: { lineWeight: 0.6, columns: 3, dripRate: 1, splats: 2, beadSize: 0.8 },
    },
    downpour: {
      about: 'A heavy pour: many quick threads from a wide brush that spatter hard.',
      params: { columns: 8, dripRate: 4, spread: 7, splats: 24 }, intensity: 1.2,
    },
    mini: {
      about: 'A short drip from a small brush for a corner of the canvas.',
      params: { fallHeight: 2, spread: 2.5, columns: 3, splats: 3, beadSize: 0.8 },
    },
    foamBeads: {
      about: 'Plump white beads drip from a strip of foam and scatter into tiny flecks.',
      colors: ['#f4fcff', '#d7ecf2', '#ffffff', '#fcffff'],
      glow: 0.12,
      params: { columns: 8, dripRate: 2, lineWeight: 1.2, beadSize: 2, fallHeight: 2, spread: 2.65, brushLoad: 2, splats: 22 },
      parts: { brush: { size: 1.45 }, sheen: { off: true } },
    },
    rockInk: {
      about: 'Tall, slow dark bistre-ink drips running down a rock or cliff face, with no brush bar or glow.',
      colors: ['#14100e', '#2b221d', '#52433a', '#7a675b'],
      glow: 0.1,
      params: { columns: 6, dripRate: 1, lineWeight: 1.15, beadSize: 1.15, fallHeight: 4.6, spread: 5.2, splats: 0 },
      parts: { brush: { off: true }, sheen: { off: true } },
    },
    stencilFill: {
      about: 'A thick stencil stripe of yellow paint filled cleanly edge to edge, with heavy paint dripping straight down from it and no splash.',
      colors: ['#f2cf55', '#ecc74a', '#fff2c2', '#f7de86'],
      glow: 0.12,
      params: { columns: 8, dripRate: 1, lineWeight: 2.5, beadSize: 0.6, fallHeight: 2.8, spread: 3, brushLoad: 2, splats: 0 },
      parts: { brush: { size: 2.2 }, sheen: { off: true } },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  // Reduced motion: each thread drips once a loop and nothing is thrown off.
  reduced(fx) {
    paint(fx, true);
  },
});
