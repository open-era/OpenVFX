import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hullRope } from '../../shapes/hull-rope-drop.ts';

type Control = 'radius' | 'boards' | 'drop' | 'pace' | 'offset' | 'width' | 'eye' | 'sway' | 'twists';

function build(fx: Fx<Control>) {
  const { radius, boards, drop, pace, offset, width, eye, sway, twists } = fx.p as Record<Control, number>;
  const scale = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const flat = fx.look.solid > 0;
  const reveal = (u: number) => ease.out(clamp01(u / 0.09)) * ease.inOut(clamp01((0.97 - u) / 0.19));
  const paid = (u: number) => {
    const t = clamp01((u - 0.07) / pace);
    const feed = t - Math.sin(TAU * t) / TAU * 0.68;
    return drop * (fx.reduced ? 0.44 + feed * 0.29 : feed);
  };
  const swing = (u: number) => sway * (fx.reduced ? 0.1 : 1) * Math.sin(phase + TAU * u * 1.28) * (1 - 0.62 * u);
  const drift = (u: number) => phase + (fx.reduced ? 0.28 : 1) * u * TAU;

  for (const [layer, name] of ['hull', 'shadow', 'rope', 'water'].entries()) {
    fx.shape(hullRope, {
      name, dur: fx.duration, size: flat ? u => scale * reveal(u) : scale,
      alpha: flat ? 1 : reveal, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        layer, boards: Math.round(boards), paid, offset, gauge: width, eye, swing, drift, twists,
        tone: fx.recoloured('shadow', true) ? 0.85 : 0.12,
      },
    });
  }
  fx.sound('sweep', { at: fx.duration * (0.07 + pace * 0.22), volume: 0.12, pitch: 0.56 });
  fx.sound('hit', { at: fx.duration * (0.07 + pace), volume: 0.06, pitch: 0.64 });
}

export default defineEffect({
  id: 'shadow.hull-rope-drop', title: 'Rope shadow lowering over a hull', category: 'shadow',
  kind: 'shadow', objects: ['hull', 'rope', 'water'],
  use: 'Center on a boat broadside as a deckhand pays out a mooring line and its loop casts a descending shadow across the planks.',
  find: {
    en: ['lowering rope shadow over hull', 'mooring line shadow descending down a boat', 'paying out a rope over the gunwale', 'looped hawser cast shadow on ship planks'],
    zh: ['绳影沿船身下移', '放下缆绳的投影', '船舷上的绳圈影子', '系泊缆绳垂下'],
  },
  events: ['checkpoint'], timing: 'once', duration: 2.8, extent: 2.7, extentMax: 3.6,
  params: {
    radius: { default: 2.7, min: 1.7, max: 3.6, about: 'Half span of the boat and its wake in world units.' },
    boards: { default: 5, min: 3, max: 8, about: 'Number of strakes between rail and keel.' },
    drop: { default: 0.39, min: 0.22, max: 0.41, about: 'Length of line paid out in boat radii.' },
    pace: { default: 0.67, min: 0.38, max: 0.76, about: 'Fraction of the play spent feeding the line.' },
    offset: { default: 0.32, min: 0.22, max: 0.46, about: 'Sideways cast of the rope shadow in boat radii.' },
    width: { default: 0.024, min: 0.017, max: 0.033, about: 'Radius of the braided rope relative to the boat.' },
    eye: { default: 0.079, min: 0.064, max: 0.092, about: 'Half width of the spliced loop at the end of the line.' },
    sway: { default: 0.066, min: 0.012, max: 0.14, about: 'Sideways drift of the weighted end while it descends.' },
    twists: { default: 12, min: 7, max: 19, about: 'Number of spiral ridges per radius of rope.' },
  },
  variants: {
    tugboat: { about: 'A thick hawser drops quickly from a red harbor tug.', colors: ['#f05c37', '#263953', '#ffcd74'], params: { width: 0.033, eye: 0.09, pace: 0.4, boards: 3, twists: 8 } },
    moonlight: { about: 'A fine line lowers slowly with a long cast in blue moonlight.', colors: ['#779cce', '#233663', '#adeaff'], params: { offset: 0.46, width: 0.018, sway: 0.018, boards: 7 }, speed: 0.76 },
    shortLine: { about: 'A short swinging loop stops halfway down the side of a smaller boat.', params: { radius: 2, drop: 0.28, sway: 0.14, eye: 0.064, offset: 0.24 }, speed: 1.3 },
  },
  build, reduced: build,
});
