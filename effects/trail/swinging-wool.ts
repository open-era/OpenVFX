import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/types.ts';
import { woundWool } from '../../shapes/wound-wool.ts';

type Knob = 'length' | 'swing' | 'radius' | 'linger' | 'width' | 'strands' | 'turns';
const duration = 2.1;

function pendulum(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { length, swing, radius, linger, width, strands, turns } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(0.2, 0.44);
    const twist = fx.rand.range(-0.48, 0.48);
    const count = Math.round(strands);
    const show = (u: number) => ease.outCubic(clamp01(u / 0.11)) * ease.smooth(clamp01((0.97 - u) / 0.18));
    const fade = (u: number) => ease.smooth(clamp01((0.96 - u) / 0.085));
    const phase = (u: number) => TAU * clamp01((u - 0.035) / 0.84);
    const angle = (u: number) => -swing * Math.cos(phase(u)) * (calm ? 0.13 : 1);

    // The ball describes a narrow ellipse on a sphere about the suspension point.
    // Keep its true depth for the fleece; ribbons and the yarn shape take the camera projection.
    const bob = (u: number, r: number): Vec3 => {
      const a = angle(u), b = tilt * Math.sin(phase(u)) * (calm ? 0.1 : 1);
      return [r * Math.sin(a) * Math.cos(b), -r * Math.cos(a) * Math.cos(b), r * Math.sin(b)];
    };
    const project = ([x, y, z]: Vec3): Vec2 => [x, y + 0.26 * z];
    const centre = (u: number) => project(bob(u, length));
    const body = (u: number) => radius * k * show(u) * (1 - 0.12 * bob(u, length)[2]);

    for (let i = 0; i < count; i++) {
      const side = i - (count - 1) / 2;
      const life = linger * fx.rand.range(0.79, 1.06);
      const curl = fx.rand.range(-0.04, 0.04);
      fx.ribbon({ alpha: fade, name: 'arcs', segments: 44,
        path(s, u) {
          const history = calm ? 1 : clamp01((u - 0.035) / life);
          const back = (1 - s) * history * ease.smooth(clamp01((0.935 - u) / 0.15));
          const offset = Math.sin(1.56 * back) * (side * width * 1.77 + curl * Math.sin(9 * s + twist));
          if (calm) {
            const a = angle(u) - swing * back * 0.84;
            return [(length + offset) * Math.sin(a), -(length + offset) * Math.cos(a)];
          }
          return project(bob(Math.max(0, u - life * back), length + offset));
        },
        width: u => width * k * show(u) * (i === 0 ? 1.66 : 1.16) * (1 + 0.19 * fx.look.solid),
        taper: s => Math.sin(1.72 * s) ** 0.47,
        color: i % 3 === 0 ? ['secondary', 'primary', 'accent'] : i % 3 === 1 ? ['primary', 'accent', 'core'] : ['accent', 'secondary', 'primary'],
        glow: 0.26,
      });
    }

    // Short tufts shed near each crossing and continue on their own under the game's forces.
    for (const t of [0.17, 0.25, 0.33, 0.59, 0.67, 0.75]) {
      fx.field({ name: 'fleece', at: t * duration, count: Math.round((count + 1) * fx.intensity),
        from3d: { shape: 'sphere', at: bob(t, length), r: radius * 0.74 * k },
        life: [0.17, 0.38], sprite: 'mote', speed: calm ? 0.08 : [0.32, 1.14], drag: 1.6,
        gravity: 1.25, size: [0.034 * k, 0.072 * k], sizeOver: u => 1 - u * u,
        aspect: [1.2, 2.1], spin: [-4, 4], color: ['accent', 'primary', 'secondary'], glow: 0.13 });
    }

    for (const ply of [-1, 1]) {
      fx.ribbon({ alpha: fade, name: 'thread', segments: 54, color: ply < 0 ? 'secondary' : 'primary',
        path(s, u) {
          const [x, y] = centre(u);
          const d = ply * width * 0.21 * Math.sin(34 * s + angle(u)) * show(u);
          return [x * s + d * Math.cos(angle(u)), y * s + d * Math.sin(angle(u))];
        },
        width: u => width * k * (ply < 0 ? 0.82 : 0.5) * show(u), taper: () => 1, glow: 0 });
    }
    fx.ribbon({ alpha: fade, name: 'thread', segments: 28, color: ['secondary', 'primary', 'accent'],
      path(s, u) {
        const [x, y] = centre(u), r = body(u), a = angle(u - 0.07 * s);
        const curl = 0.28 * Math.sin(8 * s + twist + a);
        return [x + r * (s * Math.sin(a) + curl), y - r * (1.64 * s - 0.14 * Math.sin(6 * s))];
      }, width: u => 0.84 * width * k * show(u), taper: s => 1 - 0.56 * s ** 4, glow: 0 });
    fx.shape(woundWool, { name: 'ball', pos: centre, size: body, rot: u => twist + 0.73 * angle(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { turns, roll: u => 0.11 * angle(u) } });
    fx.sound('whoosh', { at: 0.36, volume: 0.19, pitch: 1.24 });
    fx.sound('whoosh', { at: 1.25, volume: 0.15, pitch: 1.1 });
  };
}

export default defineEffect({
  id: 'trail.swinging-wool', title: 'Swinging wool with trailing arcs', category: 'trail',
  use: 'Place the pivot above a toy or craft charm to swing a ball of wool out and back, leaving curved threads in its wake.',
  find: { en: ['swinging wool arcs trail', 'ball of yarn swinging on a string', 'wool pendulum', 'curved yarn trails', 'swinging fleece strands'],
    zh: ['毛线球摆动弧形拖尾', '悬挂的毛线球', '羊毛线弧光', '毛线摆锤'] },
  events: ['attack.melee'], kind: 'trail', objects: ['thread', 'ball'], elemental: true,
  timing: 'once', duration, center: [0, -1.2], extent: 2.65, extentMax: 3.75,
  params: {
    length: { default: 2.16, min: 1.55, max: 2.68, about: 'Distance from the pivot to the centre of the wool.' },
    swing: { default: 1.04, min: 0.6, max: 1.32, about: 'Angle in radians to either side of vertical.' },
    radius: { default: 0.54, min: 0.36, max: 0.71, about: 'Half-size of the yarn ball and its loose end.' },
    linger: { default: 0.34, min: 0.17, max: 0.48, about: 'Fraction of the swing retained by the longest arc.' },
    width: { default: 0.092, min: 0.065, max: 0.138, about: 'Thickness and separation of the trailing threads.' },
    strands: { default: 3, min: 2, max: 5, about: 'Number of arcs and the amount of loose fleece.' },
    turns: { default: 4.6, min: 2.6, max: 6.5, about: 'Winding density of each bundle on the ball.' },
  },
  variants: {
    chunky: { about: 'A heavy, loosely wound skein swings slowly on two thick strands.', speed: 0.78,
      params: { radius: 0.7, turns: 2.8, width: 0.136, strands: 2, length: 1.87 }, colors: ['#ea8749', '#9c3760', '#ffdb99'] },
    gossamer: { about: 'A small ball of fine yarn draws five long, airy arcs.',
      params: { radius: 0.4, strands: 5, width: 0.071, swing: 1.23, linger: 0.46 }, colors: ['#76b7ed', '#644ab2', '#c4fff5'] },
    kitten: { about: 'A short, quick swing with a tight wake for a playful swipe.', speed: 1.35,
      params: { length: 1.58, swing: 0.79, linger: 0.19, radius: 0.48 }, colors: ['#f16b93', '#a73770', '#ffedb7'] },
  },
  build: pendulum(false), reduced: pendulum(true),
});
