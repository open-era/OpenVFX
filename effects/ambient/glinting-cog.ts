import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { cogFlare, cogWheel } from '../../shapes/glinting-cog.ts';

type Params = 'radius' | 'teeth' | 'root' | 'spoke' | 'bore' | 'shine' | 'flare' | 'orbit';

function wheel(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const size = p.radius / 0.91;
  const start = fx.rand.next() * TAU / 6;
  const close = { size: keys([0, 1], [0.14, 1.03], [0.58, 0.38], [0.82, 0]) };
  // A sixth of a turn exactly exchanges adjacent spokes and whole groups of teeth.
  const turn = (u: number) => start - (calm ? 0 : u * TAU / 6);
  const cuts = {
    turn, count: 6 * Math.round(p.teeth / 6), root: p.root, spoke: p.spoke,
    bore: p.bore, shine: p.shine,
  };
  // The cog stands upright in space, built as layers at distinct depths: a dark back edge, the painted metal
  // face, the bearing boss proud of it and the two glints catching light just in front. Fixed in space, they
  // foreshorten and slide past each other as the camera turns, so the wheel reads as a solid turning assembly.
  const facing: [number, number, number] = [0, 0, 1];
  const depth = size * 0.055;
  fx.shape(cogWheel, {
    name: 'edge', size, close, pos: [0, 0, -depth * 0.8], facing,
    color: 'secondary', color2: 'accent',
    p: { ...cuts, pass: 0 },
  });
  fx.shape(cogWheel, {
    name: 'wheel', size, close, pos: [0, 0, 0], facing,
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...cuts, pass: 1 },
  });
  fx.shape(cogWheel, {
    name: 'bearing', size, close, pos: [0, 0, depth], facing,
    color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...cuts, pass: 2 },
  });
  const beam = Math.min(1.2, Math.sqrt(fx.intensity));
  for (const opposite of [false, true]) {
    const phase = (u: number) => (calm ? 0 : u * TAU) + (opposite ? 2.7 : 0);
    fx.shape(cogFlare, {
      name: opposite ? 'fleck' : 'glint', size: size * 1.17, close, glow: 0.45,
      pos: [0, 0, depth * (opposite ? 1.35 : 1.15)], facing,
      color: fx.recoloured(opposite ? 'fleck' : 'glint', true) ? 'primary' : 'core', color2: 'secondary',
      p: {
        offset: (p.root - 0.07) * p.orbit / 1.17,
        turn: u => 2.22 + (opposite ? Math.PI : 0) - 0.18 * Math.sin(phase(u)),
        roll: u => 0.31 + (calm ? 0 : u * TAU / 4),
        reach: u => p.flare * (opposite ? 0.66 : 1) * beam *
          (calm ? 0.68 : 0.59 + 0.41 * Math.pow(0.5 + 0.5 * Math.cos(phase(u)), 3)),
      },
    });
  }
  fx.sound('coin', { volume: 0.16, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.glinting-cog',
  title: 'Glinting metal cog',
  category: 'ambient',
  use: 'Centre on the axle of a working machine or a clockwork objective marker.',
  find: {
    en: ['glinting metal cog turning slowly', 'clockwork gear', 'polished rotating toothed wheel'],
    zh: ['缓慢转动的金属齿轮', '机械齿轮反光', '钟表齿轮'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 1.52,
  extentMax: 2.02,
  kind: 'orbit',
  objects: ['edge', 'wheel', 'bearing'],
  params: {
    radius: { default: 1.15, min: 0.72, max: 1.55, about: 'Radius to the tooth tips.' },
    teeth: { default: 12, min: 6, max: 24, about: 'Tooth count rounded to the nearest multiple of six.' },
    root: { default: 0.72, min: 0.63, max: 0.78, about: 'Radius at the tooth roots relative to the face plate.' },
    spoke: { default: 0.079, min: 0.054, max: 0.116, about: 'Half width of the six spokes.' },
    bore: { default: 0.125, min: 0.054, max: 0.194, about: 'Radius of the axle opening.' },
    shine: { default: 0.82, min: 0.1, max: 1, about: 'Strength of the polished reflection bands.' },
    flare: { default: 0.29, min: 0.12, max: 0.32, about: 'Length of the pointed highlights.' },
    orbit: { default: 1, min: 0, max: 1.08, about: 'Distance of glints from the axis, with 0 at the centre.' },
  },
  variants: {
    brass: {
      about: 'A fine brass watch gear with narrow spokes.',
      colors: ['#efb847', '#843c1a', '#f98732', '#fff9c0'], params: { teeth: 24, spoke: 0.054, root: 0.78 },
    },
    iron: {
      about: 'A heavy iron drive wheel turns at half speed.',
      colors: ['#92a8b8', '#35415a', '#b1c2cd', '#f2ffff'], speed: 0.5,
      params: { teeth: 6, spoke: 0.111, root: 0.64, bore: 0.19 },
    },
    oilSlick: {
      about: 'A turning gear catches a blue-green oil sheen across its violet teeth.',
      colors: ['#77448e', '#0c2531', '#e78a62', '#83efd3'], speed: 1.25,
      params: { teeth: 12, root: 0.69, spoke: 0.108, shine: 0.91, flare: 0.15, orbit: 1.08 },
      parts: { fleck: { off: true } },
    },
    oilRipple: {
      about: 'A slow dark gear rolls a wide golden wave of oil across many narrow teeth.',
      colors: ['#176a6e', '#082a36', '#d95fc4', '#ffe066'], speed: 0.72, glow: 1.25,
      params: { teeth: 24, root: 0.71, spoke: 0.094, bore: 0.14, shine: 1, flare: 0.21, orbit: 1.05 },
      parts: { fleck: { off: true }, glint: { size: 0.85 } },
    },
    eyeGlint: {
      about: 'A small iris with a slowly turning glint for a mechanical eye.',
      scale: 0.86, speed: 0.7, params: { orbit: 0.27, flare: 0.16, bore: 0.17 },
      colors: ['#94e8ff', '#132344', '#319cd4', '#ffffff'],
      parts: {
        edge: { off: true }, wheel: { off: true }, bearing: { size: 1.3 },
        glint: { size: 1.08 }, fleck: { size: 0.8 },
      },
    },
  },
  build(fx) { wheel(fx, false); },
  reduced(fx) { wheel(fx, true); },
});
