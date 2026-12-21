import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { pressing, recordLabel, vinylTrails } from '../../shapes/spinning-vinyl.ts';

const turntable = (calm: boolean) => function build(fx: Fx) {
  const { radius, label, grooves, gleam, count, length, width, turns } = fx.p as Record<
    'radius' | 'label' | 'grooves' | 'gleam' | 'count' | 'length' | 'width' | 'turns', number>;
  const size = radius * Math.sqrt(fx.intensity) / 0.94;
  const phase = fx.rand.next();
  const start = 2 * Math.PI * phase;
  const spin = calm ? 0 : Math.round(turns) * Math.PI * 2;
  const rot = (u: number) => start - spin * u;
  const close = { size: keys([0, 1], [0.12, 1.025], [0.53, 0.29], [0.72, 0]) };
  const azimuth = 0.5 + 0.5 * fx.rand.next();
  const height = size * 0.94;
  // The flat mesh view projects height at 30 degrees. Offset the base along the floor
  // so the spindle projects to the same centre as the printed face even during release.
  const inset = height * (2 - Math.sqrt(3));
  const face = (z: number) => ({ facing: 'upright', pos: [0, height, size * z - inset] } as const);
  // Two matching half pressings leave the spindle eye open all the way through.
  for (const side of [-1, 1]) {
    const outline: [number, number][] = [];
    for (let i = 0; i <= 22; i++) {
      const a = Math.PI * i / 22;
      outline.push([0.935 * Math.cos(a), side * 0.935 * Math.sin(a)]);
    }
    for (let i = 8; i >= 0; i--) {
      const a = Math.PI * i / 8;
      outline.push([0.032 * Math.cos(a), side * 0.032 * Math.sin(a)]);
    }
    fx.mesh({ name: 'vinyl', size, close, pos: [0, inset, height], color: 'secondary', color2: 'primary', color3: 'core',
      geometry: { kind: 'extrude', outline, depth: 0.046, bevel: 0.004 },
      emissive: 0.06, rim: 0.28, fallback: 'none' });
  }
  fx.shape(pressing, {
    ...face(0.024),
    name: 'vinyl', size, close, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { grooves, gleam, tint: fx.recoloured('vinyl') ? 1 : 0,
      azimuth: u => azimuth + (calm ? 0.018 : 0.086) * Math.sin(2 * Math.PI * u) },
  });
  fx.shape(vinylTrails, {
    ...face(0.025),
    name: 'streaks', size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.28,
    p: { angle: rot, inner: 0.94 * label + 0.032, count: Math.round(count), phase, width, length: calm ? length * 0.55 : length },
  });
  fx.shape(recordLabel, {
    ...face(0.027),
    name: 'label', size: size * label, rot, close, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { hole: 0.032 / label },
  });
  fx.sound('hit', { volume: 0.12, pitch: 1.45 });
};

export default defineEffect({
  id: 'ambient.spinning-vinyl',
  title: 'Spinning vinyl color streak blur',
  category: 'ambient',
  use: 'Place at the lower edge of a glossy upright record in a music selector to smear color along its grooves while a track plays.',
  find: {
    en: ['spinning vinyl color streak blur', 'turntable record motion blur', 'rotating LP', 'DJ platter', 'record player reflections'],
    zh: ['旋转黑胶唱片', '唱片机彩色拖影', '打碟光轨', '黑胶唱片动态模糊'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 3, release: 0.48, attack: 0.15,
  center: [0, 1.46], extent: 1.65, extentMax: 2.9,
  kind: 'sweep', objects: ['vinyl', 'label'],
  params: {
    radius: { default: 1.46, min: 0.9, max: 2.05, about: 'Outside radius of the record in effect units.' },
    label: { default: 0.32, min: 0.24, max: 0.43, about: 'Fraction of the record radius covered by the paper label.' },
    grooves: { default: 17, min: 7, max: 26, about: 'Number of fine grooves across the playing surface.' },
    gleam: { default: 0.23, min: 0.06, max: 0.6, about: 'Spread of the reflected light across the lacquer.' },
    count: { default: 7, min: 4, max: 11, about: 'Number of circular color streaks.' },
    length: { default: 2.9, min: 1.2, max: 4.7, about: 'Angular exposure length of the streaks in radians.' },
    width: { default: 0.72, min: 0.36, max: 1, about: 'Share of each track occupied by its streak.' },
    turns: { default: 2, min: 1, max: 4, about: 'Whole revolutions per three-second loop.' },
  },
  variants: {
    single: { about: 'A small red single with a broad label and short reflections for track lists.',
      colors: ['#ffc45a', '#592144', '#ff3857'], params: { radius: 1.05, label: 0.42, count: 4, length: 1.6 } },
    club: { about: 'Dense pink and cyan exposures sweep almost a full lap for fast dance tracks.',
      colors: ['#00faff', '#4934b7', '#ff299a'], params: { label: 0.25, count: 10, length: 4.6, turns: 4 } },
    slowJam: { about: 'Wide amber reflections circle slowly over a warm plum pressing for quiet tracks.',
      colors: ['#ff9637', '#602048', '#ffdd73'], params: { turns: 1, width: 1, gleam: 0.52, count: 5, grooves: 9 } },
  },
  build: turntable(false), reduced: turntable(true),
});
