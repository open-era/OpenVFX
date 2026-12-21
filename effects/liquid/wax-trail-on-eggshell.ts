import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { waxEgg, waxGlints, waxRibbon } from '../../shapes/wax-trail-eggshell.ts';

type Controls =
  | 'shellWidth' | 'shellHeight' | 'taper' | 'width' | 'tilt' | 'loopHeight'
  | 'drawTime' | 'gloss' | 'bead' | 'wobble' | 'sparkles';

function build(fx: Fx<Controls>): void {
  const { shellWidth, shellHeight, taper, width, tilt, loopHeight, drawTime, gloss, bead, wobble, sparkles } =
    fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const boxW = shellWidth * k * 1.12;
  const boxH = shellHeight * k * 1.08;
  const start = fx.rand.range(0, Math.PI * 2);
  const phase = fx.rand.range(0, Math.PI * 2);
  const open = (u: number) => ease.outCubic(clamp01(u / 0.075));
  const close = (u: number) => ease.smooth(clamp01((1 - u) / 0.155));
  const scale = (u: number) => open(u) * close(u);
  const size = [(u: number) => boxW * scale(u), (u: number) => boxH * scale(u)] as const;
  // The head sweeps round the loop; reduced motion shows the whole line calmly instead of a travelling head.
  const drawAt = (u: number) => (calm ? ease.smooth(clamp01(u / 0.14)) : ease.inOut(clamp01(u / drawTime)));
  const glintAt = (u: number) => {
    if (calm) return 0.5;
    if (u < drawTime) return drawAt(u);
    return clamp01((u - drawTime) / Math.max(0.05, 0.84 - drawTime));
  };
  const settle = (u: number) => ease.smooth(clamp01((u - drawTime) / 0.12));
  const beadAt = (u: number) => bead * (calm ? 1 - 0.2 * settle(u) : 1 - 0.24 * settle(u));
  const count = Math.round(sparkles);

  fx.shape(waxEgg, {
    name: 'shell', size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
    p: { taper, gloss },
  });
  const ribbon = {
    taper, width, tilt, opening: loopHeight, wobble, phase, start,
    draw: drawAt, gloss, bead: beadAt, glint: glintAt,
  };
  fx.shape(waxRibbon, {
    name: 'wax', size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.3,
    p: { ...ribbon, cut: 0 },
  });
  fx.shape(waxRibbon, {
    name: 'gloss', size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.75,
    p: { ...ribbon, cut: 1 },
  });
  fx.shape(waxGlints, {
    name: 'glints', size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.85,
    p: { taper, width, tilt, opening: loopHeight, wobble, phase, start, draw: drawAt, gloss, count },
  });
  fx.sound('drip', { at: 0.03, volume: 0.15, pitch: 1.08 });
  fx.sound('sweep', { at: calm ? 0.04 : 0.12, volume: 0.09, pitch: 1.18 });
  fx.sound('sparkle', { at: calm ? 0.36 : drawTime * fx.duration, volume: 0.12, pitch: 1.22 });
}

export default defineEffect({
  id: 'liquid.wax-trail-on-eggshell',
  title: 'Wax trail on eggshell',
  category: 'liquid',
  use: 'Play centred on a decorated egg as a glossy wax line is drawn in one continuous loop around its shell.',
  find: {
    en: ['shiny wax trail on eggshell', 'wax line around an egg', 'glossy wax loop on an egg', 'melted wax drawn around an eggshell', 'shiny wax band on an egg'],
    zh: ['蛋壳上的亮蜡痕', '绕蛋一圈的蜡线', '蛋壳蜡带', '有光泽的蜡线绕鸡蛋'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: 2.8,
  extent: 1.35,
  extentMax: 1.55,
  kind: 'trace',
  objects: ['shell'],
  params: {
    shellWidth: { default: 0.96, min: 0.8, max: 1.1, about: 'Half-width of the eggshell in units.' },
    shellHeight: { default: 1.24, min: 1.02, max: 1.42, about: 'Half-height of the eggshell in units.' },
    taper: { default: 0.16, min: 0.06, max: 0.24, about: 'How much narrower the crown is than the base.' },
    width: { default: 0.14, min: 0.085, max: 0.185, about: 'Thickness of the wax line as a share of the egg height.' },
    tilt: { default: 0.34, min: -0.55, max: 0.55, about: 'Slope of the wax loop in radians; positive rises to the right.' },
    loopHeight: { default: 0.42, min: 0.24, max: 0.62, about: 'Vertical opening of the wax loop as a share of the egg height.' },
    drawTime: { default: 0.58, min: 0.32, max: 0.74, about: 'Share of the play spent drawing the wax line around the egg.' },
    gloss: { default: 1, min: 0.5, max: 1.5, about: 'Width and brightness of the wet gloss on the wax and shell.' },
    bead: { default: 1, min: 0.7, max: 1.6, about: 'Size of the raised wax bead at the drawing head.' },
    wobble: { default: 0.045, min: 0, max: 0.1, about: 'How far the wax line wanders from a clean loop; 0 for a smooth ellipse.' },
    sparkles: { default: 5, min: 2, max: 7, about: 'Number of star glints twinkling along the wax line.' },
  },
  variants: {
    belt: {
      about: 'A thick, clean wax band wraps horizontally around the middle of the egg.',
      params: { tilt: 0, loopHeight: 0.27, width: 0.165, wobble: 0.015, drawTime: 0.48 },
    },
    sash: {
      about: 'A slim wax sash climbs steeply and unhurriedly across the shell.',
      params: { tilt: 0.5, loopHeight: 0.58, width: 0.1, drawTime: 0.72, wobble: 0.03 },
    },
    honey: {
      about: 'Warm golden wax runs in a wandering line with a fat bead and extra-bright gloss.',
      colors: ['#ffe3b4', '#a86a33', '#f09a24', '#fff7db'],
      params: { gloss: 1.42, bead: 1.45, wobble: 0.085, drawTime: 0.42, sparkles: 7 },
    },
    brief: {
      about: 'A quick, spare stroke leaves a thin clean line and only two sparkles.',
      params: { width: 0.095, drawTime: 0.33, sparkles: 2, bead: 0.8, gloss: 0.7 },
    },
  },
  build,
  reduced: build,
});
