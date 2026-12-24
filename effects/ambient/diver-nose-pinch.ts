import { defineEffect, ease } from '../../core/index.ts';
import { diveHood, diveGoggles, pinchGlove, diveSurface } from '../../shapes/diver-nose-pinch.ts';

export default defineEffect({
  id: 'ambient.diver-nose-pinch',
  title: 'Diver pinching their nose',
  category: 'ambient',
  use: 'Place at the water entry point to show a diver closing thumb and forefinger over the nostrils before sinking.',
  find: {
    en: ['diver clamps nostrils before descent', 'pinch nose before diving', 'hold nose underwater', 'freediver equalizing pressure', 'swimmer holds breath'],
    zh: ['潜水员下潜前捏住鼻子', '捏紧鼻孔', '自由潜水耳压平衡', '游泳憋气入水'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4, extent: 2.6, extentMax: 3.5,
  kind: 'figure', objects: ['diver', 'goggles', 'hand'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.1, about: 'Half-size of the portrait and its waterline.' },
    reach: { default: 0.34, min: 0.24, max: 0.44, about: 'Fraction of the action spent lifting the hand to the nose.' },
    opening: { default: 0.21, min: 0.158, max: 0.255, about: 'Initial gap from the nose centre to each fingertip in portrait radii.' },
    depth: { default: 0.71, min: 0.46, max: 0.89, about: 'Distance the diver swims down in portrait radii.' },
    lens: { default: 1, min: 0.8, max: 1.15, about: 'Height of the two lenses relative to the mask frame.' },
    swell: { default: 0.035, min: 0.012, max: 0.067, about: 'Height of the ripples in portrait radii.' },
    count: { default: 9, min: 4, max: 17, about: 'Number of air beads escaping on descent.' },
  },
  variants: {
    reef: { about: 'A turquoise hood and tangerine glove for a shallow reef swim.',
      colors: ['#1cd4cc', '#153159', '#ff8b35', '#ffffdd'], params: { depth: 0.48, lens: 1.14, swell: 0.019 } },
    plunge: { about: 'A quick deep duck dive with a wide grip and a frothy wake.',
      speed: 1.34, params: { reach: 0.25, depth: 0.89, opening: 0.25, count: 17, swell: 0.063 } },
    training: { about: 'A slow close-up with a bright pink glove and a deliberate squeeze for a tutorial.',
      speed: 0.74, colors: ['#92beff', '#332459', '#ff5485', '#fff4db'], params: { reach: 0.44, count: 4, lens: 0.85 } },
    whiteFizz: { about: 'A dense rise of bright white fizzing bubbles as the diver pinches their nose and sinks.',
      speed: 1.12, params: { count: 17, depth: 0.82, swell: 0.067 },
      parts: { bubbles: { colors: '#f4feff', size: 2, density: 2, glow: 2, speed: 1.5 } } },
  },
  build(fx) {
    const { radius, reach, opening, depth, lens, swell, count } = fx.p as Record<
      'radius' | 'reach' | 'opening' | 'depth' | 'lens' | 'swell' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const glint = fx.rand.range(-0.047, 0.047);
    const motion = fx.reduced ? 0.32 : 1;
    const step = (u: number, start: number, end: number) => ease.smooth(Math.max(0, Math.min(1, (u - start) / (end - start))));
    const seal = reach + 0.12;
    const dive = seal + 0.09;
    const grip = (u: number) => step(u, reach - 0.016, seal);
    const down = (u: number) => step(u, dive, 0.95);
    const bob = (u: number) => motion * 0.022 * Math.sin(phase + u * 9);
    const waterSize = (u: number) => 1 - step(u, 0.82, 0.99);
    const waterY = (u: number) => -0.38 + 0.16 * motion * down(u);
    const wave = (u: number) => phase + motion * 8 * u;
    const headY = (u: number) => 0.125 + bob(u) + 0.038 * grip(u) - motion * depth * down(u);
    const span = (u: number) => (0.84 + 0.06 * step(u, 0, 0.12) - 0.23 * motion * down(u)) * (1 - step(u, 0.74, 0.955));
    // Compare each contour with the same ripple in the water's own coordinates.
    const cut = {
      wave, swell: swell * motion, span: (u: number) => span(u) / Math.max(0.01, waterSize(u)),
      xShift: (u: number) => bob(u) * 0.6 / Math.max(0.01, waterSize(u)),
      yShift: (u: number) => (headY(u) - waterY(u)) / Math.max(0.01, waterSize(u)),
    };
    const portrait = {
      dur: fx.duration, glow: 0, size: (u: number) => r * span(u),
      pos: (u: number): [number, number] => [r * bob(u) * 0.6, r * headY(u)],
    };
    fx.shape(diveHood, { ...portrait, name: 'diver', color: 'primary', color2: 'secondary', color3: 'core', p: { ...cut, grip } });
    fx.shape(diveGoggles, { ...portrait, name: 'goggles', color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...cut, lens, glint: u => glint + 0.04 * grip(u), blink: u => grip(u) * (1 - 0.64 * down(u)) } });
    fx.shape(pinchGlove, { ...portrait, name: 'hand', color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...cut, grip, opening, away: u => (1 - step(u, 0.072, reach)) * (fx.reduced ? 0.48 : 1) } });
    fx.shape(diveSurface, { name: 'water', dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'core',
      size: u => r * waterSize(u), pos: u => [0, r * waterY(u)],
      p: { wave, swell: swell * motion, dive: down } });
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'bubbles', sprite: 'mote', at: dive * fx.duration, emit: 0.24,
        count: count * fx.intensity * (side < 0 ? 0.6 : 0.4), life: [0.27, 0.53],
        from: { shape: 'disc', at: [side * 0.46 * r, -0.29 * r], r: 0.09 * r },
        speed: [0.07 * r, 0.32 * r], gravity: -3.6 * r * motion, drag: 0.6,
        size: [0.02 * r, 0.054 * r], sizeOver: u => (1 - u * u), color: ['primary', 'core', 'accent'], glow: 0.18 });
    }
    fx.signal('pinch', seal * fx.duration);
    fx.signal('descend', dive * fx.duration);
    fx.sound('pop', { at: seal * fx.duration, volume: 0.17 });
    fx.sound('pop', { at: (dive + 0.08) * fx.duration, volume: 0.11 });
  },
});
