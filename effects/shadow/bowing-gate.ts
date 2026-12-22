import { defineEffect } from '../../core/index.ts';
import { bowingGate } from '../../shapes/bowing-gate.ts';

const duration = 2.4;
function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

function paint(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm = false) {
  const { boards, span, bow, reach, rake, brace, peak } = fx.p as Record<'boards' | 'span' | 'bow' | 'reach' | 'rake' | 'brace' | 'peak', number>;
  const size = (u: number) => 2.2 * Math.sqrt(fx.intensity) * smooth(u / 0.14) * smooth((0.935 - u) / 0.18);
  const strain = (u: number) => smooth((u - 0.12) / (peak - 0.12)) * smooth((0.83 - u) / (0.81 - peak));
  const bend = (u: number) => bow * (calm ? 0.48 + 0.17 * strain(u) : strain(u));
  // The light lags the strain and keeps moving after the leaves start to recover.
  const lengthen = (u: number) => calm ? 0.62 + 0.12 * strain(u) : strain(u - 0.06);
  const joinery = { boards: 2 * Math.round(boards), span, brace, bow: bend };
  fx.shape(bowingGate, {
    name: 'shadow', dur: duration, space: 'ground', size, glow: 0,
    color: fx.recoloured('shadow') ? 'primary' : 'dark', color2: 'secondary', color3: 'accent',
    p: { ...joinery, layer: 0, tint: fx.recoloured('shadow') ? 1 : 0,
      reach: u => 0.24 + (reach - 0.24) * lengthen(u), rake: u => rake * (0.39 + 0.61 * lengthen(u)) },
  });
  fx.shape(bowingGate, {
    name: 'timber', dur: duration, size, glow: 0, color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...joinery, layer: 1 },
  });
  fx.shape(bowingGate, {
    name: 'braces', dur: duration, size, glow: 0, color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...joinery, layer: 2 },
  });
  fx.sound('hit', { at: duration * peak, volume: 0.28, pitch: 0.64 });
}

export default defineEffect({
  id: 'shadow.bowing-gate',
  title: 'Bowing wooden gate and long shadow',
  category: 'shadow', kind: 'shadow', objects: ['timber', 'braces'],
  use: 'Place at the threshold when a wooden gate buckles under pressure and its shadow stretches across the ground.',
  find: {
    en: ['bowing wooden gate stretching shadow', 'sagging timber doors', 'bending picket gate', 'lengthening gate shadow', 'buckling farm gate'],
    zh: ['木门弯曲影子拉长', '下沉的木栅门', '拉长的门影', '受压变形的双扇门'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.2, extentMax: 2.2,
  params: {
    boards: { default: 4, min: 3, max: 6, about: 'Number of upright planks on each gate leaf.' },
    span: { default: 0.6, min: 0.43, max: 0.66, about: 'Width of each leaf relative to the gate frame.' },
    bow: { default: 0.23, min: 0.09, max: 0.32, about: 'How far the latch dips when the wood bends.' },
    reach: { default: 1, min: 0.56, max: 1.06, about: 'Length of the cast shadow relative to the posts.' },
    rake: { default: 0.22, min: 0.04, max: 0.27, about: 'Sideways slant of the shadow at full extension.' },
    brace: { default: 0.036, min: 0.023, max: 0.054, about: 'Half thickness of the crossbars and diagonal braces.' },
    peak: { default: 0.47, min: 0.32, max: 0.63, about: 'Fraction of the play when the latch dips lowest.' },
  },
  variants: {
    orchard: { about: 'A low honey oak gate casts a short afternoon shadow.', colors: ['#db9540', '#723619', '#ffda82'], params: { boards: 3, reach: 0.61, bow: 0.14 }, stretch: [1, 0.8] },
    haunted: { about: 'A narrow gate buckles slowly under a violet moon.', colors: ['#9279ce', '#392567', '#7adcc3'], params: { span: 0.46, peak: 0.61, bow: 0.32, reach: 1.06 }, speed: 0.8 },
    stockade: { about: 'Heavy red timbers shudder under an early siege blow.', colors: ['#bd4a26', '#501f24', '#fbad52'], params: { boards: 6, brace: 0.052, span: 0.66, peak: 0.33 }, speed: 1.35 },
    duskFence: { about: 'A still picket fence casts long parallel shadows across the ground at dusk.', colors: ['#ef9a45', '#4a2648', '#ffd27d'], params: { boards: 6, span: 0.43, bow: 0.09, reach: 1.06, rake: 0.04, peak: 0.55 }, parts: { braces: { off: true } }, speed: 0.8 },
  },
  build(fx) { paint(fx); },
  reduced(fx) { paint(fx, true); },
});
