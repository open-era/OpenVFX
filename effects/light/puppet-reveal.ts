import { defineEffect, keys } from '../../core/index.ts';
import { puppet, puppetBeam } from '../../shapes/puppet-reveal.ts';

export default defineEffect({
  id: 'light.puppet-reveal',
  title: 'Wireframe puppet reveal',
  category: 'light',
  use: 'Place at the waist of a spawning character to sweep a solid outer body over a marionette rig.',
  find: {
    en: ['wireframe puppet revealing outer body', 'marionette skin materializes', 'mesh mannequin to solid figure', 'character reconstruction scan'],
    zh: ['线框木偶显现外壳', '提线人偶实体化', '角色网格重建', '扫描生成身体'],
  },
  events: ['spawn', 'respawn'],
  timing: 'once',
  duration: 2.4,
  extent: 1.66,
  extentMax: 2.08,
  kind: 'sweep',
  objects: ['wireframe', 'shell', 'strings'],
  params: {
    size: { default: 1.54, min: 1.1, max: 1.94, about: 'Half-height of the marionette stage.' },
    build: { default: 1, min: 0.83, max: 1.16, about: 'Thickness of the torso, head and articulated limbs.' },
    stance: { default: 0.2, min: 0.135, max: 0.33, about: 'Distance of each ankle from the centre line.' },
    bend: { default: 0.58, min: 0.12, max: 1.15, about: 'Angle of the raised and lowered forearms in radians.' },
    rows: { default: 11, min: 6, max: 16, about: 'Number of cross wires per unit of the figure grid.' },
    gauge: { default: 0.012, min: 0.008, max: 0.021, about: 'Gauge of the wire lattice and suspension cords.' },
    sweep: { default: 0.5, min: 0.34, max: 0.61, about: 'Fraction of the play the scan takes to reach the crown.' },
    beam: { default: 0.016, min: 0.009, max: 0.032, about: 'Thickness of the scan filament and its diamond tips.' },
  },
  variants: {
    porcelain: { about: 'Fine blue threads reveal a slender ivory doll in a slow inspection.',
      colors: ['#f8ead2', '#295397', '#69dbea'], speed: 0.8, params: { build: 0.86, stance: 0.15, gauge: 0.009, sweep: 0.6 } },
    sentry: { about: 'A broad copper guard locks into a wide stance with a quick scan.',
      colors: ['#ff963f', '#893354', '#f9ea83'], params: { build: 1.15, stance: 0.32, bend: 0.17, beam: 0.028, sweep: 0.36 } },
    dancer: { about: 'A small violet puppet lifts one hand high and sheds its strings.',
      colors: ['#b779ff', '#512caf', '#ff9aca'], scale: 0.78, params: { bend: 1.14, rows: 7, stance: 0.14 }, parts: { strings: { off: true } } },
  },
  build(fx) {
    const { size, build, stance, bend, rows, gauge, sweep, beam } = fx.p as Record<
      'size' | 'build' | 'stance' | 'bend' | 'rows' | 'gauge' | 'sweep' | 'beam', number>;
    const span = size * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 0.16 - 0.08;
    const arm = (u: number) => bend + phase - 0.29 * Math.max(0, 1 - u / 0.56) ** 2;
    const emerge = keys([0, 0], [0.065, 0.93], [0.12, 1], [0.8, 1], [0.87, 0.91], [0.96, 0]);
    const radius = (u: number) => span * emerge(u);
    const end = 0.16 + sweep;
    const level = keys([0, -0.97], [0.16, -0.97], [end, 0.96], [1, 0.96]);
    const release = end + 0.05;
    const tension = keys([0, 0], [0.09 / release, 1], [(end - 0.07) / release, 1], [1, 0]);
    const cordRadius = (u: number) => radius(u * release);
    fx.ribbon({
      name: 'strings', dur: release * fx.duration, taper: () => 1, segments: 4, color: ['accent', 'primary', 'accent'],
      width: u => span * 0.044 * tension(u),
      path: (s, u) => [(s - 0.5) * cordRadius(u) * 0.87, cordRadius(u) * 0.96, (s - 0.5) * cordRadius(u) * 0.36],
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'strings', dur: release * fx.duration, taper: () => 1, segments: 3, color: ['accent', 'primary', 'secondary'],
        width: u => (0.016 + gauge) * span * tension(u),
        path: (s, u) => {
          const angle = arm(u * release);
          const x = side * (0.343 + 0.26 * Math.cos(angle));
          const y = 0.152 + side * (0.045 + 0.26 * Math.sin(angle));
          const z0 = side * 0.06, z1 = side * 0.157;
          return [cordRadius(u) * (x + (side * 0.38 - x) * s), cordRadius(u) * (y + (0.96 - y) * s), cordRadius(u) * (z0 + (z1 - z0) * s)];
        },
      });
    }
    const rig = { build, stance, bend: arm, gauge, rows, level };
    fx.shape(puppet, { name: 'wireframe', pos: [0, 0, -0.06], facing: 'upright', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...rig, skin: 0 }, glow: 0.3 });
    fx.shape(puppet, { name: 'shell', pos: [0, 0, 0.02], facing: 'upright', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...rig, skin: 1 }, glow: 0 });
    const widen = keys([0, 0], [0.1, 0], [0.17, 1], [end - 0.01, 1], [end + 0.06, 0]);
    fx.ribbon({
      name: 'scan', segments: 32, taper: () => 1, color: ['accent', 'core', 'primary', 'accent'], glow: 0.65,
      width: u => span * beam * 2.1 * widen(u), alpha: widen,
      path: (s, u) => {
        const a = s * Math.PI * 2;
        const rx = span * 0.812 * widen(u);
        return [Math.cos(a) * rx, radius(u) * level(u), Math.sin(a) * rx * 0.56];
      },
    });
    fx.shape(puppetBeam, { name: 'scan', size: [u => span * widen(u), u => 0.16 * span * widen(u)], pos: u => [0, radius(u) * level(u), 0], facing: 'upright',
      p: { weight: beam }, color: 'accent', color2: 'primary', color3: 'core', glow: 0.65 });
    fx.sound('shield', { at: 0.16 * fx.duration, volume: 0.55 });
    fx.sound('pop', { at: end * fx.duration, volume: 0.36 });
    fx.signal('revealed', end * fx.duration);
  },
});
