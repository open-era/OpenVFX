import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { jumpingDotRim } from '../../shapes/jumping-dot-rim.ts';

type Params = 'radius' | 'width' | 'dot' | 'height' | 'airtime' | 'halo' | 'squash' | 'span';

function build(fx: Fx<Params>) {
  const { radius, width, dot, height, airtime, halo, squash, span } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const R = radius * Math.sqrt(fx.intensity);
  const r = R * dot;
  const lean = fx.rand.range(-0.19, 0.19);
  const bearing = fx.rand.range(1.82, 2.66);
  const close = { size: keys([0, 1], [0.31, 0], [1, 0]) };
  const shut = { size: keys([0, 1], [0.31, 1], [0.83, 0], [1, 0]) };
  // The loop seam sits in the middle of the compression pose, not in flight.
  const flight = (u: number) => clamp01(0.5 + (u - 0.5) / airtime);
  const lift = (u: number) => 4 * flight(u) * (1 - flight(u));
  const contact = (u: number) => ease.smooth(clamp01(1 - Math.min(u, 1 - u) / (0.56 - 0.42 * airtime)));
  const press = (u: number) => squash * (calm ? 0.12 : 1) * (contact(u) - 0.14 * Math.sin(Math.PI * 2 * lift(u)));
  const room = R * (0.91 - width * 0.5) - r;
  const x = (u: number) => room * lean * lift(u) * (calm ? 0.15 : 1);
  const y = (u: number) => calm ? room * (-0.14 + 0.23 * lift(u))
    : -room + 2 * room * height * lift(u) - r * press(u);
  const pos = (u: number): [number, number] => [x(u), y(u)];

  const size = R / 0.78;
  fx.shape(jumpingDotRim, {
    name: 'ring', size, color: 'primary', color2: 'secondary', glow: 0.28, close: shut,
    p: { radius: 0.78, width: u => 0.78 * width * (1 + 0.08 * contact(u)) },
  });
  // Both glints share the rim's closing radius so their tips stay attached.
  fx.shape(jumpingDotRim, {
    name: 'reflection', size, color: 'primary', color2: 'core', glow: 0.48, close: shut,
    rot: u => bearing + (calm ? 0.03 : 0.3) * lift(u),
    p: { radius: 0.78, width: width * 0.6, arc: u => span * (0.62 + 0.38 * lift(u)) },
  });
  fx.shape(jumpingDotRim, {
    name: 'landing', size, color: 'secondary', color2: 'accent', glow: 0.52, close: shut, rot: -Math.PI / 2,
    p: { radius: 0.78 * (1 - width * 0.32), width: u => width * (0.59 + (calm ? 0.08 : 0.74) * contact(u)),
      arc: u => span * (calm ? 1 : 1.48 - 0.74 * lift(u)) },
  });
  if (fx.look.solid > 0) {
    const rim = r * (1.18 + halo * 0.15);
    fx.shape(disc, {
      name: 'aura', pos, size: [u => rim * (1 + 0.62 * press(u)), u => rim * (1 - press(u))],
      color: 'primary', color2: 'accent', close, p: { radius: 0.81, hole: -0.15, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'aura', pos, size: u => r * halo * (1 + 0.12 * contact(u)), color: 'primary', color2: 'accent',
      p: { power: 2.2 }, glow: 0.88, close,
    });
  }
  fx.shape(disc, {
    name: 'dot', pos, size: [u => r * (1 + press(u)) / 0.76, u => r * (1 - press(u)) / 0.76],
    color: 'accent', color2: 'core', glow: 0.36, close, p: { radius: 0.76, hole: -0.15, bloom: 1.1 },
  });
  fx.sound('pop', { at: (1 - airtime) * 0.5, volume: 0.22, pitch: 1.32 });
}

export default defineEffect({
  id: 'light.jumping-dot-ring', title: 'Jumping glowing dot inside a ring', category: 'light',
  use: 'Centre on a jump prompt or an active button to show a single luminous dot bouncing inside its rim.',
  find: {
    en: ['jumping glowing dot inside ring', 'light bouncing in a circle', 'hopping orb indicator', 'jump button animation'],
    zh: ['圆环内跳动的发光点', '圆圈里的弹跳光球', '跳跃按钮提示', '上下跳动的亮点'],
  },
  events: ['charge.gather'], timing: 'loop', duration: 1, release: 0.42, extent: 1.55, extentMax: 2.5,
  kind: 'glow', objects: [], elemental: true,
  params: {
    radius: { default: 1.04, min: 0.68, max: 1.48, about: 'Radius of the enclosing circle in units.' },
    width: { default: 0.105, min: 0.065, max: 0.16, about: 'Ring thickness as a share of its radius.' },
    dot: { default: 0.196, min: 0.13, max: 0.26, about: 'Dot radius relative to the circle.' },
    height: { default: 0.89, min: 0.42, max: 0.99, about: 'Fraction of the free diameter crossed on each jump.' },
    airtime: { default: 0.84, min: 0.55, max: 0.96, about: 'Share of each beat spent in flight rather than at rest.' },
    halo: { default: 3.2, min: 2, max: 4.1, about: 'Reach of the glow in dot radii.' },
    squash: { default: 0.26, min: 0.06, max: 0.4, about: 'Fraction of the dot height compressed on landing.' },
    span: { default: 1.28, min: 0.7, max: 2.15, about: 'Angular length of the rim reflections in radians.' },
  },
  variants: {
    spring: { about: 'A plump tangerine light makes quick rubbery hops on a thick rim.', speed: 1.32,
      colors: ['#ff924d', '#ad365c', '#ffe467'], params: { dot: 0.25, squash: 0.4, height: 0.58, width: 0.15 } },
    moon: { about: 'A small icy bead hangs near the top of a fine blue circle.', speed: 0.68,
      colors: ['#61d5ff', '#495bc7', '#a2fff2'], params: { dot: 0.14, width: 0.07, height: 0.98, airtime: 0.96, halo: 4 } },
    tap: { about: 'A compact button pauses between short hops without an upper reflection.', scale: 0.72,
      parts: { reflection: { off: true } }, params: { airtime: 0.56, height: 0.46, span: 1.88, dot: 0.22 } },
  },
  build, reduced: build,
});
