import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Param = 'length' | 'width' | 'bend' | 'turns' | 'drawTime' | 'drift' | 'bloom';

function trace(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(-0.34, 0.34);
  const width = p.width * Math.sqrt(fx.intensity) * (soft ? 1 : 1.18);
  const grow = (u: number) => ease.out(clamp01(u / p.drawTime));
  const chase = (u: number) => ease.smooth(clamp01((u - 0.51) / 0.44));
  const strength = (u: number) =>
    ease.out(clamp01(u / 0.15)) * ease.smooth(clamp01((0.94 - u) / 0.28));

  // Send one bend through the stroke as it writes, then let the tail follow it around.
  // The stroke curls through space as a helix: y and z are in quadrature around the x axis.
  const path = (s: number, u: number): Vec3 => {
    const t = calm ? s : lerp(chase(u), grow(u), s);
    const wave = (t - 0.5) * TAU * p.turns + phase +
      p.drift * (calm ? 0.04 : 0.5 - ease.smooth(u));
    const bow = p.bend * (0.65 + 0.35 * (calm ? 1 : grow(u)));
    return [(t - 0.5) * p.length, bow * Math.sin(wave), bow * 0.82 * Math.cos(wave)];
  };
  const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.42);
  const line = { path, taper, segments: 56, dur: 1.17 };
  fx.ribbon({
    ...line, name: 'halo', color: 'secondary', glow: soft ? 0.8 : 0,
    width: u => width * p.bloom * (soft ? 2 : 1.23) * strength(u), alpha: soft ? 0.41 : 1,
  });
  fx.ribbon({
    ...line, name: 'edge', color: 'primary', glow: 0.4,
    width: u => width * 1.45 * strength(u),
  });
  fx.ribbon({
    ...line, name: 'thread', color: 'core', glow: 0.18,
    width: u => width * 0.96 * strength(u) * (0.75 + 0.25 * grow(u)),
  });
  fx.sound('sweep', { volume: 0.3, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.bending-glow-line',
  title: 'Bending glow line',
  category: 'light',
  use: 'Place the midpoint of this pale curling line over a spell gesture to trace its path through the air.',
  find: {
    en: ['bending pale glow line', 'curving light thread', 'wavy glowing stroke', 'luminous filament'],
    zh: ['弯曲的微光线', '发光曲线', '波浪光丝'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.25,
  extent: 2.35,
  extentMax: 3.15,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    length: { default: 4.2, min: 2.8, max: 5.6, about: 'Distance between the ends of the stroke along its axis.' },
    width: { default: 0.17, min: 0.095, max: 0.22, about: 'Thickness of the luminous thread.' },
    bend: { default: 0.78, min: 0.3, max: 1.12, about: 'How far the bends reach above and below the axis.' },
    turns: { default: 1.05, min: 0.62, max: 1.32, about: 'Number of waves along the line.' },
    drawTime: { default: 0.47, min: 0.23, max: 0.66, about: 'Fraction of the play spent writing the line.' },
    drift: { default: 2.6, min: 0.5, max: 4.2, about: 'How far the bends travel along the stroke in radians.' },
    bloom: { default: 1.8, min: 1.42, max: 2.5, about: 'Breadth of the outer glow around the thread.' },
  },
  variants: {
    riverCurrent: {
      about: 'A pale curling trail follows the bends of a blue-green river.',
      colors: { primary: '#1d8296', secondary: '#185473', core: '#d7fcf2' },
      speed: 0.62, glow: 0, scale: 0.9,
      params: { length: 4.5, width: 0.22, bend: 0.69, turns: 1.08, drawTime: 0.48, drift: 0.72, bloom: 2.45 },
      parts: { halo: { size: 1.35 }, edge: { size: 3.1 }, thread: { size: 0.55 } },
    },
    tinyBrown: {
      about: 'A tiny brown line bends around a small detail like a quick pen stroke.',
      colors: { primary: '#a46232', secondary: '#743f20', core: '#df9c61' },
      scale: 0.57, glow: 0.18, speed: 1.25,
      params: { turns: 1.23, bend: 0.92, bloom: 2.17, width: 0.22 },
    },
    moonbow: {
      about: 'A slow silver arc hangs briefly over a ward.',
      colors: ['#aad5fe', '#5863ae', '#f9ffff'], speed: 0.72,
      params: { turns: 0.65, drift: 0.74, bend: 1, bloom: 2.4 },
    },
    emberWisp: {
      about: 'A quick amber ripple trails a hot spell.',
      colors: ['#ff9c3f', '#db3818', '#fff4bc'], speed: 1.5,
      params: { turns: 1.32, bend: 0.52, width: 0.19, drift: 4 },
    },
    faintOrbit: {
      about: 'A thin, faint slate-blue orbit line bends smoothly across space.',
      colors: { primary: '#4f7399', secondary: '#3b5878', core: '#94b6d8' },
      speed: 0.78, intensity: 0.72, glow: 0.35,
      params: { length: 4.6, width: 0.115, bend: 0.92, turns: 0.68, drawTime: 0.62, drift: 0.8, bloom: 1.85 },
    },
    airDrift: {
      about: 'A soft, pale mist ribbon drifts along a curved gust of air.',
      colors: { primary: '#c8dce2', secondary: '#8aa8b4', core: '#edf5f8' },
      speed: 1.18, intensity: 0.8, glow: 0.06,
      params: { length: 4.3, width: 0.135, bend: 0.62, turns: 0.92, drawTime: 0.34, drift: 3.7, bloom: 2.45 },
      parts: { thread: { off: true } },
    },
    meetingTrails: {
      about: 'Two bright curved light trails sweep from opposite sides and meet in the center.',
      colors: ['#5ee6ff', '#9c8cff', '#ffdb70'],
      scale: 0.9, glow: 1.5,
      params: { length: 2.8, width: 0.15, bend: 0.65, turns: 0.72, drawTime: 0.52, drift: 1.6, bloom: 1.6 },
      parts: {
        halo: { off: true },
        edge: { offset: [-0.95, -0.45] },
        thread: { offset: [0.95, 0.45], rotation: 3.1416, size: 1.45 },
      },
    },
    scrollSeal: {
      about: 'A fine line of pale gold sweeps along a scroll edge and briefly holds the seam in ivory light.',
      colors: { primary: '#f6cf84', secondary: '#b47935', core: '#fffce9' },
      speed: 0.9, glow: 0.68,
      params: { length: 4.8, width: 0.14, bend: 0.3, turns: 0.62, drawTime: 0.36, drift: 0.5, bloom: 2.1 },
      parts: {
        halo: { stretch: [1, 0.05], size: 1.18 },
        edge: { stretch: [1, 0.05] },
        thread: { stretch: [1, 0.05], size: 0.84, delay: 0.035 },
      },
    },
    fishingTug: {
      about: 'A slack fishing line snaps into a bright turquoise thread when a fish bites.',
      colors: { primary: '#619598', secondary: '#00cdb2', core: '#ecfff1' },
      speed: 1.4, glow: 1.2, scale: 0.82,
      params: { length: 5.5, width: 0.115, bend: 0.57, turns: 0.62, drawTime: 0.23, drift: 4.2, bloom: 2.45 },
      parts: {
        edge: { speed: 2.3, size: 0.66, rotation: 3.1416, offset: [0, -0.11] },
        halo: { delay: 0.335, speed: 1.45, rotation: 0.22, offset: [0, 0.36], stretch: [1, 0.025] },
        thread: { delay: 0.335, speed: 1.45, rotation: 0.22, offset: [0, 0.36], stretch: [1, 0.025] },
      },
    },
    crackingLines: {
      about: 'Two thin bright light lines split apart from a shared fracture point like hairline cracks flashing open.',
      colors: ['#2ebbff', '#1b6dd6', '#58d0ff'],
      scale: 1.05, speed: 1.85, intensity: 1.15, glow: 1.5,
      params: { length: 3.7, width: 0.13, bend: 0.3, turns: 1.32, drawTime: 0.23, drift: 0.5, bloom: 1.42 },
      parts: {
        halo: { off: true },
        edge: { offset: [0, 0.28], rotation: 0.14, stretch: [1, 0.2], size: 0.84 },
        thread: { offset: [0.06, -0.28], rotation: -0.16, stretch: [0.95, 0.22], size: 1.24, delay: 0.04 },
      },
    },
  },
  build(fx) { trace(fx, false); },
  reduced(fx) { trace(fx, true); },
});
