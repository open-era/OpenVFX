import { defineEffect, keys } from '../../core/index.ts';
import { plankCover, simmerPot } from '../../shapes/steam-lid-rattle.ts';

const period = 3;
type Controls = 'radius' | 'depth' | 'grip' | 'beats' | 'lift' | 'tilt' | 'puffs' | 'size' | 'rise' | 'spread';

export default defineEffect({
  id: 'ambient.steam-lid-rattle',
  title: 'Steam rattling a wooden pot lid',
  category: 'ambient',
  use: 'Place at the centre of a cooking pot rim when a rolling boil starts knocking the wooden cover loose.',
  find: {
    en: ['steam shaking wooden pot cover', 'wooden lid rattling', 'boiling pot lid bouncing', 'steam escaping under a lid', 'saucepan clatter'],
    zh: ['蒸汽顶起木锅盖', '木锅盖抖动', '沸腾的锅冒蒸汽', '锅盖咯噔作响'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: period, release: 0.62,
  extent: 2.12, extentMax: 2.85, center: [0, 0.26],
  kind: 'vapour', objects: ['pot', 'lid'], elemental: true,
  params: {
    radius: { default: 1.46, min: 1.08, max: 1.78, about: 'Scale of the pot, cover and spacing of the steam vents.' },
    depth: { default: 0.72, min: 0.5, max: 0.9, about: 'Depth of the pot below its lip in pot radii.' },
    grip: { default: 0.19, min: 0.13, max: 0.31, about: 'Height of the bridge handle above the boards.' },
    beats: { default: 6, min: 4, max: 8, about: 'Number of knocks in each boil and rest cycle.' },
    lift: { default: 0.21, min: 0.09, max: 0.32, about: 'Maximum distance the lid jumps off the lip.' },
    tilt: { default: 0.16, min: 0.045, max: 0.25, about: 'Angle of the alternating sideways rock in radians.' },
    puffs: { default: 10, min: 5, max: 18, about: 'Number of steam lobes squeezed out per knock.' },
    size: { default: 0.195, min: 0.12, max: 0.275, about: 'Radius of the expanding steam curls.' },
    rise: { default: 5, min: 3, max: 6.6, about: 'Buoyancy of the steam after its sideways escape.' },
    spread: { default: 1.38, min: 0.75, max: 1.92, about: 'Speed of the jets leaving the gap under the boards.' },
  },
  variants: {
    slowSimmer: {
      about: 'An earthenware stew pot gives the lid a few gentle taps.',
      speed: 0.77, colors: ['#c66a43', '#63342b', '#ffc474'],
      params: { beats: 4, lift: 0.1, tilt: 0.06, size: 0.14, spread: 0.82 },
    },
    rollingBoil: {
      about: 'A deep stockpot knocks hard and sends dense steam out both sides.',
      speed: 1.24, params: { beats: 8, depth: 0.87, lift: 0.31, tilt: 0.23, puffs: 16, size: 0.25 },
    },
    bambooSteamer: {
      about: 'A shallow honey-coloured bamboo basket exhales tall narrow wisps.',
      colors: ['#d78c3d', '#784224', '#ffe5a3'], parts: { steam: { colors: ['#b8e4ee', '#6c99b3', '#fffcee'] } },
      params: { grip: 0.14, depth: 0.51, rise: 6.5, spread: 0.78, beats: 5, lift: 0.13 },
    },
    firelitPulse: {
      about: 'Steam swells in glowing ember pulses above a dark iron pot lit by firelight.',
      colors: ['#3b3739', '#161416', '#a85c2c'], glow: 1.3, speed: 1.08,
      parts: { steam: { colors: ['#ff6414', '#ff9d36', '#ffe2a0'], glow: 1.5 } },
      params: { beats: 8, lift: 0.27, tilt: 0.2, puffs: 14, size: 0.22, rise: 5.6, spread: 1.5, depth: 0.62 },
    },
  },
  build(fx) {
    const { radius, depth, grip, beats, lift, tilt, puffs, size, rise, spread } = fx.p as Record<Controls, number>;
    const calm = fx.reduced ? 0.26 : 1;
    const n = Math.round(beats);
    const stride = 1.89 / (n - 1);
    const firstSide = fx.rand.range(0, 1) > 0.5 ? 1 : -1;
    const close = { size: keys([0, 1], [0.19, 0.92], [0.68, 0.18], [0.8, 0]) };
    const steamClose = { size: keys([0, 1], [0.32, 0]) };
    const knocks = Array.from({ length: n }, (_, i) => ({
      start: 0.055 + stride*i, side: i % 2 ? -firstSide : firstSide,
      force: fx.rand.range(0.64, 1) * (i === n-1 ? 1.15 : 1),
      duration: Math.min(stride, 0.44) * fx.rand.range(0.83, 0.99),
    }));
    // Each knock pivots about the low lip. A short, smaller rebound follows contact.
    const jump = keys([0, 0], [0.18, 0.8], [0.34, 1], [0.5, 0.83], [0.7, 0], [0.82, 0.19], [1, 0]);
    const rock = (u: number) => {
      const t = u * period;
      const beat = knocks[Math.floor((t - 0.055) / stride)];
      if (!beat) return 0;
      return beat.side * beat.force * calm * jump((t - beat.start) / beat.duration);
    };
    fx.shape(simmerPot, {
      name: 'pot', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { depth }, glow: 0, close,
    });
    for (const { start, side, force, duration } of knocks) {
      // A broad vent along the tangent of the rim, alternating front and rear in depth.
      const z = radius * fx.rand.range(-0.25, 0.25);
      const x = side * Math.sqrt((0.705*radius)**2 - z*z);
      const reach = spread * force * (fx.reduced ? 0.6 : 1);
      const lobe = size * (fx.look.solid > 0 ? 1.12 : 2.1);
      fx.field({
        name: 'steam', sprite: 'puff', at: start, emit: Math.min(0.22, 0.72*duration),
        from3d: { shape: 'box', at: [x, 0.045, z], w: 0.07, h: 0.06, d: 0.33*radius },
        count: puffs * fx.intensity, life: [0.54, 0.79],
        dir: side > 0 ? 0.48 : Math.PI-0.48, spread: 0.63, tilt: z*0.91,
        speed: [reach*0.48, reach*1.25], gravity: -rise, drag: 1.75, aspect: [1.05, 1.45],
        flow: { strength: 0.26*calm, z: 0.35, scale: 0.4, scroll: 3 },
        size: [0.66*lobe, lobe], sizeOver: keys([0, 0.19], [0.24, 0.77], [0.58, 1.13], [0.82, 0.89], [1, 0]),
        alphaOver: keys([0, 0.78], [0.32, 0.9], [0.74, 0.57], [1, 0]),
        color: ['primary', 'accent', 'core', 'core'], spin: [-2.5, 2.5], glow: 0.12, close: steamClose,
      });
      fx.sound('hit', { at: start + 0.7*duration, volume: 0.18*force, pitch: 1.16 + force*0.46 });
    }
    fx.shape(plankCover, {
      name: 'lid', size: radius, color: 'primary', color2: 'secondary', color3: 'accent',
      pos: u => [0.048*rock(u), 0.036*radius + Math.abs(rock(u))*Math.max(lift, 0.64*radius*tilt)],
      rot: u => tilt*rock(u), p: { phase: fx.rand.range(0, 6.28), grip }, glow: 0, close,
    });
  },
});
