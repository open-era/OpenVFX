import { defineEffect } from '../../core/index.ts';
import { drinkingTube, splitFilm, tautLid, tumbler } from '../../shapes/straw-puncture.ts';

const duration = 1.4;
function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'impact.straw-puncture',
  title: 'Straw punctures a sealed cup lid',
  category: 'impact',
  use: 'Place at the centre of a drink seal when a straw presses into the film and snaps through it.',
  find: {
    en: ['straw punctures sealed cup lid', 'push straw into bubble tea', 'pierce plastic drink seal', 'boba cup seal pop'],
    zh: ['吸管戳破杯盖', '奶茶封膜破裂', '吸管插入珍珠奶茶', '饮料封口溅出水珠'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 1.82, extentMax: 2.15,
  kind: 'deform', objects: ['cup', 'seal', 'straw'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.23, about: 'Radius of the circular sealed rim.' },
    height: { default: 0.93, min: 0.72, max: 1.12, about: 'Height scale of the tapered drink cup.' },
    bore: { default: 0.098, min: 0.065, max: 0.135, about: 'Outer radius of the straw and its puncture.' },
    lean: { default: 0.23, min: -0.32, max: 0.32, about: 'Horizontal offset per unit of straw height.' },
    press: { default: 0.53, min: 0.38, max: 0.69, about: 'Seconds from approach until the seal gives way.' },
    tension: { default: 0.17, min: 0.08, max: 0.23, about: 'How far the intact film stretches below the rim before snapping.' },
    count: { default: 14, min: 5, max: 28, about: 'Number of drink beads ejected around the straw.' },
    speed: { default: 4.1, min: 2.6, max: 5.1, about: 'Initial spray speed in units per second.' },
  },
  variants: {
    bubbleTea: { about: 'A fat straw opens a wide cup of milky tea with a deep push.', colors: ['#edaa61', '#743756', '#ff7292', '#fff1ce'], params: { bore: 0.135, radius: 1.16, tension: 0.22, press: 0.65 } },
    juiceBox: { about: 'A slim green straw pierces a small citrus drink with barely a splash.', colors: ['#ffa035', '#c14e37', '#68ce62', '#fff9bb'], scale: 0.84, params: { bore: 0.07, lean: -0.28, radius: 0.8, count: 6, speed: 2.7 } },
    fizzy: { about: 'An upright straw sets off a fast shower of soda over a tall cup.', params: { lean: 0.02, press: 0.39, height: 1.08, speed: 5, count: 27 }, speed: 1.18 },
  },
  build(fx) {
    const { radius, height, bore, lean, press, tension, count, speed } = fx.p as Record<
      'radius' | 'height' | 'bore' | 'lean' | 'press' | 'tension' | 'count' | 'speed', number>;
    const phase = fx.rand.angle();
    const slope = lean + fx.rand.range(-0.024, 0.024);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.45 : 1;
    const scale = (u: number) => k * (0.72 + 0.28 * smooth(u / 0.1)) * (1 - smooth((u - 0.73) / 0.24));
    const since = (u: number) => u * duration - press;
    const load = (u: number) => smooth((u * duration / press - 0.42) / 0.58);
    const dent = (u: number) => tension * load(u) * (1 - smooth(since(u) / 0.075));
    const bounce = (u: number) => {
      const t = Math.max(0, since(u));
      return calm * Math.sin(t * 32) * Math.exp(-9 * t);
    };
    const tip = (u: number) => 0.36 * calm * (1 - smooth(u * duration / (0.42 * press)))
      - tension * load(u) - (0.42 - tension) * smooth(since(u) / 0.105) - 0.085 * bounce(u);

    fx.shape(tumbler, {
      name: 'cup', pos: u => [0, -0.8 * height * scale(u)], size: [u => radius * 1.08 * scale(u), u => height * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { surge: u => 0.115 * bounce(u), phase },
    });
    fx.shape(tautLid, {
      name: 'seal', size: [u => radius * 1.08 * scale(u), u => 0.55 * radius * scale(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { dent: u => 1.42 * dent(u) / (0.55 * radius), offset: u => slope * dent(u) / (1.08 * radius),
        wave: u => 0.86 * smooth(since(u) / 0.27), phase },
    });
    fx.shape(splitFilm, {
      name: 'tear', size: [u => 5.2 * bore * scale(u) * smooth(since(u) / 0.06), u => 3.5 * bore * scale(u) * smooth(since(u) / 0.06)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, lift: u => 1 - smooth(since(u) / 0.31) },
    });
    fx.shape(drinkingTube, {
      name: 'straw', pos: u => [0, 0.71 * scale(u)], size: [u => 0.72 * scale(u), u => 1.04 * scale(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { tip, radius: bore, length: 1.26, slope: u => slope + 0.086 * bounce(u), foot: u => -dent(u), phase: phase / 6.29 },
    });

    // Fragments tumble out of the horizontal seal. The two opposed jets pass
    // in front of and behind the opening rather than sharing a single plane.
    fx.mesh({ name: 'foil', at: press, dur: 0.36, geometry: 'shards', count: Math.round(6 * fx.intensity),
      size: u => bore * 1.16 * k * (1 - u * u), radius: bore * k, variation: 0.5,
      speed: 2.3 * calm * k, lift: 2.8 * calm * k, gravity: 10 * k, spin: 11 * calm, drag: 1.6,
      color: 'core', color2: 'accent', color3: 'primary', fallback: 'none' });
    for (const side of [-1, 1]) {
      const v = speed * k * calm * 1.25;
      fx.field({ name: 'spray', at: press + 0.018, emit: 0.055, count: Math.round(count * fx.intensity / 2),
        from3d: { shape: 'sphere', at: [side * bore * k, 0, 0], r: bore * k * 0.84 },
        dir: Math.PI / 2 + side * 0.69, spread: 0.77, tilt: 0.32 * side, speed: [0.72 * v, v],
        gravity: 11 * k, drag: 1.45, dragZ: 1.3, life: [0.29, 0.46],
        sprite: 'mote', size: [0.042 * k, 0.079 * k],
        sizeOver: u => (0.22 + 0.78 * smooth(u / 0.4)) * (1 - smooth((u - 0.53) / 0.47)),
        color: ['core', 'primary', 'accent'], glow: 0.24 });
    }
    fx.signal('puncture', press);
    fx.feel({ at: press, shake: 0.055 });
    fx.sound('hit', { at: press, pitch: 1.68, volume: 0.4 });
  },
});
