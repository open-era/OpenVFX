import { defineEffect, type Fx } from '../../core/index.ts';
import { hoistDeck, hoistShadow } from '../../shapes/hoist-cart.ts';

function build(fx: Fx) {
  const { span, boards, grain, arc, cart, wheel, bed, bob } = fx.p as Record<
    'span' | 'boards' | 'grain' | 'arc' | 'cart' | 'wheel' | 'bed' | 'bob', number>;
  const phase = fx.rand.range(-0.24, 0.24);
  const tilt = fx.rand.range(-0.045, 0.045);
  const angle = (u: number) => 2 * Math.PI * u + phase;
  const reach = arc * (fx.reduced ? 0.19 : 1);
  const swing = (u: number) => reach * Math.cos(angle(u));
  // The suspended bed rises at each turning point. A little rope stretch lags the swing.
  const lift = (u: number) => bob * (fx.reduced ? 0.12 : 1) * Math.sin(2 * angle(u) - 0.6);
  const rows = Math.round(boards);
  const plane = {
    space: 'ground' as const, size: span * Math.sqrt(fx.intensity), rot: tilt,
    dur: fx.duration, glow: 0, close: { size: (u: number) => Math.max(0, 1 - u * 1.24) ** 2 },
  };
  const padding = 1.12;
  fx.shape(hoistDeck, {
    ...plane, name: 'planks', size: plane.size * padding, color: 'primary', color2: 'secondary', color3: 'accent',
    p: { rows, grain, padding, cut: fx.rand.range(0.5, 24) },
  });
  for (const name of ['wagon', 'wheels'] as const) {
    fx.shape(hoistShadow, {
      ...plane, name, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { rows, swing, lift, cart, wheel, bed, wheels: name === 'wheels' ? 1 : 0,
        softness: u => 0.024 + 0.055 * Math.abs(swing(u)), tint: fx.recoloured(name, true) ? 1 : 0.115 },
    });
  }
  fx.sound('sweep', { volume: 0.07, pitch: 0.55 });
}

export default defineEffect({
  id: 'shadow.swinging-cart-planks',
  title: 'Swinging cart shadow on planks',
  category: 'shadow', kind: 'shadow', objects: ['planks'],
  use: 'Place on the timber floor below a hoist to show the swinging shadow of a cart suspended overhead.',
  find: {
    en: ['swinging cart shadow on planks', 'wagon silhouette swaying over floorboards', 'hoisted cart shadow on a wooden deck', 'pendulum shadow with spoked wheels'],
    zh: ['木板上来回摆动的车影', '吊车下摇晃的推车影子', '木地板上的车轮投影', '悬吊矿车的影子'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 3, release: 0.6,
  extent: 2.2, extentMax: 2.8,
  params: {
    span: { default: 2.1, min: 1.5, max: 2.7, about: 'Half width of the projection in floor units.' },
    boards: { default: 7, min: 4, max: 10, about: 'Number of planks across the illuminated deck.' },
    grain: { default: 0.55, min: 0.1, max: 0.95, about: 'Contrast of the grain and knots in each board.' },
    arc: { default: 0.36, min: 0.1, max: 0.48, about: 'Angle in radians to either side of the suspension point.' },
    cart: { default: 1, min: 0.72, max: 1.1, about: 'Size of the cart silhouette relative to the deck.' },
    wheel: { default: 0.14, min: 0.105, max: 0.18, about: 'Radius of the spoked wheels relative to the cart.' },
    bed: { default: 0.22, min: 0.14, max: 0.31, about: 'Height of the flared cargo bed above the axle.' },
    bob: { default: 0.032, min: 0.008, max: 0.068, about: 'Extra travel from the stretch of the lifting ropes.' },
  },
  variants: {
    mineSkip: { about: 'A tall, heavy ore cart hangs almost still over broad sleepers.', speed: 0.72,
      params: { boards: 4, bed: 0.31, arc: 0.145, cart: 1.08, wheel: 0.115 } },
    looseSling: { about: 'A small handcart swings in a loose sling over narrow boards.', speed: 1.35,
      params: { boards: 10, arc: 0.48, cart: 0.77, bob: 0.066, wheel: 0.175 } },
    lamplit: { about: 'An amber pool of lantern light picks out the wheels of a low flatbed.',
      colors: ['#f4bb6a', '#994c33', '#ffe4a2'], params: { grain: 0.85, bed: 0.145, wheel: 0.18, boards: 6 } },
  },
  build, reduced: build,
});
