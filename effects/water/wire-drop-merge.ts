import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { hangingPair } from '../../shapes/wire-drop-merge.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

function draw(calm: boolean) {
  return function build(fx: Fx) {
    const { span, gauge, sag, radius, travel, join, count, stretch } = fx.p as Record<
      'span' | 'gauge' | 'sag' | 'radius' | 'travel' | 'join' | 'count' | 'stretch', number>;
    const length = span * Math.sqrt(fx.intensity);
    const bead = radius * length;
    const separation = (calm ? 0.31 : travel) * length;
    const bend = (x: number) => sag * x * x / length;
    const appear = (u: number) => smooth((u - 0.045) / 0.105) * smooth((0.96 - u) / 0.17);
    const wire = (u: number) => smooth(u / 0.075) * smooth((1 - u) / 0.145);
    const filament = (s: number, u: number) => (2 * s - 1) * length * wire(u);
    const width = gauge * length;
    fx.ribbon({
      name: 'wire', dur: fx.duration * 0.96, segments: 32, taper: () => 1, color: ['secondary', 'accent', 'secondary'],
      width: u => width * wire(u), glow: 0,
      path(s, u) { const x = filament(s, u); return [x, bend(x)]; },
    });
    fx.ribbon({
      name: 'wire', dur: fx.duration * 0.96, segments: 32, taper: () => 1, color: ['primary', 'core', 'primary'],
      width: u => width * 0.29 * wire(u), glow: 0,
      path(s, u) { const x = filament(s, u); return [x, bend(x) + 0.22 * width * wire(u)]; },
    });

    // First slide down the bow. At contact the neck closes much faster than the approach.
    const contact = join - 0.105;
    const closed = (u: number) => smooth((u - contact) / 0.105);
    const gap = (u: number) => {
      const slide = Math.max(0, Math.min(1, (u - 0.1) / (join - 0.1)));
      return separation * (1 - slide * slide) * (1 - 0.54 * closed(u));
    };
    const rebound = (u: number) => {
      const t = Math.max(0, u - join);
      return calm ? 0 : 0.14 * Math.sin(43 * t) * Math.exp(-12 * t);
    };
    const body = (u: number) => bead * appear(u) * (1 + 0.24 * closed(u));
    const rx = (u: number) => body(u) * (1 - rebound(u));
    const ry = (u: number) => body(u) * stretch * (1 + rebound(u));
    const glisten = fx.rand.range(0.87, 1.13);
    fx.shape(hangingPair, {
      name: 'drops', dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      size: [u => gap(u) + 1.24 * rx(u), u => 1.24 * ry(u)],
      pos: u => [0, bend(gap(u)) - 0.79 * ry(u)],
      p: { gap: u => gap(u) / Math.max(0.0001, rx(u)), shine: u => glisten + 0.42 * Math.exp(-240 * (u - join) ** 2) },
    });

    // Fine condensation stays on the shoulders of the wire as the large pair drains inward.
    const total = Math.max(2, Math.min(10, Math.round(count * Math.sqrt(fx.intensity))));
    for (let i = 0; i < total; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const slot = (Math.floor(i / 2) + fx.rand.range(0.32, 0.68)) / Math.ceil(total / 2);
      const x = side * length * (0.72 + 0.25 * slot);
      const r = bead * fx.rand.range(0.14, 0.32) * Math.min(1, 6 / total);
      const delay = fx.rand.range(0.075, 0.23);
      const size = (u: number) => r * smooth((u - delay) / 0.15) * smooth((0.86 - u) / 0.12);
      fx.shape(hangingPair, {
        name: 'dew', dur: fx.duration, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        size: [u => 1.24 * size(u), u => 1.4 * size(u)], pos: u => [x, bend(x) - 0.39 * width - 0.85 * size(u)],
        p: { gap: 0, shine: 1.24 },
      });
    }
    fx.sound('drip', { at: join * fx.duration, volume: 0.34, pitch: 1.14 });
  };
}

export default defineEffect({
  id: 'water.wire-drop-merge', title: 'Water droplets merging on a wire', category: 'water',
  use: 'Place at the low point of a wet wire to draw two sliding drops that join and settle into a single bead.',
  find: {
    en: ['water droplets merging on wire', 'two raindrops joining on a cable', 'dew sliding along a thread', 'coalescing drops on a sagging wire', 'hanging water bead'],
    zh: ['电线上水滴汇合', '雨滴沿铁丝滑动合并', '细线上凝结的露珠', '悬挂的水珠'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.25, extent: 2.15, extentMax: 3,
  kind: 'drops', objects: ['wire'], elemental: true,
  params: {
    span: { default: 2, min: 1.35, max: 2.8, about: 'Half the length of the wire in units.' },
    gauge: { default: 0.038, min: 0.022, max: 0.066, about: 'Thickness of the strand relative to its half length.' },
    sag: { default: 0.24, min: 0.04, max: 0.46, about: 'Height of the ends above the low point as a share of the span.' },
    radius: { default: 0.182, min: 0.12, max: 0.22, about: 'Radius of each incoming droplet relative to the span.' },
    travel: { default: 0.49, min: 0.32, max: 0.56, about: 'Starting distance from the centre as a fraction of the span.' },
    join: { default: 0.56, min: 0.42, max: 0.7, about: 'Fraction of the play at which the two drops become one.' },
    count: { default: 6, min: 2, max: 9, about: 'Number of smaller dew beads on the outer wire.' },
    stretch: { default: 1.13, min: 0.86, max: 1.4, about: 'How far each drop hangs below its attachment.' },
  },
  variants: {
    tightrope: { about: 'A taut fine strand gathers two small drops in a quick snap.', speed: 1.35,
      params: { sag: 0.045, radius: 0.135, count: 2, gauge: 0.024, join: 0.45 } },
    downpour: { about: 'A heavy rain load pulls a thick cable into a deep bow.',
      params: { radius: 0.22, gauge: 0.061, sag: 0.43, count: 9, stretch: 1.35 }, colors: ['#55c3ed', '#174486', '#9deade'] },
    honey: { about: 'Slow amber beads cling to a short sticky thread.', speed: 0.64,
      params: { join: 0.68, span: 1.55, travel: 0.36, stretch: 1.29, count: 4 }, colors: ['#ffac26', '#a33b12', '#ffe082'] },
    coralPool: { about: 'Broad turquoise beads pool slowly along a coral-pink strand.', speed: 0.8,
      params: { span: 1.9, gauge: 0.05, sag: 0.18, radius: 0.21, travel: 0.42, join: 0.66, count: 8, stretch: 1.24 },
      parts: {
        wire: { colors: ['#ff8066', '#a83a4e', '#ffd0b8'] },
        drops: { colors: ['#2fd4d0', '#0b6584', '#d8fff8'] },
        dew: { colors: ['#2fd4d0', '#0b6584', '#d8fff8'] },
      } },
    lichenVeil: { about: 'A pale sage lichen strand droops under a crowd of clear merging drops.', speed: 0.74,
      params: { span: 2.15, gauge: 0.033, sag: 0.42, radius: 0.19, travel: 0.45, join: 0.6, count: 9, stretch: 1.32 },
      parts: {
        wire: { colors: ['#a8b596', '#4f5d43', '#d6e0c2'] },
        drops: { colors: ['#b8e6d4', '#2c6a63', '#f0fff8'] },
        dew: { colors: ['#b8e6d4', '#2c6a63', '#f0fff8'] },
      } },
  },
  build: draw(false), reduced: draw(true),
});
