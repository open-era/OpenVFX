// A candle wick hung from a dipping rod is plunged into a pan of melted tallow, lifted out and left wearing a
// glossy amber coat that climbs the cord, warms from a pale wet film to amber and gathers drops that fall back in.
import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { amberCoat, bareWick, dippingRod, waxPan, waxRipple, waxSurface } from '../../shapes/amber-dipped-wick.ts';

type Param = 'wicks' | 'wickLength' | 'dipDepth' | 'coat' | 'drips' | 'dropSize' | 'vatWidth' | 'gloss';

const DURATION = 2.4;
const ROD_Y = 1.18;
const ATTACH = 0.02;
const LOOP_H = 0.2;
const BEAD_MARGIN = 0.16;
const WICK_HALF_W = 0.26;
const SURFACE_Y = -0.46;
const WAX_HALF_H = 0.207;
const VAT_CY = -0.66;
const VAT_HALF_H = 0.6;
const SPACING = 0.68;
const ENTER_A = 0.05;
const ENTER_B = 0.18;
const LIFT_A = 0.44;
const LIFT_B = 0.59;
const DRIP_START = 0.57;
const DRIP_SPAN = 0.16;
const FADE_A = 0.86;
const FADE_B = 0.985;

/** Inverse of ease.inOut on 0..1: the fraction of a smooth ramp that has passed at progress t. */
const invInOut = (t: number): number => (t < 0.5 ? Math.sqrt(t / 2) : 1 - Math.sqrt((1 - t) / 2));

function dipped(fx: Fx<Param>, calm: boolean): void {
  const { wicks, wickLength, dipDepth, coat, drips, dropSize, vatWidth, gloss } = fx.p as Record<Param, number>;
  const s = Math.sqrt(fx.intensity);
  const nW = Math.max(1, Math.round(wicks));
  const span = SPACING * (nW - 1);
  const vatHalfW = Math.max(0.94 * vatWidth, span / 2 + 0.52) * s;
  const rodHalfLen = (span / 2 + 0.5) * s;
  const amber: Role = fx.recoloured() ? 'primary' : 'gold';
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0.2;

  const show = (u: number) => ease.smooth(clamp01(u / 0.05)) * (1 - ease.smooth(clamp01((u - FADE_A) / (FADE_B - FADE_A))));
  const dipAt = (u: number) =>
    ease.inOut(clamp01((u - ENTER_A) / (ENTER_B - ENTER_A))) *
    (1 - ease.inOut(clamp01((u - LIFT_A) / (LIFT_B - LIFT_A))));

  const rodY0 = ROD_Y * s;
  const attachOff = ATTACH * s;
  const loopH = LOOP_H * s;
  const margin = BEAD_MARGIN * s;
  const surfaceY = SURFACE_Y * s;
  const L = wickLength * s;
  const total = loopH + L + margin;
  const halfH = total / 2;
  const halfW = WICK_HALF_W * s;
  const waxHalfW = 0.832 * vatHalfW;
  const loopFrac = loopH / total;
  const tipUv = -1 + (2 * margin) / total;
  const unit = (2 * s) / total;

  const restTip = rodY0 - attachOff - loopH - L;
  const drop = restTip - (surfaceY - dipDepth * s);
  const tHit = clamp01((restTip - surfaceY) / Math.max(drop, 0.001));
  const enterU = ENTER_A + (ENTER_B - ENTER_A) * invInOut(tHit);
  const exitU = LIFT_A + (LIFT_B - LIFT_A) * invInOut(1 - tHit);
  const rodY = (u: number) => rodY0 - drop * dipAt(u);
  const attachY = (u: number) => rodY(u) - attachOff;

  const coatAt = (u: number) => ease.smooth(clamp01((u - (exitU - 0.015)) / 0.24)) * coat;
  const warmAt = (u: number) => ease.smooth(clamp01((u - (exitU + 0.05)) / 0.25));
  const thickAt = (u: number) => 0.28 + 0.72 * ease.smooth(clamp01((u - (exitU + 0.02)) / 0.21));
  const beadAt = (u: number) => ease.smooth(clamp01((u - (exitU + 0.02)) / 0.16)) * (0.5 + 0.5 * ease.smooth(clamp01((u - 0.42) / 0.22)));
  const sweepAt = (u: number) => clamp01((u - (exitU + 0.12)) / 0.22);
  const gleamAt = (u: number) => (calm ? 0.6 : 1) * gloss * Math.sin(Math.PI * sweepAt(u));

  const xs: number[] = [];
  for (let i = 0; i < nW; i++) xs.push((i - (nW - 1) / 2) * SPACING * s + fx.rand.range(-0.02, 0.02) * s);

  // -- The wax surface, back half: drawn first so the wick hangs in front of it and sinks behind the front half.
  fx.shape(waxSurface, {
    name: 'wax', pos: [0, surfaceY],
    size: [u => waxHalfW * show(u), u => WAX_HALF_H * s * show(u)],
    color: amber, color2: 'secondary', color3: 'accent', glow: soft ? 0.4 : 0,
    p: { half: 0 },
  });

  // -- The dipping rod both wicks hang from, lowering and lifting with them.
  fx.shape(dippingRod, {
    name: 'rod', pos: u => [0, rodY(u)],
    size: [u => rodHalfLen * show(u), u => 0.085 * s * show(u)],
    color: 'secondary', color2: 'core', color3: 'accent', glow: 0.12,
  });

  // -- Each wick: bare cord, then the glossy amber coat climbing it and its glints.
  for (const x of xs) {
    fx.shape(bareWick, {
      name: 'wick', pos: u => [x, attachY(u) - halfH],
      size: [u => halfW * show(u), u => halfH * show(u)],
      color: 'secondary', color2: 'core', color3: 'accent', glow: 0.1,
      p: { loop: loopFrac, tip: tipUv, unit },
    });
    fx.shape(amberCoat, {
      name: 'coat', pos: u => [x, attachY(u) - halfH],
      size: [u => halfW * show(u), u => halfH * show(u)],
      color: amber, color2: 'secondary', color3: 'core', glow: soft ? 0.32 : 0,
      p: { loop: loopFrac, tip: tipUv, unit, coat: coatAt, thick: thickAt, warm: warmAt, gloss, bead: beadAt, rise: sweepAt, amount: calm ? 0 : gleamAt },
    });
  }

  // -- The front half of the wax surface hides whatever of the wick has gone under the surface line.
  fx.shape(waxSurface, {
    name: 'wax', pos: [0, surfaceY],
    size: [u => waxHalfW * show(u), u => WAX_HALF_H * s * show(u)],
    color: amber, color2: 'secondary', color3: 'accent', glow: soft ? 0.4 : 0,
    p: { half: 1 },
  });

  // -- The dipping pan, its opening cut out so the wax and the dipped wick show through.
  fx.shape(waxPan, {
    name: 'vat', pos: [0, VAT_CY * s],
    size: [u => 1.12 * vatHalfW * show(u), u => VAT_HALF_H * s * show(u)],
    color: 'secondary', color2: 'core', color3: 'accent', glow: 0.1,
  });

  // -- Rings on the melted wax around every wick: entry, echo, exit and each drip's landing, in one layer.
  const fallT = Math.sqrt((2 * Math.max(0.02, restTip - surfaceY)) / 7);
  const nD = Math.max(1, Math.round(drips * fx.intensity));
  const enterS = enterU * DURATION;
  const ringLife = 0.42;
  const ringDrips = calm ? Math.min(1, nD) : Math.min(3, nD);
  const ringSpacing = 0.13;
  const exitRel = exitU * DURATION - enterS;
  const dripRel = Math.min(DRIP_START * DURATION + fallT, DURATION - 0.62) - enterS;
  const ringEnd = Math.max(
    (calm ? 0 : 0.16) + ringLife,
    exitRel + ringLife,
    dripRel + ringSpacing * Math.max(0, ringDrips - 1) + ringLife * 0.68,
  );
  const ringDur = Math.min(ringEnd + 0.04, DURATION - enterS - 0.02);
  const cx = (i: number) => (xs[i] ?? 0) / Math.max(waxHalfW, 0.001);
  fx.shape(waxRipple, {
    name: 'wax', at: enterS, dur: ringDur,
    pos: [0, surfaceY],
    size: [u => waxHalfW * show((enterS + u * ringDur) / DURATION), u => WAX_HALF_H * s * show((enterS + u * ringDur) / DURATION)],
    color: 'accent', color2: 'core', glow: soft ? 0.45 : 0,
    p: {
      c1: cx(0), c2: cx(1), c3: cx(2), count: nW,
      echo: calm ? 0 : 0.16, exit: exitRel, drip: dripRel, spacing: ringSpacing, drips: ringDrips,
      life: ringLife, radius: 0.10, reach: 1.0, width: 0.07,
    },
  });
  // -- Amber drops gathering at the tip of each coated wick and falling back into the pan.
  for (const x of xs) {
    fx.sprites({
      name: 'drips', sprite: 'mote', count: nD, at: DRIP_START * DURATION, emit: DRIP_SPAN * DURATION,
      life: [0.48, 0.56],
      from: { shape: 'point', at: [x, restTip] },
      dir: -Math.PI / 2, spread: 0.18, speed: [0, 0.35],
      gravity: 7, drag: 0.12,
      size: [dropSize * 0.8 * s, dropSize * 1.1 * s],
      aspect: [1.15, 1.45], rot: 'velocity',
      sizeOver: keys([0, 0], [0.14, 1], [0.76, 1], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0], [0.09, 1], [0.86, 1], [1, 0]),
      alpha: flat ? 1 : 0.95,
      color: ['core', amber, amber],
      glow: soft ? 0.95 : 0.25,
      each: p => { if (p.y <= surfaceY + 0.02 * s) p.size = 0; },
    });
  }

  fx.sound('splash', { at: enterU * DURATION, volume: 0.3, pitch: 0.82 });
  fx.sound('whoosh', { at: LIFT_A * DURATION, volume: 0.2, pitch: 0.95 });
  fx.sound('shimmer', { at: (exitU + 0.15) * DURATION, volume: 0.18, pitch: 1.12 });
  fx.sound('drip', { at: Math.min(DURATION - 0.15, DRIP_START * DURATION + fallT + 0.05), volume: 0.3, pitch: 0.9 });
}

export default defineEffect({
  id: 'fire.amber-dipped-wick',
  title: 'Amber-dipped candle wick',
  category: 'fire',
  use: 'Place at a dipping pan when a bare candle wick is plunged into melted wax and lifted out wearing a glossy amber coat.',
  find: {
    en: ['dipped candle wick turns amber', 'candle wick dipped in wax', 'dipping a wick in melted wax', 'amber wax coating a wick', 'tallow dipped wick', 'wick turns amber'],
    zh: ['蜡烛芯浸蜡变成琥珀色', '烛芯蘸蜡', '浸蜡烛芯', '琥珀色蜡衣'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.25,
  center: [0, 0.03],
  kind: 'drops',
  objects: ['rod', 'wick', 'vat'],
  elemental: true,
  params: {
    wicks: { default: 1, min: 1, max: 3, about: 'Number of wicks hung from the dipping rod.' },
    wickLength: { default: 0.82, min: 0.65, max: 1.05, about: 'Length of each wick from its loop to the tip.' },
    dipDepth: { default: 0.42, min: 0.25, max: 0.5, about: 'How far each wick sinks below the melted wax surface.' },
    coat: { default: 0.86, min: 0.4, max: 1, about: 'Share of the wick the amber coating climbs up.' },
    drips: { default: 3, min: 1, max: 6, about: 'Drops that gather and fall from each coated wick.' },
    dropSize: { default: 0.095, min: 0.068, max: 0.14, about: 'Half-width of a falling amber drop.' },
    vatWidth: { default: 1, min: 0.8, max: 1.28, about: 'Width of the dipping pan of melted wax.' },
    gloss: { default: 0.7, min: 0.2, max: 1, about: 'Strength of the wet sheen and glints on the amber coat.' },
  },
  variants: {
    quickDip: {
      about: 'A quick, shallow dip leaves a thin coat partway up a short wick with a spray of small drops.',
      params: { wickLength: 0.7, dipDepth: 0.27, coat: 0.45, drips: 5, dropSize: 0.07, vatWidth: 0.82, gloss: 0.95 },
      speed: 1.35,
    },
    deepBath: {
      about: 'A slow, deep plunge coats a long wick all the way up and lets a few fat drops fall.',
      params: { wickLength: 1.02, dipDepth: 0.5, coat: 1, drips: 2, dropSize: 0.14, vatWidth: 1.16, gloss: 0.45 },
      speed: 0.82,
    },
    drippingRod: {
      about: 'Three wicks hang from one long rod over a wide pan, each dripping its own drops.',
      params: { wicks: 3, vatWidth: 1.2, drips: 4, dropSize: 0.085, wickLength: 0.84, dipDepth: 0.4, coat: 0.9, gloss: 0.72 },
    },
    crimsonWax: {
      about: 'A short glossy rose-red dip with a bright sheen across the coat and pan.',
      colors: ['#e0342c', '#7a1620', '#ffb36b', '#fff1d6'],
      params: { wickLength: 0.78, dipDepth: 0.5, coat: 0.92, drips: 2, dropSize: 0.11, gloss: 0.95 },
      speed: 1.1,
    },
  },
  build: fx => dipped(fx, false),
  reduced: fx => dipped(fx, true),
});
