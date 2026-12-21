import { defineEffect } from '../../core/index.ts';
import { processionFlame } from '../../shapes/procession-flame.ts';
import { glow } from '../../shapes/basic.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'fire.torch-procession',
  title: 'Torch procession trailing embers',
  category: 'fire',
  use: 'Place at the midpoint of a parade route for a line of bobbing torches marching right and shedding glowing cinders.',
  find: {
    en: ['torch procession trailing embers', 'marching torches', 'torchlight parade', 'line of flaming torches', 'festival torch ember wake'],
    zh: ['火把游行拖着余烬', '火炬巡游', '火把队伍', '行进的火炬拖出火星'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.4, extent: 3.95, extentMax: 5.4,
  elemental: true, kind: 'flame', objects: ['torches'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of torches carried in single file.' },
    spacing: { default: 0.98, min: 0.8, max: 1.2, about: 'Distance between successive torch bearers.' },
    travel: { default: 2.65, min: 1.4, max: 3.8, about: 'Distance the company marches across the scene.' },
    stride: { default: 0.11, min: 0.03, max: 0.2, about: 'Rise and dip of the torches with each step.' },
    height: { default: 0.74, min: 0.52, max: 0.98, about: 'Height of the flame above each cup.' },
    shaft: { default: 1.04, min: 0.69, max: 1.4, about: 'Length of the wrapped torch handles.' },
    embers: { default: 4, min: 2, max: 7, about: 'Cinders shed in each small gust.' },
    drift: { default: 1.05, min: 0.45, max: 1.65, about: 'Speed at which the ember wake peels back from the flame.' },
  },
  variants: {
    vigil: { about: 'Four tall, steady lights walk slowly in a quiet vigil.', speed: 0.72, params: { count: 4, spacing: 1.2, stride: 0.035, height: 0.92, shaft: 1.32, embers: 2 } },
    firebrand: { about: 'A fast march with tall fires throwing a dense shower of coals.', speed: 1.24, params: { height: 0.98, drift: 1.6, embers: 7, travel: 3.7 } },
    spiritTrain: { about: 'A close file of blue ghost flames floats along without handles.', colors: ['#227fd8', '#4734ac', '#59f3eb'], parts: { torches: { off: true } }, params: { count: 6, spacing: 0.87, stride: 0.17, height: 0.95 } },
  },
  build(fx) {
    const { count, spacing, travel, stride, height, shaft, embers, drift } = fx.p as Record<
      'count' | 'spacing' | 'travel' | 'stride' | 'height' | 'shaft' | 'embers' | 'drift', number>;
    const n = Math.round(count);
    const calm = fx.reduced ? 0.32 : 1;
    const power = Math.sqrt(fx.intensity);
    const turn = Math.PI * 2;
    const line = Array.from({ length: n }, (_, i) => {
      // The last bearer is furthest away; the leader passes nearest the viewer.
      const rank = i / (n - 1);
      const scale = 0.78 + 0.32 * rank;
      const lane = (i - (n - 1) / 2) * spacing;
      const phase = turn * fx.rand.next();
      const gait = (u: number) => phase + u * turn * (fx.reduced ? 2 : 5.4);
      const x = (u: number) => lane + (u - 0.5) * travel * calm + 0.045 * calm * Math.cos(gait(u));
      const y = (u: number) => 0.02 + (0.5 - rank) * 0.69 + stride * calm * Math.sin(gait(u));
      const open = (u: number) => smooth((u - 0.09 * (1 - rank)) / 0.12) * smooth((0.97 - 0.08 * rank - u) / 0.14);
      const lean = (u: number) => 0.17 + 0.065 * calm * Math.sin(gait(u) + 0.7);
      const heat = (u: number) => scale * height * power * open(u) * (1 + 0.09 * calm * Math.sin(phase + 52 * u));
      const stem = (u: number) => shaft * scale * open(u);
      return { x, y, rank, phase, scale, heat, stem, lean, open };
    });
    for (const { x, y, heat } of line) {
      fx.shape(glow, {
        name: 'radiance', pos: u => [x(u) - 0.07 * heat(u), y(u) + 0.3 * heat(u)],
        size: u => heat(u) * 1.07, color: 'primary', glow: 0.85,
        alpha: fx.look.solid > 0 ? 0.12 : 0.48, p: { radius: 0.94, power: 2.6 },
      });
    }
    for (const { rank, x, y, scale, open, stem, lean } of line) {
      const end = 0.97 - 0.08 * rank;
      fx.ribbon({
        name: 'torches', dur: end * fx.duration, segments: 24,
        path: (s, t) => {
          const u = t * end;
          const offset = (1 - s) * stem(u);
          return [x(u) - offset * lean(u), y(u) - offset];
        },
        width: t => 0.36 * scale * open(t * end), alpha: t => smooth((1 - t) / 0.1),
        taper: s => s < 0.71 ? 0.29 + 0.09 * s : s < 0.77 ? 0.58 : 0.44 + 0.56 * (s - 0.77) / 0.23,
        color: ['secondary', 'secondary', 'secondary', 'primary', 'accent', 'secondary', 'primary'],
      });
    }
    for (const { x, y, heat, phase } of line) {
      fx.volume({
        name: 'flames', material: 'fire', fallback: processionFlame, thickness: 0.52, turbulence: 0.43 * calm,
        pos: u => [x(u) - 0.096 * heat(u), y(u) + 0.43 * heat(u)],
        size: [u => 0.72 * heat(u), u => 0.63 * heat(u)], rot: 0.22,
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0.48,
        p: { phase, speed: (8 + fx.rand.next() * 4) * calm },
      });
    }
    for (const { rank, scale, x, y, heat, open } of line) {
      // Sample the moving cup at each gust, not at the current frame. The released
      // coals are free to rise, drift sideways and fan out in depth from there.
      for (let j = 0; j < 12; j++) {
        const u = 0.1 + (1 - rank) * 0.075 + (j + fx.rand.next() * 0.65) * 0.056;
        const remaining = Math.min(0.82, (0.96 - u) * fx.duration);
        const px = x(u) - heat(u) * 0.12;
        const py = y(u) + heat(u) * 0.4;
        const radius = 0.075 * scale;
        const cinder = scale * (fx.look.solid > 0 ? 0.075 : 0.135);
        fx.sprites({
          name: 'embers', at: u * fx.duration, sprite: 'spark', count: embers * fx.intensity,
          from: { shape: 'disc', at: [px, py], r: radius },
          flight: { from3d: { shape: 'sphere', at: [px, py, 0], r: radius }, tilt: (fx.rand.next() - 0.5) * 0.86, flowZ: 0.18 },
          dir: 2.68, spread: 1.12, speed: [0.34 * drift * calm, 1.44 * drift * calm],
          life: [remaining * 0.48, remaining], gravity: -1.82 * calm, drag: 0.65,
          size: [0.54 * cinder, cinder], aspect: [1.1, 1.85], rot: 'velocity',
          sizeOver: t => (1 - t ** 3) * open(u), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9,
        });
      }
    }
    fx.sound('whoosh', { at: 0.16, pitch: 0.64, volume: 0.33 });
    fx.sound('whoosh', { at: 1.62, pitch: 0.79, volume: 0.22 });
  },
});
