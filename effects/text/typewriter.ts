import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { typewriterCaret, typewriterPlate, typewriterRail } from '../../shapes/typewriter.ts';

type Params = 'rate' | 'hold' | 'textSize' | 'hop' | 'caretSize' | 'plate' | 'rail' | 'sparks';

const DURATION = 1.85;
const OPEN = 0.14;
const FADE = 0.24;
const HOP_DUR = 0.11;
const PUNCT = '.,!?;:\u2014\u2013-';

/** Relative horizontal cell advance for clean typewriter rhythm across glyphs. */
function charAdvance(ch: string, tight: boolean): number {
  const s = tight ? 0.86 : 1;
  if (ch === ' ') return 0.42 * s;
  if ('ilI!.,:;\'|1'.includes(ch)) return 0.46 * s;
  if ('WM@%#'.includes(ch)) return 0.84 * s;
  return 0.66 * s;
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const k = Math.sqrt(fx.intensity);

  const rawText = fx.label.trim().length > 0 ? fx.label : 'READY...';
  const chars = Array.from(rawText);
  const count = chars.length;
  const nonSpaceCount = chars.filter((c) => c !== ' ').length;
  const perGlyph = nonSpaceCount <= 10;

  // Compute each glyph's horizontal slot and fit cleanly inside the frame for long labels.
  const advances = chars.map((c) => charAdvance(c, !perGlyph));
  const rawUnits = advances.reduce((acc, v) => acc + v, 0);
  const fit = Math.min(1, 5.2 / Math.max(rawUnits, 1.5));
  const fontSize = fx.p.textSize * fit;
  const textW = rawUnits * fontSize;
  const caretW = fx.p.caretSize > 0 ? 0.34 * fontSize * fx.p.caretSize : 0;
  const promptRoom = fx.p.plate > 0 ? 0.54 * fontSize : 0;
  const totalContentW = promptRoom + textW + caretW;
  const xTextStart = -totalContentW * 0.5 + promptRoom;

  // Compute each glyph's centre X and right edge X.
  const charCenterX: number[] = [];
  const charRightX: number[] = [];
  let cursorX = xTextStart;
  for (let i = 0; i < count; i += 1) {
    const w = (advances[i] ?? 0.66) * fontSize;
    charCenterX.push(cursorX + w * 0.5);
    cursorX += w;
    charRightX.push(cursorX);
  }

  // Schedule arrival time for each character at `rate` letters/sec, with a pause beat on punctuation.
  const step = 1 / Math.max(1, fx.p.rate);
  const rawStarts: number[] = [];
  let accT = 0;
  for (let i = 0; i < count; i += 1) {
    rawStarts.push(accT);
    const ch = chars[i] ?? '';
    const extra = PUNCT.includes(ch) ? step * 1.45 : 0;
    accT += step + extra;
  }
  const rawTypeSpan = Math.max(step, accT);
  const holdDur = fx.p.hold;
  const maxTypeSpan = Math.max(0.24, DURATION - OPEN - holdDur - FADE - 0.04);
  const timeScale = rawTypeSpan > maxTypeSpan ? maxTypeSpan / rawTypeSpan : 1;

  const starts = rawStarts.map((t) => OPEN + t * timeScale);
  const typeEnd = OPEN + rawTypeSpan * timeScale;
  const holdEnd = Math.min(DURATION - FADE - 0.02, typeEnd + holdDur);
  const endTime = Math.min(DURATION - 0.02, holdEnd + FADE);
  const actualHold = Math.max(0.12, holdEnd - typeEnd);

  // Caret X position as a function of effect time `t`: starts at xTextStart and snaps right after each letter.
  const caretXAt = (t: number): number => {
    let x = xTextStart;
    for (let i = 0; i < count; i += 1) {
      if (t >= (starts[i] ?? 0)) x = charRightX[i] ?? x;
    }
    return x + Math.max(0.08 * fontSize, caretW * 0.52);
  };

  // Caret blink brightness at effect time `t`: steady while typing, blinks on punctuation pause and 3x during hold.
  const caretLitAt = (t: number): number => {
    if (t < OPEN * 0.7 || t >= endTime) return 0;
    if (t < typeEnd) {
      let lastStart = OPEN;
      for (let i = 0; i < count; i += 1) {
        const s = starts[i] ?? OPEN;
        if (t >= s) lastStart = s;
      }
      const wait = t - lastStart;
      if (wait > step * timeScale * 1.35 && !calm) {
        return Math.sin(((wait - step * timeScale * 1.35) / Math.max(0.08, step * timeScale)) * Math.PI * 2) >= -0.15 ? 1 : 0;
      }
      return 1;
    }
    if (t <= holdEnd) {
      if (calm) return 0.85;
      const h = (t - typeEnd) / actualHold;
      const phase = (h * 3) % 1;
      return phase < 0.56 ? 1 : 0;
    }
    return flat ? 1 : clamp01(1 - (t - holdEnd) / Math.max(0.06, endTime - holdEnd));
  };

  // ---- 1. Compact dialogue / terminal nameplate (`plate`)
  const platePadX = (0.34 + 0.16 * fx.p.plate) * Math.max(fontSize, 0.52);
  const platePadY = (0.34 + 0.12 * fx.p.plate) * Math.max(fontSize, 0.52);
  const plateHalfW = Math.max(1.0, totalContentW * 0.5 + platePadX);
  const plateHalfH = Math.max(0.44, fontSize * 0.54 + platePadY);
  const plateQuadW = plateHalfW / 0.8;
  const plateQuadH = plateHalfH / 0.72;
  const plateRatio = plateQuadW / Math.max(plateQuadH, 0.1);

  if (fx.p.plate > 0) {
    fx.shape(typewriterPlate, {
      name: 'plate',
      at: 0,
      dur: endTime,
      size: [plateQuadW, plateQuadH],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: flat ? 0 : 0.45,
      p: {
        ratio: plateRatio,
        reveal: (u) => ease.out(clamp01((u * endTime) / Math.max(0.06, OPEN))),
        closeT: (u) => {
          const t = u * endTime;
          const plateCloseStart = holdEnd + FADE * 0.22;
          return t <= plateCloseStart ? 0 : ease.in(clamp01((t - plateCloseStart) / Math.max(0.05, endTime - plateCloseStart)));
        },
        border: 0.052 * Math.min(fx.look.chunk, 1.45) * (0.65 + 0.35 * fx.p.plate),
        prompt: 1,
        solid,
      },
    });
  }

  // ---- 2. Carriage progress underline (`rail`) directly beneath the typed text
  const railY = -fontSize * 0.52;
  const railSpanW = Math.max(0.75, textW + caretW + 0.12);
  const railQuadW = (railSpanW * 0.5) / 0.84;
  const railQuadH = Math.max(0.08, 0.105 * Math.min(fx.look.chunk, 1.4) * fx.p.rail);

  if (fx.p.rail > 0) {
    fx.shape(typewriterRail, {
      name: 'rail',
      at: OPEN * 0.65,
      dur: endTime - OPEN * 0.65,
      pos: [xTextStart + railSpanW * 0.5 - 0.04, railY],
      size: [railQuadW, railQuadH],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: flat ? 0 : 0.78,
      p: {
        ratio: railQuadW / Math.max(railQuadH, 0.02),
        progress: (u) => {
          const t = OPEN * 0.65 + u * (endTime - OPEN * 0.65);
          const cx = caretXAt(t) - xTextStart;
          return clamp01(cx / Math.max(railSpanW, 0.2));
        },
        thick: 0.34 * Math.min(1.5, 0.6 + 0.4 * fx.p.rail),
        closeT: (u) => {
          const t = OPEN * 0.65 + u * (endTime - OPEN * 0.65);
          return t <= holdEnd ? 0 : ease.in(clamp01((t - holdEnd) / Math.max(0.05, FADE * 0.42)));
        },
        solid,
      },
    });
  }

  // ---- 3. Sequentially arriving letters with tiny upward hop (`letters`)
  const hopHeight = calm ? 0 : 0.2 * fontSize * fx.p.hop;
  const leastText = pixel ? 0.22 : 0.16;

  const letterSizeCurve = (layerAt: number, layerDur: number) => (u: number): number => {
    const t = layerAt + u * layerDur;
    const localAge = t - layerAt;
    const popK = calm ? 1 : localAge < HOP_DUR ? 0.78 + 0.32 * ease.outBack(clamp01(localAge / HOP_DUR)) : 1;
    const s = fontSize * popK;
    if (!flat) return s;
    if (t <= holdEnd) return s;
    const fadeU = clamp01((t - holdEnd) / Math.max(0.05, FADE * 0.48));
    const shrunk = s * Math.max(0, 1 - ease.in(fadeU));
    return shrunk < Math.max(leastText, 0.42 * s) ? 0 : shrunk;
  };

  const letterAlphaCurve = (layerAt: number, layerDur: number) => (u: number): number => {
    if (flat) return 1;
    const t = layerAt + u * layerDur;
    const localAge = t - layerAt;
    const aIn = clamp01(localAge / 0.035);
    const aOut = t <= holdEnd ? 1 : clamp01(1 - ease.in((t - holdEnd) / Math.max(0.06, endTime - holdEnd)));
    return aIn * aOut;
  };

  if (perGlyph) {
    for (let i = 0; i < count; i += 1) {
      const ch = chars[i] ?? '';
      if (ch !== ' ') {
        const startAt = starts[i] ?? OPEN;
        const dur = Math.max(0.05, endTime - startAt);
        const cx = charCenterX[i] ?? 0;
        const hopVar = hopHeight * fx.rand.range(0.9, 1.1);

        fx.text({
          name: 'letters',
          text: ch,
          at: startAt,
          dur,
          size: letterSizeCurve(startAt, dur),
          pos: (u) => {
            const localAge = u * dur;
            const h = localAge < HOP_DUR ? Math.sin(clamp01(localAge / HOP_DUR) * Math.PI) * hopVar : 0;
            return [cx, h];
          },
          color: 'primary',
          alpha: letterAlphaCurve(startAt, dur),
        });
      }
    }
  } else {
    // Very long dialogue strings (> 10 non-space glyphs): rolling prefix keeps draw items well under budget.
    for (let i = 0; i < count; i += 1) {
      const startAt = starts[i] ?? OPEN;
      const nextAt = i + 1 < count ? (starts[i + 1] ?? endTime) : endTime;
      const prefix = chars.slice(0, i + 1).join('');
      const prefixW = (charRightX[i] ?? xTextStart) - xTextStart;
      const prefixCx = xTextStart + prefixW * 0.5;
      const sliceDur = Math.max(0.02, nextAt - startAt);
      const hopVar = hopHeight * fx.rand.range(0.9, 1.1);

      fx.text({
        name: 'letters',
        text: prefix,
        at: startAt,
        dur: sliceDur,
        size: letterSizeCurve(startAt, sliceDur),
        pos: (u) => {
          const localAge = u * sliceDur;
          const h = localAge < HOP_DUR ? Math.sin(clamp01(localAge / HOP_DUR) * Math.PI) * hopVar * 0.35 : 0;
          return [prefixCx, h];
        },
        color: 'primary',
        alpha: letterAlphaCurve(startAt, sliceDur),
      });
    }
  }

  // ---- 4. Blinking caret block (`caret`) tracking behind each letter and blinking 3x during hold
  if (fx.p.caretSize > 0) {
    const caretQuadW = Math.max(0.11, caretW * 0.95);
    const caretQuadH = Math.max(0.28, fontSize * 0.72);
    const caretStart = OPEN * 0.72;
    const caretDur = Math.max(0.1, endTime - caretStart);

    fx.shape(typewriterCaret, {
      name: 'caret',
      at: caretStart,
      dur: caretDur,
      pos: (u) => [caretXAt(caretStart + u * caretDur), 0],
      size: [caretQuadW, caretQuadH],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: flat ? 0 : 0.85,
      p: {
        lit: (u) => caretLitAt(caretStart + u * caretDur),
        shrink: (u) => {
          const t = caretStart + u * caretDur;
          return t <= holdEnd ? 1 : clamp01(1 - ease.in((t - holdEnd) / Math.max(0.05, FADE * 0.42)));
        },
        solid,
      },
    });
  }

  // ---- 5. Crisp keystroke sparks (`sparks`) popping upward off the keystrokes with real downward gravity
  if (fx.p.sparks > 0) {
    const typeDur = Math.max(0.12, typeEnd - OPEN);
    fx.sprites({
      name: 'sparks',
      at: OPEN,
      sprite: 'spark',
      count: Math.max(2, Math.round(fx.p.sparks * k)),
      emit: typeDur,
      life: [0.22, 0.36],
      from: { shape: 'line', from: [xTextStart, fontSize * 0.3], to: [charRightX[count - 1] ?? 0, fontSize * 0.3] },
      dir: Math.PI * 0.44,
      spread: 1.5,
      speed: calm ? [0.45, 0.9] : [1.1, 2.3],
      gravity: 5.0,
      drag: 2.2,
      size: pixel ? [0.036, 0.056] : flat ? [0.045, 0.072] : [0.04, 0.075],
      aspect: [1.7, 3.1],
      sizeOver: flat ? keys([0, 1], [0.68, 0.85], [1, 0]) : fall(0.3),
      alphaOver: flat ? 1 : fall(0.35),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.9,
    });
  }

  // ---- 6. Subtle buoyant dust motes (`motes`) drifting gently upward off the completed line
  const moteCount = Math.max(3, Math.round((4 + fx.p.sparks * 0.35) * k));
  fx.sprites({
    name: 'motes',
    at: OPEN + 0.1,
    sprite: 'mote',
    count: moteCount,
    emit: Math.max(0.25, holdEnd - OPEN - 0.38),
    life: [0.28, 0.44],
    from: { shape: 'box', w: Math.max(0.9, textW * 1.1), h: fontSize * 0.35, at: [0, fontSize * 0.22] },
    dir: Math.PI * 0.5,
    spread: 0.7,
    speed: [0.18, 0.48],
    gravity: -1.1,
    drag: 1.0,
    size: pixel ? [0.035, 0.055] : [0.042, 0.075],
    sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.2], [0.2, 1], [1, 0]),
    alphaOver: flat ? 1 : fall(0.4),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.8,
  });

  // ---- 7. Subtle terminal glow light (`light`)
  fx.light({
    name: 'light',
    at: 0,
    dur: endTime,
    color: 'primary',
    intensity: (u) => {
      const t = u * endTime;
      if (t < OPEN) return ease.out(t / Math.max(0.05, OPEN)) * 0.75;
      if (t <= holdEnd) return 0.75 + 0.15 * caretLitAt(t);
      return 0.75 * clamp01(1 - (t - holdEnd) / Math.max(0.06, endTime - holdEnd));
    },
    radius: Math.max(2.2, plateHalfW * 2.2),
  });

  // ---- Audio & subtle camera feel
  const tapCap = Math.min(count, 8);
  for (let i = 0; i < tapCap; i += 1) {
    const idx = tapCap === count ? i : Math.floor((i * count) / tapCap);
    const ch = chars[idx] ?? '';
    if (ch !== ' ') {
      fx.sound('pop', {
        at: starts[idx] ?? OPEN,
        volume: 0.34,
        pitch: 1.4 + 0.14 * ((i % 3) - 1),
      });
    }
  }
  fx.sound('sparkle', { at: typeEnd, volume: 0.45, pitch: 1.2 });

  if (!calm) {
    fx.feel({ at: typeEnd, shake: 0.03, zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'text.typewriter',
  title: 'Typewriter text',
  category: 'text',
  kind: 'glyph',
  objects: ['plate'],
  use: 'Reveals a dialogue line or terminal readout one letter at a time with a blinking caret block; pass the line as text.',
  find: {
    en: ['typewriter', 'typing text', 'dialogue text', 'terminal text', 'caret', 'cursor text', 'letter by letter', 'teletype'],
    zh: ['打字机文字', '逐字显示', '对话文字', '终端打字', '闪烁光标'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.55,
  needs: ['text'],
  params: {
    rate: { default: 8, min: 4.5, max: 18, about: 'Letters typed per second.' },
    hold: {
      default: 0.92,
      min: 0.35,
      max: 1.15,
      about: 'Seconds the finished text holds while the caret blinks three times before fading.',
    },
    textSize: { default: 0.66, min: 0.42, max: 1.0, about: 'Cap height of the typed letters in units.' },
    hop: { default: 1, min: 0, max: 2.2, about: 'Height of the upward hop each letter makes as it pops in; 0 for flat typing.' },
    caretSize: { default: 1, min: 0, max: 1.8, about: 'Width of the blinking caret block; 0 for none.' },
    plate: { default: 1, min: 0, max: 1.5, about: 'Padding and border weight of the dialogue plate behind the text; 0 for none.' },
    rail: { default: 1, min: 0, max: 2, about: 'Thickness of the carriage underline tracking beneath the letters; 0 for none.' },
    sparks: { default: 10, min: 0, max: 26, about: 'Keystroke sparks popping off the caret as letters strike; 0 for none.' },
  },
  variants: {
    terminal: {
      about: 'A retro phosphor-green command terminal with a chunky block caret, brisk typing and crisp sparks.',
      colors: ['#5cff7a', '#165c32', '#b8ff6b'],
      params: { rate: 14, caretSize: 1.5, hop: 0.4, rail: 1.4, sparks: 12 },
    },
    dialogue: {
      about: 'A warm RPG dialogue box with a gentle bouncy letter hop, wide nameplate and calm pacing.',
      colors: ['#fff0c2', '#4a3880', '#ffaa3b'],
      params: { rate: 6.5, hop: 1.7, plate: 1.35, caretSize: 0.85, hold: 1.05 },
    },
    amber: {
      about: 'A vintage amber-monochrome CRT readout with heavy underlines and rapid teletype bursts.',
      colors: ['#ffb833', '#7a3b08', '#ffe380'],
      params: { rate: 16, caretSize: 1.3, rail: 1.8, sparks: 18 },
    },
    clean: {
      about: 'Bold floating typewriter letters with a crisp underline and caret, and no background plate or sparks.',
      params: { textSize: 0.92, plate: 0, rail: 1.1, sparks: 0, caretSize: 1.0, hop: 1.2 },
      parts: { motes: { off: true } },
      volume: 0.7,
    },
    alert: {
      about: 'An urgent crimson warning readout that hammers in fast with bold letters and heavy sparks.',
      colors: ['#ff4d5e', '#781428', '#ffd24c'],
      params: { rate: 18, textSize: 0.88, hop: 1.5, caretSize: 1.4, sparks: 24, hold: 0.7 },
      shake: 1.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
