import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { pitchBand, pitchPip } from '../../shapes/pitch-bands.ts';

type Param =
  | 'pitch'
  | 'bandCount'
  | 'bandSpread'
  | 'bandLength'
  | 'bandThickness'
  | 'twangAmp'
  | 'twangRate'
  | 'sparkCount'
  | 'moteCount';

/** Total play length in seconds. */
const DURATION = 1.6;
/** Height of the string's resting line. */
const Y_STRING = -1.35;
/** Height of the lowest pitch band above the string line. */
const BAND_LIFT = 0.58;

/** Body, inner highlight and glint roles for the ordinary pitch bands. */
const BAND_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['secondary', 'primary', 'core'],
  ['primary', 'accent', 'core'],
  ['accent', 'secondary', 'core'],
];

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const pitch = clamp01(fx.p.pitch);
  const count = Math.max(4, Math.min(7, Math.round(fx.p.bandCount)));
  const spread = fx.p.bandSpread;
  const bandLen = fx.p.bandLength;
  const bandThick = fx.p.bandThickness;
  const twangAmp = fx.p.twangAmp;
  const twangRate = fx.p.twangRate;
  const sparkCount = Math.max(0, Math.round(fx.p.sparkCount));
  const moteCount = Math.max(0, Math.round(fx.p.moteCount));

  const k = Math.sqrt(fx.intensity);
  const sizeK = 0.9 + 0.1 * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Seed choices: every play bends, spaces and rocks its bands a little differently.
  const phase0 = fx.rand.range(0, TAU);
  const bandJitter: number[] = [];
  const bandSlide: number[] = [];
  const bandPhase: number[] = [];
  for (let i = 0; i < count; i += 1) {
    bandJitter.push(fx.rand.range(0.93, 1.07));
    bandSlide.push(fx.rand.range(-0.15, 0.15));
    bandPhase.push(fx.rand.range(0, TAU));
  }

  const halfSpan = bandLen * 0.78 + 0.32;
  const pegX = halfSpan + 0.05;
  const yBottom = Y_STRING + BAND_LIFT;
  const active = count > 1 ? Math.max(0, Math.min(count - 1, Math.round(pitch * (count - 1)))) : 0;
  const spacing = count > 1 ? spread / (count - 1) : 0;

  // Shared opening / closing curves over a layer's own life.
  const open = (u: number): number => ease.outCubic(clamp01(u / 0.14));
  const shut = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.64) / 0.36));
  const bandSize = (u: number): number => open(u) * shut(u);
  const softFade = (up: number, hold: number) => keys([0, 0], [up, 1], [hold, 1], [0.97, 0]);

  const bandAt = (i: number): number => 0.03 + (count > 1 ? (0.22 * i) / (count - 1) : 0);
  const bandDur = (i: number): number => DURATION - bandAt(i);
  const rungOf = (i: number): number => yBottom + spacing * i;
  const focusOf = (i: number): number => (count > 1 ? 1 - Math.abs(i - active) / (count - 1) : 1);

  const bandHalf = (i: number, u: number): number => {
    const factor = 0.45 + 0.55 * Math.pow(focusOf(i), 1.6);
    return 0.5 * bandLen * factor * (bandJitter[i] ?? 1) * sizeK * bandSize(u);
  };
  const bandHalfThick = (i: number, u: number): number => {
    const emphasis = i === active ? 1.35 : 1;
    return 0.5 * bandThick * emphasis * sizeK * bandSize(u);
  };
  const bandY = (i: number, u: number): number => {
    const rung = rungOf(i);
    const t = u * bandDur(i);
    if (calm) return rung + 0.05 * (1 - ease.outCubic(clamp01(t / 0.3)));
    const rise = ease.outCubic(clamp01(t / 0.3));
    const from = Y_STRING + 0.2;
    const bob = 0.028 * Math.sin(TAU * t * 0.85 + (bandPhase[i] ?? 0)) * rise;
    return lerp(from, rung, rise) + bob;
  };

  // ---- 1. The plucked string (the object): a taut vibrating cord between two bridge pegs (`string`)
  const vibRate = twangRate * (0.78 + 0.44 * pitch) * (calm ? 0.35 : 1);
  const vibAmp = twangAmp * (calm ? 0.28 : 1);
  const wString = 0.095 * sizeK * (flat ? 1.2 : 1);
  fx.ribbon({
    name: 'string', at: 0, dur: DURATION, segments: 40,
    path: (s, u): Vec2 => {
      const x = lerp(-halfSpan, halfSpan, s);
      const env = Math.pow(1 - u, 1.35) * ease.outCubic(clamp01(u / 0.035));
      const mode = (Math.sin(Math.PI * s) + 0.22 * Math.sin(3 * Math.PI * s)) / 0.8;
      const vib = Math.sin(TAU * vibRate * u * DURATION + phase0) * vibAmp * env * mode * sizeK;
      return [x, Y_STRING + vib];
    },
    width: (u) => wString * keys([0, 0], [0.035, 1], [0.7, 0.86], [1, 0])(u),
    taper: (s) => 0.6 + 0.4 * Math.sin(Math.PI * s),
    color: ['primary', 'core', 'primary'],
    alpha: flat ? 1 : softFade(0.05, 0.74),
    glow: 1,
  });

  const pegCurve = keys([0, 0], [0.03, 1], [0.72, 0.92], [1, 0]);
  for (const sign of [-1, 1] as const) {
    fx.shape(disc, {
      name: 'string', at: 0, dur: DURATION,
      pos: [sign * pegX, Y_STRING],
      size: (u) => 0.18 * sizeK * pegCurve(u),
      color: 'secondary', color2: 'primary',
      alpha: flat ? 1 : softFade(0.04, 0.74),
      glow: 0.55,
      p: { radius: 0.66, hole: -0.12, bloom: 0.2 },
    });
  }

  // ---- 2. Coloured pitch bands stacked above the string, glowing widest at the played pitch (`bands`)
  for (let i = 0; i < count; i += 1) {
    const at = bandAt(i);
    const dur = DURATION - at;
    const isActive = i === active;
    const roles = isActive ? (['core', 'accent', 'primary'] as const) : (BAND_ROLES[i % BAND_ROLES.length] ?? BAND_ROLES[0] ?? ['primary', 'accent', 'core']);
    const xOff = (bandSlide[i] ?? 0) * (calm ? 0.5 : 1);
    const seedPhase = (bandPhase[i] ?? 0) / TAU;
    fx.shape(pitchBand, {
      name: 'bands', at, dur,
      pos: (u) => [xOff, bandY(i, u)],
      size: [(u: number): number => bandHalf(i, u), (u: number): number => bandHalfThick(i, u)],
      color: roles[0], color2: roles[1], color3: roles[2],
      alpha: flat ? 1 : softFade(0.07, 0.7),
      glow: isActive ? 0.85 : 0.45,
      p: {
        aspect: (u) => bandHalf(i, u) / Math.max(0.02, bandHalfThick(i, u)),
        hot: isActive ? 1 : 0.15,
        sheen: (u) => (calm ? 0.5 : (u * 1.3 + seedPhase) % 1),
      },
    });
  }

  // ---- 3. Played-pitch marker: a soft halo behind the lit band and bright diamond pips at its ends (`pitchMark`)
  const activeXOff = (bandSlide[active] ?? 0) * (calm ? 0.5 : 1);
  const activeAt = bandAt(active);
  const activeDur = DURATION - activeAt;
  const activeY = (u: number): number => bandY(active, u);
  if (soft) {
    fx.shape(glow, {
      name: 'pitchMark', at: activeAt, dur: activeDur,
      pos: (u) => [activeXOff, activeY(u)],
      size: [(u: number): number => bandHalf(active, u) * 1.7 + 0.18, (u: number): number => bandThick * 2.1 * sizeK * bandSize(u) + 0.05],
      color: 'accent', color2: 'core',
      alpha: keys([0, 0], [0.1, 0.8], [0.68, 0.72], [0.97, 0]),
      glow: 0.75,
      p: { radius: 1, power: 1.8 },
    });
  }
  for (const sign of [-1, 1] as const) {
    fx.shape(pitchPip, {
      name: 'pitchMark', at: activeAt, dur: activeDur,
      pos: (u) => [activeXOff + sign * (bandHalf(active, u) + 0.14 * sizeK * bandSize(u)), activeY(u)],
      size: (u) => 0.125 * sizeK * bandSize(u),
      color: 'accent', color2: 'core',
      alpha: flat ? 1 : softFade(0.1, 0.7),
      glow: 0.9,
      p: { radius: 0.9 },
    });
  }

  // ---- 4. Pluck sparks flung up from the middle of the string and falling back (`sparks`)
  if (sparkCount > 0) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.01, emit: 0.04,
      count: Math.max(1, Math.round(sparkCount * fx.intensity)),
      life: [0.32, 0.78],
      from: { shape: 'point', at: [0, Y_STRING] },
      dir: Math.PI / 2, spread: 1.9,
      speed: calm ? [1.1, 2.2] : [1.8, 3.6],
      drag: 1.7, gravity: 3.2,
      size: [0.06 * sizeK, 0.12 * sizeK],
      aspect: [1.4, 2.4],
      sizeOver: pix ? keys([0, 0.2], [0.2, 1], [0.7, 0.55], [1, 0]) : keys([0, 0.3], [0.22, 1], [0.72, 0.5], [1, 0]),
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 5. Tone motes drifting up off the string through the bands (`motes`)
  if (moteCount > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', at: 0.03, emit: 0.28,
      count: Math.max(1, Math.round(moteCount * fx.intensity)),
      life: [0.7, 1.12],
      from: { shape: 'line', from: [-halfSpan * 0.8, Y_STRING], to: [halfSpan * 0.8, Y_STRING] },
      dir: Math.PI / 2, spread: 0.42,
      speed: calm ? [0.5, 1] : [0.75, 1.65],
      drag: 0.22, gravity: -0.85,
      size: [0.05 * sizeK, 0.095 * sizeK],
      sizeOver: pix ? keys([0, 0.25], [0.2, 1], [0.7, 0.7], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.75, 0.62], [1, 0]),
      alphaOver: pix ? undefined : fade(0.16, 0.4),
      wobble: calm ? undefined : { amp: 0.045, freq: 2.4 },
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  // ---- 6. Pluck chime and a small sparkle as the bands light (`sound`)
  fx.sound('chime', { at: 0, volume: 0.55, pitch: 0.7 + 0.6 * pitch });
  fx.sound('sparkle', { at: 0.12, volume: 0.3, pitch: 1 + 0.3 * pitch });
  if (!calm) fx.feel({ shake: 0.06 * Math.min(1.4, k), at: 0.01 });
}

export default defineEffect({
  id: 'energy.pitch-bands',
  title: 'Pitch Bands',
  category: 'energy',
  kind: 'lamprow',
  objects: ['string'],
  use: 'A plucked string twangs while a ladder of coloured pitch bands flares above it, showing the note that was played; place it over a harp, guitar or any struck string.',
  find: {
    en: ['colored pitch bands', 'pitch bands', 'plucked string', 'string vibration', 'pitch indicator', 'note bands', 'harp string', 'guitar pluck'],
    zh: ['音高色带', '彩色音高条', '拨弦', '琴弦振动', '音高指示'],
  },
  events: ['charge.release', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.15,
  params: {
    pitch: {
      default: 0.55, min: 0, max: 1,
      about: 'Which pitch rung is played: 0 puts the lit band at the bottom of the ladder, 1 at the top, and it quickens the twang.',
    },
    bandCount: {
      default: 6, min: 4, max: 7,
      about: 'Number of coloured bands stacked above the string; rounded to a whole number.',
    },
    bandSpread: {
      default: 2.1, min: 1.8, max: 2.5,
      about: 'Height of the ladder, from the lowest band to the highest, in units.',
    },
    bandLength: {
      default: 2.2, min: 1.1, max: 3,
      about: 'Length of the widest (played) band and of the string it floats over, in units.',
    },
    bandThickness: {
      default: 0.26, min: 0.16, max: 0.34,
      about: 'Thickness of each coloured band, in units.',
    },
    twangAmp: {
      default: 0.24, min: 0.08, max: 0.4,
      about: 'How far the plucked string swings from its resting line, in units.',
    },
    twangRate: {
      default: 3.2, min: 1.6, max: 6,
      about: 'Oscillations of the string per second before the pitch quickens them.',
    },
    sparkCount: {
      default: 14, min: 0, max: 30,
      about: 'Sparks thrown up at the pluck point that fall back down; 0 for none.',
    },
    moteCount: {
      default: 10, min: 0, max: 24,
      about: 'Tone motes drifting up from the string through the bands; 0 for none.',
    },
  },
  variants: {
    highNote: {
      about: 'A high bright note: the top band flares hot over a fast, tight string twang.',
      colors: ['#7df9ff', '#2a6bff', '#ffef8a', '#ffffff'],
      params: { pitch: 0.95, twangRate: 5.5, twangAmp: 0.13, bandSpread: 2.3, sparkCount: 18 },
    },
    deepBass: {
      about: 'A heavy low bass pluck: slow wide twang, thick bands low in the ladder and fewer sparks.',
      colors: ['#ff9f43', '#a1282d', '#ffe066', '#fff6d8'],
      speed: 0.85,
      params: { pitch: 0.04, bandThickness: 0.34, bandLength: 2.9, bandSpread: 1.9, twangAmp: 0.33, twangRate: 1.8, sparkCount: 6, moteCount: 5 },
    },
    fullScale: {
      about: 'A full seven-band rainbow scale lighting every rung with dense rising motes and sparks.',
      colors: ['#ff3b8d', '#7c4dff', '#ffd84d', '#3cf0ff'],
      params: { bandCount: 7, bandSpread: 2.35, bandLength: 2.6, pitch: 0.72, sparkCount: 26, moteCount: 22 },
      parts: { pitchMark: { opacity: 0.7, size: 1.1 } },
    },
    cleanReadout: {
      about: 'A clean quiet readout: four slim bands and the twanging string with no sparks or motes.',
      colors: ['#3cf0ff', '#0b5cff', '#c8fff4', '#ffffff'],
      params: { bandCount: 4, bandThickness: 0.16, bandSpread: 1.9, bandLength: 1.8, sparkCount: 0, moteCount: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
