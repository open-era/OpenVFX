import { defineEffect } from '../../core/index.ts';
import { cutIce, frozenPocket } from '../../shapes/trapped-bubble-streak.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ice.trapped-bubble-streak',
  title: 'Bubble streak fading in ice',
  category: 'ice',
  use: 'Play across a frozen surface as a line of air pockets sealed in the ice fades from its fine end back to its source.',
  find: {
    en: ['bubble streak fading in ice', 'trapped air in solid ice', 'frozen bubble trail', 'air pockets fading under ice'],
    zh: ['冰中气泡逐渐消失', '冰层里的气泡串', '冰封气泡痕迹', '冰里困住的空气'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.8,
  extent: 2.15,
  extentMax: 2.85,
  kind: 'bubbles',
  objects: ['ice'],
  elemental: true,
  params: {
    length: { default: 2.9, min: 2.2, max: 3.8, about: 'Distance in units from the largest pocket to the fine end.' },
    thickness: { default: 0.87, min: 0.7, max: 1.16, about: 'Half-height of the surrounding ice before the edges are cut.' },
    count: { default: 10, min: 6, max: 14, about: 'Number of air pockets along the seam.' },
    radius: { default: 0.24, min: 0.15, max: 0.31, about: 'Size of the largest bubble before tapering along the seam.' },
    bend: { default: 0.19, min: 0.04, max: 0.32, about: 'Height of the bow in the frozen line, in units.' },
    rim: { default: 0.19, min: 0.1, max: 0.34, about: 'Thickness of each reflective lip as a fraction of the pocket size.' },
    linger: { default: 0.37, min: 0.22, max: 0.52, about: 'Fraction of the play before the thin end starts to disappear.' },
  },
  variants: {
    glacier: {
      about: 'Large, widely spaced lenses lie deep in a thick blue glacier.',
      colors: ['#55c8ff', '#164487', '#9defff', '#f1ffff'], params: { count: 6, thickness: 1.15, radius: 0.31, linger: 0.52 },
    },
    hairline: {
      about: 'A long, nearly straight thread of fine air pinholes vanishes quickly.',
      speed: 1.3, params: { count: 14, radius: 0.15, length: 3.8, bend: 0.04, thickness: 0.71, linger: 0.23 },
    },
    amber: {
      about: 'A short arch of thick-rimmed air beads preserved in golden ice.',
      colors: ['#ffb741', '#aa4a20', '#ffdb72', '#fff8dc'], params: { length: 2.2, bend: 0.32, count: 7, rim: 0.32 },
    },
    riverIce: {
      about: 'A broad green-blue sheet of river ice holds a dense stream of small trapped bubbles.',
      colors: ['#57e6b4', '#155e63', '#c9ffe2', '#f6fffb'],
      speed: 1.05,
      params: { length: 3.3, thickness: 0.95, count: 12, radius: 0.22, bend: 0.16, rim: 0.16, linger: 0.46 },
    },
  },
  build(fx) {
    const { length, thickness, count, radius, bend, rim, linger } = fx.p as Record<
      'length' | 'thickness' | 'count' | 'radius' | 'bend' | 'rim' | 'linger', number>;
    const flat = fx.look.solid > 0 ? 1 : 0;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const phase = fx.rand.next();
    const slope = 0.26 + 0.09 * phase;
    const dx = Math.cos(slope), dy = Math.sin(slope);
    const half = length * 0.5 + 0.66;
    const yAt = (s: number) => bend * (Math.sin(Math.PI * s) - 0.44) + 0.025 * Math.sin(11 * s + phase * 5);
    const point = (s: number, y: number): [number, number] => {
      const x = (s - 0.5) * length;
      return [k * (dx * x - dy * y), k * (dy * x + dx * y)];
    };
    const end = (s: number) => linger + 0.15 + (0.68 - linger) * (1 - s);
    const iceAge = (u: number) => smooth((u - linger - 0.1) / (0.88 - linger));
    fx.shape(cutIce, {
      name: 'ice', dur: 1.8, size: [half * k, thickness * k], rot: slope,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => flat ? smooth((0.96 - u) / 0.14) : smooth(u / 0.08) * (1 - iceAge(u)),
      p: { flat, phase, bevel: 0.15, front: u => 1.2 - 2.4 * iceAge(u) },
    });
    fx.ribbon({
      name: 'seam', dur: 1.8, path: s => point(s, yAt(s)),
      color: ['accent', 'primary', 'accent'], width: u => radius * k * 0.36 * smooth(u / 0.08) * smooth((0.83 - u) / 0.19),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.6), head: u => 1 - smooth((u - linger) / (0.83 - linger)),
      alpha: flat ? 1 : 0.52,
    });
    // Each lens stays on its own inclusion. Only its reflection, opacity and
    // apparent radius change as the frost overtakes it from right to left.
    const spacing = length / (n - 1);
    const pocket = radius / (1 + 2.2 * (radius / spacing) ** 4) ** 0.25;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const s = t * (1.28 - 0.28 * t);
      const jitter = (fx.rand.next() - 0.5) * pocket;
      const pos = point(s, yAt(s) + jitter * 0.65);
      const r = k * pocket * (1 - 0.51 * s) * (i % 3 === 1 ? 0.66 : 1) * (0.9 + fx.rand.next() * 0.2);
      const dur = end(s) * 1.8;
      const show = (u: number) => smooth(u * dur / 0.14) * smooth((1 - u) * dur / 0.27);
      const size = (u: number) => r * (flat ? show(u) : 0.68 + 0.32 * show(u));
      fx.shape(frozenPocket, {
        name: 'bubbles', pos, dur, size: [size, u => 0.91 * size(u)],
        color: 'accent', color2: 'secondary', color3: 'core', alpha: flat ? 1 : show,
        p: { flat, rim, gleam: u => 0.55 + 0.45 * smooth(1 - Math.abs(u * dur - 0.18 - s * 0.28) / 0.26) },
      });
    }
    fx.sound('sparkle', { at: 0.08, volume: 0.28 });
  },
});
