import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { orchestralBands, orchestralPulse, orchestralRim, orchestralWash } from '../../shapes/orchestral-colour-pulse.ts';

type Param = 'beats' | 'bands' | 'travel' | 'sway' | 'softness' | 'wash' | 'pulse' | 'rim' | 'flow';

/** A four-second musical cycle (a whole number of drawings at 15 and 12 fps) that closes on itself. */
const DURATION = 4;

/**
 * Shared builder for the normal and reduced-motion plays. The whole screen is a colour wash (kind wash, flat by
 * design): broad flowing colour fields breathe on the beat, curved bands drift across like sections entering in
 * canon, a bright bloom and expanding ring mark each beat, and the screen edges glow.
 * Reduced motion holds the same parts still in deep low-luminance roles so the picture never flashes, fading it in
 * and out gently with the same sound cues.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { beats, bands, travel, sway, softness, wash, pulse, rim, flow } = fx.p;
  const seed = fx.rand.next();
  const k = Math.min(1.25, Math.sqrt(fx.intensity));
  const beatN = Math.max(1, Math.round(beats));
  const flowN = Math.max(0, Math.round(flow));

  if (calm) {
    // Reduced motion: static deep-coloured wash (secondary and accent only, low opacity), no beat pulses, no drift.
    fx.post(orchestralWash, {
      name: 'wash', color: 'secondary', color2: 'secondary', color3: 'secondary',
      alpha: Math.min(1, wash) * 0.22,
      p: { beats: 1, flow: 1, sway, softness, seed, calm: 1 },
    });
    fx.post(orchestralBands, {
      name: 'bands', color: 'secondary', color2: 'accent', color3: 'secondary',
      alpha: 0.11,
      p: { bands, travel: 1, beats: 1, sway, softness, seed, calm: 1 },
    });
    fx.post(orchestralPulse, {
      name: 'pulse', color: 'secondary', color2: 'accent', color3: 'secondary',
      alpha: Math.min(1, pulse) * 0.06,
      p: { beats: 1, softness, seed, calm: 1 },
    });
    fx.post(orchestralRim, {
      name: 'rim', color: 'secondary', color2: 'secondary', color3: 'secondary',
      alpha: Math.min(1, rim) * 0.1,
      p: { beats: 1, softness, sway, seed, calm: 1 },
    });
  } else {
    fx.post(orchestralWash, {
      name: 'wash', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: Math.min(1, wash * k),
      p: { beats: beatN, flow: flowN, sway, softness, seed, calm: 0 },
    });
    fx.post(orchestralBands, {
      name: 'bands', color: 'primary', color2: 'core', color3: 'accent',
      alpha: Math.min(1, 0.72 + 0.28 * k),
      p: { bands, travel, beats: beatN, sway, softness, seed, calm: 0 },
    });
    fx.post(orchestralPulse, {
      name: 'pulse', color: 'core', color2: 'accent', color3: 'primary',
      alpha: Math.min(1, pulse * k * 0.85),
      p: { beats: beatN, softness, seed, calm: 0 },
    });
    fx.post(orchestralRim, {
      name: 'rim', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: Math.min(1, rim * k * 0.9),
      p: { beats: beatN, softness, sway, seed, calm: 0 },
    });
  }

  fx.sound('hum', { loop: true, volume: (calm ? 0.1 : 0.14) + 0.04 * Math.min(1, k), pitch: 0.72 + 0.035 * beatN });
  fx.sound('shimmer', { loop: true, volume: 0.06, pitch: 0.9 + 0.04 * flowN });
}

export default defineEffect({
  id: 'screen.orchestral-colour-pulse',
  title: 'Orchestral colour pulse',
  category: 'screen',
  kind: 'wash',
  objects: [],
  use: 'Loop over a scene while an orchestra plays so the whole screen pulses in flowing colour with the music.',
  find: {
    en: [
      'screen colors pulse with orchestra',
      'colour pulse with music',
      'orchestral colour wash',
      'music beat screen wash',
      'rhythmic colour screen pulse',
      'pulsing screen colours with music',
    ],
    zh: ['随音乐律动的屏幕色彩', '乐队演奏时的屏幕色彩脉动', '屏幕色彩随音乐律动', '全屏色彩脉动', '音乐节奏色彩闪烁'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'loop',
  duration: DURATION,
  attack: 0.3,
  release: 0.8,
  extent: 1,
  params: {
    beats: { default: 8, min: 2, max: 12, about: 'Beat pulses in each cycle, rounded to a whole beat; 8 is a brisk 120 bpm.' },
    bands: { default: 3, min: 1, max: 5, about: 'Colour bands drifting across the screen, rounded to a whole number.' },
    travel: { default: 2, min: 0, max: 5, about: 'Whole band spacings the bands slide across the screen each cycle.' },
    sway: { default: 0.35, min: 0, max: 0.9, about: 'How strongly the colour fields and bands bend and sway.' },
    softness: { default: 0.45, min: 0.12, max: 0.9, about: 'Softness of the colour fields and width of the bands, beat ring and edge glow.' },
    wash: { default: 0.72, min: 0.25, max: 1, about: 'How strongly the base colour wash covers the screen.' },
    pulse: { default: 0.72, min: 0.2, max: 1, about: 'Strength of the beat bloom and ring on each beat.' },
    rim: { default: 0.6, min: 0.15, max: 1, about: 'Strength of the coloured glow along the screen edges.' },
    flow: { default: 1, min: 0, max: 3, about: 'Whole wave cycles the base colour fields drift each loop.' },
  },
  variants: {
    strings: {
      about: 'A lush slow violet and gold swell with two wide bands and a softer beat for a warm string passage.',
      colors: ['#b07cff', '#5b2bb8', '#ffd37a', '#fff2d0'], speed: 0.75,
      params: { beats: 4, bands: 2, travel: 1, sway: 0.55, softness: 0.72, wash: 0.85, pulse: 0.5, flow: 1 },
    },
    brass: {
      about: 'Bold amber and warm gold with quick bright pulses and many travelling bands for a brass fanfare.',
      colors: ['#ff7a2f', '#d1201f', '#ffe36b', '#fff6d8'], speed: 1.15,
      params: { beats: 10, bands: 4, travel: 3, sway: 0.28, softness: 0.35, wash: 0.82, pulse: 0.95, rim: 0.8, flow: 2 },
    },
    percussion: {
      about: 'Sharp staccato magenta and cyan with narrow fast bands, tight rings and strong edge glow for a drum hit.',
      colors: ['#ff2e6e', '#39007a', '#00e0ff'], speed: 1.3,
      params: { beats: 12, bands: 5, travel: 4, sway: 0.12, softness: 0.16, wash: 0.55, pulse: 1, rim: 1, flow: 3 },
    },
    adagio: {
      about: 'A very slow, soft teal and indigo tide with two gentle bands for a quiet sustained passage.',
      colors: ['#2fd4ff', '#1c3fa8', '#c8fff2'], speed: 0.6,
      params: { beats: 2, bands: 2, travel: 1, sway: 0.7, softness: 0.85, wash: 0.9, pulse: 0.35, rim: 0.4, flow: 1 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
