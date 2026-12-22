import { defineEffect, TAU } from '../../core/index.ts';
import { bookBindings, bookLight } from '../../shapes/book-spine-glow.ts';

export default defineEffect({
  id: 'light.book-spine-glow',
  title: 'Faint light between closed book spines',
  category: 'light',
  use: 'Centre on the gap between two shelved books to hint at a hidden passage or a magical volume until discovered.',
  find: {
    en: ['faint light between closed spines', 'light leaking between books', 'glowing bookshelf gap', 'secret library book', 'enchanted book spines'],
    zh: ['合拢的书脊间透出微光', '书架缝隙漏光', '发光的书脊', '图书馆暗门', '魔法藏书'],
  },
  kind: 'rim', objects: ['bindings'], elemental: true,
  events: ['objective'],
  timing: 'loop', duration: 4, release: 0.6, extent: 2, extentMax: 2.55,
  params: {
    width: { default: 1.9, min: 1.35, max: 2.45, about: 'Half-width of the row of closed volumes.' },
    height: { default: 2, min: 1.55, max: 2.55, about: 'Half-height of the tallest volume including its binding.' },
    gap: { default: 0.031, min: 0.016, max: 0.068, about: 'Half-width of the crack as a fraction of the row half-width.' },
    length: { default: 0.69, min: 0.38, max: 0.83, about: 'Fraction of the spine height reached by the luminous thread.' },
    spread: { default: 0.32, min: 0.14, max: 0.53, about: 'Reach of the reflected light across the leather.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole breaths of light per four seconds.' },
    count: { default: 3, min: 1, max: 6, about: 'Number of small glints caught along the opening.' },
  },
  variants: {
    candlelit: { about: 'A single amber glint flickers in the short gap between broad old ledgers.',
      colors: ['#efa246', '#743041', '#ffcd77', '#fff3c4'], params: { width: 2.34, height: 1.7, count: 1, length: 0.44, beats: 3 } },
    moonlit: { about: 'A long silver thread breathes slowly between tall blue bindings.',
      colors: ['#71b8fd', '#403580', '#afa4ef', '#f3fcff'], params: { width: 1.43, height: 2.46, gap: 0.022, length: 0.81, beats: 1, spread: 0.19 } },
    secretDoor: { about: 'A widening band of green light and close-set glints mark the hidden latch.',
      colors: ['#59e6ba', '#354d70', '#9ae47e', '#f7ffcc'], params: { gap: 0.063, spread: 0.5, count: 6, beats: 4 }, speed: 0.8 },
    doorSeam: { about: 'A dull orange line pulses along the joint between two closed door panels.',
      colors: ['#ac481a', '#632b17', '#c75a20', '#d67633'], glow: 0.35,
      params: { width: 1.45, height: 2.55, gap: 0.029, length: 0.83, spread: 0.14, beats: 2 },
      parts: { bindings: { off: true }, glints: { off: true } } },
    warmEdges: { about: 'Warm amber light catches the exposed edges of a row of leather spines.',
      colors: ['#ffae42', '#702f16', '#ffd580', '#fff8e0'], glow: 0.85,
      params: { width: 2.1, height: 2.1, gap: 0.018, length: 0.72, spread: 0.53, beats: 1, count: 3 },
      parts: { seam: { off: true } } },
  },
  build(fx) {
    const { width, height, gap, length, spread, beats, count } = fx.p as Record<'width' | 'height' | 'gap' | 'length' | 'spread' | 'beats' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const offset = fx.rand.range(-0.075, 0.045);
    const soft = fx.look.edge > 0.2;
    const angle = (u: number) => phase + TAU * Math.round(beats) * u;
    const breath = (u: number) => 0.73 + (fx.reduced ? 0.055 : 0.27) * Math.sin(angle(u));
    const frame = {
      size: [width * k, height * k] as const,
      facing: 'upright' as const,
      close: { size: (u: number) => Math.max(0, 1 - (u / 0.76) ** 2) ** 2 },
    };
    const light = { gap, reach: length, spread, count: Math.round(count), offset, phase: angle, pulse: breath };
    fx.shape(bookBindings, { ...frame, name: 'bindings', pos: [0, 0, -0.02], color: 'secondary', color2: 'primary', color3: 'accent', p: { gap } });
    fx.shape(bookLight, { ...frame, name: 'spill', pos: [0, 0, 0.01], color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.66 : 0,
      p: { ...light, layer: 0, pulse: u => breath(u - 0.025) } });
    fx.shape(bookLight, { ...frame, name: 'seam', pos: [0, 0, 0.025], color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.35 : 0,
      p: { ...light, layer: 1 } });
    fx.shape(bookLight, { ...frame, name: 'glints', pos: [0, 0, 0.045], color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.52 : 0,
      p: { ...light, layer: 2, phase: fx.reduced ? phase : angle } });
    fx.sound('chime', { volume: 0.13, pitch: 0.84 });
  },
});
