import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { bossCracks, bossLetterbox, bossSigil } from '../../shapes/ui-boss-intro-title-card.ts';

type Param =
  | 'barHeight'
  | 'closeSpeed'
  | 'easeCurve'
  | 'sigilSize'
  | 'slashLength'
  | 'slashAngle'
  | 'crackCount'
  | 'crackReach'
  | 'sparks'
  | 'debris';

const DURATION = 1.6;
// Bars finish retracting by this share of the duration so stepped themes (12 fps pixel, 15 fps toon)
// hold clean empty frames at the end with no pop.
const RETRACT_END = 0.87;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays so timing, framing, colours and sounds stay aligned.
 */
function buildCard(fx: Fx<Param>, calm: boolean): void {
  const { barHeight, closeSpeed, easeCurve, sigilSize, slashLength, slashAngle, crackReach } = fx.p;
  const crackCount = Math.round(fx.p.crackCount);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const closeEnd = closeSpeed;
  const retractStart = Math.max(closeEnd + 0.36, 0.67);
  const slamAt = DURATION * closeEnd * 0.86;
  const slashAt = slamAt + 0.025;
  const retractAt = DURATION * retractStart;
  const endAt = DURATION * RETRACT_END;

  const easeIn = (x: number): number => 1 - (1 - Math.min(1, Math.max(0, x))) ** easeCurve;
  const easeOut = (x: number): number => Math.min(1, Math.max(0, x)) ** Math.max(1, easeCurve * 0.78);

  const barCurve = (u: number): number => {
    if (u <= 0 || u >= RETRACT_END) return 0;
    if (u < closeEnd) {
      const p = easeIn(u / closeEnd);
      // Brief theatrical slam overshoot on sharper ease curves (omitted in reduced motion).
      const punch = calm ? 0 : Math.max(0, easeCurve - 1.5) * 0.013 * Math.sin(p * Math.PI);
      return barHeight * p + punch;
    }
    if (u <= retractStart) return barHeight;
    return barHeight * (1 - easeOut((u - retractStart) / (RETRACT_END - retractStart)));
  };

  const barAlpha = calm
    ? (u: number): number => {
      if (u <= 0 || u >= RETRACT_END) return 0;
      if (u < closeEnd) return easeIn(u / closeEnd);
      if (u <= retractStart) return 1;
      return 1 - easeOut((u - retractStart) / (RETRACT_END - retractStart));
    }
    : keys([0, 1], [RETRACT_END - 0.02, 1], [RETRACT_END + 0.02, 0]);

  const barPulse = keys([0, 0], [closeEnd * 0.82, 0], [closeEnd, 1], [closeEnd + 0.16, 0.28], [retractStart, 0]);
  const wholeBars = fx.recoloured('bars') ? 1 : 0;

  // 1. Dramatic cinema letterbox bars framing the top and bottom of the screen.
  fx.post(bossLetterbox, {
    name: 'bars',
    dur: DURATION,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: barAlpha,
    p: {
      bar: calm ? barHeight : barCurve,
      rim: (0.02 + 0.006 * k) * fx.look.chunk,
      px,
      whole: wholeBars,
      pulse: calm ? 0.2 : barPulse,
    },
  });

  // 2. Central winged boss sigil crest: stamps open as the bars lock, shears along the slash, and snaps shut cleanly.
  const sigilEnd = Math.min(endAt - 0.14, retractAt + 0.15);
  const sigilDur = Math.max(0.4, sigilEnd - slamAt);
  const sigilScale = 0.86 + 0.14 * k;
  const sigilW = sigilSize * 1.42 * 1.24 * sigilScale;
  const sigilH = sigilSize * 1.24 * sigilScale;
  const sigilOpenEnd = Math.min(0.16, 0.13 / sigilDur);
  const sigilRetractStart = Math.max(0.74, (retractAt - slamAt) / sigilDur);
  const sigilFactor = (u: number): number => {
    if (u < sigilOpenEnd) {
      const x = u / sigilOpenEnd;
      return calm ? 0.65 + 0.35 * ease.outCubic(x) : 0.22 + 0.78 * ease.outBack(x);
    }
    if (u < sigilRetractStart) {
      const holdU = (u - sigilOpenEnd) / (sigilRetractStart - sigilOpenEnd);
      const breath = calm ? 0 : 0.028 * Math.sin(holdU * Math.PI * 2);
      return 1 + breath;
    }
    const x = Math.min(1, (u - sigilRetractStart) / (1 - sigilRetractStart));
    const shrink = 1 - ease.inCubic(x);
    return flat && shrink < 0.36 ? 0 : shrink;
  };
  const sigilSplit = calm
    ? keys([0, 0], [0.16, 0.02], [0.85, 0.02], [1, 0])
    : keys([0, 0], [0.05, 0], [0.15, 0.078], [sigilRetractStart, 0.095], [0.95, 0], [1, 0]);

  fx.shape(bossSigil, {
    name: 'sigil',
    at: slamAt,
    dur: sigilDur,
    size: [(u) => sigilW * sigilFactor(u), (u) => sigilH * sigilFactor(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.75 : 0.1,
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [sigilRetractStart, 1], [0.96, 0]),
    p: {
      angle: slashAngle,
      split: sigilSplit,
      px,
      pulse: calm ? 0.2 : keys([0, 0], [0.07, 1], [0.28, 0.35], [1, 0]),
    },
  });

  // 3. Bold diagonal sigil slash ripping across the framed title card.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
  const slashDur = Math.max(0.38, Math.min(0.84, retractAt - slashAt + 0.08));
  const halfLen = slashLength * 0.5 * (0.86 + 0.14 * k);
  const cosA = Math.cos(slashAngle);
  const sinA = Math.sin(slashAngle);
  const perpX = -sinA;
  const perpY = cosA;
  const bendAmt = calm ? 0.025 : fx.rand.range(-0.07, 0.07);
  const slashPath = (s: number, u: number): [number, number] => {
    const along = lerp(-halfLen, halfLen, s);
    const arc = Math.sin(s * Math.PI) * bendAmt * halfLen * (1 - 0.35 * u);
    return [cosA * along + perpX * arc, sinA * along + perpY * arc];
  };
  const slashHead = calm ? 1 : ramp(0, 1, ease.outQuint);
  const slashTail = calm ? 0 : keys([0, 0], [0.36, 0], [0.9, 0.96], [1, 1]);
  const baseW = (0.34 + 0.07 * k) * Math.min(1.25, Math.max(0.72, slashLength / 3.4));
  const slashWidth = keys([0, baseW * (calm ? 0.7 : 1.15)], [0.14, baseW], [0.5, baseW * 0.6], [0.88, 0]);
  const slashTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.55;

  fx.ribbon({
    name: 'slash',
    at: slashAt,
    dur: slashDur,
    path: slashPath,
    head: slashHead,
    tail: slashTail,
    width: slashWidth,
    taper: slashTaper,
    color: soft ? ['secondary', 'primary', hot('slash')] : 'primary',
    alpha: flat ? 1 : fall(0.75),
    glow: soft ? 0.85 : 0.15,
    segments: 24,
  });
  fx.ribbon({
    name: 'slash',
    at: slashAt,
    dur: slashDur * 0.86,
    path: slashPath,
    head: slashHead,
    tail: calm ? 0 : keys([0, 0], [0.28, 0], [0.88, 1]),
    width: keys([0, baseW * 0.44], [0.18, baseW * 0.36], [0.84, 0]),
    taper: slashTaper,
    color: own('slash') ? ['secondary', 'primary', 'primary'] : ['accent', 'core', 'core'],
    alpha: flat ? 1 : fall(0.7),
    glow: soft ? 1 : 0.2,
    segments: 24,
  });

  // 4. Branching fracture crack lines tearing wide across the framed arena strip.
  const cracksAt = slashAt + 0.02;
  const cracksDur = Math.max(0.35, sigilEnd - cracksAt);
  const cracksRetract = Math.max(0.72, (retractAt - cracksAt) / cracksDur);
  const crackBaseW = (0.036 + 0.008 * k) * fx.look.chunk;
  fx.shape(bossCracks, {
    name: 'cracks',
    at: cracksAt,
    dur: cracksDur,
    size: [crackReach * (0.88 + 0.12 * k), crackReach * 0.58 * (0.88 + 0.12 * k)],
    color: 'accent',
    color2: hot('cracks'),
    color3: 'secondary',
    glow: soft ? 0.85 : 0.1,
    alpha: flat ? 1 : keys([0, 1], [cracksRetract, 1], [0.95, 0]),
    p: {
      count: crackCount,
      reach: calm ? 0.9 : keys([0, 0.05], [0.14, 1], [cracksRetract, 1], [1, 0.8]),
      width: keys([0, crackBaseW * 1.18], [0.16, crackBaseW], [cracksRetract, crackBaseW * 0.82], [0.9, 0]),
      angle: slashAngle,
      px,
    },
  });

  // 5. Impact sparks bursting out along the slash line and crackling across the tense beat under real gravity.
  if (fx.p.sparks >= 1) {
    const sparkMaxLife = Math.max(0.22, Math.min(0.56, sigilEnd - slashAt - 0.06));
    const sparkCountMain = fx.p.sparks * 0.72 * n;
    const sparkCountEcho = fx.p.sparks * 0.28 * n;
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: slashAt + 0.01,
      count: sparkCountMain,
      emit: 0.06,
      life: [sparkMaxLife * 0.5, sparkMaxLife],
      from: { shape: 'line', from: [-cosA * halfLen * 0.68, -sinA * halfLen * 0.68], to: [cosA * halfLen * 0.68, sinA * halfLen * 0.68] },
      dir: slashAngle,
      spread: 2.6,
      speed: [3.2 * k, 7.2 * k],
      drag: 4.0,
      gravity: 7.5,
      size: pix ? [0.07, 0.11] : [0.075, 0.125],
      aspect: pix ? [1, 1.2] : [2.8, 5.0],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.75, 0.75], [1, 0]) : fall(0.28),
      alphaOver: pix ? undefined : fall(0.45),
      color: own('sparks') ? ['primary', 'secondary', 'accent'] : soft ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 1,
    });
    if (!calm && sparkCountEcho >= 1) {
      const echoAt = Math.min(retractAt - 0.34, slashAt + 0.28);
      const echoLife = Math.max(0.16, Math.min(0.36, sigilEnd - echoAt - 0.05));
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: echoAt,
        count: sparkCountEcho,
        emit: 0.12,
        life: [echoLife * 0.5, echoLife],
        from: { shape: 'box', w: sigilW * 0.9, h: sigilH * 0.45 },
        spread: 6.28,
        speed: [1.6 * k, 3.8 * k],
        drag: 3.4,
        gravity: 6.5,
        size: pix ? [0.065, 0.095] : [0.065, 0.105],
        aspect: pix ? [1, 1.2] : [2.2, 4.0],
        sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.75, 0.75], [1, 0]) : fall(0.3),
        alphaOver: pix ? undefined : fall(0.45),
        color: own('sparks') ? ['primary', 'secondary', 'accent'] : ['accent', 'primary', 'secondary'],
        glow: 1,
      });
    }
  }

  // 6. Angular debris shards sheared off the sigil and slamming bars, tumbling under real gravity.
  if (fx.p.debris >= 1) {
    const shardMaxLife = Math.max(0.24, Math.min(0.62, sigilEnd - slashAt - 0.04));
    fx.sprites({
      name: 'debris',
      sprite: 'shard',
      at: slashAt + 0.02,
      count: fx.p.debris * n,
      emit: 0.06,
      life: [shardMaxLife * 0.5, shardMaxLife],
      from: { shape: 'box', w: sigilW * 0.85, h: sigilH * 0.65 },
      spread: 6.28,
      speed: [1.8 * k, 4.6 * k],
      drag: 2.2,
      gravity: 11,
      size: [0.1, 0.17],
      aspect: [1.1, 1.7],
      rot: [0, 6.28],
      spin: calm ? [-1, 1] : [-7, 7],
      sizeOver: pix ? keys([0, 0.6], [0.12, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.5], [0.12, 1], [0.8, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fall(0.65),
      color: own('debris') ? ['primary', 'secondary'] : ['secondary', 'primary'],
      glow: soft ? 0.55 : 0,
    });
  }

  // 7. Single brief impact flash on slam (omitted in reduced motion and over light backdrops).
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, {
      name: 'flash',
      at: slashAt,
      dur: 0.11,
      flash: true,
      color: hot('flash'),
      alpha: keys([0, 0.28], [0.3, 0.16], [1, 0]),
    });
  }

  // 8. Dramatic centre light on slam, holding through the tense beat and fading cleanly on retract.
  fx.light({
    name: 'light',
    at: slamAt,
    dur: Math.max(0.3, endAt - slamAt),
    color: 'primary',
    intensity: keys([0, 0], [0.1, 2.2 * k], [0.35, 1.15 * k], [0.75, 0.9 * k], [1, 0]),
    radius: 5.5,
  });

  if (!calm) {
    fx.feel({ at: slamAt, shake: 0.3, hitstop: 50, zoom: 0.045 });
  }
  fx.sound('heavy', { at: slamAt, volume: 0.85 });
  fx.sound('slash', { at: slashAt, pitch: 0.88, volume: 0.9 });
  fx.sound('whoosh', { at: retractAt, pitch: 1.15, volume: 0.55 });
}

export default defineEffect({
  id: 'ui.boss-intro-title-card',
  title: 'Boss Intro Title Card',
  category: 'ui',
  kind: 'transition',
  objects: ['sigil'],
  use: 'Announce a boss encounter: cinema letterbox bars slam in to frame a slashed heraldic sigil and branching cracks, hold a tense beat, then retract cleanly.',
  find: {
    en: ['boss intro', 'title card', 'letterbox', 'cinema bars', 'boss reveal', 'sigil slash', 'boss entrance'],
    zh: ['Boss出场', '片头字幕卡', '电影黑边', '遮幅黑条', 'Boss登场特效'],
  },
  events: ['level.start', 'spawn.enemy', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 4.8,
  elemental: true,
  params: {
    barHeight: {
      default: 0.36,
      min: 0.18,
      max: 0.5,
      about: 'Height of each cinema letterbox bar as a share of half the screen: 0.18 is a slim frame, 0.50 closes to a tight theatrical slit.',
    },
    closeSpeed: {
      default: 0.15,
      min: 0.08,
      max: 0.32,
      about: 'Share of the duration the cinema bars take to slam in: 0.08 snaps shut instantly, 0.32 draws out a heavy theatrical close.',
    },
    easeCurve: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Sharpness of the bar slam and retraction curve: 1 moves at an even pace, 5 snaps in hard with a brief overshoot.',
    },
    sigilSize: {
      default: 1.35,
      min: 0.7,
      max: 2.2,
      about: 'Height radius of the central winged boss sigil crest in units.',
    },
    slashLength: {
      default: 3.9,
      min: 1.8,
      max: 5.2,
      about: 'Length of the diagonal sigil slash cutting across the framed card, in units.',
    },
    slashAngle: {
      default: 0.28,
      min: -0.6,
      max: 0.6,
      about: 'Tilt of the sigil slash in radians: positive tilts up to the right, negative down to the right, 0 cuts level across.',
    },
    crackCount: {
      default: 6,
      min: 2,
      max: 8,
      about: 'Number of jagged fracture lines tearing outward from the sigil impact; rounded to a whole number.',
    },
    crackReach: {
      default: 2.75,
      min: 1.2,
      max: 3.8,
      about: 'How far the branching fracture lines tear outward across the strip, in units.',
    },
    sparks: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Impact sparks bursting along the diagonal slash; 0 for none.',
    },
    debris: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Angular shards sheared off the cracked sigil; 0 for none.',
    },
  },
  variants: {
    crimson: {
      about: 'A dread crimson reveal: deep blood-red bars, blazing scarlet slash, taller frame and heavier fractures.',
      colors: ['#ff2a3c', '#5e0814', '#ffb84d'],
      params: { barHeight: 0.42, crackCount: 8, crackReach: 3.1, slashLength: 4.2 },
      shake: 1.5,
    },
    widescreen: {
      about: 'A sleek widescreen sting: tall, fast-snapping bars framing a compact emblem with debris switched off.',
      speed: 1.35,
      params: { barHeight: 0.46, closeSpeed: 0.1, easeCurve: 4.8, sigilSize: 1.0, debris: 0 },
      parts: { debris: { off: true } },
    },
    obsidian: {
      about: 'A shadowed void entrance: violet-cyan heraldry, inverted downward slash and slow ominous framing.',
      colors: ['#9d6bff', '#26104a', '#5ef2ff'],
      speed: 0.8,
      params: { slashAngle: -0.42, closeSpeed: 0.28, easeCurve: 2, sigilSize: 1.7 },
      parts: { flash: { off: true } },
    },
    golden: {
      about: 'A regal champion reveal: radiant gold and amber heraldry with a wide slash and a rich spray of sparks.',
      colors: ['#ffd24a', '#9c4b0e', '#fff099'],
      params: { barHeight: 0.24, sigilSize: 1.6, sparks: 38, crackCount: 4 },
    },
    minimal: {
      about: 'A clean, sharp title cue: slim bars and a level sigil slash with cracks, sparks and debris turned off.',
      params: { barHeight: 0.2, slashAngle: 0, sparks: 0, debris: 0 },
      parts: { cracks: { off: true }, sparks: { off: true }, debris: { off: true }, flash: { off: true } },
    },
  },
  source: 'boss-intro-title-card/vessarak-letterbox-iris',
  build(fx) {
    buildCard(fx, false);
  },
  reduced(fx) {
    buildCard(fx, true);
  },
});
