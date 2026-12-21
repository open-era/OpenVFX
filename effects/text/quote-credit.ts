import { clamp01, defineEffect, ease, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { quotePair } from '../../shapes/quote-credit.ts';

type Params = 'textSize' | 'ruleLength' | 'ruleWeight' | 'dashSize' | 'nameDelay' | 'slideDur' | 'hold' | 'lines' | 'rise' | 'markSize';

const DURATION = 2.12;
const RULE_DRAW = 0.28;
const EXIT_DUR = 0.3;
const THIN_DUR = 0.14;
const EXTRA_NAMES = ['DIRECTOR', 'WRITER', 'MUSIC', 'SOUND', 'EDITOR'];
// Rendered letter width and height as shares of the text `size` value: the preview font is about twice the letter's cap.
const W_FIT = 0.56;
const W_DRAW = 0.48;
const GLYPH_HALF = 0.46;

/** Rough width of a string in cap heights, allowing extra room for wide scripts. */
function textUnits(label: string): number {
  let units = 0;
  for (const ch of label) units += /[^\x00-\x7f]/.test(ch) ? 1.45 : /[MW@]/.test(ch) ? 1.25 : /[iIl!.,' :]/.test(ch) ? 0.52 : 0.96;
  return Math.max(1, units);
}

/** Shared builder for normal and reduced-motion plays. */
function draw(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const cardHalf = 1.7 * p.ruleLength * k;
  const rw = p.ruleWeight * k;
  const cap0 = p.textSize * k;
  const dLen = p.dashSize * k;
  const gap = 0.22 * k;
  const n = Math.max(1, Math.round(p.lines));
  const roll = n > 1 || p.rise > 0.001;
  const rawText = fx.label.trim() || 'SOURCE';
  // A slab just tall enough to hide the whole credit line while it waits behind the rule.
  const barH = cap0 * 0.98;
  const gh0 = cap0 * GLYPH_HALF;

  // Timing in seconds: the rule sweeps in, holds, releases the credit, then everything leaves together.
  const revealStart = Math.max(RULE_DRAW - 0.02, p.nameDelay);
  const settleEnd = revealStart + p.slideDur;
  const exitStart = Math.min(settleEnd + p.hold, D - EXIT_DUR - 0.05);
  const exitEnd = exitStart + EXIT_DUR;

  const exitQ = (t: number): number => clamp01((t - exitStart) / EXIT_DUR);
  const exitE = (t: number): number => ease.inCubic(exitQ(t));
  const drawP = (t: number): number => (calm ? 1 : ease.outCubic(clamp01(t / RULE_DRAW)));
  const revealP = (t: number): number => (calm ? 1 : ease.inOut(clamp01((t - revealStart) / p.slideDur)));

  // Stamp layout: one settled credit line beside a short dash at the bottom edge of the card.
  const stampUnits = textUnits(rawText);
  const avail = 2 * cardHalf - dLen - gap - 0.26 * k;
  const stampCap = Math.min(cap0, avail / (stampUnits * W_FIT));
  const stampHalfW = stampUnits * stampCap * W_DRAW * 0.5;
  const total = dLen + gap + 2 * stampHalfW;
  const x0 = -total / 2;
  const xF = x0 + dLen + gap + stampHalfW;
  const xS = -cardHalf + stampHalfW + 0.06 * k;

  // Card geometry: the stamp sits on the centre row, the roll window sits above a bottom rule.
  const ruleY = roll ? -1.35 * k : 0;
  const rollBar = Math.max(rw * 2.5, 0.24 * k);
  const topY = 1.2 * k;
  const centerY = 0.1 * k;
  const fullL = -cardHalf;
  const fullR = cardHalf;
  const dashL = roll ? -dLen * 0.5 : x0;
  const dashR = roll ? dLen * 0.5 : x0 + dLen;

  const ruleSpan = (t: number): readonly [number, number] => {
    if (calm) return [dashL, dashR];
    if (roll) {
      const dr = lerp(fullL, fullR, drawP(t));
      return [fullL, dr];
    }
    if (t < revealStart) {
      const dr = lerp(fullL, fullR, drawP(t));
      return [fullL, dr];
    }
    const rp = revealP(t);
    return [lerp(fullL, dashL, rp), lerp(fullR, dashR, rp)];
  };

  // The tall slab hides the credit until it emerges; afterwards it thins to the settled rule or dash.
  const ruleThick = (t: number): number => {
    if (calm) return rw;
    if (roll) {
      const q = exitQ(t);
      const thin = ease.inOut(clamp01(q / 0.45));
      return lerp(rollBar, rw, thin);
    }
    const thin = ease.inOut(clamp01((t - settleEnd) / THIN_DUR));
    return lerp(barH, rw, thin);
  };

  // ---- 1. The credit text: the stamp line rides out from behind the rule, or several lines roll upward.
  if (!roll) {
    const amount = (t: number): number => {
      const gate = t >= (calm ? 0 : RULE_DRAW - 0.02) ? 1 : 0;
      const entry = calm ? ease.smooth(clamp01(t / 0.16)) : 1;
      const out = 1 - ease.smooth(exitQ(t));
      return gate * entry * out;
    };
    const creditX = (t: number): number => lerp(xS, xF, revealP(t));
    fx.text({
      name: 'credit', text: rawText, at: 0, dur: D, color: 'core',
      pos: (u) => [creditX(u * D), 0],
      size: (u) => {
        const a = amount(u * D);
        if (flat) return stampCap * Math.sqrt(a);
        return stampCap * (a > 0 ? 0.86 + 0.14 * a : 0);
      },
      alpha: (u) => {
        const a = amount(u * D);
        return flat ? (a > 0.04 ? 1 : 0) : a;
      },
    });
  } else {
    const pitch = cap0 * 0.8;
    const availRoll = 2 * cardHalf - 0.3 * k;
    for (let i = 0; i < n; i++) {
      const lineText = i === 0 ? rawText : (EXTRA_NAMES[i - 1] ?? `LINE ${i + 1}`);
      const cap = Math.min(cap0, availRoll / (textUnits(lineText) * W_FIT));
      const gh = cap * GLYPH_HALF;
      const base = ((n - 1) / 2 - i) * pitch;
      const lane = (fx.rand.next() - 0.5) * 0.14 * k;
      const travel = calm ? 0 : p.rise * k;
      const yAt = (t: number): number => centerY + base + travel * (t / D - 0.5);
      const env = (t: number): number => {
        const y = yAt(t);
        const yEmerg = ruleY + rollBar * 0.5 + gh + 0.02 * k;
        const bottom = ease.smooth(clamp01((y - yEmerg) / (0.3 * k)));
        const top = ease.smooth(clamp01((topY + gh - y) / (gh + 0.25 * k)));
        const tIn = calm ? 1 : ease.smooth(clamp01(t / 0.16));
        const tOut = 1 - ease.smooth(clamp01((t - exitStart) / Math.max(0.05, exitEnd - exitStart)));
        return bottom * top * tIn * tOut;
      };
      fx.text({
        name: 'credit', text: lineText, at: 0, dur: D, color: 'core',
        pos: (u) => [lane, yAt(u * D)],
        size: (u) => {
          const a = env(u * D);
          if (flat) return cap * Math.sqrt(a);
          return cap * (a > 0 ? 0.86 + 0.14 * a : 0);
        },
        alpha: (u) => {
          const a = env(u * D);
          return flat ? (a > 0.04 ? 1 : 0) : a;
        },
      });
    }
  }

  // ---- 2. The rule, drawn over the credit so the slab hides it until it slides out from behind the end.
  fx.ribbon({
    name: 'rule', dur: D, segments: 12, taper: () => 1,
    color: ['accent', 'secondary', 'primary', 'accent'],
    glow: soft ? 0.55 : 0,
    // The band closes up toward its middle as the exit runs, so nothing is drawn once it ends.
    head: (u) => 1 - exitE(u * D) * 0.5,
    tail: (u) => exitE(u * D) * 0.5,
    path: (s, u) => {
      const t = u * D;
      const [l, r] = ruleSpan(t);
      return [lerp(l, r, s), ruleY];
    },
    width: (u) => {
      const t = u * D;
      const [l, r] = ruleSpan(t);
      return ruleThick(t) * clamp01((r - l) / (0.08 * k));
    },
  });

  // ---- 3. A pair of quotation marks that opens above the rule and pops away with it.
  const markQuad = p.markSize * k;
  const tilt = (fx.rand.next() - 0.5) * 0.24;
  const yShift = (fx.rand.next() - 0.5) * 0.12 * k;
  const xMark = Math.max(0.1 * k, cardHalf - 0.86 * markQuad - (0.03 + 0.08 * fx.rand.next()) * k);
  const markExpand = (t: number): number => {
    const pin = calm ? 1 : ease.outCubic(clamp01((t - RULE_DRAW * 0.6) / 0.22));
    const pout = 1 - ease.inCubic(exitQ(t));
    return pin * pout;
  };
  const markY = (roll ? ruleY - markQuad * 0.62 - 0.12 * k : barH * 0.5 + markQuad * 0.62 + 0.08 * k) + yShift;
  for (const side of [-1, 1] as const) {
    fx.shape(quotePair, {
      name: 'marks', dur: D,
      color: side < 0 ? 'accent' : 'secondary',
      pos: (u) => [side * xMark, markY],
      size: (u) => markQuad * markExpand(u * D),
      rot: () => (side < 0 ? Math.PI : 0) + tilt * side,
      glow: soft ? 0.35 : 0,
    });
  }

  fx.sound('sweep', { at: 0, volume: 0.4, pitch: 1.12 });
  fx.sound('pop', { at: revealStart, volume: 0.3, pitch: 1.25 });
}

export default defineEffect({
  id: 'text.quote-credit',
  title: 'Quote credit',
  category: 'text',
  use: 'Play at the bottom of a card or screen when a quotation needs its attribution: a bold rule sweeps across, the credit slides out from behind its end, and the rule settles to a short dash beside the name.',
  find: {
    en: ['quote credit slides from underline', 'attribution slides from behind a rule', 'quote source stamp', 'underlined credit line', 'scrolling credits', 'rolling credit names', 'credit line reveal'],
    zh: ['引文署名从下划线滑出', '署名从横线后滑出', '出处标注滑出', '滚动片尾名单', '滚动字幕名单', '引文署名'],
  },
  events: ['ui.ready', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.7,
  kind: 'glyph',
  objects: [],
  needs: ['text'],
  params: {
    textSize: { default: 1, min: 0.65, max: 1.55, about: 'Size of the credit letters in units, fitted down for wide labels.' },
    ruleLength: { default: 0.86, min: 0.5, max: 1, about: 'Length of the rule as a share of the card width.' },
    ruleWeight: { default: 0.11, min: 0.05, max: 0.2, about: 'Thickness of the settled rule and dash in units.' },
    dashSize: { default: 0.55, min: 0.25, max: 1.1, about: 'Length of the short dash the rule shrinks to, in units.' },
    nameDelay: { default: 0.42, min: 0.3, max: 0.65, about: 'Seconds the rule holds before the credit slides out.' },
    slideDur: { default: 0.4, min: 0.24, max: 0.58, about: 'Seconds the credit takes to slide out from behind the rule.' },
    hold: { default: 0.85, min: 0.25, max: 1, about: 'Seconds the settled credit holds before the exit.' },
    lines: { default: 1, min: 1, max: 5, about: 'Credit lines: 1 for the single stamp, up to 5 for a rolling credit stack.' },
    rise: { default: 0, min: 0, max: 4.2, about: 'Upward travel of the credit lines in units; 0 keeps the stamp still.' },
    markSize: { default: 0.5, min: 0.18, max: 0.82, about: 'Size of the quotation marks above the credit.' },
  },
  variants: {
    creditsRoll: {
      about: 'Roll five credit names upward behind a bottom rule in warm gold, for an end-of-round credits roll.',
      colors: ['#ffd66b', '#b8742f', '#fff3c4'],
      params: { lines: 5, rise: 4.2, textSize: 0.82, ruleLength: 0.86, hold: 0.95, nameDelay: 0.34 },
      parts: { marks: { off: true } },
    },
    plainStamp: {
      about: 'A restrained slate credit stamp with a thinner, shorter rule and no quotation marks.',
      colors: ['#8fa3c8', '#3c4a66', '#dfe9ff'],
      params: { markSize: 0.2, ruleLength: 0.62, ruleWeight: 0.07, dashSize: 1.05, textSize: 0.9, hold: 0.6 },
      parts: { marks: { off: true } },
    },
    dramatic: {
      about: 'A bold crimson credit with oversized gold quotation marks, a wide rule and a long hold.',
      colors: ['#ff4057', '#7c1434', '#ffcf5c'],
      params: { textSize: 1.3, markSize: 0.78, ruleWeight: 0.17, ruleLength: 0.98, dashSize: 0.75, hold: 1 },
    },
    quick: {
      about: 'A brisk compact credit for short UI banners, with a tight rule and a brief hold.',
      speed: 1.4,
      params: { nameDelay: 0.3, slideDur: 0.26, hold: 0.3, ruleLength: 0.64, textSize: 0.86, markSize: 0.36 },
    },
    shortStack: {
      about: 'Roll three short mint credit lines upward with a slow, steady pace.',
      colors: ['#6cf5c2', '#1e7a6d', '#d6fff1'],
      speed: 0.85,
      params: { lines: 3, rise: 2.6, textSize: 0.94, ruleLength: 0.8, nameDelay: 0.32 },
      parts: { marks: { off: true } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
