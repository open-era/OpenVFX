import { defineEffect, keys } from '../../core/index.ts';
import { planetHorizon } from '../../shapes/planet-horizon.ts';

type Builder = Parameters<NonNullable<Parameters<typeof defineEffect>[0]['build']>>[0];

function horizon(fx: Builder, calm: boolean) {
  const p = fx.p as Record<'span' | 'bend' | 'width' | 'haze' | 'trail' | 'sun' | 'clouds', number>;
  const radius = p.span * Math.sqrt(fx.intensity);
  const halfR = radius * 0.5;
  const rUv = (0.81 + p.bend * p.bend) / (2 * p.bend);
  const zLimb = -0.20;
  const capMax = Math.min(0.62, rUv * 0.52);
  const phase = 0.04;
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.25, 0.91], [0.79, 0], [1, 0]) };
  const ribbonClose = flat
    ? { size: keys([0, 1], [0.25, 0.91], [0.79, 0], [1, 0]), alpha: (u: number) => (u >= 0.76 ? 0 : 1) }
    : { alpha: keys([0, 1], [0.25, 0.85], [0.76, 0], [1, 0]) };
  const inputs = {
    bend: p.bend, line: p.width, haze: p.haze, wake: p.trail, sun: p.sun, relief: p.clouds,
    phase: (u: number) => calm ? 0.42 + phase + 0.022 * Math.sin(u * Math.PI * 2) : (u + phase) % 1,
  };
  const domeZ = (wx: number, wy: number) => zLimb + Math.sqrt(Math.max(0, rUv * rUv - wx * wx - (wy + rUv) * (wy + rUv)));
  fx.shape(planetHorizon, {
    name: 'atmosphere', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.65, facing: 'upright', pos: [0, 0, (zLimb - 0.05) * halfR], p: { ...inputs, layer: 1 }, close,
  });
  const capSlices: readonly [number, number][] = [[0, 1], [0.28, 0.58], [0.54, 0.46], [0.78, 0.36], [1, 0.28]];
  for (const [frac, alpha] of capSlices) {
    const dz = frac * capMax;
    const rSlice = Math.sqrt(Math.max(0.01, rUv * rUv - dz * dz));
    const cscale = rSlice / rUv;
    const cdy = -(rUv - rSlice);
    fx.shape(planetHorizon, {
      name: 'planet', size: radius * cscale, color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: flat ? 1 : alpha, glow: 0, facing: 'upright', pos: [0, cdy * halfR, (zLimb + dz) * halfR],
      p: { ...inputs, layer: 0, cap: frac === 0 ? 0 : 1, cscale, cdy }, close,
    });
  }
  fx.ribbon({
    name: 'atmosphere', color: 'primary', glow: 0.45,
    width: Math.max(0.04, p.haze * radius * 0.28),
    alpha: flat ? 0.22 : 0.28,
    segments: 28, taper: (q) => Math.sin(q * Math.PI), close: ribbonClose,
    path: (s) => {
      const wx = (s * 2 - 1) * 0.84;
      const wy = Math.sqrt(Math.max(0, rUv * rUv - wx * wx)) - rUv - 0.045;
      return [wx * halfR, wy * halfR, domeZ(wx, wy) * halfR];
    },
  });
  fx.shape(planetHorizon, {
    name: 'atmosphere', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 0.55 : 0.48, glow: 0.55, facing: 'upright', pos: [0, 0, (zLimb + 0.05) * halfR],
    p: { ...inputs, layer: 1 }, close,
  });
  fx.shape(planetHorizon, {
    name: 'horizon', size: radius, color: 'accent', color2: 'primary', color3: 'core',
    glow: 0.38, facing: 'upright', pos: [0, 0, (zLimb + 0.02) * halfR], p: { ...inputs, layer: 2 }, close,
  });
  fx.shape(planetHorizon, {
    name: 'sunrise', size: radius, color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.85, facing: 'upright', pos: [0, 0, (zLimb + 0.07) * halfR], p: { ...inputs, layer: 3 }, close,
  });
  fx.sound('charge', { loop: true, volume: 0.09, pitch: 0.55 });
}

export default defineEffect({
  id: 'cosmic.planet-horizon',
  title: 'Thin glowing planet horizon',
  category: 'cosmic',
  use: 'Place the crest of a backlit world at the anchor for an orbital vista, then stop it as the view changes.',
  find: {
    en: ['thin glowing planet horizon', 'planetary limb glow', 'atmospheric arc', 'sunrise from orbit', 'edge of a planet'],
    zh: ['行星地平线微光', '大气辉光弧线', '星球边缘光', '轨道日出'],
  },
  events: ['level.start'],
  timing: 'sustained', duration: 6, release: 0.8,
  elemental: true, extent: 3.2, extentMax: 4.4,
  kind: 'rim', objects: ['planet'],
  params: {
    span: { default: 3.2, min: 1.9, max: 4.4, about: 'Half width of the orbital view in world units.' },
    bend: { default: 0.38, min: 0.16, max: 0.59, about: 'Drop of the horizon from its crest to its tips relative to the span.' },
    width: { default: 0.019, min: 0.009, max: 0.044, about: 'Thickness of the bright edge relative to the span.' },
    haze: { default: 0.14, min: 0.06, max: 0.26, about: 'Depth of the luminous atmosphere around the rim.' },
    sun: { default: 0.082, min: 0.045, max: 0.15, about: 'Radius of the moving sunrise and its diffraction rays.' },
    trail: { default: 0.38, min: 0.14, max: 1.3, about: 'How much of the curve stays lit behind the moving sun.' },
    clouds: { default: 4, min: 1.6, max: 8, about: 'Number of cloud banks across each half of the night side.' },
  },
  variants: {
    slowArcTrail: {
      about: 'A slow blue glint trails a long ribbon of light around a steep planetary arc.',
      speed: 0.52, colors: ['#42ceff', '#223e9e', '#74fff4', '#eaffff'],
      params: { trail: 1.3, bend: 0.56, width: 0.026, haze: 0.08, sun: 0.11 },
    },
    copperDawn: {
      about: 'A low amber sunrise burns through deep layers of copper haze over a wide world.',
      colors: ['#ff8c36', '#82335b', '#ffca57', '#fffadc'],
      params: { bend: 0.2, haze: 0.24, sun: 0.14, clouds: 2.2, trail: 0.2 },
    },
    airless: {
      about: 'A compact violet world has a razor edge in place of a deep atmosphere.',
      colors: ['#9966ff', '#433388', '#f095ff'], parts: { atmosphere: { off: true } },
      params: { span: 2.4, bend: 0.5, width: 0.014, sun: 0.053, clouds: 7 },
    },
  },
  build(fx) { horizon(fx, false); },
  reduced(fx) { horizon(fx, true); },
});
