import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { labelSheet, wetLettering } from '../../shapes/label-drying.ts';

const DURATION = 3.2;
/** Margin in world units around the card inside its quad, room for the cast shadow. */
const PAD = 0.14;

type Param = 'width' | 'height' | 'lettering' | 'dryTime' | 'gloss' | 'streaks' | 'edgeNoise' | 'edgeGlow' | 'slant' | 'beads';

function labelDrying(fx: Fx<Param>, calm: boolean): void {
  const { width, height, lettering, dryTime, gloss, streaks, edgeNoise, edgeGlow, slant, beads } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const H = height + PAD;
  const W = width + PAD;
  const cw = width / H;
  const ch = height / H;
  const radius = Math.min(width, height) * 0.16 / H;
  const offset = fx.rand.next() * 12;
  const text = fx.label || 'FRESH';

  // The drying front crosses the card over dryTime and is done before the exit; the whole label then
  // shrinks away over the last share of the play so every theme ends clean.
  const dryEnd = Math.min(dryTime, 2.5);
  const dry = (u: number): number => clamp01((u * DURATION - 0.12) / dryEnd);
  const exitSize = (u: number): number => 1 - ease.smooth(clamp01((u - 0.85) / 0.12));

  // Fit any lettering, numbers or wide script inside the card: one short word sits at the asked cap height.
  let units = 0;
  for (const glyph of text) units += glyph.charCodeAt(0) > 255 ? 1.12 : /[MW@%]/.test(glyph) ? 1 : 0.79;
  const inner = Math.max(0.25, 2 * width - 0.32);
  const cap = Math.min(lettering, inner / Math.max(0.5, units), height * 1.15);

  // 1. The paper label lying on the surface, with its cast shadow, border and grain.
  fx.shape(labelSheet, {
    name: 'label', space: 'ground', pos: [0, 0, 0.006],
    size: [u => W * exitSize(u), u => H * exitSize(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.25,
    p: {
      cw, ch, radius, border: 0.085, rule: 0.012, inset: 0.13,
      shadowX: 0.055, shadowY: -0.065, grain: 0.6 + fx.rand.next() * 0.3, off: offset,
    },
  });

  // 2. The fresh lettering itself, legible from the first frame to the last.
  fx.text({
    name: 'ink', text, space: 'ground', pos: [0, 0, 0.014],
    size: u => cap * exitSize(u), color: 'primary',
  });

  // 3. The wet film of ink: gloss bands and beads that pull back behind the drying front.
  fx.shape(wetLettering, {
    name: 'sheen', space: 'ground', pos: [0, 0, 0.022],
    size: [u => W * exitSize(u), u => H * exitSize(u)],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.6,
    p: { cw, ch, radius, dry, slant, gloss, streaks: Math.round(streaks), edgeNoise, edgeGlow, off: offset },
  });

  // 4. Tiny specks of moisture evaporating off the damp ink into the air above it.
  const count = Math.max(0, Math.round((calm ? beads * 0.35 : beads) * k));
  if (count > 0) {
    fx.field({
      name: 'vapor', space: 'ground', sprite: 'mote', at: 0.04, emit: Math.min(dryEnd * 0.9, DURATION - 1.05), count,
      life: [0.5, 0.9],
      from3d: { shape: 'box', w: width * 1.5, h: height * 0.8, d: 0.06, at: [0, height * 0.18, 0.04] },
      dir: 0, spread: Math.PI * 2, speed: [0.05, 0.3],
      gravity: -1.8, gravityZ: 1.7, drag: 0.7, dragZ: 0.7,
      size: [height * 0.055, height * 0.11],
      sizeOver: keys([0, 0], [0.16, 1], [0.6, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
      flow: { strength: 0.16, scale: 0.35, scroll: 0.8, z: 0.1 },
    });
  }

  fx.sound('drip', { at: 0.08, pitch: 1.22, volume: 0.15 });
  fx.sound('shimmer', { at: Math.min(dryEnd * 0.55, DURATION - 0.9), volume: 0.09 });
}

export default defineEffect({
  id: 'ambient.label-lettering-drying',
  title: 'Fresh lettering drying on a label',
  category: 'ambient',
  use: 'Place on a freshly printed or handwritten label on a bottle, jar or package while the wet ink loses its gloss and settles matte.',
  find: {
    en: [
      'fresh lettering drying on label', 'wet lettering drying on a label', 'wet ink loses its sheen',
      'glossy ink dries matte on a label', 'damp label lettering drying', 'fresh print drying on a sticker',
    ],
    zh: ['标签上的湿字迹变干', '新鲜字迹失去光泽', '标签油墨变干', '湿字迹变哑光', '标签上的印刷字迹晾干'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: DURATION, extent: 1.8, extentMax: 2.4,
  kind: 'creep', objects: ['label'], needs: ['text'],
  params: {
    width: { default: 1.55, min: 0.95, max: 2.2, about: 'Half-width of the paper label in units.' },
    height: { default: 0.8, min: 0.48, max: 1.05, about: 'Half-height of the paper label in units.' },
    lettering: { default: 0.58, min: 0.24, max: 0.74, about: 'Cap height of the lettering before it is fitted to the label.' },
    dryTime: { default: 2.35, min: 0.9, max: 2.55, about: 'Seconds for the drying front to cross the label and take the sheen away.' },
    gloss: { default: 1, min: 0.35, max: 1.7, about: 'Strength and width of the wet sheen bands and droplet glints.' },
    streaks: { default: 3, min: 1, max: 5, about: 'Number of slanted sheen bands across the wet film.' },
    edgeNoise: { default: 0.55, min: 0, max: 1, about: 'How ragged the drying front is; 0 for a straight clean front.' },
    edgeGlow: { default: 0.85, min: 0.25, max: 1.4, about: 'Brightness and width of the wet rim left at the drying front.' },
    slant: { default: 0.42, min: -0.55, max: 0.8, about: 'Tilt of the drying front and sheen bands across the label.' },
    beads: { default: 22, min: 0, max: 44, about: 'Number of moisture specks lifting off the damp ink; 0 for none.' },
  },
  variants: {
    quickDry: {
      about: 'The wet sheen snaps back quickly with a narrow, tilted glare and only a few moisture specks.',
      params: { dryTime: 1.0, gloss: 0.7, streaks: 2, edgeNoise: 0.3, edgeGlow: 1.15, slant: -0.35, beads: 6 },
    },
    thickGloss: {
      about: 'A heavy wet coat lingers under five broad glare bands, a very ragged front and many lifting specks.',
      params: { dryTime: 2.55, gloss: 1.65, streaks: 5, edgeNoise: 0.9, edgeGlow: 1.25, beads: 36, slant: 0.3 },
    },
    smallTag: {
      about: 'A compact shipping tag with smaller lettering, two narrow glare bands and a short clean dry.',
      params: { width: 1.0, height: 0.5, lettering: 0.32, dryTime: 1.35, gloss: 0.85, streaks: 2, edgeNoise: 0.4, beads: 8 },
    },
    indigoPress: {
      about: 'A deep indigo printing-press label with warm cream ink and a slow ragged dry.',
      colors: ['#f4e6bd', '#262455', '#d9a441', '#fffbe9'],
      params: { dryTime: 2.2, gloss: 1.2, streaks: 4, edgeNoise: 0.75, slant: 0.55, beads: 22 },
    },
  },
  build(fx) {
    labelDrying(fx, false);
  },
  reduced(fx) {
    labelDrying(fx, true);
  },
});
