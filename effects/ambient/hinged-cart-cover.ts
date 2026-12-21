import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cartBin, cartLid, cartWheel } from '../../shapes/hinged-cart-cover.ts';

const phase = (u: number) => Math.max(0, Math.min(1, u));

export default defineEffect({
  id: 'ambient.hinged-cart-cover',
  title: 'Hinged cart cover lifting',
  category: 'ambient',
  use: 'Place at the centre of the cart rim when a vendor lifts the cover to reveal the goods.',
  find: {
    en: ['hinged cart cover lifting', 'pushcart lid opening', 'vendor trolley reveal', 'swing up cart lid'],
    zh: ['手推车翻盖打开', '掀开小车盖子', '餐车铰链盖抬起', '摊车开盖'],
  },
  events: ['chest.open'],
  timing: 'once', duration: 1.8, extent: 1.89, extentMax: 2.22, center: [-0.24, 0.22],
  kind: 'peel', objects: ['cart', 'wheels'],
  params: {
    span: { default: 1, min: 0.8, max: 1.13, about: 'Length of the cart and its matching cover.' },
    depth: { default: 0.78, min: 0.58, max: 0.96, about: 'Depth of the bin below the rim.' },
    ribs: { default: 5, min: 3, max: 8, about: 'Number of pressed panels across the cart.' },
    wheel: { default: 0.31, min: 0.23, max: 0.4, about: 'Radius of the spoked wheels.' },
    opening: { default: 57, min: 31, max: 81, about: 'Angle of the raised lid in degrees.' },
    liftTime: { default: 0.71, min: 0.42, max: 0.97, about: 'Seconds from release to the open stop.' },
    grip: { default: 0.23, min: 0.13, max: 0.37, about: 'Half-width of the raised pull handle.' },
  },
  variants: {
    peek: { about: 'A small cart opens just enough for a quick peek.', speed: 1.27, params: { span: 0.8, depth: 0.61, opening: 32, ribs: 3 } },
    freight: { about: 'A deep freight trolley raises its broad lid slowly.', params: { span: 1.12, depth: 0.95, wheel: 0.4, ribs: 8, liftTime: 0.96 }, hue: 110 },
    springLatch: { about: 'A spring catch throws the cover almost upright.', params: { opening: 79, liftTime: 0.43, grip: 0.34 }, hue: -65 },
  },
  build(fx) {
    const { span, depth, ribs, wheel, opening, liftTime, grip } = fx.p as Record<
      'span' | 'depth' | 'ribs' | 'wheel' | 'opening' | 'liftTime' | 'grip', number>;
    const calm = fx.reduced;
    const dur = fx.duration;
    const start = 0.24;
    const offset = fx.rand.next() * Math.PI;
    const angle = opening * Math.PI / 180;
    const travel = (u: number) => phase((dur * u - start) / liftTime);
    const turn = (u: number) => {
      const t = travel(u);
      if (calm) return angle * (0.31 + 0.55 * ease.smooth(t));
      const stop = phase((dur*u - start - liftTime) / 0.3);
      return angle * (ease.smooth(t) + 0.046 * Math.sin(stop * Math.PI * 2) * (1 - stop));
    };
    const size = (u: number) => (0.88 + 0.12 * Math.sqrt(fx.intensity)) *
      ease.outCubic(phase(u / 0.105)) * ease.smooth(phase((0.94 - u) / 0.22));
    const pin = -1.025 * span;
    fx.shape(cartBin, {
      name: 'cart', dur, pos: u => [-0.2 * span * size(u), -0.39 * size(u)],
      size: [u => 1.5 * span * size(u), u => 0.75 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { depth, ribs: Math.round(ribs) },
    });
    for (const side of [-1, 1]) {
      fx.shape(cartWheel, {
        name: 'wheels', dur, pos: u => [side * 0.65 * span * size(u), -(depth + 0.13) * size(u)],
        size: u => wheel * size(u), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { phase: side * offset },
      });
    }
    // Two equal links fold flat along the rim when the cover is shut.
    const joint = (u: number, index: number): [number, number] => {
      const half = turn(u) * 0.5;
      const reach = 0.66 * span;
      const gap = reach * Math.sin(half);
      const length = 0.49 * span;
      const r = reach * Math.cos(half) + Math.sqrt(Math.max(0, length * length - gap * gap));
      const a = half * index;
      const radius = index === 1 ? r : reach;
      return [(pin + radius * Math.cos(a)) * size(u), radius * Math.sin(a) * size(u)];
    };
    for (const link of [0, 1]) {
      fx.ribbon({
        name: 'stay', dur, segments: 3, width: u => 0.075 * size(u), taper: () => 1,
        color: link === 0 ? 'secondary' : 'primary', glow: 0,
        alpha: u => ease.smooth(phase((0.94 - u) / 0.22)),
        path: (s, u) => {
          const [x, y] = joint(u, link);
          const [endX, endY] = joint(u, link + 1);
          return [x + (endX - x) * s, y + (endY - y) * s];
        },
      });
    }
    fx.shape(disc, {
      name: 'stay', dur, pos: u => joint(u, 1), size: u => 0.09 * size(u),
      color: 'accent', color2: 'core', glow: 0, p: { radius: 0.9, hole: -0.1, bloom: 0 },
    });
    // Rotate the lid centre about the same axle as the pin, including during the exit.
    fx.shape(cartLid, {
      name: 'cover', dur, rot: turn,
      pos: u => [pin * (1 - Math.cos(turn(u))) * size(u), -pin * Math.sin(turn(u)) * size(u)],
      size: [u => 1.17 * span * size(u), u => 0.43 * size(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { handle: grip, shine: u => 1.35 - 2.7 * ease.smooth(travel(u)) },
    });
    fx.shape(disc, {
      name: 'hinge', dur, pos: u => [pin * size(u), 0], size: u => 0.159 * size(u),
      color: 'secondary', color2: 'core', glow: 0, p: { radius: 0.9, hole: -0.1, bloom: 0 },
    });
    fx.sound('whoosh', { at: start, pitch: 0.92 / liftTime, volume: 0.21 });
    fx.sound('hit', { at: start + liftTime, pitch: 1.45, volume: 0.17 });
    fx.signal('open', start + liftTime);
  },
});
