import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { comboBar, comboSlash, comboStreaks } from '../../shapes/combo-plate.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'size' | 'word' | 'slam' | 'ring' | 'sparks' | 'scatter' | 'streaks' | 'tilt';

const DURATION = 1.08;
const SLAM_DUR = 0.1;
const HOLD_END = 0.86;
const CLOSE_END = 1.0;
const WORD_CLOSE_END = 0.96;
const RING_ROOM = 1.2;
const WORDS = ['', 'HITS', 'COMBO', 'CHAIN', 'MAX'] as const;

/** Compute the previous count's characters so the old digits can shatter outward on each combo step. */
function previousChars(label: string): string[] {
  const clean = label.trim() || '12';
  const match = /\d+/.exec(clean);
  let prev = clean;
  if (match) {
    const num = Number.parseInt(match[0], 10);
    if (Number.isFinite(num) && num > 1) {
      prev = clean.slice(0, match.index) + String(num - 1) + clean.slice(match.index + match[0].length);
    }
  }
  const chars = Array.from(prev).filter((ch) => ch !== ' ');
  return chars.slice(0, 4);
}

/**
 * Shared builder for full and reduced-motion (`calm`) combo counters.
 * Draw order keeps the count 100% legible on every frame:
 *   1. Soft heat aura, radial arcade streaks, expanding ring and burst sparks strictly BEHIND the text.
 *   2. Previous count's digits shattering clearly outward and arcing down under game gravity and wind.
 *   3. Crisp slanted divider bar, bold slamming combo count and sub-word underneath on top.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  // Higher counts passed via `intensity` grow larger and escalate from the theme's primary role into gold.
  const S = fx.p.size * (0.72 + 0.28 * Math.sqrt(fx.intensity));
  const n = fx.intensity;
  const slamMult = fx.p.slam;
  const tilt = fx.p.tilt;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const escalated = fx.intensity >= 1.45;
  const mainRole: Role = escalated ? 'gold' : 'primary';
  const subRole: Role = 'secondary';
  const accentRole: Role = 'accent';

  const displayLabel = fx.label.trim() || '12';
  const wordIdx = Math.max(0, Math.min(WORDS.length - 1, Math.round(fx.p.word)));
  const subWord = WORDS[wordIdx] ?? 'HITS';

  const closeCurve = (age: number, end: number): number => {
    if (age <= HOLD_END) return 1;
    if (age >= end) return 0;
    return 1 - ease.in((age - HOLD_END) / (end - HOLD_END));
  };

  // Subtle post-slam impact tremor over 0.08..0.24 s (omitted in reduced motion).
  const shakeSign = fx.rand.sign();
  const slamTremor = (age: number): readonly [number, number] => {
    if (calm) return [0, 0];
    const dt = age - SLAM_DUR * 0.75;
    if (dt < 0 || dt > 0.16) return [0, 0];
    const amp = 0.06 * S * Math.max(0.4, slamMult - 0.8) * Math.exp(-dt * 26);
    return [Math.sin(dt * 85) * amp * shakeSign, Math.cos(dt * 68) * amp * 0.75];
  };

  // ---- 1. Backing burst: soft glow, radial arcade streaks, impact ring & burst sparks BEHIND text ----
  if (soft) {
    fx.shape(glow, {
      name: 'burst', at: 0.04, dur: 0.56, pos: [0, 0.08 * S],
      size: ramp(1.08 * S, 1.72 * S, ease.outCubic), color: subRole, color2: accentRole, glow: 0.92,
      alpha: keys([0, 0], [0.14, escalated ? 0.82 : 0.68], [1, 0]),
      p: { radius: 0.88, power: 1.7 },
    });
  }

  if (!calm) {
    fx.shape(comboStreaks, {
      name: 'burst', at: 0.05, dur: 0.36, pos: [0, 0.1 * S],
      size: ramp(1.05 * S, 1.78 * S, ease.outExpo), rot: tilt,
      color: accentRole, color2: mainRole, color3: subRole, glow: 0.88,
      alpha: soft ? fall(0.32, ease.out) : keys([0, 1], [0.76, 1], [1, 0]),
      p: {
        streaks: Math.round(fx.p.streaks),
        inner: ramp(0.28, 0.56, ease.outCubic),
        outer: 0.86,
        width: 0.27,
        shrink: keys([0, 0.48], [0.22, 1], [0.7, 0.85], [1, 0]),
      },
    });
  }

  const ringR = fx.p.ring * S;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: 0.06, dur: calm ? 0.4 : 0.34, pos: [0, 0.08 * S],
      size: ringR, color: accentRole, color2: mainRole, glow: 0,
      p: { radius: ramp(0.26, 0.86, ease.outCubic), width: ramp(0.2, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: 0.06, dur: calm ? 0.42 : 0.34, pos: [0, 0.08 * S],
      size: ringR * RING_ROOM, color: accentRole, color2: mainRole, glow: 0.88,
      alpha: fall(0.24, ease.out),
      p: {
        radius: ramp(0.22 / RING_ROOM, 0.88 / RING_ROOM, ease.outCubic),
        width: ramp(0.17 / RING_ROOM, 0.024 / RING_ROOM, ease.out),
        bloom: 0.75,
      },
    });
  }

  // Energetic sparks and twinkling flares bursting from behind the slamming count (real gravity).
  if (fx.p.sparks >= 1) {
    const sparkCount = Math.round(fx.p.sparks * n);
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.06, count: sparkCount, emit: 0.03,
      life: [0.24, 0.46], from: { shape: 'ring', r: 0.68 * S, at: [0, 0.08 * S] },
      speed: calm ? [1.2 * S, 2.4 * S] : [2.8 * S, 5.2 * S],
      drag: 4.0, gravity: (calm ? 2.5 : 6.2) * S,
      size: [0.05 * S, 0.084 * S], aspect: [2.2, 4.0], sizeOver: fall(0.32),
      alphaOver: fall(0.45), color: [accentRole, mainRole, subRole], glow: 1,
    });

    const flareCount = Math.max(2, Math.round(fx.p.sparks * 0.45 * n));
    fx.sprites({
      name: 'sparks', sprite: 'flare', at: 0.08, count: flareCount, emit: 0.05,
      life: [0.28, 0.48], from: { shape: 'ring', r: 0.74 * S, at: [0, 0.08 * S] },
      speed: calm ? [0.75 * S, 1.6 * S] : [1.5 * S, 2.9 * S],
      drag: 3.3, gravity: -1.2 * S,
      size: [0.1 * S, 0.17 * S], sizeOver: bump(0.25),
      rot: [0, 1.57], spin: [-4, 4], alphaOver: fade(0.08, 0.42),
      color: [accentRole, mainRole], glow: 0.95,
    });
  }

  // ---- 2. Previous count's digits shattering visibly outward past the new slamming count ----
  const scatterScale = fx.p.scatter;
  if (!calm && scatterScale > 0.05) {
    const oldDigits = previousChars(displayLabel);
    const count = oldDigits.length;
    const scatterDur = 0.34;
    for (let i = 0; i < count; i += 1) {
      const ch = oldDigits[i];
      if (ch) {
        const span = count > 1 ? (i / (count - 1) - 0.5) : 0;
        const baseX = span * 0.62 * S;
        // Fan old digits cleanly outward (left digits left/up-left, centre up, right digits right/up-right).
        const ang = (span < -0.1 ? Math.PI - 0.45 : span > 0.1 ? 0.45 : Math.PI / 2) + fx.rand.range(-0.28, 0.28);
        const speed = fx.rand.range(3.2, 4.6) * S * scatterScale;
        const vx = Math.cos(ang) * speed;
        const vy = Math.sin(ang) * speed;
        const spin = (span === 0 ? fx.rand.sign() : Math.sign(span)) * fx.rand.range(3.0, 5.5);
        const g = 6.4 * S * fx.look.gravity;
        const wind = fx.look.wind;

        fx.text({
          name: 'scatter', text: ch, at: 0.04, dur: scatterDur, color: accentRole,
          pos: (u) => {
            const t = u * scatterDur;
            const d = (1 - Math.exp(-1.9 * t)) / 1.9;
            return [
              baseX + vx * d + 0.5 * wind * t * t,
              0.16 * S + vy * d - 0.5 * g * t * t,
            ];
          },
          size: (u) => 0.72 * S * (flat ? keys([0, 0.96], [0.6, 0.72], [0.92, 0.38], [1, 0])(u) : ramp(0.96, 0.56, ease.out)(u)),
          rot: (u) => tilt + spin * u * scatterDur,
          alpha: flat ? keys([0, 0.94], [0.82, 0.88], [1, 0]) : keys([0, 0.92], [0.48, 0.78], [1, 0]),
        });
      }
    }
  }

  // ---- 3. Slanted HUD energy banner, nameplate, bold slamming combo count and crisp sub-word ----
  fx.shape(comboSlash, {
    name: 'bar', at: 0.04, dur: CLOSE_END - 0.04,
    pos: (u) => {
      const age = 0.04 + u * (CLOSE_END - 0.04);
      const [tx, ty] = slamTremor(age);
      return [tx, 0.15 * S + ty];
    },
    size: [1.72 * S, 0.56 * S], rot: tilt,
    color: subRole, color2: accentRole, color3: mainRole, glow: 0.36,
    alpha: soft
      ? (u) => {
        const age = 0.04 + u * (CLOSE_END - 0.04);
        return 0.68 * Math.min(1, (age - 0.04) / 0.06) * closeCurve(age, CLOSE_END);
      }
      : keys([0, 0.95], [0.96, 0.95], [1, 0]),
    p: {
      length: 0.84,
      height: 0.52,
      shrink: (u) => {
        const age = 0.04 + u * (CLOSE_END - 0.04);
        const intro = calm
          ? ease.outCubic(Math.min(1, (age - 0.04) / 0.12))
          : ease.outBack(Math.min(1, (age - 0.04) / 0.1));
        return Math.min(1.06, intro) * closeCurve(age, CLOSE_END);
      },
    },
  });

  fx.shape(comboBar, {
    name: 'bar', at: 0.04, dur: WORD_CLOSE_END - 0.04,
    pos: (u) => {
      const age = 0.04 + u * (WORD_CLOSE_END - 0.04);
      const [tx, ty] = slamTremor(age);
      return [tx, -0.52 * S + ty];
    },
    size: [1.26 * S, 0.4 * S], rot: tilt,
    color: subRole, color2: accentRole, color3: mainRole, glow: 0.34,
    alpha: soft
      ? (u) => {
        const age = 0.04 + u * (WORD_CLOSE_END - 0.04);
        return 0.88 * Math.min(1, (age - 0.04) / 0.06) * closeCurve(age, WORD_CLOSE_END);
      }
      : keys([0, 0.95], [0.96, 0.95], [1, 0]),
    p: {
      length: 0.82,
      height: 0.66,
      shrink: (u) => {
        const age = 0.04 + u * (WORD_CLOSE_END - 0.04);
        const intro = ease.outBack(Math.min(1, (age - 0.04) / 0.1));
        return Math.min(1.06, intro) * closeCurve(age, WORD_CLOSE_END);
      },
    },
  });

  // Main combo count: slams in from `slam` (1.6x) to full size in 0.1 s, holds ~0.8 s, then fades/shrinks cleanly.
  const baseTextSize = 1.08 * S;
  const slamSpin = fx.rand.sign() * 0.16;
  fx.text({
    name: 'number', text: displayLabel, at: 0, dur: CLOSE_END, color: mainRole,
    pos: (u) => {
      const age = u * CLOSE_END;
      const [tx, ty] = slamTremor(age);
      const drop = !calm && age < SLAM_DUR ? 0.14 * S * (1 - ease.outCubic(age / SLAM_DUR)) : 0;
      return [tx, 0.18 * S + ty + drop];
    },
    size: (u) => {
      const age = u * CLOSE_END;
      const cl = closeCurve(age, CLOSE_END);
      if (calm) {
        const intro = 0.72 + 0.28 * ease.outCubic(Math.min(1, age / 0.12));
        return baseTextSize * intro * (flat ? cl : 1);
      }
      if (age < SLAM_DUR) {
        const f = ease.outCubic(age / SLAM_DUR);
        return baseTextSize * (slamMult + (0.94 - slamMult) * f);
      }
      const dt = age - SLAM_DUR;
      const rebound = 1 - 0.06 * Math.exp(-dt * 18) * Math.cos(dt * 32);
      return baseTextSize * rebound * (flat ? cl : 1);
    },
    rot: (u) => {
      const age = u * CLOSE_END;
      if (calm) return tilt;
      if (age < SLAM_DUR) return tilt + slamSpin * (1 - ease.outCubic(age / SLAM_DUR));
      const dt = age - SLAM_DUR;
      return tilt - slamSpin * 0.25 * Math.exp(-dt * 20) * Math.sin(dt * 36);
    },
    alpha: soft
      ? (u) => {
        const age = u * CLOSE_END;
        return Math.min(1, 0.45 + 0.55 * (age / 0.05)) * closeCurve(age, CLOSE_END);
      }
      : keys([0, 1], [0.96, 1], [1, 0]),
  });

  // Smaller sub-word ('HITS' / 'COMBO' / 'CHAIN' / 'MAX') sitting crisply centred on the slanted HUD nameplate.
  if (subWord !== '') {
    const wordSize = 0.42 * S;
    fx.text({
      name: 'word', text: subWord, at: 0.05, dur: WORD_CLOSE_END - 0.05, color: accentRole,
      pos: (u) => {
        const age = 0.05 + u * (WORD_CLOSE_END - 0.05);
        const [tx, ty] = slamTremor(age);
        const slide = !calm ? -0.08 * S * (1 - ease.outCubic(Math.min(1, (age - 0.05) / 0.1))) : 0;
        return [tx, -0.54 * S + ty + slide];
      },
      size: (u) => {
        const age = 0.05 + u * (WORD_CLOSE_END - 0.05);
        const intro = ease.outBack(Math.min(1, (age - 0.05) / 0.1));
        const cl = closeCurve(age, WORD_CLOSE_END);
        return wordSize * Math.min(1.08, intro) * (flat ? cl : 1);
      },
      rot: tilt,
      alpha: soft
        ? (u) => {
          const age = 0.05 + u * (WORD_CLOSE_END - 0.05);
          return Math.min(1, (age - 0.05) / 0.07) * closeCurve(age, WORD_CLOSE_END);
        }
        : keys([0, 1], [0.96, 1], [1, 0]),
    });
  }

  // ---- 4. Light, punchy feel & escalating sound ----
  fx.light({
    name: 'burst', at: 0.05, dur: 0.36, pos: [0, 0.08 * S], color: mainRole,
    radius: 3.6 * S, intensity: keys([0, 0], [0.14, escalated ? 2.1 : 1.4], [1, 0]),
  });
  if (!calm) {
    fx.feel({
      at: 0.08,
      shake: Math.min(0.35, 0.12 * (0.7 + 0.3 * slamMult)),
      zoom: 0.022 * Math.min(1.5, slamMult / 1.4),
      hitstop: escalated ? 30 : 0,
    });
  }
  const pitch = Math.min(1.75, 0.92 + 0.22 * (fx.intensity - 1));
  fx.sound('pop', { at: 0.04, pitch: pitch * 0.9, volume: 0.72 });
  fx.sound('coin', { at: 0.07, pitch, volume: escalated ? 0.95 : 0.75 });
  if (escalated) fx.sound('sparkle', { at: 0.09, pitch: pitch * 1.1, volume: 0.75 });
}

export default defineEffect({
  id: 'text.combo-counter',
  title: 'Combo counter',
  category: 'text',
  kind: 'hud',
  objects: [],
  use: 'A hit combo increments: the count slams down with a ring, burst streaks and scattering old digits over a smaller HITS label, escalating in size and gold tone with intensity. Play it at the HUD or target spot with text set to the count.',
  find: {
    en: ['combo counter', 'hit counter', 'combo number', 'combo', 'hits', 'chain counter', 'streak counter', 'arcade combo'],
    zh: ['连击数', '连击计数', '连击数字', '连击特效', '打击数'],
  },
  events: ['combo'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  // Holds size 1.75, ring 2.2 and scatter 1.8 together.
  extentMax: 5.2,
  center: [0, 0.05],
  elemental: true,
  needs: ['text'],
  params: {
    size: { default: 1, min: 0.55, max: 1.75, about: 'Overall scale of the combo count, sub-word, impact ring and burst.' },
    word: { default: 1, min: 0, max: 4, about: 'Label word under the count (rounded): 0 turns it off, 1 HITS, 2 COMBO, 3 CHAIN, 4 MAX.' },
    slam: { default: 1.6, min: 1.1, max: 2.3, about: 'Starting size multiplier the count slams down from over the first 0.1 s.' },
    ring: { default: 1.45, min: 0.75, max: 2.2, about: 'Radius of the impact ring bursting from behind the count at size 1, in units.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Number of sparks and twinkling flares bursting out behind the slamming count; 0 leaves out the sparks.' },
    scatter: { default: 1, min: 0, max: 1.8, about: 'How far the previous count digits shatter outward as the new count slams in; 0 turns them off.' },
    streaks: { default: 10, min: 4, max: 16, about: 'Number of radial arcade impact streaks flaring behind the count; rounded to a whole number.' },
    tilt: { default: -0.07, min: -0.25, max: 0.25, about: 'Resting slant angle of the combo counter in radians; negative leans upward to the right.' },
  },
  variants: {
    fever: {
      about: 'A high-tier golden fever combo: larger blazing gold count over MAX with heavy sparks, streaks and shake.',
      colors: ['#ffd84a', '#ff7a00', '#fff8cc'],
      intensity: 1.8, shake: 1.5,
      params: { size: 1.2, word: 4, slam: 2.0, sparks: 26, streaks: 14 },
    },
    arcade: {
      about: 'A neon cyan-and-magenta arcade chain: brisk slant over CHAIN with bold slam and diamond flares.',
      colors: ['#38f2ff', '#ff2d95', '#e8ffff'],
      shapes: { flare: 'diamond' },
      params: { word: 3, slam: 1.9, tilt: -0.14, sparks: 20 },
    },
    fighting: {
      about: 'A fighting-game COMBO counter: fiery crimson slam with wide ring, flying old digits and heavy jolt.',
      colors: ['#ff4b2b', '#8f1200', '#ffe066'],
      shake: 1.6,
      params: { word: 2, slam: 2.1, scatter: 1.5, streaks: 14, ring: 1.8 },
    },
    minimal: {
      about: 'A clean HUD hit counter: compact upright number with no sub-word, no nameplate and no burst streaks.',
      params: { size: 0.85, word: 0, slam: 1.3, sparks: 6, tilt: 0 },
      parts: { bar: { off: true }, burst: { off: true } },
    },
    hyper: {
      about: 'An electric violet overdrive counter: fast-paced rightward lean with wide ring and dense sparks.',
      colors: ['#c06bff', '#5b14ff', '#f3e5ff'],
      speed: 1.25,
      params: { size: 1.15, word: 3, ring: 2.0, sparks: 28, scatter: 1.5, tilt: 0.14 },
    },
    pastel: {
      about: 'A soft pastel counter that swells on each gain: gentle pink-and-mint number with no burst, ring, sparks or scattering digits and no sound.',
      colors: ['#ffb7d5', '#a8e6ff', '#dcc6ff', '#fff3bf'],
      sounds: { pop: false, coin: false },
      shake: 0, zoom: 0, hitstop: 0, glow: 0.9, speed: 0.9,
      params: { size: 1.05, word: 1, slam: 2.3, sparks: 0, scatter: 0, tilt: 0 },
      parts: { burst: { off: true }, ring: { off: true }, scatter: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
