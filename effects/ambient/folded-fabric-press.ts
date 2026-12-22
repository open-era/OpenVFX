import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { pressedPleat, pressingBoard } from '../../shapes/folded-fabric-press.ts';

const duration = 1.65;

export default defineEffect({
  id: 'ambient.folded-fabric-press',
  title: 'Folded fabric flattened under a board',
  category: 'ambient',
  use: 'Play at the centre of a folding station when a pressing board squeezes a stack of linen flat.',
  find: {
    en: ['folded fabric flattened under board', 'press folded cloth flat', 'wooden board compressing towels', 'squash a stack of linen'],
    zh: ['木板压平折叠的布料', '压扁毛巾', '叠布压实', '布料受压变形'],
  },
  events: ['ui.confirm', 'hit.light'],
  timing: 'once', duration, extent: 1.86, extentMax: 2.35,
  kind: 'deform', objects: ['board'],
  params: {
    width: { default: 1.4, min: 1.05, max: 1.72, about: 'Half width of the linen before pressing.' },
    loft: { default: 1.15, min: 0.83, max: 1.4, about: 'Height of the soft folded pile.' },
    folds: { default: 3, min: 2, max: 5, about: 'Number of folded layers in the pile.' },
    compression: { default: 0.62, min: 0.33, max: 0.72, about: 'Fraction of the original height pressed out.' },
    thickness: { default: 0.32, min: 0.2, max: 0.46, about: 'Visible thickness of the board including its top face.' },
    border: { default: 0.18, min: 0.1, max: 0.38, about: 'Inset of the double woven bands from each end.' },
    stroke: { default: 0.39, min: 0.23, max: 0.63, about: 'Seconds the board takes to flatten the folds after contact.' },
  },
  variants: {
    dishTowel: { about: 'A brisk press on a narrow double fold with red woven stripes.', colors: ['#ffecca', '#4789ac', '#cb4535'], params: { width: 1.09, loft: 0.85, folds: 2, stroke: 0.25 } },
    woolBlanket: { about: 'A thick pile of wool gives slowly under a heavy board.', colors: ['#dd845b', '#803749', '#f5bd6a'], params: { loft: 1.39, thickness: 0.45, folds: 5, compression: 0.4, stroke: 0.61 } },
    linenPress: { about: 'A broad board packs striped blue linen into a thin bundle.', colors: ['#79cbdd', '#234679', '#e79953'], params: { width: 1.71, folds: 3, border: 0.32, compression: 0.71 } },
  },
  build(fx) {
    const { width, loft, folds, compression, thickness, border, stroke } = fx.p as Record<
      'width' | 'loft' | 'folds' | 'compression' | 'thickness' | 'border' | 'stroke', number>;
    const n = Math.round(folds);
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const base = -0.62 * loft;
    const contact = 0.44;
    const size = (u: number) => scale * ease.outCubic(clamp01(u / 0.13)) * (1 - ease.smooth(clamp01((u - 0.78) / 0.19)));
    const pressure = (u: number) => {
      const t = (u * duration - contact) / stroke;
      const settle = clamp01((t - 0.85) / 0.58);
      return compression * (calm ? 0.65 * ease.smooth(clamp01(t)) :
        ease.out(clamp01(t)) + 0.045 * Math.sin(Math.PI * 2 * settle) * (1 - settle));
    };
    const pitch = (u: number) => loft * (1 - pressure(u)) / n;
    const gap = (u: number) => (calm ? 0.08 : 0.38) * (1 - ease.in(clamp01((duration * u - 0.17) / (contact - 0.17))));
    const phase = fx.rand.range(0, 6.28);
    const foldSlices = n <= 3 ? [-0.24, -0.14, -0.04] : [-0.20, -0.08];
    const boardSlices = [-0.35, -0.28, -0.21, -0.14, -0.07, 0];
    // Stack upright linen and board slices in depth so the folded pile and plank turn as solid slabs in 3D.
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? -1 : 1;
      const slip = fx.rand.range(-0.036, 0.036);
      const span = (u: number) => width * (1 + 0.25 * pressure(u) + (n - i - 1) * 0.009);
      const face = i === n - 1;
      for (const dz of foldSlices) {
        fx.shape(pressedPleat, {
          name: face ? 'topFold' : 'folds', dur: duration, facing: 'upright',
          pos: u => [size(u) * width * (slip - side * 0.026 * pressure(u)), size(u) * (base + (i + 0.5) * pitch(u)), size(u) * dz],
          size: [u => size(u) * span(u), u => size(u) * pitch(u) * (0.73 + 0.09 * pressure(u))],
          color: i % 2 ? 'primary' : 'secondary', color2: i % 2 ? 'secondary' : 'primary', color3: 'core', glow: 0,
          p: { side, border, phase: phase + i * 1.6, slack: u => 1 - 1.3 * pressure(u), roll: u => 0.035 + 0.52 * pitch(u) / span(u) },
        });
      }
    }
    // The lower bevel rides the top of the stack even as individual folds slip sideways.
    const knot = fx.rand.range(-0.58, 0.58);
    for (const dz of boardSlices) {
      fx.shape(pressingBoard, {
        name: 'board', dur: duration, facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        pos: u => [0, size(u) * (base + n * pitch(u) + thickness * 0.5 + gap(u)), size(u) * dz],
        size: [u => size(u) * width * 1.21, u => size(u) * thickness * 0.61],
        p: { knot, grain: phase },
      });
    }
    fx.sound('whoosh', { at: contact - 0.18, volume: 0.12, pitch: 0.88 });
    fx.sound('hit', { at: contact, volume: 0.19, pitch: 0.69 });
    fx.feel({ at: contact, shake: 0.045 * compression });
  },
});
