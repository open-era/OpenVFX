import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { glow } from '../../shapes/basic.ts';
import { bandedWorld, shepherdBand } from '../../shapes/planetary-ring-wake.ts';

function build(fx: Fx) {
  const { radius, depth, tilt, halfBand, span, waves, bend, moon, globe, drift } = fx.p as
    Record<'radius' | 'depth' | 'tilt' | 'halfBand' | 'span' | 'waves' | 'bend' | 'moon' | 'globe' | 'drift', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const turn = 2 * Math.PI;
  const start = -1.1 + (fx.rand.next() - 0.5) * 1.4;
  const phase = turn * fx.rand.next();
  // Modulate angular velocity without changing the period, including at the seam.
  const angle = (u: number) => start + (fx.reduced ? 0.055 * Math.sin(turn * u) : turn * u + drift * Math.sin(turn * u));
  const close = { size: keys([0, 1], [0.18, 0.94], [0.58, 0.34], [0.78, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.18, 0]), alpha: keys([0, 1], [0.15, 0]) };
  const orbit = 0.73;
  const cs = Math.cos(tilt), sn = Math.sin(tilt);
  const zFactor = Math.min(0.36, Math.sqrt(Math.max(0.1, 1 - depth * depth)) * 0.4);
  // True 3D tilted orbital plane keeping the exact 2D [x, y] ellipse projection and staying tight in 0° perspective.
  const ringAt = (th: number, rNorm: number, zOff = 0): Vec3 => {
    const lx = rNorm * Math.cos(th);
    const ly = rNorm * depth * Math.sin(th);
    return [
      size * (lx * cs - ly * sn),
      size * (lx * sn + ly * cs),
      -size * rNorm * Math.sin(th) * zFactor + zOff,
    ];
  };

  // Back half of the ring shader behind the planet; continuous 3D orbital bands and wake wrap in full depth.
  for (const side of [1, -1]) {
    if (side === -1) {
      fx.shape(bandedWorld, {
        name: 'planet', facing: 'camera', pos: [0, 0, 0],
        size: size * globe, rot: tilt, color: 'primary', color2: 'secondary', color3: 'core',
        p: { depth, phase: u => phase + (fx.reduced ? 0 : turn * u) }, close, glow: 0,
      });
      // Continuous 3D orbital ring bands sweeping behind (-z) and in front of (+z) the gas giant.
      for (const [rOff, wMul, col, g] of [
        [-halfBand * 0.76, 0.03, 'accent', 0.2],
        [halfBand * 0.14, 0.034, 'primary', 0.14],
        [halfBand * 0.78, 0.028, 'secondary', 0.16],
      ] as const) {
        fx.ribbon({
          name: 'rings', segments: 36, color: col, glow: g, close: ribbonClose, alpha: 0.48,
          path: (s): Vec3 => ringAt(s * turn, orbit + rOff),
          width: size * wMul, taper: () => 1,
        });
      }
      // Curved 3D shepherd density wave trailing behind the orbiting moonlet.
      for (const laneSign of [-1, 1] as const) {
        fx.ribbon({
          name: 'ripples', segments: 28, color: ['core', 'accent', 'primary'], glow: 0.48, close: ribbonClose,
          path: (s, u): Vec3 => {
            const lag = Math.max(0.06, s * span * 0.85);
            const th = angle(u) - lag;
            const env = Math.sin(Math.PI * Math.min(1, s));
            const rWave = orbit + laneSign * halfBand * (0.38 + bend * Math.sin(turn * s * waves) * env);
            return ringAt(th, rWave, laneSign * size * 0.015 * env);
          },
          width: size * 0.03, taper: s => Math.sin(Math.PI * s),
        });
      }
      // Glowing 3D moonlet beacon locked to the tilted orbital ring path (closes quickly so it never detaches).
      fx.shape(glow, {
        name: 'moonlet', facing: 'camera',
        pos: (u): Vec3 => ringAt(angle(u), orbit),
        size: size * moon * 1.5, color: 'core', color2: 'accent', glow: 0.65,
        p: { power: 1.5 }, close: { size: keys([0, 1], [0.06, 0]) },
      });
    }
    const p = { depth, halfBand, angle, span, waves, bend, moon, side, tilt };
    const zPlane = -side * 0.04 * size;
    fx.shape(shepherdBand, {
      name: 'rings', facing: 'upright', pos: [0, 0, zPlane], size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...p, layer: 0 }, close, glow: 0.08,
    });
    fx.shape(shepherdBand, {
      name: 'ripples', facing: 'upright', pos: [0, 0, zPlane + 0.01 * size], size, color: 'accent', color2: 'primary', color3: 'core',
      p: { ...p, layer: 1 }, close, glow: 0.48,
    });
    fx.shape(shepherdBand, {
      name: 'moonlet', facing: 'upright', pos: [0, 0, zPlane + 0.02 * size], size, color: 'core', color2: 'secondary', color3: 'accent',
      p: { ...p, layer: 2 }, close, glow: 0.18,
    });
  }
  fx.sound('portal', { loop: true, volume: 0.16, pitch: 0.6 });
}

export default defineEffect({
  id: 'cosmic.planetary-ring-wake',
  title: 'Planetary ring wake',
  category: 'cosmic',
  use: 'Place at the center of a planet on a star map to show a small moon raising ripples as it plows through the rings.',
  find: {
    en: ['ripples trailing in planetary rings', 'shepherd moon wake', 'ringed planet', 'orbital density waves', 'moonlet disturbing an ice belt'],
    zh: ['行星环上的尾波', '牧羊卫星', '行星环涟漪', '星环密度波', '卫星划过冰环'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 6, release: 0.65, attack: 0.22,
  extent: 3.25, extentMax: 4.3,
  kind: 'orbit', objects: ['planet', 'moonlet'],
  elemental: true,
  params: {
    radius: { default: 3.3, min: 2.4, max: 4.3, about: 'Scale of the ring system in world units.' },
    depth: { default: 0.43, min: 0.29, max: 0.68, about: 'Apparent minor to major axis ratio of the orbit.' },
    tilt: { default: 0.31, min: -0.65, max: 0.74, about: 'Angle of the ring plane on screen in radians.' },
    halfBand: { default: 0.175, min: 0.12, max: 0.195, about: 'Half the lane spread as a fraction of the system radius.' },
    span: { default: 3.4, min: 2.1, max: 5.3, about: 'Radians of disturbed material behind the moon.' },
    waves: { default: 7, min: 4, max: 10, about: 'Number of curved wave fronts in the trail.' },
    bend: { default: 0.24, min: 0.08, max: 0.33, about: 'Radial displacement of the lanes in band widths.' },
    moon: { default: 0.072, min: 0.046, max: 0.105, about: 'Radius of the shepherd moon relative to the system.' },
    globe: { default: 0.455, min: 0.31, max: 0.51, about: 'Size of the central gas giant relative to its rings.' },
    drift: { default: 0.19, min: 0.04, max: 0.55, about: 'How much the moon speeds up and slows down on each circuit.' },
  },
  variants: {
    edgeOn: { about: 'A narrow slant of ice seen from near the ring plane.', params: { depth: 0.29, tilt: -0.45, globe: 0.49, waves: 5 }, colors: ['#90e6ff', '#234794', '#77ffdf'] },
    longWake: { about: 'A dense train of waves curls most of the way around a small planet.', params: { span: 5.3, depth: 0.65, waves: 10, globe: 0.33, bend: 0.31 }, speed: 0.75 },
    heavyMoon: { about: 'A large, fast satellite pushes a few broad swells through a wide belt.', params: { moon: 0.105, span: 2.3, waves: 4, tilt: 0.66, halfBand: 0.195 }, speed: 1.35 },
  },
  build,
  reduced: build,
});
