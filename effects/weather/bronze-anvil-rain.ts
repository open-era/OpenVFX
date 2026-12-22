import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bronzeAnvil } from '../../shapes/bronze-anvil.ts';

type Controls = 'span' | 'depth' | 'neck' | 'billow' | 'rate' | 'curtain' | 'streak' | 'spray';

function storm(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, depth, neck, billow, rate, curtain, streak, spray } = fx.p as Record<Controls, number>;
    const phase = TAU * fx.rand.next();
    const roll = (u: number) => Math.sin(u * TAU + phase) * (calm ? 0.12 : 1);
    const base = 2.96 - depth * 0.49;
    const width = span * curtain;
    const drop = Math.sqrt(fx.intensity / fx.look.chunk);
    const close = { size: keys([0, 1], [0.32, 0]) };
    // Both distances are measured from the same shelf. The smaller drops hang in the air longer.
    for (const far of [true, false]) {
      const life = (far ? 2 / 3 : 0.5) * (calm ? 2 : 1);
      const radius = drop * (far ? 0.045 : 0.063) * (fx.look.edge > 0.2 ? 1.45 : 1);
      fx.sprites({
        name: far ? 'mist' : 'rain', sprite: fx.look.outline > 0 ? 'mote' : 'spark',
        rate: fx.intensity * rate * (far ? 0.46 : 0.54), life,
        from: { shape: 'box', w: width * (far ? 1.06 : 0.92), h: 0.08, at: [-0.05 * span, base] },
        dir: -Math.PI / 2, speed: 0.38 * base * fx.look.gravity / life, spread: 0.1,
        gravity: 1.24 * base / (life * life), rot: 'velocity',
        size: [radius * 0.76, radius * 1.12], aspect: [streak * 0.66, streak],
        sizeOver: keys([0, 0], [0.17, 1], [0.88, 1], [1, 0]),
        color: far ? 'secondary' : ['primary', 'primary', 'core'], glow: far ? 0.12 : 0.32, close,
      });
    }
    fx.shape(bronzeAnvil, {
      name: 'anvil', pos: [0, 2.96], size: [span, depth],
      color: fx.recoloured('anvil') ? 'primary' : 'gold',
      color2: fx.recoloured('anvil') ? 'secondary' : 'gold',
      color3: fx.recoloured('anvil') ? 'accent' : 'core',
      p: { neck, rough: billow, roll, boil: u => roll(u + 0.25), shade: fx.recoloured('anvil') ? 1 : 0.37 },
      close: { size: keys([0, 1], [0.13, 1.025], [0.77, 0]) },
    });
    fx.sprites({
      name: 'spatter', sprite: 'mote', rate: rate * 0.78 * fx.intensity, life: calm ? 0.4 : 0.2,
      from: { shape: 'box', w: width, h: 0.085, at: [-0.05 * span, 0.04] },
      dir: Math.PI / 2, spread: 2.05, speed: [2.4 * spray, 3.8 * spray], gravity: (calm ? 16 : 31) * spray,
      size: [0.055 * drop, 0.094 * drop], sizeOver: keys([0, 0.6], [0.18, 1], [0.52, 0.85], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.25, close,
    });
    fx.sound('rain', { loop: true, volume: 0.15 + 0.005 * rate });
  };
}

export default defineEffect({
  id: 'weather.bronze-anvil-rain', category: 'weather', title: 'Bronze anvil cloud rain',
  use: 'Place at the centre of a downpour to pour rain from a bronze-edged thunderhead onto a small patch of ground.',
  find: {
    en: ['bronze anvil cloud rain', 'bronze cumulonimbus shower', 'golden anvil storm cloud', 'sunset thunderhead downpour', 'rain under a flat topped cloud'],
    zh: ['青铜色砧状云降雨', '金色积雨云', '夕阳下的雷雨云', '砧状云暴雨'],
  },
  events: ['weather.rain', 'weather.storm'], kind: 'drops', objects: [],
  timing: 'loop', duration: 4, release: 0.65, center: [0, 1.95], extent: 2.31, extentMax: 2.85,
  params: {
    span: { default: 2.16, min: 1.6, max: 2.68, about: 'Half-span of the spreading anvil and its rain shaft.' },
    depth: { default: 1.08, min: 0.79, max: 1.4, about: 'Vertical reach of the thunderhead above and below its waist.' },
    neck: { default: 0.28, min: 0.18, max: 0.4, about: 'Width of the updraft that supports the cap, relative to its span.' },
    billow: { default: 0.055, min: 0.012, max: 0.12, about: 'Roughness of the rolling cloud edge.' },
    rate: { default: 76, min: 32, max: 124, about: 'Drops per second in the two curtains together.' },
    curtain: { default: 1.02, min: 0.61, max: 1.18, about: 'Breadth of the rain relative to the half-span.' },
    streak: { default: 4.2, min: 2.4, max: 6.3, about: 'Length of the falling drops relative to their width.' },
    spray: { default: 1, min: 0.5, max: 1.45, about: 'Launch speed and height of spray at the foot of the shower.' },
  },
  variants: {
    sunshower: { about: 'A slim, low bank lets a few short drops through in the evening sun.', speed: 0.8, params: { span: 1.68, depth: 0.8, rate: 34, streak: 2.7, spray: 0.6 } },
    cloudburst: { about: 'A broad blue storm front opens into a dense sheet of long rain.', colors: ['#58bcec', '#273767', '#98ebff'], params: { span: 2.62, neck: 0.39, rate: 122, curtain: 1.16, streak: 5.6, spray: 1.42 } },
    copper: { about: 'A towering copper cloud sheds a narrow stream of green patina.', parts: { anvil: { colors: ['#e88d47', '#85352c', '#ffe8ad'] }, rain: { colors: '#55efcc' } }, params: { depth: 1.39, neck: 0.2, curtain: 0.64, billow: 0.1 } },
    tippedScales: { about: 'A tilted bronze cloud pours its rain off the low pan like tipping scales.', parts: { anvil: { rotation: -0.28, offset: [-0.82, 0.12] }, rain: { rotation: 0.07, offset: [1.42, -0.19] }, mist: { rotation: 0.07, offset: [1.42, -0.19] }, spatter: { offset: [1.45, 0] } }, params: { span: 2.42, depth: 1.22, neck: 0.26, rate: 108, curtain: 0.62, streak: 5, spray: 1.32 } },
  },
  build: storm(false), reduced: storm(true),
});
