import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { monochromeStepScan } from '../../shapes/monochrome-step-scan.ts';

type Control = 'steps' | 'bands' | 'duty' | 'fine' | 'head' | 'echo' | 'strength' | 'ticks';

function scanner(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { steps, bands, duty, fine, head, echo, strength, ticks } = fx.p as Record<Control, number>;
    const nSteps = Math.max(2, Math.round(steps));
    const nBands = Math.max(1, Math.round(bands));
    const nTicks = Math.max(2, Math.round(ticks));
    const power = Math.min(1.25, Math.sqrt(fx.intensity));
    // Reduced motion holds one step still; a low, steady level keeps the calm scan clear of any flash.
    const calmLevel = calm ? 0.3 : 1;
    const headBoost = calm ? 1 : 1.2;
    const offset = fx.rand.next();
    const hold = Math.floor(nSteps * 0.4);
    // Pure jumps: the scan holds still between steps and snaps forward one whole step at each beat.
    const stepCurve = (u: number) => (calm ? hold : Math.floor(Math.min(u, 0.999999) * nSteps));
    const base = { bands: nBands, steps: nSteps, step: stepCurve, duty, offset, head, echo, ticks: nTicks, fine };
    fx.post(monochromeStepScan, {
      name: 'bands', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: Math.min(1, strength * power * calmLevel), p: { ...base, layer: 0 },
    });
    fx.post(monochromeStepScan, {
      name: 'wake', color: 'core', color2: 'primary', color3: 'secondary',
      alpha: Math.min(1, strength * 0.92 * power * calmLevel), p: { ...base, layer: 2 },
    });
    fx.post(monochromeStepScan, {
      name: 'head', color: 'core', color2: 'primary', color3: 'accent',
      alpha: Math.min(1, Math.min(1, strength * headBoost) * power * calmLevel), p: { ...base, layer: 1 },
    });
    fx.post(monochromeStepScan, {
      name: 'gauge', color: 'core', color2: 'primary', color3: 'accent',
      alpha: Math.min(1, Math.min(1, strength * 1.05) * power * calmLevel), p: { ...base, layer: 3 },
    });
    fx.sound('sweep', { loop: true, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'screen.monochrome-step-scan',
  title: 'Stepping monochrome scan bands',
  category: 'screen',
  use: 'Play over a feed, scanner readout or menu for monochrome scan bands that advance in discrete jumps instead of rolling smoothly.',
  find: {
    en: ['stepping monochrome scan bands', 'stepped monochrome stripes', 'monochrome scan bands', 'discrete step scan overlay', 'staircase scan lines', 'greyscale scan bars stepping'],
    zh: ['单色阶梯扫描条带', '黑白分段扫描带', '扫描条纹逐级推进', '单色扫描带', '阶梯式扫描线'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop', duration: 2, attack: 0.12, release: 0.26, extent: 1,
  kind: 'wash', objects: [],
  params: {
    steps: { default: 6, min: 2, max: 12, about: 'Number of discrete jumps the bands and scan head make per cycle.' },
    bands: { default: 4, min: 2, max: 9, about: 'Monochrome band cycles down the screen height.' },
    duty: { default: 0.46, min: 0.22, max: 0.72, about: 'Share of each band cycle taken by the bright tone bars.' },
    fine: { default: 30, min: 12, max: 66, about: 'Fine raster lines across the screen height inside the bands.' },
    head: { default: 0.045, min: 0.018, max: 0.11, about: 'Thickness of the bright scan head as a share of screen height.' },
    echo: { default: 3, min: 0, max: 6, about: 'Afterimage bars left at earlier steps behind the head, with 0 for none.' },
    strength: { default: 0.68, min: 0.35, max: 0.95, about: 'Overall opacity of the monochrome scan overlay.' },
    ticks: { default: 12, min: 5, max: 20, about: 'Tick marks down the side step gauge.' },
  },
  variants: {
    graphite: {
      about: 'A greyscale scanner: broad silver and charcoal bands, a thick white head and long stepped echoes.',
      colors: ['#ededed', '#4a4a4a', '#b8b8b8', '#ffffff'],
      params: { bands: 3, steps: 4, duty: 0.52, head: 0.075, echo: 5, fine: 22, ticks: 10 },
    },
    rapidTick: {
      about: 'A dense, quick scanner rattling through many fine bands in rapid jumps.',
      colors: ['#9ef7ff', '#1b5e8a', '#d7fbff', '#ffffff'],
      params: { steps: 12, bands: 7, duty: 0.38, head: 0.026, echo: 2, fine: 54, ticks: 18 },
      speed: 1.25,
    },
    slowWash: {
      about: 'A dim, slow wash of two broad bands with a faint head and no afterimage echoes.',
      params: { steps: 3, bands: 2, duty: 0.66, head: 0.028, echo: 0, fine: 14, ticks: 6, strength: 0.42 },
      speed: 0.8,
    },
    shadowScan: {
      about: 'Dark monochrome bands that multiply over the scene, darkening it in stepped sweeps.',
      blend: 'multiply',
      colors: ['#242428', '#0c0c10', '#3a3a44', '#55555f'],
      params: { bands: 3, steps: 6, duty: 0.58, head: 0.05, echo: 2, strength: 0.78 },
    },
  },
  build: scanner(false),
  reduced: scanner(true),
});
