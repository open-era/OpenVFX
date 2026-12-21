import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { burst, glow } from '../../shapes/basic.ts';

const unit = (v: number) => Math.min(1, Math.max(0, v));
const lit = (v: number) => ease.smooth(unit(v));
const offsetZ = (path: (s: number) => Vec3, dz: number) => (s: number): Vec3 => {
  const [x, y, z] = path(s);
  return [x, y, z + dz];
};

type Rail = {
  path: (s: number) => Vec3;
  taper: (s: number) => number;
  start: number;
  span: number;
  segments: number;
  paired?: boolean;
};

export default defineEffect({
  id: 'light.iron-fern-trace', title: 'Light traces iron ferns', category: 'light',
  use: 'Center on an ornamental gate as a lock opens and light picks out the fern leaves and curled tips of the ironwork.',
  find: {
    en: ['light traces iron fern patterns', 'wrought iron fern scrollwork', 'illuminated gate filigree', 'light runs along metal leaves', 'glowing fiddlehead ornament'],
    zh: ['光沿铁艺蕨叶纹路流动', '铁门蕨叶卷草纹', '发光铁艺花纹', '金属叶片流光', '点亮卷曲蕨芽'],
  },
  events: ['spell.cast', 'spawn'], timing: 'once', duration: 2.8, elemental: true,
  extent: 2.25, extentMax: 2.83, kind: 'sweep', objects: ['ironwork'],
  params: {
    span: { default: 1.28, min: 1.02, max: 1.65, about: 'Distance from the centerline to each upright scroll.' },
    pairs: { default: 5, min: 3, max: 6, about: 'Pairs of forged leaflets along each bow.' },
    leaf: { default: 0.77, min: 0.54, max: 0.96, about: 'Length of the swept blades on the fern.' },
    curl: { default: 0.56, min: 0.39, max: 0.65, about: 'Outside radius of the inward curling tips.' },
    gauge: { default: 0.14, min: 0.1, max: 0.18, about: 'Width of the forged iron bars.' },
    inlay: { default: 0.57, min: 0.38, max: 0.8, about: 'Fraction of the iron face filled with light.' },
    travel: { default: 1.62, min: 1.12, max: 1.94, about: 'Seconds for the light to reach the centers of the scrolls.' },
    gleam: { default: 0.31, min: 0.2, max: 0.45, about: 'Radius of the traveling points of light.' },
  },
  variants: {
    brass: { about: 'Wide brass bows with heavy leaves for a palace gate.', colors: ['#ffbb4b', '#713823', '#ffeb9a'], params: { span: 1.53, pairs: 4, gauge: 0.18, leaf: 0.94, travel: 1.9 } },
    silver: { about: 'Fine silver threads trace a close-set pair of frosty fern scrolls.', colors: ['#bcfaff', '#344873', '#72bcff'], params: { pairs: 6, span: 1.08, curl: 0.41, gauge: 0.11, leaf: 0.59 } },
    quickLatch: { about: 'Three short pairs light up quickly on a small latch.', scale: 0.74, speed: 1.24, params: { pairs: 3, travel: 1.13, inlay: 0.77, gleam: 0.4 } },
  },
  build(fx) {
    const { span, pairs, leaf, curl, gauge, inlay, travel, gleam } = fx.p as Record<
      'span' | 'pairs' | 'leaf' | 'curl' | 'gauge' | 'inlay' | 'travel' | 'gleam', number>;
    const n = Math.round(pairs);
    const power = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const turn = fx.rand.range(6.6, 7.65);
    const bend = fx.rand.range(1.52, 1.82);
    const rails: Rail[] = [];
    const leaders: Rail[] = [];
    const radius = curl * Math.min(1, (span - 1.85 * gauge) / 1.12);
    const join = 0.61;
    const rise = 2.76;
    const foot = -1.69;
    for (const side of [-1, 1]) {
      const start = 0.15 + fx.rand.range(0, 0.06);
      const bow = (t: number): Vec3 => [
        side * span * (1 - (1 - t) ** bend),
        foot + rise * t,
        0.34 * span * Math.sin(t * Math.PI * 0.78),
      ];
      const tipZ = bow(1)[2];
      // The straight stock runs tangent to a scroll wound back towards the center while arching forward in depth.
      const path = (s: number): Vec3 => {
        if (s <= join) return bow(s / join);
        const t = (s - join) / (1 - join);
        const r = radius * (1 - 0.82 * t);
        return [
          side * (span - radius + r * Math.cos(turn * t)),
          foot + rise + r * Math.sin(turn * t),
          tipZ + 0.22 * r * Math.sin(turn * t),
        ];
      };
      const leader = { path, start, span: travel, segments: 40,
        taper: (s: number) => 1.26 - 0.42 * s + 0.68 * lit((s - 0.935) / 0.065) };
      rails.push(leader);
      leaders.push(leader);
      for (let i = 0; i < n; i++) {
        const rank = i / (n - 1);
        const t = 0.16 + rank * 0.59;
        const [x, y, wz] = bow(t);
        const angle = Math.atan2(span * bend * (1 - t) ** (bend - 1), rise);
        const dx = Math.sin(angle), dy = Math.cos(angle);
        const length = leaf * (0.92 + 0.15 * Math.sin(rank * Math.PI) - 0.24 * rank);
        // Both halves of a pair light from the weld out to their chisel points, fanning forward and back in Z.
        rails.push({ start: start + travel * join * t, span: travel * 0.21, segments: 10, paired: true,
          path: s => {
            const v = 2 * s - 1, a = Math.abs(v);
            const reach = v < 0 ? length * (1 - 0.31 * rank ** 4) : length;
            const across = reach * v * (0.96 - 0.24 * a);
            const along = reach * a * (0.18 + 0.56 * a);
            const dz = 0.28 * length * Math.sin(a * Math.PI * 0.72) * (v < 0 ? -1 : 1);
            return [x + side * (across * dy + along * dx), y - across * dx + along * dy, wz + dz];
          },
          taper: s => {
            const a = Math.abs(2 * s - 1);
            return (0.65 + 0.86 * Math.sin(Math.PI * a)) * (1 - a ** 4);
          },
        });
      }
    }
    // A central spear and two ferrules bind the matched fronds together.
    rails.push({ start: 0.14, span: travel * 0.69, segments: 16,
      path: s => [0, foot - 0.22 + 3.28 * s, 0.08 * Math.sin(s * Math.PI)],
      taper: s => 0.88 + 1.58 * Math.max(0, 1 - Math.abs(s - 0.875) * 9) - 0.88 * lit((s - 0.9) * 10) });
    for (const y of [foot - 0.06, foot + 0.1]) {
      rails.push({ start: 0.08, span: 0.17, segments: 6, paired: true,
        path: s => [(s - 0.5) * 0.57, y, 0.14 * Math.cos((s - 0.5) * Math.PI)], taper: s => 0.9 + 0.35 * Math.cos(s * 2 * Math.PI) });
    }
    const fadeEnd = fx.duration * 0.94;
    const metal = keys([0, 0], [0.06, 1], [0.8, 1], [1, 0]);
    const light = keys([0, 0], [0.08, 1], [0.83, 1], [1, 0]);
    for (const { path, taper, segments } of rails) {
      fx.ribbon({ name: 'ironwork', path, segments, taper, dur: fadeEnd,
        width: u => gauge * metal(u), color: 'secondary', glow: 0 });
    }
    for (const rail of rails) {
      const { path, start, span: sweep, taper, segments, paired } = rail;
      const progress = (u: number) => calm ? 1 : unit((u * fadeEnd - start) / sweep);
      fx.ribbon({ name: paired ? 'leafLight' : 'tracery', path: offsetZ(path, 0.025), segments, taper, dur: fadeEnd,
        head: u => paired ? 0.5 + 0.5 * progress(u) : progress(u),
        tail: u => paired ? 0.5 - 0.5 * progress(u) : 0,
        width: u => gauge * inlay * power * light(u) * (calm ? lit(u * 3) : 1),
        color: paired ? ['accent', 'primary', 'accent'] : ['primary', 'accent', 'primary'], glow: 0.46 });
    }
    for (const { path, start } of leaders) {
      const dur = travel + 0.32;
      if (!calm) {
        const head = (u: number) => u * dur / travel;
        fx.ribbon({ name: 'tracery', at: start, dur, path: offsetZ(path, 0.035), segments: 10,
          head: u => unit(head(u)), tail: u => unit(head(u) - 0.16),
          width: u => gauge * inlay * power * 1.25 * lit((1 - u) * 6),
          color: 'core', taper: () => 1, glow: 0.82 });
      }
      const pos = (u: number) => offsetZ(path, 0.045)(calm ? 1 : unit(u * dur / travel));
      const ray = (u: number) => gleam * power * (calm ? 0.5 : 1) * lit(u * 10) *
        (1 + 0.46 * lit((u * dur - travel + 0.15) / 0.15)) * lit((1 - u) * dur / 0.32);
      if (fx.look.edge > 0.2) fx.shape(glow, { name: 'gleams', at: start, dur, pos,
        size: u => 1.8 * ray(u), color: 'primary', color2: 'accent', alpha: 0.64, glow: 0.9 });
      fx.shape(burst, { name: 'gleams', at: start, dur, pos, size: ray,
        color: 'accent', color2: 'core', glow: 0.85, p: { spikes: 4, sharp: 3, inner: 0.23, jitter: 0 } });
    }
    fx.sound('sparkle', { at: 0.14, volume: 0.24, pitch: 0.78 });
    fx.sound('sparkle', { at: travel + 0.16, volume: 0.17, pitch: 1.26 });
  },
});
