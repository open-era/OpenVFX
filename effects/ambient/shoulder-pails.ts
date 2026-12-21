import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { porter, stavePail } from '../../shapes/shoulder-pails.ts';

// One stride per loop. Both handles hang from the moving tips, not from the feet.
function walk(motion: number) {
  return function build(fx: Fx) {
    const { span, drop, radius, swing, stride, bounce, flex, hoops } = fx.p as Record<
      'span' | 'drop' | 'radius' | 'swing' | 'stride' | 'bounce' | 'flex' | 'hoops', number>;
    const lag = 0.4 + fx.rand.next() * 0.48;
    const bias = (fx.rand.next() - 0.5) * 0.06;
    const power = Math.sqrt(fx.intensity);
    const gait = (u: number) => TAU * u + Math.PI / 2;
    const bob = (u: number) => -motion * bounce * Math.cos(2 * TAU * u);
    const tilt = (u: number) => bias + motion * 0.078 * Math.sin(gait(u) - 0.32);
    const pole = (x: number, u: number) => 0.38 + bob(u) + x * tilt(u)
      - flex * (x / span) ** 2 * (1 + motion * 0.24 * Math.cos(2 * TAU * u - lag));
    // 3D-first: the assembly stands in space. The walker is an upright painted plate on the centre plane,
    // and the shoulder pole runs fore and aft along x, slanted slightly in depth so one pail hangs nearer
    // the viewer than the other. The 2D projection keeps every x/y exactly as authored.
    const poleZ = (x: number): number => {
      const t = x / (span + 0.085);
      return 0.05 + 0.12 * t + 0.035 * (1 - t * t);
    };
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.22) ** 2 };
    const cordClose = { ...close, alpha: (u: number) => Math.max(0, 1 - u * u * 1.5) };
    fx.ribbon({ name: 'yoke', segments: 20, taper: () => 1, width: 0.082, color: 'secondary', glow: 0, close: cordClose,
      path: (s, u) => {
        const x = (2 * s - 1) * (span + 0.085);
        return [x, pole(x, u), poleZ(x)];
      } });
    fx.ribbon({ name: 'yoke', segments: 20, taper: () => 1, width: 0.032, color: 'accent', glow: 0, close: cordClose,
      path: (s, u) => {
        const x = (2 * s - 1) * (span + 0.085);
        return [x, pole(x, u) + 0.022, poleZ(x) + 0.012];
      } });
    fx.shape(porter, { name: 'carrier', pos: [0, 0, 0], facing: 'upright', size: 1, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: { stride: stride * motion, stepLift: 0.52 * stride * motion, gait, bob, brace: u => pole(0.348, u) - bob(u) - 0.38 } });

    for (const side of [-1, 1]) {
      const hook = side * span;
      // Each pail hangs at the depth of its hook on the slanted pole; its two sling straps bow forward in space.
      const hookZ = poleZ(hook);
      // Shorten the sling for a deep bucket on a heavily bowed yoke. Reserve
      // clearance for the foot on the inside of each swing as well.
      const sling = drop * (1.22 - flex * 1.24 - bounce - span * (0.078 + Math.abs(bias)) - radius * 0.86);
      const inward = Math.min(1, (span - radius * 0.82 - stride - 0.04) / (sling * swing * power));
      const angle = (u: number) => {
        const arc = motion * swing * power * (0.8 * Math.sin(gait(u) - lag + side * 0.48)
          + 0.2 * Math.sin(2 * gait(u) + side * lag));
        return arc * (side * arc < 0 ? inward : 1);
      };
      const tip = (u: number) => 0.48 * angle(u);
      const center = (u: number): Vec2 => [hook + sling * Math.sin(angle(u)), pole(hook, u) - sling * Math.cos(angle(u))];
      for (const edge of [-1, 1]) {
        fx.ribbon({ name: 'handles', width: 0.052, taper: () => 1, segments: 6, color: 'secondary', glow: 0, close: cordClose,
          path: (s, u) => {
            const [x, y] = center(u);
            const a = tip(u);
            const dx = edge * radius * (0.71 + 0.24 * (1 - s));
            const dy = radius * 0.42;
            const top = pole(hook, u);
            return [hook + s * (x + dx * Math.cos(a) - dy * Math.sin(a) - hook),
              top + s * (y + dx * Math.sin(a) + dy * Math.cos(a) - top),
              hookZ + 0.035 * Math.sin(Math.PI * s)];
          } });
      }
      fx.shape(stavePail, { name: 'pails', size: radius, facing: 'upright',
        pos: (u: number): [number, number, number] => {
          const [x, y] = center(u);
          return [x, y, hookZ];
        }, rot: tip, close, glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { bands: Math.round(hoops), slosh: u => -0.11 * motion * Math.sin(gait(u) + side * 0.48 - lag * 1.7) } });
    }
    fx.sound('hit', { volume: 0.08, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'ambient.shoulder-pails',
  title: 'Swinging shoulder pails',
  category: 'ambient',
  use: 'Track the waist of a walking water carrier to swing two full buckets from a bending shoulder pole.',
  find: {
    en: ['swinging shoulder pails walk', 'water carrier walk cycle', 'buckets on a shoulder yoke', 'bobbing carrying pole', 'swaying water buckets'],
    zh: ['挑水走路', '扁担挑水', '水桶摇摆', '挑夫步态', '肩挑水桶'],
  },
  events: ['footstep'],
  timing: 'loop', duration: 1, release: 0.4, attack: 0,
  extent: 1.74, extentMax: 2.13,
  kind: 'figure', objects: ['carrier'],
  params: {
    span: { default: 1.02, min: 0.91, max: 1.26, about: 'Distance from the shoulder to each suspension point.' },
    drop: { default: 0.94, min: 0.76, max: 1, about: 'Fraction of the available ground clearance used to suspend the buckets.' },
    radius: { default: 0.37, min: 0.25, max: 0.43, about: 'Size of the tapered pails and their handle spread.' },
    swing: { default: 0.38, min: 0.11, max: 0.54, about: 'Swing angle of the handles in radians.' },
    stride: { default: 0.31, min: 0.16, max: 0.41, about: 'Reach and lift of the walking feet.' },
    bounce: { default: 0.046, min: 0.015, max: 0.073, about: 'Vertical shoulder movement on each footfall.' },
    flex: { default: 0.094, min: 0.025, max: 0.16, about: 'Bend of the yoke beneath the load.' },
    hoops: { default: 2, min: 2, max: 4, about: 'Number of reinforcing bands around each bucket.' },
  },
  variants: {
    fullLoad: { about: 'A slow careful walk with deep blue pails on a bowed pole.', speed: 0.74,
      colors: ['#3298bc', '#254061', '#93eee7'], params: { flex: 0.15, swing: 0.14, radius: 0.43, stride: 0.21 } },
    quickStep: { about: 'Short handles and small red pails swing high during a brisk delivery.', speed: 1.27,
      colors: ['#e85e47', '#662941', '#ffd382'], params: { radius: 0.26, drop: 0.77, swing: 0.53, stride: 0.4, bounce: 0.07 } },
    cooper: { about: 'Wide spacing and extra brass hoops show off a matched pair of wooden buckets.',
      colors: ['#b97238', '#653631', '#f4c669'], params: { span: 1.24, hoops: 3, flex: 0.045, drop: 0.86 } },
  },
  build: walk(1),
  reduced: walk(0.23),
});
