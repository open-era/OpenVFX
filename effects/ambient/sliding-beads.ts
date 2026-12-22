import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { counterBead, beadClack } from '../../shapes/sliding-beads.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

function build(fx: Fx) {
  const { count, radius, travel, gauge, slide, cadence, recoil, flare } = fx.p as Record<
    'count' | 'radius' | 'travel' | 'gauge' | 'slide' | 'cadence' | 'recoil' | 'flare', number>;
  const n = Math.round(count);
  const r = radius * Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const gap = travel * r * (calm ? 0.18 : 1);
  const pitch = 1.94 * r;
  const span = n * pitch + gap;
  const end = span / 2 + 0.31 * r;
  const skew = -0.36;
  const zAt = (x: number) => x * skew;
  const wire = (u: number) => smooth(u / 0.075) * smooth((0.98 - u) / 0.18);
  // Keep the stops outside the row until the last bead has shrunk away.
  const bar = (u: number) => end * smooth(u / 0.048) * smooth((0.975 - u) / 0.072);
  const railFade = (u: number) => smooth((0.955 - u) / 0.086);
  fx.ribbon({ name: 'rail', dur: fx.duration, segments: 6, glow: 0, alpha: railFade,
    color: ['secondary', 'primary', 'secondary'], width: u => gauge * r * wire(u),
    path: (s, u) => { const x = (2 * s - 1) * bar(u); return [x, 0, zAt(x)]; }, taper: () => 1 });
  fx.ribbon({ name: 'rail', dur: fx.duration, segments: 6, glow: 0, alpha: railFade,
    color: ['accent', 'core', 'accent'], width: u => gauge * r * 0.32 * wire(u),
    path: (s, u) => { const x = (2 * s - 1) * bar(u); return [x, gauge * r * 0.2 * wire(u), zAt(x) + gauge * r * 0.36 * wire(u)]; }, taper: () => 1 });
  for (const sign of [-1, 1]) {
    fx.shape(disc, { name: 'rail', dur: fx.duration, facing: [0.941, 0, -0.339],
      pos: u => { const x = sign * bar(u); return [x, 0, zAt(x)]; },
      size: [u => 0.4 * r * wire(u), u => 0.79 * r * wire(u)],
      color: 'secondary', color2: 'accent', glow: 0, p: { radius: 0.89, hole: -0.15, bloom: 0 } });
  }

  // Move a single empty stretch along the row. Every landing is one diameter beyond the last.
  for (let i = 0; i < n; i++) {
    const j = i / (n - 1);
    const seat = -span / 2 + pitch * i;
    const arrival = 0.09 + slide + cadence * j;
    const glint = fx.rand.range(-0.12, 0.13);
    const progress = (u: number) => Math.max(0, Math.min(1, 1 + (u - arrival) / slide));
    const contact = (u: number) => smooth((u - arrival + 0.018) / 0.018) * smooth((arrival + 0.092 - u) / 0.092);
    const pos = (u: number): [number, number, number] => {
      const t = progress(u);
      const bounce = Math.max(0, Math.min(1, (u - arrival) / 0.074));
      const kick = calm ? 0 : recoil * r * Math.sin(Math.PI * bounce) * (1 - bounce);
      const x = seat + pitch / 2 + gap * (1 - t * t) + kick;
      return [x, 0, zAt(x)];
    };
    const leave = Math.max(0.75, 0.09 + slide + cadence + 0.05);
    const bead = (u: number) => 1.1 * r * smooth((u - 0.028 * j) / 0.088) * smooth((0.94 - 0.035 * j - u) / (0.905 - leave));
    const flashYaw = (i % 2 === 0 ? 1 : -1) * 0.42;
    fx.shape(counterBead, { name: 'beads', dur: fx.duration, pos, size: bead,
      color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { glint: u => glint + 0.16 * (progress(u) - 0.5), strike: contact } });
    fx.shape(beadClack, { name: 'clicks', at: arrival * fx.duration, dur: 0.13 * fx.duration,
      facing: [Math.sin(flashYaw), 0, Math.cos(flashYaw)],
      pos: [seat, 0, zAt(seat)], size: u => r * flare * (calm ? 0.57 : 1) * smooth((1 - u) / 0.21),
      color: 'core', color2: 'accent', glow: 0.55, p: { open: u => u * (1.32 - 0.32 * u) } });
    fx.sound('hit', { at: arrival * fx.duration, pitch: 1.65 + j * 0.3, volume: 0.19 });
  }
}

export default defineEffect({
  id: 'ambient.sliding-beads', title: 'Sliding beads clicking in a row', category: 'ambient',
  use: 'Place at the centre of a tally as each bead slides down the rail and clicks against the last.',
  find: {
    en: ['sliding beads clicking in row', 'abacus tally', 'counting beads sliding on a rod', 'beads snapping together'],
    zh: ['一排珠子滑动碰响', '算盘拨珠', '算珠逐颗归位', '珠子沿杆滑动'],
  },
  events: ['pickup.coin'], timing: 'once', duration: 1.85, extent: 3.1, extentMax: 4.9,
  kind: 'lamprow', objects: ['rail'],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of counting beads on the rail.' },
    radius: { default: 0.32, min: 0.21, max: 0.39, about: 'Radius of each polished bead in scene units.' },
    travel: { default: 5, min: 1.6, max: 7, about: 'Empty length of rail crossed by each bead in radii.' },
    gauge: { default: 0.34, min: 0.16, max: 0.56, about: 'Thickness of the rail in bead radii.' },
    slide: { default: 0.135, min: 0.085, max: 0.18, about: 'Fraction of the play spent sliding each bead.' },
    cadence: { default: 0.46, min: 0.28, max: 0.5, about: 'Fraction of the play from the first click to the last.' },
    recoil: { default: 0.33, min: 0, max: 0.59, about: 'Kick back from contact in bead radii, 0 for none.' },
    flare: { default: 2.3, min: 1.4, max: 3, about: 'Reach of the click marks in bead radii.' },
  },
  variants: {
    brightClicks: { about: 'A rapid row of bright little clicks for ticking off a streak.',
      colors: ['#fff37a', '#da601d', '#8efffc'], parts: { rail: { off: true } },
      params: { count: 8, radius: 0.24, travel: 1.6, cadence: 0.4, flare: 3 }, speed: 1.23 },
    jade: { about: 'Three heavy jade counters knock together for a slower puzzle move.',
      colors: ['#44e9a2', '#124354', '#97ffcb'], params: { count: 3, radius: 0.39, travel: 7, gauge: 0.48, slide: 0.18 }, speed: 0.85 },
    brass: { about: 'Stiff brass tally beads make short muted taps on a stout rod.',
      colors: ['#ffb93d', '#863820', '#ffe194'], params: { count: 5, gauge: 0.56, travel: 3, recoil: 0, flare: 1.45 }, pitch: 0.8 },
  },
  build, reduced: build,
});
