import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'radius' | 'height' | 'spacing' | 'coast' | 'rail' | 'ties' | 'wake';
const turn = 2 * Math.PI;

function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

// Follow a straight lead-in, a complete vertical loop and the straight runout.
// Moving outward along the normal puts the truck under the glyph even at the crest.
function ride(d: number, r: number, outward: number): [number, number] {
  const a = Math.max(0, Math.min(turn, d / r));
  return [(r + outward) * Math.sin(a) + (d - r * a), -(r + outward) * Math.cos(a)];
}

function coaster(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { radius, height, spacing, coast, rail, ties, wake } = fx.p as Record<Controls, number>;
    const chars = Array.from(fx.label.trim() || 'RIDE');
    const advance = chars.map(c => /\s/.test(c) ? 0.55 : /[ijlI1!.,]/.test(c) ? 0.74 : /[MW@]|[^ -~]/.test(c) ? 1.42 : 1.1);
    const units = advance.reduce((a, b) => a + b, 0);
    const h = height * Math.min(1, 1.8 * radius / units);
    const pitch = h * spacing;
    const length = units * pitch;
    const half = length / 2;
    const wheelLine = 0.76 * h;
    const railRadius = radius + wheelLine;
    const gap = rail * 2.15;
    const shine = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1);
    const count = Math.round(ties);
    const retract = (u: number) => smooth((u - 0.855) / 0.11);
    const track = (u: number) => smooth(u / 0.095) * (1 - retract(u));
    const runout = railRadius + gap + 0.42;
    const travel = (u: number) => {
      const lead = Math.min(half, runout - half - 0.12);
      if (calm) return 0;
      const t = smooth((u - 0.11) / 0.73);
      return (radius * turn + 2 * lead) * (t + coast * Math.sin(turn * t) / turn) - lead;
    };

    // Each sleeper bridges both rails; the bright inner edge faces the wheels.
    for (let i = 0; i < count; i++) {
      const d = radius * turn * (i + phase) / count;
      fx.ribbon({ name: 'sleepers', segments: 2, tail: retract, path: s => ride(d, radius, wheelLine + (s * 1.5 - 0.23) * gap),
        width: u => rail * 1.35 * track(u), taper: () => 1, color: 'secondary' });
    }
    for (const outer of [false, true]) {
      const lift = wheelLine + (outer ? gap : 0);
      const color = outer ? 'secondary' : 'primary';
      const width = (u: number) => rail * (outer ? 0.86 : 1.16) * track(u);
      fx.ribbon({ name: 'rails', segments: 96, path: s => ride(turn * radius * s, radius, lift),
        width, tail: retract, taper: () => 1, color, glow: 0.16 });
      fx.ribbon({ name: 'rails', segments: 24, path: s => [(s * 2 - 1) * runout, -radius - lift],
        width, tail: retract, taper: s => Math.min(1, 9 * s, 9 * (1 - s)), color, glow: 0.16 });
    }

    // Short echoes slip back from the last car and disappear as it brakes.
    for (let i = 0; i < 3; i++) {
      const lag = fx.rand.range(0.58, 1.15) * wake;
      const offset = (i - 1) * h * 0.29;
      fx.ribbon({ name: 'slipstream', segments: 22, tail: u => smooth((u - 0.53) / 0.24),
        path: (s, u) => ride(Math.max(-railRadius, travel(u) - half - (1 - s) * lag), radius, offset),
        width: u => rail * shine * (calm ? 0.38 : 1.18) * smooth((u - 0.15) / 0.26) * (1 - smooth((u - 0.53) / 0.24)),
        taper: s => Math.sin(s * Math.PI) ** 0.7, color: ['secondary', 'accent', 'core'], glow: 0.55 });
    }

    const stride = Math.ceil(chars.length / 12);
    let cursor = -half;
    Array.from({ length: Math.ceil(chars.length / stride) }, (_, index) => index * stride).forEach(i => {
      const text = chars.slice(i, i + stride).join('');
      const step = advance.slice(i, i + stride).reduce((a, b) => a + b, 0) * pitch;
      const mid = cursor + step / 2;
      cursor += step;
      if (!text.trim()) return;
      const d = (u: number) => travel(u) + mid;
      const angle = (u: number) => Math.max(0, Math.min(turn, d(u) / radius));
      const appear = 0.035 + 0.05 * (mid + half) / length;
      const show = (u: number) => smooth((u - appear) / 0.078) * (1 - smooth((u - 0.825 - appear * 0.38) / 0.073));
      const face = (i / stride) % 2 ? 'accent' : 'primary';
      fx.ribbon({ name: 'cars', segments: 10, tail: u => smooth((u - 0.825 - appear * 0.38) / 0.073),
        path: (s, u) => ride(d(u) + (s - 0.5) * step * 0.86, radius, h * 0.55),
        width: u => h * 0.29 * show(u), taper: s => 0.38 + Math.min(0.62, s * 3, (1 - s) * 3),
        color: ['accent', 'core', 'accent'], glow: 0.14 });
      for (const side of [-1, 1]) {
        fx.shape(disc, { name: 'wheels', pos: u => ride(d(u) + side * step * 0.26, radius, h * 0.69),
          size: u => h * 0.2 * show(u), color: 'secondary', color2: 'core', p: { hole: -0.1, radius: 0.63, bloom: 0 } });
      }
      fx.text({ name: 'letters', text, pos: u => ride(d(u), radius, 0), rot: angle,
        size: u => 1.32 * h * show(u), color: face });
    });
    fx.sound('rise', { at: 0.31, volume: 0.38, pitch: 1.16 });
    fx.sound('sparkle', { at: 1.52, volume: 0.42, pitch: 1.34 });
    fx.sound('hit', { at: 2.47, volume: 0.23, pitch: 1.6 });
  };
}

export default defineEffect({
  id: 'text.loop-coaster', category: 'text', title: 'Letters riding a loop',
  use: 'Center the loop over a reward or finish line to send a short word upside down on a roller coaster.',
  find: {
    en: ['letters riding upside down loop', 'roller coaster text', 'loop the loop lettering', 'word riding a track', 'inverted title ride'],
    zh: ['字母坐过山车', '文字倒挂翻圈', '沿环形轨道移动的文字', '过山车标题'],
  },
  kind: 'glyph', objects: ['rails', 'sleepers', 'cars', 'wheels'], needs: ['text'], elemental: true,
  events: ['victory', 'level.complete'], timing: 'once', duration: 3.2, extent: 3.2, extentMax: 4.1,
  params: {
    radius: { default: 1.72, min: 1.32, max: 2.12, about: 'Radius of the circle traced by the letter centers.' },
    height: { default: 0.77, min: 0.55, max: 0.96, about: 'Height of each rider before fitting the word to the track.' },
    spacing: { default: 1.02, min: 0.9, max: 1.27, about: 'Spacing between cars in letter widths.' },
    coast: { default: 0.62, min: 0.16, max: 0.87, about: 'How much the word slows down while hanging upside down.' },
    rail: { default: 0.098, min: 0.064, max: 0.132, about: 'Rail thickness and separation in track units.' },
    ties: { default: 24, min: 12, max: 36, about: 'Number of cross ties holding the loop together.' },
    wake: { default: 1.24, min: 0.55, max: 1.85, about: 'Reach of the three speed lines behind the train.' },
  },
  variants: {
    express: { about: 'A tight red express races over the crest with a long gold wake.',
      colors: ['#ff5340', '#a72e58', '#ffd349'], speed: 1.34, params: { radius: 1.38, coast: 0.22, wake: 1.78, ties: 16 } },
    hangTime: { about: 'An icy high loop lingers upside down on widely spaced cars.',
      colors: ['#54caff', '#4957b6', '#95fff7'], speed: 0.8, params: { radius: 2.08, spacing: 1.24, coast: 0.86, ties: 34 } },
    skywriting: { about: 'Letters trail light along a smooth double orbit without cars or cross ties.',
      parts: { sleepers: { off: true }, cars: { off: true }, wheels: { off: true } },
      colors: ['#65efdf', '#5680ef', '#ffc34b'], params: { height: 0.94, rail: 0.115, wake: 1.84, spacing: 0.96 } },
  },
  build: coaster(false), reduced: coaster(true),
});
