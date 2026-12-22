import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { motelBulbs, motelCase, motelTube } from '../../shapes/motel-blackout.ts';

const duration = 3.2;
const LIFT = 1.35;
const AWAY = (2 - Math.sqrt(3)) * LIFT;
type Param = 'size' | 'pitch' | 'tubeRadius' | 'interval' | 'decay' | 'bulbs' | 'corner' | 'trim' | 'spill';

function roundedBoxOutline(hw: number, hh: number, cr: number, steps = 4): readonly Vec2[] {
  const r = Math.min(cr, hw * 0.4, hh * 0.45);
  const corners: [number, number, number][] = [
    [hw - r, -hh + r, -Math.PI / 2],
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
  ];
  const pts: Vec2[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

// Bent glass tube paths matching shapes/motel-blackout.ts tubePath() 1:1 in sign units.
const LETTER_STROKES: readonly (readonly (readonly Vec2[])[])[] = [
  // M
  [[[-0.29, -0.48], [-0.29, 0.48]], [[-0.29, 0.48], [0, -0.05]], [[0, -0.05], [0.29, 0.48]], [[0.29, 0.48], [0.29, -0.48]]],
  // O (closed stadium loop: top arc, right vertical, bottom arc, left vertical)
  [[
    ...Array.from({ length: 11 }, (_, j) => {
      const a = Math.PI - (j / 10) * Math.PI;
      return [Math.cos(a) * 0.29, 0.19 + Math.sin(a) * 0.29] as Vec2;
    }),
    ...Array.from({ length: 11 }, (_, j) => {
      const a = -(j / 10) * Math.PI;
      return [Math.cos(a) * 0.29, -0.19 + Math.sin(a) * 0.29] as Vec2;
    }),
    [-0.29, 0.19] as Vec2,
  ]],
  // T
  [[[-0.32, 0.48], [0.32, 0.48]], [[0, 0.48], [0, -0.48]]],
  // E
  [[[-0.29, -0.48], [-0.29, 0.48]], [[-0.29, 0.48], [0.29, 0.48]], [[-0.29, 0], [0.18, 0]], [[-0.29, -0.48], [0.29, -0.48]]],
  // L
  [[[-0.29, 0.48], [-0.29, -0.48]], [[-0.29, -0.48], [0.29, -0.48]]],
];

function strokePoint(pts: readonly Vec2[], s: number): Vec2 {
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(n, s * n));
  const i = Math.min(n - 1, Math.floor(f));
  const t = f - i;
  const a = pts[i]!, b = pts[i + 1]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export default defineEffect({
  id: 'ambient.motel-blackout',
  title: 'Motel sign lights out',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['casework', 'glass'],
  use: 'Centre this on a roadside motel sign at closing time to cut the power one letter at a time, leaving the cold glass visible.',
  find: {
    en: ['motel sign letters extinguish sequentially', 'motel lights out', 'neon letters go dark one by one', 'roadside sign blackout', 'neon marquee shutdown', 'motel sign switches off'],
    zh: ['汽车旅馆招牌逐字熄灭', '霓虹灯依次熄灭', '旅馆招牌断电', '路边灯牌关闭', '霓虹字逐个熄灭'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration,
  center: [0, LIFT],
  extent: 2.95,
  extentMax: 4.25,
  params: {
    size: { default: 1, min: 0.72, max: 1.25, about: 'Scale the sign and glass together about the centre of the T.' },
    pitch: { default: 1, min: 0.91, max: 1.22, about: 'Distance between neighbouring letters before scaling the sign.' },
    tubeRadius: { default: 0.079, min: 0.052, max: 0.102, about: 'Radius of the luminous glass strokes.' },
    interval: { default: 0.44, min: 0.24, max: 0.51, about: 'Seconds between adjacent relays opening, with the last cut kept in place.' },
    decay: { default: 0.14, min: 0.055, max: 0.22, about: 'Seconds of residual discharge in each tube after the relay opens.' },
    bulbs: { default: 3, min: 1, max: 5, about: 'Number of bulbs on each rail per letter, rounded to a whole number.' },
    corner: { default: 0.32, min: 0.17, max: 0.64, about: 'Rounding of the four enamel corners in sign units.' },
    trim: { default: 0.052, min: 0.025, max: 0.1, about: 'Thickness of the contrasting stripe inside the rolled edge.' },
    spill: { default: 0.17, min: 0.08, max: 0.3, about: 'Distance the light from a live letter spreads across the case.' },
  },
  variants: {
    desert: {
      about: 'Wide turquoise tubes and coral rails take their time going out on a long highway sign.',
      colors: ['#45ffe3', '#315fa7', '#ff664b', '#fff0bd'], params: { pitch: 1.2, interval: 0.51, corner: 0.6, bulbs: 2, decay: 0.21 },
    },
    brownout: {
      about: 'A tight amber marquee holds for a beat before its thin letters fail in quick succession.',
      colors: ['#ffad31', '#c73728', '#fff39a', '#fff8d2'], params: { interval: 0.24, pitch: 0.93, tubeRadius: 0.06, bulbs: 5, trim: 0.085 },
    },
    bareGlass: {
      about: 'Only the pink neon tubing and its violet afterglow remain, for mounting on an existing facade.',
      colors: ['#ff4094', '#7b45ea', '#ff97cf', '#ffe6fc'], params: { spill: 0.27, tubeRadius: 0.096 },
      parts: { casework: { off: true }, bulbs: { off: true } },
    },
  },
  build(fx) {
    const { size, pitch, tubeRadius, interval, decay, bulbs, corner, trim, spill } = fx.p as Record<Param, number>;
    const span = 2.5 * pitch + 0.12;
    const light = fx.look.backdrop === 'light';
    // Keep the sockets registered to the sign when the spent housing closes away.
    const fadeOnly = fx.reduced && fx.look.solid === 0;
    const fade = (u: number) => 1 - ease.smooth(clamp01((u - 0.86) / 0.115));
    const close = (u: number) => fadeOnly ? 1 : fade(u);
    const caseAlpha = fadeOnly ? fade : 1;
    const dim = (n: number) => (u: number) => n * size * close(u);
    const planeZ = -AWAY;
    // Chunky beveled enamel lightbox cabinet behind the painted face; gl2 keeps it strictly inside motelCase.
    const cabinet = {
      kind: 'extrude' as const,
      depth: 0.36,
      bevel: 0.048,
      outline: roundedBoxOutline(span * 0.96, 0.9, corner * 0.92),
    };
    fx.mesh({
      name: 'casework', geometry: cabinet, pos: [0, AWAY, LIFT], size: (u: number) => size * close(u),
      variation: 0, rot: 0, color: 'secondary', color2: 'secondary', color3: 'accent',
      emissive: 0, rim: 0.24, alpha: caseAlpha,
      fallback: { shape: motelCase, spec: { size: [dim(span + 0.1), dim(1.1)], color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, alpha: caseAlpha, p: { span, corner, trim } } },
    });
    fx.shape(motelCase, {
      name: 'casework', pos: (u: number): Vec3 => [0, LIFT, planeZ + 0.185 * size * close(u)], facing: 'upright',
      size: [dim(span + 0.1), dim(1.1)], color: 'secondary', color2: 'accent', color3: 'primary',
      glow: 0, alpha: caseAlpha, p: { span, corner, trim },
    });
    // Emit all five letters' cold glass tubes together so they batch into a single ribbon item (13 total <= 16).
    const radii: number[] = [];
    const cuts: number[] = [];
    const strengths: number[] = [];
    for (let i = 0; i < 5; i++) {
      cuts.push(2.4 - (4 - i) * interval + fx.rand.range(-0.016, 0.016));
      strengths.push(fx.rand.range(0.85, 1));
      radii.push(tubeRadius * fx.rand.range(0.95, 1.05));
    }
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * pitch;
      const radius = radii[i]!;
      for (const stroke of LETTER_STROKES[i]!) {
        fx.ribbon({
          name: 'glass', segments: Math.max(1, stroke.length - 1),
          path: (s, u) => {
            const sc = size * close(u);
            const [lx, ly] = strokePoint(stroke, s);
            return [(x + lx) * sc, LIFT + ly * sc, planeZ + 0.232 * sc];
          },
          width: u => 2 * (radius + 0.04) * size * close(u),
          taper: () => 1,
          color: 'primary', glow: 0, alpha: u => fade(u) * 0.32,
        });
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * pitch;
      const posAt = (front: number) => (u: number): Vec3 => {
        const s = size * close(u);
        return [x * s, LIFT, planeZ + front * s];
      };
      const cut = cuts[i]!;
      const strength = strengths[i]!;
      const power = (u: number) => strength * (1 - ease.smooth(clamp01((u * duration - cut) / decay)));
      const radius = radii[i]!;
      const shape = { letter: i, radius, spread: spill };
      fx.shape(motelTube, {
        name: 'letters', pos: posAt(0.258), facing: 'upright', size: [dim(0.65), dim(0.83)],
        color: 'primary', color2: light ? 'accent' : 'core', color3: 'secondary',
        glow: 0.68, p: { ...shape, power }, alpha: (u) => power(u) > 0 ? 1 : 0,
      });
      // The filament bulbs run a little longer than the neon on the same circuit.
      const warmth = (u: number) => 1 - ease.smooth(clamp01((u * duration - cut - 0.04) / (decay + 0.06)));
      fx.shape(motelBulbs, {
        name: 'bulbs', pos: posAt(0.212), facing: 'upright', size: [dim(pitch * 0.5), dim(0.9)],
        color: 'accent', color2: light ? 'primary' : 'core', glow: 0.55,
        p: { pitch, count: Math.round(bulbs), radius: 0.074 * strength, power: warmth },
        alpha: (u) => warmth(u) > 0 ? 1 : 0,
      });
      fx.sound('zap', { at: cut, pitch: 1.18 - i * 0.11, volume: 0.17 * strength });
    }
  },
});
