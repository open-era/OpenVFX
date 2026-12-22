import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rippleGlint } from '../../shapes/ripple-glint.ts';

type Controls = 'radius' | 'rows' | 'depth' | 'width' | 'bend' | 'drift' | 'glint';
const turn = Math.PI * 2;

function caustics(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { radius, rows, depth, width, bend, drift, glint } = fx.p as Record<Controls, number>;
    const n = Math.round(rows);
    const phase = fx.rand.next() * turn;
    const reach = radius * Math.sqrt(fx.intensity);
    const weight = reach * width * (fx.look.solid > 0 ? 1.95 : 2.35);
    const motion = calm ? 0.08 : drift;
    const close = { size: keys([0, 1], [0.42, 0.64], [0.84, 0]), alpha: keys([0, 1], [0.48, 1], [0.8, 0]) };
    const time = (u: number) => turn * u;

    // Every strand and its junctions pass through the same moving surface.
    const warp = (x: number, y: number, t: number): [number, number] => {
      const a = phase + 4.3 * x - 3.4 * y + motion * Math.sin(t + 3 * y);
      const b = 6.5 * y + 2.6 * x - phase + motion * Math.cos(t - 2 * x);
      return [reach * (x + bend * (0.081 * Math.sin(b) + 0.045 * Math.cos(a * 1.7))),
        reach * depth * (y + bend * (0.072 * Math.sin(a) + 0.041 * Math.cos(b * 1.6)))];
    };
    const step = 1.42 / (n - 1);
    const span = (j: number) => 0.93 - 0.29 * ((2 * j / (n - 1) - 1) ** 2);
    const wave = (j: number, x: number, t: number) => -0.71 + step * (j +
      (0.24 + 0.065 * Math.sin(3 * x + j + phase + motion * Math.sin(t))) * Math.cos(2 * turn * x + j * Math.PI));
    const glints: { pos: (u: number) => [number, number]; peak: number }[] = [];
    for (let j = 0; j < n; j++) {
      const side = span(j);
      const offset = phase + j * 2.4;
      const path = (s: number, u: number) => {
        const x = (2 * s - 1) * side;
        return warp(x, wave(j, x, time(u)), time(u));
      };
      const taper = (s: number) => Math.sin(Math.PI * s) ** 0.53 * (0.85 + 0.34 * Math.sin(31 * s + offset));
      fx.ribbon({ name: 'folds', space: 'ground', head: 1, tail: 0, path, segments: 36, taper, close,
        width: u => weight * (1.14 + 0.26 * Math.cos(time(u) + offset) * motion),
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.46 });
      const focus = (u: number) => 0.5 + 0.29 * Math.sin(offset + motion * 1.6 * Math.sin(time(u) + j));
      fx.ribbon({ name: 'crests', space: 'ground', path, segments: 15, close,
        tail: u => focus(u) - 0.18, head: u => focus(u) + 0.18, width: weight * 0.52,
        taper: s => 0.76 + 0.22 * Math.sin(27 * s + offset), color: ['primary', 'core', 'primary'], glow: 0.9 });
    }
    for (let j = 0; j < n - 1; j++) {
      const outer = Math.min(span(j), span(j + 1)) > 0.75 ? 3 : 1;
      const limit = j % 2 === 0 ? 2 : outer;
      const bright = limit === 2 ? (j % 4 === 0 ? -2 : 0) : -1;
      for (let i = -limit; i <= limit; i += 2) {
        const x = i * 0.25;
        const seed = fx.rand.next() * turn;
        const arch = 0.035 * Math.sin(seed);
        const link = (s: number, u: number) => {
          const t = time(u);
          const y = wave(j, x, t) * (1 - s) + wave(j + 1, x, t) * s;
          return warp(x + arch * Math.sin(Math.PI * s), y, t);
        };
        fx.ribbon({ name: 'facets', space: 'ground', head: 1, tail: 0, path: link, segments: 6, close,
          taper: s => 0.52 + 0.65 * Math.abs(2 * s - 1), width: weight * (0.8 + 0.25 * Math.cos(seed)),
          color: ['primary', 'secondary', 'accent'], glow: 0.42 });
        if (i === bright || i === bright + 2) {
          const end = Math.cos(seed) > 0 ? 1 : 0;
          const peak = phase + 2.4 * glints.length + 0.12 * Math.cos(seed);
          glints.push({ pos: u => link(end, u), peak });
        }
      }
    }
    // Keep all the glints above the continuous web, including at crossings.
    for (const { pos, peak } of glints) {
      const pulse = (u: number) => (0.5 + 0.5 * Math.cos(2 * time(u) + peak)) ** 4;
      fx.shape(rippleGlint, { name: 'glints', space: 'ground', pos, close,
        size: u => reach * glint * (calm ? 0.7 + 0.08 * pulse(u) : 0.18 + 1.32 * pulse(u)),
        color: 'accent', color2: fx.recoloured('glints', true) ? 'primary' : 'core', glow: 0.85,
        p: { waist: 0.31 } });
    }
    fx.sound('rain', { loop: true, volume: 0.085 });
  };
}

export default defineEffect({
  id: 'light.ripple-caustics',
  title: 'Rippling water caustics',
  category: 'light',
  use: 'Place on a pool floor or submerged stone to catch the moving threads of sunlight under rippling water.',
  find: {
    en: ['sparkling lines under wrinkled surface', 'pool floor caustics', 'refracted sunlight underwater', 'shimmering net of light', 'dancing water reflections'],
    zh: ['水下焦散', '波纹下闪烁的光线', '泳池底部光斑', '折射阳光', '水底光网'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 5, release: 0.55,
  extent: 2.55, extentMax: 3.85,
  elemental: true, kind: 'lightcast', objects: [],
  params: {
    radius: { default: 2.35, min: 1.5, max: 3.25, about: 'Half the width of the lit patch.' },
    rows: { default: 5, min: 4, max: 7, about: 'Number of rippling folds across the light net.' },
    depth: { default: 0.84, min: 0.5, max: 1.05, about: 'Stretch the reflections away from the viewer.' },
    width: { default: 0.031, min: 0.022, max: 0.046, about: 'Thickness of the focused threads relative to the patch.' },
    bend: { default: 0.85, min: 0.35, max: 1.15, about: 'How far the wrinkles pull adjoining facets out of line.' },
    drift: { default: 1, min: 0.38, max: 1.55, about: 'Travel of the refracted pattern during each swell.' },
    glint: { default: 0.095, min: 0.055, max: 0.145, about: 'Reach of the sparkling points where crests meet.' },
  },
  variants: {
    shallows: { about: 'Wide pale cells rock slowly across a sandy bottom.', colors: ['#46cfca', '#168b9f', '#fff398'], speed: 0.7, params: { rows: 4, bend: 0.54, width: 0.04 } },
    rainPool: { about: 'A quick fine mesh shivers under falling rain.', speed: 1.45, params: { rows: 7, width: 0.022, drift: 1.4, glint: 0.068 } },
    sunset: { about: 'Long copper reflections sparkle on a low evening tide.', colors: ['#ffac51', '#d75248', '#fff4ba'], params: { depth: 0.5, glint: 0.14, bend: 1.1 } },
    skylightDrops: {
      about: 'Separate blue light spots from raindrops on overhead glass blink and drift across the floor.',
      colors: { accent: '#0080ff', core: '#39a3ff' },
      speed: 1.2, glow: 1.05,
      params: { rows: 7, radius: 2.9, glint: 0.145, drift: 1.5, depth: 0.95 },
      parts: { folds: { off: true }, crests: { off: true }, facets: { off: true } },
    },
  },
  build: caustics(false),
  reduced: caustics(true),
});
