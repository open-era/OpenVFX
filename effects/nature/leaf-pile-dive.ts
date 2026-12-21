import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import { diveLeaf, sproutDiver } from '../../shapes/leaf-pile-dive.ts';

export default defineEffect({
  id: 'nature.leaf-pile-dive', category: 'nature', title: 'Leafy creature falling into a pile',
  use: 'Place at the base of a leaf pile when a little forest creature drops in and peeks back out.',
  find: {
    en: ['leafy creature falling into pile', 'sprout dives into leaves', 'forest sprite landing', 'leaf pile splash', 'seedling hiding in foliage'],
    zh: ['树叶精灵掉进落叶堆', '小树精跳进树叶堆', '叶子飞溅', '幼苗探头'],
  },
  events: ['land'], timing: 'once', duration: 1.6, elemental: true,
  kind: 'figure', objects: ['creature', 'pile'], center: [0, 1.32], extent: 2.25, extentMax: 2.95,
  params: {
    height: { default: 1.85, min: 0.95, max: 2.35, about: 'Drop distance above the pile in units.' },
    fallTime: { default: 0.54, min: 0.38, max: 0.66, about: 'Seconds to touch the leaves at normal gravity.' },
    size: { default: 0.73, min: 0.55, max: 0.91, about: 'Half-size of the little sprout.' },
    tuft: { default: 1, min: 0.65, max: 1.15, about: 'Length of the two leaves growing from its head.' },
    width: { default: 1.38, min: 1.04, max: 1.72, about: 'Half-width of the bed of leaves before impact.' },
    blade: { default: 0.48, min: 0.39, max: 0.61, about: 'Half-length of a folded leaf in the pile.' },
    count: { default: 18, min: 6, max: 32, about: 'Number of loose leaves kicked up at impact.' },
    toss: { default: 4.2, min: 2.9, max: 5.2, about: 'Launch speed of the fastest scattered leaves.' },
  },
  variants: {
    autumn: { about: 'A broad copper and gold heap erupts in a shower of dry leaves.',
      colors: ['#fa953d', '#9b3329', '#ffda45', '#fff0bc'], params: { width: 1.66, blade: 0.57, count: 30, toss: 5 } },
    seedling: { about: 'A small green sprout with tall ears makes a short hop into a shallow pile.',
      colors: ['#88d84b', '#166854', '#ffcb45', '#ffffcf'], params: { size: 0.56, tuft: 1.14, height: 1.08, width: 1.1, count: 9 } },
    heavy: { about: 'A stocky creature drops quickly and sends large leaves flying.',
      params: { size: 0.9, height: 2.24, fallTime: 0.42, tuft: 0.72, toss: 5.2, blade: 0.58 }, speed: 1.16 },
  },
  build(fx) {
    const { height, fallTime, size, tuft, width, blade, count, toss } = fx.p as Record<
      'height' | 'fallTime' | 'size' | 'tuft' | 'width' | 'blade' | 'count' | 'toss', number>;
    const calm = fx.reduced ? 0.38 : 1;
    const g = fx.look.gravity;
    const hit = g > 0 ? fallTime / Math.sqrt(g) : Infinity;
    const drop = height * calm;
    const lean = fx.rand.range(-0.45, 0.45) * calm;
    const wind = Math.tanh(fx.look.wind / 25) * 0.45;
    const duration = fx.duration;
    const since = (u: number) => u * duration - hit;
    const close = fall(0.78, ease.smooth);
    const press = keys([0, 0], [0.085, 1], [0.22, -0.26], [0.38, 0.1], [0.5, 0]);
    const hide = keys([0, 0], [0.09, 1], [0.19, 1], [0.36, -0.25], [0.5, 0.04], [0.57, 0]);
    const blink = keys([0, 0], [0.03, 1], [0.22, 1], [0.27, 0], [0.51, 0], [0.55, 1], [0.61, 0]);
    const flight = (u: number) => clamp01(u * duration / fallTime * Math.sqrt(Math.abs(g)));
    const spread = width / 1.38;

    // Two staggered ridges let the sprout sink behind the front leaves instead of fading on contact.
    for (let row = 0; row < 2; row++) {
      if (row === 1) {
        fx.shape(sproutDiver, {
          name: 'creature', dur: duration, color: 'primary', color2: 'secondary', color3: 'core',
          facing: 'upright',
          pos: (u): [number, number, number] => {
            const f = flight(u);
            const y = 0.65 + 0.22 * size + drop * (1 - Math.sign(g) * f*f) - (0.35 + 0.22 * size) * hide(since(u));
            return [(lean - wind * (1 + f)) * (1 - f), y * close(u), (0.24 * (1 - f) + 0.1 * press(since(u))) * close(u)];
          },
          rot: u => lean * (1 - flight(u)) - 0.13 * calm * press(since(u)),
          size: [u => size * close(u) * (1 + 0.24 * press(since(u))),
            u => size * close(u) * (1 - 0.5 * hide(since(u)) - 0.13 * press(since(u)))],
          p: { tuft, blink: u => blink(since(u)), flap: u => calm * (0.72 * flight(u) - 1.1 * hide(since(u)) - 0.22) },
        });
      }
      const back = row === 0;
      const n = back ? 6 : 7;
      // Back-row blades lean away from the viewer, front-row blades lean toward it, and the
      // outer ones turn aside: the pile rises as a rounded mound around the diving sprout.
      const petalLean = back ? 0.5 : -0.34;
      const ny = Math.sin(petalLean);
      const hz = Math.cos(petalLean);
      for (let i = 0; i < n; i++) {
        const x = 2 * i / (n - 1) - 1;
        const side = x < 0 ? -1 : 1;
        const h = (back ? 0.5 : 0.23) * (1 - x*x) + fx.rand.range(-0.045, 0.045);
        // Leave a clear border for the curved stalk and tip as the leaf shrinks.
        const r = 1.32 * blade * fx.rand.range(0.88, 1.13);
        const tilt = (back ? 0.72 : 0.28) + fx.rand.range(-0.26, 0.26) - 0.4 * Math.abs(x);
        const bend = fx.rand.range(-0.23, 0.23);
        const kick = (u: number) => calm * press(since(u) - Math.abs(x) * 0.075);
        const yaw = x * 0.38;
        const facing = [Math.sin(yaw) * hz, ny, Math.cos(yaw) * hz] as const;
        const depth = (back ? -1 : 1) * (0.26 + 0.3 * (1 - x*x)) * spread + 0.035 * Math.sin(i * 2.3 + row * 1.3) * spread;
        fx.shape(diveLeaf, {
          name: 'pile', dur: duration, facing,
          color: i % 3 === row ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'accent' : 'core',
          pos: (u): [number, number, number] => [
            x * (width + 0.25 * kick(u)) * close(u),
            (h - 0.14 * (1 - x*x) * kick(u)) * close(u),
            depth * (1 + 0.18 * kick(u)) * close(u),
          ],
          size: [u => r * close(u), u => r * 0.78 * close(u)],
          rot: u => (side < 0 ? Math.PI : 0) + side * (tilt + (Math.abs(x) - 0.5) * kick(u)), p: { bend },
        });
      }
    }
    if (hit < duration - 0.15) {
      const life = Math.min(0.78, duration - hit - 0.11);
      for (const side of [-1, 1]) {
        fx.sprites({
          name: 'scatter', at: hit, emit: 0.075, sprite: 'petal', count: count * 0.5 * fx.intensity,
          from: { shape: 'point', at: [side * size * 0.66, 0.46] },
          life: [life * 0.68, life], dir: Math.PI / 2 - side * 0.74, spread: 0.88,
          speed: [toss * 0.75 * calm, toss * calm], gravity: 7.6 * calm, drag: 1.5,
          size: [blade * 0.18, blade * 0.29], aspect: [1.2, 1.75], rot: [-3.14, 3.14], spin: [-8 * calm, 8 * calm],
          sizeOver: fall(0.54, ease.smooth), color: side < 0 ? ['accent', 'accent', 'secondary'] : ['primary', 'primary', 'secondary'],
          depthOffset: p => side * 0.18 + (p.r[3] - 0.5) * 0.8 * p.u,
        });
      }
      fx.feel({ at: hit, shake: 0.09 });
      fx.signal('land', hit);
      fx.sound('hit', { at: hit, pitch: 1.28, volume: 0.45 });
    }
  },
});
