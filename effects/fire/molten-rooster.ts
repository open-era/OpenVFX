import { defineEffect, keys } from '../../core/index.ts';
import { moltenRooster } from '../../shapes/molten-rooster.ts';

export default defineEffect({
  id: 'fire.molten-rooster',
  title: 'Molten rooster showering sparks',
  category: 'fire',
  use: 'Play at the centre of a fiery summon or critical hit to make a rooster rear up and shed molten sparks.',
  find: {
    en: ['molten rooster showering sparks', 'lava cockerel', 'fiery rooster crowing', 'fire chicken spark shower', 'rooster of molten metal', 'sparks from tail feathers'],
    zh: ['熔岩公鸡喷洒火花', '火焰雄鸡', '金鸡报晓', '公鸡尾羽飞溅火星', '熔金雄鸡特效'],
  },
  events: ['hit.crit', 'hit.heavy'],
  timing: 'once', duration: 1.8, elemental: true,
  kind: 'spray', objects: ['rooster'],
  extent: 3.05, extentMax: 4.15,
  params: {
    radius: { default: 1.95, min: 1.42, max: 2.35, about: 'Half-size of the bird and the spacing of its spark sources.' },
    tail: { default: 1, min: 0.75, max: 1.13, about: 'Reach of the curling tail feathers behind the wing.' },
    crown: { default: 1, min: 0.65, max: 1.24, about: 'Height of the notched comb above the eye.' },
    heat: { default: 0.94, min: 0.45, max: 1.35, about: 'Width and brightness of the molten seams.' },
    count: { default: 100, min: 32, max: 180, about: 'Number of sparks thrown from the feathers and breast.' },
    speed: { default: 4.7, min: 2.5, max: 6.2, about: 'Launch speed of the fastest sparks in units per second.' },
    spread: { default: 1.51, min: 0.7, max: 2.18, about: 'Opening angle of the two fans of sparks in radians.' },
    grain: { default: 0.077, min: 0.05, max: 0.102, about: 'Half-width of a bright droplet before it cools.' },
  },
  variants: {
    bantam: { about: 'A quick, small bird with a tall comb and a handful of chunky sparks.', speed: 1.3, params: { radius: 1.45, tail: 0.8, crown: 1.24, count: 42, grain: 0.08 } },
    foundry: { about: 'A long-tailed bird throws two broad fans of white-hot metal.', params: { radius: 2.22, tail: 1.11, heat: 1.24, count: 174, spread: 2.12, speed: 5.7 }, colors: ['#ff670d','#a51308','#ffdb56','#fff7cc'] },
    blueSteel: { about: 'A slow blue silhouette sheds fine silver sparks in narrow arcs.', speed: 0.79, colors: ['#358ddf','#212169','#77ffff','#edfdff'], params: { spread: 0.73, grain: 0.051, heat: 0.67, count: 138 } },
  },
  build(fx) {
    const { radius, tail, crown, heat, count, speed, spread, grain } = fx.p as Record<'radius' | 'tail' | 'crown' | 'heat' | 'count' | 'speed' | 'spread' | 'grain', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lean = 0.08 * Math.sin(phase);
    const size = keys([0, 0.15], [0.08, 0.92], [0.16, 1.025], [0.27, 0.98], [0.58, 1], [0.79, 0.97], [1, 0.77]);
    fx.shape(moltenRooster, {
      name: 'rooster', dur: 1.54, size: u => r * size(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.17,
      p: { tail, crown, heat, phase, call: keys([0, 0], [0.2, 0.12], [0.33, 1], [0.56, 0.66], [0.67, 0.96], [1, 0]),
        cool: keys([0, 0], [0.66, 0], [0.84, 0.53], [0.98, 1], [1, 1]) },
    });
    // Each fan starts inside the silhouette. Streaks turn to beads at the top and stretch again as they fall.
    for (const side of [-1, 1]) {
      const rear = side < 0;
      fx.sprites({
        name: 'sparks', sprite: 'spark', at: rear ? 0.14 : 0.28, emit: 0.79,
        count: count * (rear ? 0.56 : 0.44) * fx.intensity,
        from: { shape: 'disc', r: r * 0.155, at: [r * (rear ? -0.655 * tail : 0.45), r * (rear ? 0.35 : 0.018)] },
        dir: (rear ? 2.56 : 0.66) + lean, spread, speed: [speed * 0.58, speed], drag: 1.5, gravity: 14,
        life: [0.37, 0.65], size: [grain * 0.69, grain * 1.22], sizeOver: u => (0.68 + 0.32 * Math.sin(u * Math.PI)) * (1 - u ** 4),
        aspect: [1.12, 1.68], velocityStretch: { amount: 0.52, max: 2.55 },
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.7,
      });
    }
    fx.sprites({
      name: 'crestSparks', sprite: 'spark', at: 0.46, emit: 0.095, count: count * 0.14 * fx.intensity,
      from: { shape: 'disc', at: [0.36*r, (0.58 + 0.14*crown)*r], r: 0.078*r },
      dir: 1.21 + lean, spread: spread * 1.43, speed: [speed * 0.46, speed * 0.88], gravity: 13, drag: 1.75,
      life: [0.25, 0.46], size: [grain * 0.54, grain * 0.97], sizeOver: u => 1 - u*u,
      velocityStretch: { amount: 0.6, max: 3.1 }, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.76,
    });
    fx.sprites({
      name: 'cinders', sprite: 'mote', at: 0.89, emit: 0.45, count: count * 0.48 * fx.intensity,
      from: { shape: 'disc', r: r * 0.39 }, life: [0.23, 0.44], speed: [0.4*speed, 0.86*speed], gravity: 11, drag: 1.2,
      size: [grain * 0.5, grain * 1.08], sizeOver: u => 1 - u*u, color: ['accent', 'primary', 'secondary'], glow: 0.64,
    });
    fx.feel({ shake: 0.09 });
    fx.sound('hit', { at: 0.11, volume: 0.56 });
  },
});
