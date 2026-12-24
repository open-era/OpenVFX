import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { brassLedgerRail, ledgerClickBar } from '../../shapes/ui-damage-number-float.ts';

type Params =
  | 'nudgeDistance'
  | 'stackGap'
  | 'numberSize'
  | 'railWidth'
  | 'rows'
  | 'clickFlash'
  | 'sparks'
  | 'tallyMotes';

const UP = Math.PI / 2;
/** Three seconds: 3 mechanical column clicks (1 per second), exact whole frames at 15 fps (45) and 12 fps (36). */
const PERIOD = 3;
/** Opening snap-in duration so flat themes hand off solidly into the standing ledger rail. */
const OPEN = 0.24;
/** Release duration after stop(): the ledger settles and slides clear cleanly. */
const RELEASE = 0.55;

/** Solid collapse curve over the release, shutting cleanly to zero by 0.62 of release. */
function closeOut(e: number): number {
  if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
  if (e >= 0.62) return 0;
  return 1.04 * (1 - ease.in((e - 0.12) / 0.5));
}

/**
 * Stepped vertical progress (0 -> 1 -> 2 -> 2.48) across one 3-second figure cycle:
 * row 0 entry, brisk click nudge to row 1 at u = 1/3, brisk click nudge to row 2 at u = 2/3,
 * then a smooth top settle slide-off past u = 0.78.
 */
function steppedColumn(u: number, calm: boolean): number {
  if (calm) return 2.35 * ease.linear(u);
  const s1 = u <= 1 / 3 ? 0 : Math.min(1, (u - 1 / 3) / 0.09);
  const s2 = u <= 2 / 3 ? 0 : Math.min(1, (u - 2 / 3) / 0.09);
  const slide = u <= 0.78 ? 0 : Math.min(1, (u - 0.78) / 0.18);
  return ease.outCubic(s1) + ease.outCubic(s2) + 0.46 * ease.in(slide);
}

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const railW = fx.p.railWidth;
  const rows = Math.round(fx.p.rows);
  const click = fx.p.clickFlash;
  const k = Math.sqrt(fx.intensity);
  const chunk = fx.look.chunk;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Live reactive inputs: games can modulate nudgeDistance and stackGap live via handle.set().
  const liveNudge = (): number => Math.max(0.3, Math.min(1.1, fx.input('nudgeDistance', fx.p.nudgeDistance)));
  const liveGap = (): number => Math.max(0.25, Math.min(1.0, fx.input('stackGap', fx.p.stackGap)));

  // Auto-fit long strings (such as '1234567' or wide CJK) so figures stay neatly framed inside the brass rails.
  const charFit = fx.label.length > 4 ? Math.max(0.56, 4.4 / fx.label.length) : 1;
  const baseTextSize = fx.p.numberSize * charFit;
  const leastText = pix ? 0.24 : 0.18;
  const shrinkParticle = { size: keys([0, 1], [0.36, 0]) };

  const baseY = (): number => -0.32 * liveGap();
  // Exact midpoint of rows 0, 1, 2 so tick marks (-0.72*sy, 0, +0.72*sy) align dead-centre with each figure row.
  const colCenterY = (): number => baseY() + liveNudge();
  const railHalfH = (): number => liveNudge() / (0.84 * 0.72) + liveGap() * 0.34;
  const railLineW = Math.max(0.058 * Math.sqrt(chunk), pix ? 0.09 : 0);
  const staticBaseY = -0.32 * fx.p.stackGap;

  // ---- 1. Ruled brass ledger column rails (`ledgerRail`) ----
  const openGrow = (u: number): number => 0.4 + 0.6 * ease.outCubic(u);
  fx.shape(brassLedgerRail, {
    name: 'ledgerRail', loop: false, dur: OPEN,
    pos: () => [0, colCenterY()],
    size: [(u) => railW * openGrow(u), (u) => railHalfH() * openGrow(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.55 : 0,
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.4 + 0.55 * ease.out(u) : 0),
    p: { rows, width: railLineW, detent: 0, spanX: 0.82, spanY: 0.84 },
  });
  fx.shape(brassLedgerRail, {
    name: 'ledgerRail', at: OPEN,
    pos: () => [0, colCenterY()],
    size: [() => railW, () => railHalfH()],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.6 : 0,
    alpha: flat ? 1 : 0.9,
    p: {
      rows,
      width: railLineW,
      // Travelling detent climbs smoothly up the ledger notches once per click beat (3 per 3 s period).
      detent: (u) => (calm ? 0.5 : (u * 3) % 1),
      spanX: 0.82,
      spanY: 0.84,
    },
    close: flat
      ? { size: (e) => (closeOut(e) < 0.28 ? 0 : closeOut(e)), p: { width: (e) => Math.max(0.65, closeOut(e)) } }
      : { size: closeOut, alpha: keys([0, 1], [0.62, 0]) },
  });

  // Subtle brass highlight light sharing `ledgerRail`.
  fx.light({
    name: 'ledgerRail', pos: [0, 0.45], color: 'primary', radius: railW * 2.4,
    intensity: (u) => 0.55 + 0.35 * Math.sin(((u * 3) % 1) * Math.PI),
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- 2. Brass entry click stamp bar & top settle flash (`nudgeBar`) ----
  // Sits cleanly beneath Row 0 like a mechanical brass platen nudging the stack up, without crossing the digits.
  const clickWBase = Math.max(0.072 * Math.sqrt(click) * (flat ? Math.sqrt(chunk) : 1), pix ? 0.1 : 0);
  fx.shape(ledgerClickBar, {
    name: 'nudgeBar', at: 0, dur: 1,
    pos: (u) => [0, baseY() - 0.36 * liveGap() - 0.14 * baseTextSize + (calm ? 0 : 0.08 * liveNudge() * ease.outCubic(Math.min(1, u / 0.4)))],
    size: [() => railW * 0.9, () => 0.32 + 0.09 * click],
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.88 : 0,
    alpha: flat ? 1 : (u) => Math.min(1, keys([0, 0], [0.06, 0.95], [0.42, 0.45], [0.74, 0], [1, 0])(u) * (0.7 + 0.3 * click)),
    p: {
      span: keys([0, 0.45], [0.08, 0.84], [0.7, 0.74], [1, 0.6]),
      width: flat
        ? (u) => clickWBase * keys([0, 0], [0.06, 1.15], [0.38, 0.65], [0.62, 0], [1, 0])(u)
        : (u) => clickWBase * keys([0, 0], [0.07, 1.15], [0.65, 0.3], [0.8, 0], [1, 0])(u),
      pulse: keys([0, 0], [0.08, 1], [0.55, 0.25], [1, 0]),
      bloom: flat ? 0 : 0.85,
    },
    close: flat
      ? { size: keys([0, 1], [0.48, 1], [0.52, 0]), p: { width: keys([0, 1], [0.48, 0]) } }
      : { alpha: keys([0, 1], [0.55, 0]) },
  });

  // Top tally settle bar: crisp confirmation gate just above Row 2 where the oldest figure slides off the top.
  fx.shape(ledgerClickBar, {
    name: 'nudgeBar', at: 0, dur: 1,
    pos: () => [0, baseY() + liveNudge() * 2.34 + 0.12 * baseTextSize],
    size: [() => railW * 0.74, 0.24],
    color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.72 : 0,
    alpha: flat ? 1 : (u) => Math.min(0.85, keys([0, 0], [0.55, 0], [0.72, 0.78], [0.92, 0], [1, 0])(u)),
    p: {
      span: 0.72,
      width: flat
        ? (u) => clickWBase * 0.75 * keys([0, 0], [0.56, 0], [0.68, 0.95], [0.88, 0], [1, 0])(u)
        : (u) => clickWBase * 0.75 * keys([0, 0], [0.56, 0], [0.7, 0.95], [0.92, 0], [1, 0])(u),
      pulse: keys([0, 0], [0.7, 0.85], [0.92, 0], [1, 0]),
      bloom: flat ? 0 : 0.7,
    },
    close: flat
      ? { size: keys([0, 1], [0.45, 1], [0.5, 0]), p: { width: keys([0, 1], [0.45, 0]) } }
      : { alpha: keys([0, 1], [0.52, 0]) },
  });

  // ---- 3. Stacked floating damage figures (`figures`) ----
  // Three staggered figures (at 0 s, 1 s, 2 s; each living 3 s) climb the column in unison on every click beat
  // and slide off the top as a settled tally. Alternating primary/accent/core showcases multi-colour recolours cleanly.
  const slotColors: readonly Role[] = ['primary', 'accent', 'core'];
  const figPop = keys([0, 0], [0.04, 1.12], [0.09, 1], [0.78, 0.96], [0.94, 0.84], [1, 0]);
  const figShrink = (u: number): number => Math.max(0, 1 - Math.max(0, u - 0.78) / 0.17);
  const figSize = (u: number): number => {
    const s = baseTextSize * figPop(u);
    if (!flat) return s;
    const shrunk = s * figShrink(u);
    if (u < 0.02 || u > 0.94) return 0;
    return shrunk < s && shrunk < Math.max(leastText, 0.45 * s) ? 0 : shrunk;
  };
  const figAlpha = flat
    ? keys([0, 0], [0.02, 1], [0.94, 1], [0.95, 0], [1, 0])
    : keys([0, 0], [0.04, 1], [0.76, 0.92], [0.95, 0], [1, 0]);

  for (let slot = 0; slot < 3; slot += 1) {
    const color = slotColors[slot]!;
    fx.text({
      name: 'figures', at: slot, dur: PERIOD,
      size: figSize, color, alpha: figAlpha,
      pos: (u) => [0, baseY() + steppedColumn(u, calm) * liveNudge()],
      close: flat
        ? { size: (e) => (closeOut(e) < 0.35 ? 0 : closeOut(e)) }
        : { size: keys([0, 1], [0.6, 0.7]), alpha: keys([0, 1], [0.58, 0]) },
    });
  }

  // ---- 4. Brass click sparks snapping off the entry platen (`clickSparks`) ----
  // Emitted cleanly beneath Row 0 and spraying outward-down so the bottom figure stays 100% unobstructed.
  const sparkY = staticBaseY - 0.42 * fx.p.stackGap - 0.14 * baseTextSize;
  const sparkCount = Math.round(fx.p.sparks * k);
  const sparkSizeOver = pix ? keys([0, 0.75], [0.15, 1], [0.72, 0.75], [1, 0]) : fall(0.38);
  const sparkAlpha = pix ? undefined : fade(0.05, 0.42);
  fx.sprites({
    name: 'clickSparks', at: 0, dur: 1, sprite: 'spark', count: sparkCount, emit: 0.05,
    life: [0.22, 0.42],
    from: { shape: 'line', from: [-railW * 0.76, sparkY], to: [railW * 0.76, sparkY] },
    dir: -UP, spread: calm ? 0.8 : 1.75,
    speed: calm ? [0.4, 0.8] : [0.75, 1.55], gravity: 2.2, drag: 2.5,
    size: pix ? [0.055, 0.088] : [0.055, 0.092], aspect: pix ? [1.2, 1.8] : [2.2, 3.6],
    rot: 'velocity', sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.92 : 0, close: shrinkParticle,
  });

  // ---- 5. Settled tally motes lifting off the top settle gate (`tallyMotes`) ----
  // Buoyant negative gravity lifts settled tally dust gently above Row 2.
  const moteY = staticBaseY + fx.p.nudgeDistance * 2.15;
  const moteRate = fx.p.tallyMotes * fx.intensity;
  const moteSizeOver = pix ? keys([0, 0.55], [0.15, 1], [0.76, 0.78], [1, 0]) : keys([0, 0.3], [0.15, 1], [0.78, 0.8], [1, 0.2]);
  const moteAlpha = pix ? undefined : fade(0.12, 0.35);
  fx.sprites({
    name: 'tallyMotes', sprite: 'mote', rate: moteRate, life: [0.5, 1],
    from: { shape: 'line', from: [-railW * 0.62, moteY], to: [railW * 0.62, moteY] },
    dir: UP, spread: calm ? 0.25 : 0.55,
    speed: calm ? [0.18, 0.42] : [0.28, 0.62], gravity: -1.35, drag: 0.9,
    size: [0.06, 0.105], sizeOver: moteSizeOver, alphaOver: moteAlpha,
    wobble: calm ? undefined : { amp: 0.07, freq: 1.8 },
    color: ['core', 'accent', 'secondary'], glow: soft ? 0.85 : 0, close: shrinkParticle,
  });

  // Closing brass settle click when the reactive column stops.
  fx.shape(ledgerClickBar, {
    name: 'nudgeBar', when: 'stop', dur: RELEASE * 0.65,
    pos: () => [0, baseY() + liveNudge() * 2.3],
    size: [(u) => railW * 0.88 * (flat && u >= 0.94 ? 0 : 1), 0.3],
    color: 'primary', color2: 'accent', color3: 'core', glow: soft ? 0.8 : 0,
    alpha: flat ? 1 : keys([0, 0.85], [0.5, 0.45], [1, 0]),
    p: {
      span: ramp(0.84, 0.25, ease.outCubic),
      width: flat ? ramp(clickWBase, 0, ease.out) : ramp(clickWBase, 0.012, ease.out),
      pulse: ramp(1, 0),
      bloom: flat ? 0 : 0.75,
    },
  });

  // ---- Audio and subtle tactile feel ----
  fx.sound('coin', { pitch: 0.92, volume: 0.55 });
  fx.sound('sparkle', { at: 1, pitch: 1.04, volume: 0.42 });
  fx.sound('sparkle', { at: 2, pitch: 1.12, volume: 0.42 });
  fx.sound('pop', { when: 'stop', pitch: 0.85, volume: 0.48 });

  if (!calm) {
    fx.feel({ shake: Math.min(0.14, 0.04 * click) });
  }
}

export default defineEffect({
  id: 'ui.damage-number-float',
  title: 'Damage Number Float',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'Floating combat figures click into a ruled brass ledger column, nudging older numbers up a row until the oldest slides off the top as a settled tally.',
  find: {
    en: ['damage number', 'floating combat text', 'damage stack', 'ledger column', 'hit counter', 'floating number', 'tally stack', 'combat numbers'],
    zh: ['伤害数字', '飘字', '跳字', '连击数字', '账簿列叠字'],
  },
  events: ['debuff.bleed', 'ui.target'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 2.0,
  center: [0, 0.55],
  // At max nudgeDistance (1.05), stackGap (0.95), railWidth (1.8) and numberSize (0.82), figures & rail reach ~2.9 units from center.
  extentMax: 3.1,
  elemental: true,
  needs: ['text'],
  source: 'damage-number-float/brass-ledger-column-nudge',
  params: {
    nudgeDistance: {
      default: 0.68, min: 0.38, max: 1.05,
      about: 'Vertical distance each older figure is nudged upward on every brass click, in units. Also read live via handle.set("nudgeDistance", n).',
    },
    stackGap: {
      default: 0.58, min: 0.3, max: 0.95,
      about: 'Baseline row spacing and vertical ledger margin padding separating stacked figures, in units. Also read live via handle.set("stackGap", n).',
    },
    numberSize: {
      default: 0.56, min: 0.34, max: 0.82,
      about: 'Cap height of each floating tally figure in the column, in units.',
    },
    railWidth: {
      default: 1.15, min: 0.65, max: 1.8,
      about: 'Half-width of the ruled brass ledger rails framing the column, in units.',
    },
    rows: {
      default: 3, min: 2, max: 5,
      about: 'Number of horizontal tally tick notches along the brass ledger rails; rounded to a whole number.',
    },
    clickFlash: {
      default: 1, min: 0.35, max: 2,
      about: 'Strength and weight of the brass click stamp bar flashing on each upward nudge.',
    },
    sparks: {
      default: 10, min: 0, max: 26,
      about: 'Fine brass click sparks snapping off the entry notch on each beat; 0 for none.',
    },
    tallyMotes: {
      default: 10, min: 0, max: 28,
      about: 'Settled tally motes drifting gently upward off the top of the column per second; 0 for none.',
    },
  },
  variants: {
    brass: {
      about: 'Antique brass ledger: warm gilded tallies climbing a four-notch column with crisp amber click sparks.',
      colors: ['#f2b84b', '#8c5319', '#fff0b3'],
      params: { rows: 4, clickFlash: 1.5, sparks: 16, tallyMotes: 14 },
    },
    critical: {
      about: 'Heavy critical tally: bold crimson-gold figures nudging briskly up a wide column with bright click flashes.',
      colors: ['#ff4757', '#7a1220', '#ffd166'],
      params: { numberSize: 0.76, nudgeDistance: 0.92, clickFlash: 1.8, sparks: 22 },
      speed: 1.35, shake: 1.6,
    },
    healing: {
      about: 'Restorative green tally: calm emerald healing figures rising with buoyant green motes and no metallic sparks.',
      colors: ['#4ce88a', '#166e46', '#c8ffdc'],
      params: { sparks: 0, tallyMotes: 22, clickFlash: 0.75 },
      speed: 0.8, pitch: 1.25,
    },
    compact: {
      about: 'Tight rapid-fire ledger: smaller figures stacking closely in a fast narrow column for multi-hit combos.',
      params: { nudgeDistance: 0.44, stackGap: 0.36, numberSize: 0.42, railWidth: 0.82, sparks: 6 },
      speed: 1.45, volume: 0.65,
    },
    floatingOnly: {
      about: 'Clean floating tally stack without the brass ledger rails or sparks, leaving only numbers, clicks and motes.',
      params: { numberSize: 0.66, sparks: 0, tallyMotes: 8 },
      parts: { ledgerRail: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
