import { defineEffect, ease, fade, hash, hash01, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glitchPlate, glitchScanbar, glitchSlices } from '../../shapes/glitch-slice.ts';

type Params = 'scrambleTime' | 'sliceJitter' | 'textSize' | 'split' | 'slices' | 'scanSpeed' | 'debris' | 'plate';

const DURATION = 1.8;
// Active animation ends cleanly by T_END so 12 fps pixel and 15 fps toon never hold a popping final frame.
const T_END = 1.62;
const GLYPHS = '#@%&*+=/<>[]{}01$?!^~';
const WIDE_PAIRS = ['#/', '[]', '<>', '01', '?!', '==', '++', '%&', '{}', '*/', '10', '$#'];

/** Approximate width in cap-height units so the frame, slices and scanbar fit both short labels and wide CJK text. */
function measureUnits(chars: readonly string[]): number {
  let w = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? ' ';
    const code = ch.codePointAt(0) ?? 32;
    w += ch === ' ' ? 0.35 : code > 0x2e80 ? 1.08 : 0.62;
  }
  return Math.max(1.4, w);
}

/** Deterministic scrambled string: locks left to right when corrupt is false, corrupts left to right when true. */
function scrambleWord(chars: readonly string[], lockCount: number, corrupt: boolean, seed: number, step: number): string {
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? '';
    const isScrambled = corrupt ? i < lockCount : i >= lockCount;
    if (!isScrambled || ch === ' ') {
      out += ch;
    } else {
      const code = ch.codePointAt(0) ?? 32;
      if (code > 0x2e80) {
        const idx = hash(seed, step * 41 + 13, i * 19 + 5) % WIDE_PAIRS.length;
        out += WIDE_PAIRS[idx] ?? '[]';
      } else {
        let idx = hash(seed, step * 41 + 13, i * 19 + 5) % GLYPHS.length;
        if (GLYPHS[idx] === ch) idx = (idx + 7) % GLYPHS.length;
        out += GLYPHS[idx] ?? '#';
      }
    }
  }
  return out;
}

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const seed = hash(Math.floor(fx.rand.next() * 1e9), 0x471c);

  const raw = fx.label;
  const chars = Array.from(raw);
  const charUnits = measureUnits(chars);
  // Gently auto-fit longer labels so 6-7 character words and wide scripts keep clean margins inside extent.
  const fit = Math.min(1, 3.2 / Math.max(charUnits, 1));
  const textH = fx.p.textSize * fit;
  const wordHalfW = Math.max(0.82, 0.5 * charUnits * textH);

  const scr = fx.p.scrambleTime;
  const outAt = T_END - scr;
  const holdDur = Math.max(0.08, outAt - scr);
  const jitter = calm ? 0 : fx.p.sliceJitter;
  const splitAmt = fx.p.split;
  const sliceCount = Math.round(fx.p.slices);
  const scanSpeed = fx.p.scanSpeed;
  const plateAmt = fx.p.plate;

  // Quad dimensions for the horizontal brackets, tear slices and decode scanbar.
  const frameW = Math.min(2.7, Math.max(1.25, wordHalfW + 0.34 + 0.14 * jitter));
  const frameH = Math.max(0.62, textH * 0.88);

  // ---- 1. Open terminal corner brackets & telemetry rail (`plate`, secondary + primary lock pulse + accent ticks)
  if (plateAmt > 0) {
    const pScale = 0.72 + 0.32 * plateAmt;
    const plateW = frameW * (0.94 + 0.08 * plateAmt);
    const plateH = frameH * (0.92 + 0.07 * plateAmt);
    const thick = (flat ? 0.072 : 0.056) * pScale;
    const bracket = 0.28 + 0.08 * plateAmt;
    const uScr = scr / T_END;
    const uOut = outAt / T_END;
    // Close brackets together with the glitching word so pixel/toon never leave a tiny trailing scrap.
    const uCloseStart = uOut + (1 - uOut) * 0.32;
    const uCloseEnd = flat ? 0.91 : 0.97;

    fx.shape(glitchPlate, {
      name: 'plate', at: 0, dur: T_END,
      size: [plateW, plateH],
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: flat ? 0 : 0.65,
      alpha: flat ? 1 : keys([0, 0], [0.05, 0.95], [uOut, 0.95], [0.94, 0.15], [1, 0]),
      p: {
        thick,
        bracket,
        open: (u) => {
          if (u < uScr * 0.4) return ease.outCubic(u / Math.max(0.01, uScr * 0.4));
          if (u > uCloseStart) {
            const e = Math.min(1, (u - uCloseStart) / Math.max(0.01, uCloseEnd - uCloseStart));
            const s = 1 - ease.in(e);
            return flat && s < 0.24 ? 0 : s;
          }
          return 1;
        },
        pulse: (u) => {
          const dist = Math.abs(u - uScr);
          return dist < 0.09 ? ease.out(1 - dist / 0.09) : 0;
        },
      },
    });
  }

  // ---- 2a. Backing horizontal tear slices (`slices`, primary + accent + secondary)
  const sliceRate = calm ? 5 : 14 * scanSpeed;
  const sliceW = frameW + 0.16 * jitter;
  const sliceH = frameH * 0.95;
  const inPower = calm ? keys([0, 0.35], [0.7, 0.25], [1, 0]) : keys([0, 1], [0.72, 0.82], [0.96, 0.24], [1, 0]);
  const outPower = calm ? keys([0, 0.2], [0.55, 0.35], [0.88, 0]) : keys([0, 0.38], [0.28, 1], [0.76, 0.85], [0.90, 0]);

  fx.shape(glitchSlices, {
    name: 'slices', at: 0, dur: scr,
    size: [sliceW, sliceH],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: flat ? 0 : 0.85,
    alpha: flat ? 1 : keys([0, 0.95], [0.78, 0.92], [1, 0]),
    p: {
      slices: sliceCount,
      jitter: calm ? 0.12 : jitter,
      split: splitAmt,
      rate: sliceRate,
      power: inPower,
      lock: ramp(0, 1, ease.linear),
      invert: 0,
      cut: 0,
    },
  });
  fx.shape(glitchSlices, {
    name: 'slices', at: outAt, dur: scr,
    size: [sliceW, sliceH],
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: flat ? 0 : 0.85,
    alpha: flat ? 1 : keys([0, 0], [0.16, 0.94], [0.78, 0.88], [0.95, 0]),
    p: {
      slices: sliceCount,
      jitter: calm ? 0.12 : jitter * 1.15,
      split: splitAmt * 1.1,
      rate: sliceRate * 1.1,
      power: outPower,
      lock: ramp(0, 1, ease.linear),
      invert: 1,
      cut: 0,
    },
  });

  // ---- 3 & 4. Decoding text (`word`) and chromatic edge splits (`split`, primary & accent)
  const inSteps = calm ? 4 : Math.max(5, Math.min(12, Math.round(9 * scanSpeed)));
  const outSteps = calm ? 4 : Math.max(4, Math.min(10, Math.round(8 * scanSpeed)));
  const minTextFlat = pix ? 0.26 : 0.2;
  // On outlined themes (toon), push split copies further horizontally so their colours step cleanly past the black rim.
  const outlineBoost = 1 + fx.look.outline * 3.2;

  // Over light backdrops or when explicitly recoloured, paint the main word with primary so vivid colours reach it cleanly
  // (core is pulled toward white on dark and near-black on light, which leaves less colour contrast under thick outlines).
  const wordRole: Role = fx.look.backdrop === 'light' || fx.recoloured('word') ? 'primary' : 'core';

  const addTextStep = (
    stepText: string,
    atTime: number,
    durTime: number,
    progress: number,
    isOut: boolean,
    stepIdx: number,
  ): void => {
    const chaos = isOut ? 0.38 + 0.62 * ease.out(progress) : 1 - 0.7 * ease.in(progress);
    const jx = (hash01(seed, stepIdx * 17 + (isOut ? 701 : 101), 1) - 0.5) * 0.28 * jitter * chaos;
    const jy = (hash01(seed, stepIdx * 17 + (isOut ? 701 : 101), 2) - 0.5) * 0.08 * jitter * chaos;
    const sepBase = (0.055 + 0.12 * splitAmt) * textH * outlineBoost * (calm ? 0.42 * chaos : 0.4 + 0.72 * chaos);
    const sepY = (fx.look.outline > 0.05 ? 0.008 : 0.024) * splitAmt * textH * (calm ? 0.3 : 1);

    const exitFade = (u: number): number => {
      if (!isOut) return 1;
      const g = progress + u / outSteps;
      return g <= 0.58 ? 1 : Math.max(0, 1 - (g - 0.58) / 0.34);
    };
    const sizeCurve = (u: number): number => {
      if (u >= 1) return 0;
      if (!isOut) return textH;
      const f = exitFade(u);
      if (!flat) return textH * (0.88 + 0.12 * f);
      const s = textH * f;
      return s < Math.max(minTextFlat, 0.45 * textH) ? 0 : s;
    };
    const wordAlpha = (u: number): number => {
      if (u >= 1) return 0;
      return flat ? (sizeCurve(u) > 0 ? 1 : 0) : exitFade(u);
    };
    const splitAlpha = (u: number): number => {
      if (u >= 1) return 0;
      const f = exitFade(u);
      if (flat) return sizeCurve(u) > 0 ? 1 : 0;
      return 0.82 * (0.55 + 0.45 * chaos) * f;
    };

    if (splitAmt > 0) {
      fx.text({
        name: 'split', text: stepText, at: atTime, dur: durTime,
        size: sizeCurve, color: 'primary', alpha: splitAlpha,
        pos: [jx - sepBase, jy + sepY],
      });
      fx.text({
        name: 'split', text: stepText, at: atTime, dur: durTime,
        size: sizeCurve, color: 'accent', alpha: splitAlpha,
        pos: [jx * 0.5 + sepBase, jy - sepY],
      });
    }

    fx.text({
      name: 'word', text: stepText, at: atTime, dur: durTime,
      size: sizeCurve, color: wordRole, alpha: wordAlpha,
      pos: [jx, jy],
    });
  };

  // Phase 1: Scramble-in (left-to-right letter lock, finishing cleanly right at scr).
  // Always register text layers even when label is empty so describeEffect sees word and split parts and text need.
  const dtIn = scr / inSteps;
  for (let i = 0; i < inSteps; i += 1) {
    const progress = i / inSteps;
    const locked = chars.length > 0 ? Math.min(chars.length - 1, Math.floor(progress * chars.length)) : 0;
    const text = chars.length > 0 ? scrambleWord(chars, locked, false, seed, i + 1) : '';
    addTextStep(text, i * dtIn, dtIn, progress, false, i + 1);
  }

  // Phase 2: Locked steady hold of the true label (with brief crisp settle at lock-in).
  fx.text({
    name: 'word', text: raw, at: scr, dur: holdDur,
    size: (u) => {
      if (u >= 1) return 0;
      const settle = u < 0.12 ? 1 + (calm ? 0.02 : 0.07) * (1 - ease.outCubic(u / 0.12)) : 1;
      return textH * settle;
    },
    color: wordRole,
    alpha: (u) => (u < 1 ? 1 : 0),
    pos: [0, 0],
  });

  // Phase 3: Glitch-out (corrupts back into random characters left to right and vanishes).
  const dtOut = scr / outSteps;
  for (let i = 0; i < outSteps; i += 1) {
    const progress = i / outSteps;
    const corrupted = chars.length > 0 ? Math.min(chars.length, Math.max(1, Math.ceil(((i + 1) / outSteps) * chars.length))) : 0;
    const text = chars.length > 0 ? scrambleWord(chars, corrupted, true, seed, i + 41) : '';
    addTextStep(text, outAt + i * dtOut, dtOut, progress, true, i + 41);
  }

  // ---- 2b. Razor-thin front tear cuts over the word (`slices`, cuts across the letters as they scramble)
  if (!calm) {
    fx.shape(glitchSlices, {
      name: 'slices', at: 0, dur: scr,
      size: [sliceW * 1.04, sliceH * 0.9],
      color: 'primary', color2: 'accent', color3: 'secondary',
      glow: flat ? 0 : 0.9,
      alpha: flat ? 1 : keys([0, 0.92], [0.76, 0.85], [1, 0]),
      p: {
        slices: sliceCount,
        jitter: jitter * 1.15,
        split: splitAmt,
        rate: sliceRate * 1.15,
        power: inPower,
        lock: ramp(0, 1, ease.linear),
        invert: 0,
        cut: 1,
      },
    });
    fx.shape(glitchSlices, {
      name: 'slices', at: outAt, dur: scr,
      size: [sliceW * 1.04, sliceH * 0.9],
      color: 'primary', color2: 'accent', color3: 'secondary',
      glow: flat ? 0 : 0.9,
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.9], [0.76, 0.82], [0.92, 0]),
      p: {
        slices: sliceCount,
        jitter: jitter * 1.25,
        split: splitAmt * 1.1,
        rate: sliceRate * 1.2,
        power: outPower,
        lock: ramp(0, 1, ease.linear),
        invert: 1,
        cut: 1,
      },
    });
  }

  // ---- 5. Decode cursor scanbar (`scanbar`, sweeps left to right on decode and glitch-out)
  const scanW = frameW * 1.02;
  const scanH = frameH * 1.04;
  fx.shape(glitchScanbar, {
    name: 'scanbar', at: 0, dur: scr,
    size: [scanW, scanH],
    color: 'primary', color2: 'core', color3: 'accent',
    glow: flat ? 0 : 0.9,
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.96], [0.85, 0.96], [1, 0]),
    p: {
      pos: ramp(-0.78, 0.78, ease.linear),
      width: flat ? 0.058 : 0.046,
      height: flat ? keys([0, 0.74], [0.88, 0.74], [1, 0]) : 0.76,
      trail: calm ? 0.14 : 0.25,
    },
  });
  fx.shape(glitchScanbar, {
    name: 'scanbar', at: outAt, dur: scr * 0.86,
    size: [scanW, scanH],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: flat ? 0 : 0.85,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.92], [0.82, 0.86], [1, 0]),
    p: {
      pos: ramp(-0.78, 0.78, ease.linear),
      width: flat ? 0.058 : 0.046,
      height: flat ? keys([0, 0.74], [0.84, 0.74], [1, 0]) : 0.76,
      trail: calm ? 0.12 : 0.22,
    },
  });

  // ---- 6. Digital glitch debris shards (`sparks`, real gravity + wind, flat-safe shrink-out)
  const debrisCount = fx.p.debris * k;
  if (debrisCount > 0) {
    const sparkSize = flat
      ? keys([0, 0.65], [0.16, 1], [0.68, 0.55], [0.681, 0])
      : keys([0, 0.45], [0.14, 1], [0.74, 0.6], [1, 0]);
    const sparkAlpha = flat ? fade(0, 0) : fade(0.05, 0.35);
    const boxW = frameW * 1.35;
    const boxH = frameH * 0.95;
    const speedMax = 1.7 + 1.1 * jitter;

    // Scramble-in shard burst kicked off the tearing horizontal slices.
    fx.sprites({
      name: 'sparks', at: 0.02, sprite: 'shard',
      count: debrisCount * 0.55, emit: scr * 0.52, life: [0.24, 0.42],
      from: { shape: 'box', w: boxW, h: boxH },
      dir: 0, spread: Math.PI * 0.5,
      speed: [1.0, speedMax], drag: 2.2, gravity: 3.6,
      size: [0.07, 0.12], aspect: pix ? 1 : [1.8, 3.0],
      sizeOver: sparkSize, alphaOver: sparkAlpha,
      color: ['primary', 'secondary', 'accent'],
      glow: flat ? 0 : 0.85,
    });
    // Glitch-out shard burst flying opposite direction, finishing before T_END.
    const outLifeMax = Math.min(0.34, Math.max(0.18, scr * 0.64));
    fx.sprites({
      name: 'sparks', at: outAt, sprite: 'shard',
      count: debrisCount * 0.45, emit: Math.max(0.04, scr - outLifeMax - 0.05),
      life: [outLifeMax * 0.55, outLifeMax],
      from: { shape: 'box', w: boxW, h: boxH },
      dir: Math.PI, spread: Math.PI * 0.5,
      speed: [1.0, speedMax * 1.05], drag: 2.0, gravity: 3.6,
      size: [0.07, 0.12], aspect: pix ? 1 : [1.8, 3.0],
      sizeOver: sparkSize, alphaOver: sparkAlpha,
      color: ['accent', 'secondary', 'primary'],
      glow: flat ? 0 : 0.85,
    });
  }

  // ---- 7. Dynamic light (`light`, pulses through decode and peaks at lock-in)
  const uLock = scr / T_END;
  const uLeave = outAt / T_END;
  fx.light({
    name: 'light', at: 0, dur: T_END, color: 'primary', radius: frameW * 2.4,
    intensity: (u) => {
      if (u < uLock) return 0.7 + 0.5 * ease.out(u / Math.max(0.01, uLock));
      if (u < uLeave) {
        const lockPeak = Math.max(0, 1 - (u - uLock) / 0.08);
        return 0.75 + 0.65 * lockPeak;
      }
      return 0.75 * Math.max(0, 1 - (u - uLeave) / Math.max(0.01, 1 - uLeave));
    },
  });

  // ---- Feel and sound (same sounds in normal and reduced motion; core strips shake/zoom in reduced)
  fx.feel({ at: 0.02, shake: Math.min(0.24, 0.07 + 0.06 * fx.p.sliceJitter) });
  fx.feel({ at: scr, zoom: 0.018 });
  fx.sound('zap', { at: 0, pitch: 1.4, volume: 0.45 });
  fx.sound('pop', { at: scr, pitch: 1.35, volume: 0.55 });
  fx.sound('zap', { at: outAt, pitch: 0.9, volume: 0.35 });
}

export default defineEffect({
  id: 'text.glitch-text',
  title: 'Glitch text',
  category: 'text',
  kind: 'glyph',
  objects: ['plate'],
  use: 'A word scrambles through random characters, locks in left to right with sideways slice tears and chromatic edge splits, holds steady, then glitches out. Place over a terminal, HUD alert or haunted prompt and pass the word as text.',
  find: {
    en: ['glitch text', 'decode text', 'hacking text', 'cyberpunk text', 'scramble text', 'corrupted label', 'horror text', 'sci-fi readout'],
    zh: ['故障文字', '乱码文字', '解码文字', '黑客文字', '赛博文字', '损坏文本'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.2,
  needs: ['text'],
  params: {
    scrambleTime: {
      default: 0.5, min: 0.2, max: 0.74,
      about: 'Seconds the word takes to decode from left to right, and the same to glitch back out.',
    },
    sliceJitter: {
      default: 1, min: 0.2, max: 2.2,
      about: 'How far horizontal tear slices and the scrambling word jump sideways.',
    },
    textSize: {
      default: 1.04, min: 0.55, max: 1.55,
      about: 'Cap height of the word in units; 1.04 is a bold readout.',
    },
    split: {
      default: 1, min: 0, max: 2.2,
      about: 'How wide the primary and accent chromatic edges split apart while glitching; 0 for none.',
    },
    slices: {
      default: 6, min: 2, max: 8,
      about: 'Number of horizontal tear bands across the word; rounded to a whole number.',
    },
    scanSpeed: {
      default: 1, min: 0.4, max: 2.2,
      about: 'How fast the scrambled characters and tear slices snap between frames.',
    },
    debris: {
      default: 14, min: 0, max: 28,
      about: 'Digital shard sparks thrown off the tearing slices; 0 for none.',
    },
    plate: {
      default: 1, min: 0, max: 1.8,
      about: 'Size and weight of the corner brackets and telemetry rail framing the word; 0 for none.',
    },
  },
  variants: {
    breach: {
      about: 'A crimson security breach alert: fast violent slice tears, wide edge splits and heavy sparks.',
      colors: ['#ff2d55', '#9c1438', '#ffbe3b'],
      params: { scrambleTime: 0.34, sliceJitter: 1.9, slices: 8, split: 1.7, scanSpeed: 1.8, debris: 24 },
      pitch: 1.2,
    },
    terminal: {
      about: 'A retro phosphor-green hacker readout: steady decode, broad corner brackets and crisp scanbar.',
      colors: ['#2bff7a', '#108a48', '#a8ffcf'],
      params: { scrambleTime: 0.58, sliceJitter: 0.6, split: 0.7, plate: 1.5, debris: 8 },
      parts: { scanbar: { size: 1.35 } },
    },
    corrupt: {
      about: 'A haunted horror glitch: heavy slow horizontal tearing and extreme colour separation with no brackets.',
      colors: ['#b44cff', '#4b1a8a', '#3cf0ff'],
      params: { scrambleTime: 0.68, sliceJitter: 2.1, split: 2.0, slices: 8, plate: 0 },
      parts: { plate: { off: true } },
      speed: 0.82, pitch: 0.72,
    },
    minimal: {
      about: 'A compact, crisp HUD readout: smaller text, restrained jitter and no flying debris.',
      colors: ['#56e4ff', '#2b5ea8', '#e0f7ff'],
      params: { textSize: 0.68, scrambleTime: 0.32, sliceJitter: 0.45, split: 0.55, debris: 0, plate: 0.75 },
      speed: 1.2,
    },
    heavy: {
      about: 'An oversized system-override banner: large text, dramatic split edges, thick brackets and heavy sparks.',
      colors: ['#ffd026', '#c92a76', '#3ef2ff'],
      params: { textSize: 1.4, scrambleTime: 0.6, sliceJitter: 1.5, split: 1.5, plate: 1.5, debris: 26 },
      speed: 0.88, volume: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
