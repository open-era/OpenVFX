import { defineEffect, keys, fall } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { sparkPouch } from '../../shapes/spark-pouch.ts';

export default defineEffect({
  id: 'ambient.swinging-pouch-sparks',
  title: 'Sparks spilling from a swinging pouch',
  category: 'ambient',
  use: 'Place at the hanging loop of a magic pouch to spill sparks through its seam at each turn of the swing.',
  find: {
    en: ['sparks spill from swinging pouch', 'hanging bag shedding sparks', 'swaying coin purse leaking embers', 'sparkling drawstring pouch'],
    zh: ['摇摆的钱袋洒出火花', '悬挂的布袋漏出火星', '晃动的魔法袋', '袋底散落星光'],
  },
  events: ['item.drop'], elemental: true, kind: 'spray', objects: ['cords', 'pouch'],
  timing: 'once', duration: 2.36, center: [0, -1.55], extent: 2.45, extentMax: 3.45,
  params: {
    swing: { default: 0.67, min: 0.32, max: 0.85, about: 'Peak angle of the pendulum in radians.' },
    length: { default: 1.48, min: 1.23, max: 1.78, about: 'Distance from the hook to the middle of the pouch.' },
    radius: { default: 0.64, min: 0.46, max: 0.77, about: 'Size of the gathered bag and its leaking seam.' },
    count: { default: 19, min: 8, max: 36, about: 'Number of hot streaks shed on each swing.' },
    speed: { default: 1.7, min: 0.85, max: 2.25, about: 'Initial speed of sparks escaping the seam.' },
    spread: { default: 1.32, min: 0.58, max: 2.25, about: 'Opening angle of each spray in radians.' },
    size: { default: 0.083, min: 0.052, max: 0.113, about: 'Half width of the largest flying sparks.' },
  },
  variants: {
    fireSeeds: { about: 'A wide swing scatters a dense fan of red and amber cinders.', colors: ['#ed6b30', '#842e45', '#ffc751'], params: { count: 32, spread: 2.1, swing: 0.81 } },
    fairyDust: { about: 'A tiny violet purse lets a narrow stream of luminous dust trickle out.', colors: ['#ac7cff', '#513aa7', '#77ffee'], params: { radius: 0.48, swing: 0.35, speed: 0.96, spread: 0.6, size: 0.054 } },
    heavy: { about: 'A large slow sack sheds just a few thick sparks at a time.', speed: 0.76, params: { count: 9, radius: 0.76, length: 1.73, size: 0.109 } },
  },
  build(fx) {
    const { swing, length, radius, count, speed, spread, size } = fx.p as Record<'swing' | 'length' | 'radius' | 'count' | 'speed' | 'spread' | 'size', number>;
    const arc = swing * (fx.reduced ? 0.26 : 1) * fx.rand.range(0.93, 1.04);
    const throwSpeed = speed * (fx.reduced ? 0.48 : 1);
    const front = fx.rand.range(0.86, 1.08);
    const envelope = keys([0, 0], [0.065, 1], [0.83, 1], [0.94, 0]);
    const angle = (u: number) => arc * Math.sin(u * fx.duration * Math.PI / 0.6) * (1 - 0.34 * u);
    // Local x is across the cloth, y is toward the hook. Keep the seam and cords on the same pivot.
    const point = (u: number, x: number, y: number): [number, number] => {
      const a = angle(u), c = Math.cos(a), s = Math.sin(a), r = radius * envelope(u);
      return [(length - y * r) * s + x * r * c, (y * r - length) * c + x * r * s];
    };
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'cords', color: ['secondary', 'primary', 'accent'], segments: 10,
        path: (s, u) => {
          const [x, y] = point(u, side * 0.29, 0.42);
          return [s * x + side * 0.045 * Math.sin(Math.PI * s), s * y];
        },
        tail: u => 1 - envelope(u), width: u => radius * 0.132 * envelope(u),
        taper: s => 0.78 + 0.22 * s, glow: 0.18,
      });
    }
    fx.shape(sparkPouch, { name: 'pouch', pos: u => point(u, 0, 0), rot: angle,
      size: u => radius * envelope(u), color: 'primary', color2: 'secondary', color3: 'accent',
      p: { bulge: u => 1 - 0.07 * Math.cos(2 * Math.PI * fx.duration * u / 0.6) },
    });
    for (let i = 0; i < 3; i++) {
      const turn = 0.3 + 0.6 * i, side = i === 1 ? -1 : 1;
      const seam = (u: number) => point(u, side * 0.13, -0.81);
      fx.shape(burst, { name: 'glint', at: turn - 0.12, dur: 0.34,
        pos: t => seam((turn - 0.12 + 0.34 * t) / fx.duration), rot: t => side * (0.17 + 0.28 * t),
        size: keys([0, 0], [0.33, 0.46 * radius], [1, 0]), color: 'core', color2: 'accent', glow: 0.82,
        p: { spikes: 4, sharp: 2.2, inner: 0.17, jitter: 0 },
      });
      // Sample the moving outlet across the turn. The first sparks fly behind the seam, the last in front.
      for (let j = -1; j <= 2; j++) {
        const at = turn + 0.095 * j, [x, y] = seam(at / fx.duration);
        fx.sprites({ name: 'sparks', at: at - 0.036, emit: 0.072, count: count * fx.intensity * (j === 0 ? 0.4 : 0.2),
          from: { shape: 'disc', at: [x, y], r: radius * 0.07 },
          flight: { from3d: { shape: 'sphere', at: [x, y, 0.05 * j], r: radius * 0.07 }, tilt: 0.39 * (j - 0.5) * front, dragZ: 1.3 },
          sprite: 'spark', life: [0.37, 0.56], dir: -Math.PI / 2 + side * (0.54 - j * 0.38), spread,
          speed: [0.48 * throwSpeed, 1.35 * throwSpeed], gravity: 7.6, drag: 1.1, size: [size * 0.62, size],
          aspect: [1.2, 2.45 - 0.6 * fx.look.solid], velocityStretch: 0.28 - 0.17 * fx.look.solid, sizeOver: fall(0.5), alphaOver: fall(0.64),
          color: ['core', 'accent', 'primary', 'secondary'], glow: 0.86,
        });
      }
      const [x, y] = seam(turn / fx.duration);
      fx.field({ name: 'embers', at: turn - 0.045, emit: 0.1, count: count * 0.62 * fx.intensity,
        from3d: { shape: 'sphere', at: [x, y, 0], r: 0.09 * radius },
        sprite: 'mote', speed: [0.34 * throwSpeed, 0.86 * throwSpeed], gravity: 5.5, drag: 1.5,
        life: [0.36, 0.62], size: [size * 0.46, size * 0.95], sizeOver: fall(0.38), alphaOver: fall(0.48),
        color: ['accent', 'primary', 'secondary'], glow: 0.6,
      });
      fx.sound('sparkle', { at: turn - 0.055, volume: 0.29 - i * 0.045, pitch: 1.1 + 0.13 * i });
    }
  },
});
