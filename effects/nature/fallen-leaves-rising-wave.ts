import { clamp01, defineEffect } from '../../core/index.ts';
import { windrowLeaf } from '../../shapes/windrow-leaf.ts';

const duration = 2.1;
const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};

export default defineEffect({
  id: 'nature.fallen-leaves-rising-wave', category: 'nature', title: 'Fallen leaves rising in a wave',
  use: 'Place at the middle of a leaf-strewn path when a gust or a passing runner lifts the litter from left to right.',
  find: {
    en: ['fallen leaves rising wave', 'wave of leaves', 'wind lifting autumn leaves', 'leaf litter swept up', 'gust through fallen leaves'],
    zh: ['落叶成浪', '落叶依次升起', '风卷落叶', '秋叶翻涌', '地上落叶被吹起'],
  },
  events: ['spawn'], timing: 'once', duration, kind: 'wave', objects: [], elemental: true,
  center: [0, 1.25], extent: 2.7, extentMax: 3.6,
  params: {
    count: { default: 12, min: 8, max: 14, about: 'Number of leaves lying across the path.' },
    span: { default: 3.7, min: 2.5, max: 4.7, about: 'Width of the strip of fallen leaves in units.' },
    height: { default: 2.65, min: 1.45, max: 3.45, about: 'Height in units reached by the crest of the gust.' },
    leafSize: { default: 0.37, min: 0.26, max: 0.44, about: 'Half-length of a foreground leaf including its stem.' },
    crossing: { default: 0.86, min: 0.48, max: 1.04, about: 'Seconds for the wave to cross the ground.' },
    curl: { default: 0.38, min: 0.12, max: 0.62, about: 'Radius of the rolling turn as the leaves lift.' },
    tumble: { default: 4.3, min: 1.5, max: 7.5, about: 'Angle each leaf tumbles through in radians.' },
  },
  variants: {
    russet: { about: 'Rust and amber leaves roll slowly up from a deep autumn drift.',
      colors: ['#ed7423', '#ad351a', '#ffcb3c', '#fff0b6'], params: { leafSize: 0.41, crossing: 1.03, count: 14, curl: 0.55 } },
    footstep: { about: 'A quick low ripple of scattered leaves for a passing foot.',
      params: { count: 11, span: 2.95, height: 1.5, crossing: 0.5, leafSize: 0.37 }, speed: 1.35 },
    updraft: { about: 'A tall, tight green wave that spins up in a sudden forest wind.',
      colors: ['#98da39', '#168660', '#e9fc72'], params: { height: 3.35, span: 2.7, tumble: 7.2, crossing: 0.61 } },
    downhill: { about: 'A low, wide wave of dry leaves rolls forward close to the ground like litter swept down a slope.',
      colors: ['#b8762a', '#5f4318', '#d9b35c', '#f7e9c0'],
      params: { count: 14, span: 4.7, height: 1.45, leafSize: 0.44, crossing: 1.04, curl: 0.12, tumble: 7.5 } },
    cabbageToss: { about: 'A quick low broom stroke flicks a heap of broad pale-green cabbage leaves up and forward.',
      colors: ['#7fae3c', '#3f6b1f', '#c6de7e', '#f2f6d8'],
      params: { count: 14, span: 3.1, height: 1.95, leafSize: 0.44, crossing: 0.52, curl: 0.3, tumble: 3.1 }, speed: 1.15 },
    hoveringDrop: {
      about: 'Leaves hang high in the air and then drop one after another to the ground, as suspended leaves released in sequence.',
      reverse: true, speed: 0.55,
      colors: ['#e9c46a', '#b07d3a', '#f5e7b8', '#fffdf0'],
      params: { count: 8, span: 2.7, height: 3.45, leafSize: 0.44, crossing: 0.96, curl: 0.14, tumble: 2.4 },
      parts: { gust: { off: true }, flecks: { off: true } },
    },
  },
  build(fx) {
    const { count, span, height, leafSize, crossing, curl, tumble } = fx.p as Record<
      'count' | 'span' | 'height' | 'leafSize' | 'crossing' | 'curl' | 'tumble', number>;
    const calm = fx.reduced;
    const lift = height * (calm ? 0.48 : 1);
    const roll = curl * (calm ? 0.4 : 1);
    const n = Math.round(count * Math.sqrt(fx.intensity));
    const flight = 1.84 - crossing;
    const start = 0.13;

    // The leading end skims the ground; the trailing end curls up behind it.
    for (let j = 0; j < 2; j++) {
      const dur = crossing + flight * 0.6;
      fx.ribbon({
        name: 'gust', at: start + 0.05 * j, dur, segments: 30, glow: 0.12,
        color: j ? ['secondary', 'primary'] : ['accent', 'core', 'primary'],
        width: u => leafSize * (j ? 0.11 : 0.19) * Math.sin(Math.PI * u),
        taper: s => Math.sin(Math.PI * s),
        path: (s, u) => {
          const t = u * dur;
          const front = Math.min(1, t / crossing);
          const tail = Math.max(0, (t - flight * 0.6) / crossing);
          const f = tail + s * (front - tail);
          const v = (t - f * crossing) / flight;
          const arc = Math.sin(Math.PI * s) * Math.sin(Math.PI * u);
          return [(f - 0.5) * span + roll * (Math.sin(8.7 * v) - (j ? 0.75 : 1.3) * arc),
            0.03 + j * 0.08 + lift * (j ? 0.62 : 0.88) * smooth(v / 0.74)];
        },
      });
    }

    // Stagger both ranks by distance, not drawing order, so the gust peels up a continuous carpet.
    for (let i = 0; i < n; i++) {
      const back = i % 2 === 0;
      const f = (i + fx.rand.range(0.12, 0.88)) / n;
      const x = span * (f - 0.5);
      const y = fx.rand.range(0.02, 0.15) + (back ? 0.62 * leafSize : 0);
      const delay = start + crossing * f + fx.rand.range(-0.035, 0.035);
      const air = flight * fx.rand.range(0.88, 1);
      const top = lift * fx.rand.range(0.84, 1.04) * (back ? 0.69 : 1);
      const turn = roll * fx.rand.range(0.66, 1.04);
      const angle = fx.rand.range(-0.32, 0.32) + (i % 3 ? 0 : Math.PI);
      const spin = tumble * fx.rand.range(0.74, 1.13) * (i % 4 < 2 ? 1 : -1) * (calm ? 0.22 : 1);
      const size = leafSize * fx.rand.range(0.85, 1.15) * (back ? 0.78 : 1.1);
      const phase = fx.rand.angle();
      const age = (u: number) => clamp01((u * duration - delay) / air);
      fx.shape(windrowLeaf, {
        name: back ? 'farLeaves' : 'nearLeaves', dur: duration, glow: 0,
        color: i % 3 === 0 ? 'accent' : 'primary', color2: i % 3 === 1 ? 'accent' : 'secondary', color3: 'core',
        size: u => size * smooth(u * 22) * (1 - smooth((age(u) - 0.64) / 0.36)),
        pos: u => {
          const v = age(u);
          return [x + turn * Math.sin(8.7 * v) + 0.12 * v * Math.cos(phase),
            y + top * smooth(v / 0.83) + 0.1 * v * Math.sin(phase + 8 * v)];
        },
        rot: u => angle + spin * smooth(age(u)) + 0.23 * Math.sin(phase + age(u) * 8),
        p: { bend: fx.rand.range(-0.22, 0.22), face: u => 0.51 + 0.49 * Math.abs(Math.sin(phase + spin * age(u))) },
      });
    }
    for (let j = 0; j < 5; j++) {
      const f = (j + 0.5) / 5;
      fx.sprites({
        name: 'flecks', at: start + crossing * f, count: count * fx.intensity * 0.24, emit: 0.1,
        sprite: 'shard', from: { shape: 'point', at: [(f - 0.5) * span, 0.08] },
        life: [0.25, 0.57], speed: [0.35, 1.25], dir: 1.1, spread: 1.4, gravity: -lift * 1.9, drag: 1.4,
        size: [leafSize * 0.1, leafSize * 0.24], sizeOver: u => 1 - u * u, aspect: 1.6,
        color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.sound('whoosh', { at: start, volume: 0.48 });
  },
});
