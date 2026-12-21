import { clamp01, defineEffect } from '../../core/index.ts';
import { harvestLantern, mapleDrift } from '../../shapes/pumpkin-leaf-sink.ts';

const duration = 2.2;
function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.pumpkin-leaf-sink', title: 'Carved pumpkin sinking in leaves', category: 'nature',
  use: 'Play at the centre of an autumn leaf pile when a jack-o-lantern settles into it and disappears under the leaves.',
  find: {
    en: ['carved pumpkin sinking in leaves', 'jack-o-lantern buried in a leaf pile', 'Halloween pumpkin settling into fallen leaves', 'autumn leaf rustle'],
    zh: ['南瓜灯沉入落叶堆', '落叶掩埋雕刻南瓜', '万圣节南瓜灯', '秋叶飞散'],
  },
  events: ['spawn'], timing: 'once', duration, extent: 1.92, extentMax: 2.38, center: [0, 0.42],
  kind: 'debris', objects: ['pumpkin'], elemental: true,
  params: {
    radius: { default: 1.08, min: 0.82, max: 1.26, about: 'Half size of the carved lantern.' },
    width: { default: 1.78, min: 1.48, max: 2.15, about: 'Half width of the bed of leaves.' },
    blade: { default: 1, min: 0.84, max: 1.13, about: 'Size of each maple leaf in the pile.' },
    depth: { default: 1.32, min: 0.91, max: 1.68, about: 'Distance the squash sinks in lantern radii.' },
    settle: { default: 1.12, min: 0.76, max: 1.43, about: 'Seconds from the first dip to the final resting place.' },
    grin: { default: 1, min: 0.76, max: 1.18, about: 'Width of the toothed smile.' },
    count: { default: 16, min: 6, max: 30, about: 'Loose leaves lifted by the settling pumpkin.' },
    kick: { default: 2.8, min: 1.65, max: 3.45, about: 'Speed of leaves displaced at the sides.' },
  },
  variants: {
    harvest: { about: 'A broad, amber harvest lantern nestles slowly into red maple leaves.',
      colors: ['#ff871c', '#ab2915', '#f3b525', '#fff7a1'], params: { radius: 1.23, settle: 1.41, depth: 0.97, grin: 1.16 } },
    haunted: { about: 'A narrow green grin slips quickly under a deep bank of purple leaves.',
      colors: ['#97dc42', '#613587', '#ca56c4', '#edff9e'], params: { depth: 1.66, settle: 0.83, count: 28, grin: 0.79 } },
    tiny: { about: 'A small pumpkin barely disturbs the oversized leaves around it.',
      scale: 0.73, params: { radius: 0.84, blade: 1.12, width: 1.54, count: 7, kick: 1.72 } },
  },
  build(fx) {
    const { radius, width, blade, depth, settle, grin, count, kick } = fx.p as Record<
      'radius' | 'width' | 'blade' | 'depth' | 'settle' | 'grin' | 'count' | 'kick', number>;
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.12, 0.12);
    const start = 0.33;
    const sink = (u: number) => smooth((u * duration - start) / settle);
    const heave = (u: number) => Math.sin(Math.PI * sink(u)) * (calm ? 0.2 : 1);
    const open = (u: number) => scale * smooth(u / 0.10) * (1 - smooth((u - 0.77) / 0.215));
    const height = (u: number) => radius * ((calm ? 0.61 : 0.79) - depth * sink(u) * (calm ? 0.74 : 1));
    const bed = (front: boolean, row: number) => {
      const name = front ? 'coverLeaves' : 'leafBed';
      const phase = fx.rand.range(1, 24);
      const reach = width * (1 - 0.10 * row);
      fx.shape(mapleDrift, {
        name, dur: duration, glow: 0, space: 'ground',
        color: front ? 'accent' : 'secondary', color2: row ? 'primary' : 'secondary', color3: 'core',
        pos: u => [open(u) * (row ? -0.10 : 0.05), open(u) * ((front ? -0.19 : 0.08) - row * 0.23 + heave(u) * 0.096)],
        size: [u => open(u) * reach * (1 + heave(u) * 0.05), u => open(u) * 0.65],
        p: { phase, blade, arch: u => row ? 0.04 : 0.26 + (front ? 0.28 * sink(u) : 0), rustle: heave },
      });
    };
    bed(false, 0);
    fx.shape(harvestLantern, {
      name: 'pumpkin', dur: duration, color: fx.recoloured('pumpkin') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => [open(u) * lean * sink(u), open(u) * height(u)],
      size: u => open(u) * radius, rot: u => lean * (0.5 + 1.2 * heave(u)),
      p: { grin, lip: u => (-0.19 - height(u)) / radius, light: u => 0.98 - 0.36 * sink(u) },
    });
    bed(true, 0);
    bed(true, 1);
    const impact = start + settle * 0.31;
    for (const side of [-1, 1]) {
      const toss = kick * scale * (calm ? 0.60 : 1);
      fx.sprites({
        name: 'flutter', sprite: 'petal', at: impact, emit: 0.19, count: count * fx.intensity * 0.5,
        from: { shape: 'point', at: [side * 0.76 * radius * scale, 0.22 * scale] },
        flight: { from3d: { shape: 'sphere', at: [side * 0.76 * radius * scale, 0.22 * scale, 0], r: 0.24 * scale },
          tilt: 0.16, dragZ: 1.1, flowZ: 0.45 },
        dir: Math.PI / 2 - side * 0.39, spread: 0.93, speed: [0.77 * toss, 1.14 * toss],
        gravity: 6.6 * scale, drag: 0.96, life: [0.49, 0.82], rot: [-2, 2], spin: [-7, 7],
        size: [0.085 * blade * scale, 0.14 * blade * scale], aspect: 1.35,
        sizeOver: u => smooth(u * 6) * (1 - smooth((u - 0.55) / 0.45)),
        color: ['accent', 'core', 'primary'], glow: 0.24,
      });
    }
    fx.sound('whoosh', { at: impact, volume: 0.36, pitch: 0.82 });
    fx.feel({ at: impact, shake: 0.045 });
  },
});
