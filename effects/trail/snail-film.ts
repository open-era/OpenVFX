import { defineEffect, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';

function smooth(t: number) {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'trail.snail-film', category: 'trail', title: 'Fading snail trails',
  use: 'Place at the middle of a mat or paving stone to leave winding wet snail tracks that dry from the oldest end.',
  find: {
    en: ['fading snail trails on mat', 'snail slime trail', 'glistening slug tracks', 'wet streaks drying on the floor', 'silvery mucus trail'],
    zh: ['垫子上逐渐消失的蜗牛爬痕', '蜗牛黏液轨迹', '蛞蝓爬痕', '渐干的湿痕', '地面上的银色黏液'],
  },
  kind: 'trail', objects: [], events: ['water.splash'], timing: 'once', duration: 3.2,
  extent: 2.75, extentMax: 3.55,
  params: {
    count: { default: 2, min: 1, max: 3, about: 'Number of separate trails on the surface.' },
    length: { default: 4.8, min: 3.4, max: 6.2, about: 'Length of the longest track in ground units.' },
    width: { default: 0.4, min: 0.25, max: 0.56, about: 'Breadth of the wet film at its fullest.' },
    bend: { default: 0.52, min: 0.16, max: 0.76, about: 'Sideways reach of the meanders.' },
    turns: { default: 1.24, min: 0.65, max: 1.65, about: 'Number of broad waves along the main path.' },
    crawl: { default: 1.54, min: 1.1, max: 1.98, about: 'Seconds to deposit the longest trail.' },
    beads: { default: 6, min: 3, max: 9, about: 'Small pools that collect along each wet rim.' },
  },
  variants: {
    silverThread: { about: 'A single thin silver thread follows a long lazy curve.', colors: ['#95bbcd', '#52678e', '#d1fff8'], params: { count: 1, width: 0.26, turns: 0.75, bend: 0.75, length: 6 } },
    slugPatch: { about: 'Three short thick green trails overlap on a damp patch.', colors: ['#a2ce56', '#527740', '#e3fa89'], params: { count: 3, width: 0.54, length: 3.6, bend: 0.36, beads: 9 } },
    quickDry: { about: 'A faster pair of shallow tracks dries on an absorbent surface.', speed: 1.55, params: { bend: 0.2, crawl: 1.95, beads: 3, turns: 1.58 }, parts: { beads: { off: true } } },
    springWater: { about: 'A single clear spring-fed trickle meanders across the floor and dwindles away from its source.', colors: ['#9cf2e6', '#2b8fae', '#f2ffff'], speed: 1.25, params: { count: 1, length: 4.5, width: 0.32, bend: 0.4, turns: 1.5, crawl: 1.15, beads: 3 } },
  },
  build(fx) {
    const { count, length, width, bend, turns, crawl, beads } = fx.p as Record<'count' | 'length' | 'width' | 'bend' | 'turns' | 'crawl' | 'beads', number>;
    const n = Math.round(count);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const phase = TAU * fx.rand.next();
    const weight = width * Math.sqrt(fx.intensity);
    for (let i = 0; i < n; i++) {
      const at = i * 0.14;
      const dur = 3.04 - at - i * 0.07;
      const run = crawl / dur;
      const lane = (i - (n - 1) * 0.5) * 1.16;
      const phi = phase + i * 2.13;
      const rate = TAU * turns * (1 - i * 0.13);
      const span = length * (1 - i * 0.13);
      const height = bend * (1 - 0.16 * i);
      const w = weight * (1 - i * 0.16);
      const shift = i === 1 ? 0.04 : -0.02 * i;
      // The path never moves once laid. Only the interval of still-wet film changes.
      const point = (t: number, offset: number): Vec2 => {
        const a = phi + t * rate;
        const b = 2.2 * rate * t - phi;
        const slope = height * rate * (Math.cos(a) + 0.33 * Math.cos(b)) / span;
        const dy = offset / Math.sqrt(1 + slope * slope);
        return [span * (t - 0.5 + shift) - slope * dy, lane + height * (Math.sin(a) + 0.15 * Math.sin(b)) + dy];
      };
      const leading = (u: number) => calm ? 1 : 0.08 + 0.92 * (1 - (1 - Math.min(u / run, 1)) ** 1.25);
      const drying = (u: number) => calm ? 0 : smooth((u - (0.64 - run * 0.3)) / (0.36 + run * 0.3));
      const film = (u: number) => smooth(u / 0.085) * smooth((0.96 - u) / (calm ? 0.52 : 0.36));
      const wet = (s: number, u: number) => drying(u) + s * (leading(u) - drying(u));
      const lip = (s: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - 13 * Math.min(s, 1 - s)) ** 2));
      const ripple = (s: number) => lip(s) * (0.98 + 0.17 * Math.sin(22 * s + phi) + 0.12 * Math.cos(39 * s - phi));
      const band = { space: 'ground' as const, at, dur, segments: 26, taper: ripple, glow: 0 };
      fx.ribbon({ ...band, name: 'rim', path: (s, u) => point(wet(s, u), 0),
        width: u => w * film(u), color: 'secondary', alpha: flat ? 1 : u => 0.72 * film(u) });
      fx.ribbon({ ...band, name: 'film', path: (s, u) => point(wet(s, u), 0.045 * w * ripple(s) * film(u)),
        width: u => 0.7 * w * film(u), color: ['accent', 'primary', 'primary', 'accent'], alpha: flat ? 1 : u => 0.76 * film(u) });
      fx.ribbon({ ...band, name: 'sheen', path: (s, u) => point(wet(s, u), 0.25 * w * ripple(s) * film(u)),
        width: u => 0.2 * w * film(u), color: 'accent', alpha: flat ? 1 : u => 0.9 * film(u), glow: 0.14 });

      // Pockets caught in the surface stay behind the wet front. The little reflections dry first.
      const spots = Math.round(beads);
      for (let j = 0; j < spots; j++) {
        const t = (j + 0.32 + fx.rand.next() * 0.36) / spots;
        const side = fx.rand.next() < 0.6 ? 1 : -1;
        const radius = w * (0.19 + 0.19 * fx.rand.next());
        const start = calm ? 0 : run * (1 - (1 - t) ** 0.8);
        const life = (0.5 + 0.45 * t - start) * dur;
        const shine = (u: number) => smooth(u / 0.17) * smooth((1 - u) / 0.46);
        const [x, y] = point(t, side * w * (0.32 + 0.33 * fx.rand.next()));
        fx.ribbon({ name: 'beads', space: 'ground', at: at + start * dur, dur: life, segments: 4,
          path: (s, u) => [x + (2 * s - 1) * radius * shine(u), y],
          taper: s => Math.sqrt(4 * s * (1 - s)), width: u => 1.58 * radius * shine(u),
          color: ['secondary', 'core', 'accent'], glow: 0 });
        fx.ribbon({ name: 'reflections', space: 'ground', at: at + start * dur, dur: life * 0.94, segments: 4,
          path: s => point(t + (s - 0.5) * 0.59 / spots, 0.12 * w), taper: s => Math.sin(Math.PI * s) ** 0.45,
          width: u => 0.23 * w * shine(u), color: 'core', glow: 0.26 });
      }
    }
    fx.sound('rain', { volume: 0.13, pitch: 0.78 });
  },
});
