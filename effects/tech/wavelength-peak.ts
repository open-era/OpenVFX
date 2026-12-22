import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crestPeak, pulsePool } from '../../shapes/tech-wavelength-peak.ts';

type Param = 'span' | 'wavelength' | 'bulge' | 'pulseDepth' | 'peakSize' | 'waveWidth' | 'rippleRadius' | 'sparks';

const BASE_Y = 1.12;
const PERIOD = 2;
const RELEASE = 0.5;

/** One sharp pulse per period, peaking at the loop start so the whole wave closes seamlessly. */
const beat = (u: number): number => (0.5 + 0.5 * Math.cos(TAU * u)) ** 1.5;

const closeAll = { size: keys([0, 1], [0.28, 0]) };
const closeRibbon = { size: keys([0, 1], [0.3, 0]), alpha: keys([0, 1], [0.25, 0]) };
const closeLight = { alpha: keys([0, 1], [0.28, 0]) };

/** Shared builder for the full and reduced-motion versions, so the two cannot drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { span, wavelength, bulge, pulseDepth, peakSize, waveWidth, rippleRadius, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const waveK = TAU / wavelength;
  const pd = calm ? pulseDepth * 0.45 : pulseDepth;
  const drift = fx.rand.range(0, TAU);
  const travelAmp = 0.11 * k;
  const depth = 0.95;

  // The wave envelopes out from a tall central peak toward lower crests on both sides.
  const envAt = (x: number): number => 0.3 + 0.7 * Math.cos((Math.PI * x) / (2 * span)) ** 2;
  const surgeAt = (u: number, depthShare = 1): number => 1 - pd * depthShare * (1 - beat(u));
  const crestAt = (x: number, u: number): number => {
    const e = envAt(x);
    const travel = travelAmp * Math.sin(waveK * x - TAU * u + 0.8 + drift);
    return BASE_Y + e * (bulge * k * surgeAt(u) * Math.cos(waveK * x) + travel);
  };
  // The trace sweeps diagonally through depth and bows gently, so the 45 degree view is a true 3D curve.
  const depthAt = (x: number, u: number): number =>
    depth * (x / span) + 0.26 * Math.cos((Math.PI * x) / (2 * span)) * Math.sin(2.4 * x - TAU * u + 0.5 + drift * 0.4);

  const wavePoint = (s: number, u: number): [number, number, number] => {
    const x = (s * 2 - 1) * span;
    return [x, crestAt(x, u), depthAt(x, u)];
  };
  const echoPoint = (s: number, u: number): [number, number, number] => {
    const x = (s * 2 - 1) * span * 0.94;
    const e = envAt(x);
    const y = BASE_Y + 0.1 + e * bulge * k * 0.52 * surgeAt(u, 0.6) * Math.cos(waveK * x + 1.6 + TAU * u + drift * 0.6);
    return [x, y, depthAt(x, u) * 0.8 - 0.85];
  };
  const pinch = (s: number): number => Math.sin(Math.PI * s) ** 0.32;
  const echoPinch = (s: number): number => Math.sin(Math.PI * s) ** 0.42;
  const widthNow = (u: number): number => waveWidth * k * (0.86 + 0.24 * beat(u));

  // ---- 1. Wavelength trace: a soft halo band under the bright 3D trace.
  fx.ribbon({
    name: 'wave', segments: 112, taper: pinch, close: closeRibbon,
    path: wavePoint,
    width: (u) => widthNow(u) * (soft ? 3 : 2.2),
    color: ['secondary', 'accent', 'secondary'],
    alpha: soft ? 0.3 : 1,
    glow: soft ? 0.72 : 0.22,
  });
  fx.ribbon({
    name: 'wave', segments: 112, taper: pinch, close: closeRibbon,
    path: wavePoint,
    width: (u) => widthNow(u),
    color: ['secondary', 'secondary', 'accent', 'primary', 'core', 'primary', 'accent', 'secondary', 'secondary'],
    glow: soft ? 0.82 : 0.2,
  });

  // ---- 2. Echo: a dimmer harmonic trace riding further back in depth.
  fx.ribbon({
    name: 'echo', segments: 84, taper: echoPinch, close: closeRibbon,
    path: echoPoint,
    width: (u) => waveWidth * k * 0.62 * (0.84 + 0.26 * beat(u)),
    color: ['secondary', 'primary', 'secondary'],
    glow: soft ? 0.32 : 0.1,
  });

  // ---- 3. The single pulsing peak itself: a four-point crest star that swells on each beat.
  fx.shape(crestPeak, {
    name: 'peak',
    pos: (u) => [0, crestAt(0, u), depthAt(0, u)],
    size: (u) => peakSize * k * (calm ? 0.84 + 0.28 * beat(u) : 0.72 + 0.5 * beat(u)),
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.78 : 0.2,
    close: closeAll,
  });
  fx.light({
    name: 'peak', color: 'accent', radius: 3,
    intensity: (u) => (0.5 + 1.3 * beat(u)) * k,
    pos: [0, BASE_Y + 0.25, 0],
    close: closeLight,
  });

  // ---- 4. Contact ripple pool on the floor beneath the peak.
  fx.shape(pulsePool, {
    name: 'ripple', space: 'ground', pos: [0, 0, 0],
    size: rippleRadius * k,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.52 : 0.12,
    close: closeAll,
  });

  // ---- 5. Sparks thrown up from the crest on each pulse, into true 3D space.
  fx.field({
    name: 'sparks', sprite: 'spark',
    count: Math.round(sparks * fx.intensity), emit: 0.14,
    from3d: { shape: 'sphere', at: [0, BASE_Y + bulge * k * 0.95, 0], r: 0.2 * k },
    life: [0.38, 0.78], speed: [0.4, 1.35], drag: 1.8, gravity: -0.25,
    size: [0.05 * k, 0.095 * k], sizeOver: (u) => 1 - 0.55 * u * u,
    alphaOver: (u) => 1 - u * u * u,
    color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.2,
    close: closeAll,
  });

  fx.sound('hum', { loop: true, volume: 0.32 });
  fx.sound('tick', { volume: 0.34, pitch: 0.8 + 0.4 * fx.rand.next() });
}

export default defineEffect({
  id: 'tech.wavelength-peak',
  title: 'Pulsing wavelength peak',
  category: 'tech',
  use: 'Place at a signal emitter or scanning console when one blue wavelength crest should pulse above a rippling floor.',
  find: {
    en: ['blue wavelength peak pulsing', 'pulsing wavelength peak', 'single wave peak pulse', 'oscilloscope peak pulse', 'blue signal wave pulse'],
    zh: ['蓝色波长峰值脉冲', '单个波长峰值', '脉冲波峰', '示波器波峰脉冲'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.18,
  extent: 2.7, extentMax: 3.35, center: [0, 1],
  elemental: true,
  kind: 'pathpulse', objects: [],
  needs: ['light'],
  params: {
    span: { default: 2.15, min: 1.5, max: 2.75, about: 'Half-length of the wavelength trace on each side of the peak.' },
    wavelength: { default: 1.35, min: 0.9, max: 2, about: 'Distance between neighbouring crests along the trace.' },
    bulge: { default: 0.8, min: 0.45, max: 1.02, about: 'Height of the central peak above the baseline.' },
    pulseDepth: { default: 0.58, min: 0.2, max: 0.75, about: 'How far the whole wave drops between pulses.' },
    peakSize: { default: 0.64, min: 0.44, max: 0.84, about: 'Size of the flashing crest star at the peak.' },
    waveWidth: { default: 0.15, min: 0.09, max: 0.23, about: 'Thickness of the glowing wavelength trace.' },
    rippleRadius: { default: 1.35, min: 0.95, max: 1.85, about: 'Radius of the contact pool and ripple rings on the floor.' },
    sparks: { default: 26, min: 10, max: 48, about: 'Sparks thrown from the crest on each pulse.' },
  },
  variants: {
    slowDeep: {
      about: 'A slow, deep swell with wide crests and a large flashing star.',
      colors: ['#59e6ff', '#2547ff', '#b9f7ff', '#ffffff'], speed: 0.8,
      params: { span: 2.45, wavelength: 1.85, bulge: 0.98, pulseDepth: 0.72, peakSize: 0.8, waveWidth: 0.2, rippleRadius: 1.7, sparks: 14 },
    },
    fastSignal: {
      about: 'A tight, quick green signal with short crests and a shower of sparks.',
      colors: ['#71ff8c', '#1f8b6a', '#e2ff9c', '#ffffff'], speed: 1.3,
      params: { span: 2.5, wavelength: 0.95, bulge: 0.58, pulseDepth: 0.45, peakSize: 0.54, waveWidth: 0.11, rippleRadius: 1.05, sparks: 38 },
    },
    amberCarrier: {
      about: 'A warm amber carrier wave over a broad floor ripple and a steady spark cloud.',
      colors: ['#ff9c3a', '#c2325a', '#ffe070', '#fff6d8'],
      params: { span: 2, wavelength: 1.55, bulge: 0.72, pulseDepth: 0.62, peakSize: 0.68, waveWidth: 0.17, rippleRadius: 1.8, sparks: 28 },
    },
    cleanLine: {
      about: 'A clean blue trace alone, with no floor ripple, echo trace or sparks.',
      colors: ['#6fd8ff', '#1b42c9', '#e6fbff', '#ffffff'],
      parts: { echo: { off: true }, ripple: { off: true }, sparks: { off: true } },
      params: { span: 2.6, wavelength: 1.1, bulge: 0.86, peakSize: 0.74, waveWidth: 0.21 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
