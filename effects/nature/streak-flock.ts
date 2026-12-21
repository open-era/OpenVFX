import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';

const duration = 2.45;
const smooth = (t: number) => ease.smooth(clamp01(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Perspective along the flight axis. The same projection locates the little
// shells of loose light released where each pair of streamers meets.
function project(x: number, y: number, z: number): [number, number] {
  const k = 7 / (7 + z);
  return [x * k, y * k];
}

function build(fx: Fx) {
  const { pairs, span, spacing, fan, width, gather, beats, climb } = fx.p as
    Record<'pairs' | 'span' | 'spacing' | 'fan' | 'width' | 'gather' | 'beats' | 'climb', number>;
  const calm = fx.reduced;
  const scale = Math.pow(fx.intensity, 0.17);
  const rows = Math.round(pairs);
  const bank = fx.rand.range(-0.22, 0.22);
  for (let i = rows * 2; i >= 0; --i) {
    const row = Math.ceil(i / 2);
    const side = i === 0 ? 0 : i % 2 ? -1 : 1;
    const lane = side * row;
    const start = 0.022 * row + fx.rand.range(0, 0.025);
    const dur = duration - 0.14 - start - 0.035 * (rows - row);
    const join = gather + row * 0.026;
    const depth = row * 0.26 + fx.rand.range(-0.1, 0.1);
    const x = lane * spacing + fx.rand.range(-0.055, 0.055);
    const y = 0.42 - 0.59 * row + fx.rand.range(-0.08, 0.08);
    const radius = span * scale * (row ? 0.79 - row * 0.035 : 1) * fx.rand.range(0.95, 1.05);
    const phase = fx.rand.range(-0.68, 0.68) + row * 0.74;
    const twist = fx.rand.range(-0.38, 0.38);
    const opening = (u: number) => smooth((u - join + 0.085) / 0.19);
    const flight = (u: number) => clamp01((u - join) / (1 - join));
    const flap = (u: number) => calm ? 0.38 : Math.sin(phase + flight(u) * beats * TAU);
    const leave = (u: number) => smooth((1 - u) / 0.185);
    const size = (u: number) => radius * opening(u) * leave(u);
    const center = (u: number): Vec3 => {
      const f = flight(u);
      const d = calm ? 0.28 * f : f;
      return [x + d * (bank + lane * 0.14), y + climb * d + (calm ? 0 : 0.06 * f * flap(u)), depth + 1.5 * d * d];
    };

    // Each streak starts at its own depth. Its head reaches the breast first;
    // the two tails draw in and swing outwards to become the flight feathers.
    for (const wing of [-1, 1]) {
      fx.ribbon({
        name: wing < 0 ? 'leftWings' : 'rightWings', at: start, dur, segments: 20,
        path: (s, u) => {
          const q = 1 - s;
          const p = clamp01(u / join);
          const front = calm ? 0.27 + 0.73 * p : 1 - (1 - p) ** 1.45;
          const t = front * (1 - q * (calm ? 0.65 : 0.91));
          const arc = Math.sin(Math.PI * t);
          const spread = (calm ? 0.5 : 1) * (1 - t);
          const ax = x + spread * (lane * fan / rows + wing * spacing * (0.32 + 0.1 * arc) + twist * 0.35 * arc) - bank * arc;
          const ay = y - spread * (3.13 + y - 0.14 * wing * side);
          const az = depth + spread * (1.25 + wing * 0.28) + twist * arc;
          const [cx, cy, cz] = center(u);
          const beat = flap(u);
          const r = radius * leave(u);
          const bx = cx + wing * q * r * (0.92 + 0.1 * beat);
          const by = cy + r * (0.35 * Math.sin(Math.PI * q) - 0.36 * q + 0.26 * q * beat + wing * q * twist * 0.29);
          const bz = cz + r * q * (0.7 * beat + wing * 0.25);
          const open = opening(u);
          return project(mix(ax, bx, open), mix(ay, by, open), mix(az, bz, open));
        },
        width: u => mix(width * scale * smooth(u / 0.085), radius * 0.31, opening(u)) * leave(u),
        taper: s => Math.pow(s, 0.74) * (1.28 + 0.58 * Math.sin(3.8 * s)),
        color: wing === -1 ? ['secondary', 'secondary', 'primary', 'core'] : ['accent', 'accent', 'primary', 'core'], glow: 0.38,
      });
      fx.ribbon({
        name: 'tails', at: start, dur, segments: 6,
        path: (s, u) => {
          const [cx, cy, cz] = center(u);
          const r = size(u) * (1 - s);
          return project(cx + wing * 0.24 * r, cy - 0.62 * r, cz + r * 0.15);
        },
        width: u => 0.18 * size(u), taper: s => s * (2 - s), color: ['secondary', 'accent'], glow: 0.18,
      });
    }
    fx.ribbon({
      name: 'bodies', at: start, dur, segments: 12,
      path: (s, u) => {
        const [cx, cy, cz] = center(u);
        const r = size(u);
        return project(cx + bank * r * s * 0.28, cy + (s * 0.87 - 0.48) * r, cz - s * 0.14 * r);
      },
      width: u => size(u) * 0.23, taper: s => Math.pow(Math.sin(Math.PI * s), 0.62),
      color: ['secondary', 'primary', 'core', 'accent'], glow: 0.22,
    });
    const [px, py] = project(x, y, depth);
    fx.field({
      name: 'glints', at: start + join * dur, sprite: 'spark', count: Math.round(8 * fx.intensity),
      from3d: { shape: 'sphere', at: [px, py, depth], r: 0.18 * radius },
      speed: calm ? 0.36 : [0.52, 1.85], drag: 1.8, gravity: 0.65, life: [0.26, 0.58],
      size: [0.055 * scale, 0.091 * scale], sizeOver: u => (1 - u) * (1 - u), color: ['core', 'accent', 'secondary'], glow: 0.48,
    });
  }
  fx.sound('whoosh', { at: 0.05, pitch: 1.25, volume: 0.34 });
  fx.sound('sparkle', { at: gather * (duration - 0.14 - 0.035 * rows), pitch: 1.15, volume: 0.31 });
}

export default defineEffect({
  id: 'nature.streak-flock', title: 'Light trails merge into a flock', category: 'nature',
  use: 'Place at the point where rising streaks of light pair up and turn into birds flying away in a V.',
  find: {
    en: ['streaking trails merging into flock', 'light streaks turn into birds', 'paired ribbons become wings', 'converging trails form flying swallows'],
    zh: ['流光汇聚成鸟群', '光轨化作飞鸟', '光带变成翅膀', '燕群列队飞走'],
  },
  events: ['jump', 'dash'], timing: 'once', duration, extent: 3.1, extentMax: 4.35,
  kind: 'flock', objects: [], elemental: true,
  params: {
    pairs: { default: 2, min: 1, max: 3, about: 'Pairs of birds following the leader.' },
    span: { default: 0.79, min: 0.58, max: 0.94, about: 'Reach of each wing on the leading bird.' },
    spacing: { default: 0.94, min: 0.76, max: 1.13, about: 'Horizontal spacing between ranks in the V.' },
    fan: { default: 0.61, min: 0.14, max: 1.04, about: 'How far the outer streams curve in from the sides.' },
    width: { default: 0.143, min: 0.066, max: 0.19, about: 'Width of each incoming streak before it becomes a wing.' },
    gather: { default: 0.41, min: 0.31, max: 0.53, about: 'Fraction of the flight before the first pair merges.' },
    beats: { default: 2.25, min: 1, max: 3.7, about: 'Wing beats after the flock forms.' },
    climb: { default: 2.09, min: 1.1, max: 2.95, about: 'Distance the birds climb after leaving the meeting point.' },
  },
  variants: {
    swifts: { about: 'A fast tight flight of seven little birds from thin silver-blue streaks.', colors: ['#53cdff', '#495ae0', '#a1fff4'], speed: 1.2, params: { pairs: 3, span: 0.61, spacing: 0.77, beats: 3.6, width: 0.07 } },
    sunbirds: { about: 'Three broad golden birds glide slowly out of thick light.', colors: ['#ffae38', '#d74331', '#fff49c'], params: { pairs: 1, span: 0.94, spacing: 1.13, beats: 1.1, width: 0.15, gather: 0.32 } },
    aurora: { about: 'Wide violet and green streamers linger before a steep ascent.', colors: ['#64ffd4', '#6938f5', '#fa92ff'], params: { fan: 1.04, gather: 0.52, climb: 2.95, width: 0.13 } },
  },
  build, reduced: build,
});
