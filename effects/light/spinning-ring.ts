import { defineEffect, keys, fall } from '../../core/index.ts';
import { spinningFilament } from '../../shapes/spinning-filament.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function spin(fx: Builder, calm: boolean) {
  const { radius, width, count, reach, flare, surge, sparks } = fx.p as Record<'radius' | 'width' | 'count' | 'reach' | 'flare' | 'surge' | 'sparks', number>;
  const k = Math.sqrt(fx.intensity);
  const r = radius * k;
  const close = { size: keys([0, 1], [0.14, 1.025], [0.48, 0.56], [0.71, 0], [1, 0]) };
  const rot = (u: number) => {
    const phase = u * Math.PI * 2;
    return calm ? 0.08 * Math.sin(phase) : phase + surge * Math.sin(phase);
  };
  const band = {
    size: r * 1.65, dur: 2, close, facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'core',
  } as const;
  const p = { width, count: Math.round(count), reach, flare, turn: rot };
  if (fx.look.solid <= 0) {
    fx.shape(spinningFilament, { ...band, name: 'rim', pos: [0, 0, -0.12], alpha: 0.45, glow: 0.34, p: { ...p, layer: 0 } });
  }
  fx.shape(spinningFilament, { ...band, name: 'rim', pos: [0, 0, 0], glow: 0.42, p: { ...p, layer: 0 } });
  fx.shape(spinningFilament, { ...band, name: 'sweeps', pos: [0, 0, 0.06], glow: 0.54, p: { ...p, layer: 1 } });
  fx.shape(spinningFilament, {
    ...band, name: 'glint', pos: [0, 0, 0.1], color: 'core', color2: 'primary', glow: 0.8,
    p: { ...p, layer: 2, flare: u => flare * (1 + (calm ? 0.04 : 0.18) * Math.sin(4 * Math.PI * u)) },
  });
  fx.sprites({
    name: 'sparks', sprite: 'spark', rate: sparks * fx.intensity, from: { shape: 'ring', r },
    depthOffset: (pt) => (pt.r[3] - 0.5) * 0.55,
    life: [0.22, 0.5], speed: [r * 0.62, r * 1.35], spread: 0.75, drag: 1.35,
    gravity: 0.8 * k, size: [0.045 * r, 0.074 * r], aspect: [1.5, 3.1],
    sizeOver: fall(0.18), color: ['core', 'primary', 'secondary'], glow: 0.85,
    close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
  });
  fx.sound('tick' as Parameters<typeof fx.sound>[0], { volume: 0.24 });
}

export default defineEffect({
  id: 'light.spinning-ring',
  title: 'Spinning pale light ring',
  category: 'light',
  use: 'Centre this single spinning halo on a charged object and stop it when the energy is spent.',
  find: {
    en: ['spinning pale light ring', 'rotating luminous hoop', 'whirling halo', 'spinning ring of light', 'orbiting glint'],
    zh: ['旋转的淡色光环', '旋转光圈', '流光圆环', '光环上旋转的亮星'],
  },
  events: ['buff.defense'],
  timing: 'loop', duration: 2, release: 0.48,
  extent: 2.35, extentMax: 3.4,
  kind: 'orbit', objects: [], elemental: true,
  params: {
    radius: { default: 1.38, min: 0.8, max: 2, about: 'Radius of the luminous hoop in units.' },
    width: { default: 0.105, min: 0.065, max: 0.17, about: 'Thickness of the filament relative to its radius.' },
    count: { default: 2, min: 1, max: 4, about: 'Number of swept highlights sharing the rim.' },
    reach: { default: 0.59, min: 0.32, max: 0.86, about: 'Fraction of the space behind each crest covered by its wake.' },
    flare: { default: 0.29, min: 0.16, max: 0.38, about: 'Length of the leading star rays relative to the radius.' },
    surge: { default: 0.26, min: 0, max: 0.78, about: 'Speed variation over a revolution, with 0 for a steady spin.' },
    sparks: { default: 6, min: 0, max: 66, about: 'Sparks shed per second, with 0 for a clean rim.' },
  },
  variants: {
    sheddingSparks: { about: 'A fast bright ring throws a shower of sparks as it spins up.', speed: 1.5, params: { sparks: 54, count: 3, width: 0.13, surge: 0.48 } },
    moonThread: { about: 'A fine blue thread carries one long crest slowly around a quiet target.', colors: ['#a6cfff', '#7973d3', '#eefaff'], speed: 0.62, params: { count: 1, width: 0.067, reach: 0.82, flare: 0.19 } },
    sunWheel: { about: 'Four short gold crests race around a thick rim for a fully charged spell.', colors: ['#ffc64a', '#e35e1e', '#fff5c3'], params: { width: 0.16, count: 4, reach: 0.44, flare: 0.36 }, speed: 1.25 },
    enamelSun: {
      about: 'A thick glossy turquoise-glazed hoop turns slowly under one broad golden sun sparkle with fine gilded glints.',
      colors: ['#22b4e0', '#1244b0', '#ffe08a'], speed: 0.68, glow: 1.2, intensity: 1.08,
      parts: {
        glint: { colors: ['#ffc23a', '#ff8a1e', '#fff3bd'], glow: 1.25 },
        sparks: { colors: ['#ffd25a', '#ff9d2e', '#fffbe0'], size: 0.9, glow: 1.15 },
      },
      params: { width: 0.17, count: 1, reach: 0.78, flare: 0.38, surge: 0.08, sparks: 32 },
    },
  },
  build(fx) { spin(fx, false); },
  reduced(fx) { spin(fx, true); },
});
