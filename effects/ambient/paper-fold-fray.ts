import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paperFoldFray } from '../../shapes/paper-fold-fray.ts';

type Controls = 'span' | 'depth' | 'gap' | 'fibers' | 'length' | 'curl' | 'tearTime' | 'corner';
const duration = 1.9;

function draw(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, depth, gap, fibers, length, curl, tearTime, corner } = fx.p as Record<Controls, number>;
    const tilt = 0.11 + 0.15 * fx.rand.next();
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const size = (u: number) => span * Math.sqrt(fx.intensity) * ease.outCubic(clamp01(u / 0.13)) *
      (1 - ease.smooth(clamp01((u - 0.73) / 0.24)));
    const front = (u: number) => calm ? 0.82 + 0.44 * ease.smooth(clamp01(u / 0.62)) :
      1.24 * ease.inOut(clamp01((u - 0.09) / tearTime));
    const p = { depth, gap, front, grain: 2 + fx.rand.next() * 21, turn: corner };
    const sheet = { size, rot: tilt, dur: duration, glow: 0, facing: 'upright' as const };
    const peel = (u: number) => ease.outCubic(clamp01(front(u) / 0.8));
    const backZ = (u: number) => (-0.015 - 0.055 * peel(u)) * size(u);
    const frontZ = (u: number) => (0.015 + 0.065 * peel(u)) * size(u);
    // Split the doubled sheet so the front ply and its ruling peel forward in 3D as the tear advances.
    fx.shape(paperFoldFray, { ...sheet, name: 'paper', pos: u => [0, 0, backZ(u)], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0, ply: 1 } });
    fx.shape(paperFoldFray, { ...sheet, name: 'split', pos: u => [0, 0, 0.005 * size(u)], color: 'core', color2: 'accent', color3: 'primary', p: { ...p, layer: 2 } });
    fx.shape(paperFoldFray, { ...sheet, name: 'paper', pos: u => [0, 0, frontZ(u)], color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 0, ply: 2 } });
    fx.shape(paperFoldFray, { ...sheet, name: 'rules', pos: u => [0, 0, frontZ(u) + 0.014 * size(u)], color: 'accent', color2: 'secondary', p: { ...p, layer: 1 } });

    // Each tuft has a broad peeled sliver and a finer strand with its own 3D curl out of the split seam.
    const count = Math.round(fibers * Math.sqrt(fx.intensity));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.2 + 0.6 * fx.rand.next()) / count;
      const lean = (fx.rand.next() - 0.52) * 1.28;
      const reach = length * (0.46 + 0.54 * fx.rand.next());
      const phase = fx.rand.next() * Math.PI * 2;
      for (let strand = 0; strand < 2; strand++) {
        const drift = lean + strand * (0.38 - fx.rand.next() * 0.76);
        const height = reach * (strand ? 0.55 : 1);
        const bend = (fx.rand.next() - 0.5) * curl;
        const curlZ = (fx.rand.next() - 0.5) * curl * (strand ? 0.9 : 1.15);
        const width = (strand ? 0.027 : 0.054) * (0.72 + 0.62 * fx.rand.next());
        const sprout = (u: number) => ease.outCubic(clamp01((front(u) - t) / 0.26));
        const fiberLife = 0.94;
        fx.ribbon({ name: 'fibers', dur: duration * fiberLife, segments: 8, glow: 0,
          color: strand ? ['primary', 'core'] : ['accent', 'core', 'accent'],
          head: u => 1 - ease.smooth(clamp01((u - 0.82) / 0.17)),
          width: u => width * size(u * fiberLife) * sprout(u * fiberLife), taper: s => 1.12 - 1.04 * s,
          path(s, age) {
            const u = age * fiberLife;
            const k = sprout(u), scale = size(u);
            const flex = calm ? 0 : 0.1 * Math.sin(phase + 17 * u + s * 3);
            const root = 1.48 * t - 0.74;
            const sweep = height * k * s * (drift + s * (bend * 1.3 + flex));
            // At either corner, fibers comb back along the sheet instead of splaying past it.
            const room = 0.85 - Math.sign(sweep) * root;
            const x = root + room * Math.tanh(sweep / room);
            const y = 0.33 + k * (height * s * (1 - Math.abs(bend) * s * s * 0.82) + gap * (s - 0.38));
            const baseZ = (strand ? 0.02 : -0.02) * peel(u);
            const z = baseZ + k * s * height * (curlZ * (0.65 + s * 1.15) + flex * 0.65);
            return [scale * (x * cos - y * sin), scale * (x * sin + y * cos), scale * z];
          },
        });
      }
    }
    fx.sound('whoosh', { at: 0.18 + tearTime * 0.44, volume: 0.16, pitch: 1.72 });
  };
}

export default defineEffect({
  id: 'ambient.paper-fold-fray', title: 'Fraying folded paper edges', category: 'ambient',
  use: 'Play at the centre of a worn note as the folded edge splits and loose paper fibers curl out of the seam.',
  find: {
    en: ['fraying folded paper edges', 'frayed paper crease', 'torn note fibers', 'paper fold splitting', 'ragged paper fringe'],
    zh: ['折纸边缘起毛', '纸张折痕开裂', '纸边纤维散开', '纸页毛边', '纸纤维翘起'],
  },
  events: ['ui.select'], timing: 'once', duration, extent: 2.1, extentMax: 2.85,
  kind: 'peel', objects: ['paper', 'rules'],
  params: {
    span: { default: 2.1, min: 1.4, max: 2.7, about: 'Scale of the sheet and its torn edge in units.' },
    depth: { default: 0.84, min: 0.57, max: 1.04, about: 'Distance from the fold to the foot of the note relative to span.' },
    gap: { default: 0.13, min: 0.065, max: 0.19, about: 'Separation of the two plies at each torn notch.' },
    fibers: { default: 18, min: 7, max: 27, about: 'Number of tufts pulled from the fold.' },
    length: { default: 0.32, min: 0.15, max: 0.44, about: 'Reach of the longest loose fibers relative to span.' },
    curl: { default: 1.05, min: 0.24, max: 1.65, about: 'Sideways bend at the tips of the fibers.' },
    tearTime: { default: 0.48, min: 0.25, max: 0.63, about: 'Fraction of the play for the tear to cross the crease.' },
    corner: { default: 0.22, min: 0.12, max: 0.32, about: 'Width of the folded lower corner relative to span.' },
  },
  variants: {
    parchment: { about: 'An old parchment sheds long curled fibers along a wide irregular split.',
      colors: ['#e7b776', '#82532f', '#fff1ba'], params: { gap: 0.18, length: 0.43, curl: 1.6, tearTime: 0.61 }, parts: { rules: { off: true } } },
    ticket: { about: 'A small narrow ticket opens quickly into a short fine fringe.',
      colors: ['#f48276', '#952a50', '#ffe69d'], params: { depth: 0.58, span: 1.55, fibers: 25, length: 0.16, tearTime: 0.27 } },
    notebook: { about: 'A tall blue notebook leaf tears into a handful of coarse tufts.',
      colors: ['#86c4e3', '#2f517b', '#e85877'], params: { depth: 1.03, fibers: 8, corner: 0.31, curl: 0.4, length: 0.39 } },
    glowingCut: { about: 'A quick slash opens a wide seam along the paper edge that glows like hot embers with a few short fiber sparks.',
      colors: { primary: '#e8d3a8', secondary: '#a9763f', accent: '#ff620e', core: '#ffd45e' },
      glow: 3, params: { gap: 0.19, fibers: 7, length: 0.15, curl: 0.26, tearTime: 0.28, corner: 0.13 },
      parts: { split: { blend: 'add' }, fibers: { blend: 'add' } } },
  },
  build: draw(false), reduced: draw(true),
});
