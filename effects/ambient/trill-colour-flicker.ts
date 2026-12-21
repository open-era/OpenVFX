import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { luteResonator, throatResonance, trillWaveBand } from '../../shapes/ambient-trill-colour-flicker.ts';

type Params =
  | 'trillRate'
  | 'tintGap'
  | 'shimmerWidth'
  | 'throatScale'
  | 'luteScale'
  | 'waveAmp'
  | 'hallMotes'
  | 'stringSparks';

/** One breath: 5/3 s is an exact whole number of frames at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 5 / 3;
const RELEASE = 0.55;
const ATTACK = 0.22;
const TWO_PI = Math.PI * 2;
const UP = Math.PI / 2;

/** Clean solid collapse over release: slight swell then brisk shrink to 0 so flat/pixel themes never ghost. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.68)));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { trillRate: rate, tintGap: gap, shimmerWidth: shimmerW, throatScale: throatS,
    luteScale: luteS, waveAmp: amp, hallMotes: motes, stringSparks: sparks } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const moteChunk = Math.min(chunk, 1.15);

  // Whole number of trill cycles per PERIOD so the sustained loop joins without any jump!
  // Default trillRate 1.8 -> 3 cycles/period so half-period frames visibly flip between the two tints!
  const cycles = Math.max(1, Math.round(rate * PERIOD));
  const effCycles = calm ? Math.max(1, Math.round(cycles * 0.5)) : cycles;
  const halfGap = gap * 0.5;
  const throatX = -halfGap;
  const luteX = halfGap;
  // The resonator sits farther into the hall than the voice. The bridge follows that slope.
  const slope = 0.32;
  const bridgeNormal = [slope, 0, 1] as const;
  const stringZ = -luteX * slope;

  // Shared phase: throat mixes c0->c1 while luteResonator mixes c1->c0, so the two tints always trade places in counter-phase!
  const trillPhase = (u: number): number => 0.5 - 0.5 * Math.cos(u * effCycles * TWO_PI);
  const swellCurve = (u: number): number => 0.5 + 0.5 * Math.sin(u * effCycles * TWO_PI);
  const closeAlpha = flat ? keys([0, 1], [0.8, 1], [0.84, 0]) : fall(0.12, ease.in);

  const throatQuad = throatS * 1.32 * (0.92 + 0.08 * k);
  const luteQuad = luteS * 1.38 * (0.92 + 0.08 * k);
  const bandW = Math.max(gap * 1.32, 1.55) * (0.94 + 0.06 * k);
  const bandH = Math.max(shimmerW * 1.36, 0.85) * (0.94 + 0.06 * k);
  const normAmp = Math.min(0.32, Math.max(0.06, amp / Math.max(bandH * 0.95, 0.45)));
  const normBandH = Math.min(0.24, Math.max(0.075, (shimmerW * 0.165) / Math.max(bandH * 0.78, 0.35)));

  // ---- 1. Soft hall resonance bloom cradling the voice and lute (soft themes only, inside shimmerBridge part)
  if (soft) {
    fx.shape(glow, {
      name: 'shimmerBridge',
      dur: PERIOD,
      pos: [0, 0, -0.15 * shimmerW], facing: bridgeNormal,
      size: [bandW * 1.06, bandH * 1.16],
      color: 'primary',
      color2: 'secondary',
      glow: 0.72,
      alpha: (u) => 0.28 * (0.85 + 0.15 * Math.sin(u * effCycles * TWO_PI)),
      p: { power: 2.0 },
      close: { size: closeIn, alpha: fall(0, ease.in) },
    });
  }

  // ---- 2. Layered two-tint acoustic shimmer curtain bridging the bard's throat and the lute strings
  fx.shape(trillWaveBand, {
    name: 'shimmerBridge',
    dur: PERIOD,
    pos: [0, 0, 0], facing: bridgeNormal,
    size: [bandW, bandH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.65 : 0.14,
    alpha: 1,
    p: {
      phase: (u) => u * effCycles * TWO_PI,
      waveAmp: calm ? normAmp * 0.65 : normAmp,
      bandHalfH: normBandH,
      close: 0,
    },
    close: {
      size: closeIn,
      alpha: closeAlpha,
    },
  });

  // ---- 3. Bard's glowing vocal resonance swell & cupped acoustic breath arcs (left side)
  fx.shape(throatResonance, {
    name: 'throatSwell',
    dur: PERIOD,
    facing: 'upright',
    pos: (u) => [throatX, calm ? 0 : 0.045 * Math.sin(u * TWO_PI), -slope * throatX],
    size: throatQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.68 : 0.15,
    alpha: 1,
    p: {
      trill: trillPhase,
      swell: calm ? 0.45 : swellCurve,
      close: 0,
    },
    close: {
      size: closeIn,
      alpha: closeAlpha,
    },
  });

  // ---- 4. Hollow pear-body lute rosette soundhole & three plucked vibrating strings trading tints (right side)
  for (const strings of [0, 1]) {
    fx.shape(luteResonator, {
      name: 'luteStrings',
      dur: PERIOD,
      facing: 'upright',
      pos: (u) => [luteX, calm ? 0 : -0.045 * Math.sin(u * TWO_PI), stringZ - (1 - strings) * luteQuad * 0.08],
      size: luteQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: strings ? 0 : soft ? 0.62 : 0.14,
      alpha: 1,
      p: {
        strings,
        trill: trillPhase,
        pluck: calm ? 0.25 : (u) => (u * effCycles * 2) % 1,
        close: 0,
      },
      close: {
        size: closeIn,
        alpha: closeAlpha,
      },
    });
  }

  // ---- 5. Twin outer harmonic melody arches framing above and below the shimmer curtain
  const ribW = Math.min(0.14, Math.max(0.05, shimmerW * 0.095)) * Math.min(chunk, 1.25);
  const ribCloseSize = keys([0, 1], [0.55, 0.22], [0.76, 0]);
  const ribCloseAlpha = flat ? keys([0, 1], [0.72, 1], [0.78, 0]) : keys([0, 1], [0.68, 0.35], [0.8, 0]);
  const ribAmp = calm ? amp * 0.65 : amp * 1.25;
  const ribTaper = (s: number): number => Math.sin(s * Math.PI);
  const twist = fx.rand.next() * TWO_PI;
  const braid = (s: number, u: number) => Math.sin(s * Math.PI) *
    (0.26 * shimmerW + 0.45 * ribAmp * Math.cos((s - u * effCycles) * TWO_PI + twist));

  fx.ribbon({
    name: 'trillArcs',
    dur: PERIOD,
    path: (s, u) => {
      const x = (s * 2 - 1) * halfGap * 0.96;
      const arch = Math.sin(s * Math.PI);
      const y = arch * (shimmerW * 0.46 + ribAmp * (0.45 + 0.55 * Math.sin(s * Math.PI * 2 - u * effCycles * TWO_PI)));
      return [x, y, -slope * x + braid(s, u)];
    },
    width: ribW,
    segments: 22,
    taper: ribTaper,
    color: ['primary', 'accent'],
    glow: soft ? 0.85 : 0.2,
    alpha: flat ? 0.96 : 0.86,
    close: { size: ribCloseSize, alpha: ribCloseAlpha },
  });

  if (!calm) {
    fx.ribbon({
      name: 'trillArcs',
      dur: PERIOD,
      path: (s, u) => {
        const x = (1 - s * 2) * halfGap * 0.96;
        const arch = Math.sin(s * Math.PI);
        const y = -arch * (shimmerW * 0.46 + ribAmp * (0.45 + 0.55 * Math.sin(s * Math.PI * 2 - u * effCycles * TWO_PI + 1.2)));
        return [x, y, -slope * x - braid(s, u)];
      },
      width: ribW * 0.92,
      segments: 22,
      taper: ribTaper,
      color: ['secondary', 'core'],
      glow: soft ? 0.85 : 0.2,
      alpha: flat ? 0.94 : 0.84,
      close: { size: ribCloseSize, alpha: ribCloseAlpha },
    });
  }

  // ---- 6. Dainty buoyant hall motes lifting gracefully upward above the shimmer bridge (real upward buoyancy force!)
  const moteSizeOver = pix ? keys([0, 1], [0.62, 1], [0.8, 0]) : keys([0, 0.3], [0.18, 1], [0.72, 0.65], [1, 0]);
  if (motes > 0) {
    const moteRate = Math.max(1, (motes / PERIOD) * (calm ? 0.55 : 1) * fx.intensity);
    fx.sprites({
      name: 'hallMotes',
      sprite: 'mote',
      dur: PERIOD,
      rate: moteRate,
      depthOffset: p => -slope * p.x + (p.r[3]! - 0.5) * shimmerW * (0.3 + p.u),
      life: [0.24, 0.42],
      from: { shape: 'box', w: gap * 1.15, h: shimmerW * 0.32, at: [0, shimmerW * 0.34] },
      dir: UP,
      spread: 0.95,
      speed: [0.28, 0.72],
      gravity: -2.2,
      drag: 1.35,
      size: [0.055 * moteChunk, 0.105 * moteChunk],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.14, 0.36),
      color: ['primary', 'secondary', 'accent'],
      glow: 0.92,
    });
  }

  // ---- 7. Fine acoustic sparkles shaken off the plucked lute bridge and settling gently downward (real gravity + floor!)
  if (sparks > 0) {
    const sparkRate = Math.max(1, (sparks / PERIOD) * (calm ? 0.5 : 1) * fx.intensity);
    fx.sprites({
      name: 'stringSparks',
      sprite: 'spark',
      dur: PERIOD,
      rate: sparkRate,
      depthOffset: p => stringZ + (p.r[3]! - 0.5) * luteS * p.u,
      life: [0.22, 0.4],
      from: { shape: 'disc', r: luteS * 0.32, at: [luteX, -luteS * 0.18] },
      dir: -UP,
      spread: 1.25,
      speed: [0.24, 0.68],
      gravity: 2.7,
      drag: 1.1,
      size: [0.052 * moteChunk, 0.098 * moteChunk],
      sizeOver: moteSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.34),
      color: ['accent', 'secondary', 'core'],
      glow: 0.95,
    });
  }

  // ---- 8. Warm alternating hall light & musical chord audio
  fx.light({
    name: 'light',
    dur: PERIOD,
    pos: [0, 0],
    color: 'primary',
    intensity: (u) => 0.95 + 0.25 * Math.sin(u * effCycles * TWO_PI),
    radius: gap * 1.35 + 1.1,
    close: { alpha: fall(0, ease.in) },
  });

  fx.sound('heal', { at: 0.02, volume: 0.42, pitch: 0.94 + 0.08 * rate });
  fx.sound('sparkle', { at: 0.06, volume: 0.36, pitch: 1.05 + 0.06 * rate });
  fx.sound('sweep', { when: 'stop', at: 0.02, volume: 0.28, pitch: 0.92 });
}

export default defineEffect({
  id: 'ambient.trill-colour-flicker',
  title: 'Trill Colour Flicker',
  category: 'ambient',
  kind: 'cord',
  objects: ['luteStrings'],
  source: 'trill-colour-flicker/hollow-lute-trill-throat',
  use: 'A bard vocal swell and a plucked hollow lute rosette trade two shimmering tints across a braided acoustic bridge while a note is held; stop to soften cleanly into the hall.',
  find: {
    en: [
      'trill',
      'colour flicker',
      'bard song',
      'lute strings',
      'musical shimmer',
      'vocal resonance',
      'sound magic',
      'sustained chord',
    ],
    zh: ['颤音', '色光闪烁', '吟游诗人', '鲁特琴', '声乐微光', '音律魔法', '持续和弦'],
  },
  events: ['buff.luck', 'charge.gather', 'ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 2.45,
  center: [0, 0],
  // At tintGap 2.5, luteScale 1.5, throatScale 1.45, shimmerWidth 1.6, waveAmp 0.7 and motes/sparks maxed, all parts stay within 4.1 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    trillRate: {
      default: 1.8,
      min: 0.9,
      max: 4.5,
      about: 'Speed of the musical colour-swapping trill between the singer throat and plucked lute strings, in cycles per second.',
    },
    tintGap: {
      default: 1.75,
      min: 0.85,
      max: 2.5,
      about: 'Horizontal separation between the glowing vocal throat swell and the hollow lute soundhole, in units.',
    },
    shimmerWidth: {
      default: 1.0,
      min: 0.4,
      max: 1.6,
      about: 'Vertical breadth of the layered two-tint acoustic shimmer curtain bridging voice and lute, in units.',
    },
    throatScale: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'Size of the resonant vocal swell core and cupped acoustic breath rings, in units.',
    },
    luteScale: {
      default: 1.05,
      min: 0.55,
      max: 1.5,
      about: 'Size of the hollow carved lute rosette soundhole and vibrating plucked strings, in units.',
    },
    waveAmp: {
      default: 0.36,
      min: 0.12,
      max: 0.7,
      about: 'Vertical wave amplitude of the travelling trill bands and outer harmonic melody arches, in units.',
    },
    hallMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Buoyant luminous hall motes rising from the held musical chord; 0 for none.',
    },
    stringSparks: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Acoustic sparkles shaken off the vibrating lute strings and drifting downward; 0 for none.',
    },
  },
  variants: {
    rosewoodHall: {
      about: 'Warm rose-and-teal chamber ballad: luminous rose throat resonance trading tints with a teal lute rosette and soft golden crests.',
      colors: ['#ff5c8a', '#1fd6c1', '#ffd68a', '#fff6f0'],
      params: { shimmerWidth: 1.2, hallMotes: 20, trillRate: 1.8 },
    },
    gildedChoir: {
      about: 'Grand cathedral resonance: wide amber-and-sapphire trill across a broad span with tall weaving melody arches and dense rising motes.',
      colors: ['#ffbe3b', '#3b7bff', '#ff85d0', '#ffffff'],
      params: { tintGap: 2.25, shimmerWidth: 1.4, waveAmp: 0.58, hallMotes: 28, throatScale: 1.22 },
    },
    whisperLute: {
      about: 'Intimate quiet hall hum: close spacing and slow lavender-and-seafoam shimmer with slender band, no rising motes and no melody arches.',
      colors: ['#b88cff', '#66e0c2', '#e8dcff', '#ffffff'],
      params: { trillRate: 1.1, tintGap: 0.95, shimmerWidth: 0.52, hallMotes: 0 },
      parts: { trillArcs: { off: true } },
    },
    flameDuet: {
      about: 'Spirited tavern trill: brisk crimson-and-cyan harmonic flutter with a large vibrating lute rosette and lively falling string sparkles.',
      colors: ['#ff4538', '#22d4ff', '#ffe252', '#fff7de'],
      params: { trillRate: 4.0, luteScale: 1.38, stringSparks: 24, waveAmp: 0.48 },
      speed: 1.15,
    },
    lingeringBlueFlicker: {
      about: 'A blue light flickers from deep cobalt to ice blue and fades slowly after the note ends.',
      colors: ['#071b81', '#53caff', '#297bff', '#568aff'],
      speed: 0.54,
      glow: 1.85,
      params: { trillRate: 4.5, tintGap: 0.85, throatScale: 1.42, hallMotes: 7, stringSparks: 0 },
      parts: { luteStrings: { off: true }, shimmerBridge: { off: true }, trillArcs: { off: true } },
    },
    braidedBeamGlow: {
      about: 'Intertwined cyan-and-gold energy beams weaving across a bright intersection glow with soft rising sparks.',
      colors: ['#38d9ff', '#ffb338', '#fff5c8', '#ffffff'],
      glow: 1.9,
      intensity: 1.4,
      scale: 1.08,
      params: { tintGap: 2.4, shimmerWidth: 0.56, waveAmp: 0.7, trillRate: 3.0, hallMotes: 14, stringSparks: 0 },
      parts: { throatSwell: { off: true }, luteStrings: { off: true }, trillArcs: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
