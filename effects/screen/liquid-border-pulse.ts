import { defineEffect, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { liquidBorder } from '../../shapes/liquid-border.ts';

type Param = 'depth' | 'surge' | 'waves' | 'swell' | 'rim' | 'beads';

function build(fx: Fx<Param>): void {
  const { depth, surge, waves, swell, rim, beads } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const beat = pulse();
  // Hold a single low-pressure contour in reduced motion. Even a small shift
  // of the bright lip across a dark background can look like a flash.
  const pressure = (u: number): number => calm ? 0.22 : beat(u) ** 2;
  const alpha = calm ? 0.65 : 1;
  const scale = Math.pow(fx.intensity, 0.35);
  const surface = {
    phase: fx.rand.angle(),
    time: (u: number) => calm ? 0 : TAU * u,
    depth: (u: number) => (depth + surge * pressure(u)) * scale,
    swell, waves, rim, beads,
    push: pressure,
  };
  // A common fluid boundary lets the light follow even the smallest crests.
  fx.post(liquidBorder, {
    name: 'pool', color: 'primary', color2: 'secondary', color3: 'accent',
    alpha, p: { ...surface, layer: 0 },
  });
  fx.post(liquidBorder, {
    name: 'lip', color: 'accent', color2: 'primary', color3: 'core',
    alpha, p: { ...surface, layer: 1 },
  });
  fx.post(liquidBorder, {
    name: 'pearls', color: 'primary', color2: 'accent', color3: 'core',
    alpha, p: { ...surface, layer: 2 },
  });
  fx.sound('hit', { pitch: 0.55, volume: 0.17, at: 0.42 * fx.duration });
}

export default defineEffect({
  id: 'screen.liquid-border-pulse',
  title: 'Glowing liquid border pulsing inward',
  category: 'screen',
  use: 'Frame the screen while poison takes hold, leaving the middle of the view clear for play.',
  find: {
    en: ['glowing liquid border pulsing inward', 'pulsating fluid vignette', 'luminous slime screen edges', 'poison pressure overlay'],
    zh: ['向内脉动的发光液体边框', '荧光黏液屏幕边缘', '中毒视野特效'],
  },
  events: ['debuff.poison'],
  timing: 'loop', duration: 2, release: 0.42, extent: 4,
  elemental: true, kind: 'wash', objects: [],
  params: {
    depth: { default: 0.09, min: 0.05, max: 0.15, about: 'Resting depth as a fraction of half the short side.' },
    surge: { default: 0.14, min: 0.05, max: 0.21, about: 'Extra inward reach at the peak of each beat.' },
    waves: { default: 12, min: 6, max: 20, about: 'Frequency of the ripples along the four edges.' },
    swell: { default: 0.34, min: 0.12, max: 0.52, about: 'Height of the liquid lobes relative to the film.' },
    rim: { default: 0.023, min: 0.012, max: 0.048, about: 'Thickness of the luminous leading lip.' },
    beads: { default: 0.029, min: 0.015, max: 0.048, about: 'Radius of the pearls separating from the edge.' },
  },
  variants: {
    venom: { about: 'Slow, heavy green lobes press into the view during a lasting poison.',
      colors: ['#83db38', '#165743', '#d9ff60'], speed: 0.76, params: { depth: 0.14, waves: 8, swell: 0.48, beads: 0.042 } },
    tide: { about: 'A fine blue tide laps quietly around a submerged view.',
      colors: ['#159ad4', '#243677', '#5dffed'], params: { depth: 0.06, surge: 0.07, waves: 17, rim: 0.014 }, parts: { pearls: { off: true } } },
    alarm: { about: 'A bright amber front closes in quickly to warn of danger.',
      colors: ['#ff8324', '#8c2340', '#ffe465'], speed: 1.35, params: { surge: 0.2, rim: 0.04, waves: 10, swell: 0.19 } },
    foam: { about: 'Pale froth with large bubbles churns and washes over the edges of the view.',
      colors: ['#b8eef7', '#2f93ad', '#ffffff'], speed: 1.2,
      params: { depth: 0.12, surge: 0.19, waves: 20, swell: 0.52, rim: 0.048, beads: 0.048 } },
  },
  build, reduced: build,
});
