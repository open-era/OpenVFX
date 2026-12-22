import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { shoreCrab } from '../../shapes/nature-crab-sand-kick.ts';

export default defineEffect({
  id: 'nature.crab-sand-kick',
  title: 'Crab kicking up wet sand',
  category: 'nature',
  use: 'Play at the feet of a startled shore crab as it rakes two fans of wet grit out of the tide line.',
  find: {
    en: ['crab kicks up wet sand', 'shore crab scuffing the beach', 'crab digging in the surf', 'wet sand clumps and spray', 'crab foot splash'],
    zh: ['螃蟹踢起湿沙', '沙蟹刨沙', '海滩螃蟹溅水', '湿沙飞溅', '蟹脚扬沙'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.28, center: [0, 0.51], extent: 2.44, extentMax: 3.34,
  kind: 'spray', objects: ['crab'], elemental: true,
  params: {
    crabSize: { default: 1.26, min: 0.86, max: 1.58, about: 'Size of the shell and reach of the raking legs.' },
    interval: { default: 0.24, min: 0.12, max: 0.37, about: 'Seconds between the left and right kicks.' },
    count: { default: 23, min: 9, max: 42, about: 'Grains and clumps scraped up by each foot.' },
    grainSize: { default: 0.075, min: 0.045, max: 0.105, about: 'Half-width of a large clump of packed sand.' },
    speed: { default: 4.8, min: 3.4, max: 5.9, about: 'Launch speed of the fastest clumps.' },
    spread: { default: 0.96, min: 0.48, max: 1.38, about: 'Opening angle of the two outward fans in radians.' },
    spray: { default: 13, min: 5, max: 26, about: 'Droplets shaken free from each scoop of sand.' },
    wash: { default: 0.82, min: 0.48, max: 1.14, about: 'Radius of the ripples in the water film.' },
  },
  variants: {
    tidePool: {
      about: 'A coral crab sends tall jets of turquoise water across a tide pool.',
      colors: ['#39bfc9', '#126079', '#8febea', '#effffc'],
      parts: { crab: { colors: ['#ff6248', '#852638', '#ffe09d'] } },
      params: { spray: 26, count: 12, spread: 0.52, wash: 1.14, speed: 5.65 },
    },
    mudFlat: {
      about: 'A heavy crab heaves dark, chunky mud in two slow, low fans.',
      colors: ['#c7844b', '#542c35', '#ffcd81', '#fff6cf'], speed: 0.8,
      params: { crabSize: 1.53, interval: 0.35, grainSize: 0.105, count: 34, spray: 6, speed: 3.85, spread: 1.34 },
    },
    sandFlea: {
      about: 'A small amber crab flicks a quick pair of fine sprays on a sandy strand.',
      colors: ['#ed912f', '#743023', '#ffce72', '#ffeabb'], speed: 1.34,
      params: { crabSize: 1.13, count: 40, interval: 0.12, grainSize: 0.056, wash: 0.7, speed: 4.1 },
    },
    mossClump: {
      about: 'A moss-backed crab kicks out two heavy, soggy fans of wet green moss clumps.',
      colors: ['#5c8f3e', '#24401f', '#a8cf5c', '#eaf4c4'], speed: 0.9,
      parts: { crab: { colors: ['#7b6b3a', '#3a3d1e', '#d2dc8a'] } },
      params: { crabSize: 1.3, grainSize: 0.105, count: 23, spray: 5, speed: 4.15, spread: 1.05, wash: 0.58, interval: 0.2 },
    },
  },
  build(fx) {
    const { crabSize, interval, count, grainSize, speed, spread, spray, wash } = fx.p as Record<
      'crabSize' | 'interval' | 'count' | 'grainSize' | 'speed' | 'spread' | 'spray' | 'wash', number>;
    const calm = fx.reduced ? 0.62 : 1;
    const n = fx.intensity;
    const r = crabSize * Math.sqrt(n);
    const kick = 0.17 + fx.rand.range(-0.024, 0.024);
    const gaze = fx.rand.range(-0.025, 0.025);
    const body = keys([0, 0], [0.105, 1], [0.74, 1], [0.81, 0.94], [0.96, 0]);
    const stroke = keys([0, 0], [0.055, 1], [0.105, 0.88], [0.24, 0]);
    const left = (u: number) => calm * stroke(u * fx.duration - kick);
    const right = (u: number) => calm * stroke(u * fx.duration - kick - interval);
    const grain = grainSize * Math.sqrt(n) * (fx.look.edge > 0.2 ? 1.57 : 1.18) / Math.sqrt(fx.look.chunk);
    const velocity = speed * calm;
    const settle = keys([0, 0.57], [0.12, 1], [0.61, 0.91], [1, 0]);

    for (const side of [-1, 1]) {
      const at = kick + (side < 0 ? 0 : interval);
      const x = side * r * 0.705;
      const angle = 0.91 + fx.rand.range(-0.11, 0.11);
      const dir = side === 1 ? angle : Math.PI - angle;
      // Two broken reflections spread across the film, centred on the foot, not on the shell.
      for (const bow of [-1, 1]) {
        fx.ribbon({
          name: 'ripples', space: 'ground', at: at + (bow < 0 ? 0 : 0.084), dur: 0.61,
          path: (s, u) => {
            const a = (s - 0.5) * 2.65;
            const radius = wash * (0.16 + 0.84 * ease.outCubic(u)) * Math.sqrt(n);
            return [x + radius * Math.sin(a), bow * radius * 0.23 * Math.cos(a)];
          },
          width: u => 0.092 * wash * (1 - u * u), taper: s => Math.sin(Math.PI * s),
          color: bow < 0 ? ['secondary', 'accent', 'primary'] : ['primary', 'core', 'accent'],
        });
      }
      // A short tongue of water peels away from the digging toe before it breaks into beads.
      fx.ribbon({
        name: 'scoop', at, dur: 0.265,
        path: (s, u) => [x + side * wash * s * (0.66 + 0.28 * u), 0.035 + calm * s * (0.16 + 0.59 * s) * (1 - 0.69 * u)],
        head: u => ease.outCubic(clamp01(2 * u)), tail: u => ease.in(clamp01((u - 0.37) / 0.63)),
        width: u => 0.23 * wash * (1 - u * u), taper: s => 0.12 + Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'accent', 'core'],
      });
      fx.sprites({
        name: 'clumps', sprite: 'shard', at, count: count * n, emit: 0.079, from: { shape: 'point', at: [x, 0.04] },
        dir, spread, speed: [velocity * 0.54, velocity], gravity: 13.6 * calm, drag: 1.72, life: [0.34, 0.52],
        size: [grain * 0.46, grain * 1.24], sizeOver: settle, aspect: [1, 1.46], spin: [-7, 7],
        color: ['accent', 'primary', 'secondary'],
        each(p) { p.size *= clamp01(1 + p.y * 7); },
      });
      fx.sprites({
        name: 'beads', sprite: 'mote', at: at + 0.032, count: spray * n, emit: 0.088,
        from: { shape: 'point', at: [x, 0.075] }, dir: dir + side * 0.34, spread: spread * 0.67,
        speed: [velocity * 0.97, velocity * 1.34], gravity: 16.6 * calm, drag: 1.52, life: [0.43, 0.59],
        size: [0.39 * grain, 0.79 * grain], sizeOver: settle, rot: 'velocity', velocityStretch: 0.13,
        color: ['core', 'accent', 'primary'], glow: 0.24,
        each(p) { p.size *= clamp01(1 + p.y * 7); },
      });
      fx.sound('step', { at, volume: 0.32, pitch: side < 0 ? 1.24 : 1.42 });
      fx.sound('splash', { at: at + 0.034, volume: 0.25, pitch: side < 0 ? 1.48 : 1.26 });
    }
    fx.shape(shoreCrab, {
      name: 'crab', size: u => r * body(u), pos: u => [0.055 * r * (left(u) - right(u)), 0.46 * r * body(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { left, right, gaze },
    });
  },
});
