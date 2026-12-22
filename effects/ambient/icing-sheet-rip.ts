import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { icingSheet } from '../../shapes/icing-sheet.ts';

type Measure = 'span' | 'aspect' | 'gap' | 'curl' | 'ragged' | 'lean' | 'ripTime' | 'gloss' | 'crumbs' | 'crumbSize';

function icing(fx: Fx<Measure>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = p.span * k;
  const aspect = p.aspect;
  const phase = fx.rand.angle();
  const tilt = fx.rand.range(-0.07, 0.05);
  const smooth = (v: number) => ease.smooth(clamp01(v));
  const rip = Math.min(0.74, p.ripTime * (calm ? 1.15 : 1));
  const front = (u: number) => -0.12 + 2.0 * clamp01(u / rip);
  const curlAt = (u: number) => p.curl * (0.22 + 0.78 * smooth((u - 0.1) / 0.42)) * (calm ? 0.78 : 1);
  const swell = (u: number) => ease.outCubic(clamp01(u / 0.12));
  const fadeOut = (u: number) => 1 - smooth((u - 0.72) / 0.25);
  const sizeX = (u: number) => span * swell(u) * fadeOut(u);
  const sizeY = (u: number) => span * aspect * swell(u) * fadeOut(u);
  const sweep = (u: number) => -1.35 + 2.7 * smooth((u - 0.06) / 0.62);
  const shared = {
    phase, ragged: p.ragged, front, lean: p.lean,
    gap: p.gap / span, gloss: p.gloss, sweep,
  };

  const emit = (layer: number, name: string, c0: 'primary' | 'accent' | 'core', c1: 'secondary' | 'primary', c2: 'accent' | 'core', zf: number) => {
    fx.shape(icingSheet, {
      name, dur: fx.duration, rot: tilt, facing: 'upright',
      pos: u => [0, 0, zf * sizeX(u)],
      size: [sizeX, sizeY],
      color: c0, color2: c1, color3: c2, glow: 0,
      p: { ...shared, layer, curl: u => curlAt(u) / span },
    });
  };
  // Back-to-front slab slices give the fondant real thickness, curled lips roll outward, and glaze rides on top.
  for (const zf of [-0.10, -0.05, 0, 0.05, 0.10]) emit(0, 'sheet', 'primary', 'secondary', 'accent', zf);
  for (const zf of [0.125, 0.155, 0.185]) emit(1, 'curl', 'accent', 'secondary', 'core', zf);
  emit(2, 'glaze', 'core', 'primary', 'accent', 0.118);

  // Crumbs and torn nibs of icing pop out along the tear as the split passes each row.
  if (p.crumbs > 0) {
    const rows = [0.1, 0.3, 0.5, 0.7, 0.9];
    const per = Math.max(1, Math.round((p.crumbs * fx.intensity) / rows.length));
    for (const [i, row] of rows.entries()) {
      const yUv = 0.62 - 1.24 * row;
      const xUv = p.lean * yUv + 0.05 * (fx.rand.next() - 0.5);
      const at = Math.min(0.82, rip * ((row + 0.2) / 2.0)) * fx.duration;
      const life = Math.min(0.72, fx.duration - 0.06 - at);
      if (life >= 0.2) {
        fx.sprites({
          name: 'crumbs', sprite: i % 2 ? 'shard' : 'mote', at,
          count: per, emit: 0.05,
          from: { shape: 'line', from: [(xUv - 0.04) * span, yUv * span * aspect], to: [(xUv + 0.04) * span, yUv * span * aspect] },
          dir: Math.PI / 2, spread: 2.3,
          life: [life * 0.6, life], speed: [0.9 * k, 2.2 * k], gravity: 5, drag: 2.4,
          depthOffset: p => (p.r[3] - 0.35) * 0.65 * k * (0.3 + 0.7 * p.u),
          size: [p.crumbSize * 0.45 * k, p.crumbSize * 1.1 * k], aspect: [1, 1.65],
          rot: [0, 6.283], spin: [-5.5, 5.5], color: ['core', 'primary', 'accent', 'secondary'],
          sizeOver: keys([0, 0.3], [0.12, 1], [0.62, 0.9], [1, 0]), glow: 0.2,
        });
      }
    }
  }

  fx.sound('sweep', { at: 0.06, volume: 0.24, pitch: 0.94 });
  fx.sound('pop', { at: Math.min(0.8, p.ripTime * 0.55) * fx.duration, volume: 0.18, pitch: 1.35 });
}

export default defineEffect({
  id: 'ambient.icing-sheet-rip',
  title: 'Icing sheet ripping and curling',
  category: 'ambient',
  use: 'Place on a slab of rolled fondant or icing as it tears along a ragged split and the soft torn edges curl up.',
  find: {
    en: ['icing sheet ripping and curling', 'fondant slab tearing', 'rolled icing split curling up', 'sugar paste curling rip', 'frosting sheet tear'],
    zh: ['糖霜片撕裂卷起', '翻糖片裂开卷边', '糖皮撕开卷曲', '软糖霜开裂'],
  },
  events: ['hit.light', 'ui.confirm'],
  timing: 'once', duration: 1.9, extent: 1.95, extentMax: 2.7,
  kind: 'peel', objects: ['sheet'],
  params: {
    span: { default: 1.62, min: 1.05, max: 2.2, about: 'Half width of the icing slab in world units.' },
    aspect: { default: 0.74, min: 0.46, max: 1, about: 'Height of the slab as a share of its width.' },
    gap: { default: 0.14, min: 0.06, max: 0.28, about: 'Half width of the split that opens between the torn edges.' },
    curl: { default: 0.4, min: 0.16, max: 0.64, about: 'How far each soft torn edge rolls up into a curled lip.' },
    ragged: { default: 1, min: 0.25, max: 1.8, about: 'Jaggedness of the tear line and its raw edges.' },
    lean: { default: 0.28, min: -0.8, max: 0.8, about: 'Lean of the split across the slab: negative runs the other way.' },
    ripTime: { default: 0.42, min: 0.26, max: 0.62, about: 'Fraction of the play the split takes to cross the slab.' },
    gloss: { default: 0.12, min: 0.05, max: 0.26, about: 'Breadth of the glaze sheen that sweeps over the icing.' },
    crumbs: { default: 24, min: 0, max: 46, about: 'Number of icing crumbs flung from the tear; 0 for none.' },
    crumbSize: { default: 0.065, min: 0.04, max: 0.11, about: 'Size of the flung icing crumbs.' },
  },
  variants: {
    vanillaFondant: {
      about: 'A pale buttercream slab curls back in broad soft rolls with a slow wide split.', colors: ['#f4e3c7', '#b98a63', '#ffd27a'],
      params: { curl: 0.58, gloss: 0.18, ripTime: 0.58, gap: 0.2 }, speed: 0.84,
    },
    royalSnap: {
      about: 'A crisp white royal-icing sheet splits quickly with a narrow gap and tight curls.', colors: ['#f3f8ff', '#5d7cb5', '#a7d8ff'],
      params: { gap: 0.08, curl: 0.18, ripTime: 0.28, ragged: 1.5, gloss: 0.07 }, speed: 1.24,
    },
    caramelGlaze: {
      about: 'A glossy caramel sheet tears wide and throws a heavy scatter of sticky crumbs.', colors: ['#d9a15e', '#7a4627', '#ffe0a3'],
      params: { curl: 0.5, gap: 0.2, ragged: 1.35, lean: 0.5, crumbs: 42, gloss: 0.18 }, speed: 0.94,
    },
  },
  build: fx => icing(fx, false),
  reduced: fx => icing(fx, true),
});
