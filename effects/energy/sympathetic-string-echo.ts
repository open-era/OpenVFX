import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ashwoodBoard } from '../../shapes/energy-sympathetic-string-echo.ts';

type Param =
  | 'rippleSpeed'
  | 'grainDepth'
  | 'boardScale'
  | 'stringCount'
  | 'shiverAmp'
  | 'echoReach'
  | 'dustCount'
  | 'bridgeSparks';

const DURATION = 1.6;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const rippleSpeed = fx.p.rippleSpeed;
  const grainDepth = fx.p.grainDepth;
  const bScale = fx.p.boardScale;
  const strings = Math.round(fx.p.stringCount);
  const shiver = fx.p.shiverAmp;
  const reach = fx.p.echoReach;

  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const sizeK = Math.min(1.16, 0.86 + 0.14 * k);
  const boardQuad = 2.45 * bScale * sizeK;

  // ---- 1. Waisted ashwood acoustic soundboard carrying travelling grain waves (`soundboard`)
  fx.shape(ashwoodBoard, {
    name: 'soundboard', at: 0, dur: 1.54,
    size: boardQuad,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : fade(0.08, 0.28),
    glow: 0.35,
    p: {
      rippleSpeed: calm ? rippleSpeed * 0.55 : rippleSpeed,
      grainDepth,
      flat: flat ? 1 : 0,
    },
  });

  // ---- 2. Acoustic resonance echo rings radiating off the sound-hole (`resonanceRings`)
  const holePos: Vec2 = [-0.1 * boardQuad, 0];
  const ringTimes = [0.04, 0.3];
  for (let i = 0; i < ringTimes.length; i++) {
    const startAt = ringTimes[i];
    const ringSize = (1.85 + 0.55 * i) * reach * bScale * sizeK;
    if (flat) {
      fx.shape(solidRing, {
        name: 'resonanceRings', at: startAt, dur: 0.85, pos: holePos,
        size: ringSize, color: i === 0 ? 'accent' : 'primary', color2: 'core', glow: 0,
        p: {
          radius: ramp(0.14, 0.88, ease.outCubic),
          width: keys([0, 0.11], [0.55, 0.055], [0.76, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'resonanceRings', at: startAt, dur: 0.96, pos: holePos,
        size: ringSize, color: i === 0 ? 'accent' : 'primary', color2: 'core', glow: 0.85,
        alpha: (u) => (i === 0 ? 0.72 : 0.5) * fall(0.22, ease.out)(u),
        p: {
          radius: ramp(0.14, 0.92, ease.outCubic),
          width: ramp(0.085, 0.02, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 3. Unplayed sympathetic strings shivering in staggered standing waves (`echoStrings`)
  const xLeft = -0.62 * boardQuad;
  const xRight = 0.62 * boardQuad;
  const ySpan = 0.26 * boardQuad;
  for (let i = 0; i < strings; i++) {
    const frac = strings === 1 ? 0.5 : i / (strings - 1);
    const yBase = lerp(-ySpan, ySpan, frac);
    const delay = 0.04 + 0.055 * Math.abs(frac - 0.5) * 2;
    const harmonic = 1 + (i % 3);
    const freq = (calm ? 2.5 : 5.5 + 1.4 * i) * (0.65 + 0.22 * rippleSpeed);
    const amp = (calm ? 0.048 : 0.1) * shiver * bScale * sizeK;
    fx.ribbon({
      name: 'echoStrings', at: delay, dur: 1.38 - delay, segments: 24,
      path: (s, u): Vec2 => {
        const env = keys([0, 0], [0.16, 1], [0.72, 0.35], [1, 0])(u);
        const mode = Math.sin(s * Math.PI * harmonic) * Math.sin(s * Math.PI);
        const vib = Math.sin(u * TAU * freq + i * 1.1) * amp * env * mode;
        return [lerp(xLeft, xRight, s), yBase + vib];
      },
      width: (u) => (flat ? 0.078 : 0.064) * sizeK * keys([0, 0.3], [0.14, 1], [0.76, 0.65], [1, 0])(u),
      taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
      color: i % 2 === 0 ? ['core', 'core', 'accent'] : ['core', 'accent', 'core'],
      alpha: flat ? 1 : fade(0.06, 0.35),
      glow: 1,
    });
  }

  // ---- 4. Soundboard moth-dust motes lifting in clean arcs and settling back (`soundboardDust`)
  if (fx.p.dustCount >= 1) {
    const dustR = 0.34 * boardQuad;
    fx.sprites({
      name: 'soundboardDust', sprite: 'mote', at: 0.06, emit: 0.34,
      count: Math.max(3, Math.round(fx.p.dustCount * (calm ? 0.6 : 1) * k)),
      life: [0.55, 1.05],
      from: { shape: 'ring', r: dustR },
      dir: Math.PI / 2, spread: 1.45,
      speed: calm ? [0.85, 1.65] : [1.75, 3.25],
      drag: 1.8, gravity: 2.45,
      size: [0.055 * sizeK, 0.105 * sizeK],
      sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.76, 0.68], [1, 0]) : keys([0, 0.35], [0.25, 1.05], [0.78, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.44),
      wobble: calm ? undefined : { amp: 0.05, freq: 2.4 },
      color: ['core', 'primary', 'accent'],
      glow: 0.85,
    });
  }

  // ---- 5. Shivering carved-bridge glint sparks flickering off the bridge feet (`bridgeSparks`)
  if (fx.p.bridgeSparks >= 1) {
    const bx = 0.24 * boardQuad;
    const by = 0.25 * boardQuad;
    fx.sprites({
      name: 'bridgeSparks', sprite: 'spark', at: 0.08, emit: 0.28,
      count: Math.max(2, Math.round(fx.p.bridgeSparks * (calm ? 0.6 : 1) * k)),
      life: [0.35, 0.78],
      from: { shape: 'line', from: [bx, -by], to: [bx, by] },
      dir: 0, spread: Math.PI,
      speed: calm ? [0.8, 1.6] : [1.4, 2.9],
      drag: 2.2, gravity: 1.5,
      size: [0.075 * sizeK, 0.145 * sizeK],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.76, 0.7], [1, 0]) : keys([0, 0.45], [0.22, 1], [0.8, 0.65], [1, 0]),
      rot: [0, TAU],
      alphaOver: pix ? undefined : fade(0.06, 0.4),
      color: ['core', 'accent', 'secondary'],
      glow: 0.9,
    });
  }

  // ---- 6. Acoustic warmth light, harmonic chime audio and subtle resonant thrum
  fx.light({
    name: 'light', at: 0.02, dur: 1.38, pos: holePos,
    color: 'primary',
    intensity: (u) => (0.55 + 0.55 * clamp01(grainDepth * 0.65)) * keys([0, 0.1], [0.22, 1], [1, 0])(u),
    radius: 3.0 * bScale * sizeK,
  });
  fx.sound('sweep', { at: 0.02, volume: 0.62, pitch: 0.78 });
  fx.sound('sparkle', { at: 0.24, volume: 0.36, pitch: 1.24 });
  if (!calm) {
    fx.feel({ shake: 0.08 * Math.min(1.4, k), at: 0.03 });
  }
}

export default defineEffect({
  id: 'energy.sympathetic-string-echo',
  title: 'Sympathetic String Echo',
  category: 'energy',
  kind: 'wave',
  objects: ['soundboard', 'echoStrings'],
  source: 'sympathetic-string-echo/ashwood-grain-ripple-sweep',
  use: 'A low resonant tone ripples across a pale ashwood soundboard in luminous grain waves while sympathetic strings shiver in harmonic echoes and lift fine dust; place on an acoustic prop or resonance caster.',
  find: {
    en: ['sympathetic string', 'ashwood', 'soundboard', 'grain ripple', 'acoustic resonance', 'harmonic echo', 'string vibration', 'lute', 'bard'],
    zh: ['共鸣弦', '琴板波纹', '木纹涟漪', '声波共鸣', '泛音回响', '弦乐能量'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  attack: 0.14,
  extent: 2.35,
  center: [0, 0.06],
  // At boardScale 1.45 and echoReach 1.55 the expanding resonance rings and lifted dust reach ~4.3 units.
  extentMax: 4.8,
  elemental: true,
  params: {
    rippleSpeed: {
      default: 2.2, min: 0.8, max: 4.5,
      about: 'Speed of the travelling resonance waves sweeping across the ashwood grain.',
    },
    grainDepth: {
      default: 1, min: 0.3, max: 2,
      about: 'Contrast and brightness of the ashwood grain troughs catching light as waves pass.',
    },
    boardScale: {
      default: 1, min: 0.65, max: 1.45,
      about: 'Overall size of the resonating ashwood soundboard frame.',
    },
    stringCount: {
      default: 4, min: 2, max: 5,
      about: 'Number of sympathetic strings vibrating in harmonic resonance across the board; rounded to a whole number.',
    },
    shiverAmp: {
      default: 1, min: 0.35, max: 1.85,
      about: 'Standing-wave vibration amplitude of the sympathetic strings.',
    },
    echoReach: {
      default: 1, min: 0.55, max: 1.55,
      about: 'Outward spread of the acoustic resonance echo rings radiating off the sound-hole.',
    },
    dustCount: {
      default: 26, min: 0, max: 54,
      about: 'Fine soundboard dust motes lifted into resonant arcs by the vibration; 0 for none.',
    },
    bridgeSparks: {
      default: 14, min: 0, max: 30,
      about: 'Harmonic glint sparks flickering off the shivering bridge feet; 0 for none.',
    },
  },
  variants: {
    woodShiver: {
      about: 'The curved sides of a bare soundboard shiver as fast ripples run through the wood grain.',
      colors: ['#b77345', '#824421', '#e3a263', '#ffedc5'],
      glow: 0.08,
      speed: 1.3,
      params: { boardScale: 1.25, grainDepth: 1.3, rippleSpeed: 4.2, dustCount: 0, bridgeSparks: 0 },
      parts: { echoStrings: { off: true }, resonanceRings: { off: true }, light: { off: true } },
    },
    amberAshwood: {
      about: 'Warm varnished ashwood resonance: rich golden grain troughs, steady amber waves and dense rising soundboard dust.',
      colors: ['#e8a64d', '#6e3b17', '#ffe885', '#fff8e0'],
      params: { grainDepth: 1.65, rippleSpeed: 1.8, dustCount: 38 },
    },
    mirrorsilkGhost: {
      about: 'Cool lunar-indigo sympathetic ghost echo: five brisk high-amplitude silver-blue strings, wide rings and no dust.',
      colors: ['#7cd4ff', '#2c3d8f', '#d4f3ff', '#ffffff'],
      glow: 1.3,
      params: { stringCount: 5, shiverAmp: 1.75, rippleSpeed: 3.8, echoReach: 1.45, dustCount: 0 },
    },
    cathedralBass: {
      about: 'Deep crimson-gold bass frame thrum: oversized board, slow heavy waves and high grain contrast.',
      colors: ['#d9594c', '#541b24', '#ffd166', '#fff2cc'],
      speed: 0.78,
      params: { boardScale: 1.35, rippleSpeed: 1, grainDepth: 1.8, echoReach: 1.35 },
    },
    chamberHarp: {
      about: 'Compact emerald-jade chamber harp echo: brisk triple strings, lively bridge sparks and resonance rings switched off.',
      colors: ['#4ce0a5', '#155c4a', '#b8ffdf', '#f2fff9'],
      speed: 1.2,
      params: { boardScale: 0.75, stringCount: 3, shiverAmp: 1.4, bridgeSparks: 24 },
      parts: { resonanceRings: { off: true } },
    },
    kotoPluckShudder: {
      about: 'A long warm paulownia koto body shudders in fast wood-grain ripples while its plucked strings quiver, with rings, dust and bridge sparks switched off.',
      colors: ['#b87a44', '#3d2012', '#ffd27a', '#fff6e2'],
      stretch: [1.5, 0.95],
      glow: 0.5,
      speed: 1.1,
      params: { boardScale: 1.15, rippleSpeed: 4.5, grainDepth: 1.8, stringCount: 3, shiverAmp: 1.85, dustCount: 0, bridgeSparks: 0 },
      parts: { resonanceRings: { off: true } },
    },
    churchOrganChord: {
      about: 'A broad church organ chord in stained-glass gold and deep blue: five deeply shivering strings, wide resonance rings and a dense veil of dust lifted high off the board.',
      colors: ['#d9a441', '#1c2f52', '#ffe08a', '#fff6dd'],
      glow: 1.3,
      speed: 0.8,
      particleSize: 1.3,
      params: { boardScale: 1.45, rippleSpeed: 1.05, grainDepth: 1.35, stringCount: 5, shiverAmp: 1.85, echoReach: 1.55, dustCount: 54, bridgeSparks: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
