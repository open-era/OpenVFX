import { defineEffect, ease, TAU } from '../../core/index.ts';
import { sailCast } from '../../shapes/seal-on-sail.ts';

export default defineEffect({
  id: 'shadow.seal-on-sail',
  title: 'Dark seal silhouette on a sail',
  category: 'shadow',
  use: 'Centre on a ship’s sail to show the shadow of a swimming seal passing over the backlit cloth.',
  find: {
    en: ['dark seal silhouette on sail', 'swimming seal shadow', 'sea lion projected on canvas', 'animal shadow on a billowing sail'],
    zh: ['船帆上的海豹剪影', '游动的海豹影子', '帆布上的海狮投影', '风帆上的动物黑影'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.4,
  extent: 2.25, extentMax: 2.9,
  kind: 'shadow', objects: ['sail', 'rigging'],
  params: {
    span: { default: 2.2, min: 1.55, max: 2.85, about: 'Half-size of the sail and its rigging in scene units.' },
    magnitude: { default: 1, min: 0.64, max: 1.18, about: 'Size of the projected seal against the canvas.' },
    billow: { default: 0.067, min: 0.018, max: 0.12, about: 'Depth of the travelling wave in the canvas.' },
    panels: { default: 5, min: 3, max: 8, about: 'Number of sewn cloth panels across the sail.' },
    hem: { default: 0.062, min: 0.03, max: 0.115, about: 'Width of the reinforced sail border.' },
    crossing: { default: 0.83, min: 0.56, max: 1, about: 'Fraction of the scene spent swimming across the sail.' },
    strokes: { default: 2.4, min: 1, max: 4, about: 'Flipper beats during the passage.' },
  },
  variants: {
    pup: { about: 'A small pup paddles quickly across a lightly stitched sail.', params: { magnitude: 0.67, panels: 3, strokes: 3.9, crossing: 0.65 }, speed: 1.15 },
    dusk: { about: 'A large slow seal drifts across a sunset sail.', colors: ['#ffbd79', '#8b394b', '#ffe6aa'], params: { magnitude: 1.15, crossing: 1, billow: 0.028, strokes: 1.25 }, speed: 0.82 },
    squall: { about: 'A brisk gust rolls through a heavily bound blue sail.', colors: ['#5abdda', '#1b4275', '#c0f5ff'], params: { panels: 7, hem: 0.11, billow: 0.12, strokes: 3.2 }, speed: 1.27 },
  },
  build(fx) {
    const { span, magnitude, billow, panels, hem, crossing, strokes } = fx.p as Record<
      'span' | 'magnitude' | 'billow' | 'panels' | 'hem' | 'crossing' | 'strokes', number>;
    const offset = fx.rand.angle();
    const level = fx.rand.range(-0.055, 0.055);
    const motion = fx.reduced ? 0.15 : 1;
    const envelope = (u: number) => ease.smooth(Math.max(0, Math.min(1, u / 0.13, (0.97 - u) / 0.16)));
    const size = (u: number) => span * Math.sqrt(fx.intensity) * (fx.look.solid ? envelope(u) : 1);
    const alpha = (u: number) => fx.look.solid ? 1 : envelope(u);
    const travel = (u: number) => Math.max(-1, Math.min(1, (u - 0.48) * 2 / crossing));
    const beat = (u: number) => Math.PI * strokes * travel(u) + offset;
    const common = { billow: billow * motion, panels: Math.round(panels), hem,
      phase: (u: number) => offset + TAU * 1.5 * u * motion };
    const base = { size, alpha, dur: fx.duration, glow: 0 };
    // The sail is a cloth plane standing upright in the scene. Its rigging sits off the cloth toward the viewer
    // and the projected seal lies just above the canvas, so the three layers hold real depth apart from each other.
    fx.shape(sailCast, { ...base, name: 'sail', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, 0], facing: 'upright',
      p: { ...common, layer: 0 } });
    fx.shape(sailCast, { ...base, name: 'rigging', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, 0.07 * span], facing: 'upright',
      p: { ...common, layer: 1 } });
    fx.shape(sailCast, { ...base, name: 'shadow', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, 0.008 * span + 0.06 * billow * span], facing: 'upright',
      p: { ...common, layer: 2, magnitude, tone: fx.recoloured('shadow', true) ? 0.95 : 0.115,
        shift: u => motion * (0.98 + 0.66 * magnitude) * travel(u) ** 3,
        lift: u => level + motion * (0.068 * Math.sin(beat(u)) + 0.14 * travel(u)),
        kick: u => motion * 0.095 * Math.cos(beat(u)) } });
    fx.sound('sweep', { volume: 0.14, pitch: 0.68, at: 0.18 * fx.duration });
  },
});
