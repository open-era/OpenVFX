import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { joiningDot } from '../../shapes/joining-dot.ts';

type Param = 'count' | 'length' | 'radius' | 'spread' | 'width' | 'joinTime' | 'halo';

const duration = 1.6;

function join(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count);
  const soft = fx.look.edge > 0.2;
  const weight = Math.sqrt(fx.intensity);
  const radius = Math.min(p.radius * weight, 0.37 * p.length / (count - 1));
  const finish = (u: number) => ease.smooth(clamp01((0.92 - u) / 0.16));
  const start = 0.26;

  // The stroke curves smoothly through depth and reaches each dot just as it arrives on the line.
  const lineZ = (s: number): number => 0.22 * p.length * (Math.sin(Math.PI * s) - 0.5);
  const stroke = {
    dur: duration * 0.92, segments: 16, taper: () => 1,
    path: (s: number): Vec3 => [(s - 0.5) * p.length, 0, lineZ(s)],
    head: (u: number) => calm ? 1 : clamp01((u * 0.92 - start) / p.joinTime),
  };
  const width = (u: number) => Math.min(p.width * weight, radius * 0.94) * finish(u * 0.92) *
    ease.out(clamp01((u * 0.92 - start) / (calm ? 0.24 : 0.06)));
  fx.ribbon({
    ...stroke, name: 'radiance', color: 'secondary', glow: 0.65,
    width: u => width(u) * (soft ? 2.2 : 1.6), alpha: soft ? 0.4 : 1,
  });
  fx.ribbon({
    ...stroke, name: 'line', color: ['primary', 'core', 'primary'], glow: 0.55, width,
  });

  const side = fx.rand.range(-1, 1) > 0 ? 1 : -1;
  for (let i = 0; i < count; i++) {
    const s = i / (count - 1);
    const x = (s - 0.5) * p.length;
    const y = side * (i % 2 ? -1 : 1) * p.spread * fx.rand.range(0.33, 1);
    const bend = fx.rand.range(-0.24, 0.24) * p.spread * Math.sin(Math.PI * s);
    const z = side * (i % 3 === 0 ? 1 : -1) * p.spread * fx.rand.range(0.28, 0.72);
    const bendZ = fx.rand.range(-0.24, 0.24) * p.spread * Math.sin(Math.PI * s);
    const arrival = start + p.joinTime * s;
    const pos = (u: number): Vec3 => {
      const t = calm ? 0 : ease.smooth(clamp01((arrival - u) / 0.23));
      return [
        x + bend * Math.sin(Math.PI * t),
        y * t,
        lineZ(s) + z * t + bendZ * Math.sin(Math.PI * t),
      ];
    };
    const size = (u: number) => {
      const swell = calm ? 0 : ease.smooth(clamp01(1 - Math.abs(u - arrival) / 0.1));
      return radius * (1 + 0.33 * swell) * ease.out(clamp01(u / 0.12)) * finish(u);
    };
    const box = soft ? p.halo : 2;
    fx.shape(joiningDot, {
      name: 'dots', dur: duration, pos, size: u => size(u) * box,
      color: i % 2 ? 'accent' : 'primary', color2: 'core', color3: 'secondary', glow: 0.38,
      p: { radius: 1 / box, spread: soft ? 0.37 : 0.5 + 0.057 * p.halo },
    });
  }
  fx.sound('sweep', { volume: 0.22, pitch: 1.25, at: 0.08 });
  fx.sound('sparkle', { volume: 0.34, at: (start + p.joinTime) * duration });
}

export default defineEffect({
  id: 'light.joining-dots',
  title: 'Glowing dots joining into a line',
  category: 'light',
  use: 'Centre this on a completed puzzle row to draw scattered points of light into a single luminous line.',
  find: {
    en: ['glowing dots joining into line', 'connect the dots', 'align light points', 'line of luminous beads'],
    zh: ['发光点连成线', '光点汇聚成一条线', '连接光点'],
  },
  events: ['combo', 'achievement'],
  timing: 'once',
  duration,
  extent: 2.5,
  extentMax: 3.25,
  kind: 'trace',
  objects: [],
  params: {
    count: { default: 8, min: 4, max: 12, about: 'Number of glowing dots in the row.' },
    length: { default: 4, min: 2.8, max: 5.2, about: 'Distance between the two end dots.' },
    radius: { default: 0.17, min: 0.09, max: 0.21, about: 'Dot radius, limited by the spacing of the row.' },
    spread: { default: 1.45, min: 0, max: 1.9, about: 'Starting height above and below the line, or 0 for aligned dots.' },
    width: { default: 0.085, min: 0.044, max: 0.16, about: 'Thickness of the connecting stroke.' },
    joinTime: { default: 0.36, min: 0.17, max: 0.48, about: 'Fraction of the play between the first and last joins.' },
    halo: { default: 3.8, min: 2.2, max: 5, about: 'Size of the light around each dot relative to its radius.' },
  },
  variants: {
    connectDots: {
      about: 'A bright line connects a row of stationary dots one by one.',
      params: { spread: 0, count: 6, width: 0.13, joinTime: 0.48 },
    },
    goldenChain: {
      about: 'Four large golden lights lock together for a short combo.',
      colors: ['#ffd052', '#ef7428', '#fff29b'], params: { count: 4, radius: 0.2, length: 3, joinTime: 0.22 },
    },
    starThread: {
      about: 'Many small stars gather along a fine violet thread.',
      colors: ['#af88ff', '#6543df', '#77e6ff'], params: { count: 12, radius: 0.1, width: 0.05, spread: 1.8 },
    },
    rainbowShrink: {
      about: 'Wide rainbow light collapses inward into a single luminous line.',
      colors: ['#ff4785', '#24d8ff', '#ffe042', '#b4ff66'], glow: 1.3,
      params: { count: 12, length: 4.8, radius: 0.19, spread: 1.9, width: 0.08, joinTime: 0.17, halo: 4.8 },
    },
    beadRewind: {
      about: 'Scattered turquoise and coral beads rewind onto a fine thread from left to right.',
      colors: ['#12bdb5', '#243060', '#fb584d', '#c3b4a8'], glow: 0.18,
      params: { count: 8, length: 3.8, radius: 0.21, spread: 1.9, width: 0.075, joinTime: 0.47, halo: 2.2 },
      parts: { radiance: { off: true } },
    },
    stitchDots: {
      about: 'A neat row of warm glowing stitch dots linked by a fine luminous thread.',
      colors: ['#d97706', '#f59e0b', '#fb7185', '#fff7ed'], glow: 0.85,
      params: { count: 11, length: 4.6, radius: 0.11, spread: 0, width: 0.044, joinTime: 0.46, halo: 2.4 },
      parts: { radiance: { off: true } },
    },
    sortingBins: {
      about: 'Scattered solid parts fly in from high and low and drop into a row of separate slots.',
      colors: ['#ff5a36', '#3a2a6a', '#2fb7ff', '#fff2cc'], glow: 0.2,
      params: { count: 10, length: 4.8, radius: 0.16, spread: 1.9, joinTime: 0.36, halo: 2.2 },
      parts: { line: { off: true }, radiance: { off: true } },
    },
    glitterBands: {
      about: 'Fine glittering grains shiver in two wide bands and snap into a bright sparkling line.',
      colors: ['#ffd166', '#5ce1ff', '#ffffff', '#ff7ad9'], glow: 1.9, saturation: 1.5,
      params: { count: 12, length: 4.8, radius: 0.1, spread: 1.9, width: 0.06, joinTime: 0.46, halo: 3.0 },
      parts: { radiance: { off: true }, dots: { size: 0.8 } },
    },
    sugarCrystals: {
      about: 'Glittering pastel sugar-crystal diamonds fly in and link into one sparkling crystal chain.',
      colors: ['#d8f7ff', '#ffbfe8', '#fff0a8'], glow: 2.2, saturation: 1.4, brightness: 1.05,
      params: { count: 10, length: 4.6, radius: 0.17, spread: 1.9, width: 0.05, joinTime: 0.42, halo: 4.6 },
      parts: { radiance: { off: true }, dots: { size: 1.0, sprite: 'diamond' } },
    },
  },
  build: fx => join(fx, false),
  reduced: fx => join(fx, true),
});
