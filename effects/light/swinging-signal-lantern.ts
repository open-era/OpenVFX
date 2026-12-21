import { defineEffect, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { signalLantern } from '../../shapes/signal-lantern.ts';

const duration = 2.66;

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.swinging-signal-lantern',
  title: 'Swinging signal lantern light trail',
  category: 'light',
  use: 'Place at ground level beneath a watch lamp when a guard swings it to signal an alert.',
  find: {
    en: ['swinging signal lantern light trail', 'rocking lamp casting ripples', 'glowing tassel arc', 'pendulum lantern over water'],
    zh: ['摇摆信号灯笼光迹', '晃动的提灯', '流苏弧形拖光', '灯下光波涟漪'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 2.8, elemental: true,
  extent: 1.94, extentMax: 2.46, center: [0, 1.47],
  kind: 'sweep', objects: ['cord', 'lantern', 'tassel'],
  params: {
    swing: { default: 0.76, min: 0.42, max: 0.96, about: 'Starting angle of the hanging cord in radians.' },
    cycles: { default: 1.48, min: 1, max: 1.92, about: 'Number of full pendulum swings during the signal.' },
    lamp: { default: 0.74, min: 0.55, max: 0.88, about: 'Half-height of the lantern including its handle.' },
    length: { default: 0.55, min: 0.34, max: 0.69, about: 'Length of the silk tassel below the foot.' },
    linger: { default: 0.29, min: 0.14, max: 0.42, about: 'Fraction of a swing retained by the luminous tip.' },
    width: { default: 0.115, min: 0.065, max: 0.18, about: 'Full width of the luminous stroke at the tip.' },
    radius: { default: 0.88, min: 0.54, max: 1.13, about: 'Reach of each ripple on the floor.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of rings cast onto the floor during the signal.' },
  },
  variants: {
    harbour: { about: 'A slow blue watch light with broad rings for a quiet quay.', colors: ['#52e7fa', '#3247ac', '#a7ffde'], params: { cycles: 1, swing: 0.49, radius: 1.12, count: 4 } },
    alarm: { about: 'A quick red warning with a wide sweep and a heavy streak.', colors: ['#ff5426', '#a21440', '#ffc545'], params: { cycles: 1.87, swing: 0.93, width: 0.17, count: 7 } },
    firefly: { about: 'A small green lamp with a long silk tail for a woodland path.', colors: ['#b5f247', '#0e7462', '#fff4a6'], params: { lamp: 0.56, length: 0.68, linger: 0.4, radius: 0.58, width: 0.075 } },
  },
  build(fx) {
    const { swing, cycles, lamp, length, linger, width, radius, count } = fx.p as Record<
      'swing' | 'cycles' | 'lamp' | 'length' | 'linger' | 'width' | 'radius' | 'count', number>;
    const calm = fx.reduced;
    const soft = fx.look.solid === 0;
    const phase = fx.rand.range(-0.16, 0.16);
    const side = fx.rand.sign();
    const yaw = fx.rand.range(0.16, 0.34) * fx.rand.sign();
    const turns = calm ? 0.68 : cycles;
    const weight = Math.sqrt(fx.intensity);
    const at = (u: number) => turns * TAU * u + phase;
    const envelope = (u: number) => smooth(u / 0.075) * smooth((0.953 - u) / 0.155);
    const angle = (u: number) => side * swing * (calm ? 0.28 : 1) * Math.cos(at(u)) * (1 - 0.24 * u);
    const pivot = 3.14;
    const arm = 1.38;
    // The floor receives the depth component of the swing. The hanging parts face the viewer.
    const position = (u: number) => {
      const a = angle(u);
      const reach = arm * Math.sin(a);
      return [reach * Math.cos(yaw), pivot - arm * Math.cos(a), reach * Math.sin(yaw)] as const;
    };
    const centre = (u: number) => {
      const [x, y] = position(u);
      return [x, y] as const;
    };
    const tilt = (u: number) => angle(u - 0.032) * 0.65;
    const size = (u: number) => lamp * envelope(u);
    const thread = (s: number, u: number, strand = 0) => {
      const [x, y] = centre(u);
      const turn = tilt(u);
      const a = angle(u - 0.052 - 0.056 * s) * 0.93;
      const drop = length * s * envelope(u);
      const fan = strand * drop * s * 0.26;
      return [x + 0.77 * size(u) * Math.sin(turn) + drop * Math.sin(a) + fan * Math.cos(a),
        y - 0.77 * size(u) * Math.cos(turn) - drop * Math.cos(a) + fan * Math.sin(a)] as const;
    };
    const tip = (u: number) => thread(1, u);
    const pulse = (u: number) => 0.78 + 0.22 * Math.sin(at(u)) ** 2;

    // Each crest stays where the light struck, rather than moving with the next swing.
    const rings = Math.round(count);
    for (let i = 0; i < rings; i++) {
      const start = 0.065 + 0.605 * i / (rings - 1);
      const [x, , z] = position(start);
      const r = radius * fx.rand.range(0.87, 1.03);
      const spread = (u: number) => r * (0.18 + 0.82 * (1 - (1 - u) ** 2));
      fx.ribbon({
        name: 'ripples', space: 'ground', at: start * duration, dur: 0.79, segments: 40,
        path: (s, u) => [x + spread(u) * Math.cos(TAU * s), z + spread(u) * 0.27 * Math.sin(TAU * s)],
        width: u => 0.065 * smooth(u * 7) * (1 - u * u), taper: s => 0.75 - 0.25 * Math.sin(TAU * s),
        color: i % 2 ? ['accent', 'secondary', 'accent'] : ['primary', 'secondary', 'primary'], glow: 0.48,
      });
    }
    if (soft) {
      fx.shape(glow, { dur: duration, name: 'shine', space: 'ground', pos: u => {
        const [x, , z] = position(u);
        return [x, z];
      }, size: [u => radius * envelope(u), u => radius * 0.29 * envelope(u)],
      color: 'secondary', color2: 'primary', glow: 0.9, alpha: u => 0.8 * pulse(u) });
    }
    const anchor = (u: number) => {
      const [x, y] = centre(u);
      return [x * (1 - envelope(u)), y + (pivot - y) * envelope(u)] as const;
    };
    fx.ribbon({ dur: duration, name: 'cord', segments: 4, width: u => 0.055 * envelope(u), taper: () => 1,
      color: ['secondary', 'accent', 'secondary'], path: (s, u) => {
        const [x, y] = centre(u);
        const [ax, ay] = anchor(u);
        return [ax + s * (x - 0.64 * size(u) * Math.sin(tilt(u)) - ax), ay + s * (y + 0.64 * size(u) * Math.cos(tilt(u)) - ay)];
      } });
    fx.shape(disc, { dur: duration, name: 'cord', pos: anchor, size: u => 0.093 * envelope(u),
      color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.58, bloom: 0.15 } });
    if (soft) {
      fx.shape(glow, { dur: duration, name: 'shine', pos: centre, size: u => size(u) * 1.66 * pulse(u),
        color: 'secondary', color2: 'accent', alpha: 0.83, glow: 0.86, p: { power: 1.9 } });
    } else {
      fx.shape(disc, { dur: duration, name: 'shine', space: 'ground', pos: u => {
        const [x, , z] = position(u);
        return [x, z];
      }, size: [u => 0.45 * radius * envelope(u), u => 0.105 * radius * envelope(u)],
      color: 'primary', color2: 'accent', p: { hole: -0.1, radius: 0.58, bloom: 0.15 } });
    }
    fx.shape(signalLantern, { dur: duration, name: 'lantern', pos: centre, size, rot: tilt,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
      p: { shine: pulse, turn: u => 0.2 * Math.sin(at(u)) } });

    // Retrace the actual tip, not the lamp centre. Do not capture its entrance or collapse.
    const stroke = (s: number, u: number) => tip(Math.max(0.075, Math.min(0.798, u) - (1 - s) * linger / turns));
    const band = (u: number) => width * weight * smooth((u - 0.075) * 13) * smooth((0.8 - u) * 9);
    fx.ribbon({ dur: duration, name: 'trail', path: stroke, segments: 38, width: band, taper: s => Math.sqrt(s),
      color: ['secondary', 'primary', 'accent'], glow: 0.78 });
    fx.ribbon({ dur: duration, name: 'trail', path: stroke, segments: 38, width: u => 0.35 * band(u), taper: s => s,
      color: ['primary', 'accent', 'core'], glow: 1 });
    for (const strand of [-1, 0, 1]) {
      fx.ribbon({ dur: duration, name: 'tassel', path: (s, u) => thread(s, u, strand), segments: 10,
        width: u => (strand ? 0.052 : 0.073) * envelope(u), taper: s => 0.45 + 0.7 * s,
        color: strand ? ['secondary', 'primary', 'accent'] : ['accent', 'secondary', 'primary'] });
    }
    fx.shape(disc, { dur: duration, name: 'tassel', pos: u => thread(0.29, u), size: u => 0.087 * envelope(u),
      color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.58, bloom: 0.15 } });
    fx.shape(disc, { dur: duration, name: 'trail', pos: tip, size: u => width * 0.96 * envelope(u) * weight,
      color: 'accent', color2: 'core', glow: 0.94, p: { hole: -0.1, radius: 0.58, bloom: 0.15 } });
    fx.sound('hit', { at: 0.12, pitch: 1.55, volume: 0.26 });
  },
});
