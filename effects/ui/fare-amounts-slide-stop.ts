import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { farePanel, fareRail, fareSlot } from '../../shapes/ui-fare-amounts-slide-stop.ts';

type Params =
  | 'steps'
  | 'fareStep'
  | 'rowGap'
  | 'panelWidth'
  | 'fareSize'
  | 'slideTime'
  | 'bounce'
  | 'lockFlash'
  | 'sparks';

const DURATION = 2.3;
const OPEN = 0.16;
const SLIDE_START = 0.08;
const CLOSE_START = DURATION - 0.5;
const CLOSE_END = DURATION - 0.1;

/** Approximate text width in cap-height-sized `fx.text` size units, used to fit long labels inside the panel. */
function textUnits(s: string): number {
  let w = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e80) w += 0.62;
    else if (ch === ' ' || ch === '.') w += 0.20;
    else if (ch === ',' || ch === ':') w += 0.22;
    else w += 0.38;
  }
  return Math.max(w, 0.5);
}

/** Shared builder for the full and reduced-motion versions so both read as the same sliding fare readout. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const hw = fx.p.panelWidth * k;
  const gap = fx.p.rowGap * k;
  const hy = gap * 2.18 + 0.28 * k;
  const rows = Math.max(1, Math.round(fx.p.steps));
  const slideDur = fx.p.slideTime;
  const stopAt = SLIDE_START + slideDur;
  const bounceAmt = calm ? 0 : fx.p.bounce;
  const lockFlash = fx.p.lockFlash;
  const overFrac = 0.04 * bounceAmt;

  // Per-play seed choices: the column starts at its own sub-row phase, the card sits at a slight tilt and the lock
  // flash lands with its own slight strength.
  const startShift = fx.rand.range(-0.5, 0.5) * gap;
  const tilt = fx.rand.range(-0.018, 0.018) * k;
  const hitGain = fx.rand.range(0.85, 1.15);
  const travel = rows * gap + startShift;

  const progressAt = (t: number): number => {
    if (t <= SLIDE_START) return 0;
    if (t >= stopAt) return 1;
    const x = clamp01((t - SLIDE_START) / slideDur);
    if (calm) return ease.smooth(x);
    const split = 0.8;
    if (x < split) return (1 + overFrac) * ease.outCubic(x / split);
    const b = (x - split) / (1 - split);
    return 1 + overFrac * (1 - ease.smooth(b));
  };
  const openAt = (t: number): number => {
    if (t >= OPEN) return 1;
    const x = clamp01(t / OPEN);
    return 0.58 + 0.42 * (calm ? ease.outCubic(x) : ease.outBack(x));
  };
  const closeAt = (t: number): number => {
    if (t <= CLOSE_START) return 1;
    if (t >= CLOSE_END) return 0;
    return 1 - ease.in((t - CLOSE_START) / (CLOSE_END - CLOSE_START));
  };
  const kickAt = (t: number): number => {
    if (calm || bounceAmt <= 0) return 0;
    const dt = t - (stopAt - 0.04);
    if (dt < 0 || dt > 0.36) return 0;
    return Math.sin((dt / 0.36) * Math.PI) * 0.045 * bounceAmt;
  };
  const lockAt = (t: number): number => {
    const slideBase = 0.32 + 0.14 * progressAt(t);
    if (t < stopAt) return slideBase;
    const dt = t - stopAt;
    const rise = clamp01(dt / 0.05);
    const hold = clamp01(0.42 + 0.3 * lockFlash);
    const hit = Math.exp(-dt / 0.14) * clamp01(dt / 0.02);
    const flash = hit * (0.1 + 0.2 * bounceAmt) * Math.min(1.2, lockFlash) * hitGain;
    return clamp01(slideBase + (hold - slideBase) * rise + flash);
  };
  const lampAt = (t: number): number => {
    const base = 0.26 + 0.1 * progressAt(t);
    if (t < stopAt) return base;
    const dt = t - stopAt;
    const hold = clamp01(0.5 + 0.28 * lockFlash);
    return clamp01(base + (hold - base) * clamp01(dt / 0.07));
  };
  const sweepAt = (t: number): number => ease.outCubic(clamp01((t - (stopAt - 0.02)) / 0.42));

  // ---- Layout: the fare text sits left of the tick rail; the stop slot frames the landing row.
  const textX = -0.2 * k;
  const availW = 2 * (hw - 0.46 * k);
  const bandInner = gap * 1.15;
  const bandOuter = gap * 1.95;
  const rowScaleAt = (y: number): number => {
    const a = Math.abs(y);
    if (a >= bandOuter) return 0;
    if (a <= bandInner) return 1;
    return ease.smooth((bandOuter - a) / (bandOuter - bandInner));
  };
  const rowYAt = (row: number, t: number): number => -row * gap - travel + progressAt(t) * travel;

  // ---- Fare labels: the landing row is the play's label (default '$12.50'); neighbours step by fareStep.
  const rawLabel = fx.label.trim();
  const finalLabel = rawLabel || '$12.50';
  const amount = /-?\d+(?:\.\d+)?/.exec(finalLabel);
  const baseValue = amount ? parseFloat(amount[0]) : 12.5;
  const decimals = amount && amount[0].includes('.') ? (amount[0].split('.')[1] ?? '').length : 0;
  const fareStep = fx.p.fareStep;
  // A whole-number label steps in the decimals of fareStep so neighbouring rows never round to the same amount.
  const stepDecimals = (() => {
    const s = String(fareStep);
    const i = s.indexOf('.');
    return i < 0 ? 0 : s.length - i - 1;
  })();
  const trimZeros = (s: string): string => (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);
  // Long whole-number labels (big tallies) step in whole numbers so every row keeps the label's digit count.
  const longWhole = decimals === 0 && Math.abs(baseValue) >= 1000;
  const rowStep = longWhole ? Math.max(1, Math.round(fareStep)) : fareStep;
  const labelFor = (row: number): string => {
    if (row === 0) return finalLabel;
    if (!amount) {
      const v = Math.max(0, 12.5 + row * fareStep);
      return `$${v.toFixed(2)}`;
    }
    const v = Math.max(0, baseValue + row * rowStep);
    const num = decimals > 0
      ? v.toFixed(decimals)
      : longWhole ? String(Math.round(v)) : trimZeros(v.toFixed(stepDecimals));
    return finalLabel.slice(0, amount.index) + num + finalLabel.slice(amount.index + amount[0].length);
  };
  const rowList: number[] = [];
  for (let r = -(rows + 2); r <= 1; r += 1) rowList.push(r);
  const unitsMax = Math.max(0.8, ...rowList.map((r) => textUnits(labelFor(r))));
  const fittedSize = Math.min(fx.p.fareSize * k, availW / (unitsMax * 1.04));

  // ---- 1. Fare panel card: opens with a small pop, kicks with the stop and collapses cleanly into the close.
  const panelQuad = Math.max(hw, hy) + 0.2 * k;
  fx.shape(farePanel, {
    name: 'panel',
    pos: [0, 0],
    rot: tilt,
    size: (u) => {
      const t = u * DURATION;
      return panelQuad * openAt(t) * closeAt(t) * (1 + kickAt(t) * 0.8);
    },
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.35,
    p: {
      hx: hw / panelQuad,
      hy: hy / panelQuad,
      corner: (0.13 * k) / panelQuad,
      rim: (0.05 * k) / panelQuad,
      lamp: (u) => lampAt(u * DURATION),
    },
  });

  // ---- 2. Lit landing slot behind the stopping row, glow rising as the column locks.
  const slotHh = gap * 0.54;
  const slotHw = hw - 0.35 * k;
  const slotCx = -0.2 * k;
  const slotQuad = slotHw + 0.14 * k;
  fx.shape(fareSlot, {
    name: 'slot',
    pos: (u) => {
      const t = u * DURATION;
      const sc = openAt(t) * closeAt(t);
      return [slotCx * sc, 0];
    },
    rot: tilt,
    size: (u) => {
      const t = u * DURATION;
      return slotQuad * openAt(t) * closeAt(t) * (1 + kickAt(t));
    },
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: flat ? 0 : 0.4,
    p: {
      hx: slotHw / slotQuad,
      hy: slotHh / slotQuad,
      corner: (0.075 * k) / slotQuad,
      lock: (u) => lockAt(u * DURATION),
      sweep: (u) => sweepAt(u * DURATION),
    },
  });

  // ---- 3. Stop pulse: an elliptical ring snaps out from the slot as the fare locks.
  const ringHw = slotHw * 0.92 + 0.34 * k + 0.14 * lockFlash * k;
  const ringHh = slotHh + 0.14 * k + 0.06 * lockFlash * k;
  fx.shape(ring, {
    name: 'slot',
    at: Math.max(0, stopAt - 0.01),
    dur: 0.44,
    pos: [slotCx, 0],
    size: [ringHw, ringHh],
    color: 'accent',
    color2: 'core',
    glow: flat ? 0 : 0.8,
    alpha: keys([0, 0], [0.08, 1], [0.45, 0.65], [1, 0]),
    p: {
      radius: ramp(0.28, 0.93, ease.outCubic),
      width: ramp(0.11, 0.015, ease.out),
      bloom: 0.8,
    },
  });

  // ---- 4. Right-hand fare scale: ticks slide up in step with the rows and stop with them.
  const railHalfH = bandOuter + 0.12 * k;
  const railQuad = railHalfH + 0.06 * k;
  const railCx = hw - 0.34 * k;
  fx.shape(fareRail, {
    name: 'rail',
    pos: (u) => {
      const t = u * DURATION;
      const sc = openAt(t) * closeAt(t);
      return [railCx * sc, 0];
    },
    rot: tilt,
    size: (u) => {
      const t = u * DURATION;
      return railQuad * openAt(t) * closeAt(t) * (1 + kickAt(t) * 0.4);
    },
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: flat ? 0 : 0.3,
    p: {
      hx: (0.2 * k) / railQuad,
      hy: railHalfH / railQuad,
      ticks: (2 * railHalfH) / gap,
      scroll: (u) => (1 - progressAt(u * DURATION)) * (rows + startShift / gap),
      lock: (u) => lockAt(u * DURATION),
    },
  });

  // ---- 5. Whole fare amount rows sliding upward through the panel, shrinking out at the band edges.
  for (const row of rowList) {
    const label = labelFor(row);
    const isFinal = row === 0;
    fx.text({
      name: 'fares',
      text: label,
      pos: (u) => {
        const t = u * DURATION;
        const sc = openAt(t) * closeAt(t);
        const y = rowYAt(row, t);
        return [textX * sc, y * sc];
      },
      size: (u) => {
        const t = u * DURATION;
        const y = rowYAt(row, t);
        return fittedSize * rowScaleAt(y) * openAt(t) * closeAt(t);
      },
      color: isFinal ? 'core' : 'primary',
      alpha: flat
        ? 1
        : (u) => {
          const t = u * DURATION;
          const y = rowYAt(row, t);
          return clamp01(rowScaleAt(y) * openAt(t) * closeAt(t));
        },
    });
  }

  // ---- 6. Sparks popping off the stopping row, falling with real gravity and drag.
  const sparkHw = slotHw * 0.82;
  const sparkCount = Math.max(1, Math.round(fx.p.sparks * fx.intensity));
  fx.sprites({
    name: 'sparks',
    at: Math.max(0, stopAt - 0.01),
    sprite: 'spark',
    count: sparkCount,
    emit: 0.07,
    life: [0.26, 0.5],
    from: { shape: 'line', from: [slotCx - sparkHw, 0], to: [slotCx + sparkHw, 0] },
    dir: Math.PI / 2,
    spread: 2.5,
    speed: calm ? [0.7, 1.5] : [1.1, 2.5],
    gravity: 3.4,
    drag: 2.6,
    size: [0.042 * k, 0.08 * k],
    aspect: [1.7, 2.9],
    rot: 'velocity',
    sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.25], [0.2, 1], [1, 0.05]),
    alphaOver: pix ? undefined : fade(0.06, 0.34),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.85,
  });

  // ---- 7. Sounds: rising sweep while sliding, then the click and coin chime on the stop.
  fx.sound('sweep', { at: SLIDE_START, volume: 0.3, pitch: 1.05 });
  fx.sound('tick', { at: stopAt, volume: 0.42, pitch: 1.15 });
  fx.sound('coin', { at: stopAt + 0.02, volume: 0.6, pitch: 1.08 });
}

export default defineEffect({
  id: 'ui.fare-amounts-slide-stop',
  title: 'Fare amounts slide up and stop',
  category: 'ui',
  use: 'Play at the cab meter HUD or register slot when the whole fare total scrolls upward through earlier amounts and locks onto the final fare passed as the label.',
  find: {
    en: ['fares slide upward then stop', 'fare amounts scroll up', 'taxi total rolling stop', 'price counter slide up', 'meter total lands', 'fare tally rises and stops'],
    zh: ['车费上滑停住', '票价向上滚动停止', '金额上滚停下', '车费金额滚停', '计费滚动到停'],
  },
  events: ['pickup.coin', 'score.gain', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.85,
  kind: 'hud',
  objects: [],
  needs: ['text'],
  params: {
    steps: { default: 5, min: 1, max: 6, about: 'Whole fare rows scrolled up through the window before the final amount stops in place; rounded to a whole number.' },
    fareStep: { default: 0.5, min: 0.1, max: 1.25, about: 'Amount added between consecutive fare rows in the fare label\u2019s own number format.' },
    rowGap: { default: 0.42, min: 0.32, max: 0.52, about: 'Vertical spacing between fare rows, scaling the panel height with them.' },
    panelWidth: { default: 1.15, min: 0.9, max: 1.4, about: 'Half-width of the fare display panel in units.' },
    fareSize: { default: 0.62, min: 0.44, max: 0.74, about: 'Cap height of the fare text before long labels are shrunk to fit the panel.' },
    slideTime: { default: 0.92, min: 0.55, max: 1.2, about: 'Seconds the fare rows take to slide upward before stopping.' },
    bounce: { default: 1, min: 0, max: 2, about: 'Overshoot and settle kick as the column stops; 0 for a dead-flat stop.' },
    lockFlash: { default: 1, min: 0.3, max: 2, about: 'Brightness and reach of the slot glow, pulse ring and rail caret when the fare stops.' },
    sparks: { default: 12, min: 3, max: 26, about: 'Sparks popping off the stopping row.' },
  },
  variants: {
    express: {
      about: 'A fast express total that snaps up two whole unit steps and locks with a bright amber flash and lively sparks.',
      colors: ['#ffd24a', '#3a2b1c', '#fff2a8', '#fffbe8'],
      params: { steps: 2, fareStep: 1, rowGap: 0.4, panelWidth: 1.05, fareSize: 0.58, slideTime: 0.55, bounce: 1.6, lockFlash: 1.5, sparks: 20 },
    },
    nightShift: {
      about: 'A slow late-night fare with wide rows, gentle settle and cool teal lighting.',
      colors: ['#7be8ff', '#123c4a', '#b7fff0', '#f2fffb'],
      params: { steps: 5, fareStep: 0.25, rowGap: 0.5, panelWidth: 1.22, fareSize: 0.62, slideTime: 1.2, bounce: 0.4, lockFlash: 0.8, sparks: 8 },
    },
    compact: {
      about: 'A short compact readout with tight rows, small text, no tick rail and only a few quiet sparks for a small HUD slot.',
      colors: ['#c39bff', '#2e2350', '#ffb7f0', '#fdf3ff'],
      scale: 0.92,
      params: { steps: 3, fareStep: 0.5, rowGap: 0.34, panelWidth: 0.95, fareSize: 0.5, slideTime: 0.75, bounce: 0.7, lockFlash: 0.7, sparks: 5 },
      parts: { rail: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
