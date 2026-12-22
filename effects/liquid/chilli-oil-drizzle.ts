import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { noodleBowl } from '../../shapes/noodle-bowl.ts';

const tau = 2 * Math.PI;
const unit = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

export default defineEffect({
  id: 'liquid.chilli-oil-drizzle', category: 'liquid', title: 'Chilli oil drizzle over noodles',
  use: 'Place at the centre of a noodle bowl as the cook finishes it with a thin stream of spicy oil.',
  find: {
    en: ['chilli oil drizzle over noodles', 'chili oil pour', 'glossy red sauce streaks', 'ramen topping', 'spicy noodle garnish'],
    zh: ['面条淋辣椒油', '红油拌面', '浇辣油', '拉面浇汁'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.4, extent: 1.86, extentMax: 2.15, center: [0, 0.22],
  kind: 'liquid', objects: ['bowl', 'noodles'],
  params: {
    width: { default: 0.088, min: 0.055, max: 0.115, about: 'Thickness of the oil thread and its wet track.' },
    passes: { default: 3, min: 1.5, max: 4.2, about: 'Number of waves traced across the noodles.' },
    spread: { default: 1.1, min: 0.74, max: 1.28, about: 'Half the span of the pour across the bowl.' },
    height: { default: 1.87, min: 1.24, max: 2.22, about: 'Height of the spout above the serving surface.' },
    pour: { default: 1.3, min: 0.87, max: 1.58, about: 'Seconds spent laying the streak before the stream cuts off.' },
    strands: { default: 7, min: 5, max: 8, about: 'Number of overlapping noodle curls in the bowl.' },
    beads: { default: 8, min: 3, max: 12, about: 'Small beads of oil that collect beside the streak.' },
  },
  variants: {
    sesame: { about: 'A thin amber drizzle crosses the bowl in two long waves.', colors: ['#ce681b', '#71300e', '#f6c55c', '#fff1b7'], params: { passes: 2, beads: 4, width: 0.06 } },
    extraHot: { about: 'A generous pour of red oil coats the whole serving in tight folds.', params: { width: 0.115, passes: 3.66, spread: 1.26, beads: 12 }, parts: { bowl: { colors: ['#c84e26', '#562236', '#ffb54c', '#fff6da'] } } },
    finishingTouch: { about: 'A low quick pour leaves a small flourish in the middle of the noodles.', params: { spread: 0.77, height: 1.28, pour: 0.9, passes: 1.5, strands: 6 } },
  },
  build(fx) {
    const { width, passes, spread, height, pour, strands, beads } = fx.p as Record<'width' | 'passes' | 'spread' | 'height' | 'pour' | 'strands' | 'beads', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.55, 0.55);
    const loops = calm ? 1.25 : passes;
    const oil = width * Math.sqrt(fx.intensity);
    const start = 0.23;
    const progress = (u: number) => unit((u * fx.duration - start) / pour);
    const show = (u: number) => (calm ? 1 : 0.86 + 0.14 * smooth(u / 0.08)) * (1 - smooth((u - 0.79) / 0.16));
    const vanish = (u: number) => 1 - smooth((u - 0.9) / 0.05);
    const size = (v: number) => (u: number) => v * show(u);
    const zOfY = (y: number) => -y * 1.15;
    fx.shape(noodleBowl, {
      name: 'bowl', facing: 'upright', size: [size(1.82), size(1.38)],
      pos: u => [0, -0.11 * show(u), 0],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    });

    // Each strand doubles back on itself inside the circular rim, stepping frontward in z.
    const rows = Math.round(strands);
    for (let i = 0; i < rows; i++) {
      const row = i / (rows - 1);
      const y = 0.44 - 0.82 * row;
      const reach = 1.38 * Math.sqrt(1 - 0.65 * (2 * row - 1) ** 2);
      const twist = fx.rand.angle();
      const curl = fx.rand.range(1.85, 2.6);
      const path = (s: number, u: number): Vec3 => {
        const a = s * tau * curl + twist;
        const x = reach * (2 * s - 1) + 0.15 * Math.sin(a);
        const yy = y + 0.145 * Math.cos(a) + 0.055 * Math.sin(1.7 * a);
        const sc = show(u);
        return [x * sc, yy * sc, zOfY(yy) * sc];
      };
      fx.ribbon({ name: 'noodles', path, segments: 18, alpha: vanish, width: size(0.18), taper: () => 1, color: 'secondary', glow: 0 });
      fx.ribbon({ name: 'noodles', path, segments: 18, alpha: vanish, width: size(0.136), taper: () => 1,
        color: ['gold', 'accent', 'gold', 'core', 'gold', 'accent', 'gold'], glow: 0 });
    }

    // The foot of the moving thread is also the leading edge of the deposited oil.
    const trace = (s: number): [number, number] => {
      const x = s * 2 - 1;
      const a = tau * loops * s + phase;
      return [spread * x + 0.024 * Math.sin(a + 0.4), 0.055 + (0.37 - 0.125 * x * x) * Math.sin(a) + 0.033 * Math.sin(34 * s + phase)];
    };
    const track = (s: number, u: number, liftZ = 0.08): Vec3 => {
      const [x, y] = trace(s);
      const sc = show(u);
      return [x * sc, y * sc, (zOfY(y) + liftZ) * sc];
    };
    const pools = (s: number) => 0.94 + 0.35 * Math.sin(tau * loops * s + phase) ** 6 + 0.12 * Math.sin(52 * s);
    fx.ribbon({ name: 'streak', path: (s, u) => track(s, u, 0.07), head: progress, segments: 48, alpha: vanish, width: size(oil * 2.18), taper: pools, color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'streak', path: (s, u) => track(s, u, 0.09), head: progress, segments: 48, alpha: vanish, width: size(oil * 1.84), taper: pools, color: 'bad', glow: 0 });
    fx.ribbon({ name: 'shine', path: (s, u) => {
      const [x, y, z] = track(s, u, 0.11);
      return [x, y + oil * 0.29 * show(u), z];
    }, head: progress, segments: 48, alpha: vanish, width: size(oil * 0.5), taper: s => Math.max(0, Math.sin(43 * s + phase)),
      color: fx.recoloured('shine') ? 'primary' : 'light', glow: 0 });

    const count = Math.round(beads * Math.sqrt(fx.intensity));
    for (let i = 0; i < count; i++) {
      const s = (i + fx.rand.range(0.1, 0.9)) / count;
      const [x, y] = trace(s);
      const dx = fx.rand.sign() * fx.rand.range(0.08, 0.18);
      const r = oil * fx.rand.range(0.74, 1.45);
      const bead = (u: number) => r * show(u) * smooth((progress(u) - s) * 22);
      fx.shape(disc, {
        name: 'beads', facing: 'camera',
        pos: u => [(x + dx) * show(u), y * show(u), (zOfY(y) + 0.1) * show(u)],
        size: [bead, u => 0.75 * bead(u)],
        color: 'bad', color2: 'gold', glow: 0, p: { radius: 0.68, hole: -1, bloom: 0 },
      });
    }

    const thread = (s: number, u: number): Vec3 => {
      const t = progress(u);
      const [x, y, z] = track(t, u, 0.09);
      const lead = (1 - s) * (calm ? 0.08 : 0.27);
      return [
        x + lead * (1 + 0.3 * Math.sin(9 * t + phase)),
        height * (calm ? 0.66 : 1) * (1 - s) + y * s,
        z + 0.18 * (1 - s),
      ];
    };
    const tip = (u: number) => smooth((fx.duration * u - 0.05) / (start - 0.05));
    const cut = (u: number) => smooth((fx.duration * u - start - pour + 0.14) / 0.14);
    const flow = (s: number) => 0.77 + 0.35 * (1 - s) ** 3 + 0.55 * s ** 9;
    fx.ribbon({ name: 'stream', path: thread, head: tip, tail: cut, segments: 16, width: oil, taper: flow, color: 'bad', glow: 0 });
    fx.ribbon({ name: 'stream', path: (s, u) => {
      const [x, y, z] = thread(s, u);
      return [x - 0.19 * oil, y, z + 0.02];
    }, head: tip, tail: cut, segments: 16, width: 0.22 * oil, taper: flow, color: ['gold', 'core', 'gold'], glow: 0 });
    const contact = (u: number) => oil * smooth((fx.duration * u - start + 0.02) / 0.07) * (1 - smooth((fx.duration * u - start - pour) / 0.15));
    fx.shape(disc, {
      name: 'stream', facing: 'camera',
      pos: u => track(progress(u), u, 0.1), size: [u => contact(u) * 1.96, u => contact(u) * 1.35],
      color: 'bad', color2: 'core', glow: 0, p: { radius: 0.68, hole: -1, bloom: 0 },
    });
    fx.sound('drip', { at: start, volume: 0.4, pitch: 1.18 });
    fx.sound('drip', { at: start + pour, volume: 0.27, pitch: 0.92 });
  },
});
