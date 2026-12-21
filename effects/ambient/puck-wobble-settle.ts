import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { rollingPuck } from '../../shapes/rolling-puck.ts';

type Control = 'radius' | 'thickness' | 'tilt' | 'turns' | 'wobbles' | 'settle' | 'stripe' | 'skid';
const tau = 2 * Math.PI;
const eye = 0.58;
const up = Math.sqrt(1 - eye * eye);

function puck(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, thickness, tilt, turns, wobbles, settle, stripe, skid } = fx.p as Record<Control, number>;
    const phase = fx.rand.range(0, tau);
    const stamp = fx.rand.range(0, tau);
    const hand = fx.rand.sign();
    const half = thickness * 0.5;
    const travel = (u: number) => Math.min(1, u / settle);
    const scale = (u: number) => radius * Math.sqrt(fx.intensity) * Math.min(1, u / 0.052, Math.max(0, (0.99 - u) / 0.13));
    const lean = (u: number) => tilt * (calm ? 0.28 : 1) * (1 - travel(u)) ** 1.12;
    // The rim contact runs faster as the axis falls; the printed mark slows down.
    const bearing = (u: number) => {
      const t = travel(u);
      return phase - hand * tau * wobbles * (calm ? 0.19 : 1) * (0.58 * t + 0.42 * t * t);
    };
    const spin = (u: number) => stamp + hand * tau * turns * (calm ? 0.12 : 1) * (1 - (1 - travel(u)) ** 1.7);
    // Rotate a vertical cylinder towards the bearing in world space, then
    // project its normal into the camera's right, up and sight directions.
    const nx = (u: number) => Math.sin(lean(u)) * Math.cos(bearing(u));
    const toward = (u: number) => Math.sin(lean(u)) * Math.sin(bearing(u));
    const ny = (u: number) => up * Math.cos(lean(u)) - eye * toward(u);
    const nz = (u: number) => eye * Math.cos(lean(u)) + up * toward(u);
    const angle = (u: number) => spin(u) + Math.atan2(nx(u), ny(u));
    const height = (u: number) => scale(u) * (Math.sin(lean(u)) + half * Math.cos(lean(u)));
    const contact = (u: number) => scale(u) * (Math.cos(lean(u)) - half * Math.sin(lean(u)));
    const pos = (u: number): [number, number] => [0, height(u) * up];
    const size = (u: number) => scale(u) * 1.18;
    const pose = { nx, ny, nz, half, angle, stripe };

    const bias = (u: number) => contact(u) * Math.sin(lean(u)) * 0.85;
    fx.shape(disc, { name: 'shadow', space: 'ground', color: 'dark', color2: 'dark', glow: 0,
      size: [u => scale(u) * 1.1, u => scale(u) * 1.1 * eye], alpha: fx.look.solid > 0 ? 0.87 : 0.56,
      pos: u => [bias(u) * Math.cos(bearing(u)), -eye * bias(u) * Math.sin(bearing(u))],
      p: { radius: 0.97, hole: -0.2, bloom: 0 } });
    for (let i = 0; i < 2; i++) {
      fx.ribbon({ name: 'skid', space: 'ground', dur: settle * fx.duration, segments: 28, color: ['secondary', 'primary', 'accent'],
        width: t => scale(t * settle) * (i ? 0.075 : 0.13) * (1 - t) ** 0.6 * (calm ? 0.4 : 1),
        alpha: t => 1 - t ** 3, taper: s => Math.sin(Math.PI * s) ** 0.6, glow: 0.34,
        path: (s, t) => {
          const u = t * settle;
          const a = bearing(u) + hand * ((1 - s) * skid + i * Math.PI);
          const r = contact(u) + scale(u) * (0.12 + (1 - s) * 0.24 + i * 0.06);
          return [r * Math.cos(a), -eye * r * Math.sin(a)];
        } });
    }
    fx.shape(rollingPuck, { name: 'puck', pos, size, glow: 0, color: 'primary', color2: 'secondary', color3: 'core', p: pose });
    fx.shape(rollingPuck, { name: 'inlay', pos, size, glow: 0, color: 'accent', color2: 'core', color3: 'secondary', p: { ...pose, stamp: 1 } });
    fx.sound('hit', { at: 0.05 * fx.duration, volume: 0.27, pitch: 1.36 });
    fx.sound('hit', { at: settle * fx.duration, volume: 0.19, pitch: 0.88 });
    fx.signal('settled', settle * fx.duration);
  };
}

export default defineEffect({
  id: 'ambient.puck-wobble-settle', title: 'Spinning puck wobbles then settles', category: 'ambient',
  use: 'Play at the stopping point of a spinning puck as it rocks around its rim and settles flat on the ice.',
  find: { en: ['spinning puck wobbles then settles', 'hockey puck spinning to a stop', 'disk rocks on its rim', 'wobbling disc falls flat'],
    zh: ['冰球旋转摇晃后停稳', '冰球打转', '圆盘边缘摇摆', '圆盘平落'] },
  kind: 'orbit', objects: ['puck', 'inlay'], events: ['hit.light'], timing: 'once', duration: 3.2,
  extent: 1.52, extentMax: 2.05, center: [0, 0.28],
  params: {
    radius: { default: 1, min: 0.66, max: 1.36, about: 'Outside radius of the puck in effect units.' },
    thickness: { default: 0.52, min: 0.32, max: 0.72, about: 'Thickness of the rubber wall in puck radii.' },
    tilt: { default: 0.49, min: 0.19, max: 0.56, about: 'Initial angle off the floor in radians.' },
    turns: { default: 3.3, min: 1.2, max: 4.6, about: 'Turns of the face mark before it stops.' },
    wobbles: { default: 4.2, min: 2.1, max: 5.3, about: 'Circuits of the ground contact before the base lies flat.' },
    settle: { default: 0.73, min: 0.52, max: 0.81, about: 'Fraction of the play until the last wobble ends.' },
    stripe: { default: 0.16, min: 0.08, max: 0.24, about: 'Width of the broken face stripe in puck radii.' },
    skid: { default: 1.7, min: 0.75, max: 2.8, about: 'Length of the curved skid strokes in radians.' },
  },
  variants: {
    heavy: { about: 'A thick practice puck leans once hard and loses its spin early.', params: { thickness: 0.72, turns: 1.45, wobbles: 2.2, settle: 0.55, tilt: 0.55 } },
    slick: { about: 'A slim fast spinner draws long tracks across slick ice.', params: { thickness: 0.35, turns: 4.45, skid: 2.7, settle: 0.8, stripe: 0.1 }, hue: 42 },
    tabletop: { about: 'A small tabletop disk with a broad stripe rocks gently to a stop.', params: { radius: 0.69, stripe: 0.23, tilt: 0.24, wobbles: 3, skid: 1 }, hue: -65 },
  },
  build: puck(false), reduced: puck(true),
});
