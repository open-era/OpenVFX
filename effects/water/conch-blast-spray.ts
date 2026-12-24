import { defineEffect, ease, fall, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'water.conch-blast-spray',
  title: 'Conch blast spray',
  category: 'water',
  use: 'Play at the mouth of a conch when it sounds, pointing along the blast to throw a short fan of seawater.',
  find: {
    en: ['conch blast sends spray outward', 'conch horn spray', 'seashell trumpet', 'fan of sea spray', 'water blast', 'briny shockwave'],
    zh: ['吹响海螺', '海螺号角', '扇形水花', '海水向外喷溅', '水雾冲击波'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 0.65, center: [1.2, 0], extent: 2.35, extentMax: 3.65,
  kind: 'spray', objects: [], elemental: true,
  params: {
    count: { default: 32, min: 14, max: 58, about: 'Number of large drops flung out on the first note.' },
    spread: { default: 1.48, min: 0.78, max: 1.95, about: 'Opening angle of the water fan in radians.' },
    speed: { default: 12, min: 8, max: 15, about: 'Launch speed of the leading drops in units per second.' },
    bead: { default: 0.122, min: 0.078, max: 0.16, about: 'Radius of the largest beads of spray.' },
    crest: { default: 0.125, min: 0.06, max: 0.21, about: 'Thickness of the two bowed pressure crests.' },
    streams: { default: 7, min: 4, max: 10, about: 'Number of curling tongues that peel off the mouth.' },
    pull: { default: 5, min: 1, max: 9, about: 'Downward acceleration of the scattered drops.' },
  },
  variants: {
    whistle: { about: 'A quick, narrow call with a few long-reaching beads.', speed: 1.25, params: { spread: 0.8, speed: 14, count: 16, streams: 4, crest: 0.075 } },
    breakers: { about: 'A broad, frothy blast for a heavy sea horn.', params: { spread: 1.9, streams: 10, count: 54, bead: 0.12, crest: 0.19 }, colors: ['#23b8b1', '#105189', '#85ebdc', '#f7ffff'] },
    pearl: { about: 'A gentle pearlescent puff with large drops hanging in the air.', colors: ['#efbfea', '#836ac5', '#98edff', '#fff5e5'], params: { speed: 8, pull: 1.2, bead: 0.13, count: 20 }, speed: 0.82, parts: { echo: { off: true } } },
    slurry: { about: 'Thick muddy slurry droplets fan outward in heavy brown clods that sink quickly.', colors: ['#6b4a2b', '#33210f', '#b28b54', '#d9c08c'], params: { speed: 9.5, spread: 1.6, count: 36, bead: 0.16, crest: 0.18, streams: 6, pull: 7 }, speed: 0.88, density: 1.15, glow: 0.75 },
  },
  build(fx) {
    const { count, spread, speed, bead, crest, streams, pull } = fx.p as Record<'count' | 'spread' | 'speed' | 'bead' | 'crest' | 'streams' | 'pull', number>;
    const strength = Math.sqrt(fx.intensity);
    const launch = speed * (fx.reduced ? 0.65 : 1);
    const axis = fx.rand.range(0.025, 0.105);
    const phase = fx.rand.angle();

    // Two successive bows of pressure open only on the forward side of the shell.
    for (let i = 0; i < 2; i++) {
      const reach = launch * (i ? 0.134 : 0.211);
      fx.ribbon({
        name: i ? 'echo' : 'crest', at: i * 0.061, dur: i ? 0.225 : 0.32, segments: 36,
        path(s, u) {
          const a = axis + (s - 0.5) * spread * (1.12 - i * 0.18) * (0.72 + 0.28 * u);
          const r = reach * (0.035 + 0.965 * (1 - (1 - u) ** 2.35));
          return [r * Math.cos(a), r * Math.sin(a)];
        },
        width: u => crest * strength * (i ? 0.72 : 1) * (1 - u * u),
        taper: s => Math.sin(Math.PI * s) ** 0.62,
        color: i ? ['primary', 'accent', 'primary'] : ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.28,
      });
    }

    // Each tongue pinches free, leaving negative space behind the moving fan.
    const n = Math.round(streams);
    for (let i = 0; i < n; i++) {
      const side = (i + fx.rand.range(-0.19, 0.19)) / (n - 1) - 0.5;
      const arc = side * spread;
      const reach = launch * fx.rand.range(0.129, 0.18);
      const curl = fx.rand.range(-0.085, 0.085);
      const width = bead * strength * fx.rand.range(1.25, 2.15);
      fx.ribbon({
        name: 'spouts', at: fx.rand.range(0, 0.03), dur: fx.rand.range(0.22, 0.31), segments: 18,
        path(s, u) {
          const t = ease.outCubic(u) * (s + (1 - s) * u * u);
          const a = axis + arc * (0.65 + 0.35 * t) + curl * Math.sin(t * Math.PI);
          return [reach * t * Math.cos(a), reach * t * Math.sin(a)];
        },
        taper: s => Math.sin(Math.PI * s) ** 0.55 * (0.55 + s),
        width: u => width * (1 - u * u),
        color: i % 2 ? ['secondary', 'primary', 'core'] : ['primary', 'accent', 'primary'], glow: 0.16,
      });
    }

    // Deep, heavy beads lag behind the bright leading edge and show the second water tone.
    for (const heavy of [true, false]) {
      fx.sprites({
        name: 'drops', sprite: 'drop', count: count * fx.intensity * (heavy ? 0.42 : 0.58), emit: 0.055,
        life: heavy ? [0.36, 0.55] : [0.31, 0.52], dir: axis, spread,
        speed: heavy ? [launch * 0.58, launch * 0.87] : [launch * 0.72, launch], gravity: pull, drag: 3.1,
        size: heavy ? [bead * 0.79, bead] : [bead * 0.65, bead * 0.94],
        rot: 'velocity', velocityStretch: { amount: 0.11, max: 2.1 },
        sizeOver: keys([0, 0.33], [0.26, 1], [0.68, 0.96], [1, 0]), alphaOver: fall(0.7),
        color: heavy ? ['primary', 'secondary', 'secondary', 'primary'] : ['core', 'primary', 'accent', 'primary'], glow: 0.31,
      });
    }
    fx.sprites({
      name: 'foam', sprite: 'mote', at: 0.034, count: 1.12 * count * fx.intensity, emit: 0.063,
      from: { shape: 'arc', r: bead, a0: phase, a1: phase + Math.PI },
      dir: axis, spread: spread * 1.14, speed: [launch * 0.36, launch * 0.95], gravity: pull * 0.7, drag: 4.3,
      life: [0.21, 0.46], size: [bead * 0.31, bead * 0.77],
      sizeOver: keys([0, 0.25], [0.32, 1], [0.48, 1], [1, 0]), alphaOver: fall(0.58),
      color: ['accent', 'core', 'primary'], glow: 0.36,
    });
    fx.feel({ shake: 0.08 });
    fx.sound('hit', { pitch: 0.72, volume: 0.42 });
  },
});
