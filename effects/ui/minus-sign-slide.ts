import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { minusBar, minusPlate } from '../../shapes/minus-sign-slide.ts';

type Param = 'size' | 'numeral' | 'gap' | 'slide' | 'thick' | 'width' | 'spring' | 'spark';

const duration = 0.74;

const unit = (v: number) => Math.max(0, Math.min(1, v));

/** Estimated advance width of a label in cap heights, for laying the minus seat beside the digits. */
function advance(text: string): number {
  let n = 0;
  for (const ch of text) {
    if (/[^\x00-\x7f]/.test(ch)) n += 1.45;
    else if (/[.,:;'`!|]/.test(ch)) n += 0.5;
    else if (ch === ' ') n += 0.4;
    else n += 0.95;
  }
  return n;
}

function make(fx: Fx<Param>, calm: boolean): void {
  const { size, numeral, gap, slide, thick, width, spring, spark } = fx.p as Record<Param, number>;
  const D = fx.duration;
  const S = size * (0.78 + 0.22 * Math.sqrt(fx.intensity));
  const soft = fx.look.edge > 0.2;

  // Seeded variation so two plays never draw the same picture.
  const tilt = fx.rand.range(-0.028, 0.028);
  const bob = fx.rand.range(-0.014, 0.014) * S;

  // The digits stay put: strip any sign the label carries, since the sliding minus is this effect's own sign.
  const raw = (fx.label || '+25').trim();
  const digits = raw.replace(/^[-+\u2212\u2013]\s*/, '') || '0';
  const chars = advance(digits);
  const cap = Math.min(numeral, 2.75 / Math.max(1.1, chars));
  const capS = cap * S;
  const digitW = chars * capS;

  const barW = width * S;
  const barT = thick * S;
  const gapU = gap * S;
  const seatX = -(gapU + digitW) / 2;
  const digitX = (barW + gapU) / 2;
  const startX = seatX - slide * S * (calm ? 0.14 : 1);
  const overshoot = spring * gapU * (calm ? 0.15 : 1);

  const startT = 0.03;
  const travelT = calm ? 0.2 : 0.23;
  const settleT = calm ? 0.1 : 0.18;
  const seatT = startT + travelT;

  const travelP = (u: number) => unit((u * D - startT) / travelT);
  const settleP = (u: number) => unit((u * D - seatT) / settleT);
  /** A pulse that rises and falls once after the minus reaches its seat. */
  const pulse = (u: number) => {
    const b = settleP(u);
    return b > 0 && b < 1 ? Math.sin(Math.PI * b) * Math.pow(1 - b, 0.45) : 0;
  };
  const minusX = (u: number) => {
    const q = travelP(u);
    return startX + (seatX - startX) * ease.outCubic(q) + overshoot * pulse(u);
  };
  const minusRot = (u: number) => tilt * (1 + 0.7 * (1 - ease.outCubic(travelP(u))));
  const close = (u: number) => 1 - ease.outCubic(unit((u - 0.66) / 0.21));
  const barPulse = (u: number) => 1 + (calm ? 0.025 : 0.06) * pulse(u);

  // ---- Readout plate that holds the digits and gives the minus its socket.
  const plateH = capS * 0.52 + 0.24 * S;
  const plateW = (barW + gapU + digitW) / 2 + 0.24 * S;
  const plateY = plateH / 0.88;
  const plateX = plateW + 0.12 * plateY;
  const plateOpen = (u: number) => (0.86 + 0.14 * ease.outCubic(unit((u * D) / 0.1))) * close(u);
  fx.shape(minusPlate, {
    name: 'plate',
    pos: [0, bob],
    size: [(u) => plateX * plateOpen(u), (u) => plateY * plateOpen(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.32 : 0.1,
    p: { gloss: (u) => 0.4 + 0.5 * pulse(u) },
  });

  // ---- The digits' underline rule, drawn left to right as the minus approaches.
  const ruleY = bob - capS * 0.68;
  const ruleT = Math.max(0.055 * S, capS * 0.08);
  const digitLeft = digitX - digitW / 2;
  const digitRight = digitX + digitW / 2;
  fx.ribbon({
    name: 'digits',
    width: (u) => ruleT * close(u),
    path: (s) => [digitLeft + (digitRight - digitLeft) * s, ruleY],
    head: (u) => ease.outCubic(unit((u * D - 0.05) / 0.21)),
    tail: () => 0,
    taper: (s) => 0.78 + 0.22 * s,
    color: ['primary', 'core', 'primary'],
    alpha: close,
    glow: soft ? 0.5 : 0.14,
  });

  // ---- Existing digits, anchored in place; they only pulse a little when the minus locks in.
  fx.text({
    name: 'digits',
    text: digits,
    pos: [digitX, bob],
    size: (u) => capS * (1 + (calm ? 0.02 : 0.035) * pulse(u)) * close(u),
    color: 'core',
    alpha: 1,
  });

  // ---- Soft glow behind the minus bar, only in soft themes.
  const capY = (barT / 2) / 0.72;
  const capX = barW / 2 + 0.28 * capY;
  if (soft) {
    fx.shape(glow, {
      name: 'minus',
      pos: (u) => [minusX(u), bob],
      size: [u => barW * 0.95 * barPulse(u) * close(u), u => (barT * 0.5 + 0.26 * S) * barPulse(u) * close(u)],
      color: 'accent',
      color2: 'primary',
      alpha: (u) => unit(0.3 + 0.55 * pulse(u)) * close(u),
      glow: 0.9,
      p: { radius: 1, power: 1.7 },
    });
  }

  // ---- Motion streak trailing behind the sliding minus.
  if (!calm) {
    const trail = 0.42;
    const band = (h: number) => (h <= 0.001 ? 0 : unit((h - trail) / (1 - trail)));
    fx.ribbon({
      name: 'streak',
      path: (s) => [startX + (seatX - startX) * s, bob],
      head: (u) => ease.outCubic(travelP(u)),
      tail: (u) => band(ease.outCubic(travelP(u))),
      width: (u) => barT * 0.8 * close(u),
      taper: (s) => 0.12 + 0.88 * s,
      color: ['primary', 'accent', 'core'],
      alpha: close,
      glow: soft ? 0.7 : 0.25,
    });
  }

  // ---- The minus bar itself, sliding in from the left to its seat beside the digits.
  fx.shape(minusBar, {
    name: 'minus',
    pos: (u) => [minusX(u), bob],
    rot: minusRot,
    size: [(u) => capX * barPulse(u) * close(u), (u) => capY * barPulse(u) * close(u)],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.55 : 0.16,
    p: { gloss: (u) => 0.5 + 0.5 * pulse(u), bevel: 0.42 },
  });

  // ---- Click ring when the minus locks into its seat.
  const ringR = (0.34 + 0.3 * spark) * S * (calm ? 0.8 : 1);
  const ringW = 0.11 + 0.1 * Math.min(1.6, spark);
  fx.shape(ring, {
    name: 'spark',
    at: seatT,
    dur: 0.28,
    pos: [seatX, bob],
    size: ringR,
    color: 'accent',
    color2: 'core',
    alpha: (u) => (soft ? Math.max(0, 0.85 * Math.pow(1 - u, 1.5)) : 1),
    glow: soft ? 0.85 : 0.15,
    p: {
      radius: (u) => 0.22 + 0.68 * ease.outCubic(u),
      width: (u) => ringW * Math.pow(1 - u, 1.2) - 0.01 * u,
      bloom: 0.9,
    },
  });

  // ---- Small sparks flicking off the seat at the click.
  const count = Math.max(2, Math.round((calm ? 4 : 12) * spark * fx.intensity));
  fx.sprites({
    name: 'spark',
    sprite: 'spark',
    at: seatT,
    count,
    life: [0.15, 0.3],
    from: { shape: 'point', at: [seatX, bob] },
    speed: [0.55 * S, 2.1 * S * (0.65 + 0.35 * spark)],
    gravity: 2.6,
    drag: 2.6,
    size: [0.065 * S, (0.08 + 0.02 * spark) * S],
    aspect: [1.5, 2.6],
    rot: 'velocity',
    sizeOver: (u) => 1 - 0.55 * u,
    alphaOver: (u) => 1 - u * u,
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.95 : 0.3,
  });

  fx.sound('whoosh', { at: startT, volume: calm ? 0.22 : 0.34, pitch: 1.25 });
  fx.sound('click', { at: seatT, volume: calm ? 0.4 : 0.56, pitch: 1.08 });
}

export default defineEffect({
  id: 'ui.minus-sign-slide',
  title: 'Minus sign slides beside digits',
  category: 'ui',
  use: 'Place on a numeric HUD readout when an amount turns negative, passing the digits as text: the digits stay put while an independent minus sign slides in beside them.',
  find: {
    en: ['minus sign slides beside digits', 'negative number indicator', 'minus appears before amount', 'amount turns negative', 'minus sign slides in', 'negative total sign'],
    zh: ['负号滑到数字旁', '负数符号滑入', '金额变负提示', '减号独立滑入', '负数前缀动画'],
  },
  events: ['score.gain', 'ui.error'],
  timing: 'once',
  duration,
  extent: 3.1,
  extentMax: 7,
  kind: 'hud',
  objects: ['digits'],
  needs: ['text'],
  params: {
    size: { default: 1, min: 0.72, max: 1.3, about: 'Overall scale of the readout.' },
    numeral: { default: 0.95, min: 0.6, max: 1.15, about: 'Cap height of the digits before long numbers are fitted.' },
    gap: { default: 0.18, min: 0.12, max: 0.4, about: 'Clear space between the minus sign and the first digit.' },
    slide: { default: 1.5, min: 0.5, max: 2.6, about: 'Distance the minus sign travels before it reaches its seat.' },
    thick: { default: 0.23, min: 0.09, max: 0.28, about: 'Thickness of the minus bar.' },
    width: { default: 0.78, min: 0.42, max: 0.95, about: 'Length of the minus bar.' },
    spring: { default: 0.55, min: 0.05, max: 0.8, about: 'How far the minus overshoots its seat before snapping back, as a share of the gap.' },
    spark: { default: 1, min: 0.2, max: 1.8, about: 'Size and number of sparks and the click ring when the minus lands.' },
  },
  variants: {
    debit: { about: 'A broad red minus snaps in with a strong clip for a cost or penalty.', colors: ['#ff3b30', '#7a1018', '#ffb199', '#fff4ef'], params: { thick: 0.25, width: 0.88, spring: 0.68, spark: 1.5 }, speed: 0.9 },
    compact: { about: 'A small tight readout with a short slide and no streak for tiny counters.', params: { size: 0.76, gap: 0.12, slide: 0.8, spring: 0.22, spark: 0.55, thick: 0.15 }, parts: { streak: { off: true } }, speed: 1.15 },
    snappy: { about: 'A long, fast slide that rebounds hard with a big spark burst.', params: { slide: 2.35, spring: 0.8, spark: 1.7, width: 0.8 }, speed: 1.35 },
  },
  build: (fx) => make(fx as Fx<Param>, false),
  reduced: (fx) => make(fx as Fx<Param>, true),
});
