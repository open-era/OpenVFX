import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { woolSheet } from '../../shapes/wool-sheet-curl.ts';

type Measure = 'size' | 'radius' | 'depth' | 'rows' | 'ripple' | 'curlTime' | 'shine';

function curl(fx: Fx<Measure>, calm: boolean) {
  const p = fx.p;
  const span = p.size * Math.sqrt(fx.intensity);
  const tilt = fx.rand.range(-0.12, -0.035);
  const smooth = (v: number) => {
    const a = clamp01(v);
    return a * a * (3 - 2 * a);
  };
  const turn = (u: number) => {
    const winding = smooth((u - 0.08) / p.curlTime);
    return calm ? 0.36 + 0.22 * winding : winding;
  };
  const sizeAt = (u: number) => span * smooth(u / 0.15) * (1 - smooth((u - 0.74) / 0.20));
  const sweepAt = (u: number) => calm ? -0.3 + 0.55 * smooth(u) : -1.25 + 2.38 * smooth((u - 0.09) / 0.69);
  // Stacked upright slices give the fleece sheet slab thickness and extrude the coiled roll proud in front of it,
  // while keeping the front face exact and the rear backing hidden in 2D (glow is 0).
  const slices: ReadonlyArray<readonly [number, string, readonly number[], number]> = [
    [0, 'blanket', [-0.14, -0.07], 0],
    [1, 'roll', [-0.42, -0.34, -0.26, -0.18, -0.10, -0.03], 0.04],
  ];
  for (const [layer, name, rearZ, frontZ] of slices) {
    const params = {
      layer, turn, radius: p.radius, depth: p.depth, rows: p.rows,
      ripple: p.ripple * (calm ? 0.5 : 1), shine: p.shine, sweep: sweepAt,
    };
    for (const z of rearZ) {
      fx.shape(woolSheet, {
        name, dur: 2, rot: tilt, pos: [0, 0, z], facing: 'upright', size: sizeAt,
        color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0, p: params,
      });
    }
    fx.shape(woolSheet, {
      name, dur: 2, rot: tilt, pos: [0, 0, frontZ], facing: 'upright', size: sizeAt,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: params,
    });
  }
  fx.shape(woolSheet, {
    name: 'gleam', dur: 2, rot: tilt, pos: [0, 0, 0.05], facing: 'upright', size: sizeAt,
    color: 'primary', color2: 'core', color3: 'accent', glow: 0,
    p: {
      layer: 2, turn, radius: p.radius, depth: p.depth, rows: p.rows,
      ripple: p.ripple * (calm ? 0.5 : 1), shine: p.shine, sweep: sweepAt,
    },
  });
  fx.sound('sweep', { at: 0.23, volume: 0.24 });
}

export default defineEffect({
  id: 'ambient.wool-sheet-curl',
  title: 'Soft wool sheet curling',
  category: 'ambient',
  use: 'Center on a crafting slot as a fleecy wool sheet curls into a roll for storage.',
  find: {
    en: ['soft wool sheet curling', 'roll up a wool blanket', 'fleecy fabric curl', 'knitted throw rolling up'],
    zh: ['柔软羊毛毯卷起', '毛呢布卷边', '卷起针织毯', '羊毛织物'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2, extent: 2, extentMax: 2.65,
  kind: 'peel', objects: ['blanket', 'roll'],
  params: {
    size: { default: 2, min: 1.4, max: 2.65, about: 'Half span of the cloth and its roll in world units.' },
    radius: { default: 0.225, min: 0.15, max: 0.265, about: 'Thickness of the coiled end relative to the span.' },
    depth: { default: 0.34, min: 0.24, max: 0.42, about: 'How far the blanket recedes away from the near hem.' },
    rows: { default: 9, min: 5, max: 14, about: 'Number of wool loops per half span.' },
    ripple: { default: 0.029, min: 0.009, max: 0.055, about: 'Height of the soft waves running along the hem.' },
    curlTime: { default: 0.6, min: 0.35, max: 0.77, about: 'Fraction of the play spent winding the fleece.' },
    shine: { default: 0.31, min: 0.18, max: 0.74, about: 'Breadth of the gleam across the tips of the curls.' },
  },
  variants: {
    softGleam: {
      about: 'A broad warm gleam travels over large ivory wool curls for a soft textile reveal.',
      colors: ['#eecda7', '#90616b', '#fff0cb', '#fffdf8'], speed: 0.78,
      params: { shine: 0.69, rows: 6, ripple: 0.018, curlTime: 0.76 },
    },
    scarf: {
      about: 'A narrow berry scarf rolls up quickly when packed away.',
      colors: ['#da4062', '#561e4a', '#ffba84'], speed: 1.32,
      params: { radius: 0.16, depth: 0.24, rows: 12, curlTime: 0.42 },
    },
    chunkyKnit: {
      about: 'A thick sea green throw with deep ripples bunches into a bulky roll.',
      colors: ['#48b6a4', '#164763', '#a5e6ce'],
      params: { radius: 0.265, depth: 0.41, rows: 5.5, ripple: 0.052 },
    },
    drawnUp: {
      about: 'A warm bed blanket draws itself upward, the roll climbing as the cloth gathers off the bed.',
      colors: ['#b96a4b', '#5a2f3d', '#f3cfa4', '#fff4e0'], speed: 0.78, scale: 1.05,
      params: { size: 2.15, radius: 0.235, depth: 0.42, rows: 8, ripple: 0.022, curlTime: 0.72, shine: 0.4 },
      parts: { blanket: { rotation: -1.46 }, roll: { rotation: -1.46 }, gleam: { rotation: -1.46 } },
    },
  },
  build: fx => curl(fx, false),
  reduced: fx => curl(fx, true),
});
