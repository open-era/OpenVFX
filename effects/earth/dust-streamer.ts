import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Control = 'span' | 'curl' | 'thickness' | 'linger' | 'count' | 'scatter' | 'grain';

const LIFT = 1.45;

function streamer(fx: Fx<Control>, calm: boolean) {
  const p = fx.p;
  const motion = calm ? 0.28 : 1;
  const scale = Math.sqrt(fx.intensity);
  const soft = fx.look.edge;
  const speed = motion * p.scatter;
  const height = (s: number) => p.curl * (0.73 * Math.sin(TAU * (1.17 * s - 0.13)) + 0.72 * (s - 0.5));
  const depth = (s: number) => p.curl * 0.92 * Math.cos(TAU * (1.17 * s - 0.13));
  const point = (s: number): [number, number] => [p.span * (s - 0.5), LIFT + height(s)];
  const point3 = (s: number): [number, number, number] => [p.span * (s - 0.5), LIFT + height(s), depth(s)];

  // Adjacent wisps overlap along a 3D curling helix until the narrow joins wear away and separate in depth.
  const cuts = [0, 0.17, 0.29, 0.5, 0.65, 0.76, 0.92, 1];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i]!, b = cuts[i + 1]!;
    const at = 0.34 * a * motion;
    const side = i % 2 === 0 ? 1 : -1;
    const hold = p.linger * (0.78 + 0.2 * b + 0.08 * side);
    const width = p.thickness * scale * (0.76 + 0.23 * Math.sin(Math.PI * a));
    fx.ribbon({
      name: 'streamer', at, dur: hold + 0.42, segments: 18,
      path: (s, u) => {
        const t = a + (b - a) * (s + (s - 0.5) * (0.35 - 1.23 * u * u));
        const [x, y, z] = point3(t);
        return [x + speed * u * 0.22, y + side * speed * u * u * 0.55, z + side * speed * u * u * 0.68];
      },
      taper: s => Math.sin(Math.PI * s) ** 0.58 * (1 + 0.13 * Math.sin(15 * s + i)),
      width: keys([0, 0], [0.16, width], [0.52, width * 0.76], [1, 0]),
      color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
    const pa = point3(a), pb = point3(b);
    const mid: [number, number, number] = [(pa[0] + pb[0]) * 0.5, (pa[1] + pb[1]) * 0.5, (pa[2] + pb[2]) * 0.5];
    const spanR = Math.max(0.24, Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) * 0.52);
    const from = { shape: 'line', from: point(a), to: point(b) } as const;
    const puff = width * (0.82 + 0.71 * soft);
    fx.sprites({
      name: 'powder', at: at * 0.82, from, count: 6 * fx.intensity, emit: 0.15,
      flight: { from3d: { shape: 'sphere', at: mid, r: spanR }, tilt: 0.4, dragZ: 0.8, flowZ: 0.14 * side },
      sprite: 'puff', size: [0.56 * puff, puff], rot: [-0.55, 0.55], aspect: [1, 1.65],
      life: [hold + 0.47, hold + 1.05], dir: side * 0.88, spread: 1.7,
      speed: [0.23 * speed, 0.68 * speed], drag: 0.8, gravity: -0.12 * motion,
      color: ['secondary', 'primary', 'secondary'], glow: 0, alpha: 0.68,
      sizeOver: keys([0, 0.28], [0.31, 1], [0.65, 1.08], [1, 0]), alphaOver: fade(0.13, 0.48),
    });
    const grain = p.grain * scale * (1 + 0.92 * soft);
    fx.sprites({
      name: 'grains', at: at + hold * 0.42, from, count: p.count * fx.intensity, emit: 0.33,
      flight: { from3d: { shape: 'sphere', at: mid, r: spanR }, tilt: 0.55, dragZ: 1.25, flowZ: 0.18 * side },
      sprite: 'mote', size: [grain * 0.55, grain], life: [1.03, 1.74],
      dir: side * 0.98, spread: 3.4, speed: [0.24 * speed, 1.35 * speed],
      drag: 1.25, gravity: 0.59 * motion, color: ['accent', 'accent', 'primary'], glow: 0.14,
      sizeOver: keys([0, 0], [0.14, 1], [0.56, 0.91], [1, 0]), alphaOver: fade(0.08, 0.32),
    });
  }
  fx.sound('whoosh', { volume: 0.26, pitch: 0.77 });
}

export default defineEffect({
  id: 'earth.dust-streamer',
  title: 'Lingering dust streamer breaking apart',
  category: 'earth',
  use: 'Centre on the wake of a dash to leave a curling band of dust that separates into wisps and settling grains.',
  find: {
    en: ['lingering dust streamer breaking apart', 'dispersing sand ribbon', 'crumbling dust trail'],
    zh: ['逐渐散开的尘带', '飘散的沙尘尾迹', '残留尘埃散落'],
  },
  events: ['dash'], timing: 'once', duration: 2.96,
  extent: 3.36, extentMax: 4.45, center: [0.29, 1.45],
  kind: 'trail', objects: [],
  params: {
    span: { default: 5.1, min: 3.4, max: 6.1, about: 'Length of the suspended dust trail.' },
    curl: { default: 0.82, min: 0.23, max: 1.46, about: 'Height of the bend in the streamer.' },
    thickness: { default: 0.38, min: 0.24, max: 0.53, about: 'Width of each overlapping wisp.' },
    linger: { default: 0.84, min: 0.46, max: 1.23, about: 'Seconds the dust clings together before dispersing.' },
    count: { default: 13, min: 6, max: 22, about: 'Loose grains shed by each segment.' },
    scatter: { default: 1.12, min: 0.55, max: 1.62, about: 'Speed of the separating clumps and grains.' },
    grain: { default: 0.092, min: 0.06, max: 0.125, about: 'Radius of the largest loose grains.' },
  },
  variants: {
    desert: { about: 'A low amber sand trail lingers behind a desert racer.', colors: ['#e8a750', '#a55632', '#ffda89'], params: { curl: 0.32, span: 6, linger: 1.2, count: 20 } },
    ash: { about: 'Heavy grey fragments drop from a short thick cloud of volcanic ash.', colors: ['#9999ac', '#51495f', '#ffd5b2'], gravity: 1.6, params: { span: 3.7, thickness: 0.51, grain: 0.105, count: 9 } },
    frost: { about: 'A thin blue powder wake breaks into ice crystals after a fast turn.', colors: ['#75dbed', '#4986cc', '#dfedff'], params: { curl: 1.38, thickness: 0.25, scatter: 1.55, linger: 0.5 }, parts: { grains: {} } },
    ghost: {
      about: 'A pale grey spirit ribbon hovers like silk threads and trails a soft drifting wake of grey dust.',
      colors: ['#b3b9bf', '#646a70', '#e6ebee'],
      glow: 1.4,
      gravity: 0.25,
      speed: 0.85,
      params: { span: 4.8, curl: 1.28, thickness: 0.27, linger: 1.2, count: 22, scatter: 0.62, grain: 0.09 },
      parts: { streamer: { size: 1.05 }, powder: { opacity: 1, size: 1.15 }, grains: { colors: ['#a7adb2', '#878d93', '#cfd4d8'], size: 1.15 } },
    },
    windSwept: {
      about: 'A light wind-swept dust trail curls tight behind a turning vane and streams off to one side.',
      colors: ['#c9b48a', '#8b7658', '#f2e6c9'],
      wind: 2.8,
      gravity: 0.28,
      glow: 0.15,
      speed: 1.08,
      params: { span: 4.4, curl: 1.44, thickness: 0.3, linger: 0.72, count: 16, scatter: 1.36, grain: 0.075 },
    },
  },
  build(fx) { streamer(fx, false); },
  reduced(fx) { streamer(fx, true); },
});
