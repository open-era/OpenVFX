import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ladderLegs, sandbagSack } from '../../shapes/ladder-sandbag-sink.ts';

type Control =
  | 'bagWidth'
  | 'bagHeight'
  | 'sink'
  | 'spread'
  | 'spring'
  | 'settle'
  | 'crease'
  | 'puff'
  | 'grit'
  | 'dustSize';

const DURATION = 1.95;
const SHAPE_DUR = 1.8;
/** Sack body half-width as a share of its own quad half-width (the shape leaves room for the tied ears). */
const BODY_UV = 0.78;

/**
 * Shared builder for the normal and reduced-motion plays. With `calm` the press eases in without any rebound,
 * the dust and grit leave more gently, and camera feel is left out.
 */
function make(fx: Fx<Control>, calm: boolean): void {
  const { bagWidth, bagHeight, sink, spread, spring, settle, crease, puff, grit, dustSize } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Per-play variation, drawn first in a fixed order so a restyle rebuilds the same layers.
  const seedL = fx.rand.range(0, 1);
  const seedR = fx.rand.range(0, 1);
  const tiltL = fx.rand.range(-0.022, 0.022);
  const tiltR = fx.rand.range(-0.022, 0.022);

  // Layout in effect units, scaled as a whole by intensity.
  const bw = bagWidth * k;
  const bh = bagHeight * k;
  const sk = sink * k;
  const H = bh / 1.64;
  const maxDent = 1.5 * H;
  const bagX = (bagWidth + 0.2 + sink * spread * 0.5) * k;
  const plateHW = 0.42 * bw;
  const railLen = 1.42 * k;
  const railW = 0.16 * k;
  const plateH = 0.15 * k;
  const splay = 0.1 * k;

  // Ladder quad covering the rails at their highest and their lowest, with room at the edges.
  const topMax = bh + railLen;
  const minFoot = bh - Math.min(sk * 1.32, maxDent);
  const Wl = bagX + Math.max(plateHW, splay + railW * 0.5) + 0.34 * k;
  const Hl = (topMax - minFoot) * 0.5 + 0.3 * k;
  const cy = (topMax + minFoot) * 0.5;

  // How far the load has compressed the sacks: eases in to full contact, then a damped rebound settles.
  const settleTime = Math.max(0.12, settle);
  const tHit = settleTime * 0.45;
  const oscRate = (2 * Math.PI) / (0.55 * settleTime);
  const press = (t: number): number => {
    if (calm) return ease.outCubic(clamp01(t / (settleTime * 0.8)));
    if (t <= tHit) return ease.outCubic(clamp01(t / tHit));
    const x = t - tHit;
    const decay = Math.exp(-x / (0.22 * settleTime));
    return 1 + 0.55 * clamp01(spring) * decay * Math.sin(oscRate * x);
  };
  const dentOf = (c: number): number => Math.min(sk * c, maxDent);
  const bagWOf = (c: number): number => bw + sk * spread * c;

  // Shapes leave by shrinking in flat themes and by fading in soft ones; nothing remains before the end.
  const exitReveal = keys([0, 1], [0.84, 1], [0.93, 0], [1, 0]);
  const exitAlpha = keys([0, 0.92], [0.05, 1], [0.84, 1], [0.95, 0], [1, 0]);
  const layerAlpha = flat ? 1 : exitAlpha;

  // 1. The two sandbags, each dented and spread as its foot presses in.
  for (const side of [-1, 1] as const) {
    const seed = side < 0 ? seedL : seedR;
    fx.shape(sandbagSack, {
      name: 'sandbags',
      dur: SHAPE_DUR,
      pos: [side * bagX, 0.86 * H],
      rot: side < 0 ? tiltL : tiltR,
      size: [(u: number) => bagWOf(press(u * SHAPE_DUR)) / BODY_UV, H],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.2,
      alpha: layerAlpha,
      p: {
        press: (u: number) => press(u * SHAPE_DUR),
        dent: (u: number) => dentOf(press(u * SHAPE_DUR)),
        plate: plateHW,
        crease,
        seed,
        reveal: exitReveal,
      },
    });
  }

  // 2. The ladder legs standing on the two sacks, descending as the feet sink in.
  fx.shape(ladderLegs, {
    name: 'ladder',
    dur: SHAPE_DUR,
    pos: [0, cy],
    size: [Wl, Hl],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.6,
    alpha: layerAlpha,
    p: {
      foot: (u: number) => bh - dentOf(press(u * SHAPE_DUR)) - cy,
      len: railLen,
      spacing: bagX,
      splay,
      railW,
      plateW: plateHW,
      plateH,
      seed: (seedL + seedR) * 0.5,
      reveal: exitReveal,
    },
  });

  // 3. A low ground thump spreading out from the base of each sack on the load.
  const ringHalf = (bagWOf(1) * 0.82 + 0.18 * k) / 0.88;
  const ringDur = 0.58 * (calm ? 1.15 : 1);
  for (const side of [-1, 1] as const) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'thump',
        space: 'ground',
        at: 0.03,
        dur: ringDur,
        pos: [side * bagX, 0.04 * k],
        size: ringHalf,
        color: 'primary',
        color2: 'secondary',
        glow: 0,
        p: {
          radius: ramp(0.15, 0.82, ease.out),
          width: keys([0, 0.09], [0.28, 0.055], [0.86, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'thump',
        space: 'ground',
        at: 0.03,
        dur: ringDur,
        pos: [side * bagX, 0.04 * k],
        size: ringHalf,
        color: 'primary',
        color2: 'secondary',
        glow: 0.25,
        alpha: keys([0, 0], [0.14, 0.5], [0.55, 0.36], [1, 0]),
        p: {
          radius: ramp(0.15, 0.82, ease.out),
          width: keys([0, 0.12], [0.28, 0.07], [1, 0.015]),
          bloom: 0.4,
        },
      });
    }
  }

  // 4. Dust squeezed out at both edges of each foot plate, rolling off the shoulders of the sacks.
  const puffHalf = dustSize * k;
  const emitWin = Math.max(0.12, settle * 0.5);
  const puffsPer = Math.max(2, Math.round(puff * fx.intensity * 0.3));
  for (const side of [-1, 1] as const) {
    for (const edge of [-1, 1] as const) {
      const dirSign = side * edge;
      const dir = dirSign > 0 ? 0.25 : Math.PI - 0.25;
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: 0.02,
        emit: emitWin,
        count: puffsPer,
        life: [0.6, 1.05],
        from: { shape: 'point', at: [side * bagX + edge * (plateHW + 0.02 * k), bh - 0.45 * sk] },
        dir,
        spread: 0.75,
        speed: calm ? [0.22 * k, 0.6 * k] : [0.6 * k, 1.6 * k],
        gravity: -0.5 * k,
        drag: 1.8,
        size: [puffHalf * 0.65, puffHalf * 1.05],
        sizeOver: keys([0, 0.35], [0.24, 1.06], [0.62, 0.94], [1, 0]),
        rot: [0, 6.283],
        spin: calm ? 0 : [-0.7, 0.7],
        color: ['core', 'primary', 'secondary'],
        alpha: flat ? 1 : 0.9,
        alphaOver: flat ? undefined : keys([0, 0], [0.09, 1], [0.55, 0.7], [1, 0]),
        glow: soft ? 0.14 : 0.03,
      });
    }
  }

  // 5. Grit dribbling out from the ground seams on the outer sides of the sacks, falling under real gravity.
  const gritLife: [number, number] = [0.3, 0.5];
  const gritPer = Math.max(2, Math.round(grit * fx.intensity * 0.5));
  for (const side of [-1, 1] as const) {
    fx.sprites({
      name: 'grit',
      sprite: 'mote',
      at: 0.02,
      emit: emitWin,
      count: gritPer,
      life: gritLife,
      from: { shape: 'box', w: bagWOf(1) * 0.18, h: 0.12 * k, at: [side * (bagX + bagWOf(1) * 0.72), 0.14 * k] },
      dir: side > 0 ? 0.6 : Math.PI - 0.6,
      spread: 0.65,
      speed: calm ? [0.24 * k, 0.66 * k] : [0.6 * k, 1.4 * k],
      gravity: 2.6 * k,
      drag: 1.4,
      size: [puffHalf * 0.18, puffHalf * 0.36],
      aspect: [0.9, 1.6],
      rot: [0, 3.14],
      spin: calm ? 0 : [-7, 7],
      sizeOver: keys([0, 0.45], [0.15, 1], [0.65, 0.9], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.95,
      alphaOver: flat ? undefined : keys([0, 0], [0.06, 1], [0.6, 0.85], [1, 0]),
      glow: soft ? 0.08 : 0,
    });
  }

  fx.sound('heavy', { at: 0.02, pitch: 0.78, volume: 0.55 });
  fx.sound('sweep', { at: 0.16 + settle * 0.15, pitch: 0.7, volume: 0.22 });
  if (!calm) fx.feel({ at: 0.03, shake: Math.min(0.16, 0.35 * sink), zoom: 0.015 });
}

export default defineEffect({
  id: 'earth.ladder-foot-sandbag-sink',
  title: 'Ladder feet sink into sandbags',
  category: 'earth',
  kind: 'deform',
  objects: ['sandbags', 'ladder'],
  elemental: true,
  use: 'Place at ground level where a ladder rests on sandbag footings, to show the two feet press in, the sacks compress and spread, and dust and grit squeeze out before they settle.',
  find: {
    en: [
      'ladder feet sink into sandbags',
      'ladder pressing into sandbags',
      'sandbags compress under ladder feet',
      'sacks squash beneath ladder legs',
      'ladder footing settles on burlap sacks',
      'two ladder feet dent sandbags',
    ],
    zh: ['梯脚压入沙袋', '梯子压在沙袋上', '沙袋被梯脚压陷', '沙袋受压鼓胀', '梯脚陷入沙袋'],
  },
  events: ['land.heavy', 'footstep', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.0],
  extent: 2.2,
  extentMax: 2.85,
  params: {
    bagWidth: { default: 0.6, min: 0.46, max: 0.7, about: 'Half-width of one sandbag before the load, in units.' },
    bagHeight: { default: 0.62, min: 0.5, max: 0.76, about: 'Height of one sandbag before the load, in units.' },
    sink: { default: 0.24, min: 0.1, max: 0.32, about: 'How deeply the ladder feet press into the sandbags, in units.' },
    spread: { default: 0.6, min: 0.25, max: 0.85, about: 'How much the sacks bulge outward per unit they sink.' },
    spring: { default: 0.55, min: 0, max: 1, about: 'Rebound and wobble of the load as it settles; 0 for a plain squash.' },
    settle: { default: 0.65, min: 0.3, max: 0.95, about: 'Seconds for the load to come down and settle.' },
    crease: { default: 0.7, min: 0.2, max: 1, about: 'Depth of the folds and creases on the compressed sacks.' },
    puff: { default: 16, min: 8, max: 32, about: 'Dust puffs squeezed out around the ladder feet.' },
    grit: { default: 20, min: 8, max: 36, about: 'Sand grains shaken from the sack seams.' },
    dustSize: { default: 0.24, min: 0.16, max: 0.36, about: 'Half-size of a full dust puff in units.' },
  },
  variants: {
    heavyLoad: {
      about: 'A heavy iron ladder sinks deep into big sacks with a strong rebound and a broad dust burst.',
      colors: ['#b98a55', '#5a3d24', '#f3d9a4'],
      params: { bagWidth: 0.66, bagHeight: 0.68, sink: 0.32, spread: 0.85, spring: 0.9, settle: 0.72, crease: 0.95, puff: 28, grit: 32, dustSize: 0.3 },
    },
    lightStep: {
      about: 'A brief light set-down barely dents the sacks with a small quick puff of dust.',
      scale: 0.85,
      params: { sink: 0.12, spread: 0.35, spring: 0.25, settle: 0.3, crease: 0.35, puff: 10, grit: 10, dustSize: 0.18 },
    },
    flourBags: {
      about: 'Pale flour sacks give off a thick soft bloom of white dust under a moderate load.',
      colors: ['#efe3c8', '#b59a70', '#fff8e8'],
      params: { bagHeight: 0.64, sink: 0.2, spread: 0.65, settle: 0.62, crease: 0.55, puff: 32, grit: 12, dustSize: 0.36 },
    },
    wideRig: {
      about: 'A tall wide ladder rig rests on two large olive sacks that spread far and shed heavy grit.',
      colors: ['#8f9a7c', '#4d5a3f', '#d6dca8'],
      params: { bagWidth: 0.7, bagHeight: 0.74, sink: 0.28, spread: 0.72, spring: 0.45, crease: 0.8, puff: 18, grit: 32, dustSize: 0.27 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
