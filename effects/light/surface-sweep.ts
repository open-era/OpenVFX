import { defineEffect } from '../../core/index.ts';
import { surfaceSweep } from '../../shapes/surface-sweep.ts';

type SweepContext = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 1.6;

function sweep(fx: SweepContext, calm: boolean) {
  const { radius, height, tilt, bow, softness, depth, ticks } = fx.p as Record<'radius' | 'height' | 'tilt' | 'bow' | 'softness' | 'depth' | 'ticks', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const steps = Math.round(ticks);
  const front = (u: number) => {
    if (calm) return (u - 0.5) * 0.42;
    // The stepped sweep holds most of each beat, then moves to the next stop.
    const beat = u * steps;
    const t = Math.min(1, Math.max(0, (beat - Math.floor(beat) - 0.32) / 0.30));
    const phase = steps > 1 ? (Math.floor(beat) + t*t*(3 - 2*t)) / steps : u;
    const start = -1.04 - softness;
    const end = 1.13 + depth + 0.24 * Math.abs(tilt);
    return start + (end - start) * (phase + 0.017 * Math.sin(phase * Math.PI * 2));
  };
  const p = { front, tilt, bow, softness, depth, height };
  const envelope = (u: number) => Math.max(0, Math.min(1, u * 6, (0.96 - u) * 4.2));
  const common = { space: 'ground' as const, dur: duration, size, alpha: envelope };
  fx.shape(surfaceSweep, {
    ...common, name: 'shade', color: 'secondary', color2: 'primary', glow: 0,
    p: { ...p, zone: 0 },
  });
  fx.shape(surfaceSweep, {
    ...common, name: 'boundary', color: 'primary', color2: 'accent', glow: 0.16,
    p: { ...p, zone: 1 },
  });
  fx.shape(surfaceSweep, {
    ...common, name: 'rim', color: 'accent', color2: 'core', glow: 0.28,
    p: { ...p, zone: 2 },
  });
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'light.surface-sweep',
  title: 'Soft surface sweep',
  category: 'light',
  use: 'Place at the centre of a floor or panel to sweep a soft boundary of light and shade across it.',
  find: {
    en: ['soft boundary sweeping over surface', 'feathered light edge', 'moving penumbra', 'ground light sweep'],
    zh: ['柔和边界扫过表面', '地面光影掠过', '移动的半影', '柔光扫过'],
  },
  events: ['ui.select'],
  timing: 'once', duration, extent: 2.6, extentMax: 3.8,
  kind: 'sweep', objects: [],
  params: {
    radius: { default: 2.6, min: 1.5, max: 3.8, about: 'Half the span of surface the light crosses.' },
    height: { default: 0.73, min: 0.42, max: 1, about: 'Depth of the surface relative to its span.' },
    tilt: { default: 0.32, min: -0.6, max: 0.65, about: 'How far the upper end leads the lower end.' },
    bow: { default: 0.19, min: -0.46, max: 0.58, about: 'Curve the boundary forward or back in the middle.' },
    softness: { default: 0.27, min: 0.13, max: 0.44, about: 'Width of the soft transition from shade to light.' },
    depth: { default: 0.8, min: 0.42, max: 1.35, about: 'How far the shaded wake extends behind the boundary.' },
    ticks: { default: 0, min: 0, max: 12, about: 'Number of steps across the surface, 0 for smooth travel.' },
  },
  variants: {
    tickingShadow: {
      about: 'A dark shadow advances in measured ticks across a lit surface.',
      colors: ['#303047', '#191c30', '#393a53', '#50536c'],
      params: { ticks: 9, tilt: -0.16, bow: 0.04, depth: 1.2, softness: 0.2 },
      speed: 0.76, blend: 'normal',
    },
    skylight: {
      about: 'A wide wash of pale sky light drifts over an open floor.',
      colors: ['#71c2ea', '#455b9d', '#ffe9b1'], speed: 0.65,
      params: { height: 0.98, tilt: -0.52, bow: -0.31, softness: 0.42 },
    },
    copperGlint: {
      about: 'A short, narrow copper reflection runs across a polished strip.',
      colors: ['#f99545', '#9b382e', '#ffe389'], speed: 1.7,
      params: { height: 0.48, softness: 0.15, depth: 0.46, tilt: 0.54, bow: 0 },
    },
    sunlight: {
      about: 'A warm golden band of sunlight glides across a row of glass jars.',
      colors: ['#ffc845', '#e0a23a', '#ffe98c', '#fffce8'],
      params: { height: 0.66, tilt: 0.38, bow: 0.1, softness: 0.18, depth: 0.72 },
      speed: 0.9, glow: 1.15,
    },
    warmGlint: {
      about: 'A broad, soft amber sweep carries a bright warm glint across a panel.',
      colors: ['#ff9f5a', '#9a4a32', '#ffe08a', '#fff3d4'],
      params: { height: 0.98, tilt: 0.05, bow: 0.26, softness: 0.32, depth: 0.55 },
      speed: 0.66, glow: 1.8, intensity: 1.15,
    },
    stripSweep: {
      about: 'A pink ribbon of light sweeps the length of a narrow green strap.',
      colors: ['#ff66c4', '#22dd55', '#ffc2ea', '#fff0fa'],
      params: { radius: 3, height: 0.42, tilt: 0, bow: 0, softness: 0.18, depth: 0.8 },
      speed: 0.95, glow: 1.2,
    },
    spineBleach: {
      about: 'Pale sunlight glides along a narrow book spine and bleaches its faded cloth pigment to ivory.',
      colors: ['#f7efdc', '#6f4a58', '#ffeed2', '#ffffff'],
      params: { radius: 3.2, height: 0.42, tilt: 0.02, bow: 0.06, softness: 0.38, depth: 0.62 },
      speed: 0.8, glow: 1.1, intensity: 1.05,
    },
    goalpostSun: {
      about: 'Warm golden sunlight glides slowly down tall narrow weathered wooden goalposts.',
      colors: ['#ffc65c', '#5a3216', '#ffe08a', '#fff7e0'],
      params: { radius: 3.6, height: 0.42, tilt: 0.04, bow: 0.02, softness: 0.16, depth: 0.58 },
      parts: {
        shade: { rotation: -Math.PI / 2, stretch: [1, 0.62] },
        boundary: { rotation: -Math.PI / 2, stretch: [1, 0.62] },
        rim: { rotation: -Math.PI / 2, stretch: [1, 0.62] },
      },
      speed: 0.72, glow: 1.15, intensity: 1.05,
    },
    jarShadow: {
      about: 'A cool curved shadow slides slowly down the rounded front of a tall glass jar.',
      colors: ['#5a7f9e', '#0f1c2e', '#9fd4ea', '#eefaff'],
      params: { radius: 3.1, height: 0.58, tilt: 0.02, bow: 0.46, softness: 0.23, depth: 1.1 },
      parts: {
        shade: { rotation: -Math.PI / 2, stretch: [1, 0.74] },
        boundary: { rotation: -Math.PI / 2, stretch: [1, 0.74] },
        rim: { rotation: -Math.PI / 2, stretch: [1, 0.74] },
      },
      speed: 0.6, glow: 0.6, intensity: 1.05,
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
