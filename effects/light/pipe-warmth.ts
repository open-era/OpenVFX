import { defineEffect, keys } from '../../core/index.ts';
import { PIPE_LIFT, pipeHalves, pipeHeat } from '../../shapes/pipe-heat.ts';

export default defineEffect({
  id: 'light.pipe-warmth',
  title: 'Faint warm glow along pipes',
  category: 'light',
  use: 'Center on the bend of a boiler feed and return to show heat circulating through the pipes.',
  find: {
    en: ['faint warm glow along pipes', 'heating pipe glow', 'hot water return', 'warm industrial conduit', 'radiant boiler lines'],
    zh: ['管道微微发暖光', '供暖管线', '热水管发光', '锅炉管道余热'],
  },
  events: [],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 2.5, extentMax: 3.46,
  center: [0, 0.9],
  kind: 'glow', objects: ['pipes'],
  params: {
    length: { default: 2.5, min: 1.9, max: 3.2, about: 'Length scale of the paired runs, including their light spill.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of parallel pipes carrying the heat.' },
    bore: { default: 0.049, min: 0.035, max: 0.062, about: 'Radius of each pipe relative to the length scale.' },
    bend: { default: 0.16, min: 0.04, max: 0.24, about: 'Vertical offset on either side of the central bend.' },
    spacing: { default: 0.205, min: 0.175, max: 0.28, about: 'Separation between neighboring runs.' },
    spread: { default: 0.115, min: 0.055, max: 0.17, about: 'Distance that the warm light reaches past the casing.' },
    waves: { default: 1, min: 1, max: 3, about: 'Heat pulses passing each socket per cycle.' },
  },
  variants: {
    radiator: { about: 'Three closely spaced copper lines share a broad warm mantle.', colors: ['#ff9742', '#8e3823', '#ffd795'], params: { count: 3, spacing: 0.19, bend: 0.06, spread: 0.15 } },
    coolant: { about: 'A single icy blue supply line carries a faster ripple.', colors: ['#4acfff', '#255c95', '#cbffff'], params: { count: 1, waves: 3, bore: 0.062 } },
    standby: { about: 'Thin pipes hold a quiet afterglow with no surface reflections.', parts: { reflection: { off: true } }, params: { bend: 0.22, bore: 0.036, spread: 0.07 }, speed: 0.5 },
  },
  build(fx) {
    const { length, count, bore, bend, spacing, spread, waves } = fx.p;
    const runs = Math.round(count);
    const size = length * Math.sqrt(fx.intensity);
    const close = { p: { shut: keys([0, 1], [0.16, 0.94], [0.74, 0], [1, 0]) }, size: keys([0, 1], [0.73, 1], [0.8, 0], [1, 0]) };
    // The solid pipe body has real thickness along the view axis; the halo sits behind it and the seam
    // lines and travelling glint ride just in front of its face, all as upright planes in the same space.
    // Meshes mark the effect as standing on the floor, so the conduit run is lifted clear of the ground:
    // the solid geometry carries PIPE_LIFT (in uv, scaled by size) and the flat halo/seam/glint cards
    // ride at the same height, with center matching the default lift so both views stay framed alike.
    const LIFT = PIPE_LIFT * size;
    const depthUv = 2 * bore * 1.15;
    const backZ = -(depthUv * 0.5 + 0.05) * size;
    const seamZ = (depthUv * 0.5 + 0.018) * size;
    const glintZ = (depthUv * 0.5 + 0.034) * size;
    for (let i = 0; i < runs; i++) {
      const offset = (i - (runs - 1) * 0.5) * spacing;
      const phase = (u: number) => i * 0.31 + (i % 2 ? -1 : 1) * u * Math.round(waves);
      const base = { span: 0.75, offset, bore, bend, spread, phase, joint: 0.392 + (i % 2) * 0.045 };
      fx.shape(pipeHeat, {
        name: 'halo', size, close, pos: [0, LIFT, backZ], facing: 'upright',
        color: fx.recoloured('halo') ? 'secondary' : 'gold',
        color2: fx.recoloured('halo') ? 'accent' : 'gold',
        glow: 0.72, p: { ...base, mode: 0, heat: 0.35 },
      });
      const halves = pipeHalves({ span: base.span, bore, bend, joint: base.joint, offset });
      fx.mesh({
        name: 'pipes', size, close, geometry: halves.upper,
        color: fx.recoloured('pipes') ? 'accent' : 'gold', color2: fx.recoloured('pipes') ? 'accent' : 'gold',
        color3: fx.recoloured('pipes') ? 'primary' : 'gold', emissive: 0, rim: 0.4, fallback: 'none',
      });
      fx.mesh({
        name: 'pipes', size, close, geometry: halves.lower,
        color: 'secondary', color2: 'secondary',
        color3: fx.recoloured('pipes') ? 'primary' : 'gold', emissive: 0, rim: 0.4, fallback: 'none',
      });
      fx.shape(pipeHeat, {
        name: 'seams', size, close, pos: [0, LIFT, seamZ], facing: 'upright',
        color: fx.recoloured('seams') ? 'primary' : 'gold', color2: 'accent', glow: 0.28,
        p: { ...base, mode: 2 },
      });
      fx.shape(pipeHeat, {
        name: 'reflection', size, close, pos: [0, LIFT, glintZ], facing: 'upright',
        color: fx.recoloured('reflection') ? 'accent' : 'gold', color2: 'core', glow: 0.32,
        p: { ...base, mode: 3 },
      });
    }
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.09 });
  },
});
