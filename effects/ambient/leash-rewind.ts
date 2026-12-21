import { defineEffect } from '../../core/index.ts';
import type { Paint } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

type Point = [number, number];
type Path = (s: number, u: number) => Point;
const tau = 2 * Math.PI;
const duration = 1.55;
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.leash-rewind',
  title: 'Retractable dog leash',
  category: 'ambient',
  use: 'Place the reel at the handler’s hand when the loose dog lead winds back in from the right.',
  find: {
    en: ['dog leash coils back up', 'retractable dog lead', 'leash winds onto reel', 'pet leash clip snaps back', 'reel in slack cord'],
    zh: ['狗绳自动收回', '伸缩牵引绳', '遛狗绳回卷', '牵引绳卷回线盘', '狗绳扣回弹'],
  },
  events: ['hit.light'],
  timing: 'once', duration, kind: 'cord', objects: ['grip', 'reel', 'clasp'],
  center: [1.25, 0], extent: 3.17, extentMax: 4.26,
  params: {
    length: { default: 2.65, min: 1.45, max: 3.42, about: 'Exposed length of lead beyond the guide before winding.' },
    slack: { default: 0.83, min: 0.25, max: 1.24, about: 'Depth of the loose belly in the lead.' },
    width: { default: 0.115, min: 0.08, max: 0.14, about: 'Width of the woven tape on and off the spool.' },
    turns: { default: 2.8, min: 1.65, max: 3.35, about: 'Number of visible wraps once the clasp seats.' },
    radius: { default: 0.84, min: 0.68, max: 0.99, about: 'Outer radius of the hand reel.' },
    clipSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of the swivel and snap hook.' },
    rewind: { default: 0.56, min: 0.36, max: 0.65, about: 'Fraction of the play spent taking up the loose tape.' },
  },
  variants: {
    longLine: { about: 'A fine, long tracking line gathers in a slow sweep.', speed: 0.83,
      params: { length: 3.42, width: 0.084, slack: 1.2, turns: 3.3, rewind: 0.64 } },
    pocket: { about: 'A small coral reel takes up a short walking lead in a quick zip.',
      colors: ['#fa6547', '#54274d', '#ffc65e'], params: { length: 1.5, radius: 0.7, clipSize: 0.8, rewind: 0.37, turns: 2 } },
    vineSnap: { about: 'A stretched green vine snaps back into a tight spiral and its tip bounces once.',
      colors: ['#54ad36', '#164427', '#c1e657'], speed: 1.42,
      params: { length: 3.24, slack: 0.55, width: 0.115, turns: 2.7, radius: 0.99, rewind: 0.38 },
      parts: { grip: { off: true }, reel: { off: true }, paw: { off: true }, clasp: { off: true }, click: { off: true } } },
    heavyDuty: { about: 'A broad blue strap with an oversized brass clasp for a strong pull.',
      colors: ['#4089d6', '#182e58', '#ffb945'], params: { width: 0.14, radius: 0.98, slack: 0.36, clipSize: 1.28, turns: 2.1 } },
    silverFoil: { about: 'A broad reflective silver foil strip glints as it winds back onto a plain hand reel.',
      colors: ['#b9c2cb', '#4e5a66', '#f7fbff', '#ffffff'], speed: 0.92,
      params: { length: 2.9, slack: 0.66, width: 0.14, turns: 2.4, radius: 0.98, rewind: 0.6 },
      parts: { lead: { size: 1.3 }, coil: { size: 1.15 }, paw: { off: true }, clasp: { off: true }, click: { off: true } } },
  },
  build(fx) {
    const { length, slack, width, turns, radius, clipSize, rewind } = fx.p as Record<
      'length' | 'slack' | 'width' | 'turns' | 'radius' | 'clipSize' | 'rewind', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.55, 0.55);
    const drop = fx.rand.range(0.38, 0.79);
    const finish = (u: number) => 1 - smooth((u - 0.78) / 0.18);
    const scale = (u: number) => Math.sqrt(fx.intensity) * finish(u);
    const seat = 0.075 + rewind;
    const pulled = (u: number) => {
      const t = smooth((u - 0.075) / rewind);
      return calm ? 0.6 + 0.4 * t : t;
    };
    const kick = (u: number) => calm ? 0 : Math.sin(Math.PI * smooth((u - seat) / 0.105));
    const guideX = 1.05 * radius;
    const guideY = 0.43 * radius;
    function strip(name: string, path: Path, weight: number, color: Paint, segments = 20) {
      fx.ribbon({ name, segments, head: 1, tail: 0, taper: () => 1, glow: 0,
        path: (s, u) => {
          const [x, y] = path(s, u);
          const k = scale(u);
          return [x * k, y * k];
        }, width: u => weight * scale(u), alpha: u => 1 - smooth((u - 0.87) / 0.09), color });
    }
    function button(name: string, x: number, y: number, r: number, color: 'primary' | 'secondary' | 'accent' | 'core') {
      fx.shape(disc, { name, pos: u => [x * scale(u), y * scale(u)], size: u => 1.28 * r * scale(u),
        color, color2: color, glow: 0, p: { radius: 0.75, hole: -0.15, bloom: 0 } });
    }

    // Fold the grip behind the drum, leaving the hand opening transparent.
    const grip: Path = s => [-radius * (0.38 + 1.41 * Math.sin(Math.PI * s)), radius * (0.69 * Math.cos(Math.PI * s) - 0.055)];
    strip('grip', grip, radius * 0.38, 'secondary');
    strip('grip', grip, radius * 0.22, ['primary', 'accent', 'primary']);
    button('reel', 0, 0, radius, 'primary');
    button('reel', 0, 0, radius * 0.89, 'secondary');
    strip('reel', s => [radius * (0.61 + 0.49 * s), guideY], radius * 0.4, 'secondary', 3);

    // Keep the outside tangent at twelve o'clock. The inner end rotates as
    // the free tape disappears, adding turns without sliding the guide.
    const winding: Path = (s, u) => {
      const loops = 0.64 + (turns - 0.64) * pulled(u);
      const angle = tau * (1 - s) * loops;
      const r = radius * (0.35 + 0.44 * s * loops / turns);
      return [-r * Math.sin(angle), r * Math.cos(angle)];
    };
    const bridge: Path = (s, u) => {
      const [, y] = winding(1, u);
      return [guideX * s, y + (guideY - y) * smooth(s)];
    };
    const band = Math.min(width, 0.39 * radius / turns);
    strip('coil', winding, band, ['accent', 'primary', 'accent', 'primary'], 96);
    strip('coil', bridge, width, 'primary', 16);
    button('reel', 0, 0, radius * 0.317, 'accent');
    button('paw', 0, -0.093 * radius, 0.132 * radius, 'secondary');
    for (const a of [-1.22, -0.41, 0.41, 1.22]) {
      button('paw', 0.202 * radius * Math.sin(a), 0.19 * radius * Math.cos(a), radius * 0.067, 'secondary');
    }

    // The travelling bend drains into the guide before the swivel docks.
    const lead: Path = (s, u) => {
      const t = pulled(u);
      const loose = 1 - t;
      const wave = calm ? 0 : 0.33 * Math.sin(tau * (s + 1.4 * t) + phase) * Math.sin(Math.PI * t);
      const sag = slack * loose * (Math.sin(Math.PI * s) * (0.92 + wave) + s * drop);
      return [guideX + s * (0.13 + length * loose + 0.115 * kick(u)), guideY - sag];
    };
    strip('lead', lead, width * 1.34, 'secondary', 44);
    strip('lead', lead, width, ['primary', 'accent', 'primary'], 44);
    strip('reel', s => [guideX, guideY + (s - 0.5) * radius * 0.43], radius * 0.16, ['accent', 'core', 'accent'], 6);

    // Mount the pear-shaped snap and its sliding gate in the swivel's frame.
    function clasp(local: (s: number) => Point): Path {
      return (s, u) => {
        const [x, y] = lead(1, u);
        const [a, b] = local(s);
        const t = pulled(u);
        const tilt = -0.5 + (calm ? 0 : (0.42 + phase * 0.23) * Math.sin(tau * t - 0.7) * (1 - t) + 0.31 * kick(u));
        return [x + clipSize * (a * Math.cos(tilt) - b * Math.sin(tilt)),
          y + clipSize * (a * Math.sin(tilt) + b * Math.cos(tilt))];
      };
    }
    strip('clasp', clasp(s => [s * 0.23, 0]), 0.16 * clipSize, ['accent', 'secondary', 'accent'], 8);
    strip('clasp', clasp(s => [0.1, (s - 0.5) * 0.23]), 0.075 * clipSize, 'core', 3);
    const hook = clasp(s => {
      const a = tau * s;
      return [0.4 - 0.21 * Math.cos(a), (0.15 - 0.04 * Math.cos(a)) * Math.sin(a)];
    });
    strip('clasp', hook, 0.124 * clipSize, 'secondary', 28);
    strip('clasp', hook, 0.078 * clipSize, ['accent', 'core', 'accent', 'primary', 'accent'], 28);
    strip('clasp', clasp(s => [0.21 + s * 0.12, 0.02 + s * 0.18]), 0.065 * clipSize, 'accent', 4);

    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'click', at: duration * seat, dur: 0.19, head: 1, tail: 0, segments: 4,
        path: (s, u) => {
          const k = scale(seat + u * 0.19 / duration);
          const travel = (calm ? 0.08 : 0.25) * (s + u);
          return [k * (guideX + 0.13 + 0.55 * travel), k * (guideY + side * (0.26 + travel))];
        }, width: u => 0.1 * Math.sqrt(fx.intensity) * (1 - u), taper: s => 1 - s * 0.8, color: ['accent', 'core'] });
    }
    fx.sound('hit', { at: duration * seat, pitch: 1.8, volume: 0.32 });
  },
});
