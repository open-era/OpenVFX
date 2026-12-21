import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cautionBadge, cautionBand } from '../../shapes/overhead-warning-stripes.ts';

type Controls = 'radius' | 'width' | 'count' | 'speed' | 'lean' | 'depth' | 'badge' | 'trim' | 'clearance';

function build(fx: Fx<Controls>): void {
  const { radius, width, count, speed, lean, depth, badge, trim, clearance } = fx.p as Record<Controls, number>;
  const r = radius * Math.sqrt(fx.intensity);
  const start = fx.rand.next();
  const calm = fx.reduced;
  const close = { size: keys([0, 1], [0.14, 1.04], [0.64, 0]) };
  const pulse = (u: number): number => calm ? 0 : Math.sin(TAU * (u * 2 + start));
  // Advance an integral number of stripe pitches per cycle so the join is invisible.
  const phase = (u: number): number => start + (calm ? 0 : Math.round(speed) * u);
  const tape = {
    pos: [0, clearance] as const, size: r / 0.91, close, glow: 0,
    color: 'gold', color2: 'secondary', color3: 'accent',
    p: { count: Math.round(count), phase, depth, lean, halfHeight: width * 0.455, trim },
  } as const;
  fx.shape(cautionBand, { ...tape, name: 'farStripes',
    p: { ...tape.p, face: -1, shade: fx.recoloured('farStripes') ? 0.83 : 0.2 } });
  // The inner rail lies in the ring's plane. Tilt relative to the mesh host's 30 degree view.
  fx.mesh({ name: 'rail', geometry: 'ring3', pos: [0, 0, clearance], size: r * 0.77,
    tilt: Math.asin(depth) - Math.PI / 6, rot: u => TAU * phase(u) / Math.round(count),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.18,
    close, fallback: 'none' });
  fx.shape(cautionBadge, { name: 'warning', pos: u => [0, clearance + r * (0.085 + 0.022 * pulse(u))],
    size: u => r * badge * (1 + 0.04 * pulse(u)), color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0, close });
  fx.shape(cautionBand, { ...tape, name: 'nearStripes',
    p: { ...tape.p, shade: fx.recoloured('nearStripes') ? 0.83 : 0.2 } });
  fx.sound('hit', { volume: 0.32, pitch: 1.5 });
}

export default defineEffect({
  id: 'status.overhead-warning-stripes', category: 'status', title: 'Spinning warning stripes above head',
  use: 'Anchor at the crown of a marked character while an attack is pending, then stop when the danger clears.',
  find: {
    en: ['spinning warning stripes above head', 'rotating hazard tape halo', 'overhead caution stripes', 'danger marker', 'floating warning triangle'],
    zh: ['头顶旋转警示条纹', '危险警戒带光环', '头顶警告标记', '三角感叹号'],
  },
  events: ['debuff.stun'], kind: 'orbit', objects: [],
  timing: 'sustained', duration: 3, release: 0.42, attack: 0,
  center: [0, 0.73], extent: 1.1, extentMax: 1.52,
  params: {
    radius: { default: 0.95, min: 0.68, max: 1.32, about: 'Radius of the cylinder of safety tape.' },
    width: { default: 0.34, min: 0.23, max: 0.44, about: 'Height of the tape as a fraction of its radius.' },
    count: { default: 11, min: 7, max: 16, about: 'Number of diagonal stripes around the full circle.' },
    speed: { default: 7, min: 3, max: 11, about: 'Whole stripe pitches passing the front in three seconds.' },
    lean: { default: 0.5, min: 0.28, max: 0.78, about: 'Diagonal offset from bottom to top in stripe pitches.' },
    depth: { default: 0.42, min: 0.31, max: 0.55, about: 'Projected depth of the ring relative to its radius.' },
    badge: { default: 0.43, min: 0.32, max: 0.62, about: 'Size of the warning sign relative to the ring.' },
    trim: { default: 0.15, min: 0.08, max: 0.26, about: 'Share of tape height used by its two reflective hems.' },
    clearance: { default: 0.73, min: 0.58, max: 1, about: 'Height of the ring centre above the head anchor.' },
  },
  variants: {
    roadwork: { about: 'Broad amber and charcoal stripes mark a construction hazard.',
      colors: ['#ffba16', '#383442', '#ffdb49', '#fff2bb'], params: { count: 8, width: 0.42, speed: 4, lean: 0.36 } },
    lockdown: { about: 'A fast red cordon with a large warning sign marks an imminent strike.',
      colors: ['#ff5340', '#5b1535', '#fff0bb'], params: { speed: 11, badge: 0.61, depth: 0.51, count: 14 } },
    quiet: { about: 'A compact, slow blue band without the badge marks a low priority alert.',
      colors: ['#73ddff', '#28438d', '#a3feeb'], params: { radius: 0.71, speed: 3, width: 0.25 }, parts: { warning: { off: true } } },
  },
  build, reduced: build,
});
