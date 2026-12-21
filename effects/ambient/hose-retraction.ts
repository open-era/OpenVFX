import { defineEffect } from '../../core/index.ts';
import { hoseGuide } from '../../shapes/hose-guide.ts';

const smooth = (x: number) => {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
};

export default defineEffect({
  id: 'ambient.hose-retraction',
  title: 'Hose coiling back into wall',
  category: 'ambient',
  use: 'Place at the wall socket when an automatic reel pulls a loose hose and its coupling back inside.',
  find: {
    en: ['hose coiling back into wall', 'retractable hose reel', 'air hose winding into a wall socket', 'pull hose back through opening'],
    zh: ['软管自动卷回墙内', '水管回收', '气管卷入墙孔', '伸缩软管收回'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.1,
  center: [-1.48, -0.76], extent: 2.45, extentMax: 3.15,
  kind: 'sweep', objects: ['wallPlate'],
  params: {
    length: { default: 3.65, min: 2.95, max: 4.28, about: 'Reach of the loose end from the wall.' },
    turns: { default: 2.45, min: 2.2, max: 3.1, about: 'Number of curls along the extended hose.' },
    radius: { default: 0.58, min: 0.48, max: 0.76, about: 'Radius of a loose bend before tension flattens it.' },
    gauge: { default: 0.18, min: 0.13, max: 0.23, about: 'Outside diameter of the rubber hose.' },
    socket: { default: 0.68, min: 0.56, max: 0.89, about: 'Half width of the wall mounting plate.' },
    bands: { default: 9, min: 4, max: 14, about: 'Number of contrasting ferrules along the hose.' },
    windTime: { default: 0.75, min: 0.56, max: 0.8, about: 'Fraction of the play spent drawing in the hose.' },
  },
  variants: {
    garden: { about: 'Wide green loops with a brass coupling reel in slowly.', colors: ['#50bb69', '#134e43', '#ffbe53', '#f5ffd6'], params: { radius: 0.72, turns: 2.2, bands: 4 }, speed: 0.84 },
    workshop: { about: 'A tightly sprung orange air line snaps into a compact guide.', colors: ['#ff781d', '#462d45', '#ffda5c', '#fff2ca'], params: { turns: 3.1, gauge: 0.135, socket: 0.57, windTime: 0.58 } },
    industrial: { about: 'A thick striped supply hose draws into a large wall plate.', colors: ['#fac845', '#23365c', '#e9533b', '#fff4c1'], params: { gauge: 0.23, bands: 13, socket: 0.88, radius: 0.48 } },
  },
  build(fx) {
    const { length, turns, radius, gauge, socket, bands, windTime } = fx.p as Record<
      'length' | 'turns' | 'radius' | 'gauge' | 'socket' | 'bands' | 'windTime', number>;
    const phase = fx.rand.range(-0.55, 0.55);
    const drop = fx.rand.range(0.89, 1.13);
    const width = gauge * (0.78 + 0.22 * Math.sqrt(fx.intensity));
    const curl = radius * (fx.reduced ? 0.42 : 1);
    const reach = length * (fx.reduced ? 0.74 : 1);
    const dock = windTime + 0.04;
    const plate = (u: number) => socket * (1 - smooth((u - dock - 0.025) / (0.955 - dock)));
    fx.shape(hoseGuide, {
      name: 'wallPlate', dur: fx.duration, facing: 'upright', pos: [0, 0, 0], size: [plate, u => plate(u) * 1.38],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { shutter: u => smooth((u - dock) / 0.075) },
    });

    // Each point has a permanent address along the rubber. The intake consumes
    // those addresses in order, straightening the nearest bend before it enters.
    const fed = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.04) / windTime));
      return t * (0.28 + 0.72 * t * (2 - t));
    };
    const point = (m: number, pulled: number, lift: number): [number, number, number] => {
      const z = Math.max(0, m - pulled);
      const free = smooth(z / 0.36);
      const r = curl * smooth((z - 0.065) / 0.36) * smooth((0.91 - m) / 0.22);
      const angle = m * turns * 2 * Math.PI + phase;
      const bow = curl * (0.75 * free + 0.52 * z) + r * 0.64 * Math.sin(angle + 0.55);
      const approach = smooth(z / 0.13);
      return [-reach * z - r * Math.sin(angle), -drop * (0.68 * free + 0.32 * z) - r * (1 - Math.cos(angle)) + lift, bow * approach];
    };
    const tube = (name: string, color: 'primary' | 'secondary' | 'accent' | 'core',
      diameter: number, lift: number, start = 0, end = 1, segments = 100) => {
      fx.ribbon({
        name, color, dur: dock * fx.duration, segments, glow: 0, taper: () => 1,
        width: u => diameter * width * smooth((end - fed(u * dock)) / 0.035),
        path: (s, u) => {
          const pulled = fed(u * dock);
          const a = Math.max(pulled, start);
          return point(a + (end - a) * s, pulled, lift * width);
        },
      });
    };
    tube('hose', 'secondary', 1.1, 0);
    tube('hose', 'primary', 0.76, 0.09);
    tube('sheen', 'core', 0.15, 0.29);
    const count = Math.round(bands);
    // Five segments per ferrule, with a collapsed edge at either end so
    // the sections between bands have zero area, even on a tight bend.
    const steps = count * 8 - 1;
    const bandStart = (i: number) => (i + 0.52) * 0.89 / count;
    const last = bandStart(count - 1) + 0.019;
    fx.ribbon({
      name: 'bands', color: 'accent', dur: dock * fx.duration, segments: steps, glow: 0,
      width: u => 1.04 * width * smooth((last - fed(u * dock)) / 0.035),
      taper: s => {
        const j = Math.round(s * steps) % 8;
        return j === 0 || j === 7 ? 0 : 1;
      },
      path: (s, u) => {
        const j = Math.round(s * steps);
        const start = bandStart(Math.floor(j / 8));
        const m = start + 0.019 * Math.max(0, Math.min(1, (j % 8 - 1) / 5));
        const pulled = fed(u * dock);
        return point(Math.max(m, pulled), pulled, 0);
      },
    });
    tube('coupling', 'secondary', 1.82, 0, 0.886, 1, 16);
    tube('coupling', 'accent', 1.52, 0.04, 0.897, 0.989, 14);
    tube('coupling', 'core', 0.31, 0.4, 0.897, 0.989, 14);
    tube('coupling', 'secondary', 1.94, 0, 0.917, 0.934, 5);
    tube('coupling', 'accent', 2.05, 0, 0.97, 0.989, 5);
    fx.sound('hit', { at: dock * fx.duration, pitch: 1.45, volume: 0.24 });
    fx.signal('docked', dock * fx.duration);
  },
});
