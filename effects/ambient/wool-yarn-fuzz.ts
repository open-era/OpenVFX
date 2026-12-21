import { defineEffect, fall, ease } from '../../core/index.ts';
import { woolPile } from '../../shapes/wool-pile.ts';

export default defineEffect({
  id: 'ambient.wool-yarn-fuzz',
  title: 'Fuzzy wool yarn',
  category: 'ambient',
  use: 'Center on a strand in a knitting close-up to show the short nap and loose wool fibers flexing as the yarn moves.',
  find: {
    en: ['fuzzy wool yarn surface fibers', 'fluffy knitting yarn', 'brushed wool nap', 'twisted thread with flyaway fibres', 'hairy yarn texture'],
    zh: ['羊毛纱线表面绒毛', '毛线起毛', '蓬松毛线', '毛线纤维', '绞纱纹理'],
  },
  events: [],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 2.4,
  extentMax: 3,
  kind: 'cord',
  objects: [],
  params: {
    span: { default: 2.4, min: 1.6, max: 3, about: 'Half-size of the strand close-up in scene units.' },
    radius: { default: 0.135, min: 0.095, max: 0.17, about: 'Thickness of the spun yarn relative to the close-up.' },
    bend: { default: 0.18, min: 0.05, max: 0.22, about: 'Depth of the loose bend in the strand.' },
    turns: { default: 8, min: 4, max: 12, about: 'Number of ply ridges per half-span.' },
    count: { default: 46, min: 24, max: 68, about: 'Density of wool fibers rooted along the strand.' },
    length: { default: 0.115, min: 0.075, max: 0.16, about: 'Reach of the brushed nap and longer stray hairs.' },
    sway: { default: 0.045, min: 0.01, max: 0.08, about: 'Amplitude of the traveling flex through the yarn.' },
  },
  variants: {
    hairOutline: {
      about: 'Fine hairs trace both edges of a hollow curve in close-up.',
      colors: ['#bc875a', '#573731', '#eac08b'], speed: 0.55,
      params: { span: 2.85, radius: 0.15, bend: 0.2, count: 56, length: 0.11, sway: 0.015 },
      parts: { yarn: { off: true } },
    },
    mohair: { about: 'A cloud of long fine hairs surrounds a thin, loosely spun yarn.', colors: ['#f4c9bc', '#af687b', '#fff0d6'], params: { radius: 0.1, length: 0.16, turns: 5, count: 64 } },
    worsted: { about: 'Short combed fibers hug a taut, tightly twisted thread.', colors: ['#55aba0', '#1f4c66', '#cceac1'], params: { bend: 0.05, turns: 12, length: 0.075, count: 28, sway: 0.012 } },
    roving: { about: 'Thick, loosely spun wool hangs in a deep slow bend.', colors: ['#d07645', '#753951', '#ffcb73'], speed: 0.65, params: { radius: 0.17, bend: 0.22, turns: 4, count: 56 } },
    mycelium: { about: 'Pale fuzzy threads sway in a loose bundle like mushroom mycelium.', colors: ['#e8dfc6', '#cfc4aa', '#fff6e0'], speed: 0.65, params: { radius: 0.095, bend: 0.1, turns: 4, count: 68, length: 0.16, sway: 0.08 } },
  },
  build(fx) {
    const { span, radius, bend, turns, count, length, sway } = fx.p;
    const motion = (fx as typeof fx & { reduced?: boolean }).reduced ? 0.1 : 1;
    const p = {
      radius, bend, turns, count: count * Math.sqrt(fx.intensity), length,
      sway: sway * motion, phase: (u: number) => 2 * Math.PI * u,
    };
    const close = { size: fall(0, ease.outCubic) };
    fx.shape(woolPile, { name: 'yarn', size: span, color: 'primary', color2: 'secondary', color3: 'accent', close, p: { ...p, layer: 0 } });
    fx.shape(woolPile, { name: 'nap', size: span, color: 'primary', color2: 'secondary', color3: 'accent', close, p: { ...p, layer: 1 } });
    fx.shape(woolPile, { name: 'flyaways', size: span, color: 'accent', color2: 'primary', color3: 'core', close, p: { ...p, layer: 2 } });
    fx.sound('whoosh', { volume: 0.09, pitch: 0.72 });
  },
});
