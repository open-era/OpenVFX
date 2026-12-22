import { bump, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { choirRows } from '../../shapes/ambient-choir.ts';

type Params =
  | 'rows' | 'singers' | 'spacing' | 'rowGap' | 'robeHeight' | 'sway' | 'hemLag' | 'rowDelay' | 'sways' | 'stagger'
  | 'trim' | 'voice';

/** One period of the loop. Three seconds is a whole number of drawings in the stepped themes, and `sways` divides it. */
const PERIOD = 3;
/** Head radius as a share of the robe's height. */
const HEAD = 0.16;

/** Where everything stands, in units: the quad that holds the choir, and how far down the middle of it sits. */
function layout(p: Record<Params, number>) {
  const rows = Math.round(p.rows);
  const cols = Math.round(p.singers);
  const gap = p.spacing;
  const head = p.robeHeight * HEAD;
  const span = (rows - 1) * p.rowGap;
  // The back row's heads reach the top; the front riser's face reaches the bottom.
  const top = span / 2 + p.robeHeight * 1.14 + head * 1.9;
  const bottom = -span / 2 - p.rowGap;
  const base = -(top + bottom) / 2 + span / 2 * 0;
  const W = (cols * gap) / 2 + gap * 0.25 + gap * 0.25 * p.stagger + p.sway * 1.0 + 0.3;
  const H = (top - bottom) / 2 + 0.2;
  return { rows, cols, gap, head, span, base, W, H };
}

/** Both versions share one builder; `calm` is the reduced-motion one: the robes hold still, a little breath moves the hems. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { rows, cols, gap, head, base, W, H } = layout(p);
  const k = Math.sqrt(fx.intensity);
  const u = 1 / W;
  const sways = Math.max(1, Math.round(p.sways));
  const mode = (m: number) => ({
    mode: m, rows, cols, gap: gap * u, rowh: p.rowGap * u, robeh: p.robeHeight * u, amp: (calm ? p.sway * 0.35 : p.sway) * u,
    lag: p.hemLag, wave: p.rowDelay, sways: calm ? 1 : sways, stagger: p.stagger, trim: p.trim, head: head * u, base: base * u, life: 1,
  });
  const size: [number, number] = [W, H];
  const closing = { alpha: keys([0, 1], [0.55, 1], [1, 0]), size: keys([0, 1], [0.7, 0.8], [1, 0]) };

  // The rows stand in separate depth planes, back group first, so the choir has real depth when seen from the side.
  // Each group draws its own risers, robes, hems and heads in the same order as the single drawing did, so 2D is unchanged.
  const groups = Math.min(rows, 3);
  for (let g = 0; g < groups; g++) {
    const from = Math.floor(g * rows / groups), to = Math.floor((g + 1) * rows / groups) - 1;
    const range = { band: from * 8 + to };
    const z = -(groups - 1 - g) * 0.55;
    const at = { pos: [0, 0, z] as [number, number, number], facing: 'upright' as const };
    // ---- The steps the rows stand on.
    fx.shape(choirRows, { name: 'risers', size, ...at, color: 'secondary', color2: 'accent', glow: 0, alpha: calm ? 0.3 : 0.9, p: { ...mode(1), ...range }, close: closing });
    // ---- The robes, rows alternating between the main colour and the second.
    fx.shape(choirRows, { name: 'robes', size, ...at, color: 'primary', color2: 'secondary', glow: 0.1, alpha: calm ? 0.4 : 1, p: { ...mode(0), ...range }, close: closing });
    // ---- A trim round every hem, which lags behind the shoulders.
    fx.shape(choirRows, { name: 'hems', size, ...at, color: 'accent', color2: 'accent', color3: 'accent', glow: 0.3, p: { ...mode(2), ...range }, close: closing });
    // ---- Heads.
    fx.shape(choirRows, { name: 'heads', size, ...at, color: 'core', glow: 0.2, p: { ...mode(3), ...range }, close: closing });
  }

  // ---- Voices rising off the choir.
  fx.sprites({
    name: 'voices', sprite: 'star', rate: calm ? p.voice * 0.5 * k : p.voice * k, life: [1, 1.5], depthOffset: 0.4,
    from: { shape: 'box', w: 2 * (cols * gap) / 2, h: 0.4, at: [0, base + (rows - 1) * p.rowGap / 2 + p.robeHeight * 1.3] },
    dir: Math.PI / 2, spread: 0.5, speed: [0.5, 1.1], gravity: -0.3, size: [0.07, 0.13], sizeOver: bump(0.5), alphaOver: bump(0.5),
    spin: calm ? 0 : [-1.5, 1.5], color: ['accent', 'core'], glow: 0.9, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('sparkle', { loop: true, volume: 0.25 });
}

export default defineEffect({
  id: 'ambient.gospel-choir',
  title: 'Choir hem wave',
  category: 'ambient',
  use: 'A choir stands in rows on risers and sways together: play it centred on the choir for as long as the singing lasts.',
  find: {
    en: ['choir', 'gospel choir', 'swaying singers', 'robes swaying', 'risers', 'hem wave', 'church choir', 'singers swaying'],
    zh: ['合唱团', '福音合唱', '长袍摆动', '唱诗班', '摇摆'],
  },
  events: ['level.start'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 3.8,
  extentMax: 7,
  params: {
    rows: { default: 4, min: 2, max: 5, about: 'Rows of singers on the risers, back to front. Rounded to a whole number.' },
    singers: { default: 6, min: 3, max: 8, about: 'Singers in each row. Rounded to a whole number.' },
    spacing: { default: 0.9, min: 0.6, max: 1.2, about: 'Distance between neighbouring singers, in units; the robes get wider with it.' },
    rowGap: { default: 0.6, min: 0.4, max: 0.9, about: 'How far each riser steps up from the one in front, in units.' },
    robeHeight: { default: 1.2, min: 0.8, max: 1.6, about: 'Height of the robes in units, from hem to shoulder.' },
    sway: { default: 0.25, min: 0, max: 0.6, about: 'How far a hem swings to each side, in units; 0 holds the choir still.' },
    hemLag: { default: 0.18, min: 0, max: 0.4, about: 'How far a hem trails behind the shoulders, as a share of one sway; 0 sways stiff, as one piece.' },
    rowDelay: { default: 0.1, min: 0, max: 0.3, about: 'How far each row sways after the one in front, as a share of one sway; 0 sways all rows together.' },
    sways: { default: 2, min: 1, max: 4, about: 'Sways in each 3 s period: 1 is slow and swaying, 4 quick. Rounded to a whole number so the loop has no jump.' },
    stagger: { default: 0.5, min: 0, max: 1, about: 'How far every other row is shifted sideways, so singers stand between those behind; 0 lines them up.' },
    trim: { default: 0.2, min: 0.08, max: 0.4, about: 'Height of the trim band round each hem, as a share of the robe.' },
    voice: { default: 6, min: 0, max: 20, about: 'Stars rising off the choir each second; 0 for none.' },
  },
  variants: {
    gold: {
      about: 'Cream robes with gold trim and warm light, for a Christmas or festival choir.',
      colors: ['#f4ead2', '#b8862f', '#ffd24a', '#fff6d8'], params: { voice: 10, hemLag: 0.22 },
    },
    swell: {
      about: 'A slow, wide swell where the sway builds row by row, for a hymn.',
      params: { sways: 1, sway: 0.45, rowDelay: 0.22, hemLag: 0.3 },
    },
    revival: {
      about: 'A quick, bouncing sway with the whole choir nearly together, for a gospel number.',
      params: { sways: 4, sway: 0.18, rowDelay: 0.04, hemLag: 0.12, voice: 14 },
    },
    quartet: {
      about: 'A small choir of two short rows, for a quartet or a school group.',
      params: { rows: 2, singers: 4, spacing: 1.1, robeHeight: 1.1 },
    },
    stiff: {
      about: 'Heavy robes that swing as one piece and barely trail, with no rising stars.',
      params: { hemLag: 0, sway: 0.15, voice: 0 }, parts: { hems: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
