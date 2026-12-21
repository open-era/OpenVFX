import { defineEffect, keys } from '../../core/index.ts';
import { poolGlaze, poolSludge, poolSuds } from '../../shapes/pool-tile-wipe.ts';

export default defineEffect({
  id: 'water.pool-tile-wipe',
  title: 'Pool tile dirt wiped clean',
  category: 'water',
  use: 'Play at the centre of a dirty pool wall when a cleaning stroke reveals the glazed tiles and grout.',
  find: {
    en: ['pool tile dirt wiped clean', 'wipe grime off swimming pool tiles', 'clean tile grout', 'scrub algae from a pool wall', 'wet mosaic tile reveal'],
    zh: ['擦净泳池瓷砖污垢', '清洗游泳池墙面', '刷掉瓷砖上的青苔', '清洁砖缝', '擦亮马赛克瓷砖'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.9, extent: 2.18, extentMax: 2.72,
  kind: 'sweep', objects: ['tiles'],
  params: {
    radius: { default: 2, min: 1.45, max: 2.55, about: 'Half-width of the cleaning area in units, including a margin for suds.' },
    columns: { default: 6, min: 4, max: 9, about: 'Number of ceramic squares across the pool wall.' },
    joint: { default: 0.05, min: 0.027, max: 0.091, about: 'Recess on each side of a tile as a fraction of its pitch.' },
    soil: { default: 0.66, min: 0.3, max: 0.93, about: 'Coverage of the mineral crust and dirt before rinsing.' },
    sweep: { default: 0.55, min: 0.4, max: 0.63, about: 'Fraction of the play that the wet edge takes to cross the tiles.' },
    slant: { default: 0.32, min: -0.48, max: 0.5, about: 'Slope of the cleaning stroke, positive for the top to lead.' },
    froth: { default: 0.12, min: 0.065, max: 0.18, about: 'Thickness of the soap ridge relative to the cleaning radius.' },
    drops: { default: 4, min: 1, max: 8, about: 'Droplets flicked out of each section of the moving ridge.' },
  },
  variants: {
    mosaic: { about: 'Rinse fine glass mosaic with a quick narrow stroke.', colors: ['#48ded6', '#174a96', '#75efff', '#f3fffe'], params: { columns: 9, joint: 0.033, sweep: 0.42, froth: 0.077 } },
    deepScrub: { about: 'Push a heavy crest of suds through thick deposits on broad tiles.', params: { columns: 4, soil: 0.91, froth: 0.18, sweep: 0.63, drops: 8, slant: -0.44 }, speed: 0.86 },
    quickPolish: { about: 'Polish a lightly spotted patch with a nearly upright pass and little spray.', scale: 0.8, speed: 1.3, params: { soil: 0.32, slant: 0.04, drops: 1, joint: 0.077, sweep: 0.46 } },
  },
  build(fx) {
    const { radius, columns, joint, soil, sweep, slant, froth, drops } = fx.p as Record<
      'radius' | 'columns' | 'joint' | 'soil' | 'sweep' | 'slant' | 'froth' | 'drops', number>;
    const salt = fx.rand.range(0.2, 9.5);
    const grid = { columns: Math.round(columns), salt };
    const calm = fx.reduced;
    const reach = 1.04 + 0.84 * Math.abs(slant);
    const start = 0.085;
    const progress = (u: number) => Math.max(0, Math.min(1, (u - start) / sweep));
    const front = (u: number) => {
      const t = progress(u);
      const travel = calm ? t : t * (0.6 + 0.4 * t * (3 - 2 * t));
      return reach * (2 * travel - 1) + 0.67 * Math.max(0, (u - start - sweep) / 0.09);
    };
    const settle = keys([0, 0.78], [0.06, 1], [0.765, 1], [0.81, 0.91], [0.9, 0.24], [0.96, 0]);
    const size = (u: number) => radius * settle(u);
    fx.shape(poolGlaze, {
      name: 'tiles', size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...grid, joint },
    });
    fx.shape(poolSludge, {
      name: 'grime', size, glow: 0, color: 'secondary', color2: 'accent', color3: 'primary', p: { ...grid, front, slant, soil },
    });
    fx.shape(poolSuds, {
      name: 'suds', size, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...grid, front, slant, froth: froth * Math.min(1.35, Math.sqrt(fx.intensity)) },
    });
    // Sample the sloping crest at successive heights so spray starts where the dirt comes loose.
    for (let i = 0; i < 7; i++) {
      const u = start + (0.24 + i * 0.093) * sweep;
      const y = fx.rand.range(-0.54, 0.54);
      const x = front(u) + slant * y - 0.126 * y * y;
      fx.sprites({
        name: 'spray', at: u * fx.duration, sprite: 'mote', count: drops * fx.intensity,
        from: { shape: 'disc', at: [radius * x, radius * y], r: radius * froth * 0.42 },
        life: [0.14, 0.31], dir: 0.3, spread: 2.1, speed: calm ? [0.16, 0.42] : [0.55, 1.6],
        gravity: 3.4, drag: 2.8, size: [0.036, 0.072], sizeOver: t => 1 - t * t,
        color: ['core', 'primary', 'accent'], glow: 0.16,
      });
    }
    fx.sound('sweep', { at: (start + sweep * 0.18) * fx.duration, volume: 0.38, pitch: 0.9 });
  },
});
