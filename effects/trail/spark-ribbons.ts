import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Params = 'count' | 'reach' | 'spread' | 'curl' | 'width' | 'stretch' | 'sparkSize' | 'embers';

function sweep(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const count = Math.round(p.count);
  const k = Math.sqrt(fx.intensity);
  const weight = k * (fx.look.theme.pixel > 0 ? 1.16 : 1);
  const phase = (fx.rand.next() - 0.5) * 0.8;
  const paints: readonly (readonly Role[])[] = [
    ['secondary', 'primary', 'primary', 'core'],
    ['secondary', 'secondary', 'accent', 'core'],
    ['primary', 'accent', 'accent', 'core'],
  ];

  for (let i = 0; i < count; i++) {
    const lane = 2 * i / (count - 1) - 1;
    const fan = Math.min(1, p.spread / 1.1);
    const lead = 1 - 0.19 * fan * Math.abs(lane) + 0.05 * (fx.rand.next() - 0.5);
    const at = 0.055 * Math.abs(lane) + 0.033 * fx.rand.next();
    const dur = 0.77 + 0.07 * fx.rand.next();
    const reach = p.reach * lead;
    const bend = p.curl * (calm ? 0.45 : 1);
    const width = weight * p.width * (1 - 0.3 * Math.abs(lane));
    const size = weight * p.sparkSize * (0.85 + 0.3 * fx.rand.next());
    const paint = paints[i % paints.length]!;
    const path = (t: number): [number, number] => [
      reach * t,
      lane * p.spread * (0.14 + 0.86 * ease.out(t)) +
        bend * Math.sin(TAU * t + phase + lane * 0.6) * Math.sin(Math.PI * t),
    ];
    // The spark leads. The back first follows it closely, then slips and catches up again.
    const front = (u: number): number => calm ? 0.65 + 0.08 * u : ease.out(Math.min(1, 1.1 * u));
    const length = keys([0, 0.005], [0.12, 0.04], [0.48, p.stretch], [0.64, p.stretch], [0.96, 0], [1, 0]);
    const strand = (s: number, u: number): [number, number] => {
      const h = front(u);
      return path(h - (1 - s) * Math.min(h, calm ? p.stretch * 0.8 : length(u)));
    };
    const swell = keys([0, 0], [0.12, 0.18], [0.37, 1], [0.64, 0.9], [0.93, 0], [1, 0]);
    const taper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.62) * (0.82 + 0.18 * Math.cos(TAU * (s - 0.42)));
    fx.ribbon({
      name: 'ribbons', at, dur, path: strand, segments: 24, color: paint, glow: 0.65,
      width: u => width * swell(u), taper,
    });
    fx.ribbon({
      name: 'filaments', at, dur, path: strand, segments: 24, color: ['accent', 'core'], glow: 0.95,
      width: u => width * 0.32 * swell(u), taper: s => s,
    });

    // Two pointed rays keep the glint centred exactly on the advancing tip, even in wind.
    const glint = keys([0, 0], [0.085, 1.3], [0.22, 0.86], [0.49, 1.15], [0.71, 0.82], [0.92, 0], [1, 0]);
    for (const across of [false, true]) {
      fx.ribbon({
        name: 'sparks', at, dur, segments: 2, glow: 1, color: [paint[1]!, 'core', paint[2]!],
        width: u => size * glint(u) * (across ? 0.66 : 1), taper: s => 1 - Math.abs(2 * s - 1),
        path(s, u) {
          const h = front(u);
          const [x, y] = path(h);
          const [nx, ny] = path(h + 0.001);
          const angle = Math.atan2(ny - y, nx - x) + (across ? Math.PI / 2 : 0);
          const d = (2 * s - 1) * glint(u) * size * (across ? 1.55 : 1.9);
          return [x + d * Math.cos(angle), y + d * Math.sin(angle)];
        },
      });
    }
    for (const moment of [0.19, 0.5]) {
      const [x, y] = path(front(moment));
      fx.sprites({
        name: 'embers', at: at + moment * dur, emit: 0.055, life: [0.2, 0.38],
        count: p.embers * fx.intensity, from: { shape: 'line', from: [x - 0.09, y], to: [x + 0.09, y] },
        dir: 0, spread: 1.28, speed: calm ? [0.15, 0.5] : [0.65, 2.4], gravity: -0.9, drag: 2,
        sprite: 'spark', size: [size * 0.35, size * 0.62], aspect: [1.2, 2.6], sizeOver: fall(0.15),
        color: ['core', paint[2]!, 'secondary'], glow: 0.82,
      });
    }
  }
  fx.sound('sparkle', { pitch: 1.22, volume: 0.67 });
  fx.sound('whoosh', { at: 0.13, pitch: 1.16, volume: 0.52 });
}

export default defineEffect({
  id: 'trail.spark-ribbons', title: 'Spark ribbons', category: 'trail',
  use: 'Play at the start of a dash or wand flick to stretch a fan of sparks into bright curling ribbons along +x.',
  find: {
    en: ['sparks stretch into bright ribbons', 'spark ribbon trail', 'glittering streamer fan', 'curling light streaks'],
    zh: ['火花拉成长光带', '星火飘带', '闪光拖尾', '弯曲光丝'],
  },
  events: ['dash', 'projectile.fire'], timing: 'once', duration: 1, elemental: true,
  kind: 'trail', objects: [], center: [1.95, 0], extent: 2.35, extentMax: 3.25,
  params: {
    count: { default: 5, min: 2, max: 7, about: 'How many separate sparks unfurl into ribbons.' },
    reach: { default: 4, min: 2.8, max: 4.8, about: 'How far the leading spark travels along the sweep.' },
    spread: { default: 1.25, min: 0.18, max: 1.65, about: 'Half the distance between the two outer trails at the end.' },
    curl: { default: 0.55, min: 0.1, max: 1, about: 'Depth of the S bend in the travelling light.' },
    width: { default: 0.32, min: 0.14, max: 0.42, about: 'Full width of the central band of light.' },
    stretch: { default: 0.6, min: 0.28, max: 0.88, about: 'Fraction of the path left glowing behind each spark at full stretch.' },
    sparkSize: { default: 0.135, min: 0.08, max: 0.2, about: 'Size of the star points and the flecks they shed.' },
    embers: { default: 4, min: 1, max: 8, about: 'Loose embers shed at each of two points on a trail.' },
  },
  variants: {
    dragonTail: {
      about: 'A tight fiery braid whips like a dragon tail and scatters golden sparks behind it.',
      colors: ['#ff6818', '#bb163b', '#ffca32', '#fffbc2'],
      params: { count: 3, spread: 0.23, curl: 0.96, stretch: 0.85, width: 0.35, embers: 7 },
    },
    frostFan: {
      about: 'A wide comb of fine icy streaks for a fast frost volley.',
      colors: ['#37dcff', '#4254ca', '#adfcff'], speed: 1.32,
      params: { count: 7, spread: 1.6, curl: 0.14, width: 0.15, stretch: 0.43 },
    },
    twinSilk: {
      about: 'Two slow violet streamers with broad folds for a graceful wand flourish.',
      colors: ['#ad65ff', '#5838bf', '#ff96d6'], speed: 0.76,
      params: { count: 2, spread: 0.7, width: 0.36, curl: 0.72, embers: 2, stretch: 0.8 },
    },
    frostTrails: {
      about: 'Slow icy sparks drag long glowing frost trails across the screen and shed twinkling flecks.',
      colors: ['#7af0ff', '#2f6bff', '#d8fbff'], speed: 0.62, glow: 1.4,
      params: { count: 5, reach: 4.6, spread: 1.6, curl: 0.36, width: 0.27, stretch: 0.88, sparkSize: 0.18, embers: 8 },
    },
    starRibbon: {
      about: 'One bright star stretches into a long straight ribbon that swells and pulses as it sweeps across.',
      colors: ['#a98cff', '#6a3bf0', '#ffe27a', '#ffffff'], speed: 0.78, glow: 1.8, intensity: 2.8,
      params: { count: 2, reach: 4.6, spread: 0.18, curl: 0.1, width: 0.42, stretch: 0.88, sparkSize: 0.2, embers: 1 },
      parts: {
        sparks: { size: 1.6, glow: 1.6 },
        embers: { density: 0.3 },
      },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
