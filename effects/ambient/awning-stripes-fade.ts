import { defineEffect, ease, keys } from '../../core/index.ts';
import { awningCanopy, awningDrain, awningRail } from '../../shapes/awning-stripes.ts';

type Param = 'stripes' | 'scallops' | 'span' | 'drop' | 'folds' | 'travel' | 'motes' | 'breeze';

const DURATION = 2.4;
/** Share of the play before the grey front sets off. */
const SWEEP_START = 0.1;
/** Share of the play when the canopy starts rolling up to its rail. */
const ROLL_START = 0.78;
/** Share of the play when the roll-up finishes. */
const ROLL_END = 0.94;
/** Local time, 0..1, of the final fade of the solid canopy and rail (flat themes shrink it shut). */
const LEAVE_START = 0.88;
const LEAVE_END = 0.985;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export default defineEffect({
  id: 'ambient.awning-stripes-fade',
  title: 'Awning stripes fading to grey',
  category: 'ambient',
  use: 'Hang on a shopfront or market stall to let its striped fabric awning lose every colour to grey and roll itself away.',
  find: {
    en: ['awning stripes fade to grey', 'awning stripes fading to gray', 'striped canvas awning loses colour', 'shop awning turns grey', 'faded fabric canopy'],
    zh: ['遮阳篷条纹褪成灰色', '雨棚条纹变灰', '条纹布篷褪色', '遮阳篷褪色', '店铺雨篷变灰'],
  },
  events: ['level.start', 'game.over'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.2,
  kind: 'wash',
  objects: ['canopy', 'rail'],
  params: {
    stripes: { default: 9, min: 5, max: 13, about: 'Number of alternating stripes across the canopy.' },
    scallops: { default: 7, min: 3, max: 11, about: 'Number of rounded scallops cut into the valance hem.' },
    span: { default: 1.35, min: 0.95, max: 1.75, about: 'Half-width of the awning in effect units.' },
    drop: { default: 0.62, min: 0.45, max: 0.82, about: 'Half-height of the hanging fabric in effect units.' },
    folds: { default: 0.55, min: 0.15, max: 1, about: 'Depth of the pleats and folds in the hanging cloth.' },
    travel: { default: 0.5, min: 0.22, max: 0.62, about: 'Share of the play the grey front takes to sweep across the canopy.' },
    motes: { default: 30, min: 6, max: 64, about: 'Colour motes that flake off the hem as the stripes drain.' },
    breeze: { default: 0.5, min: 0, max: 1, about: 'How much the hanging cloth sways; 0 for a still awning.' },
  },
  variants: {
    cafe: {
      about: 'A narrow cream-and-blue café awning drains slowly from the left with only a few falling flecks.',
      colors: ['#f4e6c8', '#3b78c4', '#e6b23c'],
      params: { span: 1.0, drop: 0.55, stripes: 7, scallops: 5, travel: 0.6, motes: 10, breeze: 0.25, folds: 0.3 },
      speed: 0.85,
    },
    market: {
      about: 'A wide vivid red-and-gold market canopy drains fast in one sweep with a shower of colour flecks.',
      colors: ['#e8452f', '#8c1d2f', '#ffc24a'],
      params: { span: 1.68, drop: 0.78, stripes: 13, scallops: 11, travel: 0.22, motes: 52, breeze: 1, folds: 0.75 },
      speed: 1.15,
    },
    still: {
      about: 'A small flat sage awning barely sways as a quiet grey front creeps across it and folds away.',
      colors: ['#5f8c7a', '#2f4f4a', '#d8d3a8'],
      params: { span: 1.15, drop: 0.7, stripes: 5, scallops: 3, travel: 0.6, motes: 7, breeze: 0, folds: 0.15 },
      speed: 0.72,
    },
  },
  build(fx) {
    const { stripes, scallops, span, drop, folds, travel, motes, breeze } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const width = span * k;
    const height = drop * k;
    const topY = 0.5 * k;
    const centreY = topY - 0.8 * height;
    const bottomY = topY - 1.52 * height;

    const sweepEnd = SWEEP_START + travel;
    const rollStart = ROLL_START;
    const rollEnd = ROLL_END;
    const frontAt = (u: number): number => -1.12 + 2.24 * ease.inOut(clamp01((u - SWEEP_START) / travel));
    const retractAt = (u: number): number => ease.inOut(clamp01((u - rollStart) / (rollEnd - rollStart)));
    const leaveAt = keys([0, 1], [LEAVE_START, 1], [LEAVE_END, 0], [1, 0]);

    // 1) The striped fabric canopy: the object the effect happens to.
    fx.shape(awningCanopy, {
      name: 'canopy', dur: fx.duration, pos: [0, centreY],
      size: [width, height],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: leaveAt,
      p: {
        stripes: Math.round(stripes), scallops: Math.round(scallops), folds,
        front: frontAt, retract: retractAt,
        breeze: calm ? breeze * 0.25 : breeze,
        phase,
      },
    });

    // 2) The roller bar it hangs from, sliding shut as the cloth rolls up.
    const railWidth = width * 1.05;
    fx.shape(awningRail, {
      name: 'rail', dur: fx.duration, pos: [0, topY + 0.01 * k],
      size: [railWidth, 0.14 * k],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      alpha: keys([0, 1], [LEAVE_START + 0.04, 1], [LEAVE_END, 0], [1, 0]),
      p: { retract: keys([0, 0], [LEAVE_START + 0.04, 0], [LEAVE_END, 1], [1, 1]) },
    });

    // 3) The draining front: a wavy crest of cool light that sweeps left to right over the cloth.
    fx.shape(awningDrain, {
      name: 'drain', at: SWEEP_START * fx.duration, dur: travel * fx.duration,
      pos: [0, centreY], size: [width, height],
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0.12,
      p: { front: (u) => -1.12 + 2.24 * ease.inOut(u), phase },
    });

    // 4) Colour motes: flecks of fabric dye shaken loose as the front drains each stripe.
    const emitSpan = Math.min(travel * fx.duration * 0.94, fx.duration - 0.14 - SWEEP_START * fx.duration - 0.9);
    fx.sprites({
      name: 'motes', at: SWEEP_START * fx.duration, emit: emitSpan,
      sprite: 'mote', count: Math.round(motes * fx.intensity),
      from: { shape: 'box', w: width * 1.68, h: 0.24 * k, at: [0, bottomY + 0.1 * k] },
      dir: -Math.PI / 2, spread: 0.6, speed: [0.2, 0.75], gravity: 2, drag: 0.5,
      life: [0.45, 0.85], size: [0.052 * k, 0.088 * k], sizeOver: (u) => 1 - 0.35 * u,
      rot: [0, Math.PI * 2], spin: [-1.5, 1.5],
      color: ['accent', 'secondary', 'primary'],
      alphaOver: keys([0, 1], [0.12, 1], [1, 0]), glow: 0.55,
    });

    fx.sound('sweep', { at: fx.duration * (SWEEP_START + travel * 0.45), volume: 0.34, pitch: 0.8 });
    fx.sound('shimmer', { at: fx.duration * Math.max(sweepEnd, rollStart), volume: 0.2, pitch: 0.85 });
  },
});
