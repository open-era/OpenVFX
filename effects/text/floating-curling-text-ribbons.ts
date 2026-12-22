import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

const duration = 2.6;
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

type Param = 'span' | 'width' | 'curl' | 'wave' | 'rise' | 'flutter' | 'letters' | 'unroll';

export default defineEffect({
  id: 'text.floating-curling-text-ribbons',
  title: 'Floating curling text ribbons',
  category: 'text',
  use: 'Float a short announcement above a reward or character on a pair of curling streamers.',
  find: {
    en: ['floating curling text ribbons', 'wavy lettering', 'scroll banner', 'floating message streamers', 'curled reward ribbon'],
    zh: ['飘浮卷曲文字丝带', '波浪文字', '卷边横幅', '飘动的文字飘带', '奖励绶带'],
  },
  events: ['pickup.coin'], needs: ['text'],
  timing: 'once', duration, extent: 3.95, extentMax: 5.25, center: [0, 0.66],
  kind: 'strips', objects: [],
  params: {
    span: { default: 4.55, min: 3.5, max: 6, about: 'Length of the front panel between the two folds.' },
    width: { default: 1.32, min: 0.92, max: 1.52, about: 'Breadth of the fabric across the lettering.' },
    curl: { default: 0.78, min: 0.53, max: 1.03, about: 'Radius of the two returning loops.' },
    wave: { default: 0.23, min: 0.08, max: 0.36, about: 'Height of the travelling bend under the letters.' },
    rise: { default: 1.26, min: 0.4, max: 1.95, about: 'Distance the message floats upward.' },
    flutter: { default: 1.4, min: 0.6, max: 2.2, about: 'Number of waves passing through the fabric during the play.' },
    letters: { default: 0.83, min: 0.56, max: 0.94, about: 'Letter height as a fraction of the band, fitted to the message.' },
    unroll: { default: 0.46, min: 0.26, max: 0.8, about: 'Seconds for the streamers to spread to their full span.' },
  },
  variants: {
    pennant: { about: 'A compact red pennant for a quick score callout.', colors: ['#ff8036', '#aa1744', '#ffda68'], speed: 1.24, params: { span: 3.6, width: 1.32, curl: 0.56, rise: 1.8, unroll: 0.28 } },
    royal: { about: 'An ample purple sash with gold piping for a new title.', colors: ['#9d68ed', '#432481', '#ffdc76'], params: { span: 5.8, curl: 1, width: 1.42, wave: 0.12, flutter: 0.7 } },
    breeze: { about: 'Long turquoise streamers ripple slowly above a discovery.', colors: ['#29dfbf', '#116092', '#9fffdf'], speed: 0.8, params: { width: 0.94, wave: 0.34, flutter: 1.9, unroll: 0.77, rise: 0.7 } },
  },
  build: streamers(false),
  reduced: streamers(true),
});

function streamers(calm: boolean) {
  return (fx: Fx<Param>) => {
    const { span, width, curl, wave, rise, flutter, letters, unroll } = fx.p as Record<Param, number>;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const slant = fx.rand.range(0.06, 0.13);
    const k = 0.78 + 0.22 * Math.sqrt(fx.intensity);
    const open = (u: number) => ease.outCubic(clamp01(u * duration / unroll));
    const shut = (u: number) => smooth((0.94 - u) / 0.19);
    const scale = (u: number) => k * open(u) * shut(u);
    const vanish = (u: number) => fx.look.solid > 0 ? (shut(u) > 0.02 ? 1 : 0) : shut(u);
    const time = (u: number) => phase + (calm ? 0 : u * flutter * Math.PI * 2);
    const lift = (u: number) => rise * (calm ? 0.55 : 0.62 * ease.outCubic(u) + 0.38 * u)
      + (calm ? 0 : 0.09 * Math.sin(time(u)));
    const bend = (s: number, u: number) => 5.5 * s - time(u);
    const slope = (s: number, u: number) => slant + wave * 5.5 / span * Math.cos(bend(s, u));
    const zFace = (s: number, u: number) => scale(u) * (-0.02 - 0.14 * (2 * s - 1) ** 2
      + (calm ? 0 : 0.06 * wave * (Math.sin(bend(s, u) * 0.72 + 0.8) - 1)));
    const face = (s: number, u: number, offset = 0, zBias = 0): [number, number, number] => {
      const x = span * (s - 0.5);
      const a = Math.atan(slope(s, u));
      const r = scale(u);
      return [
        r * (x - offset * Math.sin(a)),
        lift(u) + r * (slant * x + wave * Math.sin(bend(s, u)) + offset * Math.cos(a)),
        zFace(s, u) + r * zBias,
      ];
    };

    // The outside edge rolls over, then the back of the cloth curls in towards the message.
    for (const side of [-1, 1]) {
      const end = 0.5 + side * 0.5;
      const path = (s: number, u: number): [number, number, number] => {
        const [x, y, z] = face(end, u);
        const roll = Math.min(1, s / 0.68);
        const tip = smooth((s - 0.55) / 0.45);
        const a = roll * (4.32 + 0.28 * Math.sin(time(u) + side));
        const r = curl * scale(u) * (1 - 0.32 * roll);
        const dx = r * Math.sin(a) - 0.16 * width * scale(u) * (1 - roll) ** 4
          + curl * scale(u) * 2.45 * tip;
        const join = slope(end, u) * dx * (1 - roll) ** 5;
        const dy = r * (1 - Math.cos(a) + 0.7 * roll * roll)
          + curl * scale(u) * (0.85 * smooth((s - 0.68) / 0.32) + 0.24 * tip * Math.sin(time(u) + side));
        const dz = -curl * scale(u) * (1.25 * (1 - Math.cos(a * 0.55)) + 0.9 * tip + (calm ? 0 : 0.22 * Math.sin(time(u) + side) * roll));
        return [x + side * dx, y + side * (join + dy), z + dz];
      };
      // Foreshorten the cloth where it turns edge-on, leaving the inside of the curl open.
      const loop = { dur: duration, path, alpha: vanish, segments: 40, head: (u: number) => smooth((u * duration / unroll - 0.2) / 1.05),
        taper: (s: number) => (1 - 0.42 * s) * (1 - 0.62 * Math.sin(6.35 * s) ** 2) * smooth((1 - s) / 0.18) };
      fx.ribbon({ ...loop, name: 'curls', width: u => width * scale(u), color: ['secondary', 'primary', 'accent', 'primary'] });
      fx.ribbon({ ...loop, name: 'curls', width: u => width * scale(u) * 0.43, color: ['secondary', 'secondary', 'primary', 'accent'] });
    }

    const panel = { dur: duration, alpha: vanish, segments: 38, head: 1, tail: 0, taper: () => 1 };
    fx.ribbon({ ...panel, name: 'silk', path: (s, u) => face(s, u, 0, 0), width: u => width * scale(u), color: ['secondary', 'primary', 'primary', 'secondary'] });
    fx.ribbon({ ...panel, name: 'silk', path: (s, u) => face(s, u, 0, 0.015), width: u => width * scale(u) * 0.79, color: 'secondary' });
    for (const side of [-1, 1]) {
      fx.ribbon({ ...panel, name: 'piping', width: u => width * scale(u) * 0.105,
        path: (s, u) => face(s, u, side * width * 0.418, 0.03), color: ['primary', 'accent', 'accent', 'primary'] });
    }

    // Seat short labels letter by letter on the same curve; keep joined scripts intact.
    const label = fx.label.trim() || 'BONUS';
    const chars = Array.from(label);
    const split = chars.length <= 12 && /^[\x20-\x7e\u3400-\u9fff]+$/.test(label);
    const advances = chars.map(c => /[MW@]|[^\x00-\x7f]/.test(c) ? 1.14 : /[ilI .!]/.test(c) ? 0.48 : 0.83);
    const units = advances.reduce((sum, n) => sum + n, 0);
    const cap = Math.min(width * letters * (/[^\x00-\x7f]/.test(label) ? 0.84 : 1), 0.86 * span / units);
    let pen = -units / 2;
    for (let i = 0; i < (split ? chars.length : 1); i++) {
      const advance = advances[i]!;
      const s = split ? 0.5 + (pen + advance * 0.5) * cap / span : 0.5;
      pen += advance;
      const text = split ? chars[i]! : label;
      if (text.trim()) {
        fx.text({ name: 'letters', text, dur: duration, pos: u => { const [x, y] = face(s, u); return [x, y]; }, alpha: vanish,
          size: u => cap * scale(u) * smooth((u * duration / unroll - 0.04 - 0.14 * s) / 0.4),
          rot: u => Math.atan(split ? slope(s, u) : slant), color: fx.recoloured('letters', true) ? 'primary' : 'core' });
      }
    }
    fx.sound('pop', { at: unroll * 0.33, pitch: 1.18, volume: 0.24 });
  };
}
