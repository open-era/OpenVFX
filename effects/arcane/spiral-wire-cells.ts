import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'arcane.spiral-wire-cells', title: 'Spiral wire lattice', category: 'arcane',
  use: 'Play at the centre of a ward as a glowing wire stitches a cellular mesh across the floor.',
  find: {
    en: ['spiraling wire draws repeating cells', 'spiral wire lattice', 'hexagonal mesh tracing', 'honeycomb wire spiral', 'coil weaving a cellular net'],
    zh: ['螺旋金属丝绘制重复网格', '蜂窝状线圈', '六边形网格生成', '螺旋编织法阵'],
  },
  events: ['shield.hit'], timing: 'once', duration: 2.6, extent: 2.12, extentMax: 2.85,
  kind: 'trace', objects: [], elemental: true,
  params: {
    radius: { default: 1.78, min: 1.25, max: 2.35, about: 'Reach of the outermost turn in floor units.' },
    turns: { default: 3.25, min: 2.5, max: 4, about: 'Turns wound from the centre out to the loose end.' },
    cells: { default: 8, min: 6, max: 11, about: 'Pairs of wire bends per turn, rounded to whole pairs.' },
    bend: { default: 0.16, min: 0.08, max: 0.23, about: 'Depth of the zigzag at each junction as a share of the coil pitch.' },
    width: { default: 0.14, min: 0.11, max: 0.19, about: 'Gauge of the wire relative to the spacing between turns.' },
    drawTime: { default: 0.64, min: 0.45, max: 0.74, about: 'Fraction of the play spent winding the wire.' },
    tip: { default: 0.15, min: 0.09, max: 0.21, about: 'Size of the welding star relative to the radius.' },
  },
  variants: {
    copper: { about: 'Heavy copper wire loops into broad cells for a quick ward.', colors: ['#e58142', '#963842', '#ffda73'], params: { cells: 6, turns: 2.5, width: 0.19, drawTime: 0.48 } },
    frostNet: { about: 'Fine silver wire spins a tight frost net over a wide area.', colors: ['#86caff', '#4352aa', '#bffffb'], params: { turns: 4, radius: 2.28, cells: 10, width: 0.11 }, speed: 0.85 },
    smallSeal: { about: 'A compact, deeply notched coil snaps shut with a large star.', params: { radius: 1.25, bend: 0.23, tip: 0.21, cells: 7, drawTime: 0.5 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, turns, cells, bend, width, drawTime, tip } = fx.p as Record<
      'radius' | 'turns' | 'cells' | 'bend' | 'width' | 'drawTime' | 'tip', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * TAU;
    const calm = fx.reduced;
    // An odd number of elbows puts the inward bends directly above the outward
    // bends of the last turn. One radial stitch per pair closes a hexagon.
    const stepCount = Math.round(cells) * 2 + 1;
    const last = Math.round(turns * stepCount);
    const pitch = r / (last / stepCount + 0.46 + bend);
    const gauge = width * pitch * (1.42 + 0.26 * fx.look.solid);
    const nodes: [number, number][] = [];
    for (let i = 0; i <= last; i++) {
      const a = phase + TAU * i / stepCount;
      const notch = bend * (0.32 + 0.68 * clamp01(i / stepCount));
      const d = pitch * (0.46 + i / stepCount + (i % 2 === 0 ? notch : -notch));
      nodes.push([d * Math.cos(a), d * Math.sin(a)]);
    }
    const point = (s: number): [number, number] => {
      const t = clamp01(s) * last;
      const i = Math.min(last - 1, Math.floor(t));
      const [ax, ay] = nodes[i]!;
      const [bx, by] = nodes[i + 1]!;
      return [lerp(ax, bx, t - i), lerp(ay, by, t - i)];
    };
    const head = (u: number) => calm ? 1 : Math.sqrt(clamp01(u / drawTime));
    const tail = (u: number) => calm ? 0 : ease.smooth(clamp01((u - 0.77) / 0.19));
    const envelope = calm ? keys([0, 0], [0.22, 1], [0.7, 1], [0.94, 0])
      : keys([0, 0], [0.045, 1], [0.77, 1], [0.92, 0.55], [0.96, 0]);
    const coil = { space: 'ground' as const, path: point, head, tail, segments: last * 2, taper: () => 1 };
    for (let i = stepCount; i <= last; i += 2) {
      const [x, y] = nodes[i - stepCount]!;
      const [tx, ty] = nodes[i]!;
      const progress = (u: number) => clamp01((head(u) * last - i + 0.12) / 1.1 + Math.max(0, u - drawTime) * 20);
      fx.ribbon({ name: 'stitches', space: 'ground', segments: 1,
        path: s => [lerp(x, tx, s), lerp(y, ty, s)], taper: () => 1,
        head: 1, tail: u => calm ? 0 : Math.max(1 - progress(u), clamp01((tail(u) * last - i + stepCount) / 2)),
        width: u => gauge * envelope(u), color: ['primary', 'accent', 'accent'], glow: 0.3 });
    }
    fx.ribbon({ ...coil, name: 'wire', width: u => gauge * 1.3 * envelope(u), color: 'secondary', glow: 0.08 });
    fx.ribbon({ ...coil, name: 'filament', width: u => gauge * 0.68 * envelope(u),
      color: ['accent', 'primary', 'primary', 'accent'], glow: 0.42 });
    const heat = keys([0, 0], [0.05, 1], [drawTime, 1], [drawTime + 0.08, 0]);
    if (!calm) {
      fx.ribbon({ ...coil, name: 'tip', tail: u => Math.max(0, head(u) - 3 / last), segments: 12,
        width: u => gauge * heat(u), taper: s => s, color: ['accent', 'core'], glow: 0.78 });
    }
    fx.shape(burst, { name: 'tip', space: 'ground', pos: u => point(head(u)),
      size: u => r * tip * (calm ? envelope(u) : heat(u)), rot: u => phase + (calm ? 0 : u * TAU),
      color: 'core', color2: 'accent', glow: 0.72, p: { spikes: 4, inner: 0.26, sharp: 2.4, jitter: 0 } });
    fx.shape(disc, { name: 'pin', space: 'ground', pos: point(0), size: u => gauge * 1.7 * envelope(u) * (1 - clamp01(tail(u) * last)),
      color: 'accent', color2: 'core', glow: 0.45, p: { hole: -0.1 } });
    fx.sound('shield');
  },
});
