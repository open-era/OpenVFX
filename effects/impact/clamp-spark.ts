import { defineEffect } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'impact.clamp-spark',
  title: 'Single clamp spark',
  category: 'impact',
  use: 'Place the origin at the teeth of a jumper clamp as it bites a live terminal and throws one spark to the right.',
  find: {
    en: ['single spark jumps from clamp', 'jumper cable spark', 'battery clip discharge', 'alligator clamp contact spark', 'one electrical spark'],
    zh: ['电瓶夹冒出一颗火花', '鳄鱼夹放电', '搭电线打火', '夹钳接触火花'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 0.56, extent: 1.8, extentMax: 2.5,
  kind: 'pathpulse', objects: ['clamp'], elemental: true,
  params: {
    clampSize: { default: 1, min: 0.65, max: 1.35, about: 'Scale of the insulated handles and gripping jaws.' },
    gape: { default: 0.22, min: 0.08, max: 0.38, about: 'Opening of each jaw before it snaps shut.' },
    reach: { default: 1.55, min: 0.8, max: 2.15, about: 'Horizontal distance the discharge travels in units.' },
    height: { default: 0.84, min: 0.28, max: 1.38, about: 'Height of the electrical path above the contact.' },
    flight: { default: 0.4, min: 0.27, max: 0.46, about: 'Seconds before the spark burns out.' },
    radius: { default: 0.27, min: 0.17, max: 0.4, about: 'Radius of the hot point and its rays.' },
    trail: { default: 0.41, min: 0.17, max: 0.68, about: 'Fraction of the flight still traced by the live filament.' },
    kinks: { default: 5, min: 2, max: 8, about: 'Number of bends in the discharge path.' },
  },
  variants: {
    static: { about: 'A short, fine snap from a small test clip.', params: { clampSize: 0.76, reach: 0.9, height: 0.4, trail: 0.23, flight: 0.28, radius: 0.19 }, speed: 1.2 },
    jumper: { about: 'A broad battery clamp throws a long hot orange streak.', colors: ['#ff9635', '#a44033', '#ffdc72', '#fffde5'], params: { clampSize: 1.21, gape: 0.35, reach: 2.06, height: 0.51, radius: 0.34, kinks: 2 } },
    liveWire: { about: 'A high blue spark leaves a long zigzag behind it.', colors: ['#54d7ff', '#4846bf', '#6fffea', '#f6ffff'], params: { height: 1.32, trail: 0.67, flight: 0.45, kinks: 7, radius: 0.31 } },
  },
  build(fx) {
    const { clampSize, gape, reach, height, flight, radius, trail, kinks } = fx.p as Record<
      'clampSize' | 'gape' | 'reach' | 'height' | 'flight' | 'radius' | 'trail' | 'kinks', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const turn = fx.rand.angle();
    const contact = 0.066;
    const hold = 0.46;
    const grip = (u: number) => clampSize * k * (1 - Math.max(0, (u - 0.54) / 0.46) ** 2) ** 2;
    const gap = (u: number) => calm ? 0 : gape * Math.max(0, 1 - u * hold / contact) ** 1.5;
    // Both levers turn about the same rivet in staggered depth planes. The teeth meet at the play position.
    for (const side of [-1, 1]) {
      const bar = (x: number, y: number, endX: number, endY: number, width: number,
        color: 'primary' | 'secondary' | 'accent' | 'core', depth = 0) => {
        fx.ribbon({ name: 'clamp', dur: hold, color, segments: 3, taper: () => 1,
          width: u => width * grip(u),
          path(s, u) {
            const px = x + (endX - x) * s;
            const py = y + (endY - y) * s + gap(u) * (px + 0.74) / 0.74;
            const pz = (side * 0.045 + depth) * grip(u);
            return [px * grip(u), side * py * grip(u), pz];
          },
        });
      };
      bar(-1.58, 0.39, -0.68, -0.03, 0.16, 'primary', 0);
      bar(-1.6, 0.4, -0.94, 0.09, 0.25, 'secondary', -0.025 * side);
      bar(-1.56, 0.45, -0.98, 0.18, 0.045, 'accent', 0.03 * side);
      bar(-0.79, -0.03, -0.49, 0.2, 0.15, 'primary', 0);
      bar(-0.54, 0.18, -0.05, 0.13, 0.14, 'primary', 0);
      bar(-0.52, 0.22, -0.075, 0.174, 0.042, 'accent', 0.025 * side);
      bar(-0.085, 0.15, -0.045, 0.012, 0.12, 'accent', 0);
      for (let i = 0; i < 3; i++) {
        const x = -0.19 - i * 0.1;
        bar(x, 0.115 + i * 0.012, x + 0.022, 0.054 + i * 0.012, 0.055, 'primary', 0);
      }
    }
    for (const pin of [0.416, 0.2]) {
      fx.shape(disc, { name: 'clamp', dur: hold, size: u => pin * grip(u),
        pos: u => [-0.74 * grip(u), 0, (pin > 0.3 ? -0.09 : 0.09) * grip(u)], facing: 'upright',
        color: pin > 0.3 ? 'secondary' : 'accent', color2: pin > 0.3 ? 'primary' : 'core', p: { radius: 0.5, hole: -0.3, bloom: 0 } });
    }

    // One moving point and its afterimage sample the very same seeded 3D channel.
    const span = k * (calm ? 0.4 : 1);
    const n = Math.round(kinks) + 1;
    const crest = height * (1 + 0.12 * Math.sin(turn));
    const bend = (i: number) => i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * (0.08 + 0.035 * Math.sin(i * 3.7 + turn));
    const bendZ = (i: number) => i === 0 || i === n ? 0 : (i % 2 ? -1 : 1) * (0.28 + 0.16 * Math.cos(i * 2.9 + turn));
    const point = (t: number): [number, number, number] => {
      const i = Math.min(n - 1, Math.floor(t * n));
      const f = t * n - i;
      const zig = bend(i) + (bend(i + 1) - bend(i)) * f;
      const zigZ = bendZ(i) + (bendZ(i + 1) - bendZ(i)) * f;
      const arcZ = 0.55 * Math.sin(t * Math.PI) * Math.cos(turn);
      return [span * reach * t, span * (crest * t * (2.9 - 2.1 * t) + zig), span * (arcZ + zigZ)];
    };
    const travel = (u: number) => 1 - (1 - u) ** 1.85;
    const heat = (u: number) => (1 - u ** 3) ** 2;
    const hot = radius * k * (calm ? 0.8 : 1) * (1 + 0.18 * fx.look.solid);
    const head = (u: number) => point(travel(u));
    fx.shape(burst, { name: 'contact', at: contact * 0.48, dur: 0.095, rot: turn, size: u => hot * 1.35 * (1 - u) ** 1.4,
      color: 'accent', color2: 'core', glow: 0.75, p: { spikes: 6, inner: 0.24, sharp: 2, jitter: 0.32 } });
    for (const wire of [1, 0.38]) {
      fx.ribbon({ name: 'filament', at: contact, dur: flight, segments: 32,
        path: (s, u) => point(travel(u - Math.min(trail * (1 - u ** 4), u) * (1 - s))),
        width: u => wire * hot * 0.62 * heat(u), taper: s => Math.sqrt(s), glow: 0.8,
        color: wire === 1 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'] });
    }
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'spark', at: contact, dur: flight, pos: head, size: u => hot * 1.9 * heat(u),
        color: 'primary', color2: 'accent', glow: 1, alpha: 0.58 });
    }
    fx.shape(burst, { name: 'spark', at: contact, dur: flight, pos: head, rot: u => turn + (calm ? 0 : u * 1.4),
      size: u => hot * (1.2 + 0.18 * Math.sin(u * 11)) * heat(u), color: 'accent', color2: 'core', glow: 0.92,
      p: { spikes: 4, sharp: 2.3, inner: 0.31, jitter: 0.14 } });
    fx.shape(disc, { name: 'spark', at: contact, dur: flight, pos: head, size: u => hot * 0.6 * heat(u),
      color: 'accent', color2: 'core', glow: 1, p: { radius: 0.48, hole: -0.3, bloom: 0 } });
    fx.sound('hit', { at: contact, volume: 0.24, pitch: 1.7 });
  },
});
