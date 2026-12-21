import { defineEffect, ease, fade } from '../../core/index.ts';
import { pavementStroke } from '../../shapes/pavement-stroke.ts';

export default defineEffect({
  id: 'light.pavement-ring-stroke',
  title: 'Glowing pavement ring stroke',
  category: 'light',
  use: 'Play at a street waypoint to draw a luminous circle across the paving stones underfoot.',
  find: {
    en: ['glowing pavement ring stroke', 'neon circle drawn on the street', 'paint a waypoint on paving stones', 'ground light tracing a ring'],
    zh: ['发光路面圆环笔触', '地砖上画光圈', '街道路标光环', '地面圆形描边'],
  },
  kind: 'trace',
  objects: ['pavers', 'nib'],
  events: ['ui.select'],
  timing: 'once', duration: 1.5, extent: 2, extentMax: 2.9,
  params: {
    radius: { default: 1.42, min: 0.86, max: 2.05, about: 'Radius to the centre of the painted line in ground units.' },
    width: { default: 0.115, min: 0.065, max: 0.17, about: 'Breadth of the paint left by the nib.' },
    draw: { default: 0.43, min: 0.24, max: 0.59, about: 'Share of the play taken to complete the circle.' },
    courses: { default: 7, min: 4, max: 13, about: 'Rows of paving stones across half the footprint.' },
    bleed: { default: 0.125, min: 0.055, max: 0.155, about: 'Reach of reflected light across the neighbouring stones.' },
    grain: { default: 0.68, min: 0.1, max: 1, about: 'How strongly the grit in the road breaks up the painted edge.' },
    nib: { default: 1.1, min: 0.7, max: 1.55, about: 'Size of the hot leading bead relative to the line.' },
  },
  variants: {
    taxi: { about: 'A wide amber stripe marks a pickup point on large slabs.', colors: ['#ffad1a', '#ac4412', '#ffde55'], params: { courses: 4, width: 0.165, draw: 0.29 } },
    chalk: { about: 'A slim mint line catches on coarse cobbles as it draws slowly.', colors: ['#52ffbd', '#126677', '#b1ffd2'], params: { grain: 1, courses: 12, width: 0.07, draw: 0.58, bleed: 0.065 } },
    beacon: { about: 'A small violet marker snaps on with a large bright tip over the existing road.', colors: ['#ca73ff', '#6632bd', '#ff81d6'], params: { radius: 1, draw: 0.24, nib: 1.5 }, parts: { pavers: { off: true } } },
    liquid: { about: 'A smooth coloured liquid rope traces the circle and leaves the paving dark.', colors: ['#0fc4ff', '#48ffc2', '#e4ffff'], params: { radius: 1.38, width: 0.17, draw: 0.59, bleed: 0.155, grain: 0.1, nib: 1.55 }, parts: { pavers: { off: true } } },
  },
  build(fx) {
    const { radius, width, draw, courses, bleed, grain, nib } = fx.p;
    const size = radius * Math.sqrt(fx.intensity) / 0.71;
    const start = fx.rand.range(-0.12, 0.12);
    const head = (u: number) => ease.out(Math.min(1, u / draw));
    const tail = (u: number) => ease.inOut(Math.max(0, Math.min(1, (u - 0.59) / 0.395)));
    const p = { head, tail, start, width, courses, bleed, grain };
    const body = { space: 'ground' as const, size, dur: fx.duration * 0.95 };
    fx.shape(pavementStroke, { ...body, name: 'pavers', color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.22, alpha: fade(0.055, 0.2), p: { ...p, pass: 0 } });
    fx.shape(pavementStroke, { ...body, name: 'paint', color: 'primary', color2: 'accent', color3: 'core',
      glow: 0.68, alpha: fade(0.04, 0.14), p: { ...p, pass: 1 } });
    fx.shape(pavementStroke, { ...body, name: 'nib', color: 'core', color2: 'accent',
      glow: 0.86, alpha: fade(0.045, draw), dur: body.dur * (draw + 0.1),
      p: { ...p, head: u => head(u * (draw + 0.1)), width: width * nib, pass: 2 } });
    fx.sound('sweep', { volume: 0.34 });
    fx.sound('sparkle', { at: body.dur * draw, volume: 0.2 });
  },
  reduced(fx) {
    const { radius, width, draw, courses, bleed, grain } = fx.p;
    const shape = { space: 'ground' as const, size: radius * Math.sqrt(fx.intensity) / 0.71,
      dur: fx.duration * 0.9, alpha: fade(0.19, 0.55) };
    const p = { width, courses, bleed, grain };
    fx.shape(pavementStroke, { ...shape, name: 'pavers', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, pass: 0 } });
    fx.shape(pavementStroke, { ...shape, name: 'paint', color: 'primary', color2: 'accent', color3: 'core', glow: 0.42, p: { ...p, pass: 1 } });
    fx.sound('sweep', { volume: 0.34 });
    fx.sound('sparkle', { at: fx.duration * 0.95 * draw, volume: 0.2 });
  },
});
