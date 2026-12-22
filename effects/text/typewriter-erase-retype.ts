import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { eraseStreak, eraserBlock, retypeSlip, slantCursor } from '../../shapes/retype-slip.ts';

type Controls = 'textSize' | 'typeTime' | 'eraseTime' | 'retypeTime' | 'hold' | 'crumbs' | 'flecks' | 'eraseHeight' | 'hop';

const DURATION = 4.0;
const OPEN = 0.14;
const GAP = 0.08;
const CLOSE = 0.32;
const POP = 0.085;
const DEFAULT_TEXT = 'MESSAGE';
const PUNCT = '.,!?;:\u2014\u2013-';

/** Horizontal cell advance for a glyph in cap-height units. */
function advanceOf(ch: string, tight: boolean): number {
  const s = tight ? 0.88 : 1;
  if (ch === ' ') return 0.42 * s;
  if (ch.charCodeAt(0) > 255) return 1.0 * s;
  if ('ilI!.,:;\'|1'.includes(ch)) return 0.5 * s;
  if ('WM@%#'.includes(ch)) return 0.86 * s;
  return 0.68 * s;
}

interface Slot {
  text: string;
  x0: number;
  x1: number;
  cx: number;
  t1: number;
  t2: number;
  tH: number;
  vDur: number;
}

function make(fx: Fx<Controls>, calm: boolean): void {
  const P = fx.p as Record<Controls, number>;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const chunk = Math.min(fx.look.chunk, 1.55);

  // Fit all four phases into the fixed duration, squeezing together when the timing parameters are at their largest.
  const requested = OPEN + P.typeTime + GAP + P.eraseTime + GAP + P.retypeTime + P.hold + CLOSE;
  const ts = Math.min(1, (DURATION - 0.002) / requested);
  const tOpen = OPEN * ts;
  const tTypeStart = tOpen;
  const typeDur = P.typeTime * ts;
  const tTypeEnd = tTypeStart + typeDur;
  const tEraseStart = tTypeEnd + GAP * ts;
  const eraseDur = P.eraseTime * ts;
  const tEraseEnd = tEraseStart + eraseDur;
  const tRetypeStart = tEraseEnd + GAP * ts;
  const retypeDur = P.retypeTime * ts;
  const tRetypeEnd = tRetypeStart + retypeDur;
  const tHoldEnd = tRetypeEnd + P.hold * ts;
  const closeDur = CLOSE * ts;
  const tEnd = tHoldEnd + closeDur;

  // ---- Layout: a single line fitted to the frame, written on a correction slip with a left margin stripe.
  const raw = fx.label.trim().length > 0 ? fx.label.trim() : DEFAULT_TEXT;
  const chars = Array.from(raw);
  const nonSpace = chars.filter((c) => c !== ' ').length;
  const perGlyph = nonSpace <= 8;
  const tight = !perGlyph;
  const advs = chars.map((c) => advanceOf(c, tight));
  const rawUnits = advs.reduce((a, b) => a + b, 0);
  const fit = Math.min(1, 5.2 / Math.max(rawUnits, 1.2));
  const fontSize = P.textSize * fit;
  const textW = rawUnits * fontSize;
  const marginW = 0.40 * fontSize;
  const padL = 0.17 * fontSize;
  const padR = 0.42 * fontSize;
  const slipHalfW = (marginW + padL + textW + padR) / 2;
  const slipHalfH = 0.80 * fontSize;
  const marginFrac = marginW / Math.max(2 * slipHalfW, 0.01);
  const xTextStart = -slipHalfW + marginW + padL;
  const xTextEnd = xTextStart + textW;

  const cumX: number[] = [0];
  for (const a of advs) cumX.push((cumX[cumX.length - 1] ?? 0) + a * fontSize);
  const xAt = (i: number): number => xTextStart + (cumX[i] ?? 0);
  const fr = (x: number): number => clamp01((x - xTextStart) / Math.max(textW, 0.001));

  const rawSlots: { text: string; x0: number; x1: number }[] = [];
  if (nonSpace > 0) {
    if (perGlyph) {
      for (let i = 0; i < chars.length; i += 1) {
        if (chars[i] !== ' ') rawSlots.push({ text: chars[i] ?? '', x0: xAt(i), x1: xAt(i + 1) });
      }
    } else {
      const nsIdx: number[] = [];
      for (let i = 0; i < chars.length; i += 1) if (chars[i] !== ' ') nsIdx.push(i);
      const groups = Math.min(8, nsIdx.length);
      for (let g = 0; g < groups; g += 1) {
        const a = Math.floor((g * nsIdx.length) / groups);
        const b = Math.max(a, Math.floor(((g + 1) * nsIdx.length) / groups) - 1);
        const i0 = nsIdx[a] ?? 0;
        const i1 = nsIdx[b] ?? i0;
        rawSlots.push({ text: chars.slice(i0, i1 + 1).join(''), x0: xAt(i0), x1: xAt(i1 + 1) });
      }
    }
  }

  // ---- Eraser sweep path (right to left) and the moment its leading edge passes each glyph.
  const ew = 0.40 * fontSize;
  const eh = 0.34 * fontSize * P.eraseHeight;
  const xE0 = xTextEnd + ew + 0.22 * fontSize;
  const xE1 = xTextStart - 0.35 * ew - 0.05 * fontSize;
  const eraserXAt = (t: number): number => {
    const u = ease.inOut(clamp01((t - tEraseStart) / Math.max(eraseDur, 1e-4)));
    return xE0 + (xE1 - xE0) * u;
  };
  const crossTime = (xTarget: number): number => {
    let lo = tEraseStart;
    let hi = tEraseEnd;
    for (let i = 0; i < 26; i += 1) {
      const mid = (lo + hi) * 0.5;
      if (eraserXAt(mid) - ew <= xTarget) hi = mid;
      else lo = mid;
    }
    return hi;
  };

  const slots: Slot[] = rawSlots.map((rs) => {
    const f0 = fr(rs.x0);
    const t1 = tTypeStart + f0 * typeDur;
    const t2 = tRetypeStart + f0 * retypeDur;
    const hit = crossTime(rs.x1 + 0.35 * ew);
    const hitEnd = crossTime(rs.x0 + 0.35 * ew);
    const latestEnd = tRetypeStart - 0.025 * ts;
    let tH = hit;
    let vDur = Math.max(0.10 * ts, hitEnd - hit + 0.06 * ts);
    if (tH + vDur > latestEnd) {
      vDur = Math.max(0.05 * ts, latestEnd - tH);
      if (tH + vDur > latestEnd) tH = Math.max(tEraseStart, latestEnd - vDur);
    }
    return { text: rs.text, x0: rs.x0, x1: rs.x1, cx: (rs.x0 + rs.x1) * 0.5, t1, t2, tH, vDur };
  });

  const closeU = (t: number): number => clamp01((t - tHoldEnd) / Math.max(closeDur, 1e-4));
  const closeP = (t: number): number => ease.in(clamp01(closeU(t) / 0.86));
  const seed = fx.rand.range(0.05, 0.95);

  // ---- 1. Paper slip behind the message (`slip`, object)
  const slipQuadW = slipHalfW / 0.88;
  const slipQuadH = slipHalfH / 0.82;
  fx.shape(retypeSlip, {
    name: 'slip',
    at: 0,
    dur: tEnd,
    size: [slipQuadW, slipQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.32,
    p: {
      ratio: slipQuadW / Math.max(slipQuadH, 0.001),
      reveal: (u) => ease.outCubic(clamp01((u * tEnd) / Math.max(tOpen * 0.95, 1e-4))),
      closeT: (u) => {
        const t = u * tEnd;
        return t <= tHoldEnd ? 0 : closeP(t);
      },
      border: 0.055 * Math.min(fx.look.chunk, 1.45),
      margin: marginFrac,
      solid,
      seed,
    },
  });

  // ---- 2. The typed message: every glyph or chunk types in, is rubbed away as the eraser passes, then retypes.
  const least = Math.max(0.04, 0.40 * fontSize);
  const popAt = (q: number, first: boolean): number => {
    if (calm) return 0.45 + 0.55 * ease.outCubic(clamp01(q));
    return first ? 0.5 + 0.5 * ease.outBack(clamp01(q)) : 0.45 + 0.55 * ease.outBack(clamp01(q));
  };
  for (const s of slots) {
    const t1 = s.t1;
    const dur = Math.max(0.05, tEnd - t1);
    const dy = fx.rand.range(-0.022, 0.022) * fontSize;
    const tilt = fx.rand.range(-0.032, 0.032);
    const hopVar = calm ? 0 : 0.16 * fontSize * P.hop * fx.rand.range(0.85, 1.15);

    const scaleAt = (t: number): number => {
      if (t < t1) return 0;
      let sc = 1;
      if (t < t1 + POP * ts) sc = popAt((t - t1) / (POP * ts), true);
      if (t >= s.tH) {
        if (t < s.tH + s.vDur) {
          const q = clamp01((t - s.tH) / Math.max(s.vDur, 1e-4));
          const swell = calm ? 1 : 1 + 0.14 * Math.sin(Math.PI * Math.min(1, q / 0.4));
          sc = (1 - ease.in(q)) * swell;
        } else {
          sc = 0;
        }
      }
      if (t >= s.t2) {
        if (t < s.t2 + POP * ts) sc = popAt((t - s.t2) / (POP * ts), false);
        else sc = 1;
      }
      if (t >= tHoldEnd) sc *= 1 - closeP(t);
      if (sc < 0) sc = 0;
      if (flat && sc * fontSize < least) return 0;
      return sc;
    };
    const alphaAt = (t: number): number => {
      if (flat) return 1;
      if (t < t1) return 0;
      if (t < t1 + POP * ts * 0.6) return clamp01((t - t1) / (POP * ts * 0.6));
      if (t < s.tH) return 1;
      if (t < s.tH + s.vDur) return clamp01(1 - (t - s.tH) / Math.max(s.vDur * 0.85, 1e-4));
      if (t < s.t2) return 0;
      if (t < s.t2 + POP * ts * 0.6) return clamp01((t - s.t2) / (POP * ts * 0.6));
      if (t < tHoldEnd) return 1;
      return clamp01(1 - closeP(t));
    };
    const posAt = (t: number): [number, number] => {
      let hy = 0;
      const q1 = (t - t1) / Math.max(POP * ts, 1e-4);
      const q2 = (t - s.t2) / Math.max(POP * ts, 1e-4);
      if (q1 >= 0 && q1 < 1) hy = -hopVar * (1 - ease.outCubic(clamp01(q1)));
      if (q2 >= 0 && q2 < 1) hy = -hopVar * (1 - ease.outCubic(clamp01(q2)));
      return [s.cx, dy + hy];
    };

    fx.text({
      name: 'message',
      text: s.text,
      at: t1,
      dur,
      size: (u) => fontSize * scaleAt(t1 + u * dur),
      pos: (u) => posAt(t1 + u * dur),
      color: 'core',
      rot: tilt,
      alpha: flat ? 1 : (u) => alphaAt(t1 + u * dur),
    });
  }

  // ---- 3. Carriage cursor: rides ahead of the letters on both passes, blinks in the final hold, hides while erasing.
  const cursorXAt = (t: number): number => {
    const gapX = 0.12 * fontSize;
    let x = xTextStart - 0.05 * fontSize;
    if (t >= tRetypeStart) {
      for (const s of slots) if (t >= s.t2) x = s.x1;
    } else if (t < tEraseStart) {
      for (const s of slots) if (t >= s.t1) x = s.x1;
    }
    return x + gapX;
  };
  const blinkLit = (t: number): number => {
    if (calm || t < tRetypeEnd) return 1;
    const ph = ((t - tRetypeEnd) / 0.27) % 1;
    if (ph < 0.56) return 1;
    return flat ? 0 : 0.18;
  };
  const cursorShrinkAt = (t: number): number => {
    if (t < tOpen * 0.55) return 0;
    if (t >= tEraseStart && t < tRetypeStart) return 0;
    if (t >= tHoldEnd) return clamp01(1 - closeP(t));
    if (t >= tRetypeStart && t < tRetypeStart + 0.03 * ts) return clamp01((t - tRetypeStart) / (0.03 * ts));
    return 1;
  };
  fx.shape(slantCursor, {
    name: 'cursor',
    at: 0,
    dur: tEnd,
    pos: (u) => [cursorXAt(u * tEnd), 0.01 * fontSize],
    size: [0.54 * fontSize, 0.90 * fontSize],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.75,
    p: {
      lit: (u) => {
        const t = u * tEnd;
        if (t < tOpen * 0.55 || (t >= tEraseStart && t < tRetypeStart)) return 0;
        return blinkLit(t);
      },
      shrink: (u) => cursorShrinkAt(u * tEnd),
      solid,
    },
  });

  // ---- 4. Speckled smear left behind the eraser as it wipes the line (`eraser`).
  const streakHalfW = textW * 0.5 + 0.20 * fontSize;
  const streakQuadW = streakHalfW / 0.88;
  const streakQuadH = 0.56 * fontSize;
  fx.shape(eraseStreak, {
    name: 'eraser',
    at: tEraseStart,
    dur: Math.max(eraseDur, 0.05),
    pos: [(xTextStart + xTextEnd) * 0.5, -0.015 * fontSize],
    size: [streakQuadW, streakQuadH],
    color: 'core',
    color2: 'accent',
    glow: flat ? 0 : 0.25,
    p: {
      ratio: streakQuadW / Math.max(streakQuadH, 0.001),
      erased: (u) => {
        const t = tEraseStart + u * eraseDur;
        const leftEdge = eraserXAt(t) - ew;
        return clamp01((xTextEnd + 0.12 * fontSize - leftEdge) / Math.max(textW, 0.01));
      },
      thick: clamp01(0.82 * P.eraseHeight),
      clear: (u) => ease.in(clamp01((u - 0.80) / 0.20)),
      solid,
      seed,
    },
  });

  // ---- 5. Rubber eraser block sweeping right to left across the message (`eraser`).
  const erQuadW = ew / 0.82;
  const erQuadH = eh / 0.70;
  const erAt = Math.max(0, tEraseStart - 0.03 * ts);
  const erEnd = tEraseEnd + 0.06 * ts;
  const erDur = Math.max(0.05, erEnd - erAt);
  const erTilt = -0.22 + fx.rand.range(-0.09, 0.09);
  const erWobble = calm ? 0 : 0.045;
  const erScaleAt = (t: number): number => {
    if (t <= erAt || t >= erEnd) return 0;
    const sIn = clamp01((t - erAt) / (0.06 * ts));
    const sOut = clamp01((erEnd - t) / (0.07 * ts));
    const sc = (calm ? sIn : ease.outBack(sIn)) * ease.in(sOut);
    if (flat && sc < 0.22) return 0;
    return Math.max(0, sc);
  };
  fx.shape(eraserBlock, {
    name: 'eraser',
    at: erAt,
    dur: erDur,
    pos: (u) => [eraserXAt(erAt + u * erDur), -0.02 * fontSize],
    size: [
      (u) => erQuadW * erScaleAt(erAt + u * erDur),
      (u) => erQuadH * erScaleAt(erAt + u * erDur),
    ],
    rot: (u) => {
      const t = erAt + u * erDur;
      const w = Math.sin(clamp01((t - tEraseStart) / Math.max(eraseDur, 1e-4)) * Math.PI * 5);
      return erTilt + erWobble * w;
    },
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.45,
    p: { solid },
  });

  // ---- 6. Eraser crumbs tumbling off the sweep with real gravity (`crumbs`).
  const crumbCount = Math.max(0, Math.round(P.crumbs * fx.intensity * 0.75));
  if (crumbCount > 0) {
    fx.sprites({
      name: 'crumbs',
      at: tEraseStart,
      emit: Math.max(0.05, eraseDur * 0.95),
      sprite: 'shard',
      count: crumbCount,
      life: [0.32, 0.56],
      from: { shape: 'line', from: [xTextEnd, 0], to: [xTextStart, 0] },
      dir: Math.PI * 0.5,
      spread: calm ? 1.8 : 2.7,
      speed: calm ? [0.22, 0.7] : [0.5, 1.75],
      gravity: 5.0,
      drag: 1.6,
      size: [0.030 * chunk, 0.060 * chunk],
      aspect: [1.15, 2.0],
      rot: [0, Math.PI * 2],
      spin: calm ? [-2, 2] : [-9, 9],
      sizeOver: flat ? keys([0, 1], [0.6, 0.85], [1, 0]) : keys([0, 0.2], [0.7, 1], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 1], [0.55, 1], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.7,
    });
  }

  // ---- 7. Ink flecks flicked off the keys on both typing passes (`flecks`).
  if (P.flecks > 0) {
    const fleckCount1 = Math.max(1, Math.round(P.flecks * 0.7 * fx.intensity));
    const fleckCount2 = Math.max(1, Math.round(P.flecks * 0.9 * fx.intensity));
    fx.sprites({
      name: 'flecks',
      at: tTypeStart,
      emit: Math.max(0.05, typeDur * 0.94),
      sprite: 'spark',
      count: fleckCount1,
      life: [0.16, 0.32],
      from: { shape: 'line', from: [xTextStart, 0.28 * fontSize], to: [xTextEnd, 0.28 * fontSize] },
      dir: Math.PI * 0.5,
      spread: 1.2,
      speed: calm ? [0.2, 0.6] : [0.5, 1.5],
      gravity: 4.2,
      drag: 2.4,
      size: [0.026 * chunk, 0.050 * chunk],
      aspect: [1.5, 2.7],
      sizeOver: flat ? keys([0, 1], [0.65, 0.85], [1, 0]) : keys([0, 0.15], [0.6, 1], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 1], [0.5, 1], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.85,
    });
    fx.sprites({
      name: 'flecks',
      at: tRetypeStart,
      emit: Math.max(0.05, retypeDur * 0.94),
      sprite: 'spark',
      count: fleckCount2,
      life: [0.16, 0.34],
      from: { shape: 'line', from: [xTextStart, 0.28 * fontSize], to: [xTextEnd, 0.28 * fontSize] },
      dir: Math.PI * 0.5,
      spread: 1.35,
      speed: calm ? [0.22, 0.65] : [0.6, 1.8],
      gravity: 4.4,
      drag: 2.3,
      size: [0.028 * chunk, 0.054 * chunk],
      aspect: [1.6, 2.8],
      sizeOver: flat ? keys([0, 1], [0.65, 0.85], [1, 0]) : keys([0, 0.15], [0.6, 1], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 1], [0.5, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.9,
    });
  }

  // ---- 8. Soft light under the slip for hosts that light the scene (`slip`).
  fx.light({
    name: 'slip',
    at: 0,
    dur: tEnd,
    color: 'primary',
    radius: Math.max(1.6, slipHalfW * 2.4),
    intensity: (u) => {
      const t = u * tEnd;
      if (t < tOpen) return ease.outCubic(clamp01(t / Math.max(tOpen, 1e-4))) * 0.55;
      if (t < tEraseStart) return 0.55 + 0.10 * (calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 9));
      if (t < tRetypeStart) return 0.30 + 0.08 * Math.sin(((t - tEraseStart) / Math.max(eraseDur, 1e-4)) * Math.PI * 4);
      if (t < tHoldEnd) return 0.60;
      return 0.60 * clamp01(1 - closeP(t));
    },
  });

  // ---- 9. Key clicks, eraser sweep and a soft retype chime.
  const taps = Math.min(slots.length, 6);
  for (let i = 0; i < taps; i += 1) {
    const idx = taps === slots.length ? i : Math.floor((i * slots.length) / taps);
    const s = slots[idx];
    if (s) {
      const extra = PUNCT.includes(s.text.slice(-1)) ? 0.06 : 0;
      fx.sound('tick', { at: s.t1 + extra, volume: 0.30, pitch: 1.15 + 0.16 * ((i % 3) - 1) });
      fx.sound('tick', { at: s.t2 + extra, volume: 0.34, pitch: 1.30 + 0.16 * ((i % 3) - 1) });
    }
  }
  fx.sound('sweep', { at: tEraseStart, volume: 0.46, pitch: 0.86 });
  fx.sound('hiss', { at: tEraseStart + eraseDur * 0.25, volume: 0.22, pitch: 1.1 });
  fx.sound('click', { at: tEraseEnd, volume: 0.30, pitch: 0.95 });
  fx.sound('chime', { at: tRetypeEnd, volume: 0.40, pitch: 1.30 });
  if (!calm) {
    fx.feel({ at: tEraseStart, zoom: 0.012 });
    fx.feel({ at: tRetypeEnd, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'text.typewriter-erase-retype',
  title: 'Typewriter erase and retype',
  category: 'text',
  use: 'Play on a note, terminal line or menu message when a typewriter types it, rubs it out with an eraser and types it again; pass the message as text.',
  find: {
    en: ['typewriter erases and retypes message', 'typed message erased and retyped', 'typewriter correction', 'erased then retyped text', 'backspace and retype message', 'rubbed out note typed again'],
    zh: ['打字机擦除后重新打字', '擦掉再重打的留言', '打字错误擦除重打', '橡皮擦去文字再打一遍', '消息擦除重写'],
  },
  events: ['ui.confirm'],
  needs: ['text'],
  kind: 'glyph',
  objects: ['slip'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  params: {
    textSize: { default: 0.62, min: 0.42, max: 0.86, about: 'Cap height of the typed letters in units before long messages are fitted to the line.' },
    typeTime: { default: 1.10, min: 0.62, max: 1.58, about: 'Seconds the first typing pass takes from the first letter to the last.' },
    eraseTime: { default: 0.74, min: 0.44, max: 1.08, about: 'Seconds the eraser takes to sweep right to left across the message.' },
    retypeTime: { default: 0.98, min: 0.58, max: 1.42, about: 'Seconds the retype pass takes to type the message again.' },
    hold: { default: 0.56, min: 0.32, max: 0.92, about: 'Seconds the retyped message holds with a blinking cursor before closing.' },
    crumbs: { default: 14, min: 0, max: 30, about: 'Eraser crumbs shed as the eraser sweeps the line; 0 for none.' },
    flecks: { default: 10, min: 0, max: 24, about: 'Ink flecks flicked off the keys on each typing pass; 0 for none.' },
    eraseHeight: { default: 1.0, min: 0.6, max: 1.4, about: 'Size of the rubber eraser and its smear band relative to the letters.' },
    hop: { default: 1.0, min: 0, max: 2.0, about: 'Height of the little strike bounce each letter makes as it lands; 0 for letters that snap in place.' },
  },
  variants: {
    quickFix: {
      about: 'A brisk red correction that types fast, rubs out with heavy crumbs and retypes in a hurry.',
      colors: ['#ff5a5f', '#5c1424', '#ffd24c', '#fff0ec'],
      params: { typeTime: 0.68, eraseTime: 0.48, retypeTime: 0.62, hold: 0.42, crumbs: 26, flecks: 14, hop: 0.5, eraseHeight: 1.05 },
      speed: 1.06,
    },
    letterpress: {
      about: 'A slow formal letterpress print with tall golden letters, a broad eraser sweep and a long hold.',
      colors: ['#e8b84a', '#3f2a17', '#c96a2f', '#fff4d6'],
      params: { textSize: 0.84, typeTime: 1.5, eraseTime: 1.05, retypeTime: 1.32, hold: 0.9, crumbs: 10, hop: 0.35, eraseHeight: 1.35 },
      speed: 0.95,
    },
    clean: {
      about: 'A clean floating readout with no paper slip or crumbs, larger bouncy letters and a pale cyan glow.',
      colors: ['#4be3ff', '#1c4e73', '#a6f7ff', '#ffffff'],
      params: { textSize: 0.76, hop: 1.7, crumbs: 0, hold: 0.72, eraseHeight: 0.8, flecks: 16 },
      parts: { slip: { off: true }, crumbs: { off: true } },
    },
    amberCrt: {
      about: 'An amber terminal readout that wipes the line without paper crumbs and hammers the retype.',
      colors: ['#ffb833', '#432406', '#ffe380', '#fff7cf'],
      params: { typeTime: 0.82, eraseTime: 0.56, retypeTime: 0.72, hold: 0.5, hop: 0.25, eraseHeight: 1.1, flecks: 18 },
      parts: { crumbs: { off: true } },
      speed: 1.04,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
