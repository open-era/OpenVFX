import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ambient.cricket-hush', title: 'Evening crickets fall silent', category: 'ambient',
  use: 'Place in grass at dusk when a few cricket calls should cut short and leave a still, expectant pause.',
  find: {
    en: ['evening crickets chirp then stop', 'cricket song cuts off', 'night insects fall silent', 'chirping in the grass', 'sudden hush at dusk'],
    zh: ['傍晚蟋蟀叫了几声就停了', '草丛里的蛐蛐', '虫鸣戛然而止', '夜晚突然安静'],
  },
  events: ['enemy.alert'], kind: 'rings', objects: ['cricket', 'grass'],
  timing: 'once', duration: 2.5, extent: 1.95, extentMax: 2.6, center: [0, 0.25],
  params: {
    calls: { default: 4, min: 2, max: 5, about: 'Number of double chirps before the hush.' },
    hush: { default: 0.72, min: 0.48, max: 1.12, about: 'Seconds left in silence after the final chirp.' },
    reach: { default: 1.45, min: 1.08, max: 1.93, about: 'Distance the song carries above the wing.' },
    fan: { default: 1.14, min: 0.72, max: 1.6, about: 'Angle in radians covered by each sound wave.' },
    weight: { default: 0.105, min: 0.068, max: 0.16, about: 'Thickness of the crests of the chirps.' },
    body: { default: 1, min: 0.76, max: 1.22, about: 'Size of the cricket perched on the blade.' },
    blades: { default: 5, min: 3, max: 8, about: 'Number of grass blades beneath the caller.' },
  },
  variants: {
    lastCall: { about: 'Two close, faint calls leave a long pause before danger.', params: { calls: 2, hush: 1.12, reach: 1.12, blades: 3 }, colors: ['#99bbee', '#6666ba', '#baffdf'] },
    meadow: { about: 'A lively chorus over a thick tuft of summer grass.', params: { blades: 8, calls: 5, fan: 1.56, reach: 1.7 }, colors: ['#ade866', '#39887b', '#ffdc71'] },
    moonlit: { about: 'A large, pale caller with three broad calls against moonlit grass.', params: { body: 1.22, blades: 3, fan: 1.44, weight: 0.15, calls: 3 }, colors: ['#80e5ff', '#6552b9', '#e1aeff'] },
  },
  build(fx) {
    const { calls, hush, reach, fan, weight, body, blades } = fx.p as Record<'calls' | 'hush' | 'reach' | 'fan' | 'weight' | 'body' | 'blades', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(calls);
    const end = fx.duration - hush;
    const phrase = Math.min(0.39, (end - 0.1) * 0.94 / n);
    const beat = (end - 0.1 - phrase) / (n - 1);
    const tilt = fx.rand.range(1.93, 2.13);
    const motion = fx.reduced ? 0.18 : 1;
    const dur = fx.duration - 0.12;
    const open = (u: number) => Math.max(0, Math.min(1, u * 11, (1 - u) * 6));
    const stroke = (u: number) => {
      const t = u * dur - 0.1;
      if (t < 0 || t >= n * beat) return 0;
      const q = (t % beat) / phrase;
      return q < 0.65 ? motion * Math.sin(q * Math.PI / 0.65) ** 2 : 0;
    };

    // Curved blades grow from a shared knot under the folded legs.
    for (let i = 0; i < Math.round(blades); i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * fx.rand.range(1.12, 1.79);
      const y = fx.rand.range(-0.47, 0.36);
      const lift = fx.rand.range(0.09, 0.28);
      const root = fx.rand.range(-0.16, 0.16);
      const zTip = (i % 2 === 0 ? 1 : -1) * (0.28 + 0.14 * (i % 3));
      const zRoot = root * 0.6;
      fx.ribbon({ name: 'grass', dur, segments: 12, width: u => k * 0.16 * open(u),
        color: i % 3 === 0 ? ['secondary', 'primary'] : ['secondary', 'accent'],
        taper: s => (1 - s) * (0.42 + 2.8 * s),
        path: (s, u): Vec3 => [
          k * (x * s + root * (1 - s)) * open(u),
          k * (-0.6 + open(u) * (y * s + lift * Math.sin(Math.PI * s) - 0.035 * i * s)),
          k * (zTip * s + zRoot * (1 - s)) * open(u),
        ],
      });
    }
    fx.ribbon({ name: 'grass', dur, segments: 18, width: u => k * 0.15 * open(u), color: ['secondary', 'primary', 'accent'],
      taper: s => Math.sin(Math.PI * s) ** 0.65,
      path: (s, u): Vec3 => [
        k * (s - 0.5) * 3.36 * open(u),
        k * (-0.6 + (0.11 - 0.8 * (s - 0.5) ** 2) * open(u)),
        k * 0.08 * Math.sin(s * Math.PI) * open(u),
      ],
    });

    // A side profile: knees folded high, long feelers and one lifted forewing.
    const perch = (u: number) => k * (-0.6 + 0.13 * open(u));
    const size = (u: number) => k * body * open(u);
    const line = (ax: number, ay: number, bx: number, by: number, bow: number, width: number, feeler = false, za = 0, zb = 0) => {
      fx.ribbon({ name: 'cricket', dur, segments: 10, width: u => width * size(u),
        color: feeler ? ['primary', 'accent'] : ['accent', 'primary'], taper: s => 1 - s * (feeler ? 0.76 : 0.32),
        path: (s, u): Vec3 => [
          size(u) * (ax + (bx - ax) * s),
          perch(u) + size(u) * (ay + (by - ay) * s + bow * s * (1 - s) + (feeler ? 0.11 * stroke(u) * s : 0)),
          size(u) * (za + (zb - za) * s),
        ],
      });
    };
    line(0.33, 0.32, 0.73, 0, 0.14, 0.074, false, 0.1, 0.26);
    line(0.21, 0.28, 0.13, 0, -0.18, 0.067, false, 0.1, 0.22);
    line(0.46, 0.58, 1.38, 0.85, 0.84, 0.085, true, 0.12, 0.54);
    line(0.41, 0.58, 1.07, 1.29, 0.64, 0.078, true, -0.12, -0.54);
    const oval = (x: number, y: number, w: number, h: number, angle: number, color: 'primary' | 'secondary' | 'accent' | 'core', wing = false, z = 0, facing?: 'camera' | Vec3) => {
      fx.shape(disc, { name: 'cricket', dur, size: [u => 1.175 * w * size(u), u => 1.175 * h * size(u)],
        facing,
        pos: u => [x * size(u), perch(u) + size(u) * (y + (wing ? 0.12 * stroke(u) : 0)), z * size(u)],
        rot: u => angle - (wing ? 0.32 * stroke(u) : 0), color, color2: color, p: { hole: -0.1, radius: 0.8, bloom: 0 },
      });
    };
    oval(-0.19, 0.32, 0.62, 0.21, 0.11, 'secondary', false, 0);
    oval(-0.2, 0.47, 0.61, 0.145, -0.14, 'primary', true, 0.13, [0.05, 0.25, 1]);
    oval(0.4, 0.43, 0.26, 0.25, 0, 'accent', false, 0);
    oval(0.49, 0.49, 0.103, 0.111, 0, 'secondary', false, 0.18);
    oval(0.515, 0.53, 0.043, 0.043, 0, 'core', false, 0.24);
    line(-0.52, 0.74, -0.94, 0, 0.02, 0.086, false, 0.34, 0.28);
    line(-0.94, 0, -1.14, 0.015, 0, 0.059, false, 0.28, 0.3);
    line(-0.52, 0.74, -0.04, 0.21, 0.18, 0.14, false, 0.34, 0.14);

    // Two short teeth of sound per wing stroke. No continuation into the silent hold.
    for (let i = 0; i < n; i++) {
      const start = 0.1 + beat * i;
      const direction = tilt + fx.rand.range(-0.09, 0.09);
      const pitch = fx.rand.range(2.15, 2.46);
      const waveSide = i % 2 === 0 ? 1 : -1;
      for (let j = 0; j < 2; j++) {
        const at = start + j * phrase * 0.24;
        const span = fan * (1 - 0.24 * j);
        const dur = phrase * (1 - j * 0.24);
        fx.sound('tick', { at, pitch: pitch * (1 + 0.065 * j), volume: 0.23 - 0.045 * j });
        fx.ribbon({ name: j ? 'echo' : 'chirp', at, dur, segments: 20, glow: 0.35,
          color: j ? ['primary', 'core', 'primary'] : ['secondary', 'accent', 'accent', 'primary'],
          width: u => k * weight * (1.22 - 0.28 * j) * Math.min(1, u * 7, (1 - u) * 5),
          taper: s => Math.sin(s * Math.PI) ** 0.54,
          path: (s, u): Vec3 => {
            const a = direction + span * (s - 0.5) * Math.min(1, (1 - u) * 3.6);
            const r = reach * (0.94 - 0.23 * j - motion * 0.56 * (1 - u) ** 2);
            const zBow = r * (0.34 * Math.sin(s * Math.PI) * waveSide + 0.16 * (j ? -waveSide : waveSide));
            return [k * (-0.24 * body + r * Math.cos(a)), k * (0.1 + r * Math.sin(a)), k * zBow];
          },
        });
      }
    }
    fx.signal('hush', end);
  },
});
