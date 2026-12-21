import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'impact.carpet-fibers',
  title: 'Carpet fiber burst',
  category: 'impact',
  use: 'Place at the scuff on a rug when a heel or a glancing hit pulls loose a pinch of yarn.',
  find: {
    en: ['small burst of carpet fibers', 'rug fibres flying up', 'carpet scuff', 'frayed yarn tufts', 'loose threads', 'rug lint puff'],
    zh: ['地毯纤维飞溅', '地毯绒毛扬起', '地毯擦痕', '毛线散开', '绒屑飞散'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once',
  duration: 0.68,
  extent: 1.2,
  extentMax: 1.7,
  kind: 'spray',
  objects: ['pile'],
  params: {
    count: { default: 16, min: 7, max: 28, about: 'Number of loose lengths of yarn thrown up by the scuff.' },
    speed: { default: 4.6, min: 2.9, max: 6.4, about: 'Launch speed of the fastest fibers in units per second.' },
    spread: { default: 2.45, min: 1.1, max: 3.1, about: 'Width of the upward fan of yarn in radians.' },
    length: { default: 1, min: 0.6, max: 1.55, about: 'Length of the cut threads relative to their thickness.' },
    pile: { default: 0.34, min: 0.16, max: 0.53, about: 'Height in units of the loops that spring back at the tear.' },
    twist: { default: 8, min: 2, max: 16, about: 'How quickly the loose ends tumble, in radians per second.' },
    lint: { default: 12, min: 4, max: 24, about: 'Number of lighter flecks of lint left floating behind.' },
  },
  variants: {
    shag: {
      about: 'Long, thick wool from a shag rug lifts in a slow, narrow bunch.',
      colors: ['#e5bb86', '#955c40', '#fff0c2'], speed: 0.82,
      params: { length: 1.48, pile: 0.5, spread: 1.55, twist: 4, count: 12 },
    },
    heelScuff: {
      about: 'A quick sideways brush scatters short scraps of low pile across the floor.',
      stretch: [1.2, 0.67], speed: 1.35, params: { spread: 3, pile: 0.18, length: 0.68, lint: 6 },
    },
    wornRug: {
      about: 'A threadbare red rug sheds mostly fine fluff with a few whirling red threads.',
      colors: ['#c64847', '#772b48', '#f9c797'], params: { lint: 24, count: 8, twist: 14, speed: 3.6, pile: 0.23 },
    },
  },
  build(fx) {
    const { count, speed, spread, length, pile, twist, lint } = fx.p as Record<'count' | 'speed' | 'spread' | 'length' | 'pile' | 'twist' | 'lint', number>;
    const tilt = Math.sin(fx.rand.angle()) * 0.15;
    const up = Math.PI / 2 + tilt;
    const weight = Math.sqrt(fx.intensity);
    const threads = Math.round(count * fx.intensity);
    const gauge = 0.052 / fx.look.chunk;

    // Each loop has two feet sewn into the pile. Its crown bends out, then springs shut.
    const loops = Math.max(3, Math.round(7 * weight));
    for (let i = 0; i < loops; i++) {
      const side = 2 * i / (loops - 1) - 1;
      const phase = fx.rand.angle();
      const height = pile * (0.85 + 0.22 * Math.sin(phase));
      const root = side * 0.24;
      fx.ribbon({
        name: 'pile', at: 0.012 * (1 + Math.cos(phase)), dur: 0.27 + 0.055 * Math.sin(phase), segments: 12,
        color: i % 2 ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'primary'],
        width: u => 0.048 * weight * (1 - u ** 3), taper: s => 0.7 + 0.3 * Math.sin(Math.PI * s),
        path(s, u) {
          const bend = Math.sin(Math.PI * s);
          const lift = (1 - u) * (0.28 + 4.8 * u * (1 - u));
          const lean = side * 0.82 + tilt + 0.26 * Math.sin(phase + u * 5);
          return [root - 0.046 * Math.cos(Math.PI * s) + height * bend * lift * lean, height * bend * lift];
        },
      });
    }

    // A pair of cut strands travels together, splaying as the twist unwinds.
    for (let i = 0; i < threads; i++) {
      const heading = up + spread * ((i + fx.rand.angle() / (2 * Math.PI)) / threads - 0.5);
      const phase = fx.rand.angle();
      const velocity = speed * (0.72 + 0.28 * Math.cos(phase));
      const spin = twist * Math.sin(phase);
      const life = 0.455 + 0.088 * Math.cos(fx.rand.angle());
      const x = 0.15 * Math.sin(fx.rand.angle());
      const at = 0.034 * (1 + Math.cos(fx.rand.angle()));
      const thickness = gauge * (0.93 + 0.19 * Math.sin(phase + heading));
      const color = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
      // Keep both ends of a cut thread in the same tuft. Fan successive tufts
      // towards and away from the scuff without changing the planar launch.
      const across = Math.sin(2.4 * i + tilt + x);
      const pitch = across * spread * 0.34 * Math.sin(heading);
      fx.sprites({
        name: 'threads', sprite: 'disc', at, count: 2, life, from: { shape: 'point', at: [x, 0.025] },
        flight: { from3d: { shape: 'sphere', at: [x, 0.025, 0.09 * across], r: 0.012 }, tilt: pitch, dragZ: 4.2 },
        dir: heading, spread: 0.095, speed: velocity, gravity: 5.6, drag: 4.2,
        rot: heading, spin, size: thickness, aspect: length * 3.25,
        sizeOver: keys([0, 0.48], [0.23, 1], [0.61, 0.94], [1, 0]), color, glow: 0,
        each(p) {
          if (p.i % 2) {
            p.size *= 0.55;
            p.aspect *= 2.1;
            p.rot += 0.32 + spin * 0.13 * p.age;
          }
        },
      });
    }

    fx.sprites({
      name: 'lint', sprite: 'mote', at: 0.055, emit: 0.065, count: lint * fx.intensity, life: [0.32, 0.54],
      from: { shape: 'line', from: [-0.17, 0.05], to: [0.17, 0.05] }, dir: up, spread: spread * 1.16,
      flight: {
        from3d: { shape: 'sphere', at: [0, 0.065, 0], r: 0.06 },
        tilt: Math.sin(fx.rand.angle()) * spread * 0.24, dragZ: 5, flowZ: speed * 0.08,
      },
      speed: [speed * 0.36, speed * 0.83], drag: 5, gravity: 2.45, wobble: { amp: 0.045, freq: 7 },
      size: [0.025, 0.058], aspect: [1, 1.6], rot: [0, Math.PI], spin: [-twist, twist],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.55, 0.86], [1, 0]), color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sound('hit', { volume: 0.18, pitch: 1.28 });
  },
});
