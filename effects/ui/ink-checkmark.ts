import { defineEffect, keys } from '../../core/index.ts';
import { inkCheckmark } from '../../shapes/ink-checkmark.ts';

export default defineEffect({
  id: 'ui.ink-checkmark',
  title: 'Green checkmark drying to matte ink',
  category: 'ui',
  use: 'Center on a completed task or accepted answer and stop the mark when the entry is cleared.',
  find: {
    en: ['green checkmark ink drying', 'wet ink check mark', 'handwritten green tick', 'matte approval mark', 'brush checkmark', 'task complete'],
    zh: ['绿色对勾墨水干透', '手写绿勾', '墨迹干燥', '打钩确认', '任务完成'],
  },
  events: ['ui.confirm'],
  timing: 'sustained', duration: 2, attack: 0, release: 0.4,
  extent: 1.5, extentMax: 2.1,
  kind: 'glyph', objects: [],
  params: {
    radius: { default: 1.5, min: 0.85, max: 2.1, about: 'Half-size of the writing area.' },
    nib: { default: 0.132, min: 0.084, max: 0.18, about: 'Brush pressure as a fraction of the writing radius.' },
    knee: { default: -0.23, min: -0.37, max: -0.08, about: 'Horizontal position where the short stroke turns up.' },
    depth: { default: 0.54, min: 0.35, max: 0.65, about: 'Drop to the turn below the center line.' },
    tip: { default: 0.63, min: 0.41, max: 0.79, about: 'Height of the fine end of the upstroke.' },
    bow: { default: 0.065, min: -0.06, max: 0.14, about: 'Curvature of the brush strokes.' },
    write: { default: 0.36, min: 0.19, max: 0.62, about: 'Seconds taken to write the tick.' },
    dry: { default: 0.94, min: 0.42, max: 1.7, about: 'Seconds for each freshly painted spot to lose its sheen.' },
    bleed: { default: 0.18, min: 0.08, max: 0.34, about: 'Distance the dark edge wicks into the paper in nib radii.' },
    gloss: { default: 0.52, min: 0.22, max: 0.81, about: 'Width of the reflection in the wet ink.' },
    tooth: { default: 0.72, min: 0.15, max: 1.25, about: 'Coarseness of the paper grain in the dry stroke.' },
  },
  variants: {
    finePen: { about: 'A small, quick pen tick for compact lists.', params: { radius: 1.05, nib: 0.085, bleed: 0.09, bow: 0.01, dry: 0.48 } },
    broadBrush: { about: 'A broad, curved check with a deep pool of slow-drying pigment.', params: { nib: 0.18, knee: -0.33, bow: 0.13, dry: 1.58, gloss: 0.77, bleed: 0.29 } },
    proofreader: { about: 'A steep red correction tick drawn with a scratchy nib.', colors: '#e13848', params: { nib: 0.098, knee: -0.09, depth: 0.62, tip: 0.78, tooth: 1.2, write: 0.52 } },
  },
  build(fx) {
    const { radius, nib, knee, depth, tip, bow, write, dry, bleed, gloss, tooth } = fx.p as Record<
      'radius' | 'nib' | 'knee' | 'depth' | 'tip' | 'bow' | 'write' | 'dry' | 'bleed' | 'gloss' | 'tooth', number>;
    const hand = fx.rand.next();
    const stroke = fx.reduced ? 0.01 : write;
    const p = { hand, nib, knee: knee + 0.045 * (hand - 0.5), depth, tip, bow, write: stroke, dry, bleed, gloss, tooth };
    const layer = {
      size: radius * Math.sqrt(fx.intensity), glow: 0, rot: (fx.rand.next() - 0.5) * 0.07,
      close: { size: keys([0, 1], [0.2, 0.94], [0.58, 0.22], [0.78, 0]) },
    };
    const dyed = fx.recoloured('pigment');
    fx.shape(inkCheckmark, { ...layer, name: 'wicking', p: { ...p, passId: 0 },
      color: fx.recoloured('wicking') ? 'secondary' : 'good', color2: 'good' });
    fx.shape(inkCheckmark, { ...layer, name: 'pigment', p: { ...p, passId: 1 },
      color: dyed ? 'primary' : 'good', color2: dyed ? 'secondary' : 'good', color3: dyed ? 'accent' : 'good' });
    fx.shape(inkCheckmark, { ...layer, name: 'sheen', p: { ...p, passId: 2 },
      color: fx.recoloured('sheen') ? 'accent' : 'good', color2: fx.recoloured('sheen') ? 'core' : 'light' });
    fx.sound('hit', { volume: 0.12, pitch: 1.4 });
    fx.signal('written', stroke);
    fx.signal('dry', stroke + dry * 1.16);
  },
});
