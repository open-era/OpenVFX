import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { herbSprig } from '../../shapes/nature-herb-landing.ts';

type Param = 'length' | 'breadth' | 'height' | 'sway' | 'turns' | 'flight' | 'count' | 'spread';
const duration = 2.1;

function landing(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { length, breadth, height, sway, turns, flight, count, spread } = fx.p as Record<Param, number>;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const phase = fx.rand.angle();
    const lean = side * (1.08 + 0.32 * fx.rand.next());
    const span = length * Math.pow(fx.intensity, 0.22);
    const air = (u: number) => clamp01(u * duration / flight);
    const growth = keys([0, 0], [0.075, 1], [0.79, 1], [0.955, 0]);
    const bounce = (u: number) => {
      const t = clamp01((duration * u - flight) / 0.22);
      return 4 * t * (1 - t);
    };
    const drift = (u: number) => (calm ? 0.09 : sway) * Math.sin(phase + TAU * air(u)) * (1 - air(u) ** 3);
    const altitude = (u: number) => (calm ? 0.32 : height) * (1 - 0.45 * air(u) - 0.55 * air(u) ** 2)
      + span * (calm ? 0.025 : 0.145) * bounce(u);
    const rotation = (u: number) => lean + side * ((calm ? 0.21 : turns * TAU) * (1 - air(u))
      - (calm ? 0.035 : 0.22) * bounce(u));
    const centerY = (u: number) => altitude(u) + span * (0.18 + 0.34 * ease.smooth(air(u))) * growth(u);
    const shadow = (u: number) => span * growth(u) * (0.44 + 0.54 * air(u) ** 2);
    fx.shape(disc, {
      name: 'shadow', space: 'ground', size: [shadow, u => shadow(u) * 0.21],
      pos: u => [drift(u), -0.065 * growth(u)], p: { radius: 0.86, hole: -0.1, bloom: 0 },
      color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: fx.recoloured('shadow') ? 'primary' : 'dark', glow: 0,
      alpha: fx.look.solid ? 1 : u => 0.28 + 0.35 * air(u),
    });

    // A tapered arc traces the last fraction of a turn behind the leaf tips.
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'air', dur: flight, segments: 22, color: sign === 1 ? ['secondary', 'primary'] : ['primary', 'accent'],
        width: t => (calm ? 0.045 : 0.115) * span * growth(t * flight / duration) * (1 - ease.smooth(clamp01((t - 0.78) / 0.22))),
        taper: s => Math.sin(Math.PI * s), glow: 0.27,
        path: (s, t) => {
          const u = t * flight / duration;
          const a = rotation(u) + side * (1 - s) * (calm ? 0.7 : 2.25);
          const r = sign * span * growth(u) * (0.96 + (1 - s) * 0.23);
          return [drift(u) - r * Math.sin(a), centerY(u) + r * Math.cos(a)];
        },
      });
    }
    const tinted = fx.recoloured('sprig');
    fx.shape(herbSprig, {
      name: 'sprig', size: u => span * growth(u), rot: rotation,
      pos: u => [drift(u), centerY(u)],
      color: tinted ? 'primary' : 'good', color2: 'secondary', color3: 'accent', glow: 0,
      p: { breadth, natural: tinted ? 0 : 1, curl: u => (calm ? 0.02 : 0.115) * Math.sin(phase + 2 * rotation(u)) },
    });
    fx.sprites({
      name: 'pollen', at: flight, sprite: 'mote', count: count * fx.intensity, emit: 0.06,
      from: { shape: 'box', w: span * 1.25, h: 0.075 }, life: [0.26, 0.46],
      dir: Math.PI / 2, spread: 2.62, speed: [0.46 * spread, spread], gravity: 5.6, drag: 1.45,
      size: [0.044, 0.081], sizeOver: keys([0, 0.35], [0.16, 1], [0.62, 0.73], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.46,
    });
    fx.signal('land', flight);
    fx.sound('hit', { at: flight, volume: 0.13, pitch: 1.75 });
  };
}

export default defineEffect({
  id: 'nature.herb-landing', title: 'Twirling green herb landing', category: 'nature',
  use: 'Place at the landing spot when a freshly cut herb spins down, bobs once and sheds pollen.',
  find: {
    en: ['twirling green herb landing', 'spinning herb drop', 'mint sprig', 'falling basil leaves', 'herbal ingredient landing', 'green leaf flutter'],
    zh: ['绿色草药旋转落地', '薄荷枝飘落', '草药掉落', '香草叶片旋转', '罗勒叶落地'],
  },
  kind: 'trail', objects: ['sprig'], events: ['land'], timing: 'once', duration,
  center: [0, 0.98], extent: 2.16, extentMax: 2.98,
  params: {
    length: { default: 0.92, min: 0.65, max: 1.16, about: 'Half length of the cutting in units.' },
    breadth: { default: 1, min: 0.65, max: 1.25, about: 'Width of each blade relative to a mint leaf.' },
    height: { default: 1.85, min: 0.95, max: 2.4, about: 'Starting height above the contact point in units.' },
    sway: { default: 0.53, min: 0.12, max: 0.91, about: 'Sideways travel on the breeze in units.' },
    turns: { default: 1.42, min: 0.55, max: 2.35, about: 'Turns made on the way to the ground.' },
    flight: { default: 1.27, min: 0.94, max: 1.47, about: 'Seconds from release to the pollen burst at contact.' },
    count: { default: 14, min: 5, max: 28, about: 'Pollen grains shaken loose by the landing.' },
    spread: { default: 2.75, min: 1.65, max: 3.8, about: 'Maximum pollen launch speed in units per second.' },
  },
  variants: {
    rosemary: { about: 'A narrow silvery cutting drifts down in one slow turn.', colors: ['#80bc96', '#286551', '#d4f8c7'], params: { breadth: 0.65, turns: 1, flight: 1.47, count: 6 } },
    basil: { about: 'A broad bright basil sprig tumbles quickly and scatters a generous puff of pollen.', colors: ['#82cf39', '#236428', '#f4ff95'], params: { breadth: 1.24, length: 1.1, flight: 1.08, count: 25, spread: 3.5 } },
    nightshade: { about: 'A purple cutting spins tightly without air streaks for a poisonous ingredient.', colors: ['#a177df', '#492570', '#f2c5ff'], params: { turns: 2.2, sway: 0.18, height: 1.45 }, parts: { air: { off: true } } },
    cedar: { about: 'A long slender deep blue-green cedar cutting drifts down in one slow turn and settles softly, shedding only a light puff of pollen.', colors: ['#3c6f5c', '#18382e', '#b7d4ae'], params: { breadth: 0.65, length: 1.16, height: 1.3, sway: 0.12, turns: 0.64, flight: 1.45, count: 5, spread: 1.75 } },
    strawWhirlwind: { about: 'A tall golden whirlwind of dry straw spins down in tight turns and settles as a dense flurry of chaff.', colors: ['#e6c46a', '#9c7636', '#fff1bf'], params: { length: 1.16, breadth: 0.65, height: 2.4, sway: 0.3, turns: 2.35, flight: 1.47, count: 28, spread: 3.8 }, parts: { air: { size: 1.5, glow: 0.7 }, pollen: { size: 1.3 }, shadow: { size: 1.15 } } },
  },
  build: landing(false), reduced: landing(true),
});
