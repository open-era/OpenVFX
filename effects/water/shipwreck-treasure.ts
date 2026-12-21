import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { wreckChest } from '../../shapes/shipwreck-treasure.ts';

export default defineEffect({
  id: 'water.shipwreck-treasure',
  title: 'Sunken treasure glow',
  category: 'water',
  use: 'Place at the lid of a buried strongbox when a diver uncovers treasure in a wreck.',
  find: {
    en: ['shipwreck treasure glowing through silt', 'underwater chest reveal', 'sunken gold', 'buried loot shining through sediment', 'seabed treasure discovery'],
    zh: ['沉船宝藏透过泥沙发光', '海底宝箱开启', '水下寻宝', '淤泥中的金光', '沉船金币'],
  },
  events: ['chest.open'],
  timing: 'once', duration: 3, extent: 2.25, extentMax: 2.95, center: [0, 0.35],
  kind: 'glow', objects: ['chest'],
  params: {
    chestSize: { default: 1.05, min: 0.75, max: 1.35, about: 'Half-size of the strongbox and the gleam along its lip.' },
    opening: { default: 0.38, min: 0.19, max: 0.54, about: 'How far the lid lifts above the coins.' },
    reach: { default: 1.82, min: 1.05, max: 2.42, about: 'Height of the light shafts through the water.' },
    spread: { default: 0.8, min: 0.38, max: 1.18, about: 'How widely the shafts fan out from the treasure.' },
    silt: { default: 1, min: 0.65, max: 1.23, about: 'Size of the rolling banks of sediment.' },
    drift: { default: 0.88, min: 0.46, max: 1.22, about: 'Distance the current carries the silt to either side.' },
    grains: { default: 48, min: 16, max: 85, about: 'Number of suspended flecks lit by the gold.' },
    bubbles: { default: 11, min: 4, max: 20, about: 'Air bubbles released by the rising lid.' },
  },
  variants: {
    shallows: { about: 'Short, broad rays shine in clear water over a small cache.', speed: 1.22, params: { chestSize: 0.8, silt: 0.65, spread: 1.16, reach: 1.14, grains: 19 } },
    deepWreck: { about: 'Heavy sediment parts slowly around a narrow beacon of ghostly green light.', colors: ['#56efbb', '#164861', '#389d92', '#ceffde'], speed: 0.78, params: { silt: 1.23, spread: 0.4, reach: 2.36, grains: 72 } },
    royalHoard: { about: 'A large coffer spills a tall fan of amber light and a rush of bubbles.', colors: ['#ffb425', '#682948', '#ef6740', '#fffaca'], params: { chestSize: 1.33, opening: 0.53, reach: 2.24, bubbles: 20, drift: 1.2 } },
  },
  build(fx) {
    const { chestSize, opening, reach, spread, silt, drift, grains, bubbles } = fx.p as Record<'chestSize' | 'opening' | 'reach' | 'spread' | 'silt' | 'drift' | 'grains' | 'bubbles', number>;
    const k = Math.sqrt(fx.intensity);
    const r = chestSize * k;
    const phase = fx.rand.angle();
    const light = keys([0, 0], [0.18, 0.45], [0.35, 1], [0.56, 0.69], [0.7, 0.88], [1, 0]);
    const lift = keys([0, 0], [0.14, 0], [0.34, opening], [0.42, 0.9 * opening], [0.74, 0.9 * opening], [0.9, 0]);

    fx.shape(glow, { name: 'radiance', dur: 2.74, size: [1.77 * r, 1.36 * r], color: 'gold', alpha: u => 0.72 * light(u), glow: 0.8 });
    // Shafts start behind the coffer and separate as the gap widens.
    for (let i = -2; i <= 2; i++) {
      const lean = 0.5 * i * spread;
      const h = reach * (1 - 0.16 * Math.abs(i) + 0.055 * Math.cos(phase + i * 3));
      fx.ribbon({
        name: 'shafts', at: 0.23 + 0.055 * Math.abs(i), dur: 2.27,
        path: (s, u) => [k * (lean * (0.22 + s) + 0.09 * s * Math.sin(phase + i + 6 * u)), k * h * s * (0.36 + 0.64 * ease.out(Math.min(1, u * 3)))],
        width: u => k * (i === 0 ? 0.32 : 0.19) * (1 + 0.45 * fx.look.solid) * light(u), taper: s => (0.38 + s) * (1 - s ** 4),
        color: ['core', 'gold', 'primary'], alpha: u => (0.61 + 0.23 * fx.look.solid) * light(u), glow: 0.84,
      });
    }
    fx.shape(wreckChest, {
      name: 'chest', dur: 2.82, size: r, rot: -0.075, color: 'secondary', color2: 'gold', color3: 'core',
      alpha: fade(0.15, 0.22), p: { open: lift },
    });
    // The two near banks begin over the latch and then uncover it from the middle.
    for (const side of [-1, 1]) {
      const rolling = fx.rand.angle();
      fx.shape(billow, {
        name: 'silt', dur: 2.9, size: [1.14 * silt * k, 0.73 * silt * k], rot: side * 0.12,
        pos: u => [side * k * (0.13 + drift * ease.out(u)), k * (0.04 - 0.51 * ease.out(u) + 0.12 * Math.sin(rolling + u * 4))],
        material: 'smoke', color: 'accent', color2: 'primary', color3: 'secondary', alpha: u => 0.8 * fade(0.08, 0.39)(u),
        p: { age: ramp(0.04, 0.94), light: u => 0.76 * light(u) },
      });
    }
    fx.shape(glow, {
      name: 'radiance', at: 0.21, dur: 2.34, pos: [0, 0.09 * r], rot: -0.075,
      size: [1.16 * r, u => r * (0.16 + 0.33 * light(u))], color: 'gold', glow: 1, alpha: light,
    });
    fx.light({ name: 'radiance', at: 0.21, dur: 2.34, color: 'gold', radius: 1.8 * r, intensity: light });
    fx.sprites({
      name: 'sediment', sprite: 'mote', count: grains * fx.intensity, emit: 1.54, life: [0.62, 1.23],
      from: { shape: 'box', w: 2.4 * silt * k, h: 0.64 * k, at: [0, -0.27 * k] },
      speed: [0.15, 0.78], drag: 1.7, gravity: 0.46, size: [0.024, 0.066], sizeOver: bump(0.3),
      color: ['gold', 'accent', 'secondary'], glow: 0.36,
    });
    fx.sprites({
      name: 'bubbles', sprite: 'ring', count: bubbles * fx.intensity, at: 0.37, emit: 1.1, life: [0.71, 1.23],
      from: { shape: 'box', w: 1.84 * r, h: 0.23 * r, at: [0, 0.38 * r] },
      speed: [0.12, 0.42], gravity: -2.6, drag: 0.65, size: [0.08, 0.15], sizeOver: bump(0.63),
      color: ['primary', 'core', 'accent'], glow: 0.46,
    });
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? -1 : 1) * (0.55 - 0.1 * i + 0.08 * Math.sin(phase + i));
      fx.shape(burst, {
        name: 'glints', at: 0.62 + i * 0.36, dur: 0.6, pos: [x * r, (0.14 - 0.075 * x) * r],
        size: u => r * 0.29 * bump(0.36)(u), rot: ramp(-0.27, 0.26), color: 'gold', color2: 'core', glow: 1,
        p: { spikes: 4, sharp: 4, jitter: 0, inner: 0.13 },
      });
    }
    fx.sound('bubble', { at: 0.26, pitch: 0.73, volume: 0.48 });
    fx.sound('chime', { at: 0.74, pitch: 1.14, volume: 0.54 });
  },
});
