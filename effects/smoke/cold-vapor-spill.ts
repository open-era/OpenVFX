import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { coldRim, frostFold } from '../../shapes/cold-vapor-spill.ts';

export default defineEffect({
  id: 'smoke.cold-vapor-spill', title: 'Cold white vapor spilling over a rim', category: 'smoke',
  use: 'Place at the right lip of a chilled tank or ledge to let a bank of heavy mist curl over the edge and sink.',
  find: {
    en: ['cold white vapor spilling over', 'dry ice fog pouring down', 'heavy mist rolling over a lip', 'liquid nitrogen vapor cascade', 'cold vapour overflowing a tank'],
    zh: ['白色冷雾溢出', '干冰雾沿边缘流下', '液氮白雾翻滚下沉', '冷气漫过罐口'],
  },
  events: ['chest.open'], kind: 'vapour', objects: ['rim'], elemental: true,
  timing: 'once', duration: 3.6, center: [-0.32, -1.45], extent: 3.15, extentMax: 3.85,
  params: {
    count: { default: 9, min: 6, max: 11, about: 'Number of folds rolling over the rim in succession.' },
    radius: { default: 0.75, min: 0.54, max: 0.91, about: 'Radius of the bank and its tumbling folds.' },
    width: { default: 1.85, min: 1.28, max: 2.32, about: 'Length of the rim covered in cold mist.' },
    drop: { default: 3.55, min: 2.25, max: 4.5, about: 'Downward acceleration of vapor past the lip.' },
    reach: { default: 0.78, min: 0.42, max: 1.16, about: 'Outward drift as the leading folds round the edge.' },
    curl: { default: 4.9, min: 2.4, max: 7.8, about: 'Turn of the inner eddies in radians.' },
    pour: { default: 1.28, min: 0.88, max: 1.51, about: 'Seconds between the first and last rolling folds.' },
  },
  variants: {
    dryIce: { about: 'Bright, slow white fog hugs a long chilled counter.', colors: ['#d4e7f5', '#758fa9', '#effaff', '#ffffff'], params: { width: 2.32, count: 11, reach: 0.47, drop: 2.6 }, speed: 0.78 },
    vent: { about: 'A short, tight pour spills from a narrow vent in the scene.', parts: { rim: { off: true } }, params: { width: 1.28, radius: 0.57, count: 8, pour: 0.9, drop: 4.4 }, speed: 1.24 },
    cauldron: { about: 'Thick green fumes tumble in large twisting folds.', colors: ['#80deb7', '#306274', '#defb91', '#efffea'], params: { radius: 0.9, curl: 7.6, reach: 1.15, pour: 1.5 } },
    teacupWhirl: { about: 'A tiny twisting whirlwind of steam tips and spills over the rim of a teacup.', colors: ['#eaf8ff', '#7fa8c9', '#c8f2ff', '#ffffff'], scale: 0.35, intensity: 2.5, speed: 1.05, params: { count: 10, radius: 0.8, width: 1.9, drop: 4.0, reach: 0.7, curl: 7.8, pour: 1.25 } },
  },
  build(fx) {
    const { count, radius, width, drop, reach, curl, pour } = fx.p as Record<
      'count' | 'radius' | 'width' | 'drop' | 'reach' | 'curl' | 'pour', number>;
    const scale = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const motion = fx.reduced ? 0.42 : 1;
    const r = radius * scale;
    const seat = keys([0, 0], [0.08, 1], [0.73, 1], [0.94, 0]);
    fx.shape(coldRim, {
      name: 'rim', dur: 3.4, pos: u => [-0.5 * width * seat(u), -0.125 * seat(u)],
      size: [u => width * 0.56 * seat(u), u => 0.21 * seat(u)],
      color: 'core', color2: 'primary', color3: 'secondary', material: 'steam', glow: 0,
    });

    // A staggered bank feeds the falling folds; its underside stays on the shelf.
    for (let i = 0; i < 3; i++) {
      const phase = fx.rand.angle();
      const size = r * fx.rand.range(0.82, 1.12);
      const swell = keys([0, 0], [0.21, 1], [0.58, 0.96], [0.82, 0.71], [1, 0]);
      const x = -width * (0.81 - i * 0.31);
      fx.shape(frostFold, {
        name: 'bank', at: i * 0.09, dur: pour + 1.05,
        pos: u => [x + width * 0.15 * motion * ease.out(u), size * swell(u) * (0.31 + 0.07 * Math.sin(phase + 6 * u))],
        size: [u => size * 1.24 * swell(u), u => size * 0.71 * swell(u)],
        color: 'core', color2: 'accent', color3: 'secondary', material: 'steam', glow: 0,
        p: { phase, turn: u => curl * motion * u, fray: 0.16 }, alpha: flat ? 1 : fade(0.16, 0.34),
      });
    }

    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const lane = i / (n - 1);
      const front = i % 3 !== 1;
      const phase = fx.rand.angle();
      const size = r * fx.rand.range(0.84, 1.15) * (front ? 1 : 0.74);
      const push = reach * fx.rand.range(0.81, 1.17) * (front ? 0.83 : 1.36) * motion;
      const duration = fx.rand.range(1.69, 1.87);
      const spread = keys([0, 0], [0.17, 0.81], [0.39, 1], [0.69, 1.14], [0.85, 0.92], [1, 0]);
      const g = drop * fx.look.gravity * motion;
      const wind = fx.look.wind;
      const floor = fx.look.floor?.y;
      fx.shape(frostFold, {
        name: front ? 'cascade' : 'curls', at: 0.1 + lane * pour, dur: duration,
        pos: u => {
          const t = Math.max(0, u - 0.28) * duration;
          const x = -0.39 * width * (1 - Math.min(1, u / 0.28)) ** 2 + push * (1 - Math.exp(-2.3 * t))
            + 0.5 * wind * t * t + 0.11 * motion * Math.sin(phase + u * curl) * u;
          const y = 0.23 * size - 0.5 * g * t * t * (front ? 1 : 0.79) + 0.11 * size * Math.sin(phase + 5 * u);
          return [x, floor === undefined ? y : Math.max(floor, y)];
        },
        size: [u => size * spread(u), u => size * spread(u) * (0.78 + 0.55 * u)],
        color: 'core', color2: front ? 'accent' : 'primary', color3: 'secondary', material: 'steam', glow: 0,
        alpha: flat ? 1 : fade(0.19, 0.44),
        p: { phase, turn: u => motion * curl * u, fray: u => u * u },
      });
    }
    fx.sprites({
      name: 'wisps', sprite: 'puff', at: 0.5, count: count * 3 * fx.intensity, emit: pour,
      from: { shape: 'box', at: [0.09, 0.05], w: 0.32 * r, h: 0.21 * r },
      life: [0.91, 1.29], dir: 0, spread: 0.36, speed: [reach * 0.32 * motion, reach * 1.52 * motion],
      gravity: drop * motion, spin: [-3 * motion, -0.5 * motion], size: [0.14 * r, 0.44 * r],
      sizeOver: keys([0, 0], [0.29, 0.73], [0.66, 1], [1, 0]), alphaOver: fade(0.22, 0.41),
      color: ['secondary', 'secondary', 'primary', 'core'], material: 'steam', alpha: flat ? 0.86 : 0.54, glow: 0,
    });
    fx.sound('whoosh', { at: 0.24, pitch: 0.61, volume: 0.23 });
  },
});
