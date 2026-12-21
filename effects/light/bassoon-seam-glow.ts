import { defineEffect, keys } from '../../core/index.ts';
import { bassoonSeams } from '../../shapes/bassoon-seam-glow.ts';

type Controls = 'thickness' | 'halo' | 'traceSpeed' | 'pulse' | 'flare' | 'motes' | 'rise' | 'spread';
const G = 0.8660254037844386;

export default defineEffect({
  id: 'light.bassoon-seam-glow',
  title: 'Bassoon seam glow',
  category: 'light',
  use: 'Place at the foot of a standing bassoon prop when its wooden joints light up one by one.',
  find: {
    en: ['bassoon seams lighting up blue', 'bassoon joints glow', 'woodwind instrument seams light', 'bassoon keywork lit up', 'glowing bassoon joints'],
    zh: ['巴松管接缝亮起蓝光', '大管接缝发光', '木管乐器接缝点亮', '巴松蓝光'],
  },
  events: ['pickup.item', 'spawn'],
  timing: 'once',
  duration: 2.8,
  extent: 1.92,
  extentMax: 2.02,
  center: [0, 1.68],
  kind: 'rim',
  objects: ['wood'],
  params: {
    thickness: { default: 0.042, min: 0.028, max: 0.068, about: 'Thickness of each glowing seam band.' },
    halo: { default: 0.15, min: 0.09, max: 0.26, about: 'Reach of the glow around each lit seam.' },
    traceSpeed: { default: 1, min: 0.8, max: 1.7, about: 'Speed at which the light runs along the seams.' },
    pulse: { default: 0.35, min: 0, max: 1, about: 'Strength of the throb on lit seams; 0 holds them steady.' },
    flare: { default: 1, min: 0.5, max: 1.8, about: 'Brightness of the flash as each seam ignites.' },
    motes: { default: 48, min: 10, max: 80, about: 'Number of glowing motes rising from the instrument.' },
    rise: { default: 1, min: 0.4, max: 2, about: 'How strongly the motes lift off the seams.' },
    spread: { default: 0.6, min: 0.25, max: 1.1, about: 'Fan angle of the rising motes in radians.' },
  },
  variants: {
    coldBlue: {
      about: 'Pale ice-blue seams flare wide and slow with a deep throb.',
      colors: ['#8fe9ff', '#2350cf', '#c9f6ff', '#ffffff'],
      params: { thickness: 0.058, halo: 0.24, traceSpeed: 0.85, pulse: 0.7, motes: 52 },
    },
    ember: {
      about: 'The joints heat to orange and gold and flare quickly like a struck forge.',
      colors: ['#ffb347', '#b23418', '#ffe08a', '#fff3d0'],
      speed: 1.15,
      params: { thickness: 0.032, halo: 0.1, traceSpeed: 1.6, pulse: 0.1, flare: 1.6 },
    },
    mini: {
      about: 'A small quick spark of light for a tiny prop in the scene.',
      scale: 0.6,
      params: { thickness: 0.03, halo: 0.09, motes: 12, traceSpeed: 1.5 },
    },
    stage: {
      about: 'A bright stage cue with broad pulsing glow and dense rising sparks.',
      intensity: 1.2,
      params: { thickness: 0.062, halo: 0.26, pulse: 0.9, flare: 1.7, motes: 76, rise: 1.7, spread: 1 },
    },
  },
  build(fx) {
    const { thickness, halo, traceSpeed, pulse, flare, motes, rise, spread } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const wob = fx.rand.next();
    const soft = fx.look.solid > 0 ? 0 : 1;
    const erode = keys([0, 0], [0.84, 0], [0.975, 1]);
    // The wooden body: a folded pair of legs meeting in the boot, a flared bell and a leaning bocal, all in 3D.
    const wood = {
      name: 'wood', erode, color: 'primary' as const, color2: 'secondary' as const, color3: 'secondary' as const,
      rim: 0.4, emissive: 0.08, fallback: 'none' as const,
    };
    const seg = 0.16 / 0.22;
    for (const base of [0.3, 0.93, 1.56, 2.19]) {
      fx.mesh({ ...wood, geometry: 'column', pos: [-0.36, 0, base / G], size: seg });
    }
    for (const base of [0.3, 0.93]) {
      fx.mesh({ ...wood, geometry: 'column', pos: [0.36, 0, base / G], size: seg });
    }
    fx.mesh({ ...wood, geometry: 'column', pos: [-0.54, 0, 0.34 / G], size: 1.08, tilt: Math.PI / 2 });
    fx.mesh({ ...wood, geometry: 'spikes', pos: [0.36, 0, 3.05 / G], size: 1.49 / G, tilt: Math.PI });
    fx.mesh({ ...wood, geometry: 'column', pos: [-0.36, 0, 2.78 / G], size: 0.62, tilt: 0.85 });

    // The glowing seams, keywork and reed, aligned to the body above.
    fx.shape(bassoonSeams, {
      name: 'seams', dur: fx.duration - 0.08, pos: [0, 1.68], size: [1.3, 2.1],
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0.9,
      p: { thick: thickness, halo, trace: traceSpeed, pulse, flare, soft, wob },
    });
    fx.light({ name: 'seams', pos: [0, 1.15], radius: 2.4, color: 'accent',
      intensity: (u) => keys([0, 0], [0.12, 0.5], [0.45, 1], [0.78, 0.9], [0.96, 0])(u) * 0.75 * k });
    fx.light({ name: 'seams', pos: [0.36, 2.7], radius: 1.9, color: 'primary',
      intensity: (u) => keys([0, 0], [0.3, 0.35], [0.7, 1], [0.8, 0.85], [0.96, 0])(u) * 0.65 * k });

    // Blue motes lifting off the warm wood in 3D.
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * fx.intensity)),
      life: [0.5, 0.95], emit: 1.0,
      from3d: { shape: 'box', w: 1.15, h: 2.4, d: 0.36, at: [0, 1.55, 0] },
      dir: Math.PI / 2, spread, speed: [0.2, 0.7], gravity: -0.55 * rise, drag: 1.2,
      size: [0.07 * k, 0.125 * k], sizeOver: keys([0, 0.5], [0.2, 1], [1, 0.55]),
      color: ['core', 'accent', 'primary'],
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]), glow: 0.85,
      flow: { strength: 0.25, scale: 0.55, scroll: 0.7, z: 0.12 },
    });
    fx.sound('chime', { at: 0.12, volume: 0.3, pitch: 0.92 });
    fx.sound('shimmer', { at: 0.75, volume: 0.22 });
  },
});
