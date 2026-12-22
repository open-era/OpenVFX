import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { lacquerCap, mascaraPearl, spoolie } from '../../shapes/mascara-brush-drip.ts';

export default defineEffect({
  id: 'water.mascara-brush-drip',
  title: 'Mascara dripping off a tapping brush',
  category: 'water',
  use: 'Place at the wand midpoint when two taps shake thick mascara from the brush in a makeup scene.',
  find: {
    en: ['mascara dripping off tapping brush', 'mascara wand flicking black drops', 'wet spoolie', 'makeup brush dripping ink', 'lash brush tap'],
    zh: ['轻敲睫毛刷滴落睫毛膏', '睫毛膏刷甩出黑色液滴', '螺旋睫毛刷', '化妆刷滴墨'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.92,
  extent: 2.15, extentMax: 2.78, center: [0, -0.56],
  kind: 'drops', objects: ['stem', 'cap', 'bristles'],
  params: {
    count: { default: 5, min: 2, max: 8, about: 'Number of beads split across both taps.' },
    radius: { default: 0.127, min: 0.085, max: 0.17, about: 'Width of the wet beads from centre to rim.' },
    turns: { default: 17, min: 10, max: 23, about: 'Number of spiral rows of bristles.' },
    brush: { default: 0.29, min: 0.2, max: 0.4, about: 'Radius of the spoolie at its thickest point.' },
    tap: { default: 0.17, min: 0.07, max: 0.24, about: 'Angle in radians through which the tip dips on each tap.' },
    thread: { default: 2.25, min: 1.55, max: 2.8, about: 'Length of the stretched drop in bead diameters.' },
    interval: { default: 0.53, min: 0.38, max: 0.63, about: 'Seconds between the two taps.' },
    fall: { default: 1.55, min: 0.95, max: 1.86, about: 'Distance travelled under normal gravity after the thread snaps.' },
  },
  variants: {
    overloaded: { about: 'Two heavy clumps stretch into long strings on a slow, loaded brush.', speed: 0.78,
      params: { count: 2, radius: 0.17, thread: 2.8, brush: 0.39, turns: 12, interval: 0.62 } },
    quickFlick: { about: 'A fine comb flicks a scatter of tiny beads in rapid succession.', speed: 1.25,
      params: { count: 8, tap: 0.23, brush: 0.21, radius: 0.086, turns: 22, interval: 0.39, thread: 1.65 } },
    plum: { about: 'A rose gold wand sheds glossy plum mascara in a shallow double tap.',
      colors: ['#8c347c', '#281534', '#ffbf99', '#ffe9fa'], params: { tap: 0.085, fall: 1.13, turns: 13, radius: 0.147, count: 4 } },
    wingedLiner: { about: 'A fine liner brush draws long blue-black threads that stretch and let go in slow drops.',
      colors: ['#07080d', '#2e3757', '#7ea2ff', '#e8f0ff'], speed: 0.86,
      params: { count: 3, radius: 0.12, thread: 2.8, brush: 0.22, turns: 23, tap: 0.12, interval: 0.44, fall: 1.86 } },
    mudDrip: { about: 'Heavy brown mud clings along an edge and plops off in slow, thick drips.',
      colors: ['#3f2b19', '#22150b', '#7a5a35', '#b08a62'], speed: 0.7,
      parts: { stem: { off: true }, cap: { off: true }, bristles: { off: true },
        threads: { offset: [0.9, 0], size: 1.2 }, drops: { offset: [0.9, 0], size: 1.25 }, flecks: { offset: [0.9, 0] } },
      params: { count: 8, radius: 0.17, thread: 2.8, brush: 0.3, tap: 0.07, interval: 0.56, fall: 1.0 } },
  },
  build(fx) {
    const { count, radius, turns, brush, tap, thread, interval, fall } = fx.p as Record<
      'count' | 'radius' | 'turns' | 'brush' | 'tap' | 'thread' | 'interval' | 'fall', number>;
    const first = 0.41, second = first + interval, life = second + 0.64;
    const phase = fx.rand.range(0, 1);
    const amplitude = tap * (fx.reduced ? 0.24 : 1);
    const beat = keys([-0.17, 0], [-0.09, -0.29], [0, 1], [0.115, -0.35], [0.2, 0.1], [0.31, 0]);
    const angle = (t: number) => 0.19 + amplitude * (beat(t - first) + 0.86 * beat(t - second));
    const show = (t: number) => ease.outCubic(clamp01(t / 0.19)) * ease.smooth(clamp01((life - t) / 0.37));
    const place = (x: number, y: number, t: number): Vec2 => {
      const a = angle(t), c = Math.cos(a), s = Math.sin(a), k = show(t);
      return [k * (1.33 + (x - 1.33) * c - y * s), k * (0.28 + (x - 1.33) * s + y * c)];
    };
    const sized = (r: number) => (u: number) => r * show(u * life);
    const rot = (u: number) => angle(u * life);
    fx.ribbon({ name: 'stem', dur: life, segments: 5, path: (s, u) => place(-1.77 + 2.89 * s, 0, u * life),
      width: sized(0.105), color: ['secondary', 'primary', 'accent'] });
    fx.ribbon({ name: 'stem', dur: life, segments: 4, path: (s, u) => place(-0.33 + 1.44 * s, 0.023, u * life),
      width: sized(0.021), color: ['primary', 'core', 'accent'] });
    fx.shape(lacquerCap, { name: 'cap', dur: life, size: [sized(0.54), sized(0.247)], rot,
      pos: u => place(1.44, 0, u * life), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 });
    fx.shape(spoolie, { name: 'bristles', dur: life, size: [sized(0.94), sized(brush)], rot,
      pos: u => place(-0.99, 0, u * life), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { turns: Math.round(turns), phase, depth: fx.recoloured('bristles') ? 0.82 : 0.085 } });

    const n = Math.max(2, Math.min(10, Math.round(count * Math.sqrt(fx.intensity))));
    const flight = 0.655, travel = fx.reduced ? 0.39 : 1;
    for (let i = 0; i < n; i++) {
      // Alternate the loaded teeth so the second tap empties the gaps left by the first.
      const f = 0.12 + 0.76 * (i + fx.rand.range(0.26, 0.74)) / n;
      const x = -1.93 + 1.88 * f;
      const y = -brush * (0.48 + 0.4 * Math.sin(2.54 * f)) * 0.61;
      const strike = i % 2 ? second : first;
      const snap = strike + fx.rand.range(0.05, 0.15);
      const r = radius * fx.rand.range(0.77, 1.14);
      const gather = snap - strike + 0.245;
      const swell = (u: number) => r * ease.outCubic(u);
      const height = (u: number) => swell(u) * (0.82 + (thread - 0.82) * u ** 2.5);
      const cling = (u: number): Vec2 => {
        const [px, py] = place(x, y, snap - gather * (1 - u));
        return [px, py - height(u) * 0.91];
      };
      fx.shape(mascaraPearl, { name: 'threads', at: snap - gather, dur: gather, pos: cling,
        size: [swell, height], color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { neck: u => u ** 3, depth: fx.recoloured('threads') ? 0.95 : 0.06 } });
      const [bx, by] = cling(1);
      const vx = (f - 0.56) * 1.28 * travel + fx.rand.range(-0.14, 0.04);
      const recoil = keys([0, 1], [0.16, 1.13], [0.33, 0.96], [0.7, 1], [1, 0]);
      const stretch = keys([0, thread], [0.18, 0.94], [0.34, 1.24], [0.7, 1.45], [1, 1.9]);
      fx.shape(mascaraPearl, { name: 'drops', at: snap, dur: flight, glow: 0,
        color: 'primary', color2: 'secondary', color3: 'core',
        size: [u => r * recoil(u), u => r * stretch(u) * recoil(u)],
        p: { neck: u => 1 - ease.outCubic(clamp01(u / 0.26)), depth: fx.recoloured('drops') ? 0.95 : 0.06 },
        pos: u => {
          const t = flight * u, floor = fx.look.floor;
          const h = by - 0.48 * r * (thread - stretch(u)) - fall * travel * fx.look.gravity * u * u + 0.5 * fx.look.lift * t * t;
          return [bx + vx * t + 0.5 * fx.look.wind * t * t, floor && floor.y <= by ? Math.max(h, floor.y) : h];
        } });
    }
    const tint = fx.recoloured('flecks') ? 1 : 0.26;
    for (const at of [first, second]) {
      fx.sound('hit', { at, volume: 0.23, pitch: at === first ? 1.68 : 1.84 });
      fx.sprites({ name: 'flecks', at: at + 0.025, count: Math.round(count * fx.intensity), life: [0.24, 0.49],
        from: { shape: 'point', at: place(-1.58, -brush * 0.4, at + 0.025) }, sprite: 'mote',
        size: [0.032, 0.062], sizeOver: u => 1 - u * u, dir: -1.95, spread: 1.44,
        speed: [0.72 * travel, 1.86 * travel], gravity: 5 * travel, color: ['primary', 'secondary'], glow: 0,
        each: p => { p.rgb = [p.rgb[0] * tint, p.rgb[1] * tint, p.rgb[2] * tint]; } });
    }
  },
});
