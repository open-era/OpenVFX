import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { heatPane, heatReflection, heatMirage, heatGlint } from '../../shapes/light-glass-heat-pulse.ts';

type Controls = 'radius' | 'height' | 'angle' | 'beam' | 'bend' | 'depth' | 'reach' | 'crest' | 'bevel';

function makeBuilder(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, height, angle, beam, bend, depth, reach, crest, bevel } = fx.p as Record<Controls, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const offset = fx.rand.range(-0.075, 0.075);
    const drift = calm ? 0 : 1;
    const pulse = (u: number) => {
      const wave = 0.5 - 0.5 * Math.cos(TAU * u);
      return calm ? 0.56 + 0.12 * wave : wave ** crest;
    };
    const close = { size: (u: number) => Math.max(0, 1 - u / 0.84) ** 2 };
    fx.shape(heatPane, {
      name: 'pane', size, color: 'secondary', color2: 'accent', color3: 'primary',
      glow: 0.08, p: { height, bevel }, close,
    });
    fx.shape(heatReflection, {
      name: 'reflection', size, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0.2, p: { height, angle, offset, beam, drift, bend: u => bend * (0.35 + pulse(u)) }, close,
    });
    // The bent reflection warms before the hot line opens, then holds the heat a little longer.
    fx.shape(heatMirage, {
      name: 'shimmer', size, color: 'secondary', color2: 'primary', color3: 'accent',
      glow: flat ? 0 : 0.65, close,
      p: {
        reach: u => reach * (0.62 + 0.38 * pulse(u)),
        depth: u => depth * (flat ? 0.76 : 1) * (0.42 + 0.58 * pulse(u - 0.045)),
        bend: u => bend * (0.3 + 0.45 * pulse(u)), drift,
        power: u => flat ? 1 : 0.66 + 0.34 * pulse(u),
      },
    });
    fx.shape(heatGlint, {
      name: 'glare', size: u => size * reach * (0.38 + 0.62 * pulse(u + 0.035)),
      color: flat ? 'accent' : 'core', color2: flat ? 'core' : 'accent', glow: flat ? 0 : 0.95, close,
      p: { width: u => (0.034 + 0.036 * pulse(u)) * beam / 0.12, tilt: angle },
    });
    fx.sound('sweep', { pitch: 0.62, volume: 0.16 });
  };
}

export default defineEffect({
  id: 'light.glass-heat-pulse',
  title: 'Pulsing heat glare on glass',
  category: 'light',
  kind: 'shimmer',
  objects: ['pane'],
  use: 'Centre on a hot window or visor for a pulsing spot of glare that buckles the reflected light in place.',
  find: {
    en: ['pulsing heat glare on glass', 'hot window reflection', 'thermal shimmer on a visor', 'pulsating glass glint', 'heat haze on windshield'],
    zh: ['玻璃上的脉动热光', '玻璃热浪反光', '车窗热气闪烁', '面罩眩光', '高温折射'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 2, release: 0.48, elemental: true,
  extent: 1.9, extentMax: 2.6,
  params: {
    radius: { default: 1.9, min: 1.35, max: 2.6, about: 'Half size of the glass and its reflected light.' },
    height: { default: 0.54, min: 0.4, max: 0.72, about: 'Height of the glass relative to its width.' },
    angle: { default: 0.48, min: 0.21, max: 0.74, about: 'Slant of the reflected stripes and the crossing ray.' },
    beam: { default: 0.12, min: 0.075, max: 0.17, about: 'Thickness of the sky reflections and bright line.' },
    bend: { default: 0.046, min: 0.014, max: 0.085, about: 'How far heat ripples bend the reflected stripes.' },
    depth: { default: 0.23, min: 0.15, max: 0.31, about: 'Vertical spread of the pool of shimmer.' },
    reach: { default: 0.75, min: 0.52, max: 0.88, about: 'How far the flare reaches across the pane at its peak.' },
    crest: { default: 1.6, min: 0.65, max: 3.4, about: 'Higher values shorten the bright crest of each pulse.' },
    bevel: { default: 0.025, min: 0.014, max: 0.045, about: 'Width of the light caught on the bevel of the glass.' },
  },
  variants: {
    furnace: { about: 'Broad amber glare swells slowly across a furnace window.', colors: ['#ff9427', '#bf3618', '#ffce53', '#fff9cd'], speed: 0.74, params: { depth: 0.31, bend: 0.082, reach: 0.87, crest: 0.8 } },
    visor: { about: 'A short, sharp copper reflection pulses on a narrow visor.', colors: ['#ff6e38', '#943655', '#ffd59a'], params: { height: 0.4, angle: 0.72, beam: 0.08, crest: 3.1 }, speed: 1.35 },
    sunspot: { about: 'A small golden hot spot sits directly on existing glass without a pane outline.', parts: { pane: { off: true } }, colors: ['#ffca46', '#e27421', '#ffedaa'], params: { reach: 0.54, bend: 0.019, radius: 1.5 } },
    greyVisor: { about: 'A cool grey reflection ripples steadily across a narrow helmet visor with no glare spot.', parts: { glare: { off: true } }, colors: ['#d2d6db', '#7a818a', '#eef0f2', '#ffffff'], speed: 0.72, params: { height: 0.4, angle: 0.52, beam: 0.165, bend: 0.062, depth: 0.22, reach: 0.58, crest: 0.66 } },
  },
  build: makeBuilder(false),
  reduced: makeBuilder(true),
});
