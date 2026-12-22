import { defineEffect } from '../../core/index.ts';

type Controls = Record<'span' | 'tilt' | 'width' | 'drop' | 'pan' | 'settle' | 'halo', number>;
type Line = {
  name: string;
  path: (s: number, u: number) => [number, number, number];
  width: (u: number) => number;
  color: 'primary' | 'secondary' | 'accent' | 'core';
  glow: number;
  alpha?: number;
  taper?: (s: number) => number;
  segments?: number;
};

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function balance(span: number, tilt: number, width: number, drop: number, pan: number,
  settle: number, halo: number, k: number, phase: number, flat: boolean, calm: boolean) {
  const lines: Line[] = [];
  const open = (u: number) => smooth(u / 0.14) * smooth((0.95 - u) / 0.21);
  const angle = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.12) / (settle - 0.12)));
    if (calm) return -tilt * (0.4 + 0.2 * smooth(t));
    return tilt * (0.58 - 1.58 * smooth(t / 0.45) + 0.61 * smooth((t - 0.45) / 0.3)
      - 0.24 * smooth((t - 0.75) / 0.25));
  };
  // Rotate the suspension points in space with a gentle yaw as the beam tips, keeping pan rims horizontal.
  const point = (x: number, u: number, dx = 0, dy = 0, dz = 0): [number, number, number] => {
    const a = angle(u), r = k * open(u);
    const yaw = x * 0.36 * Math.sin(a);
    return [r * (x * Math.cos(a) + dx), r * (x * Math.sin(a) + dy), r * (yaw + dz)];
  };
  const rail = (dz: number) => (s: number, u: number) => point((2 * s - 1) * span, u, 0, 0, dz);
  const weight = (u: number) => width * k * open(u);
  const pulse = (u: number) => 1 + 0.32 * Math.exp(-(((u - (0.066 + 0.45 * settle)) / 0.09) ** 2));
  lines.push({ name: 'radiance', path: rail(-0.1), width: u => weight(u) * halo * pulse(u),
    color: 'secondary', glow: 0.85, alpha: flat ? 1 : 0.28, taper: s => 0.55 + 1.8 * s * (1 - s) });
  lines.push({ name: 'beam', path: rail(0), width: u => weight(u) * 1.65, color: 'primary', glow: 0.35 });
  lines.push({ name: 'filament', path: rail(0.05), width: u => weight(u) * 0.62, color: 'core', glow: 0.95 });
  for (const side of [-1, 1]) {
    const end = side * span;
    for (const corner of [-1, 1]) {
      lines.push({ name: 'cords', path: (s, u) => point(end, u, corner * pan * s, -drop * s),
        width: u => weight(u) * 0.76, taper: () => 1, color: 'secondary', glow: 0.24 });
    }
    lines.push({ name: 'pans', segments: 20,
      path: (s, u) => point(end, u, pan * Math.cos(2 * Math.PI * s), -drop, pan * Math.sin(2 * Math.PI * s) * 0.92),
      width: u => weight(u) * 0.75, taper: () => 1, color: 'primary', glow: 0.25 });
    lines.push({ name: 'pans', path: (s, u) => point(end, u, pan * (2 * s - 1), -drop - pan * 1.6 * s * (1 - s)),
      width: u => weight(u) * 1.5, taper: s => 0.3 + 3.6 * s * (1 - s), color: 'accent', glow: 0.4 });
    lines.push({ name: 'hinges', path: (s, u) => point(end, u, 0, (s - 0.5) * width * 3.6, 0.06),
      width: u => weight(u) * 2.7, taper: s => 1 - Math.abs(2 * s - 1), color: 'accent', glow: 0.6 });
  }
  // A fixed index above the axle makes the changing angle easy to judge.
  lines.push({ name: 'pivot', path: (s, u) => point(0, u, 0, width * (1.35 + 3.4 * s), 0.06),
    width: u => weight(u) * 1.95, taper: s => 1 - s, color: 'accent', glow: 0.32 });
  const gleam = (u: number) => span * (calm ? 0.65 : 1.48 * smooth((u - phase) / settle) - 0.74);
  for (const axis of [0, 1]) {
    lines.push({ name: 'glint', path: (s, u) => {
      const d = (2 * s - 1) * width * (axis ? 2.8 : 4);
      return point(gleam(u) + (axis ? 0 : d), u, 0, axis ? d : 0, 0.1);
    }, width: u => weight(u) * 1.65 * pulse(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
    color: 'core', glow: 1 });
  }
  const radius = width * (1.82 + phase);
  lines.push({ name: 'pivot', path: (s, u) => point(0, u, radius * Math.cos(2 * Math.PI * s),
    radius * Math.sin(2 * Math.PI * s), 0.04), width: u => weight(u) * 0.94,
    taper: () => 1, color: 'accent', glow: 0.4 });
  return lines.map(line => ({ ...line, alpha: (u: number) => (line.alpha ?? 1) * smooth((0.95 - u) / 0.13) }));
}

export default defineEffect({
  id: 'light.tilting-scale-line-glow',
  title: 'Tilting scale line glow',
  category: 'light',
  use: 'Place the pivot between two choices when a glowing balance tips in favour of one side.',
  find: {
    en: ['tilting scale line glow', 'glowing balance beam', 'weighing scales tip', 'scales of justice', 'seesaw light line'],
    zh: ['天平倾斜发光线', '发光天平', '天平横梁摆动', '称重托盘', '平衡光线'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.6, extent: 2.45, extentMax: 3.1,
  kind: 'glow', objects: ['cords', 'pans', 'hinges', 'pivot', 'beam'],
  params: {
    span: { default: 1.66, min: 1.15, max: 2.2, about: 'Distance from the fulcrum to each suspension point.' },
    tilt: { default: 0.38, min: 0.14, max: 0.61, about: 'Deepest tilt of the beam in radians.' },
    width: { default: 0.105, min: 0.075, max: 0.145, about: 'Stroke weight of the beam and its fittings.' },
    drop: { default: 0.78, min: 0.53, max: 1.08, about: 'Vertical distance from each hinge to the pan rim.' },
    pan: { default: 0.44, min: 0.31, max: 0.61, about: 'Half the width of each hanging pan.' },
    settle: { default: 0.65, min: 0.42, max: 0.8, about: 'Fraction of the play spent tipping and settling.' },
    halo: { default: 3.4, min: 2.35, max: 4.8, about: 'Width of the luminous band around the filament in stroke widths.' },
  },
  variants: {
    verdict: { about: 'A heavy gold balance tips sharply for a final verdict.', colors: ['#ffbd35', '#b85520', '#fff199'],
      params: { tilt: 0.58, width: 0.14, settle: 0.46, pan: 0.56 } },
    fineMeasure: { about: 'A long, delicate balance moves slowly for a close comparison.', speed: 0.8,
      params: { span: 2.05, width: 0.078, tilt: 0.18, settle: 0.78, drop: 0.61 } },
    lightBar: { about: 'A bare tipping line overlays an existing scale or meter.', objects: false,
      colors: ['#70ffd6', '#2973fa', '#e9ffff'], params: { halo: 4.5, span: 1.35 } },
  },
  build(fx) {
    const { span, tilt, width, drop, pan, settle, halo } = fx.p as Controls;
    const lines = balance(span, tilt, width, drop, pan, settle, halo, Math.sqrt(fx.intensity),
      fx.rand.range(0.025, 0.17), fx.look.solid > 0, false);
    for (const line of lines) fx.ribbon(line);
    fx.sound('hit', { at: 1.6 * (0.066 + 0.45 * settle), volume: 0.24 });
  },
  reduced(fx) {
    const { span, tilt, width, drop, pan, settle, halo } = fx.p as Controls;
    const lines = balance(span, tilt, width, drop, pan, settle, halo, Math.sqrt(fx.intensity),
      fx.rand.range(0.025, 0.17), fx.look.solid > 0, true);
    for (const line of lines) fx.ribbon(line);
    fx.sound('hit', { at: 1.6 * (0.066 + 0.45 * settle), volume: 0.24 });
  },
});
