import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { bipolarShell } from '../../shapes/hourglass-nebula.ts';

export default defineEffect({
  id: 'cosmic.hourglass-nebula',
  title: 'Hourglass nebula',
  category: 'cosmic',
  use: 'Place the waist at a dying star to show a cross section through the two hollow lobes of its expanding gas cloud.',
  find: {
    en: ['hourglass gas cloud cross section', 'bipolar nebula', 'pinched stellar outflow', 'planetary nebula cutaway', 'twin lobes of ionized gas'],
    zh: ['沙漏状气体云横截面', '双极星云', '行星状星云剖面', '恒星喷流', '沙漏星云'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 6,
  release: 1.2,
  extent: 3.6,
  extentMax: 4.7,
  kind: 'vapour',
  objects: [],
  elemental: true,
  params: {
    reach: { default: 3.45, min: 2.85, max: 4.55, about: 'Distance from the bright waist to the end of the polar outflow.' },
    spread: { default: 0.91, min: 0.65, max: 1.08, about: 'Width of each opening relative to its height.' },
    throat: { default: 0.105, min: 0.065, max: 0.17, about: 'Width of the pinched neck between the lobes.' },
    depth: { default: 0.185, min: 0.115, max: 0.26, about: 'Thickness of the cut gas walls around each cavity.' },
    curl: { default: 0.14, min: 0.045, max: 0.23, about: 'Roughness of the turbulent edges of the gas.' },
    fronts: { default: 5, min: 2, max: 9, about: 'Number of compression fronts along the polar axis.' },
    drift: { default: 0.42, min: 0.12, max: 0.78, about: 'How far the eddies travel in each cycle.' },
    belt: { default: 0.27, min: 0.18, max: 0.4, about: 'Radius of the equatorial belt as a fraction of the outflow.' },
  },
  variants: {
    butterfly: { about: 'Wide violet lobes with a narrow neck frame a young stellar wind.', colors: ['#b582f7', '#50309b', '#ffac74'], params: { spread: 1.08, throat: 0.07, reach: 2.9, curl: 0.21 } },
    jets: { about: 'Long thin blue chambers show a fast, tightly focused outflow.', colors: ['#51bbef', '#245abe', '#adffeb'], params: { spread: 0.66, depth: 0.125, fronts: 8, drift: 0.73 }, speed: 1.35 },
    ember: { about: 'Slow copper shells surround a wide belt of cooling gas.', colors: ['#ff8442', '#9b3045', '#ffe493'], params: { belt: 0.39, depth: 0.25, drift: 0.18, fronts: 2.5 }, speed: 0.62 },
  },
  build(fx) {
    const { reach, spread, throat, depth, curl, fronts, drift, belt } = fx.p as Record<'reach' | 'spread' | 'throat' | 'depth' | 'curl' | 'fronts' | 'drift' | 'belt', number>;
    const h = reach * Math.sqrt(fx.intensity);
    const w = h * spread;
    const offset = fx.rand.next() * 6;
    const breath = (u: number) => Math.sin(TAU * u + offset);
    const shut = keys([0, 1], [0.22, 0.93], [0.64, 0.19], [0.82, 0], [1, 0]);
    const soft = fx.look.edge > 0.2;
    const close = { size: shut, alpha: soft ? keys([0, 1], [0.72, 0], [1, 0]) : 1 };

    fx.shape(bipolarShell, {
      name: 'lobes', facing: 'upright', pos: [0, 0, 0],
      size: [u => w * (1 + drift * 0.06 * breath(u)), h],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
      p: { throat, depth, curl, fronts, drift, offset }, close,
    });
    // A younger shock is still crossing the space inside the swept-up gas.
    fx.shape(bipolarShell, {
      name: 'innerFront', facing: [0.38, 0, 0.925], pos: [0, 0, 0.08],
      size: [u => w * (0.39 + 0.025 * breath(u)), u => h * (0.61 + 0.035 * breath(u))],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.36,
      alpha: soft ? 0.71 : 1,
      p: { throat: throat * 0.78, depth: depth * 0.7, curl: curl * 0.78, fronts: fronts * 0.65, drift, offset: offset + 2 },
      close: { size: keys([0, 1], [0.36, 0.6], [0.63, 0], [1, 0]) },
    });
    // The belt is viewed nearly edge-on, with the hot point inside its opening.
    fx.shape(ring, {
      name: 'belt', facing: 'floor', pos: [0, 0, 0],
      size: [1.5 * h * belt, u => 1.5 * h * belt * (0.28 + 0.04 * breath(u))],
      color: 'accent', color2: 'primary', glow: 0.52,
      p: { width: 0.16, radius: 0.48, bloom: 0.7 }, close,
    });
    fx.shape(disc, {
      name: 'nucleus', pos: [0, 0, 0.05],
      size: u => h * (0.045 + throat * 0.32) * (1 + 0.11 * breath(u)),
      color: 'accent', color2: 'core', glow: 0.8, p: { hole: -0.12, radius: 0.77 },
      close: { size: keys([0, 1], [0.52, 1.12], [0.88, 0], [1, 0]) },
    });
    fx.sound('rise', { volume: 0.24 });
    fx.sound('sparkle', { when: 'stop', volume: 0.18 });
  },
});
