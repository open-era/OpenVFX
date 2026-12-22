import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { lampPool, parchmentSheet, treasureCross } from '../../shapes/ambient-parchment.ts';

type Params = 'size' | 'routes' | 'reveal' | 'heat' | 'meander' | 'cross' | 'warmth' | 'wisps' | 'mottle';

// The whole play, in seconds. Everything is drawn and gone by it.
const TOTAL = 3.6;
// From here the marks, the routes and the sheet leave, in that order, so nothing is left at the end.
const LEAVE = 3.0;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

function make(fx: Fx<Params>): void {
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const P = fx.p.size;
  const Q = 1.1 * P;
  const halfW = 0.9 * Q;
  const halfH = 0.65 * Q;
  const n = Math.max(1, Math.round(fx.p.routes));
  const draw = 1.3 / fx.p.heat;
  // Pale paper is the hot `core` colour on a dark scene; over a light one the theme turns core dark, so the paper takes the main colour.
  const paper = fx.look.backdrop === 'light' ? 'primary' : 'core';

  // How a layer that stands to the end leaves: soft styles fade it, flat ones shrink it, over the last stretch.
  // `from` and `to` are absolute seconds; `at` is when the layer starts, `span` how long it lasts.
  const leaves = (at: number, from: number, to: number) => {
    const span = TOTAL - at;
    const f = (u: number): number => 1 - clamp01((at + u * span - from) / (to - from));
    return flat ? { size: f } : { alpha: f };
  };

  // ---- The sheet: it lands, the lamp warms it, and it goes last.
  const sheetEnd = leaves(0, 3.15, 3.5);
  fx.shape(parchmentSheet, {
    name: 'sheet', space: 'ground', pos: [0, 0, 0.015], size: flat ? (u) => Q * keys([0, 0.6], [0.06, 1])(u) * (sheetEnd.size?.(u) ?? 1) : Q,
    ...(flat ? {} : { alpha: (u: number) => (sheetEnd.alpha?.(u) ?? 1) * clamp01(u / 0.06) }),
    color: paper, color2: 'secondary', color3: 'accent', glow: 0,
    p: { warm: (u) => fx.p.warmth * ease.smooth(clamp01((u * TOTAL - 0.2) / 1.6)), mottle: fx.p.mottle, solid },
  });
  const lampEnd = leaves(0, 2.6, 3.2);
  const lamp = (u: number): number => fx.p.warmth * ease.smooth(clamp01((u * TOTAL - 0.2) / 1.0)) * (1 - clamp01((u * TOTAL - 2.6) / 0.6));
  fx.shape(lampPool, {
    name: 'lamp', space: 'ground', pos: [0, 0, 0.03], size: flat ? (u) => Q * (lampEnd.size?.(u) ?? 1) : Q, ...(flat ? {} : { alpha: lampEnd.alpha }),
    color: 'accent', color2: 'core', glow: 0.5,
    p: { cx: -0.5, cy: 0.4, r: (u) => (flat ? 0.4 : 0.55) + (flat ? 0.2 : 0.35) * Math.min(1, lamp(u)), amt: (u) => Math.min(1, lamp(u)), solid },
  });

  // ---- The routes: faint brown lines bloom from the edges inward and each darkens into a cross where it ends.
  for (let i = 0; i < n; i += 1) {
    const start = 0.3 + (n > 1 ? (0.45 * i) / (n - 1) : 0);
    const a = ((i + 0.5) / n) * 2 * Math.PI + fx.rand.range(-0.35, 0.35) - 0.4;
    const reachW = Math.min(halfW / Math.max(Math.abs(Math.cos(a)), 1e-3), halfH / Math.max(Math.abs(Math.sin(a)), 1e-3));
    const from: Vec2 = [Math.cos(a) * reachW * 0.96, Math.sin(a) * reachW * 0.96];
    const side = fx.rand.range(-0.2, 0.2) * P;
    // More routes end farther out, so the crosses do not pile up in the middle.
    const inward = 0.25 + 0.05 * (n - 1);
    const to: Vec2 = [from[0] * inward - Math.sin(a) * side, from[1] * inward + Math.cos(a) * side];
    const waves = 1.5 + 0.8 * (i % 2);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const perp: Vec2 = [-(to[1] - from[1]), to[0] - from[0]];
    const plen = Math.hypot(perp[0], perp[1]) || 1;
    const span = TOTAL - start;
    const seen = (u: number): number => clamp01((u * span - 0) / draw);
    const env = (u: number): number => 1 - clamp01((start + u * span - 3.05) / 0.4);
    fx.ribbon({
      name: 'routes', space: 'ground', at: start, dur: span, segments: 30,
      path: (s) => {
        const bend = Math.sin(Math.PI * s * waves + phase) * fx.p.meander * 0.3 * P * (1 - 0.3 * s) * Math.min(1, s * 6);
        return [from[0] + (to[0] - from[0]) * s + (perp[0] / plen) * bend, from[1] + (to[1] - from[1]) * s + (perp[1] / plen) * bend, 0.045];
      },
      head: (u) => ease.out(seen(u)), tail: 0,
      width: (u) => 0.13 * fx.p.reveal * (0.4 + 0.6 * ease.out(seen(u))) * env(u),
      taper: () => 1,
      color: 'secondary', alpha: flat ? 1 : (u) => (0.35 + 0.55 * ease.out(clamp01((u * span - 0.3) / (draw + 0.4)))) * env(u), glow: 0.3,
    });
    const crossAt = start + draw * 0.8;
    const crossEnd = leaves(crossAt, 3.0, 3.4);
    fx.shape(treasureCross, {
      name: 'marks', space: 'ground', at: crossAt, pos: [to[0], to[1], 0.06],
      size: (u) => 0.5 * fx.p.cross * (crossEnd.size?.(u) ?? 1) * (0.7 + 0.3 * Math.min(1, u * (TOTAL - crossAt) / 0.3)),
      ...(flat ? {} : { alpha: crossEnd.alpha }), color: 'primary', color2: 'core', glow: 0.2,
      p: { grow: (u) => ease.outCubic(clamp01((u * (TOTAL - crossAt)) / 0.35)), dark: (u) => 0.4 + 0.6 * clamp01((u * (TOTAL - crossAt)) / 0.6), solid },
    });
    fx.sound('pop', { at: crossAt, volume: 0.3, pitch: 1.2 });
  }

  // ---- Wisps of warm air rise off the paper while the lines come up.
  fx.sprites({
    name: 'wisps', space: 'ground', at: 0.7, emit: 1.6, sprite: flat ? 'puff' : 'glow', count: fx.p.wisps * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: 1.8 * halfW, h: 1.6 * halfH, at: [0, 0] }, dir: Math.PI / 2, spread: 1, speed: [0.15, 0.4], gravity: -0.25,
    depthOffset: (p) => 0.08 + (0.25 + 0.75 * p.r[3]) * p.u * 0.9,
    size: [0.1, 0.2], sizeOver: fade(0.2, 0.6), alpha: 0.5, alphaOver: fade(0.2, 0.6), color: ['core', 'secondary'], glow: 0.5,
  });

  fx.sound('sweep', { at: 0.2, volume: 0.35, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.pirates',
  title: 'Lemon-juice treasure map',
  category: 'ambient',
  kind: 'creep',
  objects: ['sheet', 'lamp'],
  use: 'A blank parchment is warmed by a lamp until faint brown routes bloom in from its edges and each darkens into a crisp cross; play it on the map\'s middle.',
  find: {
    en: ['treasure map', 'secret map', 'invisible ink', 'lemon juice', 'parchment reveal', 'x marks the spot', 'pirate map', 'hidden message'],
    zh: ['藏宝图', '隐形墨水', '柠檬汁', '羊皮纸', '海盗地图', '秘密路线'],
  },
  events: ['pickup.key'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.1,
  extentMax: 3.3,
  source: 'pirates/lemon-juice-reveal',
  params: {
    size: { default: 1.7, min: 1.2, max: 2.4, about: 'Half the width of the parchment, in units.' },
    routes: { default: 3, min: 1, max: 5, about: 'Routes that bloom in, each ending in its own cross; rounded to a whole number.' },
    reveal: { default: 1, min: 0.5, max: 2, about: 'Thickness of the route lines: 0.5 fine pen strokes, 2 bold brush marks.' },
    heat: { default: 1, min: 0.7, max: 1.6, about: 'How fast the lamp brings the lines up: 0.7 a slow creep, 1.6 a quick bloom.' },
    meander: { default: 0.5, min: 0, max: 1, about: 'How much the routes wander on their way in; 0 draws them straight.' },
    cross: { default: 1, min: 0.6, max: 1.6, about: 'Size of the crosses that mark the hiding places.' },
    warmth: { default: 0.8, min: 0, max: 1.2, about: 'How warm the lamp is: the glow on the paper and the tint it leaves; 0 for none.' },
    wisps: { default: 14, min: 0, max: 30, about: 'Wisps of warm air rising off the paper; 0 for none.' },
    mottle: { default: 0.7, min: 0, max: 1.5, about: 'Age stains and a scorched edge on the paper; 0 is clean paper.' },
  },
  variants: {
    faded: {
      about: 'An old, stained map with fine pen routes and a weak lamp, for a map found in a trunk.',
      params: { mottle: 1.5, warmth: 0.3, reveal: 0.6, routes: 2, wisps: 6 },
    },
    lantern: {
      about: 'A bright orange lantern glow and bold routes, for a map read by a ship\'s lamp.',
      colors: ['#ff6a1a', '#c84b00', '#ffd27a', '#fff3d0'], params: { warmth: 1.2, reveal: 1.4, wisps: 24 },
    },
    crowded: {
      about: 'Five quick routes with small crosses, for a map that hides many treasures.',
      params: { routes: 5, cross: 0.7, heat: 1.5, meander: 0.8 },
    },
    blueprint: {
      about: 'Cyan lines straight as a ruler on cool paper, for a ship\'s plan or a heist map.',
      colors: ['#4cc9ff', '#1b6fb3', '#e6f6ff', '#0b3a66'], params: { warmth: 0.2, meander: 0, routes: 4, mottle: 0.1 },
    },
    amberWarmth: {
      about: 'A warm amber paper sheet bathed in a soft fading golden glow, with no map lines or marks.',
      colors: ['#ffbf00', '#b35c0a', '#ff9500', '#ffe08a'],
      params: { warmth: 1.2, mottle: 0.25, wisps: 0 },
      parts: { routes: { off: true }, marks: { off: true } },
    },
    pencilMarks: {
      about: 'Fine graphite pencil strokes and crosses on clean off-white paper that fade away while the sheet remains.',
      colors: ['#6a6e78', '#6c707a', '#c8c3b6', '#f4f0e6'],
      params: { routes: 3, reveal: 0.5, heat: 1.6, meander: 0.3, cross: 0.7, warmth: 0, wisps: 0, mottle: 0.12 },
      parts: {
        sheet: { colors: { primary: '#ebe6d8', secondary: '#c7c0b0', accent: '#dcd5c4', core: '#f4f0e6' } },
        lamp: { off: true },
        routes: { colors: { secondary: '#6c707a' }, glow: 0, speed: 1.35 },
        marks: { colors: { primary: '#a6aab2', core: '#d4d7dc' }, glow: 0, speed: 1.35 },
        wisps: { off: true },
      },
    },
  },
  build(fx) {
    make(fx);
  },
});
