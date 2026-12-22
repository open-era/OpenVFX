import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { quenchBead, quenchWake } from '../../shapes/molten-quench.ts';

export default defineEffect({
  id: 'water.molten-quench',
  title: 'Molten drop cooling in water',
  category: 'water',
  use: 'Place at the waterline where a molten bead lands, spits steam and hardens as it sinks.',
  find: {
    en: ['molten drop cooling in water', 'quench hot metal', 'lava bead hitting water', 'sizzling slag', 'steam and ripples'],
    zh: ['熔滴入水冷却', '金属淬火', '岩浆滴入水中', '水面蒸汽涟漪'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.55,
  extent: 1.95,
  extentMax: 2.6,
  kind: 'drops',
  objects: [],
  elemental: true,
  params: {
    bead: { default: 0.45, min: 0.31, max: 0.6, about: 'Half-width of the metal bead before it hits.' },
    cooling: { default: 0.59, min: 0.28, max: 0.86, about: 'Seconds for the last glowing seams to go dark.' },
    depth: { default: 0.78, min: 0.44, max: 1.24, about: 'How far below the surface the cooled bead sinks.' },
    radius: { default: 1.84, min: 1.28, max: 2.48, about: 'Reach of the outer ripple.' },
    crown: { default: 0.94, min: 0.56, max: 1.32, about: 'Height and width of the splash at contact.' },
    steam: { default: 13, min: 5, max: 26, about: 'Number of steam puffs released by the hot surface.' },
    spread: { default: 0.54, min: 0.26, max: 0.92, about: 'How far the two banks of steam peel apart.' },
  },
  variants: {
    slag: { about: 'A heavy orange glob of furnace slag boils a wide patch of water.',
      colors: ['#4ad4e5', '#293350', '#ff6518', '#fff7ac'], params: { bead: 0.59, steam: 23, cooling: 0.82, radius: 2.32 } },
    silver: { about: 'A fine silver fleck chills almost instantly with a small splash.',
      colors: ['#569fde', '#273055', '#c1e8fc', '#ffffff'], speed: 1.24, params: { bead: 0.32, crown: 0.6, cooling: 0.3, steam: 6, radius: 1.34 } },
    deep: { about: 'A sinking ember leaves a narrow plume above a deep plunge.',
      params: { depth: 1.2, spread: 0.27, crown: 1.27, cooling: 0.76 }, speed: 0.82, parts: { steam: { size: 1.28 } } },
    obsidian: { about: 'A molten lava bead quenches into a smooth, glossy black pellet.',
      colors: ['#3aa7c7', '#12121a', '#ff5e1a', '#ffffff'],
      params: { cooling: 0.82, bead: 0.58, depth: 0.5, steam: 18, radius: 2.0 },
      parts: { metal: { brightness: 1.12 } } },
  },
  build(fx) {
    const { bead, cooling, depth, radius, crown, steam, spread } = fx.p as Record<
      'bead' | 'cooling' | 'depth' | 'radius' | 'crown' | 'steam' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const { primary, accent } = fx.look.rgb;
    const warmPrimary = primary[0] - primary[2] > accent[0] - accent[2];
    const water = warmPrimary ? 'accent' : 'primary';
    const hot = warmPrimary ? 'primary' : 'accent';
    const contact = 0.29;
    const life = 1.39;
    const drift = fx.rand.range(-0.14, 0.14);
    const scale = keys([0, 0.66], [0.1, 1], [contact / life, 1.08], [0.44, 0.89], [0.76, 0.77], [0.98, 0]);
    const neck = keys([0, 0.29], [0.18, 0.84], [0.24, 0], [1, 0]);
    const heat = (u: number) => Math.min(1, Math.max(0, 1 - (u * life - contact) / cooling));
    // The splash and sound share the same contact point on the bead's path.
    fx.shape(splash, { name: 'crown', at: contact, dur: 0.53, pos: [0, 0.67 * crown * k], size: crown * k, color: water,
      color2: 'secondary', color3: 'core', p: { age: u => u }, glow: 0.1 });
    fx.shape(quenchBead, {
      name: 'metal', dur: life,
      pos: u => {
        const t = u * life;
        if (t < contact) return [0, k * 1.22 * (1 - (t / contact) ** 2)];
        const sink = (t - contact) / (life - contact);
        return [k * drift * sink, -depth * k * (0.62 * ease.outCubic(sink) + 0.38 * sink)];
      },
      size: [u => k * bead * scale(u), u => k * bead * scale(u) * (1 + 0.56 * neck(u))],
      color: hot, color2: 'secondary', color3: 'core', p: { heat, neck }, glow: 0.08,
    });
    for (let i = 0; i < 2; i++) {
      const reach = radius * k * (1 - 0.29 * i);
      fx.shape(quenchWake, {
        name: 'ripples', space: 'ground', at: contact + i * 0.17, dur: 1.08 - 0.09 * i,
        size: [reach, reach * 0.31], color: i ? water : 'secondary', color2: i ? 'core' : water, color3: 'core',
        p: { radius: ramp(0.12, 0.91, ease.out), width: ramp(0.18, 0.035), breakUp: keys([0, 0], [0.42, 0.12], [0.94, 1.1]) },
      });
    }
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'steam', sprite: 'puff', at: contact + 0.04, count: Math.ceil(steam * fx.intensity / 2),
        emit: cooling * 0.48, life: [0.42, 0.72], from: { shape: 'point', at: [side * bead * k * 0.38, 0.04] },
        dir: Math.PI / 2 - side * 0.72, spread: 0.44, speed: [0.86 * spread, 2.3 * spread], gravity: -5.1, drag: 1.35,
        size: [0.19 * k, 0.36 * k], sizeOver: keys([0, 0.16], [0.35, 0.89], [0.63, 1.08], [1, 0]),
        alphaOver: keys([0, 0.62], [0.45, 0.85], [1, 0]), color: ['core', 'core', water], glow: 0.14 });
    }
    fx.sprites({ name: 'spray', sprite: 'mote', at: contact, count: 12 * fx.intensity, emit: 0.08,
      life: [0.22, 0.5], dir: Math.PI / 2, spread: 1.22, speed: [2.4 * crown, 4.1 * crown], gravity: 15,
      size: [0.042 * k, 0.082 * k], sizeOver: ramp(1, 0, ease.in), color: ['core', water, 'secondary'], glow: 0.45 });
    fx.sound('pop', { at: contact, pitch: 0.75, volume: 0.52 });
    fx.sound('sparkle', { at: contact + 0.05, pitch: 1.5, volume: 0.16 });
  },
});
