import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import { moonMoth, mothComb } from '../../shapes/moth-hex-dust.ts';

export default defineEffect({
  id: 'arcane.moth-hex-dust',
  title: 'Glowing moth with hex grid and dust',
  category: 'arcane',
  use: 'Place at a spell target to open a luminous moth over a honeycomb and scatter its wing dust.',
  find: {
    en: ['glowing moth hex grid dust', 'luna moth sigil', 'honeycomb wing powder', 'luminous moth spell'],
    zh: ['发光飞蛾六边形网格光尘', '月蛾法阵', '蜂巢光网', '蛾翼鳞粉'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.8,
  extent: 2.55,
  extentMax: 3.35,
  elemental: true,
  kind: 'motes',
  objects: ['moth'],
  params: {
    radius: { default: 2.42, min: 1.95, max: 3.05, about: 'Reach of the honeycomb behind the wings.' },
    spacing: { default: 0.29, min: 0.21, max: 0.345, about: 'Distance between neighbouring cells as a fraction of grid radius.' },
    span: { default: 1.64, min: 1.2, max: 2.02, about: 'Half span of the open wings.' },
    flutter: { default: 2.3, min: 1, max: 3.6, about: 'Wing beats during the spell.' },
    tails: { default: 0.37, min: 0.19, max: 0.57, about: 'Length of the curled hindwing streamers.' },
    count: { default: 96, min: 36, max: 168, about: 'Number of scales dusted from the wings.' },
    drift: { default: 1.25, min: 0.55, max: 1.85, about: 'Outward speed of the loose powder.' },
    grain: { default: 0.063, min: 0.043, max: 0.092, about: 'Typical size of a fleck of dust.' },
  },
  variants: {
    moonlight: { about: 'A slow pale moth with long tails for a moonlit shrine.', colors: ['#91ffdf', '#32469f', '#e0fcff'], speed: 0.77, params: { tails: 0.56, flutter: 1.15, span: 1.94, count: 48 } },
    ember: { about: 'A quick ember moth sheds a dense shower for a fire spell.', colors: ['#ff9f2a', '#c32d54', '#ffe884'], speed: 1.23, params: { count: 156, drift: 1.8, spacing: 0.34, flutter: 3.3 } },
    familiar: { about: 'A small violet familiar leaves a fine mesh for a targeting mark.', colors: ['#ce86ff', '#6242af', '#6afffa'], scale: 0.78, params: { span: 1.24, spacing: 0.215, radius: 2.86, grain: 0.047 } },
    pale: { about: 'A pale ivory moth slowly spreads broad soft wings over a faint comb for a quiet spell.', colors: ['#f4e6cc', '#8f7d66', '#fffaf0'], speed: 0.56, glow: 0.7, params: { span: 2.02, flutter: 1, tails: 0.5, count: 66, drift: 0.9, grain: 0.058, radius: 2.25, spacing: 0.3 } },
  },
  build(fx) {
    const { radius, spacing, span, flutter, tails, count, drift, grain } = fx.p as Record<
      'radius' | 'spacing' | 'span' | 'flutter' | 'tails' | 'count' | 'drift' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const beat = (u: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * flutter * u);
    const open = ramp(0.12, 1, ease.outCubic);
    const fold = fall(0.68, ease.out);
    fx.shape(mothComb, {
      name: 'grid', dur: 1.36, size: u => radius * k * (0.85 + 0.15 * open(u)) * fold(u),
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.62,
      p: { spacing, line: flat ? 0.031 : 0.016, reach: u => 0.76 * open(Math.min(1, u * 2.2)), wave: ramp(0, 1.25) },
    });
    const speck = grain * (flat ? 0.86 : 1.55);
    fx.sprites({
      name: 'dust', at: 0.16, count: count * fx.intensity, emit: 0.64, life: [0.54, 0.96],
      sprite: 'mote', from: { shape: 'disc', r: 0.75 * span * k }, speed: [0.48 * drift, 1.48 * drift],
      drag: 1.45, gravity: 1.7, size: [0.58 * speck, 1.46 * speck], sizeOver: fall(0.36),
      color: ['core', 'accent', 'primary'], glow: 0.86, alphaOver: fall(0.54),
    });
    fx.shape(moonMoth, {
      name: 'moth', at: 0.07, dur: 1.4, size: u => 1.32 * span * k * open(Math.min(1, 3.7 * u)) * fold(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.44,
      p: { spread: u => (0.98 - 0.34 * beat(u)) * (0.35 + 0.65 * open(Math.min(1, 4 * u))),
        sweep: u => 0.1 + 0.28 * beat(u), tail: tails },
    });
    fx.sound('hit', { at: 0.08, volume: 0.24, pitch: 1.65 });
  },
});
