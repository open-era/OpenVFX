import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { foldSheet } from '../../shapes/sheet-fold-stack.ts';

const DURATION = 2.0;
const QUAD = 1.25;
const OFFSET_Y = 0.46;

type Key = 'span' | 'depth' | 'lift' | 'thickness' | 'fan' | 'crease' | 'specks' | 'turn' | 'foldTime';

const params = {
  span: { default: 1, min: 0.72, max: 1.3, about: 'Half-width of the flat sheet in units; the stack is a quarter of it across.' },
  depth: { default: 0.48, min: 0.34, max: 0.62, about: 'Depth of the sheet relative to its half-width, as seen from the 3/4 view.' },
  lift: { default: 1, min: 0.55, max: 1.45, about: 'How high each folding half arcs up off the sheet before it lands.' },
  thickness: { default: 0.045, min: 0.015, max: 0.085, about: 'Height of one layer in the settled stack, relative to the sheet half-width.' },
  fan: { default: 0.012, min: 0, max: 0.04, about: 'Sideways stagger of the stack layers; 0 keeps the pile perfectly aligned.' },
  crease: { default: 0.75, min: 0, max: 1, about: 'Strength of the crease and hem highlights; 0 for none.' },
  specks: { default: 8, min: 2, max: 16, about: 'Dust motes and glints drawn at each fold landing.' },
  turn: { default: 0.36, min: 0.12, max: 0.62, about: 'Yaw of the 3/4 view in radians; 0.12 is nearly straight on, 0.62 is a strong side view.' },
  foldTime: { default: 0.85, min: 0.6, max: 1.15, about: 'Seconds spent on all three folds together.' },
};

function make(fx: Fx<Key>, calm: boolean): void {
  const { span, depth, lift, thickness, fan, crease, specks, turn, foldTime } = fx.p as Record<Key, number>;
  const dur = fx.duration;
  const S = span * Math.sqrt(fx.intensity);
  const yaw = turn;
  const pitch = 0.62;
  const ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const t0 = 0.08;
  const ft = foldTime;
  const fw = ft / 3;
  const f1End = t0 + fw;
  const f2End = t0 + 2 * fw;
  const fEnd = t0 + ft;
  const clearStart = fEnd + 0.5;
  const clearDur = 0.24;

  const project = (x: number, y: number, z: number): [number, number] => {
    const xr = x * ca + z * sa;
    const zr = -x * sa + z * ca;
    return [xr * S, (y * cp - zr * sp) * S];
  };
  const fold = (t: number, a: number, b: number): number => {
    const x = clamp01((t - a) / Math.max(1e-4, b - a));
    return calm ? ease.smooth(x) : ease.inOut(x);
  };
  const pack = (t: number): number => {
    const base = ease.outCubic(clamp01((t - f2End) / Math.max(1e-4, fw)));
    if (calm || t <= fEnd) return base;
    const tau = t - fEnd;
    return base + 0.24 * Math.exp(-8 * tau) * Math.sin(18 * tau);
  };
  const dip = (u: number): number => {
    const t = u * dur;
    if (calm || t <= fEnd) return 0;
    const tau = t - fEnd;
    return -0.07 * Math.exp(-7 * tau) * Math.sin(16 * tau);
  };
  const gone = (u: number): number => ease.inOut(clamp01((u * dur - clearStart) / clearDur));
  const alphaCurve = (u: number): number => Math.pow(Math.max(0, 1 - gone(u)), 0.45);

  fx.shape(foldSheet, {
    name: 'sheet', dur,
    size: [QUAD * S, QUAD * S],
    pos: (u) => [0, (OFFSET_Y + dip(u)) * S],
    alpha: alphaCurve,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2,
    p: {
      f1: (u) => fold(u * dur, t0, f1End),
      f2: (u) => fold(u * dur, f1End, f2End),
      f3: (u) => fold(u * dur, f2End, fEnd),
      lift: lift * (calm ? 0.55 : 1),
      depth, thick: thickness * (fx.look.theme.pixel > 0 ? 1.9 : 1), fan, crease,
      pack: (u) => pack(u * dur),
      gone,
      yaw, pitch,
    },
  });

  const glintCount = Math.max(2, Math.round(specks * 0.75 * fx.intensity));
  const dustCount = Math.max(2, Math.round(specks * fx.intensity));
  const glintBase = {
    name: 'glint', sprite: 'spark' as const, life: [0.16, 0.34] as [number, number],
    speed: [0.22 * S, 0.85 * S] as [number, number], drag: 2.6,
    size: [0.032 * S, 0.07 * S] as [number, number], aspect: [1.2, 2.2] as [number, number],
    sizeOver: (u: number) => 1 - 0.55 * u, alphaOver: fade(0.05, 0.55),
    color: ['core', 'accent', 'primary'] as const, glow: 0.8,
  };
  const dustBase = {
    name: 'dust', sprite: 'puff' as const, life: [0.28, 0.5] as [number, number],
    dir: Math.PI / 2, spread: 1.5, speed: [0.22 * S, 0.9 * S] as [number, number], drag: 2.0,
    gravity: 0.75 * S, size: [0.028 * S, 0.058 * S] as [number, number],
    sizeOver: (u: number) => 0.65 + 0.55 * u, alphaOver: fade(0.08, 0.7),
    color: ['secondary', 'primary', 'accent'] as const, glow: 0.1,
  };

  const line1: [[number, number], [number, number]] = [project(0, 0, -depth), project(0, 0, depth)];
  const line2: [[number, number], [number, number]] = [project(-1, 0, 0), project(0, 0, 0)];
  const line3: [[number, number], [number, number]] = [project(-0.5, 0, -depth), project(-0.5, 0, 0)];
  const lines: [number, [number, number], [number, number]][] = [
    [f1End - 0.015, line1[0], line1[1]],
    [f2End - 0.015, line2[0], line2[1]],
    [fEnd - 0.015, line3[0], line3[1]],
  ];
  for (const [t, a, b] of lines) {
    fx.sprites({ ...glintBase, at: t, emit: 0.045, count: glintCount, from: { shape: 'line', from: a, to: b } });
    fx.sprites({ ...dustBase, at: t, emit: 0.05, count: dustCount, from: { shape: 'line', from: a, to: b } });
  }
  const topX = -0.25 + 3.5 * fan;
  const top = project(topX, 0, -0.5 * depth);
  fx.sprites({
    ...glintBase, at: fEnd + 0.04, emit: 0.08, count: Math.max(3, Math.round(specks * fx.intensity)),
    from: { shape: 'box', w: 0.5 * S, h: 0.26 * S, at: top },
    speed: [0.18 * S, 0.7 * S], life: [0.2, 0.4],
  });

  fx.sound('whoosh', { at: t0, pitch: 0.85, volume: 0.4 });
  fx.sound('whoosh', { at: f1End, pitch: 1.0, volume: 0.42 });
  fx.sound('whoosh', { at: f2End, pitch: 1.16, volume: 0.44 });
  fx.sound('click', { at: fEnd, pitch: 0.72, volume: 0.45 });
  fx.sound('sparkle', { at: fEnd + 0.05, pitch: 1.1, volume: 0.34 });
}

function build(fx: Fx<Key>): void {
  make(fx, false);
}

function reduced(fx: Fx<Key>): void {
  make(fx, true);
}

export default defineEffect({
  id: 'ambient.sheet-fold-stack',
  title: 'Sheet folding into stack',
  category: 'ambient',
  use: 'Play over a loose sheet, cloth or page to show it folding itself three times into a neat layered stack; centre it on the sheet.',
  find: {
    en: ['sheet folding into stack', 'fold a sheet into a stack', 'paper folding into a pile', 'cloth folding into a pile', 'folded sheet stack'],
    zh: ['纸张折叠成堆', '薄片折叠叠好', '布单折叠成叠', '纸页折成方堆', '折叠成纸堆'],
  },
  events: ['ui.select', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.2,
  center: [0, 0.35],
  extentMax: 1.95,
  kind: 'peel',
  objects: ['sheet'],
  params,
  variants: {
    quickSnap: {
      about: 'A fast, snappy fold with high flipping halves that slaps down quickly.',
      params: { foldTime: 0.6, lift: 1.35, thickness: 0.04 },
    },
    handkerchief: {
      about: 'A small neat square of cloth folding in unhurried passes with crisp creases.',
      params: { span: 0.74, depth: 0.4, foldTime: 1.0, crease: 0.9 },
    },
    thickPile: {
      about: 'Low, heavy folds that settle into a chunky, loosely fanned stack.',
      params: { thickness: 0.085, fan: 0.04, lift: 0.58, foldTime: 0.95 },
    },
    parchment: {
      about: 'A warm old parchment folding into a thick, heavily creased stack.',
      colors: ['#e8d6ae', '#8b6b3f', '#ffcf70'], params: { crease: 1.0, thickness: 0.06, foldTime: 0.9 },
    },
    slow: {
      about: 'A slow, wide-arc fold with plenty of dust drifting from every crease.',
      params: { foldTime: 1.15, lift: 1.42, specks: 16 },
    },
    paperDust: {
      about: 'Crisp white paper squares folding into a neat square stack and releasing a soft dust puff at every fold.',
      colors: ['#faf5e9', '#d6cbb4', '#8a7a5c'],
      params: { span: 1.05, depth: 0.5, lift: 0.95, thickness: 0.028, fan: 0.004, crease: 1, specks: 16, foldTime: 0.8 },
      parts: { glint: { off: true } },
      intensity: 1.5, particleSize: 1.9, glow: 1.35,
    },
  },
  build,
  reduced,
});
