import { defineEffect, ease, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shutterBlur, shutterLight } from '../../shapes/screen-motion-blur.ts';

type Param = 'angle' | 'shutter' | 'peak' | 'density' | 'breadth' | 'travel';

function exposure(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { angle, shutter, peak, density, breadth, travel } = fx.p as Record<Param, number>;
    const power = Math.sqrt(fx.intensity);
    const axis = angle * Math.PI / 180;
    const envelope = (u: number): number => u < peak
      ? ease.smooth(u / peak)
      : 1 - ease.smooth(clamp01((u - peak) / (0.91 - peak)));
    if (!calm) {
      fx.post(shutterBlur, {
        name: 'exposure', fallback: 'none', alpha: envelope,
        p: { angle: axis, distance: u => 0.5 * shutter * power * envelope(u) },
      });
    }

    // Different depths carry the direction even on hosts without a scene image.
    // In reduced motion the lights hold their positions and only fade.
    const bands = [
      ['exposure', 'primary', 'secondary', 'accent', 0.62, 1.25, 0.44, 0.23],
      ['reflections', 'secondary', 'accent', 'primary', 1.08, 0.83, 0.62, 0.57],
      ['highlights', 'accent', 'primary', 'secondary', 1.52, 0.46, 0.84, 0.91],
    ] as const;
    for (const [name, color, color2, color3, depth, width, opacity, bias] of bands) {
      const own = fx.recoloured(name, true);
      fx.post(shutterLight, {
        name, color: own ? 'primary' : color, color2: own ? 'secondary' : color2,
        color3: own ? 'primary' : color3,
        alpha: u => envelope(u) * opacity * Math.min(1.15, power) * (calm ? 0.7 : 1),
        p: {
          angle: axis, rows: density * (0.7 + depth * 0.35), bias,
          breadth: breadth * width,
          span: u => Math.min(0.98, (0.18 + 4.7 * shutter) * (0.73 + depth * 0.25)
            * (calm ? 0.72 : 0.28 + 0.72 * envelope(u))),
          slide: u => calm ? 0 : travel * depth * ease.outCubic(u),
        },
      });
    }
    fx.sound('whoosh', { volume: 0.38, pitch: 0.9 + 0.18 * travel });
  };
}

export default defineEffect({
  id: 'screen.motion-blur',
  title: 'Motion blur',
  category: 'screen',
  kind: 'deform',
  objects: [],
  use: 'Play across the view during acceleration to blur the scene along the direction of travel, then ease back into focus.',
  find: {
    en: ['motion blur', 'directional blur', 'camera motion blur', 'shutter smear', 'screen blur', 'velocity blur', 'long exposure'],
    zh: ['运动模糊', '动态模糊', '方向模糊', '镜头运动模糊', '速度拖影', '长曝光'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 0.56,
  extent: 4,
  needs: ['scene-image'],
  params: {
    angle: { default: 0, min: -180, max: 180, about: 'Direction of motion in degrees counterclockwise from screen right.' },
    shutter: { default: 0.085, min: 0.025, max: 0.16, about: 'Full exposure length as a fraction of screen height at peak speed.' },
    peak: { default: 0.24, min: 0.14, max: 0.52, about: 'Fraction of the effect spent opening the shutter before focus returns.' },
    density: { default: 9, min: 4, max: 17, about: 'How many rows of defocused lights fit in half the view.' },
    breadth: { default: 0.31, min: 0.16, max: 0.36, about: 'Width of each light trail relative to its row.' },
    travel: { default: 1.25, min: 0.35, max: 2.4, about: 'Distance the light reflections travel in half-screen heights.' },
  },
  variants: {
    shortShutter: {
      about: 'A quick, shallow blur for a short burst of movement.',
      speed: 1.4, params: { shutter: 0.036, peak: 0.17, density: 6, travel: 0.7 },
    },
    vertical: {
      about: 'Vertical streaks follow the view on a fast ascent.',
      params: { angle: 90, shutter: 0.11, density: 13, breadth: 0.19 },
    },
    longExposure: {
      about: 'A slow diagonal exposure stretches broad pools of light through a banking turn.',
      speed: 0.75, params: { angle: -28, peak: 0.42, shutter: 0.15, breadth: 0.34, density: 5, travel: 1.9 },
    },
    iceStreak: {
      about: 'A fast cold pass sweeps long pale ice-white ribbons diagonally across the view.',
      colors: ['#f4feff', '#8af2ff', '#1c5bff'],
      speed: 1.1,
      params: { angle: 10, shutter: 0.14, peak: 0.17, density: 5, breadth: 0.24, travel: 2.4 },
    },
  },
  build: exposure(false),
  reduced: exposure(true),
});
