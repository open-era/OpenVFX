import { bump, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { clayFold, claySlab } from '../../shapes/clay-dent-crease.ts';

const DURATION = 2.35;
const unit = (x: number) => clamp01(x);
const smooth = (x: number) => ease.smooth(clamp01(x));

/**
 * A round finger dent presses into a clay slab, holds a moment, then pinches shut into a sharp crease: the hollow
 * narrows from a bowl to a slit while its edges squeeze up into raised lips, and small flakes and dry dust pop
 * out as the clay folds. The crease lingers, then the whole slab shrinks away.
 */
export default defineEffect({
  id: 'earth.clay-dent-crease',
  title: 'Clay dent folding into a crease',
  category: 'earth',
  use: 'Play on a slab or surface of soft clay where a rounded press dents it and then narrows into a sharp crease as it is pinched shut.',
  find: {
    en: ['clay dent becomes a crease', 'rounded dent narrowing into a fold', 'clay pinch crease', 'finger dent folding into a crease', 'soft clay fold'],
    zh: ['黏土压痕变成折痕', '圆坑收窄成褶', '陶泥掐出折痕', '黏土凹陷收紧', '软泥压痕折起'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.35,
  kind: 'deform',
  objects: ['clay'],
  params: {
    radius: { default: 1.7, min: 1.3, max: 2.05, about: 'Size of the clay slab and the dent made in it.' },
    length: { default: 0.52, min: 0.34, max: 0.62, about: 'Half-length of the dent and the crease along the slab.' },
    width: { default: 0.48, min: 0.3, max: 0.52, about: 'Breadth of the rounded dent before it pinches.' },
    narrow: { default: 0.15, min: 0.07, max: 0.26, about: 'Half-width the dent narrows to as a crease; higher leaves a broader trough.' },
    depth: { default: 0.62, min: 0.35, max: 0.85, about: 'Depth and shadow strength of the hollow.' },
    lip: { default: 0.8, min: 0.25, max: 1.3, about: 'Height and width of the raised lips squeezed up around the dent and crease.' },
    pressTime: { default: 0.28, min: 0.14, max: 0.46, about: 'Seconds the rounded dent takes to press in.' },
    foldTime: { default: 0.85, min: 0.4, max: 1.15, about: 'Seconds the rounded dent takes to narrow into the crease.' },
    crumbs: { default: 12, min: 2, max: 26, about: 'Flakes of clay squeezed out along the fold.' },
    dust: { default: 12, min: 2, max: 22, about: 'Motes of dry clay dust shaken from the lips.' },
    grain: { default: 1, min: 0.2, max: 1.6, about: 'Roughness and grain of the clay surface.' },
  },
  variants: {
    deepFold: {
      about: 'A heavy pinch in warm red clay: a deep hollow folds into a tight crease with tall squeezed lips.',
      colors: ['#c56843', '#612f25', '#ffc080', '#fff0d0'],
      params: { depth: 0.85, lip: 1.25, narrow: 0.09, foldTime: 1.05, crumbs: 18, dust: 12 },
    },
    trough: {
      about: 'A wide rod presses a long shallow trough that stays broad and barely pinches.',
      params: { length: 0.62, width: 0.52, narrow: 0.25, depth: 0.4, lip: 0.32, crumbs: 4, dust: 3, foldTime: 1.1 },
    },
    quickPinch: {
      about: 'A tiny quick pinch in cool porcelain snaps shut into a short sharp crease.',
      colors: ['#bdd4dd', '#4c6b80', '#f2fbff'],
      scale: 0.82,
      params: { radius: 1.5, pressTime: 0.16, foldTime: 0.42, narrow: 0.08, lip: 1.1, crumbs: 14, dust: 6 },
      speed: 1.15,
    },
    bare: {
      about: 'The dent and crease alone without the clay slab, for a surface that is already clay.',
      params: { depth: 0.72, lip: 1, narrow: 0.12 },
      parts: { clay: { off: true } },
    },
  },
  build(fx) {
    const { radius, length, width, narrow, depth, lip, pressTime, foldTime, crumbs, dust, grain } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const curve = fx.rand.range(-0.06, 0.06);
    const salt = fx.rand.next();
    const slant = fx.rand.range(-0.27, 0.27);
    const t = (u: number) => u * DURATION;
    const endAt = DURATION - 0.68;
    const out = (u: number) => 1 - smooth((t(u) - endAt) / 0.58);
    const hold = Math.min(0.25, Math.max(0.05, (endAt - pressTime - foldTime) * 0.4));
    const foldStart = pressTime + hold;
    const press = (u: number) => ease.outCubic(unit(t(u) / pressTime));
    const fold = (u: number) => smooth((t(u) - foldStart) / foldTime);
    const padGrow = (u: number) => ease.outCubic(unit(t(u) / 0.16));
    const padSize = (u: number) => R * padGrow(u) * out(u);
    const dentSize = (u: number) => R * ease.outCubic(unit(t(u) / pressTime)) * out(u);

    fx.shape(claySlab, {
      name: 'clay', dur: DURATION, rot: slant * 0.45, size: padSize,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { thick: 0.08, grain, salt },
    });
    fx.shape(clayFold, {
      name: 'dent', dur: DURATION, rot: slant, size: dentSize,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { press, fold, len: length, wide: width, narrow, depth, lip, grain, bend: curve, salt },
    });

    // Flakes of clay squeezed out from the lips as the dent folds shut, thrown up and falling back.
    fx.sprites({
      name: 'crumbs', sprite: 'shard', at: foldStart + foldTime * 0.12, dur: foldTime * 0.5 + 0.6,
      count: Math.round(crumbs * fx.intensity), emit: foldTime * 0.42, life: [0.3, 0.56],
      from: { shape: 'line', from: [-0.45 * length * R, 0], to: [0.45 * length * R, 0] },
      dir: Math.PI / 2, spread: 2.5, speed: [1.1, 3.0], gravity: 9, drag: 1.4,
      size: [0.075, 0.14], sizeOver: keys([0, 1], [0.55, 0.72], [1, 0]), rot: [0, Math.PI * 2], spin: [-6, 6],
      color: ['accent', 'primary', 'secondary'], glow: 0.12,
    });

    // A scatter of dry clay dust shaken from the lips as they pinch together.
    fx.sprites({
      name: 'dust', sprite: 'mote', at: foldStart + foldTime * 0.15, dur: foldTime * 0.45 + 0.65,
      count: Math.round(dust * fx.intensity), emit: foldTime * 0.4, life: [0.34, 0.62],
      from: { shape: 'ring', r: 0.5 * length * R }, speed: [0.45, 1.55], gravity: 0.6, drag: 2.3,
      size: [0.05, 0.095], sizeOver: keys([0, 0.45], [0.35, 1.0], [1, 0]), rot: [0, Math.PI * 2],
      alpha: 0.55, alphaOver: bump(0.3), color: ['accent', 'primary', 'secondary'], glow: 0.1,
    });

    fx.feel({ shake: 0.05 * depth });
    fx.sound('hit', { at: 0.02, volume: 0.32, pitch: 0.52 });
    fx.sound('sweep', { at: foldStart, volume: 0.22, pitch: 0.6 });
  },
});
