import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Point = [number, number];
type Knob = 'span' | 'height' | 'width' | 'weave' | 'twists' | 'travel' | 'gleam';
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function smooth(t: number) {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
}

function build(fx: Fx<Knob>) {
  const { span, height, width, weave, twists, travel, gleam } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const phase = TAU * fx.rand.next();
  const weight = Math.sqrt(fx.intensity);
  const half = span * 0.5;
  const bend = 0.29 * half;
  const upright = height - bend;
  const turn = Math.PI * bend * 0.5;
  const length = upright + turn + half - bend;
  const thickness = width * weight * (fx.look.theme.pixel > 0 ? 1.13 : 1);
  const fade = (u: number) => 1 - smooth((u - (calm ? 0.71 : 0.81)) / (calm ? 0.24 : 0.13));
  const open = (u: number) => smooth(u / (calm ? 0.26 : 0.08));
  const advance = (u: number) => calm ? 1 : 1 - (1 - clamp(u / travel)) ** 1.36;
  const follow = (u: number) => calm ? 0 : smooth((u - 0.65) / 0.30);

  // Arc length keeps the tips moving at the same speed around both shoulders.
  function frame(side: number, t: number, offset: number): Point {
    const distance = length * t;
    if (distance < upright) return [side * (half + offset), distance];
    if (distance < upright + turn) {
      const angle = (distance - upright) / bend;
      return [side * (half - bend + (bend + offset) * Math.cos(angle)),
        upright + (bend + offset) * Math.sin(angle)];
    }
    return [side * (length - distance), height + offset];
  }

  const dur = fx.duration * 0.94;
  fx.sound('whoosh', { volume: 0.55 });
  fx.sound('chime', { at: travel * dur, volume: 0.68 });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'threshold', dur, segments: 6, color: ['core', 'primary', 'secondary'], glow: 0.42,
      path: (s, u): Vec3 => [side * half * (1 - (1 - s) * (calm ? 1 : 1 - smooth((u - 0.54) / 0.13))), 0, 0],
      width: u => thickness * 0.85 * open(u) * (1 - smooth((u - 0.61) / 0.06)),
      taper: s => 1 - 0.58 * s * s,
    });
    const offset = phase + side * 0.24;
    for (const [i, tone] of (['secondary', 'accent', 'primary'] as const).entries()) {
      const lag = i * 0.026;
      const head = (u: number) => advance((u - lag) * travel / (travel - lag));
      const tail = (u: number) => follow(u - lag * 0.42);
      const wave = (t: number, u: number) => offset + TAU * (twists * t + i / 3 - (calm ? 0 : 0.64 * u));
      // Braid the three strands around a true 3D cylindrical helix along both uprights and across the lintel.
      function thread(t: number, u: number): Vec3 {
        const gather = 0.15 + 0.85 * smooth(t / 0.11) * smooth((1 - t) / 0.13);
        const w = wave(t, u);
        const [x, y] = frame(side, t, weave * gather * Math.sin(w));
        return [x, y, weave * gather * 1.45 * Math.cos(w)];
      }
      const path = (s: number, u: number) => thread(tail(u) + (head(u) - tail(u)) * s, u);
      const body = (u: number) => thickness * open(u) * fade(u) * smooth((head(u) - tail(u)) / 0.08);
      fx.ribbon({
        name: 'silk', path, dur, segments: 44, color: tone, glow: 0.16,
        width: u => body(u) * (i === 0 ? 1.15 : 1),
        taper: s => (0.76 + 0.24 * Math.cos(TAU * twists * s + offset + i * 2)) * (0.52 + 0.48 * smooth(s / 0.09)),
      });
      if (i === 2) fx.ribbon({
        name: 'selvedge', dur, segments: 44, color: 'core', glow: 0.4,
        path: (s, u): Vec3 => {
          const t = tail(u) + (head(u) - tail(u)) * s;
          const [x, y, z] = thread(t, u);
          const angle = clamp((length * t - upright) / turn) * Math.PI / 2;
          const inset = body(u) * 0.23;
          return [x - side * inset * Math.cos(angle), y - inset * Math.sin(angle), z + body(u) * 0.08];
        },
        width: u => body(u) * 0.18, taper: s => Math.sin(Math.PI * s) ** 0.4,
      });
      // A bright, tapered shuttle follows each strand until they knot together overhead.
      fx.ribbon({
        name: 'tips', dur, segments: 8, color: [tone, 'core'], glow: 0.64,
        path: (s, u) => thread(head(u) - (1 - s) * Math.min(0.105, head(u)), u),
        width: u => body(u) * 1.34 * (1 - smooth((u - travel + 0.03) / 0.13)),
        taper: s => Math.sin(Math.PI * s) ** 0.65,
      });
    }
  }

  // A four-point glint marks the instant the two halves meet.
  for (const axis of [-1, 1]) {
    const size = (u: number) => gleam * weight * smooth((u - travel + 0.055) / 0.09)
      * (1 - smooth((u - travel - 0.045) / 0.26));
    fx.ribbon({
      name: 'knot', dur, color: ['accent', 'core', 'accent'], glow: 0.65, segments: 8,
      path: (s, u): Vec3 => [axis === 1 ? (2 * s - 1) * size(u) : 0,
        height + (axis === -1 ? (2 * s - 1) * size(u) * 1.28 : 0),
        axis === 1 ? 0.02 : 0],
      width: u => size(u) * 0.47, taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
    });
  }
}

export default defineEffect({
  id: 'portal.ribbon-doorway', title: 'Ribbon doorway', category: 'portal',
  use: 'Place at the centre of a threshold when a hidden passage appears, leaving the view through it clear.',
  find: {
    en: ['colored ribbons tracing empty doorway', 'braided light door frame', 'empty portal outline', 'silk gate reveal'],
    zh: ['彩带勾勒空门框', '彩色光带门', '传送门轮廓', '丝带显现入口'],
  },
  events: ['teleport.in'], kind: 'sweep', objects: [], elemental: true,
  timing: 'once', duration: 1.85, center: [0, 1.65], extent: 2.18, extentMax: 2.85,
  params: {
    span: { default: 1.9, min: 1.45, max: 2.65, about: 'Distance between the two ribbon bundles.' },
    height: { default: 3.1, min: 2.55, max: 3.65, about: 'Height of the lintel above the threshold.' },
    width: { default: 0.155, min: 0.085, max: 0.19, about: 'Width of each strip of silk.' },
    weave: { default: 0.15, min: 0.075, max: 0.2, about: 'How far the strands curl around each side.' },
    twists: { default: 2.3, min: 1.1, max: 3.6, about: 'Number of turns in each braid.' },
    travel: { default: 0.44, min: 0.31, max: 0.56, about: 'Fraction of the reveal spent climbing the frame.' },
    gleam: { default: 0.35, min: 0.21, max: 0.53, about: 'Reach of the glint at the top join.' },
  },
  variants: {
    festival: { about: 'Wide vermilion and gold braids announce a ceremonial entrance.', colors: ['#ff4259', '#9625be', '#ffca43'], params: { span: 2.55, width: 0.16, twists: 3.4 } },
    frost: { about: 'Fine straight silver and blue threads reveal a narrow ice passage.', colors: ['#8cebff', '#3472ee', '#e4ffff'], params: { span: 1.5, weave: 0.085, twists: 1.1, width: 0.09 }, speed: 0.78 },
    swift: { about: 'A quick low sweep with a large glint marks a shortcut.', params: { height: 2.6, travel: 0.31, gleam: 0.51 }, speed: 1.38, parts: { threshold: { off: true } } },
  },
  build, reduced: build,
});
