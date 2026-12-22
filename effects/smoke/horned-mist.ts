import { defineEffect, keys, TAU } from '../../core/index.ts';
import { circlingMist, hornedShade } from '../../shapes/horned-mist.ts';

export default defineEffect({
  id: 'smoke.horned-mist',
  title: 'Mist around a horned silhouette',
  category: 'smoke',
  use: 'Place at chest height to frame a horned apparition in drifting banks of fog until the encounter ends.',
  find: {
    en: ['mist around horned silhouette', 'horned shadow in fog', 'demon emerging from mist', 'horned apparition', 'smoky monster outline'],
    zh: ['雾中角魔', '浓雾环绕的双角剪影', '迷雾中的恶魔', '长角黑影'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 6, release: 0.9,
  extent: 2.12, extentMax: 2.64,
  kind: 'fog', objects: ['figure'], elemental: true,
  params: {
    horns: { default: 0.56, min: 0.35, max: 0.72, about: 'Height of the horn tips above the temples.' },
    span: { default: 0.5, min: 0.34, max: 0.66, about: 'How far the horns sweep out before bending back.' },
    shoulders: { default: 0.65, min: 0.47, max: 0.85, about: 'Width of the shadow cloak at its hem.' },
    gaze: { default: 1, min: 0.62, max: 1.38, about: 'Width of the two luminous eye slits.' },
    radius: { default: 1.95, min: 1.64, max: 2.42, about: 'Half-width of the surrounding mist in world units.' },
    billows: { default: 5, min: 2, max: 9, about: 'Number of broad curls across the fog.' },
    roll: { default: 0.21, min: 0.08, max: 0.35, about: 'Vertical sweep of the passing banks.' },
    drift: { default: 1.1, min: 0.35, max: 2.1, about: 'Distance the mist travels in each half cycle.' },
    depth: { default: 0.57, min: 0.36, max: 0.78, about: 'Thickness of the foreground veil across the chest.' },
  },
  variants: {
    frost: { about: 'Long ice-blue horns stand clear above a thin veil.', colors: ['#8edffd', '#354880', '#caf9ff'], params: { horns: 0.72, span: 0.4, depth: 0.38 } },
    ember: { about: 'A broad ember-eyed shadow looms in turbulent red vapour.', colors: ['#c63525', '#641632', '#ffaa3b'], params: { shoulders: 0.85, span: 0.65, gaze: 1.38, roll: 0.34, billows: 8 } },
    distant: { about: 'A small, still watcher peers out of a deep bank of slow mist.', scale: 0.78, speed: 0.65, params: { radius: 2.4, depth: 0.76, drift: 0.43, horns: 0.38, shoulders: 0.48 } },
    portal: { about: 'A dark horned silhouette steps out through a cold blue halo of icy mist.', colors: ['#9ff0ff', '#23407c', '#eeffff'], glow: 2, speed: 0.8, params: { radius: 2.18, horns: 0.64, span: 0.52, shoulders: 0.64, gaze: 1.14, billows: 5, roll: 0.14, drift: 0.65 }, parts: { veil: { off: true }, wisps: { off: true } } },
  },
  build(fx) {
    const { horns, span, shoulders, gaze, radius, billows, roll, drift, depth } = fx.p as
      Record<'horns' | 'span' | 'shoulders' | 'gaze' | 'radius' | 'billows' | 'roll' | 'drift' | 'depth', number>;
    const start = fx.rand.angle();
    const motion = fx.reduced ? 0.2 : 1;
    const k = Math.sqrt(fx.intensity);
    const phase = (u: number) => start + TAU * u;
    const curl = (u: number) => motion * Math.sin(phase(u));
    const clear = keys([0, 1], [0.21, 0.95], [0.77, 0], [1, 0]);
    const mist = { billows, roll: roll * motion, seed: fx.rand.range(1, 27),
      phase: (u: number) => motion * 2.4 * Math.cos(phase(u)), drift: (u: number) => drift * curl(u) };
    fx.shape(circlingMist, {
      name: 'backMist', size: [k * radius, k * 1.91], pos: [0, 0.08 * k],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { ...mist, veil: 1, roll: roll * motion * 0.48 }, close: { size: clear },
    });
    fx.shape(hornedShade, {
      name: 'figure', size: 1.66 * k, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { horns, span, shoulders, gaze, flutter: (u) => 1.5 * curl(u) },
      close: { size: keys([0, 1], [0.45, 0], [1, 0]) },
    });
    for (const side of [-1, 1]) {
      fx.shape(circlingMist, {
        name: 'wisps', size: [radius * 0.49 * k, depth * 0.58 * k],
        pos: (u) => [k * radius * side * (0.52 + 0.065 * curl(u)), k * (-0.23 + side * 0.18 * curl(u))],
        rot: side * 0.28, color: 'primary', color2: 'accent', color3: 'core', glow: 0.1,
        p: { ...mist, seed: fx.rand.range(1, 27), drift: (u) => -side * drift * curl(u) },
        close: { size: keys([0, 1], [0.15, 0.85], [0.43, 0], [1, 0]) },
      });
    }
    fx.shape(circlingMist, {
      name: 'veil', size: [k * radius, k * depth],
      pos: (u) => [0, k * (-0.78 - 0.48 * (depth - 0.57) + roll * 0.29 * curl(u))],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.04,
      p: { ...mist, seed: fx.rand.range(1, 27), drift: (u) => -drift * curl(u) },
      close: { size: keys([0, 1], [0.35, 0.92], [0.88, 0], [1, 0]) },
    });
    fx.sound('whoosh', { loop: true, volume: 0.13, pitch: 0.56 });
  },
});
