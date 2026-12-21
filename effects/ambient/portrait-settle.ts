import { defineEffect, clamp01, ease, type Fx } from '../../core/index.ts';
import { portraitCase } from '../../shapes/portrait-settle.ts';

type Param = 'height' | 'aspect' | 'wire' | 'swing' | 'cycles' | 'damping' | 'moulding' | 'twist';
const period = 4;
const settle = 3.12;

function hanging(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { height, aspect, wire, swing, cycles, damping, moulding, twist } = fx.p as Record<Param, number>;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const angle = side * fx.rand.range(0.92, 1.02) * swing * (calm ? 0.13 : 1) * Math.min(1.1, Math.sqrt(fx.intensity));
    const bottom = height + wire, halfWidth = 0.5 * height * aspect;
    const reach = Math.max(1.85, Math.hypot(bottom, halfWidth + 0.14) - 1.5,
      bottom * Math.sin(Math.abs(angle)) + halfWidth * Math.cos(angle) + 0.19);
    // All the pieces share a pivot and a view box, including during the release.
    const panel = {
      pos: [0, -1.6] as const, size: reach, glow: 0,
      close: { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.87)) },
    };
    const geometry = {
      box: reach, height, aspect, wire, angle, damping, moulding,
      cycles: cycles * (calm ? 0.55 : 1), settle, twist: twist * (calm ? 0.12 : 1),
      facing: fx.rand.range(0.94, 1.06),
    };
    fx.shape(portraitCase, { ...panel, name: 'hanger', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...geometry, layer: 0 } });
    fx.shape(portraitCase, { ...panel, name: 'frame', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...geometry, layer: 1 } });
    fx.shape(portraitCase, { ...panel, name: 'portrait', color: 'accent', color2: 'secondary', color3: 'primary',
      p: { ...geometry, layer: 2 } });
    fx.sound('hit', { volume: 0.16, pitch: 0.82 });
    fx.signal('settled', settle);
  };
}

export default defineEffect({
  id: 'ambient.portrait-settle', category: 'ambient', title: 'Swaying portrait comes to rest',
  use: 'Place at a wall nail after a door slams to let a framed portrait swing in diminishing arcs and hang still until stopped.',
  find: {
    en: ['swaying portrait comes to rest', 'hanging portrait swings then stops', 'picture frame settles upright', 'wall painting rocks on its nail', 'damped pendulum picture'],
    zh: ['挂画摆动后静止', '肖像画左右摇晃逐渐停下', '相框摆正', '墙上画像停止晃动'],
  },
  events: ['hit.heavy'], kind: 'jolt', objects: ['frame', 'portrait'],
  timing: 'sustained', duration: period, attack: 0, release: 0.54,
  center: [0, -1.6], extent: 2.7, extentMax: 4.05,
  params: {
    height: { default: 2.6, min: 2.1, max: 3.05, about: 'Outside height of the portrait frame.' },
    aspect: { default: 0.78, min: 0.67, max: 0.93, about: 'Frame width as a fraction of its height.' },
    wire: { default: 0.59, min: 0.36, max: 0.94, about: 'Space from the nail down to the top rail.' },
    swing: { default: 0.45, min: 0.15, max: 0.64, about: 'Angle in radians at the first turning point.' },
    cycles: { default: 2.55, min: 1.5, max: 3.65, about: 'Number of full swings before the frame hangs still.' },
    damping: { default: 2.25, min: 1.25, max: 4.3, about: 'How quickly the wire absorbs the motion.' },
    moulding: { default: 0.15, min: 0.09, max: 0.22, about: 'Carved rail width relative to half the picture height.' },
    twist: { default: 0.26, min: 0.08, max: 0.52, about: 'Peak turn of the frame away from the wall in radians.' },
  },
  variants: {
    miniature: { about: 'A narrow cameo on a long wire barely shifts on its hook.', scale: 0.78, params: { aspect: 0.68, wire: 0.93, swing: 0.17, height: 2.13, cycles: 1.7 } },
    heirloom: { about: 'A heavy gilded oil portrait rocks slowly in a broad carved frame.', colors: ['#d99847', '#3a2134', '#ffedb8'], params: { height: 3, aspect: 0.88, moulding: 0.22, damping: 3.6, cycles: 1.6 } },
    slam: { about: 'A hard slam sends a thin silver frame twisting through wide quick arcs.', colors: ['#98c9dc', '#202849', '#effffc'], params: { swing: 0.63, twist: 0.5, cycles: 3.6, damping: 1.4, moulding: 0.1 } },
  },
  build: hanging(false), reduced: hanging(true),
});
