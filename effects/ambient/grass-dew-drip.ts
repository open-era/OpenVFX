import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const duration = 2.2;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.grass-dew-drip', title: 'Grass bends and sheds dew', category: 'ambient',
  use: 'Play at the roots when a passing foot or gust brushes a wet tuft and shakes water off its tips.',
  find: {
    en: ['grass clump leans and drips', 'wet grass bends', 'dew drops falling from blade tips', 'brush through a damp tuft', 'meadow grass shedding rain'],
    zh: ['草丛倾斜滴水', '草叶弯腰', '草尖露珠滑落', '拂过湿草丛', '草叶抖落雨滴'],
  },
  events: ['footstep'], timing: 'once', duration,
  extent: 1.95, extentMax: 2.7, center: [0.24, 1.08],
  kind: 'drops', objects: ['blades', 'folds'],
  params: {
    blades: { default: 9, min: 5, max: 13, about: 'Number of grass blades sharing the root.' },
    height: { default: 2.45, min: 1.7, max: 3.1, about: 'Upright height of the central blades in units.' },
    spread: { default: 1.28, min: 0.82, max: 1.65, about: 'Reach of the outside blades on either side of the root.' },
    width: { default: 0.18, min: 0.11, max: 0.24, about: 'Width of the folded grass blades in units.' },
    lean: { default: 1.04, min: 0.48, max: 1.48, about: 'Sideways travel of the tallest tip at full bend.' },
    delay: { default: 0.85, min: 0.65, max: 1.08, about: 'Seconds until the leading blade bows and lets go of its bead.' },
    dew: { default: 0.105, min: 0.07, max: 0.15, about: 'Radius of the largest dew pearl in units.' },
    gravity: { default: 12, min: 8, max: 19, about: 'Acceleration of the released drops in units per second squared.' },
  },
  variants: {
    spring: { about: 'Fresh short grass with a few broad leaves after a spring shower.',
      colors: ['#80c749', '#166b56', '#e3f86a', '#e2ffff'], params: { height: 1.8, blades: 6, width: 0.23, lean: 0.72 } },
    downpour: { about: 'A strong gust flattens thick reeds and throws off heavy rainwater.',
      colors: ['#24a186', '#153e57', '#7fdbaf', '#d2ffff'], params: { lean: 1.45, delay: 0.66, dew: 0.15, gravity: 18, blades: 12 } },
    frost: { about: 'Tall narrow silver blades slowly release the first beads of thaw.',
      colors: ['#8cbdeb', '#5552a1', '#8ff3f6', '#ffffff'], speed: 0.72, params: { height: 3, spread: 0.94, width: 0.12, delay: 1.06, gravity: 8 } },
  },
  build(fx) {
    const { blades, height, spread, width, lean, delay, dew, gravity } = fx.p as Record<
      'blades' | 'height' | 'spread' | 'width' | 'lean' | 'delay' | 'dew' | 'gravity', number>;
    const count = Math.round(blades);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const bend = lean * (calm ? 0.32 : 1);
    const leafTime = 2.07;
    const close = (t: number) => 1 - smooth((t - 1.68) / (leafTime - 1.68));
    const weight = (t: number) => smooth(t / 0.25) * Math.sqrt(close(t));
    const wet = [count - 1, Math.round((count - 1) * 0.66), 0, Math.round((count - 1) * 0.34)];
    const drops: { x: number; y: number; z: number; at: number; r: number }[] = [];
    // Draw original 2D blade RNG values first so adding z spread never shifts existing 2D seeds or bounds.
    const bladeSeeds = Array.from({ length: count }, (_, i) => {
      const side = 2 * i / (count - 1) - 1;
      const outer = Math.abs(side);
      const root = side * 0.28 + 0.04 * (fx.rand.next() - 0.5);
      const reach = spread * (side + 0.12 * (fx.rand.next() - 0.5));
      const h = height * (0.82 + 0.26 * fx.rand.next() - 0.32 * outer ** 1.6);
      const w = width * k * (0.86 + 0.49 * fx.rand.next());
      const rank = wet.indexOf(i);
      const at = delay + (rank < 0 ? 0.18 * fx.rand.next() : 0.105 * rank);
      const bow = 0.12 + 1.12 * outer + 0.28 * fx.rand.next();
      const curl = (fx.rand.next() - 0.5) * 0.56;
      return { i, outer, root, reach, h, w, rank, at, bow, curl };
    });
    const baseLeaves = ([-1, 1] as const).map(side => ({
      side,
      reach: spread * (0.53 + 0.24 * fx.rand.next()),
      rise: height * (0.14 + 0.12 * fx.rand.next()),
    }));
    for (const { i, outer, root, reach, h, w, rank, at, bow, curl } of bladeSeeds) {
      const zRoot = (fx.rand.next() - 0.5) * 0.36;
      const zSpread = (fx.rand.next() - 0.5) * spread * 1.15;
      const zCurl = (fx.rand.next() - 0.5) * 0.32;
      const sway = (t: number) => {
        const age = t - at;
        const push = smooth((t - 0.16) / (at - 0.16)) * (1 - smooth(age / 0.56));
        const recoil = age < 0 || calm ? 0 : Math.sin(age * 10) * Math.exp(-age * 3.3);
        return bend * (push - 0.27 * recoil);
      };
      const blade = (s: number, t: number): [number, number, number] => {
        const flex = sway(t) * (1 - 0.44 * outer);
        const x = root + reach * s * (0.31 + 0.69 * s) + flex * s * s + curl * Math.sin(Math.PI * s);
        const y = h * s * (1 + bow * (1 - s) - 0.25 * flex * s * s);
        const z = zRoot + zSpread * s * (0.31 + 0.69 * s) + zCurl * Math.sin(Math.PI * s);
        return [x * close(t), y * close(t), z * close(t)];
      };
      const taper = (s: number) => (1 - s) * (0.78 + 1.92 * s);
      fx.ribbon({ dur: leafTime, name: 'blades', segments: 14, path: (s, u) => blade(s, u * leafTime),
        width: u => w * weight(u * leafTime), taper, glow: 0,
        color: i % 2 ? ['secondary', 'primary', 'accent'] : ['secondary', 'secondary', 'primary'] });
      fx.ribbon({ dur: leafTime, name: 'folds', segments: 12, path: (s, u) => {
        const [x, y, z] = blade(s, u * leafTime);
        return [x - 0.2 * w * taper(s) * weight(u * leafTime), y, z + 0.02 * close(u * leafTime)];
      }, width: u => 0.32 * w * weight(u * leafTime), taper, glow: 0.06,
        color: i % 2 ? ['primary', 'accent', 'core'] : ['primary', 'primary', 'accent'] });

      if (rank >= 0 && (!calm || rank < 2)) {
        const r = dew * k * (1 - 0.09 * rank);
        const radius = (u: number) => r * smooth(u * 3.2) * (0.63 + 0.37 * smooth((u - 0.55) / 0.45));
        const bead = (u: number): [number, number, number] => {
          const [x, y, z] = blade(1, u * at);
          return [x, y - radius(u) * (0.42 + 0.64 * smooth((u - 0.72) / 0.28)), z];
        };
        fx.shape(disc, { name: 'dew', dur: at, pos: bead,
          size: [u => 1.52 * radius(u), u => 1.52 * radius(u) * (1 + 0.35 * u ** 5)],
          color: 'primary', glow: 0.2, p: { radius: 0.62, hole: -0.1, bloom: 0 } });
        fx.shape(disc, { name: 'dew', dur: at, pos: u => {
          const [x, y, z] = bead(u);
          return [x - 0.23 * radius(u), y + 0.24 * radius(u), z + 0.015];
        }, size: u => radius(u) * 0.64, color: 'core', glow: 0.5, p: { radius: 0.6, hole: -0.1, bloom: 0 } });
        const [x, y, z] = bead(1);
        drops.push({ x, y, z, at, r });
      }
    }
    // Short new leaves break up the upright stems where they meet the ground.
    for (const { side, reach, rise } of baseLeaves) {
      fx.ribbon({ dur: leafTime, name: 'blades', segments: 10, width: u => width * k * weight(u * leafTime),
        path: (s, u) => {
          const t = u * leafTime;
          const push = bend * smooth(t / delay) * (1 - smooth((t - delay) / 0.65));
          return [
            close(t) * (side * (0.04 + reach * s) + 0.19 * push * s * s),
            close(t) * (rise * s * (2.9 - 2.2 * s) - 0.04),
            close(t) * (side * 0.38 * spread * s),
          ];
        }, taper: s => (1 - s) * (0.65 + 2.4 * s), color: ['secondary', 'primary', 'accent'], glow: 0 });
    }
    // Freeze the tip at detachment; from here the water belongs to the game's wind and gravity.
    for (const { x, y, z, at, r } of drops) {
      const life = Math.sqrt(2 * Math.max(0.1, y) / gravity);
      fx.sprites({ name: 'drips', sprite: 'drop', at, from: { shape: 'point', at: [x, y] }, count: 1,
        life, speed: 0, gravity, size: 1.72 * r / fx.look.chunk, aspect: 1.12, rot: -Math.PI / 2,
        depthOffset: z,
        sizeOver: keys([0, 1], [0.65, 1.08], [0.9, 0.95], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: 0.25 });
    }
    fx.sound('rain', { at: delay * 0.5, volume: 0.13 });
  },
});
