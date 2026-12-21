import { defineEffect, keys } from '../../core/index.ts';
import { mistWriting } from '../../shapes/fogged-mirror-rune.ts';

export default defineEffect({
  id: 'arcane.fogged-mirror-rune', title: 'Fogged mirror rune', category: 'arcane',
  kind: 'glyph', objects: ['mirror'], elemental: true,
  use: 'Centre on a mirror when an unseen fingertip wipes a hooked rune through the condensation to reveal a clue.',
  find: {
    en: ['rune draws across fogged mirror', 'finger writes a sigil in condensation', 'ghost writing on steamed glass', 'wipe a rune into misted glass'],
    zh: ['起雾的镜子上浮现符文', '手指在水汽上画符', '雾面玻璃上的神秘印记', '镜面灵异书写'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.8, extent: 1.95, extentMax: 2.55,
  params: {
    radius: { default: 1.9, min: 1.25, max: 2.5, about: 'Half-height of the looking glass including the bevel.' },
    weight: { default: 0.06, min: 0.036, max: 0.084, about: 'Fingertip radius as a fraction of the glass height radius.' },
    span: { default: 0.32, min: 0.21, max: 0.44, about: 'Half-width of the pointed crown of the rune.' },
    writeTime: { default: 1.23, min: 0.76, max: 1.62, about: 'Seconds spent tracing the two hooks and the crossing strokes.' },
    dew: { default: 9, min: 5, max: 15, about: 'Number of bead cells along one mirror radius.' },
    fog: { default: 0.8, min: 0.52, max: 0.95, about: 'Density of the breath cloud on the glass.' },
    shine: { default: 0.17, min: 0.04, max: 0.36, about: 'Travel of the diagonal reflections across the polished surface.' },
  },
  variants: {
    frostWard: { about: 'A fine, slow winter ward in the dense frost of a cold window.', colors: ['#94def2', '#203c69', '#d8f9ff'], params: { weight: 0.038, writeTime: 1.58, fog: 0.94, dew: 14 } },
    haunted: { about: 'A broad, blood-red warning clawed into a smoky antique mirror.', colors: ['#ec7863', '#421e40', '#ffd092'], params: { weight: 0.081, span: 0.43, dew: 6, writeTime: 0.88 } },
    peephole: { about: 'A compact green charm with a narrow crown for a small hand mirror.', colors: ['#8fddbe', '#224649', '#e9ffa7'], params: { radius: 1.28, span: 0.22, shine: 0.34, fog: 0.61 }, speed: 1.18 },
  },
  build(fx) {
    const { radius, weight, span, writeTime, dew, fog, shine } = fx.p as Record<'radius' | 'weight' | 'span' | 'writeTime' | 'dew' | 'fog' | 'shine', number>;
    const phase = fx.rand.range(1, 12);
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const dur = fx.duration;
    const r = radius * Math.sqrt(fx.intensity);
    const opening = keys([0, 0], [0.05, 0.77], [0.11, 1], [0.78, 1], [0.87, 0.84], [0.96, 0], [1, 0]);
    const size = (u: number) => r * (flat ? opening(u) : 1);
    const alpha = (u: number) => flat ? 1 : opening(u);
    const progress = (u: number) => Math.min(1, Math.max(0, (u * dur - 0.34) / writeTime));
    const wet = keys([0, 0], [0.115, 0], [0.145, 1], [0.76, 1], [0.91, 0], [1, 0]);
    const sweep = (u: number) => shine * (calm ? 0 : Math.cos(Math.PI * u));
    const p = { phase, span, weight, progress, wet, sweep, dew, grain: fog };
    fx.shape(mistWriting, { name: 'mirror', dur, size, alpha, color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 0 } });
    fx.shape(mistWriting, { name: 'fog', dur, size, alpha, color: 'primary', color2: 'accent', color3: 'core', glow: 0, p: { ...p, pass: 1 } });
    fx.shape(mistWriting, { name: 'wetEdges', dur, size, alpha, color: 'core', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, pass: 2 } });
    fx.shape(mistWriting, { name: 'beads', dur, size, alpha, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { ...p, pass: 3 } });
    fx.sound('hit', { at: 0.34 + writeTime, volume: 0.16 });
  },
});
