import { defineEffect, keys } from '../../core/index.ts';
import { dewLens, dewScallop, dewStar } from '../../shapes/shell-dewdrops.ts';

// Centre, height and relative diameter of each pocket between the shell's flutes.
const pockets: [number, number, number][] = [
  [-.35, .28, .97], [.25, .04, 1.12], [.26, .54, .74], [-.12, -.23, .66],
  [.63, .16, .59], [-.65, .02, .53], [-.12, .61, .51], [-.07, .22, .44],
  [.51, -.16, .43], [-.47, -.16, .38],
];

export default defineEffect({
  id: 'water.shell-dewdrops',
  title: 'Glittering water beads on a shell',
  category: 'water',
  kind: 'drops',
  objects: ['shell'],
  use: 'Place at the centre of a beach find as water gathers on the fluted shell and catches the sun.',
  find: {
    en: ['glittering water beads on shell', 'wet scallop sparkle', 'dewdrops on a seashell', 'sun glint on droplets'],
    zh: ['贝壳上闪闪发亮的水珠', '扇贝上的露珠', '湿贝壳反光', '水滴闪光'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2,
  extent: 1.8,
  extentMax: 2.36,
  elemental: true,
  params: {
    radius: { default: 1.62, min: 1.1, max: 2.08, about: 'Half width of the shell and its pattern of drops.' },
    ribs: { default: 9, min: 6, max: 14, about: 'Number of raised folds across the fan.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of water beads gathered on the shell.' },
    bead: { default: .148, min: .096, max: .18, about: 'Radius of the large domes relative to the shell.' },
    glint: { default: .24, min: .13, max: .34, about: 'Reach of the star reflections on each drop.' },
    sweep: { default: .93, min: .48, max: 1.1, about: 'Seconds for the reflected sunlight to cross the fan.' },
    spread: { default: 1, min: .8, max: 1.07, about: 'Spacing of the wet patches around the centre.' },
  },
  variants: {
    sunrise: {
      about: 'A warm coral fan with a few large drops for a quiet morning beach find.',
      colors: ['#51d9fc', '#145086', '#ffe491', '#fffcee'],
      parts: { shell: { colors: ['#ff9161', '#932955', '#ffdda5'] } },
      params: { count: 5, bead: .18, ribs: 6, sweep: 1.1 }, speed: .8,
    },
    seaMist: {
      about: 'A finely ribbed shell speckled with tiny quick reflections after a wave.',
      colors: ['#29c4bd', '#1c4974', '#b4ffdc', '#f1ffff'],
      params: { count: 10, ribs: 14, bead: .102, glint: .155, sweep: .53 },
    },
    treasure: {
      about: 'Oversized golden glints travel across a violet shell for a rare pickup.',
      colors: ['#af66e0', '#392163', '#ffbf53', '#fffbe0'],
      params: { radius: 1.91, glint: .34, count: 7, ribs: 8 }, speed: 1.28,
    },
    dancingBead: {
      about: 'A tight cluster of bright white-gold beads flashes quick star points like one dancing bead of light.',
      colors: ['#ffd75e', '#e0721c', '#fff7cc', '#ffffff'],
      parts: { shell: { off: true }, glints: { size: 1.4 } },
      params: { radius: 1.14, count: 4, bead: .18, glint: .34, sweep: .48, spread: .8, ribs: 8 },
      speed: 1.75, glow: 2.2,
    },
  },
  build(fx) {
    const { radius, ribs, count, bead, glint, sweep, spread } = fx.p;
    const scale = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [.06, .85], [.13, 1], [.77, 1], [.89, .54], [.96, 0]);
    const sun = (u: number) => (2*u - .36) / sweep;
    fx.shape(dewScallop, {
      name: 'shell', dur: 2, size: u => scale * envelope(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ribs: Math.round(ribs), sheen: u => 1.6*sun(u) - .8 },
    });
    const n = Math.min(pockets.length, Math.max(3, Math.round(count * Math.sqrt(fx.intensity))));
    for (const [px, py, weight] of pockets.slice(0, n)) {
      const x = px * spread + fx.rand.range(-.025, .025);
      const y = py * spread + fx.rand.range(-.025, .025);
      const size = bead * weight * fx.rand.range(.94, 1.06);
      const phase = (x + .34*y + .8) / 1.6;
      const peak = .36 + sweep*phase;
      const swell = keys([0, 0], [.04 + .08*phase, 0], [.115 + .08*phase, 1.1],
        [.17 + .08*phase, 1], [.67 + .09*phase, 1], [.86 + .075*phase, 0]);
      fx.shape(dewLens, {
        name: 'beads', dur: 2, size: u => scale*size*swell(u)*envelope(u),
        pos: u => [scale*x*envelope(u), scale*y*envelope(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { gleam: u => Math.tanh(5*(sun(u)-phase)) },
      });
      // Only the broadest domes catch a full sunstar; small beads keep their sky spots.
      if (weight >= .59) {
        const life = .25 + .22*weight;
        const flash = keys([0, 0], [.28, .55], [.43, 1], [.61, .57], [1, 0]);
        const angle = fx.rand.range(-.32, .32);
        fx.shape(dewStar, {
          name: 'glints', at: peak - .43*life, dur: life,
          pos: [scale*(x - .31*size), scale*(y + .32*size)],
          size: u => scale*glint*(.4 + .84*weight)*flash(u), rot: u => angle + .56*(u-.43),
          color: 'core', color2: 'accent', color3: 'primary', glow: .65*fx.look.glow,
        });
      }
    }
    fx.sound('sparkle', { at: .36 + .32*sweep, volume: .45, pitch: 1.22 });
  },
});
