import { defineEffect, keys, type Fx } from '../../core/index.ts';

type Param = 'count' | 'size' | 'spread' | 'twist' | 'suction' | 'drop' | 'flutter' | 'pause';

function gather(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const radius = p.spread * (calm ? 0.56 : 1);
  const turn = calm ? 0 : p.twist * p.suction;
  const drift = calm ? 0.22 : 1;
  const n = p.count * fx.intensity;
  const pullOver = (u: number) => {
    const t = Math.max(0, (u - p.pause) / (1 - p.pause));
    return p.suction * t * t * (2 - t);
  };
  // Release the flecks first. The heavier crust holds its position a little longer.
  const pieces = [
    ['grains', 'disc', 'accent', 1.45, 0.075, 0.76, 0, 0.84],
    ['flakes', 'triangle', 'secondary', 0.8, 0.13, 1, 0.03, 1],
    ['crust', 'square', 'primary', 0.48, 0.135, 0.87, 0.07, 1.08],
  ] as const;
  for (const [name, sprite, color, count, width, reach, delay, weight] of pieces) {
    const r = radius * reach;
    const size = width * p.size * (fx.look.solid > 0 ? 1.08 : 1.68);
    const spin = drift * p.flutter / weight;
    const lift = (1 - p.suction) * r * 0.4;
    const bank = fx.rand.range(-0.45, 0.45);
    fx.sprites({
      name, sprite, color, count: n * count, at: delay, emit: 0.19,
      from: { shape: 'disc', r, at: [0, lift] },
      flight: { from3d: { shape: 'sphere', r, at: [0, lift, 0] } },
      life: [0.85 * weight, 1.1 * weight], speed: [0.02, 0.22 * drift],
      gravity: p.drop * weight * drift, wobble: { amp: 0.09 * spin, freq: 2.6 },
      orbit: turn ? [0.35 * turn, turn] : undefined,
      pull: p.suction ? { to: [0, 0], over: pullOver } : undefined,
      // Bank the spiral without replacing the engine's gravity, wind or floor response.
      each(crumb) {
        const angle = bank * Math.sin(turn * crumb.u);
        crumb.z = crumb.z * (1 - pullOver(crumb.u)) * Math.cos(angle) + crumb.x * Math.sin(angle);
      },
      size: [0.57 * size, size], aspect: [0.75, 1.35], rot: [0, 6.28],
      spin: [-4 * spin, 4 * spin], glow: 0.32,
      sizeOver: keys([0, 0], [0.12, 1], [0.85, 1], [0.96, 0.61], [1, 0]),
    });
  }
  fx.sound('whoosh', { at: p.pause, volume: 0.15 + p.suction * 0.22 });
}

export default defineEffect({
  id: 'ambient.crumb-suction',
  title: 'Floating crumbs sucked in',
  category: 'ambient',
  use: 'Place at the collection point to draw hovering crumbs into a hungry mouth or vacuum.',
  find: {
    en: ['floating crumbs sucked in', 'vacuum up breadcrumbs', 'cookie flakes drawn inward', 'collect food scraps'],
    zh: ['吸入漂浮的碎屑', '吸走面包屑', '饼干碎屑聚拢'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: 1.5,
  extent: 2.25,
  extentMax: 3.7,
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 19, min: 9, max: 34, about: 'Amount of broken crust and loose grains.' },
    size: { default: 1, min: 0.72, max: 1.45, about: 'Width of the individual crumbs.' },
    spread: { default: 1.69, min: 0.95, max: 2.15, about: 'Radius of the hovering cloud.' },
    twist: { default: 0.84, min: -1.6, max: 2.5, about: 'Turn per second as the crumbs spiral inward.' },
    suction: { default: 1, min: 0, max: 1, about: 'Share of the distance pulled inward, 0 for free drift.' },
    drop: { default: 0.45, min: 0, max: 3.3, about: 'Downward acceleration, 0 for weightless crumbs.' },
    flutter: { default: 1, min: 0.15, max: 1.6, about: 'Wobble and tumble of airborne pieces.' },
    pause: { default: 0.25, min: 0.05, max: 0.49, about: 'Fraction of flight spent hovering before suction starts.' },
  },
  variants: {
    floatAndFall: {
      about: 'Loose crumbs hover and then fall under their own weight.',
      params: { suction: 0, drop: 2.75, spread: 1.2 }, speed: 0.82,
    },
    whirlpool: {
      about: 'A wide cloud of fine crumbs winds into a tight spiral.',
      params: { twist: 2.5, spread: 2.1, count: 32, size: 0.77, pause: 0.08 },
    },
    bigBites: {
      about: 'A few large pieces hang close together before snapping inward.',
      params: { count: 10, size: 1.4, pause: 0.46, spread: 1.12, twist: -0.4 },
    },
  },
  build(fx) { gather(fx, false); },
  reduced(fx) { gather(fx, true); },
});
